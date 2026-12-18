# What's on Calendar – Gelephu Mindfulness City

A public calendar web application for festivals, civic events, and tourism activities in Gelephu Mindfulness City, built with React, Vite, Tailwind CSS, and Firebase Firestore.

## Workflow
- **Public Calendar**: Displays only `Approved` events in Month grid or chronological List view, with category filtering, search, date range filtering, and `.ics` calendar export.
- **Contributor Submissions**: Contributors enter the shared Contributor PIN (`1234` by default, configurable via `VITE_CONTRIBUTOR_PIN`) to submit events into the private `Pending` queue. The Vetting navigation item shows the live pending count via `/meta/stats` without exposing pending event details.
- **Master Admin Vetting**: Authorized admins sign in with Google on the Vetting tab to review, approve, reject (with optional note), edit, delete, export CSV, or load sample listings.

## Deploying to Vercel via GitHub
1. Push this repository to GitHub.
2. Import the repository in [Vercel](https://vercel.com/new) (Framework Preset: **Vite**, Build Command: `npm run build`, Output Directory: `dist`).
3. (Optional) Add environment variables in Vercel Project Settings:
   - `VITE_CONTRIBUTOR_PIN` — change from the default `1234` before sharing publicly.
   - `VITE_FIREBASE_*` — only required if overriding the bundled `firebase-applet-config.json`.
4. After deploying, add your Vercel domain (e.g., `your-app.vercel.app`) to **Firebase Console → Authentication → Settings → Authorized domains** so Google Sign-In works in production.
5. Review and tighten `firestore.rules` (including the bootstrapped admin email in `isAdmin()`) before opening the app broadly.

## Local Development
```bash
npm install
npm run dev
```
