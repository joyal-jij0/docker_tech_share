import hashlib
import hmac
import json
import os
import re
import socket

from flask import Flask, jsonify, request

app = Flask(__name__)

APP_VERSION = "v2"
TOKEN_SECRET = os.environ.get("AUTH_TOKEN_SECRET", "")

# Demo only: plaintext passwords, kept in memory. New signups disappear when the
# container is recreated.
with open(os.path.join(os.path.dirname(__file__), "users.json")) as f:
    USERS = {u["username"]: u for u in json.load(f)}


def make_token(username):
    signature = hmac.new(TOKEN_SECRET.encode(), username.encode(), hashlib.sha256).hexdigest()
    return f"{username}:{signature}"


@app.get("/api/auth/health")
def health():
    # Without the secret, shop would reject every token auth hands out
    ready = bool(TOKEN_SECRET)
    if not ready:
        app.logger.error("AUTH_TOKEN_SECRET is not set, can't sign login tokens")
    body = jsonify(service="auth", version=APP_VERSION,
                   status="ok" if ready else "AUTH_TOKEN_SECRET is not set",
                   container=socket.gethostname())
    return body, (200 if ready else 503)


@app.post("/api/auth/signup")
def signup():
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
    data = request.get_json(silent=True) or {}
    username = (data.get("username") or "").strip().lower()
    password = data.get("password") or ""

    user = USERS.get(username)
    if not user or not hmac.compare_digest(user["password"], password):
        return jsonify(error="Wrong username or password"), 401

    return jsonify(username=username, name=user["name"], token=make_token(username))


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000)
