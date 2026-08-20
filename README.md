# COD Dropshipping Store V2

## Why V2?
V1 used `better-sqlite3`, a native module that can require compilation on some Node.js versions.
V2 removes it completely. The store now uses a local JSON database (`data/store.json`), so there is no Python, node-gyp, or Visual Studio Build Tools requirement.

## Run

1. Open Command Prompt inside this folder.
2. Run:

```bash
npm install
```

3. Copy `.env.example` to `.env`.
4. Set your admin key.
5. Start:

```bash
npm start
```

Open:
- Store: http://localhost:3000
- Admin: http://localhost:3000/admin

## Email
For Gmail, use a Google App Password in `.env` rather than your normal Gmail password.

If SMTP is not configured, orders still save in `data/store.json` and appear in the admin panel.

## Important
This V2 is suitable for local testing and an early prototype. Before public launch, add HTTPS, proper authentication/session handling, rate limiting/CAPTCHA, privacy/terms/return policies, production database/storage, shipping integration and order verification.
