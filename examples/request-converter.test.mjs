import {test} from "node:test";
import assert from "node:assert/strict";
import {convert} from "../docs/convert.mjs";

const when = Date.parse("2028-01-01T23:30:00Z");
const call = (params, market) => convert(JSON.stringify(params), market, when);
const trip = {
  originLocationCode: "JFK", destinationLocationCode: "LON",
  adults: 2, departureDate: "2028-02-29", nonStop: true,
};

test("Offer filters preserve zero stops, lap infants and the selected market", () => {
  const {path, bodies} = call({...trip, infants: 1, travelClass: "PREMIUM_ECONOMY",
    currencyCode: "GBP", includedAirlineCodes: "BA,VS", returnDate: "2028-03-01"}, "GB");
  assert.equal(path, "/api/fares/round-trip");
  assert.deepEqual(bodies, [{origin: "JFK", destination: "LON", market: "GB",
    adults: 2, infants_on_lap: 1, max_stops: 0, cabin_class: "premium_economy",
    departure_date: "2028-02-29", return_date: "2028-03-01", airlines_include: ["BA", "VS"]}]);
  assert.equal(call(trip).path, "/api/fares/one-way");
});

test("Ambiguous filters and invalid requests never produce a partial request", () => {
  for (const patch of [{currencyCode: "EUR"}, {maxPrice: 300}, {adults: 0}, {infants: 3},
    {adults: 8, children: 1, infants: 1}, {nonStop: "no"}, {returnDate: "2028-02-28"},
    {departureDate: "2028-02-30"}, {unknown: true}, {includedAirlineCodes: "BA", excludedAirlineCodes: "VS"}]) {
    assert.throws(() => call({...trip, ...patch}));
  }
});

test("Calendar dates and durations are inclusive and one-way travel must be explicit", () => {
  const params = {origin: "JFK", destination: "LHR", departureDate: "2028-01-01,2028-01-31"};
  assert.throws(() => call(params), /round trip/);
  assert.throws(() => call({...params, oneWay: true, duration: 1}));
  assert.throws(() => call({...params, oneWay: true, departureDate: "2028-01-01,2028-02-01"}));
  assert.equal("stay_days" in call({...params, oneWay: true}).bodies[0], false);
  assert.deepEqual(call({...params, duration: "0,2"}).bodies.map(r => r.stay_days), [0,1,2]);
});

test("Airport queries are encoded and city-only searches cannot be silently substituted", () => {
  const {path, bodies} = convert("keyword=O%27Hare&subType=AIRPORT,CITY&page[limit]=4");
  assert.equal(path, "/api/airports?q=O%27Hare&limit=4");
  assert.equal(bodies.length, 0);
  assert.throws(() => convert("keyword=LON&subType=CITY"), /city-only/);
  assert.throws(() => convert("keyword=LON&keyword=PAR&subType=AIRPORT"), /repeated/);
});
