# Six-month donor return models

The positive class is Will_Donate_Again = 1. Inference uses one selected model at a time. No threshold, ensemble or clinical clearance is applied.

## LightGBM

Use raw numeric values in the booster and X_test.csv order.

```
Gender,Age,Blood_Group,City,State,Weight_kg,Height_cm,BMI,Hemoglobin_gdl,Systolic_BP,Diastolic_BP,Diabetes,Hypertension,Recent_Surgery,Chronic_Illness,Alcohol_Use,Smoking,Months_Since_Last_Donation,Total_Past_Donations,Months_Since_First_Donation,Total_Blood_Donated_cc,Eligible_To_Donate
```

## TabNet

Concatenate these five unscaled category IDs (cardinalities 3, 20, 15, 8, 3) with the 17 standardized columns below. Convert the resulting matrix to float32.

```
Gender,City,State,Blood_Group,Alcohol_Use
Age,BMI,Chronic_Illness,Diabetes,Diastolic_BP,Eligible_To_Donate,Height_cm,Hemoglobin_gdl,Hypertension,Months_Since_First_Donation,Months_Since_Last_Donation,Recent_Surgery,Smoking,Systolic_BP,Total_Blood_Donated_cc,Total_Past_Donations,Weight_kg
```

For each numeric column subtract its fitted mean and divide by its fitted scale. The arrays and column names in models/scaler.json matched the supplied TabNet_Preprocessing.pkl exactly. The app needs no pickle at runtime. See GUIDE.md for encodings and requirements.lock for verified runtime versions. The original scaler records scikit-learn 1.6.1. Exact original training versions of the other libraries were unavailable.

## Independent verification

The synthetic fixture prediction_rows.csv contains zero-based X_test.csv rows 0, 1, 3, 4, 5, 6, 7, 8, 10 and 11, the first ten meeting both measurement minimums. This preserves the supplied eligibility input during app screening. The tabnet_inputs.csv fixture was exported separately using the original fitted scaler.transform and category order. No fitting or training is performed.

The test reconstructs birth dates and donation histories via authenticated requests in an isolated PostgreSQL schema. It checks all 22 derived values against each row and compares API probabilities with separate direct batch predictions from both saved models. Absolute tolerance is 1e-6 with zero relative tolerance. This checks implementation agreement only.
