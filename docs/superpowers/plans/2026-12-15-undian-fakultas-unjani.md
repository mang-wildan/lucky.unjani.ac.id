# Undian Fakultas UNJANI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

> **Amendemen 2026-12-15/16:** Setelah implementasi awal, pengguna mengoreksi model peserta menjadi **Unit Kerja + Nama**; urutan A–Z memakai **Nama**, sedangkan pengumuman publik hanya menampilkan **Unit Kerja + hadiah**. Logo resmi yang diunggah pengguna dipakai di atas latar putih, dan tema aplikasi diubah menjadi latar putih. Langkah historis di bawah yang menyebut `name` sebagai nama fakultas sudah digantikan oleh design doc yang diperbarui dan migrasi `database/migrations/001-unit-kerja-dan-nama.sql`.

> **Amendemen 2026-12-16 (10 varian layar depan):** Roda lama diganti 10 varian panggung mandiri di `public/js/variants/` (Kocok Bola, Papan Putar, Amplop Bersegel, Kartu Terpilih, Papan Marmer, Brankas, Tirai Seremoni, Nota Undian, Tipografi Kinetik, Domino) dengan pemilih di footer/query string dan default 01 Kocok Bola. Alur backend/API, modal hasil, ringkasan, dan data tetap sama. Langkah historis yang menyebut roda, `wheel.js`, atau animasi 4,5 detik sudah digantikan oleh implementasi ini; lihat README, design doc bagian 15, dan `docs/verification.md`.
>
> **Addendum 2026-12-16 (11 varian + pilihan admin):** Roda kembali sebagai varian ke-11; pemilih footer/`?varian` diganti panel **Tampilan Layar Depan** di admin dengan penyimpanan `events.display_variant`, auto-switch layar depan, dan mode pratinjau aman `/?preview=<kunci>`. Lapisan UI/motion baru ditambahkan. Lihat addendum di akhir dokumen dan `docs/verification.md`.

**Goal:** Build the server-authoritative UNJANI faculty prize-draw app: 9 active participants, 9 prizes (7 Mobil 2026 + 2 Mobil 2023), a public projector wheel that never reveals names early, and a single-admin dashboard.

**Architecture:** One Express app serves the static front page, public JSON API, and server-rendered EJS admin, all backed by MySQL. Draw state, alphabetical order, prewinner assignments, transactions, audit logs, and anti-double-spin constraints live on the server. The front is vanilla HTML/CSS/JS with no build step; admin forms are ordinary POST/redirect/GET requests.

**Tech Stack:** Node.js 20+ (local Node 25), Express 5, EJS, mysql2/promise, express-session, helmet, dotenv, MySQL 8/MariaDB 10.4+, node:test, vanilla JS/CSS.

**Spec:** [Approved design doc](../specs/2026-12-15-undian-fakultas-unjani-design.md)

## Global Constraints

- Seed **11 Unit Kerja** (exact faculties listed in the spec), all active, with **Nama** empty. An event starts only with **exactly 9 active participants** who all have a Nama, **exactly 2 active prewinners**, and **9 prize units**: 7 Mobil 2026 + 2 Mobil 2023.
- Order is server-side alphabetical A–Z **by Nama** (`utf8mb4_unicode_ci`, Unit Kerja as tie-breaker), frozen into `assignments.turn_no` at start. The front must never receive order, Nama/Unit Kerja, prewinners, or year assignments before a spin.
- Public API payloads: `GET /api/state` = `{status, drawn, total, runId}` only; `GET /api/summary` returns winners only when `finished`; `POST /api/spin` returns only the current result.
- The wheel spins first, then the front calls `/api/spin`; the backend alone decides the next participant. The spin transaction uses a row lock plus unique constraints. `runId` + `expectedDrawn` reject stale screens.
- No localStorage/sessionStorage as data storage, no browser-side winner RNG, no external CDN at runtime, no framework build step.
- All SQL uses prepared statements. Participant names/IDs, prewinner selections, and spin bodies are validated server-side.
- Node dependencies stay limited to `express`, `ejs`, `mysql2`, `express-session`, `helmet`, `dotenv`; password hashing uses built-in `crypto.scrypt`.
- Security: scrypt + `timingSafeEqual`, session regeneration at login, CSRF token on every admin form, JSON-only same-origin spin endpoint, secure headers/CSP, generic public errors, hashed/no default password, login throttling.
- UI: palette from the spec, Russo One headings + Inter body self-hosted, 44px targets, visible focus, contrast >= 4.5:1 for normal text, `prefers-reduced-motion`, SVG icons only, responsive 375–1920px.
- `ui-ux-pro-max --design-system` was tried twice and returned generic indigo/blue or violet/blue suggestions that contradict the approved green/gold brief. Do not persist or apply those palettes. Use the approved palette/fonts plus the verified targeted UX rules: visible focus, focus not obscured, reduced motion, confirmation before destructive actions, accessible authentication (paste allowed, error announced), success feedback, and modal focus handling.
- All DB timestamps are application-generated WIB (`Asia/Jakarta`) strings, because MySQL server timezone on AApanel is not guaranteed. No reliance on `CURRENT_TIMESTAMP` for audit/draw times.
- Use `ponytail:` comments for deliberate ceilings: in-memory admin sessions (single process), in-memory login throttle, single event, polling instead of WebSockets.
- Deployment target is CentOS AApanel behind Nginx/HTTPS. Tests run locally on Windows + XAMPP MariaDB. Final response must state limitations.

## Review Focus

- **Stale screen / concurrent spin:** a second tab or a screen after reset must get `409` and create no extra draw. Test in Task 5 with two concurrent spin calls from the same `runId`/`expectedDrawn`.
- **Future-winner leak:** `/api/state`, `/api/summary` before completion, and front HTML/assets must not contain names, prewinner IDs, or year assignments. Test in Task 6 with HTTP assertions.
- **Non-atomic configuration/start:** bad active-count or prewinner input must leave status `draft`, zero assignments, and zero draws. Test in Task 4.
- **Hostile/edge names:** control characters, leading formula characters in CSV, Unicode length, and case-insensitive duplicates must not break sorting, XSS escaping, or exports. Test in Task 3 and Task 9.
- **WIB + proxy/session edge:** audit timestamps must be WIB even on a UTC server, and admin cookie/CSRF/login must work through the AApanel reverse proxy with `TRUST_PROXY=1`. Test in Task 2 (`formatWib`) and Task 8 (login/CSRF HTTP); deployment smoke check in Task 10.

---

### Task 1: Foundation, database, and DB access

**Files:**
- Create: `package.json`, `.gitignore`, `.env.example`, `src/config.js`, `src/db.js`, `database/schema.sql`, `database/seed.sql`, `scripts/setup-db.js`

**Interfaces:**
- Produces `config = {nodeEnv, isProduction, host, port, trustProxy, db:{host,port,user,password,database,connectionLimit}, session:{secret,name,hours}}`.
- Produces `pool`, `query(sql, params) -> rows`, `execute(sql, params) -> result`, `withTransaction(fn) -> result`, `formatWib(date) -> "YYYY-MM-DD HH:mm:ss"`, `nowWib() -> string`, `closePool()`.
- Produces `npm run db:setup` which applies schema + seed idempotently to `DB_NAME`.

