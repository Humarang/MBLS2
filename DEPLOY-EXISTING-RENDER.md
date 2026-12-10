# MBL Permanent Website — Update the Existing Render Service

**Site:** https://mbl-web-580s.onrender.com/

**Source:** `Website Final (v.1).zip` provided by the organiser. This release keeps the source website's dark/red design, MBL crest, moving hero, original assets and progressive registration layout.

## BEFORE YOU BEGIN — Important for Season 1

The first tournament is **Saturday, 12 December 2026**. To avoid disrupting live event registrations, **do this upgrade AFTER the Season 1 tournament** and after exporting and saving your current registrations, contact messages and email records. Deploying the website ZIP alone will **NOT** enable the new season features; Apps Script needs the matching code update. Until then, keep the current live service as-is.

## Step 1 — Make backups

1. Download/copy your existing Google Spreadsheet, Google Apps Script source and the current GitHub repository to a safe location.
2. In Render → your current Web Service → Environment, record the **variable names** already present. Do NOT paste values, API keys or passwords into any chat, ZIP or public repository.
3. Ensure you have admin access, the correct Google account, and permission to update the existing Apps Script deployment.

## Step 2 — Upgrade the SAME Google Apps Script project

1. Open the Apps Script project currently connected to your live MBL website. Confirm that Script Properties still contain `MBL_SHEET_ID`, `MBL_PROOF_FOLDER_ID` and `MBL_API_KEY`.
2. Replace its `Code.gs` content with `google-apps-script/Code.gs` from this ZIP, and save.
3. In the script editor, choose and run **`setupDatabase`**. Authorize any requested permissions. This migration reuses the existing spreadsheet and proof folder; it appends season metadata to registration columns without moving the first 26 original registration columns; creates/validates `Seasons` and `Results`, and leaves previous registrations/Contacts/EmailQueue in place. It does **not** send historical receipt emails automatically.
4. Google Apps Script → Deploy → **Manage deployments** → Edit the existing Web App deployment → **New version** → Deploy. Reusing the same deployment generally retains the original `/exec` URL.
5. If a new Web App URL was created, update `MBL_SHEETS_URL` in Render Environment. Keep `MBL_SHEETS_SECRET` aligned with Apps Script `MBL_API_KEY`; never expose either value. Keep the existing Google account ownership.
6. Check the new `Seasons` and `Results` tabs in your private Google Sheet. The default migrated Season 1 record initially has registration status **Closed** for safety. Confirm actual Season 1 venue and prize; make any corrections in Admin only after the deployment.

**STOP if the script migration fails.** Do not deploy the frontend first: otherwise the new /api/league and Season Manager endpoints cannot work.

## Step 3 — Update the SAME GitHub repository and Render service

1. Extract `MBL-LIFETIME-PRODUCTION-AUTO-UPDATE-V4.zip` on Windows. Open the `MBL-Website` folder. Upload/commit the **contents** to the root of the GitHub repository that the current Render service uses. Do not upload the ZIP itself or create an extra nested folder above `server.py` and `Dockerfile`.
2. In GitHub, keep the existing repository, branch and Render connection. Replace old files that changed, and include new files: `public/league.js`, `public/league.css`, `public/tournaments.html`, `public/tournaments.js`, `public/admin-season.js` and the updated `google-apps-script/Code.gs` (this last file is for the Apps Script editor, not executed on Render).
3. Confirm original design assets are still in `public/assets/`, particularly `crest.png`, `event-poster.png` and `arena.webp`, and `public/style-redesign.css` plus `public/design-app.js`. This package includes them.
4. Open Render → **mbl-web-580s** service → Deploys → **Deploy latest commit** (or use auto-deploy if enabled). Keep your existing environment variables and Render service URL.
5. Keep deployment values such as `MBL_SHEETS_URL`, `MBL_SHEETS_SECRET`, `MBL_ADMIN_PASSWORD` in Render → Environment only. **Do not upload any private `data` directory or passwords.**

