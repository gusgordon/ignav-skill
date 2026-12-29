# Flight API benchmark

How long does it take to find the cheapest round trip on Ignav and get the booking links? Here’s how the API did on [50 routes](benchmark.py).

## December 28, 2026

The search dates were January 27 to February 3, 2027. All 50 routes had fares. On 47 routes the cheapest itinerary had booking links for both directions. On eight routes, each purchase had a link marked `exact_flight`. [Download the results](2026-12-28.json).

| Stage | Attempts | p50 | p95 |
| --- | ---: | ---: | ---: |
| Search | 50 | 6,991 ms | 9,806 ms |
| Booking lookup | 50 | 1,330 ms | 11,738 ms |
| Search plus lookup with complete links | 47 | 8,762 ms | 12,696 ms |

The 50 health samples all passed between 14:23 and 14:40 UTC. Two booking lookups returned HTTP 424 and one returned 404. At the first paid tier, 97 successful calls scale to $3.88 per 1,000 attempts and $4.13 per 1,000 complete handoffs, including the cost of searches without links.

Across 5,417 quotes, $25 extra saved at least one hour on 10 routes. Limiting both departures to within 90 minutes of the starting itinerary cut that count to five.

## Reproduce the results offline

Run the report with Python 3.11 or later. It reads the saved results and uses the standard library.

```sh
python report.py 2026-12-28.json
```

## Measure another week

Choose a future departure date. Each route uses one round-trip search and, if eligible, one booking lookup. Running all routes uses **up to 100 successful requests** from your account. See [pricing](https://ignav.com/pricing) first. Keep `IGNAV_API_KEY` in your local environment.

```sh
uv run --with requests benchmark.py YYYY-MM-DD > run.json
uv run --no-project report.py run.json
```

The original test ran in the [Playground](https://ignav.com/playground). The script calls the same search and booking logic with your API key. Timings include the round trip over your network.

## What gets measured

- One adult, economy, US market, seven nights, airline fares, all returned itineraries. Each route starts with the [public health check](https://ignav.com/docs/health). Searches and lookups run in sequence on one HTTP session with no retries. There is a ten-second pause between routes.
- Reported milliseconds include the response download. Percentiles use nearest rank across all attempts at that stage, including failures. A completed workflow adds search and lookup times, excluding the health check, local selection and any time the traveler might take. Uptime counts successful health samples during the run only.
- Select the cheapest verified positive USD quote with both durations and departures. Break price ties by shortest total travel time, then API order. Request booking links once for that choice. Every required purchase must have an HTTP(S) URL and the groups must cover both directions. `exact` requires at least one link labeled `exact_flight` per purchase. `other` includes results pages and unspecified selection. The benchmark never opens the links or attempts payment.
- Cost estimates use the first paid tier of $2 per 1,000 successful requests. The first 1,000 free requests per account and volume discounts are excluded. Reported figures model the observed mix of calls per 1,000 routes attempted and per 1,000 complete handoffs. The Playground run itself was unbilled.

## Read the JSON

Each trial records route, UTC start, health, search, and any booking lookup. `observed_at` comes from the search response. `returned` counts all itineraries. The `quotes` arrays are a projection of eligible results in API order. The header's `columns` describe total USD cents, leg durations in minutes, local departure minutes after midnight on each travel date and stops per leg. Distinct flights may have equal values after removing flight details. Account credentials, itinerary handles and seller URLs are excluded.

The [report script](report.py) tries five budgets per route. For each one it finds the fastest trip you can get for that much more than the lowest fare. Travel time includes connections in both directions. The second pass keeps each departure on the same date and within 90 minutes of the original time. A saving of exactly 60 minutes counts. The report breaks out ties in price separately.
