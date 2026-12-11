# Flight Price Predictor

An end-to-end Machine Learning web application that predicts domestic Indian flight fares across airlines, routes, cabin classes, stops, and booking windows.

**Live Demo:** [flight-price-predictor-tbc4.onrender.com](https://flight-price-predictor-tbc4.onrender.com/)  
*(Hosted on Render's free tier — first load may take ~30–50 seconds to wake up.)*

## Overview
Built from the raw **EaseMyTrip Flight Price Prediction** dataset on [Kaggle](https://www.kaggle.com/datasets/shubhambathwal/flight-price-prediction) (`economy.csv` + `business.csv`, ~300,259 flights after deduplication). Instead of using the pre-cleaned CSV, all raw data merging, parsing, and feature engineering were built from scratch.

### Key Data Cleaning & Feature Engineering
- Merged raw `economy.csv` (206,774 rows) and `business.csv` (93,487 rows) with explicit `Class` encoding (`0` = Economy, `1` = Business) and removed duplicates.
- Converted raw `DD-MM-YYYY` departure dates into **`days_left`** (1–49 days before departure) so the model generalizes to any date instead of memorizing 2022 calendar months.
- Parsed inconsistent duration strings (including decimal edge cases like `1.03h m`) into numeric **`duration_min`** using regex.
- Standardized messy `stop` strings (`non-stop`, `1-stop Via ...`, `2+-stop`) into integers (`0`, `1`, `2`) and bucketed 24-hour `dep_time` / `arr_time` into 6 time-of-day windows.
- Dropped redundant/non-generalizable identifiers (`ch_code` 1-to-1 with `airline`, `num_code` flight numbers).

## Model Comparison

All models were trained using a leak-free `scikit-learn` `ColumnTransformer` (`StandardScaler` for numeric features + `OneHotEncoder(drop="first")` for categoricals) inside a `Pipeline` on a 70/30 train-test split.

| Model | MAE (₹) | RMSE (₹) | Test $R^2$ |
| :--- | :---: | :---: | :---: |
| ElasticNet (default `alpha=1.0`) | ₹7,432 | ₹9,848 | 0.8118 |
| Lasso | ₹4,476 | ₹6,818 | 0.9098 |
| Linear Regression | ₹4,516 | ₹6,809 | 0.9100 |
| Ridge | ₹4,516 | ₹6,809 | 0.9100 |
| **Polynomial (Degree 2) + RidgeCV** | **₹3,264** | **₹5,078** | **0.9500** |

**Why Polynomial (Degree 2) + RidgeCV won:** Plain linear models plateaued at $R^2 = 0.910$ because flight fares are non-linear in `days_left` (sharp last-minute spikes) and depend heavily on feature interactions (`Class × airline`, `from × to`, `Class × days_left`). Adding Degree-2 polynomial interactions with L2 regularization (`RidgeCV`) jumped Test $R^2$ to **0.9500** and reduced MAE by **28%**.

## Tech Stack
- **ML & Data:** Python, Pandas, NumPy, Scikit-Learn, Matplotlib, Seaborn
- **Backend & Serving:** Flask, Gunicorn, Pickle (`ColumnTransformer` + `Pipeline`)
- **Deployment:** Render

## Run Locally
```bash
git clone [https://github.com/kishore-ram-a/flight-price-predictor.git](https://github.com/kishore-ram-a/flight-price-predictor.git)
cd flight-price-predictor
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python app.py
