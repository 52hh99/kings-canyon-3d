#!/usr/bin/env node
'use strict';
/*
 * Headless simulation of the actual browser gameplay functions (not a second
 * combat implementation). Runs only trusted local repository snapshots.
 * Usage: node tests/simulate_difficulty.cjs --source src/gameplay/Gameplay.js
 *          --games 1000 --seed 20261213 --out /tmp/difficulty
 */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');

const opts = { source: path.join(__dirname, '../src/gameplay/Gameplay.js'), games: 1000, seed: 20261213, out: './difficulty-output' };
for (let i = 2; i < process.argv.length; i += 2) {
  const key = process.argv[i].replace(/^--/, '');
  if (!Object.hasOwn(opts, key) || process.argv[i + 1] == null) throw new Error('Unknown or missing option: ' + process.argv[i]);
  opts[key] = key === 'games' || key === 'seed' ? Number(process.argv[i + 1]) : process.argv[i + 1];
}
assert(Number.isSafeInteger(opts.games) && opts.games > 0);
assert(Number.isInteger(opts.seed) && opts.seed >= 0 && opts.seed <= 0xffffffff);
const source = fs.readFileSync(opts.source, 'utf8');
const injection = /\}\)\(\);\s*$/;
assert.match(source, injection, 'Expected Gameplay.js IIFE; update harness if entry point changed');
const script = new vm.Script(source.replace(injection, `
  globalThis.simHooks = { bosses, hitBoss, bossTick, battleTick, getHp: () => playerHp,
    getGold: () => gold, resetMinion, getKills: () => kills, getBreaks: () => breaks };
})();`), { filename: 'Gameplay.js' });
const roads = fs.readFileSync(path.join(__dirname, '../src/world/Roads.js'), 'utf8');
const roadsEnd = roads.indexOf('/* 兵线地面');
assert(roadsEnd > 0);
const roadLogic = new vm.Script(roads.slice(0, roadsEnd), { filename: 'Roads.logic.js' });
const DT = 50, START = 10000, TRANSFER = 4000, LIMIT = 60000;
const BOSS_ORDER = ['baojun', 'zhuzai'];
const PROFILES = {
  novice: { min: 1.30, max: 2.65, hit: 0.76, pause: 0.05, pauseExtra: 2.6 },
  regular: { min: 0.80, max: 2.15, hit: 0.86, pause: 0.035, pauseExtra: 2.1 },
  expert: { min: 0.32, max: 0.95, hit: 0.97, pause: 0.01, pauseExtra: 1.0 },
};

