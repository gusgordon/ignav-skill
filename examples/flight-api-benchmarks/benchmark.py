"""Collect public flight search measurements. Each live run uses up to 100 metered calls."""

import json
import os
import sys
import time
from datetime import UTC, date, datetime, timedelta
from urllib.parse import urlsplit

import requests

API = "https://ignav.com/api"
ROUTES = """
JFK-LAX SFO-SEA ORD-MIA ATL-DEN DFW-BOS YYZ-YVR YUL-JFK SEA-HNL IAH-MEX LAX-LAS
MEX-CUN BOG-LIM GRU-GIG SCL-EZE PTY-SJO MIA-GRU
LHR-CDG MAD-BCN AMS-FCO FRA-LIS ARN-OSL DUB-EDI WAW-ATH ZRH-IST
JNB-CPT NBO-DAR CAI-DXB LOS-ACC CMN-CDG DOH-RUH DXB-BOM
DEL-BLR HND-CTS ICN-NRT SIN-BKK MNL-CEB CGK-DPS HKG-TPE KUL-SIN SGN-HAN PEK-SHA
SYD-MEL AKL-CHC BNE-PER SYD-AKL
JFK-LHR SFO-NRT LAX-SYD LHR-JNB FRA-SIN
""".split()


def timestamp():
    return datetime.now(UTC).isoformat(timespec="seconds")


def measure(client, path, payload=None):
    started = time.perf_counter()
    try:
        response = client.request(
            "GET" if payload is None else "POST",
            API + path,
            json=payload,
            timeout=45,
            allow_redirects=False,
        )
        elapsed = time.perf_counter() - started
        data = response.json()
    except requests.RequestException as exc:
        # Do not print the request headers, body or exception message.
        return {
            "error": type(exc).__name__,
            "ms": round(1000 * (time.perf_counter() - started)),
        }, {}
    return {"status": response.status_code, "ms": round(1000 * elapsed)}, data


def quote(itinerary):
    price = itinerary["price"]
    legs = [itinerary["outbound"], itinerary["inbound"]]
    if (
        price["currency"] != "USD"
        or price["status"] != "verified"
        or price["amount"] <= 0
        or not all(leg.get("duration_minutes") and leg["segments"] for leg in legs)
    ):
        return None
    departure = [
        datetime.fromisoformat(leg["segments"][0]["departure_time_local"])
        for leg in legs
    ]
    return [
        round(price["amount"] * 100),
        *(leg["duration_minutes"] for leg in legs),
        *(d.hour * 60 + d.minute for d in departure),
        *(len(leg["segments"]) - 1 for leg in legs),
    ]


def rank(row):
    return row[0], row[1] + row[2]


def checkout(groups):
    # At least one usable URL per purchase, and both directions covered.
    legs = []
    exact = True
    for group in groups:
        links = [
            link
            for link in group["links"]
            if urlsplit(link["url"]).scheme in ("http", "https")
            and urlsplit(link["url"]).hostname
        ]
        if not links:
            return "incomplete"
        exact &= any(link.get("specificity") == "exact_flight" for link in links)
        legs.extend(group["legs"])
    if sorted(legs) != ["inbound", "outbound"]:
        return "incomplete"
    return "exact" if exact else "other"


def trial(client, route, day, prefix):
    origin, destination = route.split("-")
    payload = {
        "origin": origin,
        "destination": destination,
        "departure_date": str(day),
        "return_date": str(day + timedelta(days=7)),
        "market": "US",
        "adults": 1,
        "cabin_class": "economy",
        "allow_third_party": False,
    }
    row = {"route": route, "started_at": timestamp()}
    health, body = measure(client, "/health")
    row["health"] = {
        **health,
        "ok": health.get("status") == 200 and body.get("ok") is True,
    }
    search, body = measure(client, prefix + "/fares/round-trip", payload)
    trips = body.get("itineraries", []) if search.get("status") == 200 else []
    priced = [(q, trip) for trip in trips if (q := quote(trip)) is not None]
    row["search"] = {
        **search,
        "returned": len(trips),
        "observed_at": body.get("observed_at"),
    }
    row["quotes"] = [q for q, trip in priced]
    if priced:
        _, selected = min(priced, key=lambda pair: rank(pair[0]))
        lookup, body = measure(
            client, prefix + "/fares/booking-links", {"ignav_id": selected["ignav_id"]}
        )
        groups = body.get("booking_options", []) if lookup.get("status") == 200 else []
        row["lookup"] = {
            **lookup,
            "purchases": len(groups),
            "coverage": checkout(groups),
        }
    return row


def run(client, day, prefix=""):
    report = {
        "maintainer": "Ignav",
        "source": API + prefix,
        "started_at": timestamp(),
        "departure_date": str(day),
        "return_date": str(day + timedelta(days=7)),
        "columns": [
            "usd_cents",
            "out_min",
            "back_min",
            "out_local_min",
            "back_local_min",
            "out_stops",
            "back_stops",
        ],
        "trials": [],
    }
    for number, route in enumerate(ROUTES, 1):
        if number > 1:
            time.sleep(10)
        result = trial(client, route, day, prefix)
        report["trials"].append(result)
        print(
            number,
            route,
            result["search"]["ms"],
            "ms,",
            len(result["quotes"]),
            "eligible,",
            result.get("lookup", {}).get("coverage", "skipped"),
            file=sys.stderr,
            flush=True,
        )
        if any(
            result.get(stage, {}).get("status") in {401, 403, 429}
            for stage in ("search", "lookup")
        ):
            raise SystemExit("Stopped on authorization or quota response")
    report["finished_at"] = timestamp()
    json.dump(report, sys.stdout, separators=(",", ":"))
    print()


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("Usage: python benchmark.py YYYY-MM-DD > run.json")
    with requests.Session() as session:
        session.headers["X-Api-Key"] = os.environ["IGNAV_API_KEY"]
        run(session, date.fromisoformat(sys.argv[1]))
