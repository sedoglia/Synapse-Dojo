// Simulations of the anonymous count of people who trained in the last 24 hours (functions/api/ping.ts,
// functions/api/stats.ts, src/community.ts, migrations 0014 and 0015), with the real handlers on an in-memory SQLite
// database that has all the migrations applied, and a simulated clock:
//
//   npm run test:community
//
// 1. Steady state: devices in several time zones train at their own pace for weeks; every hour the total is read
//    and checked against what really happened.
// 2. The switch from 168 hours to 24 (0.45.0): the app that signalled once every 168 hours, then the new one.
// 3. Many devices behind one network address: the limits per network.
// 4. Nightly cleanup, the rule for when a device signals, migration 0015 alone, the saved field.
import assert from 'node:assert';
import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

// ---- Simulated clock: the handlers read Date.now() and new Date() ----
const RealDate = Date;
let clock = RealDate.UTC(2026, 10, 2); // Monday 2 November 2026, 00:00 UTC
globalThis.Date = class extends RealDate {
  constructor(...args) {
    if (args.length === 0) super(clock);
    else super(...args);
  }
  static now() {
    return clock;
  }
};
globalThis.caches = { default: { match: async () => undefined, put: async () => {} } };
const storageMap = new Map();
globalThis.localStorage = {
  getItem: (k) => storageMap.get(k) ?? null,
  setItem: (k, v) => storageMap.set(k, String(v)),
  removeItem: (k) => storageMap.delete(k),
};

const { onRequestPost: ping } = await import('../functions/api/ping.ts');
const { onRequestGet: stats } = await import('../functions/api/stats.ts');
const { cleanUp } = await import('../server/board.ts');
const { communityDue, COMMUNITY_EVERY_MS, returnStep, activeStep, weekOf } = await import('../src/community.ts');
const { parseSave, store } = await import('../src/storage.ts');

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const WINDOW = 24;
/** The window and the interval between signals before 0.45.0. */
const OLD_WINDOW = 168;

// ---- A D1 database on node:sqlite, as much of the API as the handlers use ----
const MIGRATIONS = new URL('../migrations/', import.meta.url);
function newDb() {
  const sqlite = new DatabaseSync(':memory:');
  for (const file of readdirSync(MIGRATIONS).filter((f) => f.endsWith('.sql')).sort()) {
    sqlite.exec(readFileSync(new URL(file, MIGRATIONS), 'utf8'));
  }
  const exec = (sql, args) => {
    const st = sqlite.prepare(sql);
    const params = args.map((a) => (typeof a === 'boolean' ? Number(a) : a));
    if (st.columns().length > 0) return { results: st.all(...params), success: true, meta: { changes: 0 } };
    const r = st.run(...params);
    return { results: [], success: true, meta: { changes: Number(r.changes) } };
  };
  const statement = (sql, args = []) => ({
    sql,
    args,
    bind: (...a) => statement(sql, a),
    run: async () => exec(sql, args),
    all: async () => exec(sql, args),
    first: async () => exec(sql, args).results[0] ?? null,
  });
  return {
    sqlite,
    prepare: (sql) => statement(sql),
    batch: async (list) => list.map((s) => exec(s.sql, s.args)),
    exec: async (sql) => sqlite.exec(sql),
    q: (sql, ...args) => sqlite.prepare(sql).all(...args),
  };
}

const sleep0 = () => undefined;
const localDate = (ms, offsetMin) => new RealDate(ms + offsetMin * 60_000).toISOString().slice(0, 10);
const bucket = (ms) => Math.floor(ms / HOUR);

async function sendPing(db, ip, date) {
  const request = new Request('https://synapsedojo.com/api/ping', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': ip },
    body: JSON.stringify({ date }),
  });
  const res = await ping({ request, env: { DB: db, TURNSTILE_SECRET: 'test' }, waitUntil: sleep0 });
  return res.status;
}

async function readPeople(db, date) {
  const request = new Request(`https://synapsedojo.com/api/stats?date=${date}`);
  const res = await stats({ request, env: { DB: db }, waitUntil: sleep0 });
  assert.strictEqual(res.status, 200);
  return (await res.json()).people;
}

