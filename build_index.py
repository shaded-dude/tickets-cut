"""Prepare the online title lookup served by Ticket Cut. Python 3, stdlib only."""
import csv
from datetime import datetime, timezone, timedelta
import gzip
import io
import json
import math
from pathlib import Path
import re
import shutil
import sys
import tempfile
import unicodedata
import urllib.request
import zipfile


def download(url, target):
    request = urllib.request.Request(url, headers={"User-Agent": "TicketCut/1.0"})
    with urllib.request.urlopen(request, timeout=100) as response, target.open("wb") as out:
        shutil.copyfileobj(response, out, 1024 * 1024)


def sources(tmp):
    # The schedule runs after TMDB's daily export. Also allow for late publication.
    tmdb = tmp / "movie_ids.json.gz"
    today = datetime.now(timezone.utc).date()
    for delay in range(4):
        date = today - timedelta(days=delay)
        try:
            download(f"https://files.tmdb.org/p/exports/movie_ids_{date:%m_%d_%Y}.json.gz", tmdb)
            with gzip.open(tmdb) as f:
                if "original_title" in json.loads(f.readline()):
                    break
        except (OSError, ValueError):
            pass
    else:
        raise RuntimeError("Daily TMDB IDs unavailable")
    data = tmp / "movies.zip"
    for host in ("api.kaggle.com/v1", "www.kaggle.com/api/v1"):
        try:
            download(f"https://{host}/datasets/download/alanvourch/tmdb-movies-daily-updates", data)
            if zipfile.is_zipfile(data):
                return tmdb, data, date.isoformat()
        except OSError:
            pass
    raise RuntimeError("TMDB release years unavailable")


def clean(s):
    s = " ".join(s.split()) if isinstance(s, str) else ""
    if len(s) > 140 or re.search(r"[\0-\x1f<>\u202a-\u202e\u2066-\u2069]", s):
        return ""
    return s


def metadata(path):
    # Match only by TMDB ID. Do not publish the source CSV, posters, or synopses.
    meta = {}
    with zipfile.ZipFile(path) as z:
        name = next(n for n in z.namelist() if n.lower().endswith(".csv"))
        if z.getinfo(name).file_size > 2_000_000_000:
            raise ValueError("Unexpected metadata size")
        with z.open(name) as f:
            reader = csv.reader(io.TextIOWrapper(f, encoding="utf-8-sig", newline=""))
            header = next(reader)
            fields = [header.index(k) for k in ("id", "title", "release_date", "vote_count", "original_language", "poster_path", "imdb_id")]
            for row in reader:
                if len(row) != len(header):
                    continue
                key, title, date, votes, lang, poster, imdb = (row[i] for i in fields)
                if not key.isdigit():
                    continue
                year = int(date[:4]) if re.match(r"^(18|19|20)\d\d-", date) else 0
                votes = votes.partition(".")[0]
                # Store only a TMDB image filename. The gallery fetches the image on demand.
                if not re.fullmatch(r"/[A-Za-z0-9_-]{5,90}\.(?:jpe?g|png|webp)", poster):
                    poster = ""
                if not re.fullmatch(r"tt[0-9]{7,10}", imdb):
                    imdb = ""
                meta[int(key)] = (clean(title), year, int(votes) if votes.isdigit() else 0, lang, poster, imdb)
    if len(meta) < 500_000:
        raise ValueError("Incomplete release data")
    return meta


def prefix(title):
    # Keep in sync with filmKey() + bucket() in index.html, including Unicode marks.
    text = re.sub(r"^(the|an|a)\s+", "", title, flags=re.I)
    text = re.sub(r"[\u0300-\u036f]", "", unicodedata.normalize("NFKD", text)).lower().replace("&", "and")
    chars = []
    for c in text:
        if unicodedata.category(c)[0] in "LMN":
            chars.append(ord(c))
            if len(chars) == 2:
                break
    return (chars[0] * 131 + chars[1]) % 512 if len(chars) == 2 else 512


def build(dest, export, csv_zip, stamp):
    meta = metadata(csv_zip)
    print(f"Loaded {len(meta):,} metadata records", flush=True)
    groups = [[] for _ in range(513)]
    count = dated = illustrated = linked = 0
    with gzip.open(export, "rt", encoding="utf-8") as f:
        for line in f:
            movie = json.loads(line)
            mid = movie.get("id")
            if type(mid) is not int or movie.get("adult") is not False or movie.get("video"):
                continue
            original = clean(movie.get("original_title"))
            title, year, votes, lang, poster, imdb = meta.get(mid, ("", 0, 0, "", "", ""))
            if original and (lang == "en" or title.startswith("Untitled ")):
                title = original
            title = title or original
            if not title:
                continue
            if title == original:
                original = ""
            # Use popularity only to order suggestions, never as evidence of identity.
            weight = min(99, round(8 * math.log1p(max(0, movie.get("popularity") or 0)) + 5 * math.log1p(votes)))
            slots = {prefix(title)}
            if original:
                slots.add(prefix(original))
            if weight >= 19:
                # Shortened tickets sometimes omit the first words of a movie title.
                for word in title.split()[1:7]:
                    if len(word) >= 4 and word.casefold() not in {"from", "with", "that", "this", "into"}:
                        slots.add(prefix(word))
            # Append optional fields so older clients can read these same groups.
            row = [mid, title, year, original, weight, poster, imdb]
            for number in slots:
                groups[number].append(row)
            count += 1
            dated += bool(year)
            illustrated += bool(poster)
            linked += bool(imdb)
    if count < 500_000 or dated < 400_000 or illustrated < 200_000 or linked < 200_000:
        raise ValueError("Incomplete TMDB index")
    dest.mkdir(exist_ok=True, parents=True)
    for i, rows in enumerate(groups):
        rows.sort(key=lambda row: row[1])
        raw = json.dumps([stamp, rows], ensure_ascii=False, separators=(",", ":")).encode()
        (dest / f"{i}.bin").write_bytes(gzip.compress(raw, compresslevel=5, mtime=0))
    print(f"TMDB {stamp}: {count:,} movies, {dated:,} dated, {illustrated:,} with posters, {linked:,} IMDb IDs, {len(groups)} lookup files", flush=True)


if __name__ == "__main__":
    if len(sys.argv) == 5:
        build(Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3]), sys.argv[4])
    else:
        with tempfile.TemporaryDirectory() as tmp:
            build(Path("site/lookup/v1"), *sources(Path(tmp)))
