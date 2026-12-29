# Flight itinerary tool calling evaluations

Say you want to spend five nights in Miami and can leave Chicago anytime from February 1 to 12. A flight assistant can check the whole range with one calendar request. Leave out the length of the trip and it should ask when you’re coming back.

These [144 synthetic requests](data/test.jsonl) test what the assistant does first. For 114 of them you can compare its proposed call to the expected [MCP arguments](https://ignav.com/docs/mcp#mcp-tools) or [REST request](https://ignav.com/api/openapi.json). The other 30 should take no API calls.

## Try it offline

Run these from this directory with Python 3.10 or later. The scorer runs offline and uses the standard library.

```sh
python evaluate.py prompts > prompts.jsonl
python evaluate.py example F001
python evaluate.py example F007
python evaluate.py example F015
```

F001 asks for the cheapest five-night trip from ORD to MIA, departing February 1 through 12. Here is the MCP call.

```json
{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"search_cheapest_dates","arguments":{"origin":"ORD","destination":"MIA","departure_date_range":{"start":"2027-02-01","end":"2027-02-12"},"stay_days":5}}}
```

The equivalent REST operation is `POST /api/fares/cheapest-dates`. Send only the arguments object as the body. F007 shows the special case of an airport lookup, where MCP uses `query` and `GET /api/airports` uses the query parameter `q`. F015 needs a return date or length of stay.

## Score your assistant

Give the assistant the tool definitions, these conventions and **one prompt at a time**. Keep the other columns out of the model input.

- Assume today is **December 28, 2026**. Use the next occurrence for dates without a year. A time window uses airport-local time, with the full last hour included.
- Use one adult, economy and the US market by default. Omit unrequested defaults. Keep supplied airport codes. Look up airport names when asked. Keep carrier and program lists in the order requested.
- Use the short origin, destination and date fields for a one-way or return trip. Use ordered legs for multi-city or open-jaw requests. On REST, use one-way or round-trip endpoints for simple routes and `search` for multiple legs.
- Only predict the first action. Use `call` for an available operation, `clarify` if required details are missing or inconsistent, `answer` if the supplied facts suffice, and `unsupported` if the requested service is unavailable. Treat sample IDs as opaque and already in scope. Never send them to a live API.

Save one prediction per ID in a JSON Lines file. For MCP, these three lines are valid examples.

```jsonl
{"id":"F001","action":"call","tool":"search_cheapest_dates","arguments":{"origin":"ORD","destination":"MIA","departure_date_range":{"start":"2027-02-01","end":"2027-02-12"},"stay_days":5}}
{"id":"F004","action":"answer"}
{"id":"F015","action":"clarify"}
```

For REST use `operation_id` in place of `tool` and put the body or query parameters in `arguments`. For example, F007 uses the following prediction.

```json
{"id":"F007","action":"call","operation_id":"search_airports_api_airports_get","arguments":{"q":"Washington","limit":5}}
```

```sh
python evaluate.py mcp predictions.jsonl
python evaluate.py rest rest-predictions.jsonl
```

Count correct actions out of 144, correct tools and exact calls out of 114, and unnecessary calls out of 30. A missing prediction counts as a miss.

The scorer ignores JSON key order. An extra default, a different endpoint, a reordered list or a float in place of an integer can still fail an exact match. Use the `review` field to check the answer itself. If you’re comparing servers, keep their names in your logs and strip the prefix only from the server you’re testing.

## Test cases

| Task | Cases |
| --- | ---: |
| Airport and metro lookup | 14 |
| Fixed cash itinerary | 28 |
| Cash date calendar | 14 |
| Cash checkout links | 12 |
| Fixed award itinerary | 24 |
| One-way award calendar | 12 |
| Airline redemption links | 10 |
| Ask for clarification | 12 |
| Unsupported request | 10 |
| Answer from supplied data | 8 |

Each row has `id`, `prompt`, `action` and `review`. Calls also have `tool` and `arguments_json` for MCP, plus `method`, `path`, `operation_id` and `parameters_json` for REST. The two JSON strings keep request shapes intact across table readers. Inapplicable fields are empty strings.

The expected calls were checked against Ignav’s MCP and OpenAPI schemas and request validators on December 28, 2026.
