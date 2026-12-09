# SARGAM — Music That Moves You

A full-stack, India-first music streaming web app: dark crimson UI, real
Hindi/Bollywood/Punjabi playback, JWT auth, MongoDB persistence, playlists,
a personal library, and a persistent global player.

## Project structure

```text
SARGAM/
├── frontend/          React + Vite SPA (deploys to Vercel)
├── backend/           Express API + Mongoose (deploys to Render)
├── .mongo-memory/     Local MongoDB data (dev only — do not commit)
├── package.json       Root convenience scripts
├── render.yaml        Render blueprint for the API
├── start-db.cmd       Starts the local MongoDB instance on Windows
└── README.md
```

## How playback works (hybrid)

SARGAM uses a **swappable music provider** so the UI never changes:

- **YouTube (default)** — search powered by public Invidious instances (no API
  key), playback through the **official YouTube IFrame API**. Real full-length
  Hindi songs, legal, free.
- **Audius** — secondary provider for independent artists with true
  `<audio>`-element streaming.

## Stack

- **Frontend** — Vite + React 18, React Router, Zustand, Tailwind, Axios
- **Backend** — Express, Mongoose, JWT (httpOnly cookie), bcrypt, Zod
- **Database** — MongoDB (local `mongod`, Docker, in-memory fallback, or Atlas)

---

## Local development

```bash
# 1. Install dependencies (frontend and backend are independent packages)
npm run install:all          # or: npm install --prefix frontend && npm install --prefix backend

# 2. Configure environment
cp frontend/.env.example frontend/.env
cp backend/.env.example  backend/.env

# 3. (Windows) start the local MongoDB, in its own terminal
.\start-db.cmd

# 4. Seed demo data (first run only)
npm run seed

# 5. Run both apps together
npm run dev
```

Open http://localhost:5173.

> On this machine a global `NODE_ENV=production` can cause `npm install` to skip
> devDependencies. If Vite is missing, run `npm install --include=dev`.

### Demo login

```
email:    elena@sargam.audio
password: sargam123
```

### Scripts (root)

| Command | Purpose |
| --- | --- |
| `npm run install:all` | Install both packages |
| `npm run dev` | Run API + frontend together |
| `npm run dev:frontend` / `dev:backend` | Run one side |
| `npm run seed` | Seed demo data |
| `npm run build` | Production build of the frontend |
| `npm start` | Start the backend |

---

## Environment variables

### `frontend/.env`

| Variable | Required | Description |
| --- | --- | --- |
| `VITE_API_URL` | yes | Backend API root, including `/api`. **No secrets here.** |
| `VITE_DEV_API_PROXY` | no | Dev-server proxy target (default `http://localhost:5000`) |

### `backend/.env`

| Variable | Required | Description |
| --- | --- | --- |
| `PORT` | no | Defaults to `5000`; Render injects its own |
| `HOST` | no | Bind address. Defaults to `0.0.0.0` |
| `MONGODB_URI` | yes | Mongo connection string (local or Atlas) |
| `JWT_SECRET` | yes | Long random string. Server refuses to boot in production with a placeholder |
| `CLIENT_ORIGIN` | yes | Allowed CORS origin(s), comma-separated |
| `NODE_ENV` | yes | `development` or `production` |
| `CROSS_SITE_COOKIE` | no | `true` when frontend and API are on different domains |
| `ALLOW_MEMORY_FALLBACK` | no | Dev-only in-memory DB fallback. `false` in production |
| `JIOSAAVN_ARTWORK` | no | India-first artwork fallback (default `true`) |
| `DEEZER_ARTWORK` | no | Keyless 1000px artwork fallback (default `true`) |

---

## Deployment

### 1. MongoDB Atlas

1. Create a free cluster at https://cloud.mongodb.com.
2. **Database Access** → add a database user with a strong password.
3. **Network Access** → allow `0.0.0.0/0` (Render's IPs are dynamic), or your
   egress IPs if you have static ones.
4. **Connect → Drivers** → copy the `mongodb+srv://...` string and append the
   database name: `...mongodb.net/sargam?retryWrites=true&w=majority`.

Never commit this string. It goes in Render's environment variables only.

### 2. Backend — Render

- **Root Directory**: `backend`
- **Runtime**: Node
- **Build Command**: `npm install`
- **Start Command**: `npm start`
- **Health Check Path**: `/api/health`

Environment variables:

```
NODE_ENV=production
HOST=0.0.0.0
MONGODB_URI=<your Atlas connection string>
JWT_SECRET=<long random string>
CLIENT_ORIGIN=https://your-frontend.vercel.app
CROSS_SITE_COOKIE=true
ALLOW_MEMORY_FALLBACK=false
```

`render.yaml` in the repo root encodes this blueprint.

Generate a JWT secret:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### 3. Frontend — Vercel

- **Root Directory**: `frontend`
- **Framework Preset**: Vite
- **Build Command**: `npm run build`
- **Output Directory**: `dist`

Environment variable:

```
VITE_API_URL=https://your-api.onrender.com/api
```

`frontend/vercel.json` provides the SPA rewrite so client-side routes survive a
page refresh.

### Deployment order

1. Atlas cluster + user + network access.
2. Deploy the backend on Render, note its URL.
3. Deploy the frontend on Vercel with `VITE_API_URL` pointing at that URL.
4. Set Render's `CLIENT_ORIGIN` to the final Vercel domain, then redeploy the API.

---

## Notes & limitations

- YouTube search relies on **public Invidious instances**, which are community
  run and occasionally flaky — the service tries several in order. For
  production, use the official YouTube Data API for search.
- Password reset sends no email; in development the reset link is logged to the
  server console.
- If MongoDB is unreachable in development, the server starts an **in-memory**
  database (data resets on restart) unless `ALLOW_MEMORY_FALLBACK=false`.
- CORS is strict: the browser origin must exactly match an entry in
  `CLIENT_ORIGIN`. `localhost` and `127.0.0.1` are different origins.
