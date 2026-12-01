const state = {
  products: [],
  cart: JSON.parse(localStorage.getItem("cart") || "{}"),
  user: JSON.parse(localStorage.getItem("user") || "null"),
  authTab: "login",
};

const $ = (id) => document.getElementById(id);
const money = (n) => `$${n.toFixed(2)}`;

async function api(path, options = {}) {
  const headers = { "Content-Type": "application/json" };
  if (state.user) headers.Authorization = `Bearer ${state.user.token}`;
  try {
    const res = await fetch(path, { ...options, headers });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: { error: "Network error", down: true } };
  }
}

function toast(message, type = "") {
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.textContent = message;
  $("toasts").appendChild(el);
  setTimeout(() => el.remove(), 5000);
}

function setPill(id, up) {
  $(id).classList.toggle("up", up);
  $(id).classList.toggle("down", !up);
}

async function refreshStatus() {
  const [shop, auth] = await Promise.all([
    api("/api/shop/health"),
    api("/api/auth/health"),
  ]);

  setPill("status-shop", shop.ok);
  setPill("status-login", !auth.data.down && auth.data.login === true);
  setPill("status-signup", !auth.data.down && auth.data.signup === true);

  if (shop.ok && state.products.length === 0) loadProducts();
}

async function loadProducts() {
  const res = await api("/api/shop/products");
  if (!res.ok) {
    $("products").innerHTML = `<div class="empty">The catalog is unavailable right now.</div>`;
    return;
  }
  state.products = res.data;
  renderProducts();
  renderCart();
}

function renderProducts() {
  $("products").innerHTML = "";
  for (const p of state.products) {
    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `
      <div class="emoji">${p.emoji}</div>
      <h4>${p.name}</h4>
      <p>${p.description}</p>
      <div class="price">${money(p.price)}</div>
      <button class="primary">Add to cart</button>`;
    card.querySelector("button").onclick = () => changeQty(p.id, 1);
    $("products").appendChild(card);
  }
}

function changeQty(id, delta) {
  state.cart[id] = (state.cart[id] || 0) + delta;
  if (state.cart[id] <= 0) delete state.cart[id];
  localStorage.setItem("cart", JSON.stringify(state.cart));
  renderCart();
}

function renderCart() {
  const list = $("cart");
  list.innerHTML = "";
  let total = 0;

  for (const [id, qty] of Object.entries(state.cart)) {
    const p = state.products.find((x) => x.id === id);
    if (!p) continue;
    total += p.price * qty;
    const li = document.createElement("li");
    li.innerHTML = `
      <span>${p.emoji} ${p.name}</span>
      <span class="qty"><button>-</button>${qty}<button>+</button></span>`;
    const [minus, plus] = li.querySelectorAll("button");
    minus.onclick = () => changeQty(id, -1);
    plus.onclick = () => changeQty(id, 1);
    list.appendChild(li);
  }

  if (!list.children.length) list.innerHTML = `<li class="hint">Your cart is empty</li>`;
  $("cart-total").textContent = money(total);
}

function renderAccount() {
  const panel = $("account");

  if (state.user) {
    panel.innerHTML = `
      <h3>Hi, ${state.user.name} 👋</h3>
      <p class="hint">You're logged in. Checkout keeps working even if the auth service goes down.</p>
      <button class="link" id="logout">Log out</button>`;
    $("logout").onclick = () => {
      state.user = null;
      localStorage.removeItem("user");
      renderAccount();
    };
    return;
  }

  const isLogin = state.authTab === "login";
  panel.innerHTML = `
    <div class="tabs">
      <button data-tab="login" class="${isLogin ? "active" : ""}">Log in</button>
      <button data-tab="signup" class="${isLogin ? "" : "active"}">Sign up</button>
    </div>
    <form id="auth-form">
      <input name="username" placeholder="Username" autocomplete="username" required>
      <input name="password" type="password" placeholder="Password" required>
      <button class="primary" type="submit">${isLogin ? "Log in" : "Create account"}</button>
    </form>
    <p class="hint">${isLogin ? "Demo accounts: alice / password, bob / password" : "Pick any username and password."}</p>`;

  panel.querySelectorAll("[data-tab]").forEach((btn) => {
    btn.onclick = () => {
      state.authTab = btn.dataset.tab;
      renderAccount();
    };
  });

  $("auth-form").onsubmit = async (e) => {
    e.preventDefault();
    const form = new FormData(e.target);
    const res = await api(`/api/auth/${state.authTab}`, {
      method: "POST",
      body: JSON.stringify({ username: form.get("username"), password: form.get("password") }),
    });
    if (!res.ok) return toast(res.data.error || "Something went wrong", "error");

    state.user = res.data;
    localStorage.setItem("user", JSON.stringify(state.user));
    toast(`Welcome, ${state.user.name}!`, "ok");
    renderAccount();
  };
}

$("checkout").onclick = async () => {
  const items = Object.entries(state.cart).map(([id, qty]) => ({ id, qty }));
  const res = await api("/api/shop/checkout", { method: "POST", body: JSON.stringify({ items }) });
  if (!res.ok) return toast(res.data.error || "Checkout failed", "error");

  state.cart = {};
  localStorage.setItem("cart", "{}");
  renderCart();
  toast(`Order ${res.data.order_id} placed! Total ${money(res.data.total)}`, "ok");
};

renderAccount();
renderCart();
loadProducts();
refreshStatus();
setInterval(refreshStatus, 3000);
