# KKD Films Production

The KKD Films Production website: a one-page guest site, inner pages for
services, films and the journal, and an admin panel that edits all of it.

## Requirements

- Node.js 20 or newer
- PostgreSQL (optional). Without it the app stores everything in a JSON file,
  which is perfect locally and unsuitable for production.

## Running locally

```bash
npm install
cp .env.example .env     # then edit it
npm start
```

The site is then on <http://localhost:3000> and the admin panel on
<http://localhost:3000/admin> (login at `/login`).

The first boot creates the admin account and prints its password once. If
`ADMIN_DEFAULT_PASSWORD` is not set the password is `admin123` — change it
immediately from the admin panel.

## Configuration

Every setting is read in `backend/config/index.js` and documented in
`.env.example`.

| Variable | Purpose |
| --- | --- |
| `NODE_ENV` | `production` turns on the startup safety checks below |
| `PORT` | Port to listen on (default `3000`) |
| `HOST` | Interface to bind (default `0.0.0.0`) |
| `DATABASE_URL` | Postgres connection string. Leave empty to use the JSON file store |
| `DATABASE_SSL` | `true` forces TLS without certificate checks, `false` disables it |
| `ADMIN_DEFAULT_PASSWORD` | Password for the admin created on first boot |
| `ADMIN_EMAIL` | Admin address, used as the default recipient |
| `PUBLIC_URL` | Public URL, used to build password-reset links |
| `GMAIL_USER` / `GMAIL_APP_PASSWORD` | Sends password-reset email. Leave empty to disable |

## Deploying

The app is a single long-running Node process, so it needs a host that keeps a
process alive — not a serverless platform. It also writes uploaded images to
`frontend/uploads` on local disk.

The included `Dockerfile` works on any container host or VPS:

```bash
docker build -t kkdfilms .
docker run -p 3000:3000 --env-file .env -v kkd_uploads:/app/frontend/uploads kkdfilms
```

It starts as root for one moment, takes ownership of the uploads and data
directories, then runs the server as the unprivileged `node` user — a mounted
volume arrives root-owned, and without that step every upload fails.

Checklist for a real deployment:

1. Set `NODE_ENV=production`. The app then **refuses to start** while
   `ADMIN_DEFAULT_PASSWORD` is still a placeholder, and warns if `PUBLIC_URL`
   still points at localhost.
2. Set a strong `ADMIN_DEFAULT_PASSWORD`, and `PUBLIC_URL` to the real https URL.
3. Point `DATABASE_URL` at a hosted Postgres database (Neon and Supabase have
   free tiers), then run `npm run migrate:postgres` once to copy the JSON
   content in. On the JSON file store, all content is lost when the instance is
   replaced.
4. Mount a **persistent volume at `/app/frontend/uploads`**, or uploaded images
   disappear on every deploy.
5. Copy the images the site already uses onto that volume. They are not in the
   image (`frontend/uploads` is in `.dockerignore`), so a fresh volume starts
   empty and every stored image would 404. From the machine that holds them:

   ```bash
   # a Docker volume
   docker cp frontend/uploads/. <container>:/app/frontend/uploads/
   # Fly.io
   tar czf - frontend/uploads | fly ssh console -C \
     "tar xzf - -C /app && chown -R node:node /app/frontend/uploads"
   # a VPS or Render disk mounted at /app/frontend/uploads
   rsync -av frontend/uploads/ user@host:/app/frontend/uploads/
   ```

6. Point the host's health check at `/healthz`.
7. Run `npm run check:deploy` on the server and read the output before pointing
   DNS at it.

### Deploying to Fly.io

The included `fly.toml` is written for this app: one machine (sessions live in
memory), the `/healthz` check, and a `kkd_uploads` volume mounted at
`/app/frontend/uploads`. Deploy from an empty directory of state:

```bash
fly auth login
fly launch --no-deploy            # adopts the committed fly.toml
fly volumes create kkd_uploads --size 5 --region bom
fly secrets set \
  DATABASE_URL='postgres://...' \
  ADMIN_DEFAULT_PASSWORD='...' \
  ADMIN_EMAIL='...' \
  PUBLIC_URL='https://<app>.fly.dev' \
  GMAIL_USER='...' GMAIL_APP_PASSWORD='...'
fly deploy
```

`PUBLIC_URL` must match the hostname you actually serve: the `fly.dev` name
until a custom domain is added (`fly certs add yourdomain.com`), then the domain.

Then seed the volume with the existing images (step 5 above) and confirm the
machine is healthy:

```bash
fly ssh console -C "su-exec node npm run check:deploy"
```

(The `su-exec` matters: a console session runs as root, so the check would pass
a writability test that the real server user fails.)

`github.com/aryanNakarmi/KDD-Production` is the repository name; the Fly app name in
`fly.toml` has to be globally unique, so change it if `fly launch` says it is
taken.

### Verifying a deployment

`npm run check:deploy` reads the same environment the app does and reports what
would break in front of a visitor: the placeholder password and `PUBLIC_URL`
(it must be the real https URL, or reset links and HSTS are wrong), whether
Postgres actually answers, whether `frontend/uploads` is writable, and whether
every image the content points at exists on this machine. A missing upload is
the failure a container deploy hides until someone notices the broken images.

It exits non-zero on a failure, so it also works as a release gate:

```bash
npm run check:deploy
```

Two things to know before scaling past one instance:

- **Sessions are held in memory**, so a restart signs the admin out, and
  multiple instances would not share a login.
- **Uploads are written to local disk**, so they only survive if the volume is
  persistent. Moving them to object storage (S3/R2/Cloudinary) is the next step
  for a multi-instance setup.

## Layout

```
backend/
  application/       business rules (auth, content)
  infrastructure/    data store, sessions, TOTP
  interfaces/http/   express app, routes, controllers, middleware
  config/            reads the environment once
  server.js          boot: directories, checks, listen, graceful shutdown
frontend/
  pages/             one HTML file per page
  assets/css|js      guest site and admin panel
  assets/images      logo and default photography
  uploads/           uploaded images (not versioned)
```

Content is served from `/api/site`, which the guest site consumes. If the API
is unreachable the guest site falls back to the defaults built into
`frontend/assets/js/main.js`, so the marketing page still renders.

## Scripts

| Command | Does |
| --- | --- |
| `npm start` | Run the app |
| `npm run dev` | Same, for local work |
| `npm run migrate:postgres` | Copy the JSON content into the Postgres database |
| `npm run check:deploy` | Check this environment is ready to serve the site |
