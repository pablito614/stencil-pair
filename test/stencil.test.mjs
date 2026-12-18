// Standard library only. Load the exact pure functions the offline page ships.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const source = page.match(/<script id="splitter">([\s\S]*?)<\/script>/)[1];
const { split, islands } = vm.runInNewContext(source + "\n({split, islands})", { Uint8Array, Set, Array, Math });

// An independent oracle. Unite touching paper cells in a disjoint-set forest,
// joining each paper cell on the edge to one extra node representing the frame.
function pieces(cuts, n) {
  const rim = n * n;
  const parent = Array.from({ length: rim + 1 }, (_, i) => i);
  function root(i) {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  }
  let groups = rim - cuts.size;
  function join(i, j) {
    if (cuts.has(j)) return;
    const a = root(i), b = root(j);
    if (a !== b) {
      parent[a] = b;
      groups--;
    }
  }
  for (let i = 0; i < rim; i++) {
    if (cuts.has(i)) continue;
    const x = i % n, y = Math.floor(i / n);
    if (x === 0 || y === 0 || x === n - 1 || y === n - 1) join(i, rim);
    if (x) join(i, i - 1);
    if (y) join(i, i - n);
  }
  return groups;
}

function design(pattern) {
  const rows = pattern.split("/");
  assert(rows.every(row => row.length === rows.length && /^[#.]+$/.test(row)));
  const cells = new Set();
  Array.from(rows.join("")).forEach((c, i) => { if (c === "#") cells.add(i); });
  return [cells, rows.length];
}

function verify(input, n) {
  const original = new Set(input);
  const [a, b] = split(input, n);
  assert.deepEqual(input, original, "planning changed the drawing");
  assert.equal(islands(input, n), pieces(input, n), "disconnected pieces in input");
  assert.equal(pieces(a, n), 0, "paper A detached");
  assert.equal(pieces(b, n), 0, "paper B detached");
  assert.equal(a.size + b.size, input.size, "incorrect total opening area");
  assert.deepEqual(new Set([...a, ...b]), original, "painted pixels differ");
  assert.equal(b.size === 0, pieces(input, n) === 0, "unnecessary or missing second plate");
  return { a, b };
}

test("A ring needs exactly one touch-up square", () => {
  const [ring, n] = design("###/#.#/###");
  assert.equal(islands(ring, n), 1);
  const { a, b } = verify(ring, n);
  assert.equal(a.size, 7);
  assert.equal(b.size, 1);
  assert([1, 3, 5, 7].includes([...b][0]), "corner contact cannot support the center");
});

test("Diagonal contact leaves a loose center, an edge opening supports it", () => {
  const corner = design(".##/#.#/###");
  const side = design("#.#/#.#/###");
  assert.equal(islands(...corner), 1);
  assert.equal(islands(...side), 0);
  verify(...corner);
  verify(...side);
});

test("Two letters with separate counters", () => {
  const letters = design("......./......./###.###/#.#.#.#/###.###/......./.......");
  assert.equal(islands(...letters), 2);
  assert.equal(verify(...letters).b.size, 2);
});

test("Nested rings, extremely thin cuts and separated corners", () => {
  for (const pattern of [
    "#######/#.....#/#.###.#/#.#.#.#/#.###.#/#.....#/#######",
    "#...#/.#.#./..#../.#.#./#...#",
    "#####/..#../#####/..#../#####",
    "#.../..../..../...#"
  ]) verify(...design(pattern));
});

test("Input order is irrelevant, and edits to the returned masks cannot change the original", () => {
  const [ring, n] = design("###/#.#/###");
  const reverse = new Set([...ring].reverse());
  const forward = verify(ring, n);
  assert.deepEqual(forward, verify(reverse, n));
  forward.a.clear();
  forward.b.clear();
  assert.equal(ring.size, 8);
});

test("Every square bitmap up to 4 by 4, including empty and full", () => {
  for (let n = 1; n <= 4; n++) {
    for (let code = 0; code < 2 ** (n * n); code++) {
      const ink = new Set();
      for (let i = 0; i < n * n; i++) if (code & (1 << i)) ink.add(i);
      verify(ink, n);
    }
  }
});

test("Full-size drawings with hostile structure and border cases", () => {
  for (const shape of [
    () => false, () => true,
    (x, y) => (x + y) % 2 === 0,
    (x, y) => x !== 12 || y !== 12,
    (x, y) => x === 0 || y === 23 || x === 23 || y === 0,
    (x, y) => x % 5 < 2 || y % 7 < 2,
    (x, y) => Math.min(x, 23 - x, y, 23 - y) % 2 === 0,
    (x, y) => x !== 1 && y !== 5 && (x + y) % 3 !== 0
  ]) {
    const ink = new Set();
    for (let i = 0; i < 576; i++) if (shape(i % 24, Math.floor(i / 24))) ink.add(i);
    verify(ink, 24);
  }
});

test("Fresh deterministic scenes, including thick strokes and sparse noise", () => {
  let seed = 0x7ACD04F2;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2 ** 32;
  for (let scene = 0; scene < 96; scene++) {
    const design = new Set();
    if (scene % 2 === 0) {
      const density = random();
      for (let i = 0; i < 576; i++) if (random() < density) design.add(i);
    } else {
      // Random annuli sometimes intersect, cross the frame or enclose smaller holes.
      for (let k = 0; k < 5; k++) {
        const cx = 24 * random(), cy = 24 * random(), radius = 1 + 10 * random(), width = 0.5 + 3 * random();
        for (let i = 0; i < 576; i++) {
          const distance = Math.hypot(i % 24 - cx, Math.floor(i / 24) - cy);
          if (distance >= radius - width && distance < radius) design.add(i);
        }
      }
    }
    const { b } = verify(design, 24);
    const topRows = [...design].filter(i => Math.floor(i / 24) % 2 === 0).length;
    assert(b.size <= Math.min(topRows, design.size - topRows));
  }
});
test("A bridge near the edge where density alone needs two touch-up squares", () => {
  const example = design(".#../#.##/.#.#/.##.");
  assert.equal(verify(...example).b.size, 1);
});
test("Measure the gap from the exact minimum on every 4 by 4 drawing", t => {
  // Single-sheet feasibility for every possible subset, checked via the disjoint-set oracle.
  const area = new Uint8Array(65536), connected = new Uint8Array(65536);
  const cellsFor = mask => new Set(Array.from({length:16}, (_,i) => i).filter(i => mask & (1 << i)));
  for (let mask = 0; mask < 65536; mask++) {
    const cells = cellsFor(mask);
    area[mask] = cells.size;
    connected[mask] = Number(pieces(cells, 4) === 0);
  }
  let twoPass = 0, exact = 0, worst = 0;
  for (let mask = 0; mask < 65536; mask++) {
    if (connected[mask]) continue;
    twoPass++;
    let minimum = 16;
    // Enumerate every possible correction submask, with the remaining cuts in A.
    // A one-pixel candidate is already optimal because the unsplit sheet failed.
    for (let b = mask; b && minimum > 1; b = (b - 1) & mask) {
      if (area[b] < minimum && connected[b] && connected[mask ^ b]) minimum = area[b];
    }
    const proposed = split(cellsFor(mask), 4)[1].size;
    assert(proposed >= minimum);
    if (proposed === minimum) exact++;
    worst = Math.max(worst, proposed - minimum);
  }
  t.diagnostic(JSON.stringify({twoPass, exact, worst}));
  assert.equal(twoPass, 8976);
  assert.equal(exact, twoPass);
  assert.equal(worst, 0);
});
test("The greedy method can miss a one-cell solution on a larger grid", () => {
  const [target, n] = design(".###./#...#/.###./#.#../.#...");
  assert(pieces(target, n) > 0);
  const possible = new Set(target);
  possible.delete(11);
  assert.equal(pieces(possible, n), 0);
  assert.equal(pieces(new Set([11]), n), 0);
  // Track the cost on this instance. An improvement is welcome.
  assert(verify(target, n).b.size <= 2);
});
