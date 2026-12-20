# SKYCRED · Weather

> Check the sky’s credit score before you step out.

A single-page, CRED-styled weather lookup. Type any city — or tap one of ten popular cities — and get current conditions on a dark “credit card” with a plain-language weather mood.

- **Live:** [skycred-weather-three.vercel.app](https://skycred-weather-three.vercel.app/)
- **Repo:** [github.com/gaikarsneha72-blip/weather-app](https://github.com/gaikarsneha72-blip/weather-app)
- **Stack:** static HTML, CSS and vanilla JavaScript. No framework, no build step, no backend, no storage.

## What it does

- Loads Mumbai on first paint and marks the Mumbai chip active.
- Searches any city worldwide through WeatherAPI.com’s `current.json` endpoint.
- Shows city, region/country, local time, the API condition icon, rounded temperature, condition text, rounded feels-like temperature, and three stat tiles (humidity, unrounded wind in kph, raw UV index).
- Turns temperature, humidity and wind into a one-line **mood verdict**.
- Exposes the full response below the card as **Formatted JSON** (2-space indent) and **Raw JSON** (minified), each copyable with one click.
- Handles loading, API error, network error, empty searches and stale responses from rapid taps.

## The mood rules

`getMood(tempC, humidity, windKph)` checks these in order and returns the first match. It uses the unrounded `temp_c`, so a card reading `36°C` from `35.6°C` still shows “Warm & Sunny”.

| # | Rule | Mood | Advice |
|---|------|------|--------|
| 1 | temp ≥ 36°C | 🔥 Scorching Mode | Blazing hot — hydrate and stay indoors. |
| 2 | temp ≤ 8°C | 🥶 Freeze Frame | Bone-chilling cold — bundle up tight. |
| 3 | 20–28°C, humidity < 60%, wind < 15 kph | 😎 Blissful & Breezy | Textbook perfect weather — go outside. |
| 4 | humidity ≥ 80% | 💦 Sticky Situation | Heavy, humid air — expect some sweat. |
| 5 | wind ≥ 30 kph | 🌪️ Wild & Windy | Strong gusts — hold onto your hat. |
| 6 | temp > 28°C | ☀️ Warm & Sunny | Pleasant warmth, light layers work. |
| 7 | temp < 20°C | 🧥 Cool & Crisp | A light jacket will serve you well. |
| 8 | anything else | 🙂 Mild Mood | Nothing extreme — a balanced day ahead. |

The pill ignores condition text, rain, UV and day/night — by design.

## Project structure

```text
.
├── index.html              # Markup and page structure
├── styles.css              # CRED-inspired dark/gold/violet visual system
├── app.js                  # Search, fetching, mood rules, JSON tabs, copy
├── config.js               # Public browser config, generated from .env
├── vercel.json             # Static deploy + security headers (incl. CSP)
├── scripts/sync-config.ps1 # Writes config.js from .env
├── .env.example            # Template for local tokens
└── .gitignore
```

## Run locally

There is no install or build step. Open `index.html` directly, or serve the folder:

```powershell
# Any static server works. With Node:
npx serve .
```

The default Mumbai fetch fires immediately. External requests are limited to:

- `https://api.weatherapi.com/v1/current.json`
- `https://cdn.weatherapi.com/...` (condition icons)
- Google Fonts (`Manrope` and `DM Mono`)

## Configuration and tokens

All local credentials live in `.env` (gitignored, never shipped):

```dotenv
WEATHER_API_KEY=...
GITHUB_TOKEN=...
VERCEL_TOKEN=...
GITHUB_OWNER=...
GITHUB_REPO=...
VERCEL_PROJECT_NAME=skycred-weather
VERCEL_TEAM_ID=...
```

`config.js` is generated from `.env`:

```powershell
.\scripts\sync-config.ps1
```

`config.js` is committed on purpose. WeatherAPI is called directly from the browser, so the WeatherAPI key is public in any static build. The GitHub and Vercel tokens are **not** in `config.js` and are **not** in this repository.

## API contract

```http
GET https://api.weatherapi.com/v1/current.json?key=<WEATHER_API_KEY>&q=<city>
```

- `q` is trimmed and URL-encoded with `encodeURIComponent` (spaces become `%20`).
- No `aqi` or `lang` parameter is sent.
- One request per search or chip tap; `cache: "no-store"` bypasses the browser cache.
- API errors show the API’s own message. Transport failures, CORS/DNS failures and non-JSON responses show the network-error message.
- Rapid taps are allowed (the button is never disabled), but stale responses are ignored via a request counter.

## Deploying

The app is a static Vercel deployment. `vercel.json` adds a strict Content Security Policy and standard security headers. The current production alias is:

**https://skycred-weather-three.vercel.app/**

The deploy was made with Vercel’s Deployment API using the project name `skycred-weather`.

## Notes

- Not a real credit score, just vibes.
- Weather data by [WeatherAPI.com](https://www.weatherapi.com/).
- No accounts, forecasts, alerts, geolocation, unit switching, analytics or storage in v1.
- UI tested in Chrome from 320 px to 1920 px with no horizontal overflow.
