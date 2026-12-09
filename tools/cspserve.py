"""Static server for full-dist that sends the artifact viewer's Content-Security-Policy."""
import functools, http.server, sys
CSP = ("default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:; style-src 'self' 'unsafe-inline'; "
       "img-src 'self' data: blob:; font-src 'self' data: blob:; media-src 'self' data: blob:; "
       "connect-src 'self' blob:; worker-src 'self' blob:; object-src 'none'; base-uri 'self'")
class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Content-Security-Policy", CSP)
        super().end_headers()
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer(("127.0.0.1", 8091), functools.partial(H, directory=sys.argv[1])).serve_forever()
