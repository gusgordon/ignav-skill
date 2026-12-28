# Cheapest round trips by destination

[Try the Sapporo example](https://gusgordon.github.io/ignav-skill/fares/?to=CTS). The widget sorts fares by price and shows up to three options for the chosen airport. Each lists the origin, both travel dates and the round-trip total in US dollars. The browser only loads a static HTML page and its adjacent JSON file.

## Embed the sample

```html
<iframe
  title="Round-trip fares to Sapporo (CTS)"
  src="https://gusgordon.github.io/ignav-skill/fares/?to=CTS"
  width="100%" height="380" loading="lazy"
  style="border:0; max-width:460px">
</iframe>
```

Set `to` to one of the 47 destination codes in the selector and update the iframe title. Try `MEL` for Melbourne or `CDG` for Paris. Unknown codes show an empty state. The sample uses the lowest price per route and date in the [December 28, 2026 snapshot](https://ignav.com/library/global-flight-prices), restricted to the three dates common to all 50 routes. The prices are historical. No booking or account is needed.

## Use your own prices

For production, host [index.html](../../docs/fares/index.html) and [fares.json](../../docs/fares/fares.json) together on your site. Change the iframe source to your hosted path. Copy only these two files into the public directory. Serve them over HTTP or HTTPS and keep your key on the server.

To replace the sample with one route, run [refresh.py](refresh.py) with Python 3.11+ and [requests](https://requests.readthedocs.io/). Set `IGNAV_API_KEY` in the server environment and run the following command in the directory that will receive `fares.json`.

```sh
python /path/to/refresh.py HND CTS
```

Each run makes one [calendar request](https://ignav.com/docs/cheapest-dates) for 31 departure dates starting three weeks ahead. It uses one adult in economy, a seven-day return and the US market. A successful request [counts toward usage](https://ignav.com/pricing), even if no date has a price. The script replaces the JSON after a successful response and writes an empty list if no dates are priced. Page views make zero API calls.

The widget labels the UTC observation date. Calendar prices are estimates and can change. To offer checkout on your own page, run an [exact search](https://ignav.com/docs/round-trip) after the reader chooses dates. Confirm the itinerary before requesting [booking links](https://ignav.com/docs/booking-links).