- [ ] **Step 1: Initialize git and package metadata**

Run `git init`; create `package.json` (`"type":"module"`, scripts `start`, `dev`, `test`, `db:setup`, `admin:create`), `.gitignore` (node_modules, .env, logs, screenshots temp), and install only the six runtime dependencies.

- [ ] **Step 2: Write the schema and seed**

`database/schema.sql` uses InnoDB, `utf8mb4_unicode_ci`, and these tables/constraints:

- `admins(id, username UNIQUE, password_hash, created_at)`
- `participants(id, name UNIQUE, active TINYINT, created_at, updated_at)`
- `prizes(id, label, year, unit_no, UNIQUE(year, unit_no))`
- `prewinners(participant_id PK, prize_year, created_at, FK participants ON DELETE CASCADE)`
- `events(id PK, status ENUM('draft','running','finished'), run_no, started_at, finished_at, updated_at)`
- `assignments(id, participant_id UNIQUE, prize_id UNIQUE, turn_no UNIQUE, created_at, FKs RESTRICT)`
- `draws(id, assignment_id UNIQUE, participant_id UNIQUE, prize_id UNIQUE, prize_year, turn_no UNIQUE, drawn_at, FKs RESTRICT)`
- `audit_logs(id, actor, action, detail, ip, created_at, INDEX(created_at))`

`database/seed.sql` inserts the 11 exact faculty names from the spec (all active), the 2 Mobil 2023 units, the 7 Mobil 2026 units, and the single draft event row. It must be safe to rerun (`INSERT IGNORE` / existence checks) without creating duplicate prizes or participants.

- [ ] **Step 3: Implement config, DB helpers, and setup script**

`src/db.js` uses a mysql2 pool with `dateStrings:true`; no `multipleStatements` in app code. `withTransaction` acquires a connection, begins, commits/rolls back, and always releases. `formatWib` uses `Intl.DateTimeFormat` with `timeZone:'Asia/Jakarta'` so it is independent of host timezone. `scripts/setup-db.js` uses dotenv, connects with `multipleStatements:true`, runs schema then seed, and exits non-zero with a readable message on failure.

- [ ] **Step 4: Verify against local MySQL**

Start local MariaDB/MySQL, configure a local `.env` (not committed), create the dev database, run `npm run db:setup`, then run a SQL check expecting participants=11, prizes=9, Mobil2026=7, Mobil2023=2, events=1 with status `draft`.

- [ ] **Step 5: Commit**

`git add` the scaffold/schema files and commit `chore: scaffold Node/Express and MySQL schema`.

---

### Task 2: Auth primitives, WIB/CSRF helpers, admin CLI

**Files:**
- Create: `src/auth.js`, `scripts/create-admin.js`, `tests/unit.test.js`
- Modify: `package.json` test script already present; no existing files expected.

**Interfaces:**
- `hashPassword(password) -> Promise<string>` in `scrypt$N$r$p$salt$hash` format; `verifyPassword(password, stored) -> Promise<boolean>`.
- `createSessionMiddleware(config)`, `issueSession(req, admin)`, `requireAdmin(req,res,next)`, `requireCsrf(req,res,next)`, `ensureCsrf(req)`, `csrfMatches(expected, supplied)`.
- `MIN_PASSWORD_LENGTH = 10`; `isLoginLimited(ip)`, `recordLoginFailure(ip)`, `clearLoginFailures(ip)`.
- CLI: `npm run admin:create -- <username>` reads `ADMIN_PASSWORD` when set, otherwise prompts twice without echo; upserts the admin and writes an audit row.

- [ ] **Step 1: Write failing unit tests**

`tests/unit.test.js` covers: scrypt round-trip and wrong password; CSRF token constant-time comparison and mismatch; WIB formatting of `2026-12-15T08:56:17.000Z` → `2026-12-15 15:56:17`; login limiter blocks after 5 failures and clears after success. Run `npm test`, expect failures for missing module exports.

- [ ] **Step 2: Implement `src/auth.js`**

Password format/params, timing-safe compare, 32-byte random CSRF token, session cookie config (`HttpOnly`, `SameSite=Lax`, `secure:'auto'`, custom name, 8h timeout), session regenerate helper, admin/CSRF middleware, throttler. Session store is default memory; add `ponytail:` comment about single-process ceiling.

- [ ] **Step 3: Implement CLI `scripts/create-admin.js`**

Validate username, require password length, hash, upsert, audit `admin_create`/`admin_upsert` with actor `cli`; never print the password. Run it manually against the local dev DB, then check the row exists and the hash is not plaintext.

- [ ] **Step 4: Run tests and commit**

`npm test` must pass the unit tests. Commit `feat: add auth, WIB helpers, and admin CLI`.

---

### Task 3: Validation, participant CRUD, prewinner selection

**Files:**
- Create: `src/validate.js`, `src/draw.js`, `tests/test-db.js`, `tests/integration.test.js`
- Modify: none (add imports as needed).

**Interfaces:**
- `DomainError(message, status=400, code='VALIDATION')`; `cleanName(value) -> string`; `parsePositiveInt(value) -> number`.
- `addParticipant(name, actor, ip)`, `renameParticipant(id, name, actor, ip)`, `setParticipantActive(id, active, actor, ip)`, `removeParticipant(id, actor, ip)`, `setPrewinners(ids, actor, ip)`.
- All mutating functions lock the `events` row in a transaction and reject when status is not `draft` (`DomainError` 409 `CONFIG_LOCKED`).

- [ ] **Step 1: Build a safe test DB helper**

`tests/test-db.js` reads `.env`, requires `TEST_DB_NAME` (or defaults to `unjani_undian_test`) ending in `_test`, refuses any other name, drops the known tables with FK checks disabled, applies `schema.sql` + `seed.sql`, and exposes `resetTestDb()`/`closeTestDb()`. Set `process.env.DB_NAME` to the test DB before dynamically importing app modules.

- [ ] **Step 2: Write failing integration tests**

Cases: add valid participant; trim/collapse whitespace; reject empty, >100 chars, and control chars; case-insensitive duplicate rejected (e.g. `fakultas hukum`); rename; activate/deactivate; delete; deactivating or deleting a prewinner removes its prewinner row; selecting exactly 2 distinct active prewinners saves and logs; 1/3/duplicate/inactive selections are rejected; all actions write audit rows with actor/IP.

- [ ] **Step 3: Implement validation and domain functions**

Name validation per spec; SQL prepared statements; catch `ER_DUP_ENTRY` and map to a clear `DomainError`; prewinner validation inside the transaction; audit details include old/new names and status. Deactivating a prewinner must delete its prewinner selection in the same transaction.

- [ ] **Step 4: Run tests and commit**

`npm test` passes. Commit `feat: add participant and prewinner management`.

---

### Task 4: Event start, A–Z snapshot, public state

