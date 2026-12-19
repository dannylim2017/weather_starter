#!/usr/bin/env node
// Print the shape of data.gov.sg weather API responses.
//
//   node probe.mjs uv psi                       v2: https://api-open.data.gov.sg/v2/real-time/api/<name>
//   node probe.mjs "weather?api=wbgt"           query strings are kept
//   node probe.mjs v1:4-day-weather-forecast    v1: https://api.data.gov.sg/v1/environment/<name>
//   node probe.mjs https://...                  any full URL
//   node probe.mjs --raw two-hr-forecast        print the full JSON instead of the shape
//
// Requests run one at a time with a pause between them, because the keyless tier answers
// bursts with HTTP 429. Sends x-api-key when WEATHER_API_KEY is set, to data.gov.sg hosts only.

const V2 = 'https://api-open.data.gov.sg/v2/real-time/api/';
const V1 = 'https://api.data.gov.sg/v1/environment/';
const PAUSE_MS = 1500;

const args = process.argv.slice(2);
const raw = args.includes('--raw');
const names = args.filter((arg) => arg !== '--raw');

if (names.length === 0) {
  console.error('Usage: node probe.mjs [--raw] <endpoint|v1:endpoint|url> ...');
  process.exit(2);
}

const toUrl = (name) => {
  if (/^https?:\/\//.test(name)) return name;
  if (name.startsWith('v1:')) return V1 + name.slice(3);
  return V2 + name;
};

// Arrays become [firstElementShape, "len=N"]; long strings are cut short.
const shape = (value) => {
  if (Array.isArray(value)) return value.length ? [shape(value[0]), `len=${value.length}`] : [];
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, shape(inner)]));
  }
  return typeof value === 'string' && value.length > 60 ? `${value.slice(0, 60)}…` : value;
};

const baseHeaders = { Accept: 'application/json', 'User-Agent': 'weather-starter-probe/0.1' };

// Only send the API key to data.gov.sg itself, never to some other full URL passed on the command line.
const headersFor = (url) => {
  const { protocol, hostname } = new URL(url);
  const dataGovSg =
    protocol === 'https:' && (hostname === 'data.gov.sg' || hostname.endsWith('.data.gov.sg'));
  return dataGovSg && process.env.WEATHER_API_KEY
    ? { ...baseHeaders, 'x-api-key': process.env.WEATHER_API_KEY }
    : baseHeaders;
};

let failed = false;
for (const [index, name] of names.entries()) {
  if (index > 0) await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
  const url = toUrl(name);
  console.log(`\n== ${url}`);
  try {
    const response = await fetch(url, {
      headers: headersFor(url),
      signal: AbortSignal.timeout(10000),
    });
    const text = await response.text();
    let body;
    try {
      body = JSON.parse(text);
    } catch {
      console.log(`HTTP ${response.status}, not JSON: ${text.slice(0, 200)}`);
      failed = true;
      continue;
    }
    const code = body && typeof body === 'object' && 'code' in body ? ` code=${body.code}` : '';
    console.log(`HTTP ${response.status}${code}`);
    if (!response.ok || (code && body.code !== 0)) failed = true;
    console.log(JSON.stringify(raw ? body : shape(body), null, 2));
  } catch (error) {
    console.log(`Request failed: ${error.message}`);
    failed = true;
  }
}
process.exit(failed ? 1 : 0);
