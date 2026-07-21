# comic-backend

A Node.js + TypeScript backend for a **consistent comic-book generator**. Users upload
photos of one or more characters; the API generates comic panels that keep each
character's identity consistent across panels using identity-preserving diffusion
models on [fal.ai](https://fal.ai).

```
[Upload photos] -> [Register character (face refs + stable seed)]
                        |
                        v
[Scene prompt] -> [Identity model: Flux PuLID / IP-Adapter FaceID]
                        |
                        v
              [Comic-styled, consistent panel image]
```

## How consistency works

Getting the *same* character to appear across many panels is the hard part. This
backend combines three techniques:

1. **Identity adapter** — every panel is generated from the character's reference
   photo through an identity-preserving model (`fal-ai/flux-pulid` by default, or
   `fal-ai/ip-adapter-face-id`). The face is locked to the uploaded photo.
2. **Stable per-character seed** — a seed is assigned at registration and reused
   on every panel, so pose/lighting vary but the character design stays stable.
3. **Reinforced prompt** — the character's name + physical description + a chosen
   style preset are appended to every panel prompt.

> ControlNet (pose/composition) is intentionally left as a follow-up: fal's PuLID
> endpoint does not accept a ControlNet input, so pose control needs a separate
> pipeline. The code is structured (see `src/lib/fal.ts`) so another model can be
> slotted in without touching the routes.

## Setup

```bash
npm install
cp .env.example .env      # then paste your fal.ai key into FAL_KEY
npm run dev               # hot-reloading dev server on :8080
# or
npm run build && npm start
```

Get a key at <https://fal.ai/dashboard/keys>. Without `FAL_KEY`, the server still
runs and non-generation endpoints work, but generation returns HTTP 503.

## Environment variables

| Variable        | Default              | Description                                            |
| --------------- | -------------------- | ------------------------------------------------------ |
| `FAL_KEY`       | —                    | fal.ai API key (required for generation).              |
| `PORT`          | `8080`               | HTTP port.                                             |
| `CORS_ORIGIN`   | `*`                  | Comma-separated allowed origins.                       |
| `DEFAULT_MODEL` | `fal-ai/flux-pulid`  | Default identity model.                                |
| `DATA_FILE`     | `./data/characters.json` | Where character metadata is persisted.            |

## API

### `GET /api/health`
Liveness + whether fal is configured.

### `GET /api/styles`
List comic style presets (`american-comic`, `manga`, `noir`, `cartoon`, `watercolor`).

### `GET /api/models`
List supported identity models.

### `POST /api/characters`
Register a character. Two ways to supply reference photos:

**Multipart (file upload):**
```bash
curl -X POST http://localhost:8080/api/characters \
  -F name="Nova" \
  -F description="young woman, short silver hair, green eyes, red jacket" \
  -F images=@face1.jpg \
  -F images=@face2.jpg
```

**JSON (already-hosted image URLs):**
```bash
curl -X POST http://localhost:8080/api/characters \
  -H 'content-type: application/json' \
  -d '{
    "name": "Nova",
    "description": "young woman, short silver hair, green eyes, red jacket",
    "referenceImageUrls": ["https://.../face1.jpg"]
  }'
```

Response: the created character, including its `id` and stable `seed`.

### `GET /api/characters` · `GET /api/characters/:id` · `DELETE /api/characters/:id`
List, fetch, or remove characters.

### `POST /api/panels`
Generate a single consistent panel.
```bash
curl -X POST http://localhost:8080/api/panels \
  -H 'content-type: application/json' \
  -d '{
    "characterId": "<id>",
    "description": "standing on a rooftop at night, city lights behind",
    "style": "american-comic",
    "imageSize": "portrait_4_3"
  }'
```
Optional: `model`, `seed`, `idWeight` (0–3), `caption`.

### `POST /api/comics`
Generate a multi-panel comic. Panels are rendered in order.
```bash
curl -X POST http://localhost:8080/api/comics \
  -H 'content-type: application/json' \
  -d '{
    "title": "Nova: First Night",
    "characterId": "<id>",
    "style": "noir",
    "imageSize": "landscape_4_3",
    "panels": [
      { "description": "waking up in a dark apartment", "caption": "Where am I?" },
      { "description": "running down a rain-soaked alley" },
      { "description": "confronting a shadowy figure on a bridge" }
    ]
  }'
```
Each panel can override `characterId` and `seed`. Response includes every panel
with its generated `image.url`.

## Project layout

```
src/
  index.ts            Express app + server bootstrap
  config.ts           Env config + HttpError
  types.ts            Shared types
  lib/
    fal.ts            fal.ai client wrapper (upload + generate, per-model input)
    store.ts          JSON-file-backed character store
    styles.ts         Comic style presets
    prompt.ts         Prompt composition
  middleware/
    upload.ts         multer image upload
    errorHandler.ts   async wrapper + central error handler
  routes/
    characters.ts     character CRUD
    generate.ts       /panels and /comics
    meta.ts           /health, /styles, /models
```

## Notes

- Generated images are hosted by fal.ai; the API returns their URLs directly.
- The JSON store is fine for local/prototyping use — swap `src/lib/store.ts` for a
  real database in production.
- Multi-character panels (two registered faces in one image) are not supported by
  single-subject identity models; register characters separately and compose panels
  per character.