**Files:**
- Modify: `src/draw.js`, `tests/integration.test.js`

**Interfaces:**
- `startEvent(actor, ip)` → starts the single event, increments `run_no`, snapshots assignments, returns `{runId}`.
- `getPublicState()` → `{status, drawn, total, runId}` with numeric values only.
- Test helpers accept `activeIds`/`prewinnerIds` so tests can configure a known 9-of-11 roster.

- [ ] **Step 1: Write failing tests**

Configure nine active participants (leave two inactive; choose two known prewinners). Assert:

- start fails and writes no assignments if active count ≠ 9 or prewinner count ≠ 2;
- successful start creates 9 assignments in A–Z order, the two prewinners receive Mobil 2023, the other seven receive Mobil 2026;
- every prize unit is used exactly once; event is `running`, `run_no` increased;
- participant/prewinner mutations after start fail with 409 and no change;
- `getPublicState()` has exactly `status/drawn/total/runId`, no names.

- [ ] **Step 2: Implement start and public state**

`startEvent`: transaction, lock `events`, validate `draft`, load active participants ordered by `name COLLATE utf8mb4_unicode_ci`, validate 9; load prewinners, validate 2 active; load prizes and validate 2×2023 + 7×2026; assign 2023 to prewinners and 2026 to the rest in A–Z order; insert assignments with turn 1–9; update event; audit; commit. Any failure rolls back without partial rows. `getPublicState` counts prizes/draws and returns no additional columns.

- [ ] **Step 3: Run tests and commit**

`npm test` passes. Commit `feat: snapshot alphabetical order and secret prize assignments`.

---

### Task 5: Spin transaction, stale-state guard, undo/reset, summary

**Files:**
- Modify: `src/draw.js`, `tests/integration.test.js`

**Interfaces:**
- `spin({runId, expectedDrawn, actor='front', ip})` → `{winner:{name,year,label}, drawn, total, finished}`; throws `DomainError(409,'STALE_STATE')` on status/runId/count mismatch.
- `undoLastDraw(actor, ip)`, `resetEvent(actor, ip)`, `getSummary()` (null unless finished), `listResults()`.

- [ ] **Step 1: Write failing tests for the happy path**

After start, call spin nine times with increasing `expectedDrawn` and check: winners follow the assignment turn order; years match the two prewinners/seven others; `drawn` increments; after the ninth, status is `finished`; summary contains exactly 9 rows in turn order; before finish summary is null; `listResults` contains only drawn rows.

- [ ] **Step 2: Write failing tests for concurrency and stale screens**

From a started event with zero draws, call spin twice concurrently with the same `{runId, expectedDrawn:0}`. Expect exactly one fulfilled promise, one `409 STALE_STATE`, and exactly one draw in DB. Reject stale `runId`/`expectedDrawn` and a non-running event without adding draws.

- [ ] **Step 3: Write failing tests for undo/reset**

Undo after a draw removes the last draw and restores `finished → running` when needed; undo with no draws fails; assignment rows stay. Reset clears all draws and assignments, sets `draft`, keeps participants, active flags, prewinner selection, and audit rows. After reset, config mutations work again.

- [ ] **Step 4: Implement all functions**

Use `SELECT ... FOR UPDATE` on the event row, then the next un-drawn assignment. Insert draw with explicit WIB time, insert audit, mark finished when no un-drawn assignment remains, commit. Map `ER_DUP_ENTRY` to 409. Undo deletes the highest `turn_no` draw and audits; reset deletes draws then assignments and audits; both lock the event.

- [ ] **Step 5: Run tests and commit**

`npm test` passes (including the concurrency test). Commit `feat: add transactional spin with undo, reset, and summary`.

---

### Task 6: Express app, public JSON API, HTTP no-leak tests

**Files:**
- Create: `src/app.js`, `routes/public.js`, `server.js`
- Modify: `tests/integration.test.js`

**Interfaces:**
- `createApp() -> express app`; `server.js` imports dotenv, checks config, listens on `config.host:config.port`.
- Public routes: `GET /api/state`, `POST /api/spin`, `GET /api/summary`; no-store on all; same-origin JSON-only spin.

- [ ] **Step 1: Write failing HTTP tests**

Start the app on an ephemeral port in the integration test. Assert:

- `/api/state` returns only allowed keys, no seed participant names, no `2023`/`2026` strings, and `Cache-Control: no-store`;
- `/api/summary` before finish returns 409 with no winner names;
- `POST /api/spin` with form content type or invalid JSON returns 415/400; valid JSON after start returns the current winner and no future winners;
- 404 behavior is sane.

- [ ] **Step 2: Implement the app and routes**

Helmet CSP (self scripts/styles/fonts, no inline script), JSON/urlencoded body limits, session middleware, static public assets, public routes, generic JSON error handler, 404 handler. Spin route validates JSON content type and same-origin `Origin` (allow absent Origin for non-browser clients), then calls the service and maps `DomainError`. Include `ponytail:` comments for memory session store and polling instead of WebSockets.

- [ ] **Step 3: Run tests and commit**

`npm test` passes. Commit `feat: expose server-authoritative public draw API`.

---

### Task 7: Public front UI (wheel, progress, modal, confetti, summary)

**Files:**
- Create: `public/index.html`, `public/style.css`, `public/js/front.js`, `public/js/wheel.js`, `public/js/confetti.js`, `public/fonts/*` + font license files
- Modify: `tests/integration.test.js` (asset/no-leak assertion), `src/app.js` only if static routing needs it

**Interfaces:**
- `wheel.js`: draw wheel with N "MOBIL" segments at rotation; `spinToRandomCenter(segmentCount, durationMs, reducedMotion)` → Promise final rotation; 5–8 turns, exact easeOutQuart `1-(1-t)^4`.
- `confetti.js`: `launchConfetti(canvas, {duration, colors})`, disabled under reduced motion.
- `front.js`: polls `/api/state`, renders draft/running/finished; click → animation → `POST /api/spin` → native `<dialog>` result → progress/remaining update → summary on completion.

- [ ] **Step 1: Self-host fonts**

Fetch Russo One regular and Inter 400/500/600/700 latin WOFF2 (or one verified variable file) from Google Fonts; add licenses; define `@font-face` with `font-display:swap`. Verify files exist and are non-empty. Do not add an external CSS/font URL to the page.

- [ ] **Step 2: Build semantic HTML and design tokens**

`index.html`: header/title, two-column stage (wheel canvas left, progress/panel/SPIN right) becoming vertical on mobile, result `<dialog>` with accessible name, summary section, `aria-live` status, noscript message. CSS: approved dark green/gold tokens, Russo One headings + Inter body, glow restrained, no emoji, gold CTA with dark text, focus-visible rings, 44px targets, reduced-motion rules, responsive breakpoints. Do not put participant names or years in HTML.

- [ ] **Step 3: Implement wheel drawing and state polling**

