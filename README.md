# Docker Tech Share

Two hands-on demos that show what Docker actually fixes.

| Folder | What it shows |
| --- | --- |
| [`01-works-on-my-machine`](01-works-on-my-machine) | A React + Flask + Postgres app. uv handles the Python part, but running it without Docker still means installing Node, libpq, and a Postgres server by hand. With Docker it's one `docker compose up`. |
| [`02-ecommerce`](02-ecommerce) | A tiny store split into 3 containers on Docker Swarm. Ship versioned auth images: a good update goes out with no downtime, and a broken one is rolled back to the previous version automatically. Then take auth down completely, and customers who are already logged in can still shop. |
| [`02-ecommerce-compose`](02-ecommerce-compose) | The same store on plain Docker Compose, no Swarm, on port 8081. Each service is its own container: ship the same broken auth release and the Auth light goes red while the shop keeps working. Nothing rolls it back, which sets up the Swarm version. |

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
| 10 min | **Demo 2:** the store on v1, a merged PR that ships a broken v2 that Swarm rolls back on its own, then an auth outage while shopping keeps working. |
| 3 min | Show it live on the Oracle VPS, and recap. |

If you have 15 minutes, only show the backend's libpq crash in Demo 1, and only the broken v2 PR in Demo 2.
If you have 45-60 minutes, let classmates deploy Demo 2 to their own machines and ship their own broken version.

## Docker Explanation (Ayman)
### Tie back to hook
- The problem we just solved was an operating system problem
- Recall from 4061; a kernel is the bridge between processes and the hardware
    - Processes ask the kernel for CPU, memory, files and network through system calls
    - Thanks to the kernel, programs don't have to worry about the hardware they're running on
    - What thjey do havew to worry about is everything above the kernel, including libraries, runtimes, and services; this is called the environment
    - Becuase I didn't have the exact version of every component in the environment installed on my machine, I was not able to run the code
- Docker fixes this by shipping the app together with its entire environment and sharing only the host's kernel
- This allows you to run any code on any system with a docker-compatable os
- There are two things that make this possible: Images and Containers (these are not specific to docker)

### What is an image
- A recipe for your project 
- This is a read-only package of the environment required to run your code
- With one image, you can create one or multiple containers to run your code
- Remember the Dockerfile? That is our recipe; it defines the environent
- The image can then be 

### What is a container
- The meal that comes from the recipe; this is what actually runs the code
- A linux process that is only able to access the things it needs to run your code
- This makes it more lightweight than a VM
- Uses the hosts' kernel, so we don't need to boot a second OS
- With multiple containers you can do more than just run code on any machine

### Transition to second demo
- Deployment
    - Render, vercel, and pretty much every other hosting service uses containers on the beckend
    - These services don't know the first thing about your environment, and they don't have to thanks to containers
    - This means that we can set up our own hosting service, and we will now show you how to!

## Dean and Michael
- Live coding Dockerfile, compose, and dockerignore
- Dockerfile contains instructions used to build
- Docker compose defines all the services(containers) used for the application
- Dockerignore shows which files should be excluded when building the dockerimage

## Joyal

## Recap(Dean)
- Summary
1. **An image packages the environment, not just the code.** Language runtimes, OS libraries like libpq, dependencies, and config are all baked in. Tools like uv pin one language; Docker pins everything.
2. **A container is a running instance of an image.** Same image means the same behavior on Windows, macOS, Linux, or a cloud VPS.
3. **Compose runs multi-container apps** with one file and one command.
4. **Separate containers make it easy to restart, redeploy, or roll back one service without touching the others.**
5. **Version images, not containers.** Every release is a new image tag. With Swarm, a release that fails its health check is rolled back to the previous tag automatically, so health checks are what make that safety net work.
6. Docker works with a case of getting working on different machines, easily deploying to things like VPS, and with fault tolerance/other complex mechanisms used in industry.
- Resources
1. https://www.docker.com/101-tutorial/ Docker 101, overview of docker in general
2. https://docker-curriculum.com/ a tutorial for getting a webapp working with docker
3. https://khromov.se/dockerizing-your-sveltekit-applications-a-practical-guide/ Sveltekit tutorial

- Call to action
1. Try out deploying your project to the cloud, AWS, Oracle, Google, etc.
2. Try out the sveltekit tutorial if you want to see docker in that use.