## Step 4 — Configure Season 2 in Admin

1. Open https://mbl-web-580s.onrender.com/admin and sign in. Confirm the Google connection is green and the old Season 1 registrations still appear.
2. Scroll to **Season Manager** → click **+ New season**. It prepares the next season and **clears the previous venue, address, prize and banking info**. This prevents accidentally displaying old event details to new registrants.
3. Enter: season name, tournament date and times; **Venue / facility name**; **Full venue address / location**; max teams; NZD fee per player; optional coach fee; minimum age; registration deadline; and **Prize amount (NZD)**. Typing `5000` shows `NZ$5,000` in the public prize preview. You may alternatively type a public prize description such as `NZ$5,000 + trophy`.
4. Enter verified payment bank name, account number, account holder, optional payment code and instructions. These details will be public when registration is Open; verify every digit before accepting payments.
5. Save as **Upcoming** while details are draft. Click **Set as active** when the Season 2 website should appear. Season 1 remains available through Tournament Archive.
6. When prepared to accept submissions and transfer payments, switch the active season status to **Open** and save. Confirm the homepage, Event, Registration, Contact, Teams & Results all display the selected date, venue, prize, fee and available slots.
7. The Admin → Brackets & Match Results section manages Group Stage, Upper Bracket, Lower Bracket and Grand Finals matches, scores and winner. Completed Group Stage results populate public standings. The Season Manager has Champion, Runner-up and Highlights fields for the archive.

## Step 5 — Mandatory checks before publishing registration

- `https://mbl-web-580s.onrender.com/api/health` returns JSON with `ok: true`.
- Home page retains the original animated MBL crest and red/dark theme, and shows the active season, **venue, prize, confirmed teams and slots**.
- Admin is private; `GET /api/admin/seasons` without admin authorization returns `401`.
- In the admin, change a test Season's **venue** and **prize**, save, reload, and confirm changes on Home, Event, Contact, Registration and Teams & Results.
- Change the test fee to $40 or $50. For 5 players and no coach, the displayed amounts should be NZ$200 or NZ$250; substitutes and the configured optional coach fee are extra. Verify actual Google registration snapshots.
- Register **one real controlled test team** using approved test payment evidence, check Google Sheet row, receipt email status and approval-triggered email. Remove/decline test registrations only by your organisers' accepted practice, not by deleting historical rows without backup.
- Confirm Season 1 records/fees remain unchanged and Season 2 registrations have their own season ID. Use mobile and desktop browsers, and refresh after deployment to clear stale service worker caches.
- If the new app cannot talk to Google Sheets, do **not** accept payments or declare the website live. Fix the Script deployment and Render settings first.

## Notes

- The original Season 1 poster/crest artwork is preserved and labelled historical where appropriate; it has a Season 1 mark embedded in the picture. A completely season-neutral image requires approved replacement artwork, not a code edit.
- The historical Season 1 sponsor/gallery graphics are preserved, and new-season highlights stay blank until the organisers publish their official media. Highlight files need to be uploaded to `public/assets/gallery/` before setting paths in Admin.
- A 'lifetime' website means **one persistent codebase and domain** used for many seasons, not a guarantee of free/perpetual hosting or domain renewal.
- Tests in this package are simulated. Actual Google Apps Script permissions, inbox delivery and Render deployment must be verified by the organisers after upload.


## Confirm auto-update (V4)

After updating Google Apps Script and deploying the production code, open **Admin**, **Home**, and **Event** in three tabs of the **same browser profile** on the Render domain. Modify **the active season's** venue or prize, click **Save Season Settings**, and confirm the Admin success message. Both public tabs should reload to the updated details automatically (background tabs reload when opened). For a brand-new Season 2, **Save** first, then click **Set as active**. Visitors using different devices will see the update the next time they load/refresh the site, rather than instantly as a pushed live feed. Do not use the offline demo ZIP on Render.
