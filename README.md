# Overhead

A personal tracker for what is flying above you right now: aircraft within a chosen radius and satellites above a chosen elevation, with a sky view, live figures and background on each object.

## Run

```bash
npm install
npm run dev        # http://localhost:4321
npm test
```

Open the page and search for a city (suggestions appear as you type), press **Use my location**, or type coordinates. Settings stay in the browser (localStorage). The server only ever sees the position rounded to two decimals (about 1 km).

Deploy: the project uses the Vercel adapter, so importing the repository into Vercel works without further configuration.

## Configuration

Copy `.env.example` to `.env`. Both variables are optional.

| Variable | Purpose |
|---|---|
| `ADSBLOL_API_KEY` | Free adsb.lol key, sent as `x-api-key`. Raises the daily limit from 500 to 1,000 (adhoc) or 7,200 (feeder). |
| `ADSB_FEED_URL` | URL of your own receiver's `aircraft.json` (readsb / tar1090). Replaces adsb.lol, no request limit. |

## Request budget

adsb.lol counts requests per IP address. Without a key, 500 a day is about 2.7 hours of viewing at the default 20 s refresh. Polling stops while the tab is hidden, and the remaining quota is shown in the header. On shared hosting (Vercel) the IP is shared with other customers, so set a key or a local feed there.

## Data sources

| Data | Source | How it is used |
|---|---|---|
| Aircraft positions | [adsb.lol](https://www.adsb.lol/) (ODbL 1.0) | Server proxy `/api/aircraft`, 8 s cache |
| Aircraft type, owner, probable route | [adsbdb](https://www.adsbdb.com/) | Live browser lookups only; the route data may not be copied into a database |
| Aircraft photos | [Planespotters.net](https://www.planespotters.net/photo/api) | Loaded by the browser, photographer credited, linked back, never stored |
| Satellite orbits | [CelesTrak](https://celestrak.org/) GP data, CSV | Server proxy `/api/gp`, cached 2 hours in memory, on disk and at the CDN; one hour back-off after any error. If the server cannot reach CelesTrak (seen on Vercel), the browser fetches the file directly, keeps it for 2 hours and backs off the same way |
| Owner, launch date and site | CelesTrak SATCAT | Baked into `public/data/satmeta.json` |
| Purpose, sector, programme, operator, manufacturer, platform, mass and size | [GCAT](https://planet4589.org/space/gcat/) by Jonathan McDowell (CC-BY) | Baked into `public/data/satmeta.json` |
| Base map | [OpenStreetMap](https://www.openstreetmap.org/copyright) standard tiles | Loaded by the browser; suitable for light personal use only |
| City search | [Open-Meteo geocoding API](https://open-meteo.com/en/docs/geocoding-api), GeoNames data (CC-BY 4.0) | Called by the browser as you type; the typed text goes to Open-Meteo |
| Coastlines in the orbit view | Natural Earth via the `world-atlas` package | Bundled |
| Descriptions and images of satellites | Wikidata and Wikipedia (CC BY-SA) | Live browser lookup by catalogue number, with a constellation-level fallback |

Refresh the satellite metadata with `npm run data` and commit the result. Once every few weeks is enough; new launches show as "Not catalogued" until then.

## Views

- **Sky view:** what you would see looking up, zenith in the centre.
- **Map:** aircraft with trails on an OpenStreetMap base. Selecting an aircraft draws its probable route; selecting a satellite draws its ground track and the area that can currently see it.
- **Orbit view:** the Earth from space with every tracked satellite at its true height. Satellites above you are highlighted with a line down to the ground beneath them, and the selected one shows its full orbit. Drag to rotate, scroll to zoom.

## How it works

- Satellite positions are computed in the browser with SGP4 (`satellite.js`). A tenth of the catalogue is checked every second, and only satellites near the threshold are tracked second by second.
- Aircraft positions are extrapolated between polls from speed and heading.
- Sunlight on a satellite uses a simple cylindrical Earth-shadow model, and "may be visible" means sunlit against a dark sky. Brightness is not modelled.
- The closest-pass and arrival estimates assume the aircraft keeps its current speed and heading.
- A route is flagged **doubtful** when the aircraft is far from the direct path between the two airports, which usually means the callsign was reused.

## Known limits

- Routes are inferred from callsigns. They are not broadcast by the aircraft and can be wrong.
- Satellites have no photos of the individual vehicle. Images show the satellite type or its constellation.
- The owner comes from the SATCAT owner code, which is not always the operator or the launching state.
- Classified payloads without public orbital elements do not appear.
- Only active payloads are listed, not rocket bodies or debris.
