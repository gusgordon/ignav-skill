"""Write a single-route snapshot for the static widget. One API request per run."""

import argparse
import json
import os
from datetime import UTC, datetime, timedelta
from pathlib import Path

import requests

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("origin", type=str.upper)
parser.add_argument("destination", type=str.upper)
args = parser.parse_args()
first = datetime.now(UTC).date() + timedelta(days=21)
response = requests.post(
    "https://ignav.com/api/fares/cheapest-dates",
    headers={"X-Api-Key": os.environ["IGNAV_API_KEY"]},
    json={
        "origin": args.origin,
        "destination": args.destination,
        "departure_date_range": {
            "start": str(first),
            "end": str(first + timedelta(days=30)),
        },
        "stay_days": 7,
        "market": "US",
        "adults": 1,
        "cabin_class": "economy",
    },
    timeout=60,
    allow_redirects=False,
)
if response.status_code != 200:
    raise SystemExit(f"Calendar request failed (HTTP {response.status_code}).")

result = response.json()
fares = []
for day in result["dates"]:
    if day["status"] == "no_price":
        continue
    price = day["price"]
    if price["currency"] != "USD" or not result["observed_at"]:
        raise SystemExit("Only dated USD estimates can be displayed.")
    fares.append(
        {
            "from": result["origin"],
            "to": result["destination"],
            "departure": day["departure_date"],
            "return": day["return_date"],
            "cents": round(price["amount"] * 100),
            "observed": result["observed_at"][:10],
        }
    )

output = Path("fares.json.tmp")
output.write_text(json.dumps(fares) + "\n")
output.replace("fares.json")
