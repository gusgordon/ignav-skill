// Preferred currencies published at https://ignav.com/docs/markets (December 2026).
export const markets = {
  AE: "AED", AL: "ALL", AM: "AMD", AR: "ARS", AT: "EUR", AU: "AUD", AZ: "AZN",
  BA: "BAM", BD: "BDT", BE: "EUR", BG: "EUR", BH: "BHD", BO: "BOB", BR: "BRL",
  BY: "BYN", CA: "CAD", CH: "CHF", CL: "CLP", CN: "CNY", CO: "COP", CR: "CRC",
  CY: "EUR", CZ: "CZK", DE: "EUR", DK: "DKK", DO: "DOP", EC: "USD", EE: "EUR",
  EG: "EGP", ES: "EUR", FI: "EUR", FR: "EUR", GB: "GBP", GE: "GEL", GH: "GHS",
  GR: "EUR", GT: "GTQ", HK: "HKD", HN: "HNL", HR: "EUR", HU: "HUF", ID: "IDR",
  IE: "EUR", IL: "ILS", IN: "INR", IS: "ISK", IT: "EUR", JO: "JOD", JP: "JPY",
  KE: "KES", KH: "KHR", KR: "KRW", KW: "KWD", LK: "LKR", LT: "EUR", LU: "EUR",
  LV: "EUR", MA: "MAD", MD: "MDL", ME: "EUR", MK: "MKD", MT: "EUR", MX: "MXN",
  MY: "MYR", NG: "NGN", NL: "EUR", NO: "NOK", NP: "NPR", NZ: "NZD", OM: "OMR",
  PA: "USD", PE: "PEN", PH: "PHP", PK: "PKR", PL: "PLN", PT: "EUR", PY: "PYG",
  QA: "QAR", RO: "RON", RS: "RSD", RU: "RUB", SA: "SAR", SE: "SEK", SG: "SGD",
  SI: "EUR", SK: "EUR", SV: "USD", TH: "THB", TN: "TND", TR: "TRY", TW: "TWD",
  TZ: "TZS", UA: "UAH", UG: "UGX", US: "USD", UY: "UYU", VN: "VND", ZA: "ZAR",
};

const day = 86_400_000;

function check(ok, message) {
  if (!ok) throw new Error(message);
}

function integer(value, field, min, max) {
  check(["string", "number"].includes(typeof value) && /^\d+$/.test(value)
    && +value >= min && +value <= max, field + " must be " + (max === Number.MAX_SAFE_INTEGER ? "a positive integer." : "an integer from " + min + " to " + max + "."));
  return +value;
}

function flag(value, field) {
  if (value === undefined || value === false || value === "false") return false;
  check(value === true || value === "true", field + " must be true or false.");
  return true;
}

function parse(text) {
  const raw = text.trim();
  check(raw && raw.length <= 4096, "Paste a JSON object or query string of up to 4,096 characters.");
  if (raw.startsWith("{")) {
    try {
      return JSON.parse(raw);
    } catch {
      throw new Error("Check your JSON. Use double quotes and remove any trailing comma.");
    }
  }
  check(!raw.includes("://") && raw.includes("=") && !/\s/.test(raw),
    "Paste only the parameters after the question mark, or use a JSON object.");
  const fields = new URLSearchParams(raw);
  const params = Object.fromEntries(fields);
  check(fields.size === Object.keys(params).length, "Remove repeated parameters. Use a comma for lists.");
  return params;
}

function allow(params, fields) {
  const names = fields.split(" ");
  const extra = Object.keys(params).filter(k => !names.includes(k));
  if (!extra.length) return;
  check(extra.every(k => /^[a-zA-Z][\w[\]]{0,36}$/.test(k) && !/token|key|auth|secret|password|client_id/i.test(k)),
    "Use search parameters only. Remove credentials, headers and unexpected fields.");
  throw new Error("No direct mapping for " + extra.join(", ") + ". Resolve these separately before removing them.");
}

function airport(p) {
  allow(p, "keyword subType page[limit]");
  const types = Array.isArray(p.subType) ? p.subType : String(p.subType).split(",");
  check(types.includes("AIRPORT") && types.every(t => ["CITY", "AIRPORT"].includes(t)),
    "Ignav returns airports only. Include AIRPORT in subType or handle city-only lookups separately.");
  check(typeof p.keyword === "string" && p.keyword.trim().length >= 2 && !/[\x00-\x1f\ufffd]/.test(p.keyword),
    "Use a keyword with at least two characters.");
  const query = new URLSearchParams({q: p.keyword.trim()});
  if ("page[limit]" in p) query.set("limit", integer(p["page[limit]"], "page[limit]", 1, 20));
  return {
    name: "Airport lookup", path: "/api/airports?" + query, bodies: [],
    notes: ["Read code from the airport array. The response has no separate city records.",
      "For fare searches, you can use known metro codes such as LON directly."],
  };
}

function range(input, name) {
  check(["string", "number"].includes(typeof input), "Supply " + name + " as a value or comma-separated pair.");
  const parts = String(input).split(",");
  check(parts.length <= 2 && parts.every(Boolean), "Use a single " + name + " or two values separated by a comma.");
  return [parts[0], parts.at(-1)];
}

