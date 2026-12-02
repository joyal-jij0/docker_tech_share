# Team Rocket Roster: a tiny web app that needs Python 3.15 and Flask 3.1.3.
#
# It uses three features that only exist in Python 3.15:
#   - `lazy import`               (PEP 810)
#   - the built-in `frozendict`   (PEP 814)
#   - `*` unpacking in comprehensions (PEP 798)

lazy import platform
lazy import socket
import sys

import flask
from flask import Flask, render_template

app = Flask(__name__)

CONFIG = frozendict(port=8000, title="Team Rocket Roster")

# (Pokédex number, name, type, trainer, level)
TEAMS = frozendict(
    jessie=[(24, "Arbok", "Poison", "Jessie", 32), (202, "Wobbuffet", "Psychic", "Jessie", 30)],
    james=[(110, "Weezing", "Poison", "James", 33), (71, "Victreebel", "Grass/Poison", "James", 31)],
    meowth=[(52, "Meowth", "Normal", "Meowth", 25)],
    giovanni=[(53, "Persian", "Normal", "Giovanni", 48), (112, "Rhydon", "Ground/Rock", "Giovanni", 55),
              (150, "Mewtwo", "Psychic", "Giovanni", 70)],
)

@app.get("/")
def index():
    pokemon = sorted([*team for team in TEAMS.values()], key=lambda p: -p[-1])
    return render_template(
        "index.html",
        title=CONFIG["title"],
        pokemon=pokemon,
        python=sys.version.split()[0],
        flask_version=flask.__version__,
        os=platform.platform(),
        host=socket.gethostname(),
    )


if __name__ == "__main__":
    print(f"Team Rocket Roster running on Python {sys.version.split()[0]}")
    print(f"Open http://localhost:{CONFIG['port']} in your browser")
    app.run(host="0.0.0.0", port=CONFIG["port"])
