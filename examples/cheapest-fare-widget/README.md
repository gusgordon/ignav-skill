# Cheapest round trips by destination

[Try it with Sapporo](https://gusgordon.github.io/ignav-skill/fares/?to=CTS). The widget reads a JSON file and shows the three cheapest round trips it finds to your destination. Each row has the departure airport, dates and total in USD.

## Embed the sample

```html
<iframe
  title="Round-trip fares to Sapporo (CTS)"
  src="https://gusgordon.github.io/ignav-skill/fares/?to=CTS"
  width="100%" height="380" loading="lazy"
  style="border:0; max-width:460px">
</iframe>
```

Set `to` to one of the 47 airports in the dropdown and change the iframe title to match. For example, use `MEL` for Melbourne or `CDG` for Paris. The sample uses the lowest fare per route and date from the [December 28, 2026 data](https://ignav.com/library/global-flight-prices), for the three dates that all 50 routes have in common.

## Use your own prices

For production, host [index.html](../../docs/fares/index.html) and [fares.json](../../docs/fares/fares.json) together on your site. Change the iframe source to your hosted path. Copy only these two files into the public directory. Serve them over HTTP or HTTPS and keep your key on the server.

To replace the sample with one route, run [refresh.py](refresh.py) with Python 3.11+ and [requests](https://requests.readthedocs.io/). Set `IGNAV_API_KEY` in the server environment and run the following command in the directory that will receive `fares.json`.

```sh
python /path/to/refresh.py HND CTS
```

Each run makes one [calendar request](https://ignav.com/docs/cheapest-dates) for 31 departure dates starting three weeks ahead. It uses one adult in economy, a seven-day return and the US market. A successful request [counts toward usage](https://ignav.com/pricing), even if no date has a price. The script replaces the JSON after a successful response and writes an empty list if no dates are priced. Page views make zero API calls.

The widget shows when the estimates were collected in UTC. Once someone picks dates, [look up flights](https://ignav.com/docs/round-trip) and get [booking links](https://ignav.com/docs/booking-links) for the itinerary they choose.
