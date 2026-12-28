# Flight itinerary tool calling evaluations

When should a flight assistant search, ask a question, or answer from the information already in front of it?

[144 synthetic requests](data/test.jsonl) test that first decision. Each has a reference action and something to check in the reply. The 114 calls come with both an [MCP tool](https://ignav.com/docs/mcp#mcp-tools) and a [REST operation](https://ignav.com/api/openapi.json). The other 30 requests need no call. Ignav made the set to evaluate its own interface. It contains no customer messages, live booking IDs, prices collected from travelers or model results.

## Try it offline

Use Python 3.10+ in this directory. No dependencies, account or network access are needed.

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

## Run a controlled comparison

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

Report the number submitted, actions correct out of 144, correct tool selections and exact calls out of 114, and unnecessary calls out of 30. Missing IDs earn no credit. Object key order is ignored. Extra defaults, alternate endpoints, different list order or different numeric types can lose strict credit even when a request works. Review those cases and grade the actual answers separately against `review`. If comparing servers, preserve each server name in your logs and map only the target server’s tools to the bare names here.

## Coverage and limits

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

The English examples were written with AI assistance and checked against the December 28, 2026 MCP and OpenAPI schemas and request validators. They include paired cash and points tasks, local time bounds, baggage, passengers, calendar limits and different checkout paths. Illustrative flight numbers have no implied live service. This small public test split reflects the interface and its conventions. It cannot establish airline availability, general model accuracy or an independent ranking of flight services.
