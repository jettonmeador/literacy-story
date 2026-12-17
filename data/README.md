# Data: adult literacy rates, 1820 to 2024

**Source:** Our World in Data (OWID), “Literacy rate” (UNESCO (1957) and other sources, with major processing by Our World in Data).
Chart page: https://ourworldindata.org/grapher/cross-country-literacy-rates. Topic page: https://ourworldindata.org/literacy

**License:** [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). You can share and adapt it with credit to Our World in Data.

**Downloaded:** 17 December 2026 from ourworldindata.org. OWID last updated the dataset on 12 May 2026; next update planned for May 2027.
The download is kept unchanged in `source/owid-literacy-rate.csv`, with OWID's metadata (sources, processing notes, citation) in `source/owid-literacy-rate.metadata.json`.

**Measure:** the share of adults (aged 15 and older) who can read and write a short, simple sentence about everyday life, in percent.

**Underlying sources, as OWID describes them:** OECD (2014) *How Was Life? Global Well-being since 1820* for early world estimates; UNESCO (1953) *Progress of literacy in various countries* and UNESCO (1957) *World illiteracy at mid-century* for 1900 to 1950; the UNESCO Institute for Statistics for 1970 to today; Buringh and van Zanden (2009) for Europe before 1800 (not used here).

## `literacy.csv`

The page reads one tidy file, `literacy.csv`, made by `node scripts/build-data.cjs`. Columns: `series` (`world` or `country`), `entity`, `year`, `literacy_rate_pct`. Values are copied as-is from the source. Changes:

- Only years 1820 and later (the story starts in 1820).
- The `World` rows become the `world` series.
- Regional and income-group aggregates (the UN SDG regions, OWID's income groups and "Western Europe (Buringh and van Zanden)") are dropped. Historical states such as the USSR and Yugoslavia stay in.

`literacy-csv.js` holds the same CSV text so the page also works when opened straight from disk. Rebuild both with `node scripts/build-data.cjs` after replacing the source file.

## Caveats worth sharing with learners

- Historical figures are estimates, and there are none for the world between 1820 and 1870.
- The world line dips from 42% in 1940 to 36% in 1950. OWID notes that early estimates often accepted minimal skills such as signing a marriage register, while the 1950 figure comes from UNESCO's first worldwide assessment, based mostly on censuses. The dip mostly reflects that change in measurement.
- UNESCO reported 1950 figures as ranges; OWID uses the midpoint of each range.
- Many recent figures are self-reported. Small year-to-year changes, like India's 82% in 2023 and 78% in 2024, shouldn't be over-read.
- Many high-income countries stopped tracking literacy once it was near universal, so their series end early (Italy's ends in 2019, the United States' in 1950).

`NUMBERS.md` lists every number shown on the page and the line of `literacy.csv` it comes from.
