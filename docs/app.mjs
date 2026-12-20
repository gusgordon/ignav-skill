import {convert, markets} from "./convert.mjs";

const $ = id => document.getElementById(id);
const input = $("input"), market = $("market"), stay = $("stay");
const date = offset => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
const examples = {
  offers: {
    originLocationCode: "SFO", destinationLocationCode: "JFK",
    departureDate: date(35), returnDate: date(42), adults: 2,
    nonStop: true, travelClass: "ECONOMY", currencyCode: "USD",
  },
  dates: {origin: "MAD", destination: "LIS", departureDate: date(27) + "," + date(33), duration: "2,4"},
  airports: {subType: "AIRPORT,CITY", keyword: "San Francisco", "page[limit]": 5},
};
const samples = document.querySelectorAll("[data-example]");
for (const [code, currency] of Object.entries(markets)) market.add(new Option(code + " · " + currency, code));
market.value = "US";

let result, curl = false, reset;
function preview() {
  clearTimeout(reset);
  const body = result.bodies[Number(stay.value)];
  const json = JSON.stringify(body, null, 2);
  const args = ["curl --fail-with-body 'https://ignav.com" + result.path + "'",
    '-H "X-Api-Key: ${IGNAV_API_KEY:?Set IGNAV_API_KEY}"'];
  if (body) args.push("--json '" + json + "'");
  $("copy").textContent = curl ? "Copy cURL" : body ? "Copy JSON" : "Copy URL";
  $("format").setAttribute("aria-pressed", curl);
  $("result").textContent = curl ? args.join(" \\\n  ") : json || "https://ignav.com" + result.path;
}

function update() {
  const text = input.value;
  for (const btn of samples) {
    btn.setAttribute("aria-pressed", text === JSON.stringify(examples[btn.dataset.example], null, 2));
  }
  let issue;
  try {
    result = convert(text, market.value);
  } catch (error) {
    result = null;
    issue = error.message;
  }
  $("problem").textContent = issue || "";
  $("problem").hidden = !!result;
  for (const id of ["endpoint", "result", "advice"]) $(id).hidden = !result;
  $("format").disabled = $("copy").disabled = !result;
  input.setAttribute("aria-invalid", !!text && !result);
  stay.replaceChildren();
  stay.hidden = true;
  market.disabled = result?.bodies.length === 0;
  const [body] = result?.bodies || [];
  $("route").hidden = !body;
  if (body) {
    $("from").textContent = body.origin;
    $("to").textContent = body.destination;
  }
  if (!result) {
    clearTimeout(reset);
    $("count").textContent = text ? "Review the input" : "Waiting for parameters";
    $("result").textContent = "";
    $("copy").textContent = "Copy";
    return;
  }
  const size = result.bodies.length;
  if (size > 1) {
    for (const item of result.bodies) stay.add(new Option("Stay " + item.stay_days + "d", stay.length));
    stay.hidden = false;
  }
  $("method").textContent = body ? "POST" : "GET";
  $("path").textContent = result.path;
  $("kind").textContent = result.name + " · What to check";
  $("count").textContent = size > 1 ? size + " requests · preview one" : "1 request";
  $("notes").replaceChildren(...result.notes.map(text => {
    const li = document.createElement("li");
    li.textContent = text;
    return li;
  }));
  preview();
}

function sample(key) {
  input.value = JSON.stringify(examples[key], null, 2);
  market.value = "US";
  update();
}
for (const btn of samples) btn.onclick = () => sample(btn.dataset.example);
input.oninput = market.onchange = update;
stay.onchange = preview;
$("format").onclick = () => { curl = !curl; preview(); };
$("clear").onclick = () => { input.value = ""; input.focus(); update(); };
$("copy").onclick = async () => {
  const code = $("result");
  const text = code.textContent;
  let message = "Copied";
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    if (code.textContent !== text) return;
    window.getSelection().selectAllChildren(code);
    message = "Press Copy";
  }
  if (text === code.textContent) {
    clearTimeout(reset);
    $("copy").textContent = message;
    reset = setTimeout(preview, 1700);
  }
};
sample("offers");