function rng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function mixSeed(seed, key) {
  let h = seed >>> 0;
  for (const ch of String(key)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h;
}

class Vec {
  constructor(x = 0, y = 0, z = 0) { this.set(x, y, z); }
  set(x, y, z = 0) { this.x = x; this.y = y; this.z = z; return this; }
  copy(v) { return this.set(v.x, v.y, v.z); }
  distanceTo(v) { return Math.hypot(this.x - v.x, this.y - v.y, this.z - v.z); }
  lerpVectors(a, b, t) { return this.set(a.x + (b.x - a.x)*t, a.y + (b.y - a.y)*t); }
  // Keep damage text on-screen in the stub so its RNG consumption matches the normal case.
  project() { this.z = 0; return this; }
  setScalar(v) { return this.set(v, v, v); }
}
class Geometry { dispose() {} }
class Material { dispose() {} }
class Mesh {
  constructor(geometry, material) {
    this.geometry = geometry;
    this.material = material;
    this.position = new Vec();
    this.scale = new Vec(1, 1, 1);
    this.rotation = {};
    this.userData = {};
  }
}
const noop = () => {};
function el() {
  return { style: {}, classList: { add: noop, remove: noop, toggle: noop }, addEventListener: noop,
    setAttribute: noop, appendChild: noop, remove: noop, textContent: '' };
}
function game(seed, withLanes = false) {
  let now = START;
  const els = new Map();
  const math = Object.create(Math);
  math.random = rng(seed);
  const pits = [new Vec(-46, -46), new Vec(46, 46)];
  const minions = [];
  if (withLanes) {
    for (const lane of ['top', 'mid', 'bottom']) {
      for (const team of ['blue', 'red']) {
        for (let slot = 0; slot < 3; slot++) minions.push({ lane, team, g: new Mesh(), sprMat: {} });
      }
    }
  }
  const ctx = vm.createContext({
    Math: math, performance: { now: () => now }, requestAnimationFrame: noop,
    clearTimeout: noop, setTimeout: noop, world: { add: noop, remove: noop }, terrainH: () => 0,
    camera: {}, PIT_ZHUZAI: pits[0], PIT_BAOJUN: pits[1], minions, REDUCED: false,
    animIdles: pits.map(pit => {
      const g = new Mesh();
      g.parent = { position: new Vec(pit.x, 0, pit.y) };
      return { g };
    }),
    THREE: { Mesh, Vector2: Vec, Vector3: Vec, Raycaster: class {}, CylinderGeometry: Geometry,
      TorusGeometry: Geometry, MeshBasicMaterial: Material },
    window: { innerWidth: 390, innerHeight: 844 }, renderer: { domElement: el() },
    document: { getElementById: id => { if (!els.has(id)) els.set(id, el()); return els.get(id); },
      createElement: el }
  });
  if (withLanes) roadLogic.runInContext(ctx);
  script.runInContext(ctx);
  const hooks = ctx.simHooks;
  assert.equal(hooks.bosses.length, 2);
  return { ...hooks, minions, advance: () => { now += DT; return now; }, now: () => now };
}

function one(profile, name, index, pairSeed) {
  const g = game(mixSeed(pairSeed, 'combat'));
  let deaths = 0, gold = 0, stage = 0, endReason = 'win';
  const results = {};
  for (const key of BOSS_ORDER) {
    const boss = g.bosses.find(b => b.key === key);
    const pRng = rng(mixSeed(pairSeed, key + '-inputs'));
    const started = g.now(), playerHpStart = g.getHp();
    let next = started, attempts = 0, hits = 0, counters = 0, disengages = 0;
    let result = 'timeout', firstCounterSeconds = null;
    while (g.now() - started < LIMIT) {
      const now = g.advance();
      if (now >= next) {
        attempts++;
        if (pRng() < profile.hit) { hits++; g.hitBoss(boss); }
        const pause = pRng() < profile.pause ? profile.pauseExtra : 0;
        next = now + (profile.min + pRng() * (profile.max - profile.min) + pause) * 1000;
        if (!boss.alive) { result = 'win'; break; }
      }
      const hp = g.getHp(), engaged = boss.engaged, lastAtk = boss.lastAtkAt;
      g.bossTick(DT / 1000);
      if (boss.lastAtkAt !== lastAtk) {
        counters++;
        if (firstCounterSeconds === null) firstCounterSeconds = (now - started) / 1000;
      }
      if (g.getHp() > hp && hp > 0 && !boss.engaged) { deaths++; result = 'death'; break; }
      if (engaged && !boss.engaged) disengages++;
    }
    gold = g.getGold();
    results[key] = { result, seconds: (g.now() - started) / 1000, player_hp_start: playerHpStart, player_hp_after_stage: g.getHp(),
      attempts, hits, counters, first_counter_s: firstCounterSeconds, disengages, boss_hp_after_stage: boss.hp };
    if (result !== 'win') { endReason = result; break; }
    stage++;
    if (stage === 1) for (let t = 0; t < TRANSFER / DT; t++) { g.advance(); g.bossTick(DT / 1000); }
  }
  return { profile: name, game: index, seed: pairSeed, duration_s: (g.now() - START) / 1000,
    deaths, towers_destroyed: null, tower_progress: 'N/A', boss_progress: stage, result: endReason, gold, stages: results };
}
function laneProbe(seed) {
  const g = game(seed, true), slots = {};
  for (const m of g.minions) {
    const k = m.team + '-' + m.lane;
    g.resetMinion(m, slots[k] || 0);
    slots[k] = (slots[k] || 0) + 1;
  }
  for (let i = 0; i < 120000 / DT; i++) {
    const time = g.advance();
    g.battleTick(DT / 1000, (time - START) / 1000);
  }
  return { seconds: 120, minions: g.minions.length, kills: g.getKills(), breakthroughs: g.getBreaks(),
    towers_destroyed: null, winner: null };
}
const avg = xs => xs.length ? +(xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(3) : null;
const pct = (n, d) => d ? +(n * 100 / d).toFixed(2) : null;
function quantile(xs, q) { return xs.length ? xs.slice().sort((a,b) => a-b)[Math.ceil(xs.length*q)-1] : null; }
function summarize(rows) {
  const stages = {};
  for (const key of BOSS_ORDER) {
    const ss = rows.map(r => r.stages[key]).filter(Boolean);
    const wins = ss.filter(s => s.result === 'win');
    const deaths = ss.filter(s => s.result === 'death').length;
    stages[key] = { reached: ss.length, wins: wins.length, deaths, timeouts: ss.length - wins.length - deaths,
      win_pct: pct(wins.length, ss.length), avg_counters: avg(ss.map(s => s.counters)),
      median_s: quantile(ss.map(s => s.seconds), .5), median_start_hp: quantile(ss.map(s => s.player_hp_start), .5),
      median_first_counter_s: quantile(ss.map(s => s.first_counter_s).filter(s => s !== null), .5),
      median_winner_hp_after_stage: quantile(wins.map(s => s.player_hp_after_stage), .5),
      avg_disengages: avg(ss.map(s => s.disengages)) };
  }
  const wins = rows.filter(r => r.result === 'win').length;
  return { games: rows.length, wins, win_pct: pct(wins, rows.length),
    deaths: rows.reduce((n,r) => n+r.deaths,0), median_duration_s: quantile(rows.map(r=>r.duration_s),.5),
    p90_duration_s: quantile(rows.map(r=>r.duration_s),.9), mean_bosses: avg(rows.map(r=>r.boss_progress)),
    mean_gold: avg(rows.map(r=>r.gold)), stages };
}
fs.mkdirSync(opts.out, { recursive: true });
const all = [];
const profiles = {};
for (const [name, profile] of Object.entries(PROFILES)) {
  const rows = [];
  for (let n = 0; n < opts.games; n++) rows.push(one(profile, name, n+1, mixSeed(opts.seed, name + ':' + n)));
  all.push(...rows);
  profiles[name] = summarize(rows);
}
const summary = { roads_sha256: crypto.createHash('sha256').update(roads).digest('hex'),
  source_sha256: crypto.createHash('sha256').update(source).digest('hex'),
  seed: opts.seed, games_per_profile: opts.games, dt_ms: DT, transfer_ms: TRANSFER,
  limit_per_boss_ms: LIMIT, policies: PROFILES, profiles, lane_probe: laneProbe(opts.seed) };
fs.writeFileSync(path.join(opts.out, 'games.jsonl'), all.map(r=>JSON.stringify(r)).join('\n')+'\n');
fs.writeFileSync(path.join(opts.out, 'summary.json'), JSON.stringify(summary,null,2)+'\n');
console.log(JSON.stringify(summary,null,2));
