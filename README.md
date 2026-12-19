# What's on Calendar – Gelephu Mindfulness City

A public calendar web application for festivals, civic events, and tourism activities in Gelephu Mindfulness City, powered by **Google Sheets** via your deployed **Google Apps Script** Web App URL and ready for Vercel hosting via GitHub.

## Workflow
- **Public Calendar**: Opens immediately with no login required, showing only `Approved` events from your Google Sheet in Month grid or chronological List view, with category filters, search, date range filtering, and `.ics` calendar export.
- **Contributor Submissions**: Contributors enter the `ADMIN_PIN` configured inside `google-apps-script/Code.gs`. Submissions are verified server-side and saved as `Pending` rows.
- **Master Admin Vetting**: The Vetting tab shows the live pending count badge (`?action=pendingCount`). Master admins sign in with the `MASTER_PIN` configured in `google-apps-script/Code.gs` to approve, reject (with optional note), edit, delete rows, or export CSV.

## Backend (`google-apps-script/Code.gs`)
1. Open your Google Sheet (`16uU0_GYVS9KrCigk6eL_LIu7AfzuJ_NMIa6fGuA8e4o`) → **Extensions → Apps Script**.
2. Paste `google-apps-script/Code.gs`, customize `ADMIN_PIN` and `MASTER_PIN`, and run `setup()` once.
3. Deploy as **Web app** (**Execute as: Me**, **Who has access: Anyone**).

## Deploying to Vercel via GitHub
1. Push this repository to GitHub.
2. Import the repository in [Vercel](https://vercel.com/new) (Framework Preset: **Vite**, Build Command: `npm run build`, Output Directory: `dist`).
3. Optional Vercel environment variables:
   - `VITE_APPS_SCRIPT_URL` — your deployed `/exec` URL.
   - `VITE_GOOGLE_SHEET_ID` — your Google Sheet ID for the **Open Sheet** link in Vetting.

## Local Development
```bash
npm install
npm run dev
```
