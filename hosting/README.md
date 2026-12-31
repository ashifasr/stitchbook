# Private Stitchbook on Netlify

This is the production build for [Stitchbook](https://stitchbook-unit.netlify.app). The repository's `netlify` branch publishes the five workspaces. The root `netlify.toml` runs from the repository root to include the production schema, then builds `hosting/`. Only the built `hosting/site/` directory contains website assets. Netlify Functions handle the workspace API and employee sign-in separately.

Keep the Netlify base directory at the repository root and leave the package directory blank. An old package override pointing at `hosting/` can prevent the deploy from collecting migrations. The production branch is `netlify`. A new deployment keeps the saved shop in place.

## Sign-in

The sign-in form is reachable without a Netlify account. The API keeps all shop information private. Enabling a site-wide Netlify team login would block employees from reaching the form. Never give staff the owner’s Netlify credentials.

**Owner** — Open [Owner](https://stitchbook-unit.netlify.app/owner/), choose **Sign in with Netlify** and use the account linked to the original shop. If prompted, enter the name and phone on your Stitchbook profile. Only the authenticated owner can assign access or create codes.

1. In **Employee details**, choose **Assign app**. Enter the employee’s name and phone number. Select **Employees** for daily work alone, or choose a department to allow that production work as well.
2. Select **Save & get code** and give the 12 digits to that employee privately. Codes expire after 24 hours and work once. You can generate a replacement with **New one-time code**. This immediately cancels the previous unused code.
3. On their own phone, the employee opens [Employees](https://stitchbook-unit.netlify.app/employees/) and enters the assigned name, phone number and code. They can also start from the home page. The owner gives the employee the code directly. Stitchbook does not send an SMS.
4. For a new device or after logout, issue a new code for the same employee. Redeeming it ends their previous employee session. Removing the assignment or deleting the account revokes access. Changing the assigned app or phone number requires a fresh code. Existing work and wages remain linked to the employee.

A secure, HTTP-only cookie remembers the device for up to one year. Only hashes of active codes and session tokens are stored in the private workspace. The employee sign-in endpoint limits attempts and checks the saved name and phone. App access comes from the owner’s saved assignment. Codes cannot log the owner in. The owner can review employee submissions but cannot enter the employee app.

## Records and testing

The source of truth is Netlify Database (PostgreSQL). One versioned document in `stitchbook_workspace` contains the unit's seven related tables and team identity mappings. A private SQLite database in memory applies the existing SQL and access checks per request. A conditional SQL update commits the entire operation or returns a conflict. This is intended for a small unit. As the shop grows, review database, response size and compute usage.

Automatic checks for an unchanged revision use a short-lived Netlify Blobs cache containing only opaque tags and expiry times. New screens, edits and manual refreshes use PostgreSQL. The cache never serves an entry, contact or account.

From this folder use Node 24, `npm ci`, `npm run build`, then `npm test`. The integration tests use a temporary local PostgreSQL-compatible Netlify Database and synthetic data. The deploy applies the versioned schema in `netlify/database/migrations/`. Do not edit a migration that has been applied.

Keep backups, keys and live exports out of the web files, source history and build logs. The in-app export covers operational records. The original address redirects visitors to the corresponding workspace. The previous database is a point-in-time recovery copy and receives no new entries. The one-time transfer page has been removed.
