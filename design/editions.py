"""Collect TMDB poster and backdrop paths for films in the public title index."""
import csv
import gzip
import io
import json
from pathlib import Path
import re
import shutil
import sys
import tempfile
import urllib.request
import zipfile

PRIMARY = 'alanvourch/tmdb-movies-daily-updates'
SECONDARY = 'asaniczka/tmdb-movies-dataset-2023-930k-movies'
PATH = re.compile(r'/[A-Za-z0-9_-]{5,90}\.(?:jpe?g|png|webp)')
COUNT = 128


def fetch(dataset, version, target):
    query = f'?datasetVersionNumber={version}' if version else ''
    url = f'https://api.kaggle.com/v1/datasets/download/{dataset}{query}'
    with urllib.request.urlopen(url, timeout=90) as response, target.open('wb') as out:
        shutil.copyfileobj(response, out, 1024 * 1024)


def paths(archive):
    with zipfile.ZipFile(archive) as z:
        name = next(n for n in z.namelist() if n.endswith('.csv'))
        if z.getinfo(name).file_size > 2_000_000_000:
            raise ValueError('Oversized metadata')
        with z.open(name) as raw:
            rows = csv.reader(io.TextIOWrapper(raw, encoding='utf-8-sig', newline=''))
            header = next(rows)
            id_col = header.index('id')
            poster_col = header.index('poster_path')
            backdrop_col = header.index('backdrop_path') if 'backdrop_path' in header else None
            external_col = header.index('imdb_id')
            for row in rows:
                if len(row) != len(header) or not row[id_col].isdigit():
                    continue
                poster = row[poster_col]
                backdrop = row[backdrop_col] if backdrop_col is not None else ''
                if PATH.fullmatch(poster) or PATH.fullmatch(backdrop):
                    yield int(row[id_col]), row[external_col], poster, backdrop


def write_groups(base, name, groups):
    out = base / name
    out.mkdir(parents=True, exist_ok=True)
    for i, group in enumerate(groups):
        raw = json.dumps(group, separators=(',', ':')).encode()
        (out / f'{i}.bin').write_bytes(gzip.compress(raw, compresslevel=5, mtime=0))


def build(base, sources, history=None):
    # The daily title index has already excluded adult titles and non-film records.
    movies = {}
    scenes = {}
    # Resolve an exact film URL to one existing title group without searching a translated slug.
    locations = [{} for _ in range(COUNT)]
    for i in range(513):
        _, rows = json.loads(gzip.decompress((base / f'{i}.bin').read_bytes()))
        for row in rows:
            if row[0] not in movies:
                locations[row[0] % COUNT][row[0]] = i
                movies[row[0]] = (row[6], [row[5]] if row[5] else [])
    write_groups(base, 'ids', locations)
    del locations
    # Keep references across refreshes, including posters replaced by the next
    # release. The Actions cache contains no images or downloaded source archives.
    done = set()
    if history and history.is_file():
        try:
            with gzip.open(history, 'rt', encoding='ascii') as f:
                done = set(json.loads(next(f)))
                for line in f:
                    key, imdb, *paths_old = line.strip().split('|')
                    movie = movies.get(int(key))
                    if not movie or (imdb and movie[0] and imdb != movie[0]):
                        continue
                    for path in paths_old:
                        if path.startswith('b:') and PATH.fullmatch(path[2:]):
                            scenes.setdefault(int(key), []).append(path[2:])
                        if PATH.fullmatch(path) and path not in movie[1]:
                            movie[1].append(path)
        except (OSError, EOFError, ValueError, StopIteration):
            done.clear()
    with tempfile.TemporaryDirectory() as tmp:
        for entry in sources:
            try:
                if isinstance(entry, Path):
                    archive = entry
                else:
                    if entry[1] in done:
                        continue
                    archive = Path(tmp) / 'movies.zip'
                    fetch(*entry, archive)
                extra = 0
                for mid, imdb, path, backdrop in paths(archive):
                    movie = movies.get(mid)
                    if not movie:
                        continue
                    known, posters = movie
                    if known and imdb.startswith('tt') and known != imdb:
                        continue
                    if PATH.fullmatch(backdrop):
                        options = scenes.setdefault(mid, [])
                        if backdrop not in options:
                            options.insert(0, backdrop)
                    if PATH.fullmatch(path) and path not in posters:
                        posters.append(path)
                        extra += 1
                print(f'{entry} added {extra:,} distinct paths', flush=True)
                if not isinstance(entry, Path) and entry[1] and extra:
                    done.add(entry[1])
            except (OSError, ValueError, csv.Error, zipfile.BadZipFile, StopIteration) as error:
                print('Skipping unavailable poster source', entry, type(error).__name__, flush=True)
    if history:
        history.parent.mkdir(exist_ok=True, parents=True)
        with gzip.open(history, 'wt', encoding='ascii', compresslevel=3) as f:
            print(json.dumps(sorted(done)), file=f)
            for mid, (imdb, posters) in movies.items():
                if posters or mid in scenes:
                    wide = ['b:' + path for path in scenes.get(mid, [])[:8]]
                    print('|'.join([str(mid), imdb, *posters[:12], *wide]), file=f)
    groups = [{} for _ in range(COUNT)]
    for mid, (_, posters) in movies.items():
        if len(posters) > 1:
            groups[mid % COUNT][mid] = posters[:12]
    write_groups(base, 'posters', groups)
    print(f'{sum(map(len, groups)):,} films with multiple TMDB poster paths', flush=True)
    groups = [{} for _ in range(COUNT)]
    for mid, backdrops in scenes.items():
        groups[mid % COUNT][mid] = backdrops[:8]
    write_groups(base, 'backdrops', groups)
    print(f'{len(scenes):,} films with TMDB backdrops', flush=True)


if __name__ == '__main__':
    if len(sys.argv) > 2:
        build(Path(sys.argv[1]), [Path(x) for x in sys.argv[2:]])
    else:
        # Include earlier theatrical and teaser artwork alongside current releases.
        build(Path('site/lookup/v1'), [(SECONDARY, None), (PRIMARY, 1060), (PRIMARY, 950)],
              Path('.poster-history/paths.gz'))
