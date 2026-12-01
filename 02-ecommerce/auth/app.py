import hashlib
import hmac
import json
import os
import re
import socket

from flask import Flask, jsonify, request

app = Flask(__name__)

TOKEN_SECRET = os.environ.get("TOKEN_SECRET", "dev-secret").encode()
AUTH_BROKEN = os.environ.get("AUTH_BROKEN", "false").lower() == "true"
ALLOW_CHAOS = os.environ.get("ALLOW_CHAOS", "true").lower() == "true"

# Demo only: plaintext passwords, kept in memory. New signups disappear when the
# container is recreated.
with open(os.path.join(os.path.dirname(__file__), "users.json")) as f:
    USERS = {u["username"]: u for u in json.load(f)}


def make_token(username):
    signature = hmac.new(TOKEN_SECRET, username.encode(), hashlib.sha256).hexdigest()
    return f"{username}:{signature}"


@app.get("/api/auth/health")
def health():
    body = jsonify(service="auth", status="degraded" if AUTH_BROKEN else "ok",
                   signup=not AUTH_BROKEN, login=not AUTH_BROKEN,
                   container=socket.gethostname())
    return body, (503 if AUTH_BROKEN else 200)


def broken_response(action):
    app.logger.error("%s failed: simulated bug (AUTH_BROKEN=true)", action)
    return jsonify(error=f"{action} is broken right now. Our engineers are on it!"), 500


@app.post("/api/auth/signup")
def signup():
    if AUTH_BROKEN:
        return broken_response("Signup")

    data = request.get_json(silent=True) or {}
    username = (data.get("username") or "").strip().lower()
    password = data.get("password") or ""

    if not re.fullmatch(r"[a-z0-9_]{3,20}", username):
        return jsonify(error="Username must be 3-20 letters, numbers or _"), 400
    if len(password) < 4:
        return jsonify(error="Password must be at least 4 characters"), 400
    if username in USERS:
        return jsonify(error="That username is taken"), 409

    USERS[username] = {"username": username, "password": password, "name": username}
    app.logger.info("New user signed up: %s", username)
    return jsonify(username=username, name=username, token=make_token(username)), 201


@app.post("/api/auth/login")
def login():
    if AUTH_BROKEN:
        return broken_response("Login")

    data = request.get_json(silent=True) or {}
    username = (data.get("username") or "").strip().lower()
    password = data.get("password") or ""

    user = USERS.get(username)
    if not user or not hmac.compare_digest(user["password"], password):
        return jsonify(error="Wrong username or password"), 401

    return jsonify(username=username, name=user["name"], token=make_token(username))


@app.post("/api/auth/crash")
def crash():
    if not ALLOW_CHAOS:
        return jsonify(error="Chaos is disabled"), 403
    app.logger.error("Crash requested. Exiting so Docker can restart the container.")
    os._exit(1)


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000)
