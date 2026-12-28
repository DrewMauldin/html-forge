# Decision 002 · Portable editor with optional cloud documents

The first release kept every operation in the browser. Version 2 retains offline editing and adds a separate document service for cross-device use. This supersedes the earlier restriction on remote persistence.

The downloadable HTML contains the editor and inert copies of the API source and SQL migration. A build step produces this file for distribution. It does not need to run on the user's machine.

The API stores encrypted data behind per-document access tokens. It avoids a shared public listing or a new account requirement. The cost is that links must be protected and cannot be recovered by the service. Explicit updates use revision numbers to prevent silent overwrites. There is no background synchronisation.

Cloudflare Pages serves the static app. Supabase runs the API and database. Each can be deployed and rolled back independently while the API contract remains compatible.
