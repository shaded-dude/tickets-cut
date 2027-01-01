"""Build the x64 Windows app using the .NET Framework compiler included with Windows."""
import argparse
import hashlib
import os
from pathlib import Path
import subprocess
import tempfile
import urllib.request
import zipfile

SDK = '1.0.4443.33'
DIGEST = 'a570cb0767db31c525040c4f889aa32cedbd71ff92d5fc2e0e98b85f9530d44b'
SOURCE = Path(__file__).resolve().parent
COMPILER = Path(os.environ['WINDIR']) / 'Microsoft.NET/Framework64/v4.0.30319/csc.exe'

def desktop_page(page):
    page = page.replace('href="./"', 'href="https://shaded-dude.github.io/ticket-cut/"')
    css = (SOURCE / 'automatic.css').read_text(encoding='utf-8')
    script = (SOURCE / 'automatic.js').read_text(encoding='utf-8')
    page = page.replace('</style>', css + '\n</style>', 1)
    page = page.replace('TMDB supplies posters and backdrops.',
                        'Opening Artwork Browser loads public TMDB images for the selected film.')
    # Insert before the studio starts, including when the input is a personal edition.
    pos = page.index('\n});',page.rindex("document.addEventListener('ticket-cut-gallery'"))+4
    return page[:pos] + '\n' + script + page[pos:]

def build(source, package, out):
    if hashlib.sha256(package.read_bytes()).hexdigest() != DIGEST:
        raise ValueError('WebView2 SDK checksum mismatch')
    out.mkdir(parents=True, exist_ok=True)
    (out/'app').mkdir(exist_ok=True)
    (out/'app/studio.html').write_bytes(desktop_page(source.read_text(encoding='utf-8-sig')).encode())
    dlls = ['Microsoft.Web.WebView2.Core.dll', 'Microsoft.Web.WebView2.WinForms.dll']
    with zipfile.ZipFile(package) as z:
        for path in ['lib/net462/'+x for x in dlls]+['runtimes/win-x64/native/WebView2Loader.dll','LICENSE.txt','NOTICE.txt']:
            (out/Path(path).name).write_bytes(z.read(path))
    args = [str(COMPILER), '/nologo', '/codepage:65001', '/optimize+', '/platform:x64', '/target:winexe', '/out:Poster Studio.exe',
            '/r:System.Net.Http.dll', '/r:System.Web.Extensions.dll', '/r:System.Windows.Forms.dll', '/r:System.Drawing.dll']
    args += ['/r:'+x for x in dlls]
    subprocess.run(args+[str(SOURCE/'Studio.cs')],cwd=out,check=True)

if __name__=='__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('studio',type=Path,help='Assembled studio.html')
    parser.add_argument('destination',type=Path)
    parser.add_argument('--sdk',type=Path)
    parser.add_argument('--archive',type=Path,help='Package just the public application files as a portable ZIP')
    args=parser.parse_args()
    with tempfile.TemporaryDirectory() as tmp:
        sdk=args.sdk or Path(tmp)/'sdk.zip'
        if not args.sdk:
            urllib.request.urlretrieve('https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/'+SDK+
                                       '/microsoft.web.webview2.'+SDK+'.nupkg',sdk)
        build(args.studio,sdk,args.destination)
    if args.archive:
        files = ['Poster Studio.exe', 'Microsoft.Web.WebView2.Core.dll', 'Microsoft.Web.WebView2.WinForms.dll',
                 'WebView2Loader.dll', 'LICENSE.txt', 'NOTICE.txt', 'app/studio.html']
        with zipfile.ZipFile(args.archive,'w',zipfile.ZIP_DEFLATED) as z:
            for file in files:
                z.write(args.destination/file, 'Poster Studio/'+file)
