# Demo 1: "It works on my machine"

The Team Rocket Roster (Jessie, James, Meowth and Giovanni's Pokémon) is a small but realistic three-part app.
It shows a roster stored in a database, and you can release Pokémon with the × button. Releases are saved in the database too.

| Part | Folder | Tech | What your machine needs to run it |
| --- | --- | --- | --- |
| Frontend | [`frontend/`](frontend) | React 19, built with Vite 8 | Node.js 20.19+ or 22.12+, npm |
| Backend | [`backend/`](backend) | Flask 3.1.3 on Python 3.15 | uv (for Python and the Python packages), plus **libpq**, the Postgres C library |
| Database | [`db/`](db) | PostgreSQL 18 | A running Postgres server, a `rocket` user and database, and the table created by [`db/init.sql`](db/init.sql) |

```
browser ──> frontend (React, served by Node) ──/api──> backend (Flask) ──> db (Postgres)
```

## "Can't uv already do this?"

Partly, and that's the point of this demo. uv pins the Python version and the Python packages.
This repo lets it do that: `uv run` will even download Python 3.15 for you.
That part of "works on my machine" is solved.

But only one of the three parts is Python. uv can't:

- install **Node** or the frontend's packages,
- install **libpq**, a C library that the Postgres driver loads from the operating system,
- install, start, or configure a **Postgres server**, or create its user, database, and tables,
- start all three in the right order and tell them where to find each other.

Every one of those is a separate install with different steps on Windows, macOS, and Linux.
**uv fixes the Python environment. Docker fixes the whole environment.**

## Act 1: Run it without Docker (your friend's laptop)

Your friend clones the repo and follows a typical README. Here's what happens, one terminal per part.

### The backend

```bash
cd backend
uv run app.py
```

uv downloads Python 3.15, installs Flask and psycopg, and then the app crashes before it starts:

```
ImportError: no pq wrapper available.
Attempts made:
- couldn't import psycopg 'c' implementation: No module named 'psycopg_c'
- couldn't import psycopg 'binary' implementation: No module named 'psycopg_binary'
- couldn't import psycopg 'python' implementation: libpq library not found
```

uv did its job perfectly. The missing piece isn't a Python package, it's a C library from the operating system.
The fix depends on your OS: `sudo apt install libpq5` on Ubuntu, `brew install libpq` on macOS (and you may also need to tell Python where Homebrew put it), or the full Postgres installer on Windows.

> **Presenter trick:** this crash happens on the presenter's Mac too, if Postgres was never installed there. Run it live.

### The database

With libpq installed, the backend starts, but the first request for data fails:

```
psycopg.OperationalError: connection failed: connection to server at "127.0.0.1", port 5432 failed: Connection refused
	Is the server running on that host and accepting TCP/IP connections?
```

There's no database. Your friend installs PostgreSQL 18 and starts it. Next error:

```
psycopg.OperationalError: connection failed: connection to server at "127.0.0.1", port 5432 failed: FATAL:  password authentication failed for user "rocket"
```

The `rocket` user and database don't exist yet. They create them with `psql`, and get:

```
psycopg.errors.UndefinedTable: relation "pokemon" does not exist
```

The empty database has no table and no roster. They finally run `psql -U rocket -d rocket -f db/init.sql`.

### The frontend

```bash
cd frontend
npm install
npm run dev
```

No Node at all gives `npm: command not found`. An older Node (18, still common on school and work laptops) crashes inside Vite:

```
SyntaxError: The requested module 'node:util' does not provide an export named 'styleText'

Node.js v18.20.8
```

Nothing in that message says "your Node is too old".

### The tally

To run one small app without Docker, your friend installed Node, uv, libpq, and a Postgres server.
They also created a database user, ran a SQL script, kept three terminals open, and kept ports 5000, 5432 and 8000 free.
They had to do it differently on every OS and match the versions the author happened to have.
Then a second classmate starts over from zero.

> **Discussion:** What if your friend already has Postgres 14 installed for another class? Or another app already using port 5432? Or Node 18 for a different project?

## Act 2: `docker compose up`

Your friend installs nothing except Docker:

```bash
cd 01-works-on-my-machine
docker compose up --build      # add -d to run in the background
```

Open <http://localhost:8000>. The roster loads from Postgres, on a Windows laptop, a Mac, or a Linux box.

What [`docker-compose.yml`](docker-compose.yml) did:

| Service | Built from | What's inside |
| --- | --- | --- |
| `frontend` | [`frontend/Dockerfile`](frontend/Dockerfile) | A Node 24 image that runs `npm ci` and `npm run build`, then serves the built app with `vite preview`. Vite also forwards `/api` requests to the backend, using the same proxy setting as local development. |
| `backend` | [`backend/Dockerfile`](backend/Dockerfile) | Debian Linux with Python 3.15, **libpq installed with `apt-get`**, and the exact packages from `uv.lock`. |
| `db` | The official `postgres:18-alpine` image | Postgres creates the `rocket` user and database from environment variables, and runs [`db/init.sql`](db/init.sql) the first time it starts. |

Compose also:

- **starts them in order**: the backend waits until Postgres passes its health check,
- puts them on a **private network** where they find each other by service name (the backend connects to `db:5432`, and the frontend to `backend:5000`),
- publishes **only port 8000** to your laptop. Postgres and Flask aren't reachable from outside, and they can't clash with a Postgres you already have installed.

Stop everything with:

```bash
docker compose down
```

## Act 3: Things to try live

**Data survives restarts.** Release a Pokémon with the × button, then:

```bash
docker compose down
docker compose up -d
```

It's still gone. The database files live in a Docker **volume** (`pgdata`), not inside the container.
To wipe the data and get the full roster back from `init.sql`:

```bash
docker compose down -v
```

**Use Postgres without installing Postgres:**

```bash
docker compose exec db psql -U rocket -c "SELECT name, trainer, level FROM pokemon ORDER BY level DESC;"
```

**Break one part, keep the rest:**

```bash
docker compose stop backend    # the page still loads, but shows "API error"
docker compose start backend   # refresh, and it's back
```

**See what's running:**

```bash
docker compose ps
docker compose logs -f backend
```

## Running the demo with a friend: suggested git flow

To make the "now I'm adding Docker" moment real, ship the repo in two commits:

```bash
# Commit 1: the app only
git add README.md db/init.sql \
        backend/app.py backend/pyproject.toml backend/uv.lock backend/.python-version \
        frontend/index.html frontend/package.json frontend/package-lock.json frontend/vite.config.js frontend/src
git commit -m "Team Rocket roster app"
git push                                   # friend clones and spends the afternoon on Act 1

# Commit 2: introduce Docker
git add docker-compose.yml \
        backend/Dockerfile backend/.dockerignore \
        frontend/Dockerfile frontend/.dockerignore
git commit -m "Add Docker"
git push                                   # friend runs git pull, then docker compose up, and it works
```

## Questions to ask the class

- Who had Node installed? Which version? Who had Postgres? Who had libpq and knew what it was?
- uv installed Python 3.15 automatically. Why couldn't it install libpq too? (It's a C library from the OS, not a Python package.)
- Why doesn't the backend's `DATABASE_URL` say `localhost`? (Inside its container, `localhost` is the backend container itself. Postgres is a different container, called `db`.)
- Run `docker image ls`. How big are the three images? Is that a fair trade for "works everywhere"?
