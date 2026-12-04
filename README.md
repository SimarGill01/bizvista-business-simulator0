# BizVista backend

The backend is a local Express API for the simulator. It saves the current business and its history in `backend/data/state.json`; it does not use or claim to use a database. Keep the API on a trusted local machine because it has no user accounts or authentication.

## Run locally

From the project root, install the backend dependencies once:

```powershell
npm install --prefix backend
```

In one terminal, start the API:

```powershell
npm run dev --prefix backend
```

In another terminal, start Vite:

```powershell
npm run dev
```

Vite forwards `/api` requests to `http://localhost:5000`. The API allows browser origins `http://localhost:5173` and `http://127.0.0.1:5173` by default. Set `CORS_ORIGIN` to a comma-separated list to change that allowlist. Set `PORT` to change the API port, and `BIZVISTA_STATE_FILE` to choose a different state-file path.

## API

- `GET /api/health` — API health check.
- `GET /api/config` — supported industries.
- `GET /api/state` — saved business state, or `null` before one is created.
- `POST /api/business` — create a business and its initial finance and marketing values.
- `PATCH /api/business` — update business profile fields.
- `PATCH /api/finance` — update finance inputs.
- `PATCH /api/marketing` — update channel budgets.
- `POST /api/simulation/run` — validate inputs, calculate a month, and persist the result.
- `POST /api/sample/restore` — generate and save the clearly labelled sample business.
- `DELETE /api/state` — erase the saved state.
- `POST /api/state/import` — validate and save a state migrated from this app's previous browser storage.

Successful requests return `{ "success": true, "data": ... }`; errors return a suitable HTTP status and `{ "success": false, "error": { "message": ... } }`.

Run the API tests with `npm test --prefix backend`.