HiDPI canvas scaling via ResizeObserver; segments = `total - drawn`; all labels `MOBIL`; alternating green/gold wedges with readable label colors; pointer at top. Load `/api/state`, show draft/running/finished, update dots and "Undian ke-N dari 9"; poll every ~3 seconds only while idle/summary and pause while spinning/dialoging. Phase 3 manual browser check may use SQL/service seeding to start an event.

- [ ] **Step 4: Implement spin, modal, confetti, summary**

SPIN disables button; normal motion runs 4.5s easeOutQuart and lands at the center of a random segment; reduced motion skips this. After animation, call API with `runId`/`expectedDrawn`; on success show name + label in `<dialog>` and confetti (normal motion only); on error reset button and sync state; on `409` reload state. "Lanjut" closes dialog, redraws remaining segments, advances progress; after the 9th, "Lihat Ringkasan" fetches `/api/summary` and renders 9 cards. `cancel` on the dialog is prevented; focus returns to SPIN; announce results. Never use browser storage.

- [ ] **Step 5: Verify no leak and commit**

Add/extend HTTP test: `/` HTML contains no seed names, no prewinner IDs/order, no "Mobil 2023"/"Mobil 2026"; run `npm test`. Perform browser visual checks at 1920×1080 and 390×844 for draft/running/summary and reduced motion. Commit `feat: build projector wheel and result experience`.

---

### Task 8: Admin login/logout and authenticated shell

**Files:**
- Create: `views/login.ejs`, `routes/admin.js`, `public/js/admin.js` (minimal for now)
- Modify: `src/app.js`, `src/auth.js` if needed, `tests/integration.test.js`

**Interfaces:**
- `GET/POST /admin/login`, `POST /admin/logout`, protected `GET /admin` placeholder that Task 9 replaces.
- `router` uses ensure-CSRF + requireAdmin + requireCsrf as specified.

- [ ] **Step 1: Write failing HTTP tests**

Insert a test admin with a scrypt hash. Without cookie, `/admin` redirects to login. GET login obtains session cookie + token; POST bad password returns 401 with generic error and audit; correct password returns 302 to `/admin` with regenerated cookie; with cookie `/admin` returns 200; a protected POST without CSRF returns 403; login over throttle returns 429. Allow ~verified with real HTTP.

- [ ] **Step 2: Implement login/logout/session flow**

Login form with visible labels, `autocomplete`, CSRF, `role=alert` error, paste allowed. Verify password, check limiter, audit success/failure, regenerate session, set admin id/username, new CSRF token, redirect 303. Logout is POST + CSRF, destroys session, clears cookie. `/admin` placeholder uses `views/admin.ejs` minimal header/logout, no participant data yet.

- [ ] **Step 3: Run tests and browser check**

`npm test` passes; verify login, wrong-password message, logout. Commit `feat: add admin authentication and CSRF-protected session`.

---

### Task 9: Admin dashboard, monitor, audit, CSV

**Files:**
- Create: `views/admin.ejs` (replace placeholder), `public/js/admin.js`, `src/csv.js`, `public/style.css` admin sections
- Modify: `src/draw.js`, `routes/admin.js`, `tests/unit.test.js`, `tests/integration.test.js`

**Interfaces:**
- `getAdminPageData()` → `{event, activeCount, requiredActive, prewinnerIds, participants, order, monitor, prizesByYear, remainingTotal, logs, canStart}`; `getMonitorData()` → live subset.
- Admin routes: participant add/update/toggle/delete, prewinners, event start/undo/reset, `GET /admin/monitor.json` (session), `GET /admin/export.csv`.
- `csvField(value)`, `resultsToCsv(results)`.

- [ ] **Step 1: Write failing unit tests for CSV safety**

Quote commas/quotes/newlines, neutralize leading `=`, `+`, `-`, `@`, tabs, CR (e.g. `=CMD()`), and keep normal names intact. Run `npm test`, expect failures before `src/csv.js`.

- [ ] **Step 2: Write failing tests for admin data and routes**

After starting a configured event, `getAdminPageData()` shows 9 active, two prewinner IDs, A–Z order, and monitor rows with drawn status; `/admin/monitor.json` requires auth; admin add-participant form with valid CSRF inserts a row; without CSRF 403; export returns CSV content type and existing draws; audit log includes actions.

- [ ] **Step 3: Implement admin data functions and CSV**

`getAdminPageData`/`getMonitorData` use snapshot assignments after start and active A–Z preview before start. All numeric conversions explicit. CSV uses UTF-8 BOM, CRLF, quote escaping, formula neutralization, admin-only auth, and logs `export_csv`. Add tests for audit contents and monitor status.

- [ ] **Step 4: Build dashboard UI**

Sections: header/status/logout/export; event controls with confirmations; participant management (add/edit/toggle/delete, active count x/9); read-only prizes; two prewinner dropdowns (draft only) with secret labels; A–Z order reference (draft or snapshot); monitor table; audit log. Hide/disable config controls once not draft; server rejects anyway. Error/success flash via session with `role=alert` / status region; visible labels; `aria-label` for inline row actions; responsive layout. `admin.js`: confirm forms via `data-confirm`, poll monitor JSON every ~4s while running, re-render safely with `textContent`, stop on finished and reload on status change.

- [ ] **Step 5: Browser verification and commit**

Full flow: login → 9 active → 2 prewinners → start confirmation → front spin → monitor updates → undo → reset → CSV → log. Check mobile admin and keyboard operation. `npm test` passes. Commit `feat: build admin dashboard, monitor, audit, and CSV export`.

---

### Task 10: README, AApanel deployment, final verification

**Files:**
- Create: `README.md`, `docs/verification.md`
- Modify: `.env.example`, `.gitignore`, maybe `package.json` scripts/e2e helper

**Interfaces:**
- README gives local XAMPP/Node and AApanel deployment path, env values, DB import/setup, admin create, test, and security/limitations.

- [ ] **Step 1: Write README**

Include prerequisites, install, `.env`, DB setup (Windows + mysql CLI), create admin, local run, test DB setup (`TEST_DB_NAME=..._test`), AApanel steps (MySQL DB/user, Node 20+, `npm ci --omit=dev`, Node project, Nginx reverse proxy, HTTPS, `TRUST_PROXY=1`), reset semantics, and all known limitations from the spec.

- [ ] **Step 2: Run final automated checks**

Fresh DB reset → `npm run db:setup`; `npm test` passes all tests; verify production-ish start with `NODE_ENV=production TRUST_PROXY=1` on local HTTP only for headers and no stack traces (document that secure cookies require HTTPS). Check server starts with missing SESSION_SECRET failing clearly.

- [ ] **Step 3: Run final browser E2E and UX checklist**

Using real admin and front in a browser: configure 9, set two 2023 prewinners, start, run all 9 spins, confirm last modal → summary, verify wheel segments reduce, no name before result (inspect DOM/network), reduced-motion path, keyboard/focus, contrast spot checks, 1920×1080 + 390×844 screenshots. Verify CSV contents and audit entries. Leave local DB in a clean draft state with 11 active participants and no prewinner after testing.

- [ ] **Step 4: Record limitations and commit**

