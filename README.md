# SME Group website + SME TerraCore CMS (Vite + React + Tailwind)

One project, one Netlify site.

| Address | What |
|---|---|
| `/` | Public website, including the **website dashboard** (live figures) |
| `/#/cms` | Main dashboard (rearrange freely) |
| `/#/cms/tms` | Vehicle log (also reachable as `/#/tms`, so the installed app keeps working) |
| `/#/cms/website` | **Website dashboard** settings + preview |
| `/#/cms/sources` | Data sources |

## Setup
1. **Apps Script**: open your existing project, replace its code with `apps-script/Code.gs` (keep your own `SHEET_ID` and `CLIENT_ID`), then **Deploy > Manage deployments > Edit > New version > Deploy**. The web app URL stays the same. This one update adds the 30-day login and the public website numbers.
2. `cp .env.example .env` and fill `VITE_GOOGLE_CLIENT_ID` and `VITE_SCRIPT_URL`.
3. `npm install`, `npm run dev` to test, `npm run build`, then upload `dist` to Netlify (or connect the repo: `netlify.toml` already sets build = `npm run build`, publish = `dist`).
4. Add your Netlify domain to the OAuth client's authorised JavaScript origins (Google Cloud Console > Credentials).

## Website dashboard
The website shows its own fixed dashboard fed by a public, read-only endpoint (`?action=public`) that returns totals only: vehicles and MT today / this month, a 14-day chart and material-wise MT. No vehicle numbers, drivers, phones or transporters leave the spreadsheet. Choose what shows (or hide it) in **CMS > Website dashboard**. Numbers are cached for 60 seconds and refresh immediately after any change in the CMS. If the backend is unreachable the site simply hides the section.

## Staying signed in
Google sign-in happens once. The server then issues a signed 30-day session kept on that device, so reloads, navigating to the website and back, and coming back tomorrow no longer ask again. Sign out ends it. Removing someone from the spreadsheet's sharing cuts them off immediately, even with a valid session.
# SME-TMS
