# Bolo Khata is a static site: no build step, no secret keys.
FROM nginx:1.27-alpine
COPY index.html style.css /usr/share/nginx/html/
COPY src /usr/share/nginx/html/src
EXPOSE 80
HEALTHCHECK CMD wget -qO- http://localhost/ >/dev/null || exit 1