`docs/verification.md`: commands/output summary, UX checklist results, limitations (in-memory sessions, public front, single event, fixed prizes, AApanel-specific setup not executed on a real CentOS host). Commit `docs: add deployment guide and verification report`.

---

## Addendum 2026-12-16 — 11 Varian, Pilihan Admin, dan Lapisan Motion

Amendemen lanjutan yang sudah dieksekusi (menggantikan task pemilih footer/`?varian` pada rencana awal):

1. **Data & API:** tambah `events.display_variant` (schema + migrasi `002-display-variant.sql`), `setDisplayVariant` (validasi 11 opsi, transaksi, audit `variant_set`), kunci `variant` di `getPublicState`, data `displayVariant`/`activeVariant`/`variantOptions` di admin, dan route `POST /admin/settings/variant` dengan CSRF.
2. **Varian ke-11:** `public/js/variants/roda.js` (Canvas 2D + pointer/hub SVG): roda klasik dengan segmen mengikuti sisa hadiah, idle drift, spin mulus, plakat hasil; plus 11 ikon varian SVG dan `stage-orbit.svg`.
3. **Admin:** panel `#tampilan` berisi 11 kartu radio, badge aktif, tautan pratinjau, dan tombol simpan; sinkronisasi `is-selected` lewat JS; gaya kartu responsif 4/3/2/1 kolom.
4. **Front:** bootstrap state → pilih varian server → boot screen → mount panggung; auto-switch varian lewat polling tanpa reload; mode pratinjau aman tanpa `POST /api/spin`; footer read-only; status pill; tombol busy/spinner; modal bertahap; transisi panggung; `overflow-x: clip` untuk orbit.
5. **Motion:** `roda` baru, easing pegas/overshoot pada amplop, kartu, brankas, tirai, domino, tipografi, dan papan; bouncing ball; motion ambien (orbit, float, glint, tassel, watermark, bolt, dll.); reduced-motion override.
6. **Test:** 35 tests (2 baru untuk `setDisplayVariant` dan route admin); aset 13 modul + 11 ikon + orbit; state publik `variant`.
7. **Dokumentasi & bukti:** README, laporan verifikasi, addendum spec/plan, screenshot `11-varian.png`, `admin-tampilan.png`, modal/ringkasan baru; migrasi 002 diterapkan ke DB pengembangan dan server dijalankan ulang.

Status: selesai dan terverifikasi; lihat [laporan verifikasi](../../verification.md).

---

## Addendum 2026-12-16 (lanjutan) — Koreografi Tiga Panggung

Amendemen yang sudah dieksekusi untuk mengurangi monotonisasi tiga varian:

1. **Amplop Bersegel:** tulis ulang `amplop.js` + aturan CSS; tambah segel dua belahan (clip-path zigzag), glyph rosette, interior hijau, crest, surat 3D, aura, cincin ledak, percikan, sapuan cahaya, dan kata per kata. Durasi 2,9 dtk + 1,6 dtk.
2. **Kartu Terpilih:** tulis ulang `kartu.js` + CSS; tambah ornamen punggung `kartu-back.svg`, fase deck → split → riffle → fan, tumble 3D (`rotateY`/`rotateZ`/`rotateX`), cincin, percikan, crest, kata per kata, footer ornamen. Durasi 2,7 dtk + 1,5 dtk.
3. **Tipografi Kinetik:** tulis ulang `tipografi.js` + CSS; poster tiga kata, animasi per huruf, cincin teks SVG, ticker, reveal kata per kata, crest, hadiah. Durasi 2,6 dtk + 1,5 dtk.
4. **Shared:** `setMaskedWords` dan `rosetteBadge` di `_shared.js`; motif `seal-rosette.svg` dan `kartu-back.svg`; deskripsi/timing di `index.js`.
5. **Verifikasi:** 35 test lulus; alur nyata tiga varian di DB tes; teks panjang desktop/mobile; reduced motion; preview slow-motion; screenshot storyboard dan hero; 11-varian dan admin diperbarui.
6. **Deployment:** salin aset statis ke server live tanpa restart; server live tidak dihentikan agar acara operator tetap berjalan.

---

## Addendum 2026-12-16 (lanjutan) — Kartu Terpilih Versi Mewah

1. **Rancang ulang `kartu.js`:** pose sebar 8 kartu, pose istirahat, 22 percikan, 3 cincin, sinar, keyframe kocok → riffle → lempar → sebar → formasi; reveal flip 540° dua lapis dengan tumble dan konten bertahap; pose akhir di-inline dan state `is-shuffled`/`is-revealed`/`is-flipped`.
2. **`variants.css`:** `.kartu-rays` dengan `conic-gradient` dan mask; opacity kartu belakang 0,84 saat sebar dan 0,66 saat hasil; blok reduced-motion `.front-v2 *` mematikan animasi/transisi agar state akhir instan; guard `--choreo-version: 3`.
3. **`index.js`:** deskripsi, teks status, dan timing Kartu Terpilih (3,3 dtk + 1,9 dtk).
4. **Verifikasi:** 35 test lulus; tiga undian nyata di DB tes (5,9–6,2 dtk) termasuk nama panjang; mobile 390×844; reduced motion (0 animasi, flip final, sinar 0,62); guard v3; screenshot storyboard Kartu 8 fase, storyboard tiga panggung, hero, dan admin.
5. **Deployment:** salin aset statis ke live tanpa restart; event operator tetap berjalan.

---

## Addendum 2026-12-16 (lanjutan) — Kartu Satu Layar Penuh, Tidak Terpotong

1. **CSS:** `.vm-kartu` overflow visible; `.front-page.is-kartu-stage .front-main` overflow clip; `.kartu-screen-rays` fixed satu layar penuh dengan mask; guard `--choreo-version: 4`.
2. **`kartu.js`:** pengukuran ruang aman (header, panel, footer, viewport), slots `u/v` dengan bounding box terotasi, pengecilan skala, pose scatter/rest/overshoot/arrive, penerapan ulang saat resize, lapisan sinar fixed, `destroy()` membersihkan overlay/kelas/listener.
3. **Verifikasi:** probe 6 viewport (0 kartu terpotong, 0 tabrakan panel, scroll stabil); 13 titik penerbangan slow motion; 3 undian nyata desktop + 1 mobile nyata; reduced motion 0 animasi; 35 test lulus; storyboard dan hero diperbarui.
4. **Deployment:** salin JS/CSS/dokumen/gambar ke live tanpa restart; event operator tetap berjalan.

---

## Addendum 2026-12-16 (lanjutan) — Roda Undian Satu Layar Penuh + UI/UX Antislop

