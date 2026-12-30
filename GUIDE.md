# Blood Donor Prediction System · Project guide

The registration and approval app runs locally. Prediction and donor search remain future work.

## Tool choices

| Tool | Why it fits |
| --- | --- |
| FastAPI | Python lets the API validate incoming donor fields and call the existing prediction code within the same service. |
| React | Reusable components can keep filters, donor results and the selected explanation in sync. |
| Tailwind CSS | Shared spacing, typography and responsive utilities can keep dense tables and detail views readable across screen sizes. |
| PostgreSQL | Relational constraints can link donors to donation histories. Indexed queries can support staff searches. The refresh mechanism and latency target remain open. |
| JWT | A signed token can identify authenticated staff across API requests. The server should check contact access separately and keep donor details out of tokens. |
| LightGBM | Reusing the project's trained tree model preserves its learned decision rules. |
| TabNet | Reusing the trained tabular neural network preserves its learned weights. Its input representation must be checked independently. |
| SHAP | The existing explanation setup can show how individual features move a model output from its baseline. Confirm the model, class and units before displaying contributions. |

## Folder map

- `backend/app/` separates API routes, authentication, database access, inference and application services. Future backend checks belong in `backend/tests/`.
- `frontend/src/` separates pages, shared components and API calls. UI checks belong in `frontend/tests/`.
- `database/migrations/` holds future schema changes.
- `docs/` holds the flowchart and [model inventory](docs/MODEL_INPUTS.md).
- `artifacts/` reserves separate local directories for LightGBM, TabNet, SHAP and preprocessing files. Keep the original filenames.
- `data/` is for local de-identified data. Git ignores both data and artifacts.

## Run locally on this Mac

From the outputs folder run `bash local.sh`. The environment and frontend build are already installed here. The first launch prompts for an administrator email and a password of 12–128 characters. Use a valid email and a unique password. Password entry is hidden. Open http://127.0.0.1:8000 after startup. Stop with Ctrl+C before running tests or restarting.

For a fresh checkout on Apple Silicon use Python 3.14 and Node 26. Run these commands from outputs.

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.lock
npm --prefix frontend ci
npm --prefix frontend run build
bash local.sh
```

Vite builds the React files for FastAPI to serve. Rebuild after UI changes. The launcher uses the packaged PostgreSQL binaries on a private Unix socket with TCP disabled. It keeps the database and generated JWT secret in .local. Keep this directory private and out of version control. The database is for local development only.

## Verify access

1. Register a Hospital and a Blood Bank with separate emails. Both should show Pending. Correct credentials show the status without granting access.
2. Log in as the administrator. Approve one application and reject the other. Decisions are final in this version. Refresh applications to see new submissions.
3. Sign out. The approved organization sees its account details. The other sees Rejected. An incorrect password should reveal neither status.
4. Stop the app and run `bash local.sh test`. The automated API test uses a temporary PostgreSQL schema and removes it afterward.

Argon2id hashes passwords. PyJWT signs 30-minute tokens held in browser memory. Reloading or signing out clears the browser session. A copied token remains valid until expiry unless account access changes. Before deployment add HTTPS, login throttling, secure production database configuration, and operational controls for account recovery and session revocation. Use fictional organization data for testing.

For a forgotten local admin password, open a Terminal in outputs. Run `.venv/bin/python reset_admin.py`. Enter a new password twice. If Pulse was stopped, the command starts it automatically after reset. Existing JWTs remain valid until expiry.
