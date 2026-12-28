# Flight API benchmark

Ignav maintains this example and measures its own service. It tests one workflow on 50 airport pairs across six continents. The routes are fixed in [benchmark.py](benchmark.py). They mix short, long, domestic and international trips. They are a convenience sample. One run says little about any particular airline, departure date, network or season.

## December 28, 2026

[Download the raw measurements and quote projections](2026-12-28.json). On Jan 27–Feb 3, 2027 trips, all 50 searches returned fares. The fastest lowest-price options had links covering both legs on 47 routes. Eight offered a link labeled for the exact flights in every purchase group.

| Stage | Attempts | p50 | p95 |
| --- | ---: | ---: | ---: |
| Search | 50 | 6,991 ms | 9,806 ms |
| Booking lookup | 50 | 1,330 ms | 11,738 ms |
| Search plus lookup with complete links | 47 | 8,762 ms | 12,696 ms |

The 50 health samples all passed between 14:23 and 14:40 UTC. Two booking lookups returned HTTP 424 and one returned 404. At the first paid tier, 97 successful calls scale to $3.88 per 1,000 attempts and $4.13 per 1,000 complete handoffs, including the cost of searches without links.

Across 5,417 quotes, $25 extra saved at least one hour on 10 routes. Limiting both departures to within 90 minutes of the starting itinerary cut that count to five.

## Reproduce the results offline

Use Python 3.11 or later. The report needs only the standard library. No API key or HTTP calls are involved.

```sh
python report.py 2026-12-28.json
```

## Measure another week

Choose a future departure date. Each route uses one round-trip search and, if eligible, one booking lookup. Running all routes uses **up to 100 successful requests** from your account. See [pricing](https://ignav.com/pricing) first. Keep `IGNAV_API_KEY` in your local environment.

```sh
uv run --with requests benchmark.py YYYY-MM-DD > run.json
uv run --no-project report.py run.json
```

The published run used the [public Playground](https://ignav.com/playground) with a short-lived session. The script uses the published REST API with an API key. Both use the same search and booking logic. Authentication, network conditions and results can differ. Do not compare these client-side timings as if the two clients were identical.

## What gets measured

- One adult, economy, US market, seven nights, airline fares, all returned itineraries. Each route starts with the [public health check](https://ignav.com/docs/health). Searches and lookups run in sequence on one HTTP session with no retries. There is a ten-second pause between routes.
- Reported milliseconds include the response download. Percentiles use nearest rank across all attempts at that stage, including failures. A completed workflow adds search and lookup times, excluding the health check, local selection and any time the traveler might take. Uptime counts successful health samples during the run only.
- Select the cheapest verified positive USD quote with both durations and departures. Break price ties by shortest total travel time, then API order. Request booking links once for that choice. Every required purchase must have an HTTP(S) URL and the groups must cover both directions. `exact` requires at least one link labeled `exact_flight` per purchase. `other` includes results pages and unspecified selection. The benchmark never opens the links or attempts payment.
- Cost estimates use the first paid tier of $2 per 1,000 successful requests. The first 1,000 free requests per account and volume discounts are excluded. Reported figures model the observed mix of calls per 1,000 routes attempted and per 1,000 complete handoffs. The Playground run itself was unbilled.

## Read the JSON

Each trial records route, UTC start, health, search, and any booking lookup. `observed_at` comes from the search response. `returned` counts all itineraries. The `quotes` arrays are a projection of eligible results in API order. The header's `columns` describe total USD cents, leg durations in minutes, local departure minutes after midnight on each travel date and stops per leg. Distinct flights may have equal values after removing flight details. Account credentials, itinerary handles and seller URLs are excluded.

The [report script](report.py) also ranks each route under five budgets. It compares the fastest minimum-price round trip with the fastest one within the extra budget, adding the two journey times including connections. The second pass requires **both** departures to stay within 90 minutes of their respective starting times, on the same dates. A saving of exactly 60 minutes counts. Equal-price time differences are reported separately. These are observed search quotes. They do not guarantee availability or the final price at checkout.
