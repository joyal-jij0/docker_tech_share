# Demo 2: DockerShop, versioned images and automatic rollback

A deliberately simple store. Products and users live in hardcoded JSON files, and orders are kept in memory.
The interesting part is how it's split into containers, and how a bad release gets undone on its own:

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

The storefront header shows a live status light for each service, refreshed every 3 seconds.
The Auth light also shows which **version** of the auth image is answering, for example `Auth v1`.
The catalog is only visible after logging in.

## Images vs. containers (the idea behind this demo)

- An **image** is a read-only snapshot of the app and everything it needs. You version it with a **tag**: `dockershop-auth:v1`, `dockershop-auth:v2`, ...
- A **container** is a running copy of an image. It's disposable: you never fix or change a running container, you ship a new image version instead.
- **Docker Swarm** (built into Docker, enabled with one command) remembers the previous version of each service. When a new version fails its health check right after a deploy, Swarm automatically puts the previous version back.

Plain `docker compose` can't do that last part, which is why this demo runs on Swarm.
The file is still called `docker-compose.yml` and uses the same format; Swarm just reads the extra `deploy:` section.

## Files you write live

| File | What it does |
| --- | --- |
| [`web/Dockerfile`](web/Dockerfile) | nginx serving the storefront and routing `/api/*` |
| [`shop/Dockerfile`](shop/Dockerfile) | Python + uv, runs the shop API |
| [`auth/Dockerfile`](auth/Dockerfile) | Same as shop, runs the auth API (its version label is `APP_VERSION` in [`auth/app.py`](auth/app.py)) |
| [`docker-compose.yml`](docker-compose.yml) | The Swarm stack: which image tag each service runs, health checks, and the rollback rules |

Every line has a comment explaining it.

## Before the talk (one-time setup)

