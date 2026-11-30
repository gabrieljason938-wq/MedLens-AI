<div align="center">
  <img src="docs/assets/banner.png" alt="MedLens AI — See beyond the numbers. Understand your health." width="100%" />

  # MedLens AI

  **Medical intelligence, made visible.**

  An AI-powered medical report analysis and interactive human anatomy platform.

  `REACT` · `TYPESCRIPT` · `THREE.JS` · `GEMINI AI` · `FIREBASE`

  [Explore features](#experience) · [Architecture](#architecture) · [Get started](#get-started) · [Security](#privacy-security) · [Roadmap](#roadmap)

  ![React](https://img.shields.io/badge/React-081827?style=for-the-badge&logo=react&logoColor=61DAFB)
  ![TypeScript](https://img.shields.io/badge/TypeScript-123B74?style=for-the-badge&logo=typescript&logoColor=white)
  ![Three.js](https://img.shields.io/badge/Three.js-092A39?style=for-the-badge&logo=threedotjs&logoColor=white)
  ![Firebase](https://img.shields.io/badge/Firebase-30251B?style=for-the-badge&logo=firebase&logoColor=FFCA28)
  ![Gemini](https://img.shields.io/badge/Gemini_AI-263377?style=for-the-badge&logo=googlegemini&logoColor=white)
  ![Vite](https://img.shields.io/badge/Vite-282353?style=for-the-badge&logo=vite&logoColor=white)

</div>

---

## ✦ The vision

Medical reports contain valuable information, but unfamiliar terminology, numerical results and reference ranges can make them difficult to understand. **MedLens AI** brings report extraction, structured interpretation and interactive anatomy into a unified personal health workspace.

Rather than showing isolated numbers, the platform connects verified laboratory findings to relevant anatomical systems and presents understandable educational explanations.

> [!IMPORTANT]
> MedLens AI is an educational, non-diagnostic application. Its anatomical models are general reference models, not patient-specific scans. Laboratory abnormalities alone do not establish organ damage or disease. Consult a qualified healthcare professional for medical decisions.

<a id="experience"></a>

## ✦ Experience

<table>
<tr>
<td width="50%" valign="top">
<img src="docs/assets/cyber-body.webp" alt="Cyber-medical human anatomy artwork" width="100%" />
<h3>01 / Explore human anatomy</h3>
Interactive anatomical meshes, system filters, report-linked selection, organ focus, layer visibility and transparent-body exploration.
</td>
<td width="50%" valign="top">
<img src="docs/assets/cyber-heart.webp" alt="Cyber-medical heart artwork" width="100%" />
<h3>02 / Understand your results</h3>
Verified laboratory values, reference-range comparisons, organ associations and AI-assisted educational explanations.
</td>
</tr>
</table>

<sub>Original AI-generated decorative artwork for the public-facing interface; not screenshots or clinical reference images.</sub>

<details open>
<summary><b>◈ Intelligent report processing</b></summary>

- Upload digital PDFs, scanned reports and supported images.
- Extract embedded PDF text or use OCR when needed.
- Review extracted test names, values, units and reference intervals.
- Correct uncertain entries before analysis.
- Save structured medical results independently of optional original-file retention.

</details>

<details>
<summary><b>◈ Interactive 3D anatomy</b></summary>

- Explore genuine reference anatomy with rotation, zoom, pan and layer controls.
- Connect selected report parameters to relevant anatomical structures.
- Focus on individual organs with clean highlighting and optional labels.
- Preserve natural anatomical geometry and medical uncertainty.

</details>

<details>
<summary><b>◈ AI health intelligence</b></summary>

- Deterministic reference-range classification paired with AI-assisted explanations.
- Report-aware assistant and educational health insights.
- Historical results, report comparison and PDF export.
- Separate measured values from generated explanatory text.

</details>

<details>
<summary><b>◈ Multilingual and accessible experience</b></summary>

The interface targets **English, Tamil, Hindi, Telugu and Malayalam**. Multilingual narration, guided audiovisual tours, adaptive graphics quality and mobile-specific controls are enhancement targets; verify their current implementation and device support before relying on them.

</details>

<details>
<summary><b>◈ Personal health workspace</b></summary>

Firebase authentication, user-owned report history, saved preferences and cloud persistence. Original PDF/image retention is optional and depends on configured storage availability.

</details>

<a id="architecture"></a>

## ✦ Architecture

<div align="center">
<img src="docs/assets/workflow.png" alt="Report upload, extraction, verification, analysis and anatomy exploration workflow supported by Firebase" width="100%" />
</div>

<details>
<summary><b>View interactive GitHub-rendered system diagram</b></summary>

```mermaid
flowchart TD
    A[User] --> B[Upload report]
    B --> C{Embedded text available?}
    C -->|Yes| D[PDF text extraction]
    C -->|No| E[OCR]
    D --> F[Review extracted results]
    E --> F
    F --> G[Reference-range analysis]
    G --> H[Save structured report]
    H --> I[(Cloud Firestore)]
    G --> J[AI explanation]
    H --> K[Active report state]
    K --> L[3D anatomy mapping]
    J --> M[Health insights]
    L --> N[Organ inspection]
    M --> N
    N -. Optional narration .-> O[Voice explanation]
    P[Firebase Authentication] --> H
    H -. Optional retention .-> Q[Cloud Storage]
    classDef core fill:#12364b,stroke:#19c8e3,color:#ffffff;
    classDef store fill:#30274a,stroke:#ab95ff,color:#ffffff;
    class A,B,F,G,H,K,L,N core;
    class I,P,Q store;
```

</details>

### Technology stack

| Layer | Technology | Responsibility |
| :--- | :--- | :--- |
| Interface | React · TypeScript · Vite | Responsive application and state management |
| Graphics | Three.js · React Three Fiber · Z-Anatomy | Interactive reference anatomy |
| Document processing | PDF.js · Tesseract.js | PDF text extraction and OCR |
| Intelligence | Gemini AI | Educational explanations and report summaries |
| Application services | Node.js | Server-side integration and API handling |
| Identity | Firebase Authentication | Account access and Google sign-in |
| Persistence | Cloud Firestore | User-owned structured reports and preferences |
| Optional retention | Cloud Storage | Original documents when configured |
| Voice enhancement | Browser speech synthesis / configured TTS | Language-dependent narration |

### Anatomy mapping examples

| Laboratory finding | Educational association |
| :--- | :--- |
| Creatinine, urea | Kidneys and filtration |
| ALT, AST | Liver-related function |
| LDL, HDL, triglycerides | Cardiovascular system |
| Glucose, HbA1c | Metabolism and glucose regulation |
| TSH | Thyroid function |
| Haemoglobin, RBC | Blood-related physiology |

Associations may involve more than one anatomical system. A selected organ highlight indicates an educational relationship, not diagnosed pathology.

<a id="get-started"></a>

## ✦ Get started

### Prerequisites

- Git and a compatible Node.js LTS version (check `package.json`).
- A Firebase project with Authentication and Cloud Firestore configured.
- A Gemini API credential for AI features.
- A WebGL-capable browser for interactive anatomy.

### Local setup

Clone this repository using the **Code** button on GitHub, open the cloned folder, then run:

```bash
npm install
npm run dev
```

Open the local URL printed by the development server (previous local testing used `http://localhost:3000`).

<details>
<summary><b>Configure environment variables and Firebase</b></summary>

1. Inspect the repository's environment example, Firebase initialization and server configuration for the exact required variables.
2. Configure the Gemini API key server-side; do not expose it in a browser bundle.
3. Enable the authentication providers required by the application.
4. Authorize your development and production hostnames in Firebase Authentication.
5. Configure the correct Firestore project and database ID, including a named database if used.
6. Review and deploy the project's ownership-based security rules and required indexes to the intended database.
7. Configure Cloud Storage only if original-document retention is needed and available.

Official configuration resources: [Firebase documentation](https://firebase.google.com/docs) · [Gemini API documentation](https://ai.google.dev/gemini-api/docs) · [Three.js documentation](https://threejs.org/docs/)

> Never commit `.env` secrets, service account private keys or real patient records. Use the exact configuration keys from your codebase, not guessed environment variable names.

</details>

<details>
<summary><b>Build and verify</b></summary>

```bash
npx tsc --noEmit
npm run build
```

Run `npm run` to discover the actual available test and startup scripts. Use synthetic reports to verify extraction, saving, report switching and organ selection. Confirm the deployed site's authorized authentication domains before testing Google sign-in.

</details>

<a id="privacy-security"></a>

## ✦ Privacy & security

- User-owned Firestore records and authenticated access.
- Ownership-based security rules and cross-user access denial.
- Server-side handling of private API credentials.
- Explicit review of uncertain medical values.
- Optional original-document retention, separate from structured results.
- Synthetic or de-identified reports for development and demonstrations.

Previous development testing reported 18/18 live Firestore checks, including authenticated writes, server-confirmed reads and cross-user isolation. These are reported development results, not a current CI badge, independent audit or clinical validation.

For any production use involving real medical information, assess privacy obligations, data processing arrangements, retention, consent and service security before enabling the workflow. No clinical certification or regulatory compliance is claimed.

<a id="roadmap"></a>

## ✦ Roadmap

| Area | Direction |
| :--- | :--- |
| Anatomy | Improve visual fidelity, focused highlighting and label decluttering |
| Voice | Verify speech support across all five languages |
| Responsive design | Validate desktop, tablet and mobile layouts on real devices |
| Guided tours | Synchronize organ focus, narration and subtitles |
| Quality assurance | Expand report extraction and rendering regression tests |
| Deployment | Validate production configuration, authentication and cloud persistence |

## ✦ Credits & attribution

- [Z-Anatomy](https://www.z-anatomy.com/) — reference anatomical assets. Preserve applicable attribution, licence notices and asset-specific terms.
- [Three.js](https://threejs.org/), [React Three Fiber](https://r3f.docs.pmnd.rs/), [PDF.js](https://mozilla.github.io/pdf.js/) and [Tesseract.js](https://tesseract.projectnaptha.com/) — visualization and document-processing technologies.
- [Firebase](https://firebase.google.com/) and [Gemini](https://ai.google.dev/) — cloud and AI integrations.
- Decorative cyber-medical artwork generated for MedLens AI.

Repository licensing is governed by its actual licence file, if present. Third-party assets retain their respective licences.

---

<div align="center">

### MEDLENS AI

**Read with clarity. Explore with confidence.**

Developed by **A. Jason Gabriel**

[GitHub profile](https://github.com/gabrieljason938-wq) · [Back to top](#medlens-ai)

</div>
