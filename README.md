# Docker Tech Share

Two hands-on demos that show what Docker actually fixes.

| Folder | What it shows |
| --- | --- |
| [`01-works-on-my-machine`](01-works-on-my-machine) | A React + Flask + Postgres app. uv handles the Python part, but running it without Docker still means installing Node, libpq, and a Postgres server by hand. With Docker it's one `docker compose up`. |
| [`02-ecommerce`](02-ecommerce) | A tiny store split into 3 containers. Break login and signup, and customers who are already logged in can still shop. |

## What classmates need

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (Windows / macOS) or Docker Engine (Linux)
- Git
- That's it. No Python, no Node, no Postgres, no nginx.

Check your setup:

```bash
docker --version
docker compose version
git clone <this-repo-url>
cd docker_tech_share
```

## Suggested run of show (~30 min)

| Time | Segment |
| --- | --- |
| 3 min | Ask the room: "Who has heard *it works on my machine*?" |
| 7 min | **Demo 1, break it:** try to run the frontend, backend, and database without Docker, and hit one missing piece after another. |
| 7 min | **Demo 1, fix it:** everyone runs `docker compose up` and all three containers start on every OS. |
| 10 min | **Demo 2:** the store, then a login outage while shopping keeps working. |
| 3 min | Show it live on the Oracle VPS, and recap. |

If you have 15 minutes, only show the backend's libpq crash in Demo 1, and skip the crash demo in Demo 2.
If you have 45-60 minutes, let classmates deploy Demo 2 to their own machines and try the chaos endpoint.

## Key takeaways for the recap

1. **An image packages the environment, not just the code.** Language runtimes, OS libraries like libpq, dependencies, and config are all baked in. Tools like uv pin one language; Docker pins everything.
2. **A container is a running instance of an image.** Same image means the same behavior on Windows, macOS, Linux, or a cloud VPS.
3. **Compose runs multi-container apps** with one file and one command.
4. **Separate containers make it easy to restart, redeploy, or roll back one service without touching the others.**
5. **But Docker alone doesn't make an app resilient.** The store survives an auth outage because the *architecture* allows it: the shop checks login tokens itself instead of asking auth on every request. Docker makes that architecture easy to run.
