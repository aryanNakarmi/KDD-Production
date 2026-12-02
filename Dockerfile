# KKD Films Production  -  single Node process serving the guest site, the admin panel and
# the content store. Works on any host that runs containers: Fly.io, Render,
# Cloud Run, DigitalOcean App Platform, or a plain VPS behind a proxy.
FROM node:22-alpine

# su-exec lets the entrypoint fix the ownership of a mounted volume and then
# drop to the unprivileged user before the server starts.
RUN apk add --no-cache su-exec

ENV NODE_ENV=production
WORKDIR /app

# Dependencies first, so the layer survives code changes.
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY backend ./backend
COPY frontend ./frontend

# Uploads and the JSON data file are written at runtime and are not versioned.
# Both need to belong to the unprivileged user the app runs as.
RUN mkdir -p /app/backend/data /app/frontend/uploads \
  && chown -R node:node /app/backend/data /app/frontend/uploads

# Starts as root only to claim the volumes, then runs the server as node.
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

# Most hosts inject PORT; 3000 is the local default.
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["node", "backend/server.js"]
