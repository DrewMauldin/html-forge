# HTML Forge security model

## Local documents

Opening a file does not send it to Supabase. The editor uses a same-origin iframe without script permission. Its additional content policy blocks remote images, fonts, styles and media by default. The Page inspector can opt in to HTTPS assets. The document can include URLs, active scripts and private notes. Editing a document does not sanitise it.

**Run HTML** is a separate user action. That iframe gets script permission without same-origin access, popups, top navigation or form submission permission. It can still make requests and run expensive code. Only run trusted documents. Downloaded HTML runs under the security rules of whichever browser or host opens it.

The editor uses session storage for recovery and IndexedDB for user-requested snapshots. Neither store is application-encrypted. Anyone with access to the same browser profile may be able to read local copies. Use an appropriate device and account. Keep an independent export before clearing browser storage.

## Cloud documents

The API accepts encrypted documents. The browser generates a UUID, separate 32-byte random read and edit tokens, and an independent 32-byte AES key. It authenticates the document ID as additional data with AES-GCM and generates a fresh 12-byte IV for each write. Access links are bearer capabilities. The key lives in the URL fragment and is not a field in the API request. The host serving the editor must be trusted, as it supplies the JavaScript that handles the key.

The Edge Function hashes tokens, validates request sizes and passes a limited action to the database. It authenticates document access inside the application. A view link can read ciphertext. Replacing or deleting a record also requires the edit token and the current revision. Anyone may create a new bounded document. The private schema uses row-level security, with access to the database procedure reserved for the server role. Keep that role secret. CORS is an additional browser restriction and is not authentication.

The API enforces a 4,200,000-character Base64 payload limit, a 100,000,000-byte aggregate payload budget, up to 1,000 active documents, and hourly request caps per hashed network identifier. Network identifiers can be shared or change. Monitor abuse and capacity. The limits are not a service guarantee. Expired records are excluded from reads and cleaned on later writes. Provider backups and logs can have their own retention schedules.

## Reporting

Use GitHub private vulnerability reporting if it is enabled, or contact the maintainer privately. Send the affected release, browser, reproducible steps and a minimal synthetic file. Never include personal documents, live share links, tokens or credentials in a public issue.
