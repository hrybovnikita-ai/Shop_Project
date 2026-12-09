# Local database-backed development

Active project: `C:\Users\Никита\Desktop\Shop_Porject`. Frontend stays in `client`; API stays in `backend`. The legacy `server` is not used by the frontend.

From `backend`:

```powershell
docker compose up -d --wait
npm.cmd run db:migrate
npm.cmd run db:seed
npm.cmd run dev
```

From `client`: `npm.cmd run dev`.

- Frontend: http://localhost:5173
- API: http://localhost:3002/api/v1
- Health: http://localhost:3002/api/v1/health
- PostgreSQL: localhost:5433, persistent Docker volume

The local `.env` contains generated database credentials and is ignored by Git. Set `DATABASE_URL` for a different database. The frontend uses `/api/v1` through Vite's proxy; production hosting needs an equivalent reverse proxy. Do not expose the development database publicly.

Authentication: register/login/Google create **independent PostgreSQL sessions** per device (desktop / iOS / Android browsers) with HttpOnly `nex_session` cookies and optional Bearer tokens. Remember Me extends cookie + DB expiry (`SESSION_REMEMBER_DAYS`, default 30). Cart, favorites, profile, and orders are keyed by `user_id`, so they sync across devices automatically. Profile → Security lists **Active devices** with per-device sign-out, sign-out others, and logout-all (`GET/DELETE /users/me/sessions…`). Passwords use bcrypt; only SHA-256 session digests are stored. Password recovery: `POST /auth/forgot-password` and `POST /auth/reset-password`. Google ID tokens are verified with `GOOGLE_CLIENT_ID`. `npm run db:seed` creates `admin@nexshop.local` / `admin-password-123` only when no admin exists.

### Production prep (do not deploy until approved)
1. Set `NODE_ENV=production`, strong `DATABASE_URL`, HTTPS `PUBLIC_URL`, and production `CORS_ORIGINS`.
2. Prefer one HTTPS reverse proxy (SPA + `/api` same site) so cookies stay `SameSite=Lax` + `Secure`. If SPA and API are on different sites, set `COOKIE_SAMESITE=none` and `COOKIE_SECURE=true`.
3. Google Cloud OAuth Web client: add production HTTPS origins (and keep localhost for local). Match `GOOGLE_CLIENT_ID` / `VITE_GOOGLE_CLIENT_ID`.
4. Optional split API hosting: set client `VITE_API_BASE_URL` to the HTTPS API origin.
5. Run `npm run db:migrate` on the production DB (never reset/drop existing data unless explicitly requested).

Products: GET list supports `search`, `category`, and `page`; GET by ID; admin POST/PUT/DELETE (soft delete) and `POST /products/:id/restore`. Categories: GET and admin POST/PUT/DELETE. Users: GET/PATCH `/users/me`, PATCH `/users/me/password`, session device APIs above. Cart/favorites remain authenticated. Orders: list/detail/create plus `POST /orders/:id/cancel` (restores stock for `placed` orders). Admin: stats (incl. low stock), products, users, orders, stock adjust (`PATCH /admin/products/:id/stock`), restore, and status updates that restore inventory on cancel. Migrations are tracked in `schema_migrations` and applied once.

Order creation locks cart/product rows, checks stock, prices from DB, snapshots items, decrements stock, and clears the cart. Payments are not implemented. Inventory is product-level. Structured JSON request logging uses `LOG_LEVEL`. Global + route rate limits apply. RBAC remains `customer`/`admin`.

Tests: `npm.cmd test` covers HTTP, shopping, admin, profile, Google OAuth (non-production test tokens), and inventory cancel/restore. Client: `npm.cmd run lint` and `npm.cmd run build`. For real Google login set matching `GOOGLE_CLIENT_ID` in `backend/.env` and `VITE_GOOGLE_CLIENT_ID` in `client/.env` (optional `GOOGLE_CLIENT_SECRET` on the API). In Google Cloud Console → Credentials → Web client, Authorized JavaScript origins must include `http://localhost`, `http://localhost:5173`, and preferably `http://127.0.0.1` + `http://127.0.0.1:5173`. Open the app at `http://localhost:5173` (LAN IPs cause GSI 403 origin errors).
