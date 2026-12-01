import hashlib
import hmac
import json
import os
import socket
import uuid
from datetime import datetime, timezone

from flask import Flask, jsonify, request

app = Flask(__name__)

TOKEN_SECRET = os.environ.get("TOKEN_SECRET", "dev-secret").encode()

with open(os.path.join(os.path.dirname(__file__), "products.json")) as f:
    PRODUCTS = {p["id"]: p for p in json.load(f)}

ORDERS = []


def user_from_token():
    """Verify the login token locally with the shared secret.

    The shop never calls the auth service, so customers who are already logged
    in can keep shopping even when auth is completely down.
    """
    header = request.headers.get("Authorization", "")
    token = header.removeprefix("Bearer ").strip()
    username, _, signature = token.partition(":")
    if not username or not signature:
        return None
    expected = hmac.new(TOKEN_SECRET, username.encode(), hashlib.sha256).hexdigest()
    return username if hmac.compare_digest(expected, signature) else None


@app.get("/api/shop/health")
def health():
    return jsonify(service="shop", status="ok", container=socket.gethostname())


@app.get("/api/shop/products")
def products():
    if not user_from_token():
        return jsonify(error="Please log in to see products"), 401
    return jsonify(list(PRODUCTS.values()))


@app.post("/api/shop/checkout")
def checkout():
    username = user_from_token()
    if not username:
        return jsonify(error="Please log in to check out"), 401

    items = (request.get_json(silent=True) or {}).get("items") or []
    lines = []
    for item in items:
        product = PRODUCTS.get(item.get("id"))
        qty = int(item.get("qty", 0))
        if product and qty > 0:
            lines.append({"id": product["id"], "name": product["name"], "qty": qty,
                          "subtotal": round(product["price"] * qty, 2)})

    if not lines:
        return jsonify(error="Your cart is empty"), 400

    order = {
        "order_id": uuid.uuid4().hex[:8].upper(),
        "username": username,
        "lines": lines,
        "total": round(sum(line["subtotal"] for line in lines), 2),
        "placed_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "served_by": socket.gethostname(),
    }
    ORDERS.append(order)
    app.logger.info("Order %s placed by %s for $%.2f", order["order_id"], username, order["total"])
    return jsonify(order), 201


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000)
