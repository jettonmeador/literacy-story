# Data: adult literacy rates, 1820 to 2016

**Source:** Our World in Data (OWID). Licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): you can share and adapt it with credit to Our World in Data.
More context: https://ourworldindata.org/literacy

The live site (ourworldindata.org) couldn't be reached from the build environment, so both files were taken from OWID's public GitHub repository
[owid/owid-datasets](https://github.com/owid/owid-datasets) at commit `6155d4ca1ea14ef30e753010a25521eeb416e8a2` (14 April 2025), copied unchanged into `source/`:

| File in `source/` | OWID dataset | Used for |
| --- | --- | --- |
| `owid-global-literacy-since-1800.csv` | Global literacy since 1800 (OWID based on OECD & UNESCO (2019)) | The world line |
| `owid-cross-country-literacy-rates.csv` | Cross-country literacy rates - World Bank, CIA World Factbook, and other sources | Country lines and the explore list |

Underlying sources, as OWID describes them: OECD (2014) *How Was Life? Global Well-being since 1820* for the world series up to 1940, UNESCO reports from 1950,
and, for countries, the World Bank WDI (UNESCO Institute for Statistics), the CIA World Factbook, Broadberry and O'Rourke (2010), OxLAD, and the US National Center for Education Statistics.

**Measure:** the share of adults (aged 15 and older) who can read and write, in percent.

## `literacy.csv`

The page reads one tidy file, `literacy.csv`, made by `node scripts/build-data.cjs`. Columns: `series` (`world` or `country`), `entity`, `year`, `literacy_rate_pct`. Values are copied as-is from the source files. Changes:

- Only years 1820 and later (the story starts in 1820).
- World: the 1800 row is dropped. OWID notes it repeats the 1820 value.
- Countries: the source's own `World` rows are dropped (the world line comes from the world series), and so are World Bank regional and income-group aggregates such as "Sub-Saharan Africa" or "Low income".

`literacy-csv.js` holds the same CSV text so the page also works when opened straight from disk. Rebuild both with `node scripts/build-data.cjs` after changing a source file.

## Caveats worth sharing with learners

- Historical figures are estimates, and there are none for the world between 1820 and 1870.
- The world series switches from OECD to UNESCO estimates between 1940 and 1950. Part of the jump between those years may come from the change of source.
- Sources don't always agree, and many countries measure literacy by asking people whether they can read. Small year-to-year changes, like Haiti's dip in 2006, shouldn't be over-read.
- The newest values in this copy are 2016 (world) and 2015 (countries). OWID's live site has newer UNESCO data.

`NUMBERS.md` lists every number shown on the page and the line of `literacy.csv` it comes from.
