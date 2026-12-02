# MedLens AI — Firebase Authentication Setup Guide

This guide documents the configuration, environment setup, authorized domain management, and security architecture for genuine **Firebase Authentication** in MedLens AI.

---

## 1. Architecture Overview

MedLens AI utilizes the official modular **Firebase v13 SDK** (`firebase/auth`) for genuine, token-backed user identity management.

- **Client Identity Context**: [`src/context/FirebaseContext.tsx`](file:///C:/Users/Jason/antigravity/MedLens-AI/src/context/FirebaseContext.tsx) wraps the application root and exposes reactive session observables, authentication mutations, loading state, and mapped clinical error messages.
- **Split-Screen Authentication Experience**: [`src/components/auth/AuthView.tsx`](file:///C:/Users/Jason/antigravity/MedLens-AI/src/components/auth/AuthView.tsx) provides a responsive split-screen layout pairing real-time 3D anatomical silhouette telemetry with glassmorphism forms.
- **Route Guard Protection**: Unauthenticated access attempts to clinical dashboard routes (`overview`, `upload`, `analysis`, `anatomy`, `insights`, `assistant`, `trends`, `compare`, `vault`, `settings`) automatically redirect to the sign-in view unless executing in the isolated synthetic demo sandbox.
- **Session Persistence**: Backed by `browserLocalPersistence` through `onAuthStateChanged()`.

---

## 2. Firebase Console Configuration

### A. Enable Sign-In Providers

1. Navigate to the [Firebase Console](https://console.firebase.google.com/).
2. Select your project (e.g. `daring-zenith-4g33w`).
3. In the left navigation sidebar, go to **Build** &rarr; **Authentication**.
4. Open the **Sign-in method** tab.
5. Enable the following providers:
   - **Email/Password**:
     - Toggle **Email/Password** to **Enabled**.
     - *(Optional)* Enable **Email link (passwordless sign-in)** if desired.
     - Click **Save**.
   - **Google**:
     - Toggle **Google** to **Enabled**.
     - Set the **Project public-facing name** to `MedLens AI`.
     - Select a **Project support email**.
     - Click **Save**.

---

### B. Configure Authorized Domains

> [!IMPORTANT]
> OAuth popups (such as Google Sign-In) and email action links require the hosting domain to be registered in the **Authorized Domains** list in Firebase Console.
>
> If a domain is missing, Google Sign-In will immediately fail with the error:
> `auth/unauthorized-domain: This domain is not authorized for OAuth operations for your Firebase project.`

To authorize domains:
1. In the Firebase Console, go to **Authentication** &rarr; **Settings** &rarr; **Authorized domains**.
2. Verify or add the following entries:
   - `localhost` *(for local development)*
   - `127.0.0.1` *(for local IP testing)*
   - `<your-project-id>.firebaseapp.com`
   - `<your-project-id>.web.app`
   - `<your-custom-production-domain.com>` *(if hosting on custom DNS)*
3. **CRITICAL FORMAT RULE**:
   - Do **NOT** include protocols (`http://` or `https://`).
   - Do **NOT** include port numbers (e.g., use `localhost`, **never** `http://localhost:5173` or `localhost:3000`).

---

### C. Deploy Declarative Auth Configuration via Firebase CLI

MedLens AI maintains declarative auth rules in [`firebase.json`](file:///C:/Users/Jason/antigravity/MedLens-AI/firebase.json):

```json
{
  "auth": {
    "providers": {
      "emailPassword": true,
      "googleSignIn": {
        "oAuthBrandDisplayName": "MedLens AI",
        "supportEmail": "support@medlens.ai",
        "authorizedRedirectUris": [
          "https://daring-zenith-4g33w.firebaseapp.com/__/auth/handler",
          "http://localhost"
        ]
      }
    }
  }
}
```

To deploy this configuration directly to your Firebase project:

```bash
npx -y firebase-tools@latest deploy --only auth
```

---

## 3. Environment Variables Configuration

MedLens AI reads configuration from [`src/firebase.ts`](file:///C:/Users/Jason/antigravity/MedLens-AI/src/firebase.ts), supporting Vite environment variables with graceful fallback to [`firebase-applet-config.json`](file:///C:/Users/Jason/antigravity/MedLens-AI/firebase-applet-config.json).

To configure custom environment variables, copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

### Required Client Environment Variables:

| Variable Name | Purpose | Example Value |
| :--- | :--- | :--- |
| `VITE_FIREBASE_API_KEY` | Public Firebase Web API Key | `AIzaSyApQiXzu1vX5...` |
| `VITE_FIREBASE_AUTH_DOMAIN` | Firebase Authentication domain | `daring-zenith-4g33w.firebaseapp.com` |
| `VITE_FIREBASE_PROJECT_ID` | Google Cloud / Firebase project ID | `daring-zenith-4g33w` |
| `VITE_FIREBASE_STORAGE_BUCKET` | Cloud Storage bucket | `daring-zenith-4g33w.firebasestorage.app` |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Cloud Messaging Sender ID | `400996561662` |
| `VITE_FIREBASE_APP_ID` | Web Application Client ID | `1:400996561662:web:...` |
| `VITE_FIREBASE_FIRESTORE_DATABASE_ID` | Named Firestore database ID | `ai-studio-medlensai-...` |

> [!CAUTION]
> **Zero Service Account Exposure Standard**:
> Never place private Google Cloud service account keys (e.g. `serviceAccountKey.json`, private keys containing `"type": "service_account"`) in frontend code, client bundles, or public repositories.
> Client SDKs only require the public Web API configuration shown above. Service account keys grant administrative server privileges and must strictly remain on secure backend environments.

---

## 4. Implemented Authentication Features

### 1. Email and Password Registration
- Validates **Full Name** (&ge; 2 chars), valid **Email Address**, and password complexity.
- Password requires minimum 8 characters with at least one uppercase letter and one numeric digit.
- Live **Password Strength Indicator** (Weak / Moderate / Strong).
- **Confirm Password** matching check.
- Mandatory **Privacy Policy and Terms of Use** acceptance checkbox.
- Automatically sets the user's `displayName` via `updateProfile()`.
- Automatically dispatches an initial email verification link via `sendEmailVerification()`.

### 2. Email and Password Login
- Validates credentials against Firebase Authentication.
- Error code mapping converts technical codes (e.g., `auth/invalid-credential`, `auth/user-not-found`, `auth/wrong-password`) into clear, actionable messages.

### 3. Google Sign-In
- Uses `signInWithPopup(auth, googleProvider)`.
- Configured with `prompt: 'select_account'` for multi-account selection.
- Gracefully handles pop-up dismissal (`auth/popup-closed-by-user`) without erroneous error banners.

### 4. Email Verification
- Displays verification status badge (`Verified` / `Unverified`) in the top navigation profile tray.
- Includes a dedicated verification mode in `AuthView` with automated resend cooldown timer (60s).
- Unverified user warning banner in the clinical dashboard with a 1-click **Resend or Complete** action.

### 5. Forgot Password & Password Reset
- `sendPasswordResetEmail(auth, email)` dispatches recovery links.
- Handles Firebase URL action codes (`?mode=resetPassword&oobCode=...`) directly inside `AuthView`.
- Validates the action code via `verifyPasswordResetCode()` and commits the new password via `confirmPasswordReset()`.

### 6. Password Visibility Toggles
- Interactive `Eye` / `EyeOff` toggles on password and confirm password inputs across all forms.

### 7. Persistent Authenticated Sessions & Protected Routes
- `onAuthStateChanged(auth, callback)` automatically restores the authenticated user session across page reloads and browser restarts.
- Unauthenticated access to dashboard routes (`overview`, `upload`, `analysis`, etc.) redirects to the sign-in view.
- Synthetic demo playground remains accessible without requiring credentials, strictly isolated to simulated data (`SYNTH-9482`).

### 8. Secure Logout
- `signOut(auth)` properly destroys client tokens, clears active session state, and redirects the user to the public landing page.
