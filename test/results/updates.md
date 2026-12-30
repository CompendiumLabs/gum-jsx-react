# Retained updates

Measured 2026-12-29 on a Ryzen 9 7900X with Bun 1.4.5, production React and
freezing off. Baseline revisions were core `0aa0c18` and React `2762f07`.
Each number is the median of three runs per version, reversing the order
for the second pair. Times in ms. Browser paint and startup are excluded.

## Interaction

`NODE_ENV=production bun test/updates.tsx` measures fresh JSX, synchronous
commit, display preparation, picker update and a checked click. The 64
keyed rows each contain a box and a rectangle. Each run warms up for 128
updates and measures 100 more.

| Change | Before median / p95 | After median / p95 | Layouts before → after |
| --- | ---: | ---: | ---: |
| Replace all click handlers | 1.412 / 3.501 | 0.070 / 0.098 | 66 → 0 |
| Move a highlight | 0.548 / 0.684 | 0.344 / 0.469 | 4 → 4 |
| Move it and replace handlers | 1.253 / 3.115 | 0.333 / 0.411 | 66 → 4 |
| Recreate equal alignment pairs | 1.366 / 3.463 | 0.042 / 0.053 | 66 → 0 |
| Resize the viewport | 0.225 / 0.277 | 0.143 / 0.179 | 1 → 1 |
| Unchanged | 0.100 / 0.117 | 0.036 / 0.045 | 0 → 0 |

A separate headless Chromium 158 probe mounted the SVG scene, flushed each
React DOM commit and dispatched an SVG click. Over 120 measured updates
after 120 warmups, replacing handlers fell from 1.7 to 0.2 ms with zero
DOM mutations. Moving the highlight while replacing handlers fell from 1.6
to 0.6 ms with two mutations per update.

## Map with SVG export

`NODE_ENV=production bun test/perf.tsx` runs the 960 × 538 replay scene with
labels and trails. Each run warms up for 10 updates and measures 40 more.

| Markers | Motion | Before median / p95 | After median / p95 |
| ---: | --- | ---: | ---: |
| 128 | One | 4.346 / 6.271 | 0.842 / 1.216 |
| 512 | None | 0.071 / 0.080 | 0.068 / 0.114 |
| 512 | One | 21.634 / 26.237 | 2.187 / 4.959 |
| 512 | All | 66.315 / 93.318 | 43.935 / 65.486 |

Moving one marker still needs four layouts. For 512 markers the median
layout stage fell from 4.801 to 1.247 ms and SVG export from 14.406 to
0.580 ms. Gum reuses matching allocations and styles, skips branches
without debug outlines, and caches SVG content free of document-local IDs.

## Core alone

Run `NODE_ENV=production bun run perf --json` in the core package. These
are median times from its Mitata fixtures. Warm export repeats the same
immutable tree. Fresh render includes construction, layout and export.

| Work | Before | After |
| --- | ---: | ---: |
| Fresh layout, 1,000 shapes | 7.769 | 7.640 |
| Fresh layout, nested stacks with 243 leaves | 3.883 | 3.478 |
| Fresh render, 100-cell JSX grid | 12.534 | 10.766 |
| Fresh render, 2,000-point line plot | 2.566 | 2.514 |
| Warm export, 1,000 shapes | 0.808 | 0.011 |
| Warm export, 100-cell text grid | 4.207 | 0.039 |
| Warm export, 2,000-point line plot | 1.014 | 0.013 |

The SVG cache keeps the latest precision for each eligible fragment until
the fragment is collected. Changing precision requires new markup.
