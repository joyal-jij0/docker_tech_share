# Start from the official nginx web server image (small Alpine Linux variant)
FROM nginx:1.27-alpine

# Replace nginx's default site with ours: serve the storefront, route /api/* to shop or auth
COPY nginx.conf /etc/nginx/conf.d/default.conf
# Copy the storefront's HTML, CSS and JS into the folder nginx serves files from
COPY static/ /usr/share/nginx/html/

# Document that nginx listens on port 80 inside the container
EXPOSE 80
