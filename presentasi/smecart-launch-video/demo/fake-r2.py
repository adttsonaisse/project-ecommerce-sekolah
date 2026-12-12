# Stand-in for the R2 endpoint during the demo: the bucket is empty, so the
# app falls back to the local public disk and never reaches real R2.
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

EMPTY_LIST = (
    b'<?xml version="1.0" encoding="UTF-8"?>'
    b'<ListBucketResult xmlns="http://s3.amazonaws.com/doc/2006-03-01/">'
    b"<Name>demo</Name><Prefix></Prefix><KeyCount>0</KeyCount>"
    b"<MaxKeys>1000</MaxKeys><IsTruncated>false</IsTruncated></ListBucketResult>"
)


class EmptyBucket(BaseHTTPRequestHandler):
    def _send(self, code, body=b""):
        self.send_response(code)
        self.send_header("Content-Type", "application/xml")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def do_GET(self):
        if "list-type" in self.path or "prefix=" in self.path:
            self._send(200, EMPTY_LIST)
        else:
            self._send(404)

    def do_HEAD(self):
        self._send(404)

    do_PUT = do_POST = do_DELETE = do_HEAD

    def log_message(self, *args):
        pass


ThreadingHTTPServer(("127.0.0.1", 9009), EmptyBucket).serve_forever()
