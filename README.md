# MBL Bagsic Law League | Permanent Multi-Season Website

Version: **December 2026 – Current Design / Season Manager**

This release upgrades the organiser's **Website Final (v.1)** source (original 30 Nov 2026 visual design), rather than replacing it with a different site. It keeps the original dark/red design, animated crest and hero, existing page layouts, four-step registration, and bank transfer copy controls. The new Season Manager can manage Season 1, 2, 3, etc. without rebuilding the website.

## Features

- Permanent MBL identity and homepage with the current season featured.
- Admin settings per season: name, date, start/end time, **venue/facility name, full location/address, champion prize (NZD)**, capacity, registration fee per player, coach fee, minimum player age, registration deadline and Open/Upcoming/Closed/Completed status.
- Admin bank configuration per season: bank name, account number, account holder, optional payment code, text instructions. Payment card only appears with configured bank details while registration is Open. **Never commit private Google API credentials.** Bank details intended for public payment are shown to visitors while registration is Open.
- A season's homepage and event, contact, registration, and tournament results pages show the selected active season's event date, venue, prize and fee from Google Sheets. Google Maps venue search link.
- Live confirmed team roster / registered counts / remaining slots (only approved team names shown publicly).
- Registration waitlist if all confirmed slots are taken; admin status approval enforces each season's capacity.
- Separate Group Stage, Upper Bracket, Lower Bracket and Grand Finals match editor, plus standings from saved group-stage results.
- Past-season archive and optional season highlight descriptions, photo paths, externally-hosted HTTPS video and champion names.
- Fee snapshots recorded at time of registration; changing future fees does not change past fees.
- Google Sheets Registrations / Contacts / EmailQueue historical records preserved. Old 26-column Season 1 registrations stay in the same sheet; blank season metadata means Season 1.
- Original email receipt and approval automation retained, with season-specific date/venue/fee copy. Email delivery depends on Google authorization, quota and the trigger.
- Responsive mobile views and offline *save for later* behavior, subject to browser storage/permissions. An offline save is **not** a submitted entry.

## Important before publishing

**Do not replace the live website immediately before/during Season 1 on Saturday, 12 December 2026.** The first-time migration creates a Season 1 record marked **Closed** until you intentionally change it in Admin. Back up the existing Google Sheet, Google Apps Script, GitHub repository and Render settings before deploying; test with a separate Render service if possible. Do not erase Season 1 data.

**Required deployment order:** upgrade existing `google-apps-script/Code.gs` in the same Apps Script project; run `setupDatabase()`; redeploy a new version of the same Apps Script Web App (preserving its deployment URL if possible); update the matching Render environment URL only if the Web App URL changed; then deploy this site into the **same GitHub repository and Render service**. Details: `DEPLOY-EXISTING-RENDER.md`.

## Common Admin actions

1. Sign in at `/admin` with existing `MBL_ADMIN_PASSWORD` (or set a new strong one in Render environment variables).
2. In Season Manager, click **+ New season**; its new venue, address, prize and payment details start **blank** to prevent accidentally publishing Season 1 information.
3. Enter Season 2 date, start/end times, venue name and full address, fee per player (e.g., 40/50/100/150), prize amount (e.g., 5000 → NZ$5,000), team limit and official bank/registration instructions.
4. Save as **Upcoming**. Set the season as **Active** when you want it featured. Change the status to **Open for registration** *only when you're ready to accept payments*.
5. Confirm that current season venue, prize, fee, teams and slots appear correctly on Home, Event, Registration, Contact, Teams & Results, and mobile. Run one test registration and verify Google Sheets, receipt email and approval email.
6. In Match Results, add official team names, scores, bracket stages and winners. After the tournament, set the champion and add highlight media to its season record.

A new season does **not** delete or reset the former season's records. Historical registrations use the per-registration amount saved when they were submitted.

## Repository/deployment layout

- `server.py` — WSGI server for Render. No Node.js runtime required.
- `public/` — pages, styling, images and JavaScript, preserving original visuals. `league.js`, `league.css`, `tournaments.js`, `tournaments.html` add the multi-season experience.
- `public/admin-season.js` and `public/admin.html` — the private manager, venue/prize editor, match editor and review tools.
- `google-apps-script/Code.gs` — Google Sheets/Drive data and mail automation. **Needs manual update** to activate the new API actions.
- `tests/` — Python and Node simulation tests. They do **not** prove live Google authorization, mail delivery or hosting safety.

## Security / limitations

- Do not upload `data/`, a `.env` file, API keys, private payment evidence, backups or admin password files to GitHub or your website. Keep `MBL_SHEETS_URL`, `MBL_SHEETS_SECRET`, `MBL_ADMIN_PASSWORD` in Render Environment and Script Properties as relevant. Public bank details are intentionally shown to registrants only when Open.
- Admin passwords and credentials from any distributed older ZIP should be rotated if they have ever been exposed.
- The original crest and Season 1 event poster include Season 1 design/artwork. They are kept unchanged as requested; current poster links are labelled **Season 1 archived artwork**. A truly season-neutral crest needs an approved new artwork asset.
- The original sponsor artwork/gallery are historical Season 1 assets. Upload and publish official new-season media as it becomes available. The Admin highlight photo field expects image paths already uploaded under `public/assets/gallery/`; the Admin does not upload image files to GitHub.
- Brackets and results are edited manually by organisers, not automatically ingested from MLBB gameplay.
- Opening registration requires an accurate venue in Season Manager. If the official date or venue is not final, leave status Upcoming. Do not assume an unverified live Google, mail, Render or browser test has passed.


## Production V4: public page update after Admin Save

- `Save Season Settings` writes the selected season to private Google Sheets. If that season is already active, a fresh visit/reload to **Home** or **Event** immediately uses the saved details. A non-active season must first be **Set as active**.
- In the **same browser profile and website origin**, an already-open Home/Event tab refreshes automatically following a successful Admin save/activation. A hidden tab refreshes when focused again.
- An already-open registration page with unsaved player details **does not automatically reload**, to avoid losing their application. It asks them to refresh before submitting; server-side fee and season validation prevents stale fees from being accepted.
- Visitors on **different browsers/devices** see the change on their next page load/refresh; there is no live push to all remote devices. Production update does **not** require a new GitHub/Render deploy for the edited settings.
- The notification contains only a random local browser timestamp, not private data. The site remains usable if browser storage is blocked (refresh normally).
- If the Google Apps Script migration or deployed Apps Script version has not been updated, none of these Admin saves are guaranteed to work. Use the matching production `Code.gs`, run `setupDatabase` and deploy a new Apps Script version before replacing the live Render site.
- This ZIP is **production** and does not include the offline-demo fetch interceptor or pretend to save Google Sheet data. Run a test Render deployment and backup Season 1 before replacing live site.