// A small deterministic random generator, so a failure can be replayed.
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Offsets from UTC in minutes, with Italy weighted most, from UTC−12 to UTC+14.
const ZONES = [60, 60, 60, 60, 60, 0, 120, -300, -480, 330, 540, 600, -720, 840, -180, 480];
const KINDS = [
  { name: 'daily', p: 0.9, weight: 3 },
  { name: 'regular', p: 0.5, weight: 3 },
  { name: 'weekly', p: 0.15, weight: 2 },
  { name: 'sameHourDaily', p: 0, weight: 1 }, // every day at the same time ± a few minutes: the 24-hour edge
];

/** Activity times of a population over `days` days from `start`, sorted. */
function population(rand, count, start, days, { from = 0 } = {}) {
  const events = [];
  const devices = [];
  const totalWeight = KINDS.reduce((s, k) => s + k.weight, 0);
  for (let id = 0; id < count; id++) {
    let pickK = rand() * totalWeight;
    const kind = KINDS.find((k) => (pickK -= k.weight) < 0) ?? KINDS[0];
    const zone = ZONES[Math.floor(rand() * ZONES.length)];
    const hour = 7 + rand() * 16; // preferred local hour, 7–23
    const loyal = rand() < 0.3;
    const join = loyal ? 0 : Math.floor(rand() * days);
    const leave = loyal ? days : Math.min(days, join + Math.ceil(-Math.log(1 - rand()) * 20));
    const device = { id, kind: kind.name, zone, ip: `10.${id >> 8}.${id & 255}.1`, lastDay: null, lastAt: null };
    devices.push(device);
    const localMidnight = (d) => start + d * DAY - zone * 60_000;
    if (kind.name === 'sameHourDaily') {
      const first = localMidnight(join) + hour * HOUR;
      for (let t = first; t < start + leave * DAY; t += DAY + (rand() - 0.5) * 20 * 60_000) events.push({ t, device });
      continue;
    }
    for (let d = Math.max(join, from); d < leave; d++) {
      if (rand() >= kind.p) continue;
      const sessions = rand() < 0.2 ? 2 : 1;
      for (let s = 0; s < sessions; s++) {
        const h = Math.min(23.9, Math.max(0, hour + (rand() - 0.5) * 4 + s * 3));
        events.push({ t: localMidnight(d) + h * HOUR, device });
      }
    }
  }
  events.sort((a, b) => a.t - b.t);
  return { events, devices };
}

/** The app at an activity: the real rule, then the real handler; the state is saved only on success, as the app does. */
async function activity(db, device, t, log) {
  clock = t;
  const today = localDate(t, device.zone);
  if (!communityDue(device.lastDay, device.lastAt, today, t)) return;
  const status = await sendPing(db, device.ip, today);
  if (status !== 204) throw new Error(`ping answered ${status}`);
  device.lastDay = today;
  device.lastAt = t;
  log.push({ t, id: device.id });
}

/** The app from 0.41.0 to 0.44: one signal every 168 hours, the same handler. */
async function oldActivity(db, device, t, log) {
  clock = t;
  if (device.lastAt && t - device.lastAt < OLD_WINDOW * HOUR) return;
  const today = localDate(t, device.zone);
  if ((await sendPing(db, device.ip, today)) !== 204) throw new Error('ping refused');
  device.lastDay = today;
  device.lastAt = t;
  log.push({ t, id: device.id });
}

const summary = [];
const pct = (x) => `${(100 * x).toFixed(1)}%`;

