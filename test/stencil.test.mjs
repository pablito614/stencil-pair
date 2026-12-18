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

test("Every square bitmap up to 3 by 3, including empty and full", () => {
  for (let n = 1; n <= 3; n++) {
    for (let code = 0; code < 2 ** (n * n); code++) {
      const ink = new Set();
      for (let i = 0; i < n * n; i++) if (code & (1 << i)) ink.add(i);
      verify(ink, n);
    }
  }
});
