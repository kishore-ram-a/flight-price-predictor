import os
import pickle
import re
from flask import Flask, jsonify, render_template, request
import pandas as pd

app = Flask(__name__)

MODEL_PATH = os.path.join(
    os.path.dirname(__file__), "models", "flight_price_pipeline.pkl"
)

with open(MODEL_PATH, "rb") as f:
    model = pickle.load(f)

_cat_transformer = model.named_steps["prep"].named_transformers_["cat"]
AIRLINES = [str(a) for a in _cat_transformer.categories_[0]]

CITIES = ["Delhi", "Mumbai", "Bangalore", "Kolkata", "Hyderabad", "Chennai"]

TIME_SLOTS = [
    ("Early_Morning", "Early Morning (5 AM – 8 AM)"),
    ("Morning", "Morning (8 AM – 12 PM)"),
    ("Afternoon", "Afternoon (12 PM – 4 PM)"),
    ("Evening", "Evening (4 PM – 8 PM)"),
    ("Night", "Night (8 PM – 12 AM)"),
    ("Late_Night", "Late Night (12 AM – 5 AM)"),
]
VALID_TIME_KEYS = {key for key, _ in TIME_SLOTS}

STOPS = [
    (0, "Non-stop"),
    (1, "1 Stop"),
    (2, "2+ Stops"),
]

CLASSES = [
    (0, "Economy"),
    (1, "Business"),
]


def format_inr(amount: int) -> str:
    """Format an integer amount with Indian comma grouping (e.g. ₹6,420 or ₹1,23,456)."""
    s = str(int(amount))
    if len(s) <= 3:
        return f"₹{s}"
    last_three = s[-3:]
    rest = s[:-3]
    grouped_rest = re.sub(r"(\d)(?=(\d{2})+$)", r"\1,", rest)
    return f"₹{grouped_rest},{last_three}"


def parse_strict_int(value, field_name: str) -> int:
    """Parse an integer while rejecting booleans, floats with decimals, and invalid strings."""
    if isinstance(value, bool):
        raise ValueError(f"'{field_name}' must be an integer.")
    if isinstance(value, int):
        return value
    if isinstance(value, float) and value.is_integer():
        return int(value)
    if isinstance(value, str) and value.strip().lstrip("-").isdigit():
        return int(value.strip())
    raise ValueError(f"'{field_name}' must be a valid integer.")


@app.route("/", methods=["GET"])
def index():
    return render_template(
        "index.html",
        airlines=AIRLINES,
        cities=CITIES,
        time_slots=TIME_SLOTS,
        stops=STOPS,
        classes=CLASSES,
    )


@app.route("/predict", methods=["POST"])
def predict():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"error": "Request body must be valid JSON."}), 400

    required_fields = [
        "airline",
        "dep_time",
        "from",
        "stop",
        "arr_time",
        "to",
        "Class",
        "days_left",
        "duration_min",
    ]
    missing = [field for field in required_fields if field not in data or data[field] is None or data[field] == ""]
    if missing:
        return (
            jsonify({"error": f"Missing required field(s): {', '.join(missing)}."}),
            400,
        )

    airline = str(data["airline"]).strip()
    if airline not in AIRLINES:
        return jsonify({"error": f"Invalid airline '{airline}'."}), 400

    dep_time = str(data["dep_time"]).strip()
    if dep_time not in VALID_TIME_KEYS:
        return jsonify({"error": f"Invalid departure time '{dep_time}'."}), 400

    arr_time = str(data["arr_time"]).strip()
    if arr_time not in VALID_TIME_KEYS:
        return jsonify({"error": f"Invalid arrival time '{arr_time}'."}), 400

    origin = str(data["from"]).strip()
    if origin not in CITIES:
        return jsonify({"error": f"Invalid origin city '{origin}'."}), 400

    destination = str(data["to"]).strip()
    if destination not in CITIES:
        return jsonify({"error": f"Invalid destination city '{destination}'."}), 400

    if origin == destination:
        return (
            jsonify({"error": "Origin ('From') and destination ('To') cities must be different."}),
            400,
        )

    try:
        stop = parse_strict_int(data["stop"], "stop")
        flight_class = parse_strict_int(data["Class"], "Class")
        days_left = parse_strict_int(data["days_left"], "days_left")
        duration_min = parse_strict_int(data["duration_min"], "duration_min")
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    if stop not in (0, 1, 2):
        return jsonify({"error": "'stop' must be 0 (Non-stop), 1 (1 Stop), or 2 (2+ Stops)."}), 400

    if flight_class not in (0, 1):
        return jsonify({"error": "'Class' must be 0 (Economy) or 1 (Business)."}), 400

    if not (1 <= days_left <= 49):
        return jsonify({"error": "'days_left' must be between 1 and 49."}), 400

    if not (30 <= duration_min <= 3055):
        return (
            jsonify({"error": "'duration_min' must be between 30 and 3055 minutes (0h 30m – 50h 55m)."}),
            400,
        )

    input_df = pd.DataFrame(
        [
            {
                "airline": airline,
                "dep_time": dep_time,
                "from": origin,
                "stop": int(stop),
                "arr_time": arr_time,
                "to": destination,
                "Class": int(flight_class),
                "days_left": int(days_left),
                "duration_min": int(duration_min),
            }
        ]
    )

    raw_pred = float(model.predict(input_df)[0])
    predicted_price = int(max(0, round(raw_pred)))
    formatted_price = format_inr(predicted_price)

    return jsonify(
        {
            "price": predicted_price,
            "formatted_price": formatted_price,
            "currency": "INR",
        }
    )


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port)