// =====================================================================================================================
// 1. Steady state
// =====================================================================================================================
{
  const db = newDb();
  const rand = rng(42);
  const start = clock;
  const DAYS = 42;
  const { events, devices } = population(rand, 1500, start, DAYS);
  const log = [];
  const activityLog = []; // every activity, for "who really trained in the last 24 hours"
  let e = 0;
  let prevNew = null;
  const drops = { new: [] };
  let minCoverage = 1;
  let sumCoverage = 0;
  let hours = 0;
  for (let h = bucket(start); h < bucket(start + DAYS * DAY); h++) {
    const end = (h + 1) * HOUR - 1;
    while (e < events.length && events[e].t <= end) {
      const { t, device } = events[e++];
      await activity(db, device, t, log);
      activityLog.push({ t, id: device.id });
    }
    clock = end;
    const people = await readPeople(db, localDate(end, 60));
    // What the server should have: the signals of the last 24 clock hours, at most one per device.
    const inWindow = log.filter((p) => bucket(p.t) > h - WINDOW);
    const perDevice = new Map();
    for (const p of inWindow) perDevice.set(p.id, (perDevice.get(p.id) ?? 0) + 1);
    assert.strictEqual(people, inWindow.length, `hour ${h}: the server sum differs from the signals sent`);
    assert(
      [...perDevice.values()].every((n) => n === 1),
      `hour ${h}: a device counted twice`,
    );
    const trained = new Set(activityLog.filter((a) => a.t > end - WINDOW * HOUR).map((a) => a.id));
    for (const id of perDevice.keys()) assert(trained.has(id) || log.some((p) => p.id === id && p.t > end - (WINDOW + 1) * HOUR), `hour ${h}: device ${id} counted without training`);
    assert(people <= trained.size + 0, `hour ${h}: more people (${people}) than trained (${trained.size})`);
    // Measured after the first 2 weeks, when the population is steady.
    if (h >= bucket(start + 14 * DAY)) {
      const coverage = trained.size ? people / trained.size : 1;
      minCoverage = Math.min(minCoverage, coverage);
      sumCoverage += coverage;
      hours++;
      if (prevNew !== null) drops.new.push((prevNew - people) / prevNew);
      prevNew = people;
    }
  }
  const worst = (a) => Math.max(...a);
  const big = (a) => a.filter((d) => d > 0.05).length;
  console.log('1. Steady state: 1500 devices, 42 days, 16 time zones, read every hour');
  console.log(`   no device counted twice, the server sum always equals the signals sent: ok`);
  console.log(`   total / people who really trained in the last 24 h: mean ${pct(sumCoverage / hours)}, min ${pct(minCoverage)}`);
  console.log(`   worst drop from one hour to the next: ${pct(worst(drops.new))}; hours with a drop over 5%: ${big(drops.new)} of ${drops.new.length}`);
  assert(worst(drops.new) < 0.1, 'the hourly count drops by more than 10% in an hour');
  // A device signals again only 24 hours after the last time: one that trains every day a little earlier is skipped
  // that day. The count never exceeds the truth, and stays near three quarters of it.
  assert(sumCoverage / hours > 0.65, 'the count covers too few of the people who trained');
  summary.push('steady state');

  // 4a. Nightly cleanup on the same data: deletes only what is out of the window, the total doesn't change.
  const before = await readPeople(db, localDate(clock, 60));
  const hoursBefore = db.q('SELECT COUNT(*) AS n FROM community_hours')[0].n;
  const removed = await cleanUp(db, new Date(clock));
  const after = await readPeople(db, localDate(clock, 60));
  const oldest = db.q('SELECT MIN(hour) AS h FROM community_hours')[0].h;
  assert.strictEqual(after, before, 'the cleanup changed the total');
  assert(oldest >= bucket(clock - 14 * DAY), 'hours older than 14 days left');
  assert(removed.pings > 0 && db.q('SELECT COUNT(*) AS n FROM community_hours')[0].n < hoursBefore);
  console.log(`4a. Nightly cleanup: ${removed.pings} rows deleted (days and hours), total unchanged: ok`);
  summary.push('cleanup');
}

// =====================================================================================================================
// 2. The switch: 3 weeks of the app that signalled every 168 hours, then the new app and server at 09:00 UTC
// =====================================================================================================================
{
  const db = newDb();
  const rand = rng(7);
  clock = RealDate.UTC(2026, 10, 2);
  const start = clock;
  const DAYS = 28;
  const SWITCH = start + 21 * DAY + 9 * HOUR;
  const { events } = population(rand, 1500, start, DAYS);
  const log = []; // real signal times, old and new
  const activityLog = [];
  let e = 0;
  while (events[e].t < SWITCH) {
    const { t, device } = events[e++];
    await oldActivity(db, device, t, log);
    activityLog.push({ t, id: device.id });
  }
  // After: the new app on every device, the server summing 24 hours.
  const coverageAt = [];
  for (let h = bucket(SWITCH); h < bucket(start + DAYS * DAY); h++) {
    const end = (h + 1) * HOUR - 1;
    while (e < events.length && events[e].t <= end) {
      const { t, device } = events[e++];
      await activity(db, device, t, log);
      activityLog.push({ t, id: device.id });
    }
    clock = end;
    const people = await readPeople(db, localDate(end, 60));
    const inWindow = log.filter((p) => bucket(p.t) > h - WINDOW);
    const ids = new Set(inWindow.map((p) => p.id));
    assert.strictEqual(ids.size, inWindow.length, `hour ${h}: a device counted twice after the switch`);
    assert.strictEqual(people, inWindow.length, `hour ${h}: the server sum differs from the signals sent`);
    const trained = new Set(activityLog.filter((a) => a.t > end - WINDOW * HOUR).map((a) => a.id));
    coverageAt.push(trained.size ? people / trained.size : 1);
  }
  const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
  console.log('2. The switch: 3 weeks of the 168-hour app, then the 24-hour app and server at 09:00 UTC');
  console.log(`   never a device counted twice, the sum always equals the signals: ok`);
  console.log(`   total / people who trained in the last 24 h: at the switch ${pct(coverageAt[0])}, after 6 h ${pct(coverageAt[6])}, after 12 h ${pct(coverageAt[12])}, after 24 h ${pct(coverageAt[24])}, from day 2 on mean ${pct(mean(coverageAt.slice(24)))}`);
  assert(mean(coverageAt.slice(24)) > 0.65, 'the count stays low after the first day');
  summary.push('switch');
}

