# LCA Mining Calculator (student prototype)

A small static web page that estimates the environmental impact of producing
metal - CO2, energy, water and waste - for primary production (from ore)
versus the recycled route (from scrap). I started this around a Smart India
Hackathon 2025 idea on life cycle assessment for mining.

**Important:** all the impact factors in `app.js` are illustrative sample
values I put in to demonstrate the calculation. They are not measured plant
data, this is not an ISO 14040/14044 study, and the numbers should not be
used for any real reporting.

## Run it

No build step and no dependencies - just open `index.html` in a browser.
It works offline (charts are drawn with plain canvas; earlier versions
loaded Chart.js and a font from CDNs, which I removed).

## How the calculation works

- Front-end steps (extraction, crushing, grinding, flotation) have factors
  **per ton of ore**.
- Ore needed per ton of metal = `1 / (ore grade x recovery rate)`, so a
  lower grade or recovery means more ore moved and processed per ton of
  metal. This is the main driver for low-grade ores like copper.
- Smelting and refining factors are **per ton of metal**.
- Waste includes tailings: roughly all the ore mass that isn't metal.
- The recycled route uses a simple per-ton factor set per metal.
- The Recycling tab blends the two routes: if a bigger share of output
  comes from scrap, how much do CO2 and energy per ton drop?

Metal defaults (typical ore grade / recovery) are filled in when you pick a
metal, and you can edit them.

## Tests

The calculation functions are plain JavaScript and can be tested with Node:

```bash
node --test tests/calculator.test.js
```

## Files

- `index.html` - page structure and tabs
- `app.js` - factors, calculation functions, UI wiring
- `style.css` - styling
- `tests/calculator.test.js` - unit tests for the math
- `pdf_65a3e262.pdf` - reference PDF from the original project work

## Limitations / next steps

- Sample factors only. A real version would need sourced emission factors
  (e.g. from published LCA databases) with references for each value.
- No transport, electricity-grid mix, or chemical inputs modelled yet.
- Single average ore body; no variation over mine life.
- Next step if I continue this: replace factors with cited values, add
  grid-mix selection for electricity, and sensitivity ranges instead of
  single-point estimates.
