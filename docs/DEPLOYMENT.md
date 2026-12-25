# SoilSync — Deployment

SoilSync runs as **one Node.js web service**: the Express backend serves the API under `/api` and the built React app for every other path. No database and no API keys are required.

---

## Option A — Render (free, recommended for the demo)

1. Push this repository to GitHub (private is fine).
2. Sign in at <https://render.com> with GitHub.
3. **New → Blueprint** → pick the repository. Render reads [`render.yaml`](../render.yaml).
4. Wait for the first build (about 2–4 minutes). Your app is live at `https://soilsync-xxxx.onrender.com`.
5. Open `/api/health` on that URL — it should return `{"ok":true,...}`.

Notes:

- The free plan sleeps after about 15 minutes without traffic, and the first request after that takes around a minute. **Open the site 2–3 minutes before you present.**
- Every push to the main branch redeploys automatically.
- A custom domain can be added under *Settings → Custom Domains*.

## Option B — Docker (Railway, Fly.io, Google Cloud Run, a VPS)

```bash
docker build -t soilsync .
docker run -p 8080:8080 soilsync
# → http://localhost:8080
```

The image runs as a non-root user and exposes a health check on `/api/health`.

## Option C — Plain Node.js server

```bash
npm ci
npm run build
PORT=8080 npm start
```

Put it behind Nginx or Caddy for HTTPS.

---

## Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `PORT` | no (8080) | Port the server listens on |
| `STATIC_DIR` | no | Path to the built frontend if not `frontend/dist` |
| `LLM_BASE_URL` | no | OpenAI-compatible endpoint for the optional rephraser |
| `LLM_MODEL` | no | Model name, e.g. `gemini-2.5-flash` |
| `LLM_API_KEY` | no | Key for that endpoint — **server-side only, never in the browser** |
| `VITE_API_BASE` | no (build time) | Only if the frontend is hosted separately from the API |

### Adding a free LLM later (optional)

SoilSync gives grounded, cited answers without any model. A model only makes the wording friendlier.

- **Gemini (Google AI Studio):** create a key at <https://aistudio.google.com>, then set
  `LLM_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai`, `LLM_MODEL=gemini-2.5-flash`, `LLM_API_KEY=<key>`.
- **Groq:** `LLM_BASE_URL=https://api.groq.com/openai/v1`, `LLM_MODEL=llama-3.3-70b-versatile`.

Check the provider's current free-tier limits before the event. If the model fails, times out, or writes a number that is not in the sources, SoilSync silently falls back to the grounded answer.

---

## Before demo day

- [ ] `npm test` and `npm run build` pass.
- [ ] `/api/health` responds on the live URL.
- [ ] Advisor tab → "Sow wheat now" returns a live (not `SAMPLE`) window.
- [ ] Open the site a few minutes before presenting (free-plan cold start).
- [ ] Keep a screen recording of the full flow as a fallback.
