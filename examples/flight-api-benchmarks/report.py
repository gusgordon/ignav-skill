"""Reproduce the numbers for latency, cost and travel time offline from a benchmark JSON file."""

import json
import math
import sys
from collections import Counter
from pathlib import Path


def percentiles(ms):
    ordered = sorted(ms)
    if not ordered:
        return {"n": 0}
    return {
        "n": len(ms),
        **{f"p{p}": ordered[math.ceil(p * len(ms) / 100) - 1] for p in (50, 95)},
    }


def duration(quote):
    return quote[1] + quote[2]


def fastest(quotes, extra_usd, *, window=False):
    """Use the fastest minimum-price itinerary as the reference for both windows."""
    base = min(quotes, key=lambda q: (q[0], duration(q)))
    options = [q for q in quotes if q[0] <= base[0] + extra_usd * 100]
    if window:
        options = [q for q in options if all(abs(q[i] - base[i]) <= 90 for i in (3, 4))]
    return min(options, key=lambda q: (duration(q), q[0]))


def study(quotes):
    free = fastest(quotes, 0)
    ties = [q for q in quotes if q[0] == free[0]]
    same_price = max(map(duration, ties)) - duration(free)
    better = fastest(quotes, 25)
    return {
        "base_cents": free[0],
        "base_min": duration(free),
        "price_ties": len(ties),
        "tie_spread": same_price,
        "extra_cents": better[0] - free[0],
        "saved_min": duration(free) - duration(better),
        "nearby_min": duration(free) - duration(fastest(quotes, 25, window=True)),
    }


def report(run):
    trials = run["trials"]
    priced = [t for t in trials if t["quotes"]]
    lookups = [t for t in trials if "lookup" in t]
    linked = [t for t in lookups if t["lookup"]["coverage"] in {"exact", "other"}]
    stages = {
        stage: percentiles([t[stage]["ms"] for t in trials if stage in t])
        for stage in ("health", "search", "lookup")
    }
    stages["complete"] = percentiles(
        [t["search"]["ms"] + t["lookup"]["ms"] for t in linked]
    )
    studies = {t["route"]: study(t["quotes"]) for t in priced}
    rows = studies.values()
    budgets = {}
    for dollars in (0, 10, 25, 50, 100):
        budgets[dollars] = [
            sum(
                studies[t["route"]]["base_min"]
                - duration(fastest(t["quotes"], dollars, window=window))
                >= 60
                for t in priced
            )
            for window in (False, True)
        ]
    ok = sum(t["search"].get("status") == 200 for t in trials)
    # Model the first paid tier. Free requests and higher volume discounts are excluded.
    billable = ok + sum(
        t["lookup"].get("status") == 200 and t["lookup"]["purchases"] > 0
        for t in lookups
    )
    return {
        "trials": len(trials),
        "uptime_samples_ok": sum(t["health"]["ok"] for t in trials),
        "latency_ms": stages,
        "search_ok": ok,
        "priced_routes": len(priced),
        "itineraries": sum(t["search"]["returned"] for t in trials),
        "eligible": sum(len(t["quotes"]) for t in trials),
        "lookup_coverage": Counter(t["lookup"]["coverage"] for t in lookups),
        "routes_with_links": len(linked),
        "split": sum(t["lookup"]["purchases"] > 1 for t in linked),
        "modeled_calls": billable,
        "usd_per_1000_attempts": round(2 * billable / len(trials), 2),
        "usd_per_1000_complete": round(2 * billable / len(linked), 2)
        if linked
        else None,
        "multiple_cheapest": sum(r["price_ties"] > 1 for r in rows),
        "hour_between_ties": sum(r["tie_spread"] >= 60 for r in rows),
        "any_improvement_25": sum(r["saved_min"] > 0 for r in rows),
        "hour_saved_anytime_and_nearby": budgets,
        "routes": studies,
    }


if __name__ == "__main__":
    print(json.dumps(report(json.loads(Path(sys.argv[1]).read_text())), indent=2))
