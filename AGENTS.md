# Blood Donor Prediction System

Build a web application for hospital and blood bank staff. The research aims are to

1. Predict whether a donor will donate again.
2. Explain individual predictions with SHAP.
3. Provide a real-time dashboard for finding eligible donors and their contact details.

Use FastAPI, React with Tailwind CSS, PostgreSQL and JWT authentication. See [GUIDE.md](GUIDE.md) for the rationale and layout.

## Current scope

Maintain registration, authentication and organization-scoped donor management and donation history. Derive ownership from the verified account on every operation. Treat the existing LightGBM, TabNet, SHAP and fitted preprocessing artifacts as read-only. Do not retrain, refit or regenerate them.

## Before implementation

- Review the flowchart, model files, preprocessing code, saved transforms, dataset schema and original environment records. These were absent at setup. Ask for missing evidence.
- Complete [the model inventory](docs/MODEL_INPUTS.md) with source filenames and evidence for each entry. Verify each model separately. Never assume dataset column order equals inference order.
- Confirm the prediction horizon, model selection or combination rule, decision threshold and which output SHAP explains.
- Keep donation likelihood separate from eligibility. Confirm the institution's eligibility rules, contact permissions and required data freshness with the project owner.
- Keep donor records and contact details out of source control, logs and examples. Use de-identified fixtures.
