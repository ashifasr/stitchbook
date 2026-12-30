# Private Stitchbook on Netlify

This is the production build for [Stitchbook](https://stitchbook-unit.netlify.app). The repository's `netlify` branch publishes the five workspaces. The root `netlify.toml` runs from the repository root to include the production schema, then builds `hosting/`. Only the built `hosting/site/` directory contains website assets. The API runs as a separate Netlify Function.

Keep the Netlify base directory at the repository root and leave the package directory blank. An old package override pointing at `hosting/` can prevent the deploy from collecting migrations. The production branch is `netlify`. A new deployment keeps the saved shop in place.

## Sign-in

Keep production and every preview restricted to the Netlify team. The server checks the team member supplied by Netlify and rejects requests without that verified identity. A Netlify Identity signup, a request header, a department URL or a pinned shortcut grants no access. The owner account is linked to the existing shop. Use the same name and phone to log in to the Stitchbook profile after signing in to the Netlify team. Signing out of Stitchbook closes that profile on all devices. It leaves the browser’s Netlify team session alone.

Staff must be able to enter this private Netlify project first. In **Owner → Employee details**, assign their team email to an app. Each team member finishes registration using their own sign-in, name and phone. Employees can see their own daily uploads. The owner can review them and calculate wages. The owner cannot post employee work.

## Records and testing

The source of truth is Netlify Database (PostgreSQL). One versioned document in `stitchbook_workspace` contains the unit's seven related tables and team identity mappings. A private SQLite database in memory applies the existing SQL and access checks per request. A conditional SQL update commits the entire operation or returns a conflict. This is intended for a small unit. As the shop grows, review database, response size and compute usage.

Automatic checks for an unchanged revision use a short-lived Netlify Blobs cache containing only opaque tags and expiry times. New screens, edits and manual refreshes use PostgreSQL. The cache never serves an entry, contact or account.

From this folder use Node 24, `npm ci`, `npm run build`, then `npm test`. The integration tests use a temporary local PostgreSQL-compatible Netlify Database and synthetic data. The deploy applies the versioned schema in `netlify/database/migrations/`. Do not edit a migration that has been applied.

Keep backups, keys and live exports out of the web files, source history and build logs. The in-app export covers operational records. The original address redirects visitors to the corresponding workspace. The previous database is a point-in-time recovery copy and receives no new entries. The one-time transfer page has been removed.
