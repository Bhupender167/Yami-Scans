# Deploying Yami Scans (Vercel & Render)

## Option 1: Render (Unified Full-Stack — Recommended)
Deploy both the API and the React frontend together as a single Node Web Service:
1. Push this repository to GitHub.
2. On [Render](https://render.com), click **New + -> Blueprint** (auto-reads `render.yaml`) or **New Web Service**:
   - **Build Command:** `npm run install:all && npm run build`
   - **Start Command:** `npm start`
   - **Health Check Path:** `/health`

## Option 2: Vercel (Full-Stack Monorepo)
The root `vercel.json` builds `web/` as a static SPA and deploys `asura-repo/src/api/index.ts` as a serverless function:
1. Push this repository to GitHub.
2. Import the root repository on [Vercel](https://vercel.com) (leave **Root Directory** as `.`).
3. Click **Deploy**.

## Option 3: Split Deployment (Frontend on Vercel + Backend on Render)
1. Deploy `asura-repo/` on Render:
   - **Root Directory:** `asura-repo`
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `npm start`
2. Deploy `web/` on Vercel:
   - **Root Directory:** `web`
   - **Environment Variable:** `VITE_API_URL=https://<your-render-service>.onrender.com`
