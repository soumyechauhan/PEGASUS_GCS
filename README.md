# PEGASUS GCS · v3.5.0 · SPROS ISDC 2027

Ground control station UI for Team Pegasus at the International Space Drone Challenge 2027
(1–2 Feb 2027, Dayananda Sagar University, Bengaluru South). Built with React 18 + TypeScript + Vite.

## Run

```bash
npm install
npm run dev        # http://127.0.0.1:8000
npm run build      # type-check + production build into dist/
npm test           # unit tests (units + rulebook constants)
```

The Inter font is bundled (`@fontsource-variable/inter`), so the GCS works fully offline at the venue.

## What's in v3.5.0 — calmer, simpler, no scrolling

* **No page scrolling on any tab** (1280×640 and up). Only the telemetry log and data tables scroll,
  inside their own boxes. Below 1080 px wide or 560 px tall it falls back to normal scrolling.
* One dark theme, low-glare colours. Status colour is used only on text (values and short labels):
  no coloured borders, glows, blinking or tinted backgrounds. The only strong colour block is the
  on-camera altitude banner when the drone nears or passes 25 ft.
* Removed: line graphs (sparklines, altitude chart), pack-up phase, cleaning contact-time stopwatch,
  day/light theme, help page.
* Less text: short labels, sentence case, fewer badges. Notifications are short and sit in the top-right.

## Pages

* **Flight**: altitude (big number, gauge with the 25 ft limit and the zone's target height), attitude,
  flight data with click-to-copy WGS 84 position, camera (FPV / Down / Map), atmosphere, zones or
  technology tasks, map, mission progress, sensor deployment (Arm → Release → Confirm).
* **Science**: zones with judge-assigned 10/15/20 ft heights, readings table, sensor deployment, zone averages,
  presentation checklist, CSV/JSON export.
* **Technology**: task checklist, before/after panel, 50 m survey plot, objects found, presentation checklist.
* **Evidence**: replay scrubber, telemetry log (search, click to seek), events, media, report export.
* **Diagnostics**: link numbers, sensor update times, system events, drone status, power and link, pre-flight checklist (saved).

## Rulebook features

* Mission clock: Setup 10 min → Mission (Science 10 / Technology 15 min) (§3.0, §3.2, §3.3).
* Altitude AGL shown in the header on every tab (§1.8), with warning and limit alerts and an optional tone.
* Intervention counter: max 1 per finals, −30% of that mission's points, with confirmation (§3.1).

## Keyboard

`1–5` tabs · `Space` start/pause timer · `C` photo · `R` record · `L` log reading · `G` save zone GPS ·
`[` `]` previous/next zone · `Esc` close settings.

## Notes

* The simulator drifts the drone up toward the limit for a few seconds every 2 minutes so the
  warning state can be rehearsed. Switch to WebSocket in Settings for the real drone.
* Waypoints and the map are visual references only — ISDC 2027 permits manual flight only.
