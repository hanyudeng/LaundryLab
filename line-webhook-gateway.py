#!/usr/bin/env python3
"""Serve the built app and proxy its API through one localhost-only tunnel."""

from functools import partial
from http.client import HTTPConnection
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
import os

ROOT = Path(__file__).resolve().parent
BACKEND_PORT = int(os.environ.get('BACKEND_PORT', '8080'))
GATEWAY_PORT = int(os.environ.get('LINE_GATEWAY_PORT', '8090'))
MAX_BODY = 4 * 1024 * 1024
HOP_HEADERS = {'connection', 'keep-alive', 'proxy-authenticate', 'proxy-authorization',
               'te', 'trailers', 'transfer-encoding', 'upgrade', 'host'}


class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Referrer-Policy', 'no-referrer')
        self.send_header('X-Content-Type-Options', 'nosniff')
        super().end_headers()

    def do_GET(self):
        if urlsplit(self.path).path.startswith('/api/'):
            return self.proxy()
        path = urlsplit(self.path).path
        target = (ROOT / 'frontend' / 'dist' / path.lstrip('/')).resolve()
        dist = (ROOT / 'frontend' / 'dist').resolve()
        if not target.is_relative_to(dist):
            self.send_error(404)
            return
        if not target.is_file():
            self.path = '/index.html'
        return super().do_GET()

    def do_POST(self):
        self.proxy()

    def do_PUT(self):
        self.proxy()

    def do_DELETE(self):
        self.proxy()

    def do_PATCH(self):
        self.proxy()

    def proxy(self):
        if not urlsplit(self.path).path.startswith('/api/'):
            self.send_error(404)
            return
        try:
            size = int(self.headers.get('Content-Length', '0'))
        except ValueError:
            self.send_error(400)
            return
        if size < 0 or size > MAX_BODY:
            self.send_error(413)
            return
        headers = {name: value for name, value in self.headers.items()
                   if name.lower() not in HOP_HEADERS and name.lower() != 'content-length'}
        body = self.rfile.read(size) if size else None
        connection = HTTPConnection('127.0.0.1', BACKEND_PORT, timeout=30)
        try:
            connection.request(self.command, self.path, body=body, headers=headers)
            response = connection.getresponse()
            payload = response.read()
            self.send_response(response.status)
            for name, value in response.getheaders():
                if name.lower() not in HOP_HEADERS and name.lower() != 'content-length':
                    self.send_header(name, value)
            self.send_header('Content-Length', str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)
        except OSError:
            self.send_error(502)
        finally:
            connection.close()

    def log_message(self, format, *args):
        pass


if __name__ == '__main__':
    dist = ROOT / 'frontend' / 'dist'
    if not (dist / 'index.html').is_file():
        raise SystemExit('Build frontend first: npm run build')
    ThreadingHTTPServer(('127.0.0.1', GATEWAY_PORT),
                        partial(Handler, directory=str(dist))).serve_forever()
