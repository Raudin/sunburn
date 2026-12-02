# Matatu Sun Side Advisor

Heading somewhere in a matatu? Enter where you are and where you are going, and this tells you
**which side of the vehicle to sit on so the sun is not in your eyes** for that route at that
departure time. It draws the route on a map, marks where the sun will be, and shows the sun's
height across the day so you can see when things get better.

It is a Vite app: a React shell describes the screen, a small vanilla ES module engine does the
work, Leaflet draws the map, and [SunCalc](https://github.com/mourner/suncalc) does the sun maths.
No API keys are needed.

## The verdict

- **Seat side** — "Sit on the left" / "Sit on the right", or a plain explanation when both sides
  are equally exposed.
- **Route map** — driving route, start and destination markers, a dashed ray pointing at the sun's
  bearing, and distance + heading badges. Falls back to a straight line when routing is unavailable.
- **Compass diagram** — the matatu seen from above with the sun's relative position, so "left" and
  "right" mean what you think they mean (as you face the front).
- **Sun through the day** — a solar altitude curve from 5 AM to 7 PM with a slider that re-runs the
  recommendation as you scrub.
- **Date and time pickers** — a keyboard-navigable calendar grid and a 24-hour clock, in native
  dialogs, instead of relying on the browser's date input.
- **"Use my location"** — one click to start from your GPS fix.
- **Live updates** — change the departure and the recommendation recalculates; changing the route
  marks the old answer stale and asks you to search again.

## Quick start

Requirements: Node 20.19+ or 22.12+ (built and tested on Node 24), and pnpm 10
(`packageManager` is pinned to `pnpm@10.15.1`).

```bash
corepack enable
pnpm install
pnpm dev
```

Then open the localhost URL Vite prints (usually <http://localhost:5173>).

| Command        | What it does                                |
| -------------- | ------------------------------------------- |
| `pnpm dev`     | Vite dev server with hot module replacement |
| `pnpm build`   | Production bundle into `dist/`              |
| `pnpm preview` | Serve the built bundle locally              |

> Do **not** open `index.html` directly with `file://`. Browsers refuse to load ES modules from
> `file://` pages, so you get `GET file:///.../js/app.js net::ERR_FAILED`. Always go through Vite.

## How the recommendation is calculated

1. **Resolve coordinates.** A name is matched against the preset table in `js/data.js`, against the
   last start point that resolved, or against the literal `My Location` (your GPS fix). Anything
   else is geocoded through [Nominatim](https://nominatim.openstreetmap.org/)
   (`/search?format=json&limit=1`); a resolved start point is cached for later lookups.
2. **Find the road route.** The start and destination are sent to the
   [OSRM](https://project-osrm.org/) demo router (`overview=full&geometries=geojson`). If it fails
   or returns no geometry, the app keeps the straight line and uses the `haversine` distance
   instead of the driving distance.
3. **Work out the heading.** For a road route, `routeHeading()` takes the distance-weighted
   circular mean of every segment's bearing — one number for "which way the trip generally goes".
   For the fallback it is the direct `bearing` from start to destination.
4. **Get the sun.** `sunPosition()` calls `SunCalc.getPosition(date, lat, lon)` at the midpoint of
   the route (the middle route vertex, or the midpoint of the two points) and converts the azimuth
   so that 0° is north and angles increase clockwise.
5. **Compare the two sides.** The sun's angular distance from the left window (`heading + 270`) is
   compared with its distance from the right window (`heading + 90`) using `angleDiff`. The side
   the sun is *closest* to is the exposed one, so you are told to sit on the **opposite** side.
6. **Bail out honestly.** Below the horizon (`altitude < 0°`) there is nothing to avoid. Nearly
   overhead (`altitude > 75°`) both sides take similar light. If the two distances are equal, the
   sun is straight ahead or directly behind and again neither side is better.

The map ray and the compass both use that same azimuth, so the picture and the sentence agree.

## Project structure

This repo is deliberately split: **`src/` draws, `js/` thinks.**

```
index.html              Vite entry; loads /src/main.jsx and the Google Fonts stylesheet
src/
  main.jsx              mounts <App />, imports Leaflet CSS, then lazily imports js/app.js
  App.jsx               static markup: masthead, trip form, compass SVG, map, solar chart
  components/
    ui.jsx              Card / Button / Input / Badge / SectionLabel primitives
    DeparturePickers.jsx  calendar + clock dialogs (native <dialog>, portalled to <body>)
  tokens.css            design tokens (colour, spacing, type scale, radii)
  base.css              reset plus typographic base
  style.css             component styles ("Carnival" theme)
  assets/               matatu-sunrise.png, the pixel sprite the compass used before the Carnival restyle
js/
  app.js                controller: wiring, geocoding, routing, verdict copy, state machine
  calculations.js       pure maths: sunPosition, bearing, haversine, angleDiff,
                        directionName, routeHeading
  map.js                Leaflet controller: route, markers, sun ray, keyboard pan, resize
  sun.js                solar day curve, timeline, slider <-> time synchronisation
  data.js               preset locations and the <datalist> populator
  ui.js                 getElements() id registry and the button loading state
public/                 favicon and tab icon
```

**The important detail:** `main.jsx` does
`requestAnimationFrame(() => import('../js/app.js'))`. React renders the markup once, then the
vanilla modules take over by looking elements up by `id`. That makes the id list in `js/ui.js` a
contract with `App.jsx` — rename an `id` in one place and the matching feature silently stops
working in the other. When you add a control, add its id to `getElements()` in the same commit.

## Data sources

| Service             | Used for                                   | Key required |
| ------------------- | ------------------------------------------ | ------------ |
| Nominatim (OSM)     | Turning place names into coordinates       | No           |
| OSRM demo server    | Driving route geometry and distance        | No           |
| OpenStreetMap tiles | Map background                             | No           |
| SunCalc             | Sun azimuth and altitude, computed locally | No           |

All of these are free public services with rate limits and usage policies; the OSRM demo server in
particular is not intended for production traffic. Before running this at any real scale, point the
URLs in `js/app.js` (geocoding, routing) and `js/map.js` (tiles) at your own instances and cache the
results. The built-in presets live in `js/data.js` — add entries there to extend the suggestions.

## Privacy

Geocoding and routing requests go straight from the browser, so start and destination names (or
coordinates) are visible to Nominatim and OSRM. The tile server sees the map viewport you are
looking at. Geolocation is only requested when you press **Use my location**, and the fix stays in
memory — nothing is stored or sent anywhere else. There is no backend and no analytics.

## Accessibility

- The verdict lives in a `role="status"` region with `aria-atomic`, so screen readers announce new
  results without stealing focus.
- The calendar grid supports arrow keys, `Home`/`End` and `PageUp`/`PageDown`, marks today with
  `aria-current="date"` and the chosen day with `aria-pressed`.
- Both pickers are native `<dialog>` elements opened with `showModal()`, dismissed with `Escape`,
  and focus returns to the button that opened them.
- The time slider exposes a readable `aria-valuetext`, and hidden native `date`/`time` inputs carry
  the real form values.
- `prefers-reduced-motion` disables animations and Leaflet inertia; the map can be panned with the
  arrow keys and does not hijack page scrolling.

## Known limitations

- **One heading for the whole trip.** Turns are not modelled, so a route that doubles back can get a
  less accurate answer. Splitting the route into segments and re-evaluating each one would fix this.
- **Sampled at departure, not en route.** The sun position is taken once, at the departure moment,
  near the middle of the route — it is not progressed along the journey.
- **The fallback is a straight line.** If OSRM is unreachable you get a direct bearing and
  crow-flies distance, which can be noticeably off for a real Nairobi drive.
- **Local timezone only.** Departure times are read in the browser's timezone; there is no
  trip-timezone handling.
- **Light only.** `js/app.js` still contains a working theme toggle, but the React markup renders no
  trigger for it, so the app always shows the light Carnival theme.
- **Unused dependency.** `gsap` sits in `package.json` but is imported nowhere.
- **No tests or linting.** The maths in `js/calculations.js` is pure and easy to test; adding Vitest
  is the obvious next step.

## Credits

Sun position by [SunCalc](https://github.com/mourner/suncalc); mapping by
[Leaflet](https://leafletjs.com/) with data ©
[OpenStreetMap contributors](https://www.openstreetmap.org/copyright); geocoding by
[Nominatim](https://nominatim.org/); routing by [OSRM](https://project-osrm.org/); icons by
[Lucide](https://lucide.dev/); type set in Big Shoulders Display and Golos Text from Google Fonts.