1. **Arah & antislop:** pilih mode DURING; Design Read ENERGY 3 / RHYTHM 3 / MOTION 3; tanpa aset baru; alasan tiap keputusan ditulis.
2. **Rancang ulang `roda.js`:** layout aman responsif, rail status, kanvas roda besar dengan label `MOBIL`/`HADIAH 0n` dan 27 lampu marquee, wind-up, pointer/hub WAAPI, 3 cincin, 26 percikan, plakat bercrest, overlay sinar fixed, loop idle dihapus, loop rAF berhenti saat diam, state sisa hadiah ditunda sampai reset, observer layout, `destroy()`.
3. **CSS:** panggung Roda baru, rail, plakat, overlay sinar, aturan mobile, matikan loop ambien global saat `is-roda-stage`, guard 5.
4. **Metadata:** deskripsi, status, dan timing Roda (3,6 + 1,4 dtk).
5. **Verifikasi:** enam viewport, slow motion, alur nyata desktop/mobile, reduced motion, idle, pindah varian, kontras, zoom 200%, 35 test; storyboard/hero/11-varian/admin diperbarui; Delivery Gate antislop ditulis di laporan verifikasi.
6. **Deployment:** salin aset statis ke live tanpa restart; event operator tetap berjalan; guard 5.

---

## Addendum 2026-12-16 (lanjutan) - Evaluasi Halaman Utama dengan antislop

1. **Audit:** runtime 9 lebar layar; state boot, gagal koneksi, draft, running, sibuk, modal, ringkasan, preview, gagal panggung; 11 varian idle; keyboard; kontras; copy.
2. **Perbaikan:** hapus semua loop idle; status acara menjadi teks biasa bertitik; label kecil dinaikkan; link pratinjau 44 px; Escape menutup modal; skip link; panah tombol nonaktif disembunyikan; nama aksesibel pratinjau memuat "Putar"; ringkasan datar tanpa garis/bayangan; border tombol dan penanda progres; ukuran label ringkasan/modal.
3. **CSS/HTML/JS:** `public/index.html`, `public/style.css`, `public/variants.css`, `public/js/front.js`, `public/js/variants/_shared.js` (guard 6).
4. **Dokumentasi:** laporan verifikasi bagian 12; screenshot `halaman-utama-*`, `11-varian`, `modal-hasil-*`, `ringkasan-*` diperbarui.
5. **Verifikasi:** 35 test, audit 0, syntax 30 file; idle 0; 320-1920 tanpa overflow; keyboard dan seluruh state lulus.
6. **Deployment:** salin aset statis tanpa restart; event operator tetap berjalan; tab lama perlu refresh atau memuat ulang otomatis lewat guard 6.

---

## Addendum 2026-12-16 (lanjutan) - Kartu Terpilih: Tumpuk, Melebar, Kocok Saling Timpa, Berterbangan, Terpilih dan Terbuka

1. **Rancang ulang `kartu.js`:** 8 kartu belakang + 1 utama; pose tumpuk; pose melebar adaptif (busur 9 kartu atau kisi 3x3); tiga lintasan kocok paket kiri-kanan yang saling timpa; sebar radial 9 arah; kartu utama kembali ke tengah; flip 180 derajat dengan overshoot; kartu belakang memudar; `focusStage()` untuk mobile dan reduced motion; resize saat hasil.
2. **Metadata dan CSS:** timing 3,0 + 1,3 detik; deskripsi dan status baru; opasitas kartu belakang 0,2; guard 7.
3. **Verifikasi:** slow motion 0,15x, 8 lebar layar (320-1920), 4 undian nyata, reduced motion, guard 7, idle 0, tanpa kartu di luar layar atau menabrak panel; 35 test.
4. **Dokumentasi:** bagian 13 laporan verifikasi; `kartu-koreografi.png`, `kartu-terpilih.png`, `koreografi-tiga-varian.png`, `11-varian.png` diperbarui.
5. **Deployment:** salin aset statis tanpa restart; event operator tetap berjalan; tab Kartu lama perlu refresh sekali.

---

## Addendum 2026-12-16 (lanjutan) - Hapus Blok Status Tampilan di Footer

1. **HTML:** hapus `<div class="variant-status" id="variantStatus">` beserta ikon, label, nama varian, tag, dan tautan keluar; footer hanya `<p>Panitia Undian Fakultas UNJANI</p>`.
2. **JS:** hapus referensi `variantIcon`, `variantName`, `variantStatusLabel`, `variantTag`, `previewExit`.
3. **CSS:** hapus aturan `.variant-status*`; footer satu baris terpusat; guard 8.
4. **Verifikasi:** footer satu anak di 8 lebar; Roda menyesuaikan (panggung 873 px, tanpa tabrakan); preview tetap jelas; mobile 390 tanpa overflow; ringkasan dan screenshot utama diperbarui; 35 test.
5. **Deployment:** salin aset statis tanpa restart; event operator tetap berjalan; tab lama refresh sekali.

---

## Addendum 2026-12-16 (lanjutan) - Identitas "Undian Hadiah UNJANI", Footer ©, Logo Tanpa Card

1. **Teks:** footer "© Universitas Jenderal Achmad Yani"; nama "Undian Hadiah UNJANI" di index, front, varian, admin, login, server log, test, README.
2. **Logo:** hapus background, radius, dan bayangan `.brand-logo`; tambah `mix-blend-mode: multiply`; hapus override radius di front, login, admin.
3. **Guard:** 10.
4. **Verifikasi:** 8 lebar, desktop/mobile, login/admin, varian, ringkasan, guard 10; 35 test; screenshot utama, 11 varian, modal, ringkasan, admin diperbarui.
5. **Deployment:** salin aset ke live tanpa restart; event operator tetap berjalan; tab lama refresh sekali.

---

## Addendum 2026-12-16 (lanjutan) - Efek Suara Roda/Kartu dan Panel Ringkas "Undian ke-1 dari 9"

1. **Suara:** buat `public/js/sound.js`; cue Roda di `roda.js`, cue Kartu di `kartu.js`; prime pada klik; stopCues pada reset, tutup modal, ganti varian, destroy; reduced motion memutar lonceng singkat.
2. **Kontrol:** tombol suara 44 px dengan ikon inline, label "Suara aktif/mati", `aria-pressed`, `localStorage`, hanya tampil untuk Roda/Kartu.
3. **Panel:** baris kecil `Undian ke-1 dari 9` + `#roundFaculty` di bawahnya; logika `lastWinner`, `beginRoundDisplay`, `setRoundLine`, sinkronisasi di `front.js`; CSS baru; hapus aturan angka besar.
4. **Guard:** 11; indeks varian `sound: true`.
5. **Verifikasi:** audio node counts, mute/persistensi, keyboard, dua undian nyata, Roda/mobile/tujuh lebar, guard 11, 35 test; screenshot utama, 11 varian, hero Roda/Kartu, modal diperbarui.
6. **Deployment:** salin aset statis tanpa restart; event operator runId 8 tetap berjalan; tab lama refresh sekali.

---

## Addendum 2026-12-16 (lanjutan) - Unit Kerja Giliran Berikutnya (`nextUnit`)

