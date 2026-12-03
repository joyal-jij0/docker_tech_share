# Demo 2a: DockerShop on plain Docker Compose, one service breaks and the store stays open

The same store as [`02-ecommerce`](../02-ecommerce), but run with plain `docker compose`, no Swarm.
Products and users live in hardcoded JSON files, and orders are kept in memory.
The interesting part is how it's split into containers, and what happens when one of them breaks:

```
                  ┌──────────────────────────────┐
  browser ──────► │ web  (nginx)  :8081          │
                  │ serves the storefront, routes│
                  │ /api/shop/* and /api/auth/*  │
                  └───────┬──────────────┬───────┘
                          │              │
              ┌───────────▼───┐    ┌─────▼──────────┐
              │ shop (Flask)  │    │ auth (Flask)   │
              │ products,     │    │ signup, login  │
              │ checkout      │    │ issues tokens  │
              └───────────────┘    └────────────────┘
       verifies tokens itself with      signs tokens with
       the shared TOKEN_SECRET          the shared TOKEN_SECRET
```

The storefront header shows a live status light for each service, refreshed every 3 seconds.
The Auth light also shows which **version** of auth is answering, for example `Auth v1`.
The catalog is only visible after logging in.

This version runs on port **8081**, so it can sit on the same VPS as the Swarm version (8080) and Demo 1 (8000).

How it fits the talk: show this one first, where a bad release goes straight to customers, then show [`02-ecommerce`](../02-ecommerce), where Swarm rolls the same release back on its own.

## Files you write live

| File | What it does |
| --- | --- |
| [`web/Dockerfile`](web/Dockerfile) | nginx serving the storefront and routing `/api/*` |
| [`shop/Dockerfile`](shop/Dockerfile) | Python + uv, runs the shop API |
| [`auth/Dockerfile`](auth/Dockerfile) | Same as shop, runs the auth API (its version label is `APP_VERSION` in [`auth/app.py`](auth/app.py)) |
| [`docker-compose.yml`](docker-compose.yml) | The three services, the published port, and health checks |

Every line has a comment explaining it.

## Before the talk (one-time setup)

