// Load backend/.env (then repo-root .env) if present; real env vars win.
// Imported FIRST by server.ts so env exists before app modules construct
// singletons (HybridRag/embedder) at import time. Keys stay on the server —
// never in git (`.env*` is gitignored).
for (const rel of ['../.env', '../../.env']) {
  try { process.loadEnvFile(new URL(rel, import.meta.url)); } catch { /* optional */ }
}
export {};
