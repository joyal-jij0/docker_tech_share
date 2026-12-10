FROM node:24-alpine

WORKDIR /app

# Install dependencies first so this layer is cached until package*.json change.
COPY package.json package-lock.json ./
RUN npm ci

COPY index.html vite.config.js ./
COPY src/ src/
RUN npm run build

EXPOSE 8000

# --host listens on all interfaces, so the published port reaches it from outside the container.
CMD ["npm", "run", "preview", "--", "--host"]