export function convert(text, market = "US", now = Date.now()) {
  const p = parse(text);
  if ("keyword" in p || "subType" in p) return airport(p);

  const calendar = "origin" in p || "destination" in p;
  check(!("maxPrice" in p), calendar
    ? "Review maxPrice in the target market before setting a whole-trip limit. Remove it to convert."
    : "maxPrice applied per traveler. Ignav limits the whole party. Choose a total separately and remove maxPrice.");
  allow(p, calendar
    ? "origin destination departureDate oneWay duration nonStop viewBy"
    : "originLocationCode destinationLocationCode departureDate returnDate adults children infants nonStop travelClass includedAirlineCodes excludedAirlineCodes currencyCode max");
  const origin = calendar ? p.origin : p.originLocationCode;
  const destination = calendar ? p.destination : p.destinationLocationCode;
  check([origin, destination].every(c => typeof c === "string" && /^[A-Z]{3}$/.test(c)) && origin !== destination,
    "Use two different three-letter airport or metro codes in uppercase.");
  check(Object.hasOwn(markets, market), "Choose a listed Ignav market.");
  check(!("currencyCode" in p) || p.currencyCode === markets[market],
    "currencyCode differs from this market’s usual currency. Choose a matching market or review the currency before removing it.");
  const body = {origin, destination, market};
  if (flag(p.nonStop, "nonStop")) body.max_stops = 0;

  function daysAhead(date, max = 365) {
    check(typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date)
      && Number.isFinite(Date.parse(date)) && new Date(date).toISOString().startsWith(date),
      "Enter a valid date in YYYY-MM-DD format.");
    const delta = Date.parse(date) / day - Math.floor(now / day);
    check(delta >= 0 && delta <= max, "Choose dates from today through " + max + " days ahead (UTC).");
    return delta;
  }

  if (calendar) {
    const [start, end] = range(p.departureDate, "departureDate");
    const first = daysAhead(start, 329), last = daysAhead(end, 329);
    check(last >= first && last - first < 31, "Use an ordered range of 1–31 departure dates, counting both ends.");
    body.departure_date_range = {start, end};
    const oneWay = flag(p.oneWay, "oneWay");
    check(!oneWay || !("duration" in p), "For oneWay=true, remove duration.");
    check(oneWay || "duration" in p, "Flight dates defaulted to a round trip. Set duration in days or set oneWay to true.");
    check(!("viewBy" in p) || ["DATE", "DURATION"].includes(p.viewBy), "Group the daily prices yourself for a weekly view. Remove viewBy to proceed.");
    let bodies = [body];
    if (!oneWay) {
      const [min, max] = range(p.duration, "duration").map(d => integer(d, "duration", 0, 365));
      check(min <= max && last + max <= 365, "Order the stay lengths and keep the latest return within 365 days.");
      bodies = Array.from({length: max - min + 1}, (_, i) => ({...body, stay_days: min + i}));
    }
    const notes = ["Each date is an estimate for one adult in economy. Skip missing prices and search a specific date for flights."];
    if (bodies.length > 1) notes.unshift("Send one request per stay length. Compare the resulting calendars by date.");
    if (p.viewBy) notes.push("The response has daily prices. Recreate your viewBy grouping locally.");
    return {name: "Cheapest dates", path: "/api/fares/cheapest-dates", bodies, notes};
  }

  const depart = daysAhead(p.departureDate);
  body.departure_date = p.departureDate;
  const roundTrip = "returnDate" in p;
  if (roundTrip) {
    check(daysAhead(p.returnDate) >= depart, "returnDate cannot be before departureDate.");
    body.return_date = p.returnDate;
  }
  body.adults = integer(p.adults, "adults", 1, 9);
  if ("children" in p) body.children = integer(p.children, "children", 0, 9);
  if ("infants" in p) body.infants_on_lap = integer(p.infants, "infants", 0, body.adults);
  check(body.adults + (body.children || 0) + (body.infants_on_lap || 0) <= 9, "Ignav supports up to nine travelers in total.");
  const notes = ["Read itineraries instead of data. Check price.amount, price.currency and price.status for the whole party."];
  if ("travelClass" in p) {
    check(["ECONOMY", "PREMIUM_ECONOMY", "BUSINESS", "FIRST"].includes(p.travelClass), "Review travelClass. Try PREMIUM_ECONOMY or BUSINESS.");
    body.cabin_class = p.travelClass.toLowerCase();
  } else notes.push("Ignav defaults to economy. The old search without travelClass allowed any cabin.");
  check(!("includedAirlineCodes" in p && "excludedAirlineCodes" in p), "Choose one airline filter, included or excluded.");
  for (const [old, key] of [["includedAirlineCodes", "airlines_include"], ["excludedAirlineCodes", "airlines_exclude"]]) {
    if (!(old in p)) continue;
    check(typeof p[old] === "string" && /^[A-Z0-9]{2}(,[A-Z0-9]{2})*$/.test(p[old]), "Use two-character airline codes separated by commas.");
    body[key] = p[old].split(",");
  }
  if ("max" in p) {
    const max = integer(p.max, "max", 1, Number.MAX_SAFE_INTEGER);
    notes.push("Limit the returned itineraries locally to " + max + " results.");
  }
  const name = roundTrip ? "Round trip" : "One way";
  return {name, path: "/api/fares/" + (roundTrip ? "round-trip" : "one-way"), bodies: [body], notes};
}
