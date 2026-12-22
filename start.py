from functools import partial
from http.client import HTTPConnection, HTTPException
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import sys
import webbrowser

folder = Path(__file__).resolve().parent / '后台'
host, port = '127.0.0.1', 18982
url = 'http://127.0.0.1:18982'
check = '--check' in sys.argv

def read(port, path):
    c = HTTPConnection(host, port, timeout=3)
    try:
        c.request('GET', path, headers={'Origin': url})
        r = c.getresponse()
        if r.status == 200:
            return r.read()
    except (OSError, HTTPException):
        pass
    finally:
        c.close()

if not read(18553, '/api/analytics/local?after=999999999'):
    print('官网采集接口尚未就绪。请启动本地测试官网，或打开 https://allfde.com/gtm/live/ 查看正式数据。')
    if check:
        sys.exit(1)
try:
    server = ThreadingHTTPServer((host, port), partial(SimpleHTTPRequestHandler, directory=str(folder)))
except OSError:
    if not all(read(port, '/' + f.as_posix()) == (folder / f).read_bytes()
               for f in [Path('index.html'), *[p.relative_to(folder) for p in (folder/'live').glob('*.js')]]):
        sys.exit('18982 端口不可用，请检查已有服务。')
    server = None
    print('相同版本的运营后台已在运行。')
print(url)
if not check:
    webbrowser.open(url)
if server:
    with server:
        if not check:
            print('保持此窗口打开。按 Ctrl+C 停止后台。')
            try:
                server.serve_forever()
            except KeyboardInterrupt:
                pass
