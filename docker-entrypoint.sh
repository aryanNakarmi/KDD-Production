#!/bin/sh
set -e

# Mounted volumes (Fly, Render, a VPS bind mount) arrive owned by root, while the
# app runs unprivileged. Without this the uploads directory is read-only to the
# server and every upload fails with EACCES, which is invisible until an admin
# tries to save an image. Take ownership when we start as root, then always hand
# the process to the same user.
if [ "$(id -u)" = "0" ]; then
  mkdir -p /app/backend/data /app/frontend/uploads
  chown -R node:node /app/backend/data /app/frontend/uploads 2>/dev/null || true
  exec su-exec node "$@"
fi

exec "$@"