// =====================================================================================================================
// 3. One network address for many devices: a care home, a school, a carrier's shared address
// =====================================================================================================================
{
  const db = newDb();
  clock = RealDate.UTC(2026, 11, 1, 18);
  const devices = Array.from({ length: 150 }, (_, id) => ({ id, zone: 60, ip: '203.0.113.7', lastDay: null, lastAt: null }));
  const log = [];
  // 50 at 19:00–19:30, 50 at 19:30–20:00, 50 the next hour.
  for (const [i, d] of devices.entries()) await activity(db, d, RealDate.UTC(2026, 11, 1, 18) + i * 36_000, log);
  const people = await readPeople(db, '2026-12-01');
  const daysN = db.q('SELECT SUM(n) AS n FROM community_days')[0].n;
  const hoursN = db.q('SELECT SUM(n) AS n FROM community_hours')[0].n;
  assert.strictEqual(hoursN, daysN, 'the hours count signals the network limits refused');
  assert.strictEqual(people, 60, 'one network adds at most 60 a day');
  console.log('3. 150 devices on one address in 2 hours: counted 60 (30 an hour, 60 a day), hours = days: ok');
  console.log(`   the other ${log.length - people} were answered 204 and wait 24 h: not counted today (by design)`);
  summary.push('network limits');
}

// =====================================================================================================================
// 4. The rule, migration 0015 alone, the saved field
// =====================================================================================================================
{
  const t = RealDate.UTC(2026, 11, 10, 9, 30);
  // Never two signals of one device in the window: one 24 hours after the other falls 24 buckets later.
  const r = rng(3);
  for (let i = 0; i < 100_000; i++) {
    const t1 = t + r() * 30 * DAY;
    const t2 = t1 + COMMUNITY_EVERY_MS + r() * 3 * HOUR;
    assert(bucket(t2) - bucket(t1) >= WINDOW);
  }
  assert.strictEqual(communityDue(null, null, '2026-12-10', t), true);
  assert.strictEqual(communityDue('2026-12-03', t - COMMUNITY_EVERY_MS + 1, '2026-12-10', t), false, '1 ms early');
  assert.strictEqual(communityDue('2026-12-03', t - COMMUNITY_EVERY_MS, '2026-12-10', t), true, 'exactly 24 h');
  assert.strictEqual(communityDue('2026-12-03', t - 7 * DAY, '2026-12-10', t), true, 'a signal of the 168-hour app');
  assert.strictEqual(communityDue('2026-12-10', t + HOUR, '2026-12-10', t), true, 'clock set back');
  assert.strictEqual(communityDue('2026-12-09', null, '2026-12-10', t), false, 'day only, 1 day');
  assert.strictEqual(communityDue('2026-12-08', null, '2026-12-10', t), true, 'day only, 2 days');
  assert.strictEqual(communityDue('2026-12-12', null, '2026-12-10', t), true, 'old app, day in the future');
  console.log('4b. Rule for when to signal (24 h, day only 2 days, clock set back) and 100,000 random pairs: ok');

  // 0015 at different times of the day: the rows it moves keep their sum, none ends up after now.
  for (const at of [0.5, 9, 11.99, 23.5]) {
    const db = newDb();
    const now = RealDate.UTC(2026, 11, 10) + at * HOUR;
    const day0 = bucket(RealDate.UTC(2026, 11, 10));
    db.sqlite.exec(`INSERT INTO community_hours (hour, n) VALUES (${day0 - 48 + 12}, 61), (${day0 - 24 + 12}, 7), (${day0 + 12}, 19)`);
    db.sqlite.exec(`INSERT INTO community_hours (hour, n) VALUES (${bucket(now)}, 2) ON CONFLICT (hour) DO UPDATE SET n = n + 2`);
    const m15 = readFileSync(new URL('0015_community_hours_spread.sql', MIGRATIONS), 'utf8');
    db.sqlite.exec(m15.replaceAll('unixepoch()', `${Math.floor(now / 1000)}`));
    assert.strictEqual(db.q('SELECT SUM(n) AS n FROM community_hours')[0].n, 89, `0015 at ${at} h changed the total`);
    assert.strictEqual(db.q('SELECT COUNT(*) AS n FROM community_hours WHERE hour > ?', bucket(now))[0].n, 0, `0015 at ${at} h: future rows`);
    assert.strictEqual(db.q("SELECT COUNT(*) AS n FROM sqlite_master WHERE name = 'community_seed'")[0].n, 0);
  }
  console.log('4c. Migration 0015 at 00:30, 09:00, 11:59 and 23:30: total kept, nothing after now, helper table gone: ok');

  // The time of the last signal travels with a save and an invalid one is dropped.
  const base = JSON.parse(store.exportJson()).data;
  assert.strictEqual(parseSave({ ...base, communityAt: t }).communityAt, t);
  for (const bad of ['x', -1, 0, Number.NaN, null, Infinity]) assert.strictEqual(parseSave({ ...base, communityAt: bad }).communityAt, null);
  console.log('4d. Saved field communityAt: kept in a save, invalid values dropped: ok');
  summary.push('rule', 'migration 0015', 'saved field');
}

