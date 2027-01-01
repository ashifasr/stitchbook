# Stitchbook

Stitchbook helps one garment unit track orders from cutting to delivery. Staff can enter work on a phone. The owner can review submissions, set piece rates in rupees and check wages, production and stock from a computer or phone.

This branch contains the five web workspaces and the Android app. The shop database, employee accounts and Android signing key are kept outside Git. A fresh checkout uses its own local database.

## Netlify

[Open Stitchbook](https://stitchbook-unit.netlify.app/) or go directly to the [owner dashboard](https://stitchbook-unit.netlify.app/owner/). The owner signs in through Netlify. Employees tap a private link to open **Daily work**. Create one in **Owner → Employee details → Assign app → Save & get link** or use **New private link** for an existing employee. Send it privately to that employee. The first browser to open the link within 24 hours gets access. The [deployment guide](hosting/README.md) covers the build, team access and PostgreSQL storage. The previous address forwards visitors here.

## Android

The [Android project](android/) includes a native home screen, pinned shortcuts for the five workspaces and offline fabric and wage estimates. The live sections use the same accounts and records as the website.

## Five workspaces

| Route | Who uses it | Main tasks |
| --- | --- | --- |
| `/orders` | Orders and fabric team | Enter orders, choose model details, track due dates and calculate fabric with wastage. |
| `/stitching` | Stitching and finishing team | Read model details and update the production stage. |
| `/packing` | Packing and delivery team | Check packing instructions and mark deliveries. |
| `/employees` | Linked employees | Submit pieces by date and task, then edit or delete personal entries. |
| `/owner` | Unit owner | Monitor production, manage stock and team access, review work and calculate wages. |

The owner can monitor employee submissions from **Employee work**. Only employees can enter the personal work app. The active dashboard checks for changes every 10 seconds when no form is open.

## Run locally

Use Node.js 24 and npm. Run these commands from the directory containing `package.json`.

```sh
npm ci
npm run setup
npm run dev
```

Open [the local app](http://localhost:5173/). Use the **Owner** role with a fictional name and a test phone number for the first local login. The development server uses a local test identity. Choose the **Employee** role when testing with a separate employee identity. Avoid entering real staff data in development.

`npm run setup` builds the Worker and applies the four included migrations to a local Cloudflare D1 database. Repeating setup skips migrations that have already run. The local state is kept under `.wrangler/` and is ignored by Git.

## Record a wage

1. An employee saves daily work with a date, task and piece count. The app uses the name assigned to their profile.
2. In **Owner → Employee work**, select the date and choose **Set wage** next to the submission.
3. Enter the rate per piece and check the total. For example, 17 pieces at ₹12.50 come to ₹212.50.
4. Choose **Save wage**. Find the entry in **Wages** and use daily, weekly or monthly totals to review pay.

A submission can have one linked wage. If the employee changes that work, **Review wage** lets the owner update the original entry. Deleting a Stitchbook account removes its access and profile while retaining historical work and wages.

## Development

| Command | Purpose |
| --- | --- |
| `npm test` | Run 26 automated checks for access, account management, production, wages, inventory and backups. |
| `npm run typecheck` | Check TypeScript without emitting files. |
| `npm run build` | Build the client and server into `dist/`. |
| `npm run db:local` | Apply pending SQL migrations to the local database after a build. |
| `npm run db:generate` | Generate a migration after changing the schema. |

The app uses React, TypeScript, Vinext, Cloudflare Workers, D1, Drizzle and Zod. The `app/` folder contains the screens and API routes. Shared calculations live in `app/model.ts`. The `db/` folder holds the schema, account rules, role checks and revision-checked writes. Migration files are in `drizzle/` and tests are in `tests/`.

## Hosting and data

This is a server-backed application. GitHub stores the source. GitHub Pages alone cannot run its database and API routes.

The production site runs on Netlify. Netlify automatically deploys pushes to the `netlify` branch. The development commands above use the original local Worker and D1 adapter. To test the production adapter, run the commands in the [deployment guide](hosting/README.md). Both builds share the app screens and permissions.

Shop changes are written to Netlify Database. Use the owner app to export operational records separately and keep backups outside Git. Never commit a database, a private key or real staff details.
