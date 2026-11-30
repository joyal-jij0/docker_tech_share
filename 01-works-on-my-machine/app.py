# Grade Report: a tiny web app that needs Python 3.15 and Flask 3.1.3.
#
# It uses three features that only exist in Python 3.15:
#   - `lazy import`               (PEP 810)
#   - the built-in `frozendict`   (PEP 814)
#   - `*` unpacking in comprehensions (PEP 798)

lazy import platform
lazy import socket
import sys

import flask
from flask import Flask, render_template_string

app = Flask(__name__)

CONFIG = frozendict(port=8000, title="Grade Report")

CLASSES = frozendict(
    math=[("Ada", 92), ("Linus", 78)],
    science=[("Grace", 99), ("Guido", 85)],
    history=[("Margaret", 88), ("Dennis", 73)],
)

PAGE = """<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <title>{{ title }}</title>
  <style>
    body { font-family: -apple-system, "Segoe UI", sans-serif; background: #0f172a;
           color: #e2e8f0; display: flex; justify-content: center; padding: 40px; }
    .card { background: #1e293b; border-radius: 16px; padding: 32px 40px;
            max-width: 560px; box-shadow: 0 10px 40px rgba(0,0,0,.4); }
    h1 { margin-top: 0; color: #4ade80; }
    table { width: 100%; border-collapse: collapse; margin: 16px 0; }
    td, th { padding: 8px; border-bottom: 1px solid #334155; text-align: left; }
    .meta { font-family: monospace; background: #0f172a; padding: 12px;
            border-radius: 8px; color: #93c5fd; line-height: 1.6; }
  </style>
</head>
<body>
  <div class="card">
    <h1>It works! &#x1F433;</h1>
    <p>This app needs <b>Python 3.15</b> and <b>Flask 3.1.3</b>, and you're running it.</p>
    <table>
      <tr><th>Student</th><th>Grade</th></tr>
      {% for name, grade in students %}
      <tr><td>{{ name }}</td><td>{{ grade }}</td></tr>
      {% endfor %}
    </table>
    <div class="meta">
      Python: {{ python }}<br>
      Flask:  {{ flask_version }}<br>
      OS:     {{ os }}<br>
      Host:   {{ host }}
    </div>
  </div>
</body>
</html>
"""


@app.get("/")
def index():
    students = sorted([*roster for roster in CLASSES.values()], key=lambda s: -s[1])
    return render_template_string(
        PAGE,
        title=CONFIG["title"],
        students=students,
        python=sys.version.split()[0],
        flask_version=flask.__version__,
        os=platform.platform(),
        host=socket.gethostname(),
    )


if __name__ == "__main__":
    print(f"Grade Report running on Python {sys.version.split()[0]}")
    print(f"Open http://localhost:{CONFIG['port']} in your browser")
    app.run(host="0.0.0.0", port=CONFIG["port"])
