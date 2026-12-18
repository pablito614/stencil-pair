// Ablation test. The production file never imports this test.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { performance } from "node:perf_hooks";
import vm from "node:vm";

const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const source = page.match(/<script id="splitter">([\s\S]*?)<\/script>/)[1];
const sorted = "[dense, scan]";
assert(source.includes(sorted), "Update the comparison when the ordering rule changes");

function compile(text) {
  return vm.runInNewContext(text + "\n({split, islands})", { Set, Array, Uint8Array, Math });
}
const reference = compile(source.replace(sorted, "[scan]"));
const actual = compile(source);

function samples(seed, strokes) {
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  const result = [];
  for (let i = 0; i < 64; i++) {
    const shape = new Set();
    if (strokes) {
      for (let r = 0; r < 4; r++) {
        const x = Math.floor(12 * rnd()), y = Math.floor(12 * rnd());
        const w = 4 + Math.floor(9 * rnd()), h = 4 + Math.floor(9 * rnd());
        const stroke = 1 + Math.floor(3 * rnd());
        for (let u = 0; u < w; u++) for (let v = 0; v < h; v++) {
          if (Math.min(u, v, w - 1 - u, h - 1 - v) < stroke) shape.add((y + v) * 24 + x + u);
        }
      }
    } else {
      const density = rnd() * 0.75 + 0.15;
      for (let j = 0; j < 576; j++) if (rnd() < density) shape.add(j);
    }
    result.push(shape);
  }
  return result;
}

function compare(set, scenes) {
  let baseline = 0, prior = 0, proposed = 0, better = 0, worse = 0, singleUnsafe = 0;
  const times = [];
  for (const shape of scenes) {
    const rows = [...shape].filter(i => Math.floor(i / 24) % 2 === 0).length;
    const columns = [...shape].filter(i => i % 2 === 0).length;
    const needsSplit = actual.islands(shape, 24) > 0;
    singleUnsafe += Number(needsSplit);
    const striped = needsSplit ? Math.min(rows, columns, shape.size - rows, shape.size - columns) : 0;
    const plain = reference.split(shape, 24)[1].size;
    const t = performance.now();
    const [a, b] = actual.split(shape, 24);
    times.push(performance.now() - t);
    assert.equal(actual.islands(a, 24) + actual.islands(b, 24), 0);
    assert.deepEqual(new Set([...a, ...b]), shape);
    assert.equal(a.size + b.size, shape.size);
    assert(b.size <= plain && plain <= striped);
    baseline += striped;
    prior += plain;
    proposed += b.size;
    better += Number(b.size < plain);
    worse += Number(b.size > plain);
  }
  times.sort((a, b) => a - b);
  const p95ms = Number(times[Math.ceil(times.length * 0.95) - 1].toFixed(2));
  return { set, designs: scenes.length, singleUnsafe, baseline, prior, proposed,
           better, equal: scenes.length - better - worse, worse, p95ms };
}

const report = [
  compare("random pixels", samples(0xc595abf0, false)),
  compare("overlapping frames", samples(0x9d7c2ed6, true))
];
console.log(JSON.stringify(report, null, 2));