1. **Server:** `getPublicState()` dan `spin()` mengembalikan `nextUnit`; test privasi dan urutan diperbarui (hanya Unit Kerja giliran berikutnya yang boleh dikirim).
2. **Front:** `state.nextUnit`, `parseState`, `renderProgress` menampilkan `drawn + 1` dan `nextUnit`; logika `lastWinner` dihapus; sinkronisasi undo/reset; pratinjau "Fakultas Contoh".
3. **Guard:** 12.
4. **Dokumentasi:** README (alur, keamanan, privasi, limitasi), laporan bagian 18, addendum spec/plan; screenshot utama, 11 varian, hero Roda/Kartu, modal diperbarui.
5. **Verifikasi:** 35 test, dua undian nyata, Roda/Kartu pratinjau, audio, tujuh lebar, guard 12, undo/reset; live setelah restart.
6. **Deployment:** salin `src/draw.js`, `public/js/front.js`, `public/variants.css`, `_shared.js`, test, dokumen, gambar; restart server live sekali (sesi admin keluar, state event aman); refresh tab layar depan sekali.

---

## Addendum 2026-12-16 (lanjutan) - Logo UNJANI di Result Card

1. **HTML:** ganti SVG bintang di `.result-medallion` dengan `img` logo UNJANI; alt kosong; parent tetap `aria-hidden`.
2. **CSS:** hapus lingkaran emas, gradient, glow, bayangan; wadah transparan 64-84 px; multiply di wadah, bukan `img`; animasi pop tanpa rotasi.
3. **Guard:** 13.
4. **Verifikasi:** modal pratinjau dan nyata, 7 lebar (1440-320, termasuk 320×568), gambar termuat, tanpa kotak putih, tanpa overflow; screenshot modal desktop/mobile diperbarui.
5. **Deployment:** aset statis saja; tanpa restart; tab lama refresh sekali; state event tidak disentuh.

---

## Addendum 2026-12-17 - Roda Undian Lambat (Varian 12) dan Fanfare Hasil Semua Varian

1. **Varian:** tambah metadata `id 12` `key roda-lambat`; `roda-lambat.js` membungkus `roda.js` dengan `slow: true`; 35.000 ms anticipate, 14-16 putaran, rail "RODA UNDIAN LAMBAT", reveal 1.400 ms; ikon `roda-lambat.svg` dengan jam kecil; admin 12 varian; guard 14.
2. **Jeda:** `roda.js` memakai pause/resume (start digeser, kanvas, WAAPI panggung, sound dihentikan/dilanjutkan); `#pauseButton` 44 px khusus varian dengan `pauseControl`; status/aria; reduced motion melewati.
3. **Fanfare:** cue `fanfare` di `sound.js`; `showResult()` memanggilnya untuk semua varian dan pratinjau; tombol suara tampil di semua varian; `primeSound` tanpa syarat; mute tetap.
4. **Test:** perbarui jumlah varian, aset, ikon, dan penerimaan `roda-lambat`; 35 test lulus.
5. **Verifikasi:** durasi putar 35,17 detik, jeda 3,4 detik, 12 fanfare, mute, render offline puncak 0,492 tanpa clipping, mobile 390/320, admin 12, guard 14.
6. **Deployment:** push GitHub; pull di server 72; `npm ci --omit=dev`; restart `undian-lucky` saat event draft; refresh tab; admin login ulang; verifikasi allowlist dan state.

---

## Addendum 2026-12-17 (lanjutan) - Kartu Terpilih 10 Detik dengan Lima Lintasan Kocok

1. **Metadata:** Kartu `anticipateMs 8700`, `revealMs 1300`, `pauseControl: true`; deskripsi dan `busyText` baru.
2. **Koreografi:** timeline 8,7 detik; 5 lintasan/10 persilangan dengan busur angkat; ayunan; gather/sebar/pilih diperlambat; 30/31 keyframe.
3. **Jeda:** `pause`/`resume` di Kartu (WAAPI, cue sisa, runToken); label generik "Jeda animasi / Lanjutkan animasi" untuk Roda Lambat dan Kartu di front/HTML.
4. **Suara:** 10 riffle, whoosh kocok; reveal/fanfare tetap; guard 15.
5. **Verifikasi:** durasi bersih 10,44 detik klik ke modal; jeda membekukan pose dan audio; reduced 1,28 detik; mobile 390; guard 15; 35 test.
6. **Deployment:** push GitHub; pull server 72; restart `undian-lucky` saat event draft; verifikasi Kartu 10 detik, Jeda, fanfare, allowlist, state.

---

## Addendum 2026-12-17 (lanjutan) - Rebrand Kendaraan Dinas, HADIAH 0X, Logo UNJANI di Pusat Roda

1. **Rebrand:** ganti "Undian Hadiah UNJANI" menjadi "Undian Kendaraan Dinas UNJANI" di index, front, login, admin, server log, package description, dan teks varian; eyebrow "SEREMONI UNDIAN HADIAH" menjadi "SEREMONI UNDIAN"; perbarui test.
2. **HADIAH 0X:** tambah `#resultHadiah` dan CSS badge; `showResult` memakai `stage.resultLabel()` atau nomor undian; Roda menyimpan label dari `chosen`, menampilkannya di plakat `Hasil Undian · HADIAH 0X`, dan mengosongkannya saat reset; ekspos `resultLabel`.
3. **Pusat Roda:** ganti SVG bintang hub dengan `<img src="/img/logo-unjani.png">`; CSS medali putih berbingkai emas.
4. **Guard 16:** `variants.css`, `_shared.js`.
5. **Verifikasi:** 12 varian, Roda cepat/nyata, Kartu, modal, mobile 390/320, login/admin, guard; 35 test; tangkapan layar baru.
6. **Deployment:** commit, push, pull server 72, restart saat draft; verifikasi produksi Roda/Logo/HADIAH, state tetap; perbarui laporan.

---

## Addendum 2026-12-17 (lanjutan) - Hapus Status Sibuk Roda Lambat dan Tombol Jeda Animasi

1. **Metadata:** `busyText` Roda Lambat menjadi `''`; hapus `pauseControl` dari Roda Lambat dan Kartu Terpilih; perbarui deskripsi admin.
2. **Markup:** hapus `<button id="pauseButton">` dari `public/index.html`; front tetap aman karena `updatePauseButton()` berhenti saat elemen tidak ada.
3. **Guard 17:** `variants.css`, `_shared.js`; test front `assert.doesNotMatch(html, /Jeda animasi|pauseButton/)`.
4. **Dokumentasi:** README, laporan bagian 25, addendum ini; tangkapan layar baru berputar tanpa tombol Jeda; gambar lama menjadi arsip historis.
5. **Verifikasi:** 35 test; Roda Lambat 35 detik penuh tanpa status sibuk/ tombol; mobile; Kartu; guard; 0 error.
6. **Deployment:** commit, push, pull server 72, restart dengan state acara tetap; verifikasi produksi tanpa spin nyata; perbarui laporan.

---

## Addendum 2026-12-17 (lanjutan) - Kartu Hasil: MOBIL + Tahun sebagai Informasi Utama

