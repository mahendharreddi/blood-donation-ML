# Blood Donor Prediction System · Project guide

The registration and approval app runs locally. Donor management uses organization-specific records. The AI Predictions page estimates six-month returns.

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

From the repository root run `bash local.sh`. The environment and frontend build are already installed here. The first launch prompts for an administrator email and a password of 12–128 characters. Use a valid email and a unique password. Password entry is hidden. Open http://127.0.0.1:8000 after startup. Stop with Ctrl+C before running tests or restarting.

For a fresh checkout on Apple Silicon use Python 3.12, Homebrew libomp and Node 26. Run these commands from the repository root.

```sh
python3.12 -m venv .venv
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

For a forgotten local admin password, open a Terminal in the repository root. Run `.venv/bin/python reset_admin.py`. Enter a new password twice. If Pulse was stopped, the command starts it automatically after reset. Existing JWTs remain valid until expiry.

## Step 3 · Donors and history

From the shared checkout, build with `npm --prefix frontend run build` and run `bash local.sh`. Restart an older server first. Startup applies both SQL migrations without deleting existing records. Sign in as an approved organization. Admin accounts only review applications.

Choose **Load demo donors** to add eight fictional donors with reserved example phone numbers and example.org addresses. Repeating the action skips previously seeded profiles. Search by name, ID, phone or email. Group and city filters combine with search. Dashboard counts cover the entire organization. History records one donation per donor per date. Volume in mL equals volume in cc.

The API stores validated profile fields in PostgreSQL JSONB. The organization comes from the authenticated account. A composite foreign key prevents cross-organization history links. Search uses POST to keep contact strings out of URL logs. Run `bash local.sh test` with the server stopped to test isolation in temporary schemas.

### Model fields

The profile supplies Gender (0 female, 1 male, 2 other), Blood_Group (A+, A-, B+, B-, AB+, AB-, O+, O- indexed from 0), City (anonymous 0–19), Weight_kg, Height_cm, Hemoglobin_gdl, Systolic_BP, Diastolic_BP, Diabetes, Hypertension, Recent_Surgery, Chronic_Illness, Alcohol_Use (0 none, 1 occasional, 2 frequent), Smoking and Eligible_To_Donate. Binary flags use 1 for yes. Staff record simulated eligibility independently of predicted return.

The API derives State as City modulo 15 per the supplied generator, Age in completed years, BMI rounded to one decimal, Total_Past_Donations, Total_Blood_Donated_cc, Months_Since_First_Donation and Months_Since_Last_Donation. Intervals use completed calendar months and remain null before the first donation. Do not score donors with missing history. The synthetic data has no city-name mapping. Return probabilities do not determine medical eligibility.

The city selector uses 20 illustrative Indian city names for anonymous dataset IDs. These display aliases do not establish actual geographic provenance. The first four demo codes appear as Hyderabad, Bengaluru, Chennai and Vijayawada. Keep the array order in frontend/src/Donors.jsx stable.

### Preliminary screening
For the 350 mL whole-blood demo, a staff Yes cannot override weight below 45 kg or hemoglobin below 12.5 g/dL. Existing records are checked on read. Neither a preliminary pass nor a return prediction establishes medical eligibility. See [NBTC donor selection guidelines, 2025, items 3 and 9](https://eraktkosh.mohfw.gov.in/BLDAHIMS/bloodbank/about.cnt?hmode=DOWNLOADDOCUMENTNHRM&type=20#page=7).

## Step 4 · AI Predictions

Restart with `bash local.sh` after stopping the old server. Log in as an approved organization. Use Load demo donors for synthetic profiles with history. Open AI Predictions, select a donor and click Check donor. The app sends an empty JSON object. A deferred record shows measurement reasons, and missing staff clearance prompts review. Preliminary passes without donation history show no estimate. For other passes the app uses LightGBM because its TreeSHAP contributions explain the displayed score directly. Below 50%, the three largest negative contributions, when available, are listed in descending impact. This display threshold is unrelated to clinical eligibility.

For separate model parity testing, send an authenticated POST to `/api/donors/{uid}/prediction` with JSON `{"model":"TabNet"}` or `{"model":"LightGBM"}`. The API derives all 22 fields from the organization’s saved record. It returns donor_id, model, horizon_months (6), and return_probability (0 to 1). A foreign or unknown ID gives 404. Missing history and unsupported models give 422.

Both CPU models load once per FastAPI worker. The launcher limits OpenMP to one thread to avoid a macOS runtime hang. Run `bash local.sh test` with the app stopped to reproduce the API checks. See [model inputs](docs/MODEL_INPUTS.md) for the independent test design. These synthetic estimates have no established accuracy for real donors.
