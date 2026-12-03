const state = {
  products: [],
  cart: JSON.parse(localStorage.getItem("cart") || "{}"),
  user: JSON.parse(localStorage.getItem("user") || "null"),
  authTab: "signup",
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
  setPill("status-auth", auth.ok);
  $("auth-version").textContent = auth.data.version || "";

  if (state.user && shop.ok && state.products.length === 0) loadProducts();
}

async function loadProducts() {
  const res = await api("/api/shop/products");
  if (!state.user) return;
  if (res.status === 401) return logout("Your session expired. Please log in again.");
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
      <div class="card-foot">
        <span class="price">${money(p.price)}</span>
        <button>Add</button>
      </div>`;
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
      <span class="name">${p.emoji} ${p.name}</span>
      <span class="qty"><button>−</button><span>${qty}</span><button>+</button></span>`;
    const [minus, plus] = li.querySelectorAll("button");
    minus.onclick = () => changeQty(id, -1);
    plus.onclick = () => changeQty(id, 1);
    list.appendChild(li);
  }

  if (!list.children.length) list.innerHTML = `<li class="hint">Your cart is empty</li>`;
  $("cart-total").textContent = money(total);
  $("checkout").disabled = total === 0;
}

function setTab(tab) {
  state.authTab = tab;
  const isLogin = tab === "login";
  document.querySelectorAll("[data-tab]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === tab);
  });
  $("auth-title").textContent = isLogin ? "Welcome back" : "Create an account";
  $("auth-subtitle").textContent = isLogin ? "Log in to browse the store." : "Sign up to browse the store.";
  $("auth-submit").textContent = isLogin ? "Log in" : "Create account";
  $("auth-hint").hidden = isLogin;
}

function render() {
  const loggedIn = Boolean(state.user);
  $("login-view").hidden = loggedIn;
  $("shop-view").hidden = !loggedIn;
  $("user").hidden = !loggedIn;

  if (loggedIn) {
    $("user-name").textContent = state.user.name;
    $("products").innerHTML = `<div class="hint">Loading products…</div>`;
    renderCart();
    loadProducts();
  } else {
    $("auth-form").reset();
    setTab("signup");
  }
}

function logout(message) {
  state.user = null;
  state.products = [];
  state.cart = {};
  localStorage.removeItem("user");
  localStorage.setItem("cart", "{}");
  if (message) toast(message, "error");
  render();
}

document.querySelectorAll("[data-tab]").forEach((btn) => {
  btn.onclick = () => setTab(btn.dataset.tab);
});

$("auth-form").onsubmit = async (e) => {
  e.preventDefault();
  const form = new FormData(e.target);
  $("auth-submit").disabled = true;
  const res = await api(`/api/auth/${state.authTab}`, {
    method: "POST",
    body: JSON.stringify({ username: form.get("username"), password: form.get("password") }),
  });
  $("auth-submit").disabled = false;
  if (!res.ok) return toast(res.data.error || "Something went wrong", "error");

  state.user = res.data;
  localStorage.setItem("user", JSON.stringify(state.user));
  toast(`Welcome, ${state.user.name}!`, "ok");
  render();
};

$("logout").onclick = () => logout();

$("checkout").onclick = async () => {
  const items = Object.entries(state.cart).map(([id, qty]) => ({ id, qty }));
  const res = await api("/api/shop/checkout", { method: "POST", body: JSON.stringify({ items }) });
  if (res.status === 401) return logout("Your session expired. Please log in again.");
  if (!res.ok) return toast(res.data.error || "Checkout failed", "error");

  state.cart = {};
  localStorage.setItem("cart", "{}");
  renderCart();
  toast(`Order ${res.data.order_id} placed! Total ${money(res.data.total)}`, "ok");
};

render();
refreshStatus();
setInterval(refreshStatus, 3000);
