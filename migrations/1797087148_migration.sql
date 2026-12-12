CREATE TABLE IF NOT EXISTS forecasting_data (
    id INTEGER PRIMARY KEY,
    date DATE NOT NULL,
    new_users INTEGER NOT NULL DEFAULT 0,
    revenue REAL NOT NULL DEFAULT 0.0,
    churn_rate REAL NOT NULL DEFAULT 0.0,
    arpu REAL NOT NULL DEFAULT 0.0
);

CREATE TABLE IF NOT EXISTS forecast_models (
    id INTEGER PRIMARY KEY,
    model_name TEXT NOT NULL,
    description TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS forecast_predictions (
    id INTEGER PRIMARY KEY,
    model_id INTEGER NOT NULL,
    prediction_date DATE NOT NULL,
    predicted_users INTEGER NOT NULL,
    predicted_revenue REAL NOT NULL,
    FOREIGN KEY (model_id) REFERENCES forecast_models (id)
);