# Model input inventory

No source files were present at setup. Every pending value requires evidence from the original project. No versions have been selected.

| Required detail | LightGBM | TabNet | SHAP |
| --- | --- | --- | --- |
| Raw feature names, types and units | Pending | Pending | Pending |
| Ordered input names, indices, width and dtype | Pending | Pending | Pending |
| Category maps, unknown values and missing codes | Pending | Pending | Pending |
| Derived fields, imputation and scaling | Pending | Pending | Pending |
| Python and exact library versions | Pending | Pending | Pending |

## Evidence to collect

1. Trace the preprocessing code from de-identified dataset headers through the final column selection. Record each input by position with its source, transform and fitted parameters.
2. Compare LightGBM feature metadata and categorical settings with that sequence. For TabNet, check input width, categorical indices, cardinalities and embedding dimensions.
3. Identify the SHAP explainer, model, background data or baseline, feature order, class and output scale. Check whether the saved material contains only historical explanations.
4. Recover versions from the original lockfile or environment export. Check LightGBM, the TabNet implementation and tensor runtime, SHAP, array and dataframe libraries, preprocessing and serialization packages where used. Distinguish recorded training versions from tested runtime compatibility.
5. Request a de-identified example with expected transformed inputs, scores and explanation. Before integration, compare each stage against that example without fitting anything.