You need a `.env` file next to `docker-compose.yml` (it's git-ignored). It only needs one line, the secret that auth uses to sign login tokens and shop uses to verify them:

```
TOKEN_SECRET=put-something-long-and-random-here
```

Then turn on Swarm mode and build version 1 of every image:

```bash
cd 02-ecommerce
docker swarm init                                  # makes this machine a 1-node Swarm

docker build -t dockershop-web:v1  ./web
docker build -t dockershop-shop:v1 ./shop
docker build -t dockershop-auth:v1 ./auth

docker stack deploy -c docker-compose.yml dockershop
docker service ls                                  # all three should say 1/1
```

Open <http://localhost:8080>. Demo accounts: `alice / password` and `bob / password`.

If you already ran `docker swarm init` before, it just says the node is already part of a swarm. That's fine.

If a `dockershop` stack from an older build is still running, run `docker stack rm dockershop` before deploying. Swarm only compares tag names, so rebuilding `v1` and deploying again keeps the old `v1` containers running.

> **Tip:** Building v2 live on stage only takes a few seconds. The dependency layers are cached from v1, so only the `COPY app.py` layer is rebuilt.

## Demo script

Keep two things visible: the browser, and a terminal in `02-ecommerce`.

### Scene 1: Normal day (v1)

1. Point at the header: **Shop** and **Auth v1** are green.
2. Sign up a new user, browse, and add items to the cart.
3. Log in as `alice` in the browser and **stay logged in** (you'll need her in Scene 3).

### Scene 2: Merge a PR that breaks auth (v1 → v2) and watch it roll back

A teammate opened a pull request from the `rename-token-secret` branch: *"Release auth v2: rename TOKEN_SECRET to AUTH_TOKEN_SECRET"*. It changes two files:

- [`auth/app.py`](auth/app.py): bumps `APP_VERSION` to `v2` and reads the signing secret from `AUTH_TOKEN_SECRET` instead of `TOKEN_SECRET`.
- [`docker-compose.yml`](docker-compose.yml): changes the auth image tag to `dockershop-auth:v2`.

It worked on their laptop, because they renamed the variable in their own `.env`. But `.env` isn't in git, so the server's `.env` still says `TOKEN_SECRET`. v2 starts without a secret, and its health check returns 503.

1. Open the PR on GitHub and show the diff. It looks harmless. Merge it.
2. On the server, pull the merged code, build the image the compose file now asks for, and deploy. `--detach=false` makes the command show the rollout live:

   ```bash
   git pull
   docker build -t dockershop-auth:v2 ./auth
   docker stack deploy --detach=false -c docker-compose.yml dockershop
   ```

What happens over about 30 to 50 seconds:

1. Swarm starts a v2 container **next to** the running v1 container (`order: start-first`).
2. v2's health check fails twice in a row, so Docker marks it **unhealthy**. Swarm never sends it any traffic.
3. Because that happened inside the `monitor: 30s` window, the update counts as failed, and `failure_action: rollback` kicks in.
4. The terminal prints `rollback: update rolled back due to failure ...`.

Meanwhile the browser keeps showing a green **Auth v1** the whole time. Customers never saw the broken release.
Only auth was touched: `docker service ls` still shows web and shop as they were.

Show the evidence:

```bash
docker service ps dockershop_auth
docker service inspect dockershop_auth --format '{{.Spec.TaskTemplate.ContainerSpec.Image}} -> {{.UpdateStatus.State}}'
docker service logs dockershop_auth 2>&1 | grep TOKEN_SECRET   # why v2 failed its health check
```

`docker service ps` shows v2 as `Failed`/`Shutdown` and v1 still `Running`. The inspect command prints `dockershop-auth:v1 -> rollback_completed`.

**Point out the catch:** `docker-compose.yml` on `main` still says `v2`. Swarm rolled back what's *running*, not your code. If anyone deploys `main` again, they ship the bug again. Fix it the way you would for real: click **Revert** on the merged PR, merge the revert, then on the server:

```bash
git pull
docker stack deploy --detach=false -c docker-compose.yml dockershop   # back on v1, nothing to roll back
```

> **Rehearsing:** you can only merge the PR once. To rehearse without merging, pull the PR's two files onto the server, run the build and deploy from step 2, then put `main`'s files back:
>
> ```bash
> git fetch origin
> git checkout origin/rename-token-secret -- auth/app.py docker-compose.yml
> # ... build and deploy as in step 2 ...
> git checkout main -- auth/app.py docker-compose.yml
> ```

### Scene 3: The whole auth service goes down

```bash
docker service scale dockershop_auth=0
```

- **Auth** turns red. Nobody can sign up or log in, so new visitors are stuck on the login screen.
- Alice, who is already logged in, can **still browse, add to the cart, and check out**. Try it!

Why? Alice's browser holds a signed token. The shop checks that signature itself using the shared secret (see `user_from_token` in [`shop/app.py`](shop/app.py)), so it never needs to call auth.
If the shop had to ask auth "is this user valid?" on every checkout, the outage would spread to checkout too. **Docker isolates the containers, but the architecture is what stops the failure from spreading.**

Bring it back:

```bash
docker service scale dockershop_auth=1
```

### What Swarm can and can't roll back automatically

Swarm only knows a release is bad if the new container **crashes** or **fails its health check** within the `monitor` window after a deploy.

| Situation | Rolled back automatically? |
| --- | --- |
| New image fails its health check (our v2) | Yes |
| New image crashes on startup (for example a syntax error) | Yes |
| Any other setting changed in `docker-compose.yml` breaks it (an environment variable, a command) | Yes, Swarm versions the whole service, not just the image |
| The bug breaks login but `/health` still says OK | No, Swarm thinks everything is fine. Roll back by hand: `docker service rollback dockershop_auth` |
| The bug only shows up after the `monitor` window | No. Same manual rollback |
| Someone edits files inside a running container | No, that's not a deploy, so it's not a version. Never do this; ship a new image |

That's why a good health check matters: it's the only way Swarm knows "this version is broken".

### Clean up

```bash
docker stack rm dockershop       # remove the services
docker swarm leave --force       # optional: turn Swarm mode off again
```

## Useful commands to show

| Command | What it does |
| --- | --- |
| `docker service ls` | Each service, how many containers are running, and which image tag |
| `docker service ps dockershop_auth` | Every container auth has had, including old and failed versions |
| `docker service logs -f dockershop_auth` | Follow one service's logs |
| `docker service rollback dockershop_auth` | Manually go back to the previous version |
| `docker images dockershop-auth` | All the auth versions you've built |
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
   echo "TOKEN_SECRET=$(openssl rand -hex 32)" > .env
   docker swarm init
   docker build -t dockershop-web:v1  ./web
   docker build -t dockershop-shop:v1 ./shop
   docker build -t dockershop-auth:v1 ./auth
   docker stack deploy -c docker-compose.yml dockershop
   ```
   If `docker swarm init` asks you to choose an address, rerun it as `docker swarm init --advertise-addr <PRIVATE_IP>`.
5. Open `http://<PUBLIC_IP>:8080` and share the link with the class.

If the page doesn't load, the instance's own firewall may be blocking it. Oracle's Ubuntu images ship with strict iptables rules:

```bash
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 8080 -j ACCEPT
sudo netfilter-persistent save
```

To serve on port 80 instead, change the web port to `"80:80"` in `docker-compose.yml`, open port 80 in the security list, and run `docker stack deploy -c docker-compose.yml dockershop` again.

The same steps work for Demo 1, which still uses plain Docker Compose: open port `8000`, then run `docker compose up -d --build` in `01-works-on-my-machine`.
