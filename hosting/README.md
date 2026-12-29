# Running Stitchbook on Netlify

The Netlify build serves the same five workspaces and the Android association file. It uses the existing app screens, access rules, validation and SQL. No live records or login credentials belong in Git.

## Build and test

From this directory with Node 24, run `npm ci`, `npm run build` and `npm test`. The root `netlify.toml` selects this folder as the build base. The build reads the shared source from the parent directory. Only `site/` is public. The API is packaged separately from `functions/` and `compiled/`. Local tests use synthetic data and the Netlify Blobs emulator.

## Hosting

- Import the private repository into the intended Netlify team, limiting access to this repository. Select the branch containing this configuration. Only deploy trusted production code. Restrict other deploy contexts from accessing production data.
- Enable Netlify Identity with email confirmation required and automatic confirmation **off**. Use the production HTTPS hostname. Check the Identity settings before importing the shop. No outside user receives work or wage records by registering an email.
- On first use, choose **Sign up** once with the email used at the previous host and confirm the email. Then use the registered name and phone number to log in to the existing Stitchbook profile. The first verified login binds that profile to a stable Netlify Identity ID.
- In **Owner → Employee details**, assign each employee's sign-in email to an app. Employees can create their own logins. They only see production records in their assigned area and their personal work submissions. Owners cannot submit personal work.
- Profile deletion removes access and the profile, retaining the sign-in identity and past work as on the original host. The owner must assign the employee's email again to let them return.

## Storage and transfer

This adapter is for one small unit. The shop is held in a site-wide, strongly consistent Netlify Blobs store, `stitchbook`, at `unit-v1`. Requests run SQL in a private in-memory SQLite database. Successful mutations use an ETag conditional write for the whole shop. A concurrent edit returns a conflict. This design reads the snapshot per request. Reassess usage and move to a transactional database if the book or team becomes large. The transfer request limit in this app is 4.5 MB.

Use a trusted administrative process for the one-time transfer. Never place exports in the publish folder, build logs, browser, commit history or public URLs. The old website is the source of truth until the final switch.

1. Generate a random 32-byte secret, encoded as 64 lowercase hexadecimal characters. Keep it in memory. Set the SHA-256 of this text as the production function environment variable `STITCHBOOK_IMPORT_SHA256` before deploying. Verify the destination website and HTTPS hostname in the intended Netlify team. Check that the API rejects anonymous book reads and unauthenticated transfers.
2. Read every page of all seven tables and reject incomplete or truncated rows. Keep record contents, original identifiers, history, account verifiers and deletion markers private. Run `node transfer.mjs` from this folder with one JSON line on standard input containing `url` (the verified HTTPS origin without a trailing slash), `secret`, `action` set to `stage`, and `rows` keyed by the seven original table names. Never pass the secret or rows as command-line arguments. This validates a round trip through SQLite and checks the entire readback. Previous login sessions are intentionally reset.
3. Confirm the counts, revision and checksum. Pause original writes briefly, then re-read the source. If anything changed, repeat staging with the previous staged checksum in `previous`. Recheck the source before activation. Do not allow two production writers.
4. Send the same verified rows with `action` set to `activate`. Only a matching staged record can be activated. The import endpoint cannot replace a live unit. Remove the environment variable and discard the secret. Preserve the original for recovery. Redirect the original workspaces and update Android only after verifying the destination and account access.
5. Check that owner login succeeds and the stock, history, wages and uploads match. Check employee visibility with a designated test account. After new writes reach Netlify, reconcile any rollback against those writes first.

A normal in-app export handles operational records. It is not a complete account migration. For disaster recovery, protect full store backups separately from the repository and public app.