You need a `.env` file next to `docker-compose.yml` (it's git-ignored). It only needs one line, the secret that auth uses to sign login tokens and shop uses to verify them:

```bash
cd 02-ecommerce-compose
echo "TOKEN_SECRET=$(openssl rand -hex 32)" > .env
```

Then build and start everything:

```bash
docker compose up -d --build
docker compose ps          # all three should be Up, shop and auth (healthy)
```

Open <http://localhost:8081>. Demo accounts: `alice / password` and `bob / password`.

## Demo script

Keep two things visible: the browser, and a terminal in `02-ecommerce-compose`.

### Scene 1: Normal day (v1)

1. Point at the header: **Shop** and **Auth v1** are green.
2. Sign up a new user, browse, and add items to the cart.
3. Log in as `alice` and **stay logged in**. Alice is our existing customer.
4. Open a **private window**. You'll use it to try logging in after the bad release.

### Scene 2: Ship a release that breaks auth (v1 → v2)

Make the same change as the `rename-token-secret` PR in the Swarm demo, in [`auth/app.py`](auth/app.py):

```python
APP_VERSION = "v2"
TOKEN_SECRET = os.environ.get("AUTH_TOKEN_SECRET", "")
```

It works on the teammate's laptop because they renamed the variable in their own `.env`. But `.env` isn't in git, so the server's `.env` still says `TOKEN_SECRET`.

Rebuild and redeploy **only** auth:

```bash
docker compose up -d --build auth
docker compose ps            # auth shows (unhealthy) after a few seconds
docker compose logs auth     # TOKEN_SECRET is not set, can't sign login tokens
```

On the VPS, commit and push the change instead, then run `git pull && docker compose up -d --build auth` on the server.

What happens:

- Compose stops the v1 container and starts v2 in its place. Within a few seconds the header shows a red **Auth v2**. Nothing checked the new version first, and v1 is gone.
- In the private window, log in as `bob`. Auth still hands out a token, but it's signed without a secret, so shop rejects it straight away: *"Your session expired. Please log in again."* No new customer can get into the store.
- **Shop** stays green. Alice's token was signed by v1 with the real secret, so she can **still browse and check out**.
- `docker compose ps` shows that web and shop were never restarted: their uptime didn't reset. Each service is its own container.
- Docker labels auth **unhealthy**, but plain Compose doesn't act on that. It doesn't restart it, and it can't roll it back. That's what the Swarm version adds.

Ship the fix: undo the two lines in [`auth/app.py`](auth/app.py) (`APP_VERSION = "v1"`, `os.environ.get("TOKEN_SECRET", "")`) and run `docker compose up -d --build auth` again.
Any accounts that signed up earlier are gone, because users are kept in memory and the auth container was recreated.

### Scene 3: The whole auth service goes down

```bash
docker compose stop auth
```

- **Auth** turns red. Nobody can sign up or log in, so new visitors are stuck on the login screen.
- Alice, who is already logged in, can **still browse, add to the cart, and check out**. Try it!

Why? Alice's browser holds a signed token. The shop checks that signature itself using the shared secret (see `user_from_token` in [`shop/app.py`](shop/app.py)), so it never needs to call auth.
If the shop had to ask auth "is this user valid?" on every checkout, the outage would spread to checkout too. **Docker isolates the containers, but the architecture is what stops the failure from spreading.**

Bring it back:

```bash
docker compose start auth
```

### What plain Compose does and doesn't fix

| Situation | Handled automatically? |
| --- | --- |
| A container's process crashes, or the server reboots | Yes, `restart: unless-stopped` starts it again |
| You run `docker compose stop` | No, that's what "unless-stopped" means |
| A new version fails its health check (our v2) | No. It's labeled unhealthy, keeps running, and keeps getting traffic |
| Going back to the previous version | No. Fix the code and rebuild, as above |

The last two rows are what [`02-ecommerce`](../02-ecommerce) fixes with Swarm.

### Clean up

```bash
docker compose down
```

## Useful commands to show

| Command | What it does |
| --- | --- |
| `docker compose ps` | Status, health and uptime of each container |
| `docker compose logs -f auth` | Follow one service's logs |
| `docker compose exec shop sh` | Open a shell *inside* a running container |
| `docker compose up -d --build auth` | Rebuild and redeploy just one service |
| `docker stats` | Live CPU and memory usage per container |

## Deploy to an Oracle Cloud VPS

If the VPS is already set up for the Swarm version, skip to step 4. Plain Compose works fine on a machine that's in Swarm mode, and the two versions don't share any containers or images.

1. **Create an instance** (for example Ubuntu 24.04 on `VM.Standard.A1.Flex`) and SSH in:
   ```bash
   ssh ubuntu@<PUBLIC_IP>
   ```
2. **Open the port in Oracle's firewall.** In the console, go to Networking → Virtual Cloud Networks → your VCN → Security Lists → Default, then add an ingress rule: source `0.0.0.0/0`, TCP, destination port `8081`.
3. **Install Docker:**
   ```bash
   curl -fsSL https://get.docker.com | sudo sh
   sudo usermod -aG docker $USER
   exit   # log out and SSH back in so the group change applies
   ```
4. **Deploy:**
   ```bash
   git clone <this-repo-url>    # or `git pull` if it's already there
   cd docker_tech_share/02-ecommerce-compose
   echo "TOKEN_SECRET=$(openssl rand -hex 32)" > .env
   docker compose up -d --build
   ```
5. Open `http://<PUBLIC_IP>:8081` and share the link with the class.

If the page doesn't load, the instance's own firewall may be blocking it. Oracle's Ubuntu images ship with strict iptables rules:

```bash
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 8081 -j ACCEPT
sudo netfilter-persistent save
```
