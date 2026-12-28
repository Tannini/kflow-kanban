#!/usr/bin/env python3
"""Servidor local minimalista para ejecutar Kflow como app web independiente."""
import http.server
import os
import socket
import webbrowser

ROOT = os.path.dirname(os.path.abspath(__file__))
os.chdir(ROOT)


def find_open_port(start=8080, end=8120):
    for port in range(start, end):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            if s.connect_ex(("127.0.0.1", port)) != 0:
                return port
    return 8080


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


if __name__ == "__main__":
    port = find_open_port()
    url = f"http://127.0.0.1:{port}"
    print(f"Kflow ejecutándose en {url}  (Ctrl+C para detener)")
    try:
        webbrowser.open(url)
    except Exception:
        pass
    server = http.server.ThreadingHTTPServer(("127.0.0.1", port), QuietHandler)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nServidor detenido.")
