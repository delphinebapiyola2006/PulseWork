# PulseWorks AI — Full-stack workspace

PulseWorks AI is a React + Vite workspace with an Express API, MongoDB persistence, JWT authentication, Cloudinary document storage, Gemini AI task summaries, Socket.IO live updates, Docker and cloud deployment configuration.

## Features

- HttpOnly JWT-cookie signup/login with bcrypt password hashing. The first registered account becomes the administrator; later signups are members.
- Admin-only user directory backed by MongoDB (create, edit, delete and role assignment).
- MongoDB task CRUD with status, owner, timestamps and detailed report view.
- Upload up to five PDF, DOCX, TXT, Markdown, CSV or image documents per request (10 MB each) to Cloudinary.
- AI summary generation for task details and extractable text from PDF, DOCX, TXT and CSV using Gemini. Images are stored but not OCR-processed.
- Socket.IO authenticated live workspace events, activity feed and ephemeral team chat. Winston writes request, socket and chat audit logs to `backend/logs/`.
- Helmet, CORS allow-list, login and AI rate limits, file type/size checks, Winston logs, Jest/Supertest API checks and GitHub Actions build/audit checks.
- Dockerfiles, Docker Compose, Render blueprint and Vercel SPA rewrites.

## 1. Local setup (Windows PowerShell)

Install Node.js 20+ and MongoDB locally, or use MongoDB Atlas.

### Backend

```powershell
cd backend
Copy-Item .env.example .env
notepad .env
npm install
npm run dev
```

Set `MONGODB_URI` to your local MongoDB or Atlas connection string, and set a long random `JWT_SECRET`. For Cloudinary uploads set all three Cloudinary values. For AI summaries set `GEMINI_API_KEY`.

### Frontend (second terminal)

```powershell
cd frontend
Copy-Item .env.example .env
npm install
npm run dev
```

Open the Vite URL, normally `http://localhost:5173`. The frontend API base defaults to `http://localhost:3000`.

### First account

Open Sign up and create the first account. The first account in an empty users collection is assigned the `admin` role. It can then add member/admin accounts from Users. Later public signups are assigned `member`.

## 2. Environment variables

Backend `.env` (see `backend/.env.example`):

| Variable | Purpose |
|---|---|
| `PORT` | API port (Render supplies its own port; app defaults to 3000) |
| `MONGODB_URI` | MongoDB local or Atlas connection string |
| `JWT_SECRET` | Long, private signing secret; never commit it |
| `CLIENT_URLS` | Comma-separated exact frontend origins, e.g. local and Vercel URL |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Cloudinary document storage |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Gemini summary service |

Frontend `.env` (see `frontend/.env.example`):

- `VITE_API_URL`: backend origin, e.g. `https://your-api.onrender.com`. Do not put private secrets in Vite variables.

## 3. Tests

Run backend API health and unauthenticated-route security tests with:

```powershell
cd backend
npm install
npm test
```

## 4. Docker

At the repository root, copy `.env.example` to `.env`, set a long random `JWT_SECRET`, and add optional Cloudinary/Gemini values. Then run:

```powershell
docker compose up --build
```

Frontend: `http://localhost:8080` · API: `http://localhost:3000/api/health`.

Docker Compose starts MongoDB with a named volume. The backend runs as the built-in non-root Node user and the frontend uses an unprivileged Nginx image. For cloud deployment use MongoDB Atlas (not the Compose MongoDB service).

## 5. Deploy backend to Render

1. Push this repository to GitHub.
2. In Render choose **New → Blueprint** and select the repository. Render reads `render.yaml` and builds `backend/Dockerfile`.
3. Set `MONGODB_URI` to the Atlas connection string.
4. Set `CLIENT_URLS` to your exact Vercel origin, e.g. `https://your-app.vercel.app` (no trailing slash; comma-separate additional origins).
5. Add Cloudinary and Gemini values in Render Environment if those features are needed.
6. Wait for `/api/health` to return `status: running` and `database: connected`.

In MongoDB Atlas, allow network access from your Render service. For a quick student demo, Atlas may require a broad IP allow-list; prefer a restricted allow-list where your hosting plan supports stable outbound IPs.

## 6. Deploy frontend to Vercel

1. Import the same GitHub repository in Vercel.
2. Set **Root Directory** to `frontend`.
3. Framework preset: Vite. Build command: `npm run build`; output directory: `dist`.
4. Add `VITE_API_URL=https://YOUR-RENDER-SERVICE.onrender.com`.
5. Deploy, then copy the final Vercel URL into Render `CLIENT_URLS` and redeploy the backend.

## 7. Main API routes

- `POST /api/auth/signup`, `POST /api/auth/login`, `GET /api/auth/me`
- `GET /api/tasks`, `GET /api/tasks/:id`, `POST /api/tasks`, `PUT /api/tasks/:id`, `DELETE /api/tasks/:id`
- `POST /api/tasks/:id/documents`, `DELETE /api/tasks/:id/documents/:documentId`, `POST /api/tasks/:id/summarize`
- Admin-only `GET/POST /api/users`, `PUT/DELETE /api/users/:id`
- `GET /api/health`

All task and user routes require the HttpOnly `pulseworksToken` session cookie (Bearer JWT is also accepted for API clients). User management is admin-only.

## 8. Notes and limitations

- AI summaries require a Gemini API key and use extracted text from supported text documents. Scanned PDFs and images need OCR, which is not included in this version.
- Cloudinary and AI features return clear configuration errors when their credentials are absent; local task CRUD and auth can still be used without those optional integrations.
- Socket.IO broadcasts workspace task events and chat messages to authenticated connected clients. Chat history is held in memory (last 50 messages) and resets when the API restarts; Winston audit logs are written to the backend logs folder.
- This repository contains deployment configuration, not a deployment to your personal accounts. You must supply your own secrets and authorize Render/Vercel/GitHub connections.
- The application is a project/demo foundation. Before handling sensitive production data, add formal account recovery, email verification, backups, audit retention, and a security review.

## Workspace access and card actions

- Every authenticated workspace account can open the Users page and view the shared user directory.
- Every authenticated workspace account can create, edit, and delete other workspace accounts. A signed-in account cannot delete itself.
- Every authenticated workspace account can view, create, edit, delete, upload documents to, and generate AI summaries for workspace tasks.
- Task cards show the assigned owner, document count, AI-summary state, and View report / Edit / Delete actions directly on each card.
- New accounts are created with the `member` role. The legacy `admin` role field remains in MongoDB for compatibility, but it no longer gates workspace user or task features.
- User create/update/delete events refresh open Users pages through Socket.IO.

The Users API still requires a valid login session. This is a shared authenticated workspace, not a public user directory.

