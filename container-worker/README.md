# Edorax web app on Cloudflare Containers

A worker (`src/index.ts`) in front of one container running the Next.js server from `frontend/Dockerfile`.
The worker redirects `edorax.com` to www, sends `/api/v1` and `/integrations/v1` straight to the API, serves
static files from `assets/` at the edge, and sends everything else to the container.

## Release (needs Docker, run from this folder)

```powershell
# 1. Build once, with the API address baked into the Next rewrites.
docker build --platform linux/amd64 -f ../frontend/Dockerfile --build-arg API_URL=https://api.edorax.com --build-arg NEXT_PUBLIC_BROWSER_LAB_IMAGES=https://labs.edorax.com/images -t edorax-web:latest ..

# 2. Copy the static files out of that same image (chunk names must match the image).
#    ADD to assets/, never delete the old files: while the new container rolls out, visitors still
#    get pages from the old one for a minute or two, and those pages ask for the old chunk names.
#    (Deleting them once left the home page without CSS for that minute.)
docker create --name edx edorax-web:latest
docker cp edx:/app/.next/static/. assets/_next/static/
docker cp edx:/app/public/. assets/
docker rm edx
# assets/_headers is kept in git history; do not remove it.

# 3. Push the image and put its tag in wrangler.jsonc (containers[0].image), then deploy.
docker tag edorax-web:latest edorax-web:cfN
npx wrangler containers push edorax-web:cfN
npx wrangler deploy
```

`assets/_headers` must contain:

```
/sw.js
  Cache-Control: no-cache, no-store, must-revalidate

/_next/static/*
  Cache-Control: public, max-age=31536000, immutable
```

## Before and after a release

- **Pick a quiet hour.** There is one container, so the old one stops before the new one is ready. On 24 December 2026 one release switched in a minute, and the next one took about five. Visitors then see the page from `src/updating-page.ts`, which reloads itself.
- **The live tag is not in this repo.** `npx wrangler containers list` gives the id of `edorax-web-webapp`, and `npx wrangler containers info <id>` shows its image. The next release takes the next number.
- **No old `assets/` folder on this machine?** Copy `/app/.next/static` out of the last ten or so images in the registry before you deploy.
- **On a Mac**, set `COPYFILE_DISABLE=1` before you copy the source with `tar`, or hidden `._` files end up in the image.
- **To go back**, wait until the rollout has finished and deploy the old tag. During a rollout, wrangler answers "No changes to be made" and does nothing.

## Cost notes

- One container, `basic` (1/4 vCPU, 1 GiB). Custom sizes need 3 GiB per vCPU, so `basic` is the cheapest 1 GiB option.
- It sleeps after 1 hour without visitors; the worker retries Cloudflare's start-up 503.
- `public/narration` is left out of the image (Dockerfile.dockerignore); audio is served from R2.
