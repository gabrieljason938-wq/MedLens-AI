<div align="center">
  <img src="public/branding/medlens-logo.png" alt="MedLens AI Official Logo" width="240" />
  <h1>MedLens AI</h1>
  <p><strong>Interactive 3D Anatomical Medical Diagnostic & Laboratory Report Analysis Platform</strong></p>
  <p>Powered by Google Gemini 2.5 / 4 Hydrogen, Three.js WebGL Anatomical Atlas, and Firebase Infrastructure.</p>
</div>

---

## 📋 Table of Contents
1. [Overview & Architecture](#-overview--architecture)
2. [Prerequisites](#-prerequisites)
3. [Environment Configuration](#-environment-configuration)
4. [Local Development](#-local-development)
5. [Production Build & Server](#-production-build--server)
6. [Docker Deployment (Multi-Stage)](#-docker-deployment-multi-stage)
7. [Cloud Hosting Setup (Render, Cloud Run, Railway)](#-cloud-hosting-setup)
8. [Firebase Security, Auth & Authorized Domains](#-firebase-security-auth--authorized-domains)
9. [3D Anatomical Model Asset Strategy](#-3d-anatomical-model-asset-strategy)
10. [Health Checks & System Monitoring](#-health-checks--system-monitoring)
11. [Post-Deployment Verification Checklist](#-post-deployment-verification-checklist)
12. [Unresolved External Configuration Requirements](#-unresolved-external-configuration-requirements)

---

## 🏛️ Overview & Architecture

MedLens AI transforms complex, heterogeneous medical lab reports (PDF scans, camera photos, structured digital records) into verifiable diagnostic insights linked to interactive 3D anatomical structures.

```mermaid
flowchart TD
    subgraph Client ["Client Browser (SPA)"]
        UI["React 19 + Tailwind CSS"]
        ThreeCanvas["Three.js 3D Anatomical Atlas"]
        AuthClient["Firebase Client SDK"]
        PDFGen["jsPDF Client-Side Engine"]
    end

    subgraph Server ["Node.js Production Server (0.0.0.0:PORT)"]
        SecHeaders["Security Headers (CSP, HSTS, X-Frame)"]
        RateLimiter["IP Sliding Window Rate Limiter"]
        HealthEndpoint["/health & /api/health"]
        DeID["Clinical PII De-identification Engine"]
        Proxy["Gemini 2.5/4 Hydrogen Proxy"]
        StaticServe["SPA Static & Asset Cache Serving"]
    end

    subgraph GoogleCloud ["Google Cloud & Firebase Backend"]
        GeminiAPI["Google Gemini AI Studio"]
        FirebaseAuth["Firebase Authentication"]
        FirestoreDB["Cloud Firestore (Owner-Scoped)"]
        GCS["Firebase Document Storage"]
    end

    Client -->|HTTPS REST / SSE| Server
    Client -->|Direct SDK Auth| FirebaseAuth
    Client -->|Encrypted Document Storage| GCS
    Client -->|Owner-Scoped Queries| FirestoreDB
    Server -->|Sanitized Prompting| GeminiAPI
```

---

## 📦 Prerequisites

- **Node.js**: `v20.x` or `v22.x LTS`
- **Package Manager**: `npm` (v10+), `pnpm` (v9+), or `yarn`
- **Docker** (optional): For containerized deployments
- **Google AI Studio Account**: For Gemini API access ([Get API Key](https://aistudio.google.com/))
- **Firebase Project**: With Authentication, Firestore, and Storage enabled ([Firebase Console](https://console.firebase.google.com/))

---

## 🔐 Environment Configuration

Create a `.env` file in the project root based on [.env.example](file:///.env.example):

```bash
cp .env.example .env
```

### Complete Environment Variables Reference

| Variable Name | Required? | Location | Description |
| :--- | :---: | :---: | :--- |
| `PORT` | Optional | Server | HTTP port to bind. Cloud providers inject this automatically (defaults to `3000`). |
| `NODE_ENV` | **Required** | Server | Set to `production` in staging/production for bundle optimization and static caching. |
| `APP_URL` | **Required** | Server | Canonical public URL of the deployed application (e.g. `https://medlens-ai.onrender.com`). |
| `ALLOWED_ORIGINS` | Optional | Server | Comma-separated list of allowed origins for strict CORS validation. |
| `GEMINI_API_KEY` | **Required** | Server | Upstream Google Gemini API key used by backend summarization and assistant endpoints. |
| `VITE_FIREBASE_API_KEY` | **Required** | Client | Firebase Web API key from project configuration. |
| `VITE_FIREBASE_AUTH_DOMAIN` | **Required** | Client | Firebase Authentication domain (e.g. `your-project.firebaseapp.com`). |
| `VITE_FIREBASE_PROJECT_ID` | **Required** | Client & Server | Google Cloud / Firebase project identifier (e.g. `daring-zenith-4g33w`). |
| `VITE_FIREBASE_STORAGE_BUCKET`| **Required** | Client & Server | Cloud Storage bucket for retained medical document storage. |
| `VITE_FIREBASE_MESSAGING_SENDER_ID`| **Required**| Client | Firebase Cloud Messaging Sender ID. |
| `VITE_FIREBASE_APP_ID` | **Required** | Client | Firebase Web Application ID. |
| `VITE_FIREBASE_FIRESTORE_DATABASE_ID` | Optional | Client | Firestore database name (defaults to `(default)`). |
| `FIREBASE_SERVICE_ACCOUNT_KEY`| Optional | Server | Base64-encoded JSON service account key for Admin SDK verification. |
| `ANATOMY_MODEL_URL` | Optional | Server | Custom CDN or external Cloud Storage URL for 3D model assets manifest. |

> [!CAUTION]
> **Zero Credential Leakage Policy**: Never commit real `.env` files, Firebase service account keys, or Gemini API keys to GitHub. All sensitive keys are excluded in [.gitignore](file:///.gitignore).

---

## 💻 Local Development

1. **Install Dependencies:**
   ```bash
   npm install
   ```
2. **Start Development Server with HMR:**
   ```bash
   npm run dev
   ```
3. Open your browser at `http://localhost:3000`.

---

## 🏗️ Production Build & Server

The application uses an optimized two-stage build pipeline:
1. **Client Build:** Vite & Rolldown bundle React 19, code-splitting Three.js (`vendor-three`), Firebase (`vendor-firebase`), and charts (`vendor-charts`).
2. **Server Build:** esbuild compiles `server.ts` into a standalone Node.js ES module `dist/server.js`.

### 1. Build Command
```bash
npm run build
```
*Outputs:*
- `dist/index.html` (entry point with `<script type="module">` and styles)
- `dist/assets/*` (fingerprinted JS/CSS bundles)
- `dist/models/z-anatomy/*` (complete 3D anatomical atlas GLB models & manifest)
- `dist/server.js` (production-ready Node.js server)

### 2. Start Command
```bash
npm start
```
Starts the compiled Node server on `0.0.0.0:${PORT:-3000}`.

### 3. Verify Production Readiness
```bash
npm run test:deploy
```
Executes the automated 64-check deployment readiness test suite verifying bundles, models, Docker configurations, and security headers.

---

## 🐳 Docker Deployment (Multi-Stage)

A hardened, multi-stage [Dockerfile](file:///Dockerfile) is provided:
- **Stage 1 (Builder):** Uses `node:22-alpine` to compile Vite assets and bundle the server.
- **Stage 2 (Runner):** Uses a minimal `node:22-alpine` image, executes under the non-root `node` user, installs only production dependencies, and configures an active `HEALTHCHECK`.

### 1. Build Container Image
```bash
docker build -t medlens-ai:latest .
```

### 2. Run Container Locally
```bash
docker run -d \
  --name medlens-ai \
  -p 3000:3000 \
  -e PORT=3000 \
  -e NODE_ENV=production \
  -e APP_URL=http://localhost:3000 \
  -e GEMINI_API_KEY=your_gemini_api_key \
  -e VITE_FIREBASE_API_KEY=your_firebase_api_key \
  -e VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com \
  -e VITE_FIREBASE_PROJECT_ID=your-project-id \
  -e VITE_FIREBASE_STORAGE_BUCKET=your-project.firebasestorage.app \
  medlens-ai:latest
```

### 3. Test Container Health
```bash
docker inspect --format='{{json .State.Health.Status}}' medlens-ai
```
Should output `"healthy"`.

---

## ☁️ Cloud Hosting Setup

MedLens AI is compatible with any container or Node.js hosting platform (Render, Google Cloud Run, Railway, AWS ECS, Fly.io).

### Deploying to Render (Recommended)
1. **Create Web Service:** Connect your GitHub repository on Render.
2. **Environment:** Select **Node** or **Docker**.
   - If using **Node**:
     - **Build Command:** `npm ci && npm run build`
     - **Start Command:** `npm start`
   - If using **Docker**:
     - Render detects `Dockerfile` automatically.
3. **Environment Variables:** Add all variables from [.env.example](file:///.env.example) in the Render Dashboard under **Environment**.
4. **Health Check Path:** Set to `/health`.
5. **Auto-Deploy:** Enable auto-deploy on pushes to `main`.

### Deploying to Google Cloud Run
```bash
# Build and submit container to Google Artifact Registry
gcloud builds submit --tag gcr.io/PROJECT_ID/medlens-ai

# Deploy to Cloud Run
gcloud run deploy medlens-ai \
  --image gcr.io/PROJECT_ID/medlens-ai \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated \
  --port 3000 \
  --set-env-vars "NODE_ENV=production,GEMINI_API_KEY=projects/PROJECT_ID/secrets/gemini-key"
```

---

## 🔥 Firebase Security, Auth & Authorized Domains

To ensure smooth authentication and secure document operations in production:

### 1. Add Production Domain to Authorized Domains
In [Firebase Console](https://console.firebase.google.com/):
1. Navigate to **Authentication** > **Settings** > **Authorized domains**.
2. Click **Add domain**.
3. Add your production domain (e.g. `medlens-ai.onrender.com` or custom domain `app.medlens.ai`).
4. Without this step, Google Sign-In and email link authentications will be blocked by Firebase Auth with `auth/unauthorized-domain`.

### 2. Firestore Security Rules
Ensure your Firestore rules enforce owner-scoped boundaries:
```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId}/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
    match /reports/{reportId} {
      allow read, write: if request.auth != null && request.auth.uid == resource.data.userId;
      allow create: if request.auth != null && request.auth.uid == request.resource.data.userId;
    }
  }
}
```

### 3. Cloud Storage Security Rules
Ensure uploaded documents can only be accessed by the authenticating patient:
```javascript
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    match /users/{userId}/{allPaths=**} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
  }
}
```

---

## 🫀 3D Anatomical Model Asset Strategy

MedLens AI incorporates the open-source **Z-Anatomy Human Atlas (CC BY-SA 4.0)**, consisting of realistic 3D GLB models organized into anatomical systems:
- `body.glb`: Outer skin shell, surface landmarks, and translucent anatomical reference.
- `visceral.glb`: Internal organs (heart, lungs, liver, kidneys, pancreas, spleen, GI tract).
- `cardiovascular.glb`: Major arteries, veins, coronary vessels, and vascular trees.
- `joints.glb`: Skeletal joints and articular cartilage.
- `lymphoid.glb`: Spleen, thymus, and major lymph node stations.

### Asset Distribution Architecture
1. **Local Bundle Distribution (Default):**
   - The models reside in `public/models/z-anatomy/`.
   - `npm run build` bundles them directly into `dist/models/z-anatomy/`.
   - The production server serves them at `/models/z-anatomy/*` with HTTP `Cache-Control: public, max-age=31536000, immutable` and `Content-Type: model/gltf-binary`.
   - The models remain functional offline and require no external cloud storage egress costs.
2. **External CDN Distribution (High Scale):**
   - For high-traffic enterprise deployments, set `ANATOMY_MODEL_URL` in `.env` to point to a CDN or Cloud Storage bucket (e.g. `https://cdn.medlens.ai/models/z-anatomy/manifest.json`).

---

## 🩺 Health Checks & System Monitoring

The application provides dedicated health check endpoints for cloud load balancers and container orchestrators:

- **Endpoint:** `GET /health` or `GET /api/health`
- **Response Format:**
  ```json
  {
    "ok": true,
    "status": "healthy",
    "service": "medlens-ai",
    "environment": "production",
    "uptimeSeconds": 8421,
    "timestamp": "2026-11-25T15:30:00.000Z",
    "port": 3000,
    "modelAsset": {
      "id": "z-anatomy-atlas",
      "name": "Z-Anatomy Human Atlas (CC BY-SA 4.0)",
      "url": "/models/z-anatomy/manifest.json",
      "source": "server",
      "sizeBytes": 6893,
      "loadedAt": "2026-11-25T15:30:00.000Z"
    }
  }
  ```

---

## ✅ Post-Deployment Verification Checklist

Once deployed to your hosting provider, perform these steps to verify full operational readiness:

- [ ] **Health Check:** Open `https://your-domain.com/health` in your browser. Verify HTTP 200 and `"status": "healthy"`.
- [ ] **Security Headers:** Inspect response headers using `curl -I https://your-domain.com/health`. Verify `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Content-Security-Policy`.
- [ ] **3D Anatomy Viewer:** Navigate to `/anatomy`. Verify that all layers (skin, organs, cardiovascular) load smoothly without WebGL shader errors.
- [ ] **SPA Deep Linking:** Refresh on `/vault` or `/compare`. Ensure the page reloads correctly via SPA fallback routing rather than returning a 404 error.
- [ ] **Authentication:** Test user registration, email login, and Google sign-in. Ensure redirect returns to the app dashboard cleanly.
- [ ] **Report Upload & OCR:** Upload a sample laboratory PDF report. Verify text extraction, parameter classification, and reference range evaluation.
- [ ] **PDF Export:** Click **Export Medical PDF** from an analysis view. Verify printable A4 document generation and download.
- [ ] **Multilingual Toggle:** Switch language to Tamil, Hindi, Telugu, or Malayalam. Verify localized UI and persistent preferences.

---

## ⚠️ Unresolved External Configuration Requirements

The following items depend on external accounts and manual administration in third-party dashboards before production launch:

1. **Google AI Studio API Key Provisioning:**
   - Generate a production Gemini API key in [Google AI Studio](https://aistudio.google.com/).
   - Add as `GEMINI_API_KEY` in your hosting provider's secrets manager.
2. **Firebase Authorized Domains Configuration:**
   - Add your public deployment domain (e.g. `your-app.onrender.com`) to **Firebase Console > Authentication > Settings > Authorized Domains**.
3. **Google Cloud Billing & Project Quotas:**
   - Ensure the Google Cloud project linked to Firebase has an active billing account (Blaze plan) if high OCR or large document storage throughput is required.
4. **Custom Domain DNS Configuration (Optional):**
   - If using a custom domain (e.g. `app.medlens.ai`), configure CNAME records to point to your hosting provider's assigned host address.
5. **CORS Origin Authorization:**
   - If accessing MedLens AI via external client web applications, add those domains to the `ALLOWED_ORIGINS` environment variable.

---

## ☁️ Cloudflare Workers Deployment

MedLens AI is pre-configured for **Cloudflare Workers + Workers Static Assets** via [`wrangler.jsonc`](wrangler.jsonc) and [`worker/index.ts`](worker/index.ts). See [`DEPLOYMENT.md`](DEPLOYMENT.md) for full dashboard settings, runtime secrets, Firebase Authorized Domains, and optional external TTS hosting instructions.

- **Local Cloudflare Preview:** `npm run cf:dev`
- **Production Build:** `npm run build`
- **Deploy to Cloudflare:** `npm run deploy`

---

## 📄 License & Attribution
- **Application Code:** Proprietary & Confidential — MedLens AI Team.
- **Anatomical 3D Models:** [Z-Anatomy](https://www.z-anatomy.net/) Human Atlas, licensed under **Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0)**, derived from BodyParts3D (The Database Center for Life Science, Japan).
