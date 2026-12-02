# Team Rocket Roster API: Flask on Python 3.15, storing the roster in Postgres.

import os
import sys

import psycopg
from flask import Flask, jsonify
from psycopg.rows import dict_row

DATABASE_URL = os.environ.get("DATABASE_URL", "postgresql://rocket:rocket@localhost:5432/rocket")
PORT = int(os.environ.get("PORT", "5000"))

app = Flask(__name__)


def db():
    return psycopg.connect(DATABASE_URL, row_factory=dict_row)


@app.get("/api/health")
def health():
    with db() as conn:
        conn.execute("SELECT 1")
    return {"ok": True}


@app.get("/api/pokemon")
def list_pokemon():
    with db() as conn:
        rows = conn.execute(
            "SELECT id, dex, name, types, trainer, level FROM pokemon ORDER BY level DESC, id"
        ).fetchall()
    return jsonify(rows)


@app.delete("/api/pokemon/<int:pokemon_id>")
def release_pokemon(pokemon_id):
    with db() as conn:
        deleted = conn.execute("DELETE FROM pokemon WHERE id = %s", (pokemon_id,)).rowcount
    if not deleted:
        return {"error": "No such Pokémon"}, 404
    return "", 204


if __name__ == "__main__":
    print(f"Team Rocket API running on Python {sys.version.split()[0]}, port {PORT}")
    app.run(host="0.0.0.0", port=PORT)
