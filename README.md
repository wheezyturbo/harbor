# harbor

A portfolio told as one working day and one storm in a harbour that is a cluster. Containers are workloads, ships are nodes, the heron cranes are the scheduler, and the ledger is desired state.

Plain HTML, CSS and JavaScript with three.js. No build step.

    python3 -m http.server 8000

Then open http://localhost:8000.

| Path | What it is |
|---|---|
| `js/direct.js` | the shots: where the camera stands, chapter by chapter |
| `js/core.js`, `js/light.js` | shading, shadows, the colours of the day |
| `js/sea.js` | sky, sea, the great wave, rain |
| `js/port.js`, `js/fleet.js`, `js/keeper.js` | the town, the ships and boxes, the harbour master |
| `js/engine.js`, `js/main.js` | scrolling, quality levels, the page |
| `js/load.js`, `js/unpack.js` | the models, fetched and unpacked beside the page |
| `packs/*.bin` | the models |

While the film gets ready, a crane loads twelve boxes onto a ship. Each box stands for finished work: files, shader programs, skies, models and a first draw of every shot, handed to the graphics chip in small pieces. A few frames are then timed behind the loading screen, the resolution is set to what the machine can hold, and the screen lifts once the frames run evenly. When `css/style.css` or one of the first scripts changes, raise the `?v=` number on them in `index.html`, so that no browser mixes old and new files. `?tier=0` to `?tier=3` forces a quality level and `?hud` shows the frame time.

With motion switched off, without WebGL 2, or without a graphics chip, the page shows still pictures instead. The Motion button brings the film back.

Libraries: three.js and Lenis, both MIT. See `js/vendor/LICENSES.txt`. Fonts: Big Shoulders Display and IBM Plex, both under the SIL Open Font License; see `fonts/`.
