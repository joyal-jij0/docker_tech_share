# Demo 1: "It works on my machine"

`app.py` is a small Team Rocket Roster web app (Jessie, James, Meowth and Giovanni's Pokémon) with two requirements:

- **Python 3.15** exactly. It uses `lazy import`, the built-in `frozendict`, and `*` unpacking inside comprehensions, which are all new in 3.15.
- **Flask 3.1.3**, pinned in [`pyproject.toml`](pyproject.toml) and locked (with all its sub-dependencies) in `uv.lock`.

Dependencies are managed with [uv](https://docs.astral.sh/uv/). It runs fine on the author's Mac. On almost anyone else's machine it crashes.

## Act 1: It works on my machine (presenter's Mac)

```bash
cd 01-works-on-my-machine
uv run app.py
```

`uv run` finds the Python 3.15 installed on the Mac, creates `.venv`, installs Flask 3.1.3 from `uv.lock`, and starts the app.

Open <http://localhost:8000>. The page shows `Python: 3.15.2`, `Flask: 3.1.3`, and `OS: macOS-...`.

## Act 2: It doesn't work on my friend's machine

Your friend clones the repo and tries to run it.

**With uv, but no Python 3.15 installed:**

```bash
uv run app.py
```

```
error: No interpreter found for Python 3.15 in managed installations or search path

hint: A managed Python download is available for Python 3.15, but Python downloads are set to 'never'
```

**With plain Python 3.14 or older** (`python3 app.py`, or `python app.py` on Windows), it crashes before running a single line:

```
  File "app.py", line 8
    lazy import platform
         ^^^^^^
SyntaxError: invalid syntax
```

**With Python 3.15 but without uv** (running `python3.15 app.py` directly), the dependency is missing:

```
ModuleNotFoundError: No module named 'flask'
```

**Without uv or Python at all**, they get `uv: command not found`, `'python' is not recognized`, or the Microsoft Store opens.

> **Presenter trick:** you can show the failure on your own Mac too. macOS still ships an old Python, so run
> `/usr/bin/python3 app.py` (Python 3.9) and you get the same `SyntaxError`.

> **Discussion:** "Just install Python 3.15!" Now your friend has to install a new Python, maybe break their other projects that need 3.12, install uv, and hope nothing else on their machine is different.
> Then multiply that by every developer, CI server, and production machine.

### About `python-downloads = "never"`

By default uv would *download Python 3.15 automatically*, and `uv run app.py` would just work on your friend's machine.
[`pyproject.toml`](pyproject.toml) turns that off so the demo fails the way most real projects do.

That's worth mentioning in class: **uv fixes the Python version, Docker fixes the whole environment.**
uv can't install system libraries (like `libpq` for Postgres or `ffmpeg`), fix OS differences, or run a database next to your app. A container packages all of that.

## Act 3: Add a Dockerfile, and it works everywhere

The [`Dockerfile`](Dockerfile) writes down the whole environment: Linux, Python 3.15, uv, the locked dependencies, and the command to start the app.
Your friend installs nothing except Docker:

```bash
docker build -t team-rocket .
docker run --rm -p 8000:8000 team-rocket
```

Open <http://localhost:8000>. Now the page shows `Python: 3.15.2`, `Flask: 3.1.3`, and `OS: Linux-...`, on a Windows laptop, a Mac, or a Linux box.

What happened:

- `docker build` read the Dockerfile, downloaded a Debian Linux image that already contains Python 3.15, ran `uv sync --locked` to install the exact versions from `uv.lock`, and copied `app.py` and the frontend (`templates/`, `static/`) in. The result is an **image**.
- `docker run` started a **container** from that image. `-p 8000:8000` connects port 8000 on your laptop to port 8000 inside the container.

Or with Compose, which keeps the flags in [`docker-compose.yml`](docker-compose.yml):

```bash
docker compose up --build      # add -d to run in the background
docker compose down
```

## Running the demo with a friend: suggested git flow

To make the "now I'm adding Docker" moment real, ship the repo in two commits:

```bash
# Commit 1: the app only
git add app.py templates static pyproject.toml uv.lock .python-version README.md
git commit -m "Team Rocket roster app"
git push                                   # friend clones and it fails

# Commit 2: introduce Docker
git add Dockerfile docker-compose.yml .dockerignore
git commit -m "Add Dockerfile"
git push                                   # friend runs git pull, then docker compose up, and it works
```

## Questions to ask the class

- Who had Python 3.15 installed? Who had *any* Python installed? Who had uv?
- Why did the `SyntaxError` happen before Flask was even imported? (Python parses the whole file before running it.)
- Run `docker image ls`. How big is the image? Is that a fair trade for "works everywhere"?