// ---- 5. Who comes back: when a device is counted as new, and as back ----
{
  const first = '2026-12-29';
  const mark = { first, where: 'app' };
  const old = { old: true };
  assert.deepStrictEqual(returnStep(null, 1, first, 'app'), { send: 'new_app', keep: mark });
  assert.deepStrictEqual(returnStep(null, 2, first, 'web'), { send: null, keep: old }, 'it had already trained: not new, never followed');
  const at = (day, m = mark) => returnStep(m, 5, day, 'web');
  assert.deepStrictEqual(at('2026-12-30'), { send: null, keep: null }, 'the first week: nothing');
  assert.deepStrictEqual(at('2027-01-04'), { send: null, keep: null }, 'day 6');
  assert.deepStrictEqual(at('2027-01-05'), { send: 'back_app_7', keep: old }, 'day 7, under where it started');
  assert.deepStrictEqual(at('2027-01-11'), { send: 'back_app_13', keep: old }, 'day 13');
  assert.deepStrictEqual(at('2027-01-12'), { send: null, keep: old }, 'too late');
  assert.deepStrictEqual(at('2027-01-05', old), { send: null, keep: null }, 'once only');
  assert.deepStrictEqual(at('2026-12-01'), { send: null, keep: null }, 'a clock set back');
  console.log('5. Who comes back: new on the first day, back once from day 7 to day 13: ok');
  summary.push('returns');
}

// ---- 6. The devices in use each week: once for each action, new in the first week only ----
{
  assert.strictEqual(weekOf(Date.parse('2026-12-28T00:00:00Z')), '2026-12-28', 'Monday');
  assert.strictEqual(weekOf(Date.parse('2027-01-03T23:59:59Z')), '2026-12-28', 'Sunday, across the year');
  assert.strictEqual(weekOf(Date.parse('2027-01-04T00:00:00Z')), '2027-01-04');
  const w = '2026-12-28';
  assert.strictEqual(activeStep({ first: w }, 'open', w, 'app'), 'open_app_new');
  assert.strictEqual(activeStep({ first: w, open: w }, 'open', w, 'app'), null, 'once a week');
  assert.strictEqual(activeStep({ first: w, open: w }, 'play', w, 'app'), 'play_app_new', 'training apart');
  assert.strictEqual(activeStep({ first: w, open: w }, 'open', '2027-01-04', 'web'), 'open_web_back', 'the next week');
  assert.strictEqual(activeStep({ first: '' }, 'open', w, 'web'), 'open_web_back', 'used before this count');
  console.log('6. Devices in use: opening and training once a week each, new only in the first: ok');
  summary.push('devices in use');
}

console.log(`=== ALL COMMUNITY TESTS PASSED (${summary.join(', ')}) ===`);
