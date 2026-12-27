# 04: Nebius Object Storage Upload, 24h TTL & One-Click Privacy Purge

**What to build:** Enable direct browser video uploads to Nebius Object Storage (`https://storage.<region>.nebius.cloud` with explicit region name and `NAKI...` static keys) via presigned `PUT` URLs capped at 30 MB for MP4/MOV clips, configure and document the bucket CORS policy allowing browser `PUT`/`GET`/`HEAD` from localhost and the Vercel origin, enforce a 24-hour bucket lifecycle TTL on session prefixes (leaving protected reference cases untouched), and ship the prominent one-click privacy purge button that immediately deletes all session objects and database records.

**Blocked by:** 02: Deterministic Red-Flag Safety Gate & Intake Screening Flow

**Status:** ready-for-agent

- [ ] Upload-URL endpoint rejects files over 30 MB or unsupported MIME types and returns a valid short-lived presigned `PUT` URL scoped to the session prefix.
- [ ] Repeatable bucket setup script/documentation configures both 24-hour TTL lifecycle expiration on session prefixes and browser CORS (`PUT`, `GET`, `HEAD`) for localhost and production Vercel origins.
- [ ] Clicking Delete My Video & Data Now removes all objects under the session prefix and deletes the session database row, returning 404 on subsequent reads.
- [ ] Seam tests verify upload validation, protected reference-case prefix isolation, and complete deletion behavior against a fake storage adapter.
