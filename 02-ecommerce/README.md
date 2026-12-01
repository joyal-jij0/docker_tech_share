# Demo 2: DockerShop, where one service fails and the store stays open

A deliberately simple store. Products and users live in hardcoded JSON files, and orders are kept in memory.
The interesting part is how it's split into containers:

```
                  ┌──────────────────────────────┐
  browser ──────► │ web  (nginx)  :8080          │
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

The storefront header shows a live status light for each service (Shop and Auth), refreshed every 3 seconds. The catalog is only visible after logging in.

## Start it

```bash
cd 02-ecommerce
docker compose up -d --build
docker compose ps
```

Open <http://localhost:8080>. Demo accounts: `alice / password` and `bob / password`.

## Demo script

### Scene 1: Normal day

1. Sign up a new user, browse, and add items to the cart. Everything is green.
2. Log in as `alice` in the browser and **stay logged in**. Alice is our "existing customer".

### Scene 2: A bad deploy breaks auth

Someone ships a bug to the auth code. Set this in [`auth.env`](auth.env):

```
AUTH_BROKEN=true
```

Then redeploy **only** the auth service:

```bash
docker compose up -d auth
docker compose ps        # auth shows (unhealthy) after a few seconds
docker compose logs auth
```

On the VPS, commit and push the change instead, then run `git pull && docker compose up -d auth` on the server.

- The **Auth** light turns red. Bob tries to log in and gets "Login is broken right now", so he can't see the store at all.
- **Shop** stays green. Alice, who logged in during Scene 1, can still browse and buy things.
- Point out that `web` and `shop` were never restarted, so their uptime in `docker compose ps` didn't reset.
- Docker does **not** restart auth here, even though it's unhealthy. The process is still running; it just answers with errors. See Scene 4.

Ship the hotfix: set `AUTH_BROKEN=false` and run `docker compose up -d auth` again.

### Scene 3: The whole auth container goes down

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

### Scene 4 (optional): Self-healing with restart policies

Every service has `restart: unless-stopped`: whenever its main process exits, Docker starts the container again. Set `ALLOW_CHAOS=true` in [`auth.env`](auth.env) and run `docker compose up -d auth`, then crash the auth process on purpose:

```bash
curl -X POST http://localhost:8080/api/auth/crash
docker compose ps        # watch auth come back on its own
docker inspect -f '{{.RestartCount}}' 02-ecommerce-auth-1
```

On Windows PowerShell, use `curl.exe` instead of `curl`.
When this is deployed on the VPS, classmates can hit the crash endpoint themselves and watch the Auth light blink red, then go green again.

What Docker heals and what it doesn't:

| Situation | Restarted? |
| --- | --- |
| The process crashes or exits (the crash endpoint) | Yes, automatically |
| The server reboots or the Docker daemon restarts | Yes, containers come back up |
| You run `docker compose stop` | No, that's what "unless-stopped" means |
| The process runs but answers with errors (`AUTH_BROKEN`) | No. Healthchecks only *label* it unhealthy; plain Docker never restarts unhealthy containers |
| The code crashes every time it starts | It keeps restarting (with growing delays), but a restart can't fix a real bug |

### Clean up

```bash
docker compose down
```

## Useful commands to show

| Command | What it does |
| --- | --- |
| `docker compose ps` | Status and health of each container |
| `docker compose logs -f shop` | Follow one service's logs |
| `docker compose exec shop sh` | Open a shell *inside* a running container |
| `docker compose up -d --build shop` | Rebuild and redeploy just one service |
| `docker stats` | Live CPU and memory usage per container |

## Deploy to an Oracle Cloud VPS

These images are multi-arch, so they work on both Ampere (ARM, free tier) and x86 shapes.

1. **Create an instance** (for example Ubuntu 24.04 on `VM.Standard.A1.Flex`) and SSH in:
   ```bash
   ssh ubuntu@<PUBLIC_IP>
   ```
2. **Open the port in Oracle's firewall.** In the console, go to Networking → Virtual Cloud Networks → your VCN → Security Lists → Default, then add an ingress rule: source `0.0.0.0/0`, TCP, destination port `8080`.
3. **Install Docker:**
   ```bash
   curl -fsSL https://get.docker.com | sudo sh
   sudo usermod -aG docker $USER
   exit   # log out and SSH back in so the group change applies
   ```
4. **Deploy:**
   ```bash
   git clone <this-repo-url>
   cd docker_tech_share/02-ecommerce
   nano .env    # set TOKEN_SECRET to something random
   docker compose up -d --build
   ```
5. Open `http://<PUBLIC_IP>:8080` and share the link with the class.

If the page doesn't load, the instance's own firewall may be blocking it. Oracle's Ubuntu images ship with strict iptables rules:

```bash
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 8080 -j ACCEPT
sudo netfilter-persistent save
```

To serve on port 80 instead, set `WEB_PORT=80` in `.env`, open port 80 in the security list, and run `docker compose up -d` again.

The same steps work for Demo 1: open port `8000`, then run `docker compose up -d --build` in `01-works-on-my-machine`.
