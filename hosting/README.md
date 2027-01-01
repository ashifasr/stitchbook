# Private Stitchbook on Netlify

This is the production build for [Stitchbook](https://stitchbook-unit.netlify.app). The repository's `netlify` branch publishes the five workspaces. The root `netlify.toml` runs from the repository root to include the production schema, then builds `hosting/`. Only the built `hosting/site/` directory contains website assets. Netlify Functions handle the workspace API and employee links separately.

Keep the Netlify base directory at the repository root and leave the package directory blank. An old package override pointing at `hosting/` can prevent the deploy from collecting migrations. The production branch is `netlify`. A new deployment keeps the saved shop in place.

## Access

Open [Owner](https://stitchbook-unit.netlify.app/owner/), choose **Continue with Netlify** and use the account linked to the original shop. If prompted, confirm the name and phone on the owner profile. Only the verified owner can assign access and create links. Enabling site-wide Netlify team protection would prevent employees from opening their links.

1. In **Employee details**, choose **Assign app**. Enter the employee’s name and phone number. Select **Employees** for daily work alone, or choose a department to also allow that production work.
2. Choose **Save & get link**. Use **Share link** or **Copy link** and send it privately to this employee. Anyone with the unused link can claim it. The link works once and expires in 24 hours.
3. The employee taps the link in their regular browser. It opens **Daily work** directly. They can return to [Employees](https://stitchbook-unit.netlify.app/employees/) in that browser, or use **My team** for an assigned department.
4. Use **New private link** for an existing employee, a lost phone or a change of browser. This replaces any unused link immediately. Opening the new link disconnects the old browser. To stop access immediately, choose **Edit details → Remove access**. Restoring an assignment, changing the phone number or changing the app requires a fresh link.

Existing employee sessions and past work and wages continue to use the same records. Unused numeric codes have been retired. The owner can review daily work and set wages. Owner accounts cannot use employee links.

A secure, HTTP-only cookie remembers a browser for up to a year. The link puts a random secret in a URL fragment. The employee page clears the fragment and submits the secret in a same-origin POST. The database keeps only hashes of invitations and sessions. The server checks the current assignment and saves the employee profile, consumed invitation and session in one conditional update.

## Records and testing

The source of truth is Netlify Database (PostgreSQL). One versioned document in `stitchbook_workspace` contains the unit's seven related tables and team identity mappings. A private SQLite database in memory applies the existing SQL and access checks per request. A conditional SQL update commits the entire operation or returns a conflict. This is intended for a small unit. As the shop grows, review database, response size and compute usage.

Automatic checks for an unchanged revision use a short-lived Netlify Blobs cache containing only opaque tags and expiry times. New screens, edits and manual refreshes use PostgreSQL. The cache never serves an entry, contact or account.

From this folder use Node 24, `npm ci`, `npm run build`, then `npm test`. The integration tests use a temporary local PostgreSQL-compatible Netlify Database and synthetic data. The deploy applies the versioned schema in `netlify/database/migrations/`. Do not edit a migration that has been applied.

Keep backups, keys and live exports out of the web files, source history and build logs. The in-app export covers operational records. The original address redirects visitors to the corresponding workspace. The previous database is a point-in-time recovery copy and receives no new entries. The one-time transfer page has been removed.