1. **Markup:** pindahkan `#resultFaculty` ke bawah `#resultPrize`; pecah hadiah menjadi `.result-prize-model` + `.result-prize-year`; ubah `aria-describedby`; placeholder "Tahun".
2. **Front:** tambah `setResultPrize(label)` yang memecah model dan tahun/detail saat runtime; panggil di `showResult`.
3. **CSS:** blok hadiah krem-emas, model bold besar, tahun bold pada sorotan emas, fakultas kecil muted di bawah, tombol dirapatkan; HADIAH block-level; aturan mobile 390/320.
4. **Guard 18:** test kelas dan urutan; test privasi tahun tetap lulus.
5. **Verifikasi:** 35 test; Roda nyata 1920/390, 320, Kartu 1280, fakultas panjang; orderOk, fit, kontras; screenshot baru.
6. **Deployment:** commit, push, pull server 72 (aset statis; tanpa restart), verifikasi produksi lewat pratinjau, state tetap; perbarui laporan.

---

## Addendum 2026-12-17 (lanjutan) - Jarum Roda Berlogo UNJANI dan Bergerak Realistis

1. **Markup jarum:** ganti path bintang di `roda.js` dengan `<image href="/img/logo-unjani.png">` + `clipPath` lingkaran + lingkaran putih-emas; hapus gradien bintang.
2. **Gerak:** tambah `drivePointer(now, instantSpeed, direction)` di `roda.js`; panggil dari `frame()`; hapus `animate(pointer, ...)` satu kali; bersihkan inline transform saat resolve/reset.
3. **CSS:** `.is-spinning .roda-pointer { animation: none; }`; hapus keyframes buzz; guard 19.
4. **Verifikasi:** sampling transform Roda cepat, Roda Lambat 1,5-30 dtk, mobile 390, reduced; logo image dan 0 path bintang; screenshot close-up dan strip gerak; 35 test.
5. **Deployment:** commit, push, pull server 72 tanpa restart; verifikasi produksi lewat pratinjau; state tetap; perbarui laporan.

---

## Addendum 2026-12-17 (lanjutan) - Hapus Nama Unit Kerja Giliran Berikutnya dari Panel

1. **HTML:** hapus `<p class="round-faculty" id="roundFaculty" hidden></p>` dari panel.
2. **Front:** hapus `const roundFaculty`; `setRoundLine(round)` hanya mengatur nomor; `renderProgress` tidak lagi membaca `nextUnit` untuk panel.
3. **CSS:** hapus `.round-faculty`; guard 20; test larangan `roundFaculty|round-faculty`.
4. **Dokumentasi:** README soal panel, `nextUnit`, dan batasan; laporan bagian 28; addendum.
5. **Verifikasi:** 12 varian, Roda Lambat 1920/390, modal Kartu, API nextUnit, guard; 35 test; screenshot panel baru.
6. **Deployment:** commit, push, pull server 72 aset statis tanpa restart; verifikasi produksi; state tetap; perbarui laporan.

---

## Addendum 2026-12-17 (lanjutan) - Urutan Undian A-Z Berdasarkan Nama Fakultas/Unit Kerja

1. **Backend:** ganti dua query `ORDER BY name, unit` menjadi `ORDER BY unit, name` di `src/draw.js` (`startEvent` dan `getAdminPageData`).
2. **Admin:** perbarui teks peserta, pratinjau draft, dan penjelasan running di `views/admin.ejs`.
3. **Test:** urutkan EXPECTED_WINNERS; perbarui CSV baris 1/5; nama test; 35 test.
4. **Dokumentasi:** README, laporan bagian 29, addendum; gambar admin-urutan-fakultas.png.
5. **Verifikasi:** test start/spin/CSV/monitor; pratinjau admin draft; 0 error.
6. **Deployment:** commit, push, pull server 72; restart untuk memuat backend/EJS; verifikasi state running tetap; jelaskan bahwa acara berjalan perlu reset untuk memakai urutan baru; perbarui laporan.

---

## Addendum 2026-12-17 (lanjutan) - Hapus Plakat Panggung Roda

1. **Roda.js:** hapus elemen plakat/crest/kicker/unit/rule/prize, animasi reveal terkait, `clearPlaque()`, impor `setMaskedWords` dan `rosetteBadge`; `stage.append` tanpa plakat.
2. **Guard 21:** `variants.css`, `_shared.js`; test larangan `roda-plaque` di `roda.js`.
3. **Dokumentasi:** README dan bagian 30; gambar reveal/modal tanpa plakat; gambar koreografi lama sebagai arsip.
4. **Verifikasi:** Roda cepat full reveal → modal, Roda Lambat 1920/390, guard; 0 plakat; 35 test.
5. **Deployment:** commit, push, pull server 72 sebagai aset statis tanpa restart; verifikasi produksi lewat pratinjau; state tetap; perbarui laporan.

---

## Addendum 2026-12-17 (lanjutan) - Hapus Judul Rail "Roda Undian Lambat"

1. **Roda.js:** `railTitle` hanya untuk Roda cepat; Roda Lambat memakai rail `roda-rail--meta-only` dan hanya `railMeta`.
2. **CSS:** `.roda-rail--meta-only { justify-content: flex-end; }`; guard 22; test larangan string di `roda.js`.
3. **Dokumentasi:** README, laporan bagian 31, addendum; gambar rail baru dan galeri diperbarui.
4. **Verifikasi:** Roda Lambat 1920/390, Roda cepat, guard; 35 test; 0 error.
5. **Deployment:** commit, push, pull server 72 aset statis tanpa restart; verifikasi produksi; state tetap; perbarui laporan.

---

## Addendum 2026-12-17 (lanjutan) - Kembalikan Nama Unit Kerja Giliran Berikutnya di Panel

1. **HTML/front/CSS:** pulihkan `#roundFaculty`, `roundFaculty`, `setRoundLine(round, unit)`, `nextUnit` di `renderProgress`, dan `.round-faculty`.
2. **Guard 23:** `variants.css`, `_shared.js`; test kembali memeriksa keberadaan `id="roundFaculty"`.
3. **Dokumentasi:** README, laporan bagian 32, addendum; gambar panel dengan fakultas.
4. **Verifikasi:** Roda Lambat 1920/390, 12 varian, guard, 35 test; 0 error.
5. **Deployment:** commit, push, pull server 72 aset statis tanpa restart; verifikasi produksi menampilkan nextUnit; state tetap; perbarui laporan.

---

## Addendum 2026-12-16 (lanjutan) - Hapus Status "Acara berlangsung" di Header

1. **HTML:** hapus `<div class="event-pill" id="eventPill">` beserta dot dan teks; header hanya brand.
2. **JS:** hapus `eventPill`, `eventPillText`, `statePillLabels`, `updateEventPill()`, dan pemanggilannya.
3. **CSS:** hapus aturan `.event-pill*`, keyframes pulse, aturan mobile, dan selektor dot di reduced-motion/Roda; guard 9.
4. **Verifikasi:** normal, draft, selesai, preview, Roda, mobile 390/360/320, guard 9; tanpa "Acara berlangsung" di body; 35 test; screenshot utama, 11 varian, modal, ringkasan diperbarui.
5. **Deployment:** salin aset statis tanpa restart; event operator tetap berjalan; tab lama refresh sekali.
