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
| `packs/*.bin` | the models |

With motion switched off, or without WebGL 2, the page shows still pictures instead.

Libraries: three.js and Lenis, both MIT. See `js/vendor/LICENSES.txt`.
