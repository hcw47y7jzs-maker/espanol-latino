// Tests des points, de la série de jours et du voyage.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { streak, week, level, trip, legLength, weekStart } from "../core/journey/game.js";

// 2026-12-28 est un lundi.
const D = (...l) => Object.fromEntries(l.map((k) => [k, 50]));

test("série : jours consécutifs, aujourd'hui pas encore fait", () => {
  assert.equal(streak({}, "2026-12-30"), 0);
  assert.equal(streak(D("2026-12-28", "2026-12-29"), "2026-12-30"), 2);
  assert.equal(streak(D("2026-12-28", "2026-12-29", "2026-12-30"), "2026-12-30"), 3);
});

test("série : deux repos par semaine permis, pas trois", () => {
  assert.equal(streak(D("2026-12-21", "2026-12-24", "2026-12-25"), "2026-12-26"), 3);
  assert.equal(streak(D("2026-12-21", "2026-12-25"), "2026-12-26"), 1);
  // deux repos en fin de semaine puis deux au début de la suivante : deux semaines différentes
  assert.equal(streak(D("2026-12-25", "2026-12-30"), "2026-12-30"), 2);
});

test("semaine affichée", () => {
  assert.equal(weekStart("2026-12-30"), "2026-12-28");
  assert.deepEqual(week(D("2026-12-28", "2026-12-30"), "2026-12-31").map((d) => d.state), ["done", "rest", "done", "todo", "future", "future", "future"]);
});

test("niveaux et voyage", () => {
  assert.deepEqual(level(0), { n: 1, have: 0, need: 300 });
  assert.equal(level(300).n, 2);
  assert.equal(level(700).n, 3);
  assert.equal(trip(0, 24).at, 0);
  assert.equal(trip(legLength(0), 24).at, 1);
  let all = 0;
  for (let k = 0; k < 23; k++) all += legLength(k);
  assert.equal(trip(all - 1, 24).at, 22);
  assert.equal(trip(all + 5000, 24).at, 23);
  assert.equal(trip(all, 24).next, null);
  console.log("points pour arriver à Salta :", all);
});

test("voyage : 24 villes en Argentine, quatre par niveau, arrivée à Salta, un mot du coin par ville", () => {
  const J = JSON.parse(readFileSync(new URL("../packs/es-419/journey.json", import.meta.url)));
  const X = JSON.parse(readFileSync(new URL("../packs/es-419/expressions.json", import.meta.url)));
  assert.equal(J.stops.length, 24);
  assert.equal(J.legs.length * 4, 24);
  assert.equal(J.stops[23].name, "Salta");
  for (const s of J.stops) assert.ok(X.items.some((x) => x.id === s.expr), s.name);
});
