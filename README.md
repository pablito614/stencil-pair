# Stencil Pair

**Code Olympics Winter Championship 2026 · Sprint**

Cut an O out of paper and the middle falls out. Stencil Pair leaves a narrow support in the first sheet, then prints the missing paint on a second. The result preserves all the pixels in a one-color drawing, including the holes in the letters.

![The moth design, its two cut sheets and the twenty squares painted on the second pass](preview.jpg)

## Run it

Open [index.html](index.html) from a local checkout or an extracted ZIP in a current desktop browser. That one file is the whole app. It uses built-in browser APIs. It needs no installation, internet connection, account or build step.

1. **Try the moth.** Green shows the 216 openings on sheet A. The 20 orange squares on the drawing show what to fill through sheet B. Cutting all 236 at once would leave 15 loose pieces.
2. **Draw.** Start a drag on white to paint or on ink to erase. Use the arrow keys and Space for single squares. Undo reverses one stroke or import and keeps up to 60 actions.
3. **Try a ring.** Clear the grid and draw a closed square one cell thick. Erase one square partway along an edge. The touch-up sheet should disappear. Undo restores the closed ring.
4. **Or import a PNG or JPEG.** Use a dark shape on a light or transparent background, up to 8 MB. The browser fits it into 24 by 24 cells, centers it and turns darker samples into openings. Undo recovers the previous drawing. No file is sent anywhere.
5. **Make the sheets.** Print at actual size in portrait on A4 or US Letter with headers and footers off, or save the individual SVGs. Each square is 5 mm and the centers of adjacent crosses should be 130 mm apart. Keep both sheets at the same scale. Cut only the black pixels. Retain the frame and all four crosses. Mark the same positions on the work surface, paint through A, allow it to dry, align B if present, then use the same paint to fill the rest.

The masks are for hand-cutting. A cutter that traces each individual square may cut internal edges. Paper thickness, tiny joins, printer scaling and alignment can affect a physical result. The app checks digital connectivity. A physical cut and print have not been tested. Closing or refreshing the page discards the current drawing.

## Why two sheets suffice on a square grid

A set stores the squares to paint. A sheet has an opening in each square assigned to it. Paper stays attached only across a shared edge. Corner contact does not count.

- **Check the original.** `islands` surrounds the drawing with one solid rim. A flood fill marks the rim and all attached paper. Each further paper component is one loose piece. If none are loose, a single sheet works.
- **Start from a valid pair.** Give the even rows of the ink to A and the odd rows to B. Each sheet has an uncut row beside each potentially cut row. Every retained square therefore reaches the rim. Swapping even and odd or using columns gives the same guarantee.
- **Reduce the second pass.** Try moving each B opening to A. Keep it there only when A still has one connected piece of paper. Restoring paper to B preserves its complete supporting stripes. The two sets stay disjoint and their union remains the drawing.
- **Compare candidates.** Try all four splits, once taking the most surrounded ink first and once in reading order. The first order breaks ties in reverse reading order to try the other direction. Keep the smallest B. If one cell suffices, stop because zero was already ruled out.

For a drawing with N cells, each trial checks at most N moves, each using a linear flood fill. The number of trials is bounded by eight. Time is O(N²) and extra space is O(N). The limit of 576 cells is deliberate.

**This is a heuristic.** Exhaustive checks against every disjoint two-sheet partition found the minimum B area for all 65,536 patterns on a 4 by 4 grid. That result does not generalize. The following 5 by 5 example needs only the square in row 3, column 2 on B. This implementation uses two.

```text
.###.
#...#
.###.
#.#..
.#...
```

## Reproduce the results

From the repository root with Node.js 24, run the following commands. Only the Node standard library is used.

```sh
node --test test/stencil.test.mjs
node test/benchmark.test.mjs
```

The [correctness tests](test/stencil.test.mjs) independently join adjacent paper squares with a disjoint-set forest, then check connectivity, coverage, overlap and input immutability. They include every square bitmap from 1 by 1 through 4 by 4 and 104 full-size examples. The [benchmark](test/benchmark.test.mjs) compares the total touch-up area in cells across two seeded sets. Lower is better.

| 64 drawings per set | Best alternating stripes | Reading order only | Both orders |
| --- | ---: | ---: | ---: |
| Random pixels | 9,159 | 2,618 | 2,018 |
| Overlapping frames | 4,080 | 354 | 297 |

The two-order method tried the same moves as reading order plus a density-based option. It improved 65 of 128 designs and tied on 63. It takes more computation. The benchmark reports local timings, which vary by machine. These samples measure area in the second pass. They say nothing about cutting time or material strength.

For the [browser tests](test/browser.test.html), serve a clean checkout locally and open [the test page](http://127.0.0.1:8317/test/browser.test.html).

```sh
python -m http.server 8317 --bind 127.0.0.1
```

The page runs 27 checks. It constructs test images, opens the actual app in a same-origin frame, re-rasterizes the SVG exports and checks print styling. It supplies files to the input and substitutes a counter for the print dialog. Stop the server with Ctrl+C.

The [official Sprint counter](https://codeolympics.com/winter-2026/sprint_count.py) reports **300 of 300 lines** in the single production file. Run it from the checkout with Python 3. The preview is a screenshot. Tests, documentation and preview assets supply no app functionality.

## Development and AI disclosure

OpenAI GPT-6 via Codex conceived the tool, designed the algorithms and interface, wrote the source, created the original pixel moth, developed and ran the tests, and prepared the documentation. The entrant authorized and directed the project. The implementation was built during the [official coding window](https://codeolympics.com/winter-2026/brief/).

Layered stencils have a history. Relevant background includes [Jain and colleagues on multi-layer stencils](https://www.sciencedirect.com/science/article/abs/pii/S0097849315000114) and [OVERPAINT](https://jdily.github.io/resource/stencil_art/Stencil_Generation_siga2022_tcom.pdf). Stencil Pair implements a small-grid, one-color method with two disjoint masks. No external libraries or third-party artwork are embedded.
