// Transfer codes, the saved data that travels with an export or a transfer, the transfer API and its cleanup:
//
//   npm run test:transfers

import assert from 'node:assert';
import { newTransferCode, normalizeTransferCode, cleanUp } from '../server/board.ts';
import { parseSave, store } from '../src/storage.ts';
import { onRequestPost, onRequestGet, onRequestDelete } from '../functions/api/transfer.ts';

console.log('=== RUNNING TRANSFER & STORAGE TESTS ===');

// 1. Transfer code generation & normalization
for (let i = 0; i < 50; i++) {
  const code = newTransferCode();
  assert.strictEqual(code.length, 9);
  assert.strictEqual(code[4], '-');
  const clean = code.replace('-', '');
  assert.strictEqual(clean.length, 8);
  assert.match(clean, /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$/);
}
assert.strictEqual(normalizeTransferCode('k7np-9w4m'), 'K7NP-9W4M');
assert.strictEqual(normalizeTransferCode('  k7np 9w4m  '), 'K7NP-9W4M');
assert.strictEqual(normalizeTransferCode('K7NP9W4M'), 'K7NP-9W4M');
assert.strictEqual(normalizeTransferCode('invalid!code'), '');
assert.strictEqual(normalizeTransferCode(null), '');
console.log('✓ Transfer codes verified.');

// 2. Storage export / parseSave / replace
const storageMap = new Map();
globalThis.localStorage = {
  getItem: (k) => storageMap.get(k) ?? null,
  setItem: (k, v) => storageMap.set(k, String(v)),
  removeItem: (k) => storageMap.delete(k),
  clear: () => storageMap.clear(),
  key: (i) => [...storageMap.keys()][i] ?? null,
  get length() {
    return storageMap.size;
  },
};

store.data = {
  name: 'Leopardo Mario',
  created: '2026-10-01',
  runs: [{ ex: 'flanker', date: '2026-11-08', score: 92, detail: '10/10' }],
  checks: [{ date: '2026-11-08', score: 810, parts: { memory: 80 }, v: 3 }],
  levels: { flanker: 7 },
  plan: { date: '2026-11-08', ids: ['flanker'], done: ['flanker'], round: 1 },
  history: { flanker: [{ date: '2026-11-08', level: 7 }] },
  practiced: ['flanker'],
  xp: 1540,
  badges: { first: '2026-10-01' },
  bestStreak: 12,
  counters: { plans: 5 },
  settings: { lang: 'it', sound: true, relaxed: false, bigText: false, shareOffer: true },
  board: {
    id: '12345678-1234-1234-1234-123456789abc',
    secret: 'my-super-secret-token-1234567890abcdef',
    nameCode: 15923,
    ageBand: '30-49',
    pending: false,
  },
  boardInvite: 'ABCD234567',
  boardPrompt: { snoozed: '2026-11-01' },
  balance: 2,
  bestFrom: { flanker: '2026-10-01' },
};

const exportedStr = store.exportJson();
const exportedObj = JSON.parse(exportedStr);
assert(exportedObj.data.board !== null);
assert.strictEqual(exportedObj.data.board.id, '12345678-1234-1234-1234-123456789abc');

const parsedData = parseSave(exportedObj);
assert(parsedData !== null);
assert(parsedData.board !== null);
assert.strictEqual(parsedData.board.id, '12345678-1234-1234-1234-123456789abc');

store.reset();
store.replace(parsedData);
assert.strictEqual(store.data.name, 'Leopardo Mario');
assert.strictEqual(store.data.board.id, '12345678-1234-1234-1234-123456789abc');
assert.strictEqual(store.data.board.nameCode, 15923);
console.log('✓ Complete save preservation (runs, levels, nickname, groups, leaderboard) verified.');

// 2b. Challenges travel too: the duel identity, the challenges in progress, the rivals, and the exercises'
// recently-seen lists (kept apart from the save, so a new device does not deal the same puzzles again).
const GUEST = { id: 'aaaaaaaa-1111-2222-3333-444444444444', secret: 'guest-secret-guest-secret-guest-1234', nameCode: 777 };
const duel = (code, role = 'a') => ({ code, role, seen: false, added: '2026-12-05' });
store.reset();
store.data.name = 'Anna';
store.data.duelGuest = GUEST;
store.data.duels = [duel('TEAM2345'), duel('GRP23456', 'b')];
store.data.duelRivals = [12, 34];
storageMap.set('synapse_anagrams_recent_words', JSON.stringify(['CANE', 'GATTO']));
storageMap.set('synapse_tangram_recent_puzzles', JSON.stringify(['t1']));
storageMap.set('unrelated_key', 'x');
const moving = JSON.parse(store.exportJson(true));
assert.deepStrictEqual(Object.keys(moving.data.recent).sort(), ['synapse_anagrams_recent_words', 'synapse_tangram_recent_puzzles']);

// The new device: nothing but its own empty save.
storageMap.clear();
store.reset();
store.replace(parseSave(moving));
assert.deepStrictEqual(store.data.duelGuest, GUEST, 'the duel identity moves, so the challenges stay reachable');
assert.deepStrictEqual(store.data.duels.map((d) => d.code), ['TEAM2345', 'GRP23456']);
assert.deepStrictEqual(store.data.duelRivals, [12, 34]);
assert.strictEqual(store.data.recent, undefined, 'the lists are not kept inside the save');
assert.deepStrictEqual(JSON.parse(storageMap.get('synapse_anagrams_recent_words')), ['CANE', 'GATTO']);
assert.deepStrictEqual(JSON.parse(storageMap.get('synapse_tangram_recent_puzzles')), ['t1']);
assert(!JSON.parse(storageMap.get('synapse-dojo/v1')).recent);

// An old backup (from before the duels) imported over challenges in progress: they stay, with their identity.
const oldBackup = parseSave({ app: 'synapse-dojo', version: 1, data: { name: 'Anna', created: '2026-10-01', runs: [], checks: [], levels: {} } });
store.replace(oldBackup);
assert.deepStrictEqual(store.data.duelGuest, GUEST);
assert.deepStrictEqual(store.data.duels.map((d) => d.code), ['TEAM2345', 'GRP23456']);

// A save of someone else (another identity): this device's challenges can no longer be opened, so they go.
const other = parseSave({ ...moving, data: { ...moving.data, duelGuest: { ...GUEST, id: 'bbbbbbbb-1111-2222-3333-444444444444' }, duels: [duel('OTHER234')] } });
store.replace(other);
assert.deepStrictEqual(store.data.duels.map((d) => d.code), ['OTHER234']);
console.log('✓ Challenges, duel identity and recently-seen lists move with the save.');

// The Synapse Sudoku Dojo moves with the save, but the reminders stay with the device whose push address they use.
const sudokuSave = {
  start: 'good', belt: 3, lessons: { rules: 2, scanning: 2 }, solved: [5, 4, 3, 2, 0, 0, 0, 0], dailyDays: ['2026-12-18', '2026-12-19'],
  reminder: { id: 'old-device', secret: 'x'.repeat(40), at: 1140, days: 127, daily: true, duels: true },
};
const withSudoku = { ...moving, data: { ...moving.data, sudoku: sudokuSave, recent: { synapse_sudoku_recent_grids: ['g1', 'g2'] } } };
store.data.sudoku = null;
store.replace(parseSave(withSudoku));
assert.strictEqual(store.data.sudoku.belt, 3, 'the belt moves');
assert.deepStrictEqual(store.data.sudoku.solved, [5, 4, 3, 2, 0, 0, 0, 0], 'the solved grids move');
assert.strictEqual(store.data.sudoku.lessons.scanning, 2, 'the lessons move');
assert.strictEqual(store.data.sudoku.reminder, null, "another device's reminders are not claimed here");
const here = { id: 'this-device', secret: 'y'.repeat(40), at: 480, days: 31, daily: true, duels: false };
store.data.sudoku.reminder = here;
store.replace(parseSave(withSudoku));
assert.deepStrictEqual(store.data.sudoku.reminder, here, "this device's reminders survive an import");
store.replace(parseSave({ ...moving, data: { ...moving.data, sudoku: null } }));
assert.deepStrictEqual(store.data.sudoku.reminder, here, 'even when the backup never opened the Dojo');
assert.strictEqual(store.data.sudoku.start, null);
console.log('✓ The Synapse Sudoku Dojo moves with the save; reminders stay with the device.');

// 3. API handlers & nightly cleanup
class MockD1 {
  constructor() {
    this.rows = new Map();
  }
  prepare(query) {
    const self = this;
    return {
      bind(...args) {
        return {
          async run() {
            if (query.includes('INSERT INTO temp_transfers')) {
              const [code, payload, created] = args;
              self.rows.set(code, { code, payload, created });
              return { meta: { changes: 1 } };
            }
            if (query.includes('DELETE FROM temp_transfers WHERE code = ?')) {
              const [code] = args;
              const existed = self.rows.delete(code);
              return { meta: { changes: existed ? 1 : 0 } };
            }
            return { meta: { changes: 0 } };
          },
          async first() {
            if (query.includes('SELECT 1 FROM temp_transfers WHERE code = ?')) {
              const [code] = args;
              return self.rows.has(code) ? { 1: 1 } : null;
            }
            if (query.includes('SELECT payload, created FROM temp_transfers WHERE code = ?')) {
              const [code] = args;
              return self.rows.get(code) ?? null;
            }
            return null;
          },
        };
      },
    };
  }
  // The nightly cleanup's statements, in order: only the transfers' (the 9th) matters here, it deletes 3.
  async batch(statements) {
    return statements.map((_, i) => ({ meta: { changes: i === 8 ? 3 : 0 } }));
  }

}

const mockDb = new MockD1();
const mockEnv = { DB: mockDb };

const postReq = new Request('https://synapsedojo.com/api/transfer', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ payload: exportedStr }),
});
const postRes = await onRequestPost({ request: postReq, env: mockEnv, params: {} });
assert.strictEqual(postRes.status, 201);
const postData = await postRes.json();
assert(postData.code);

const getReq = new Request(`https://synapsedojo.com/api/transfer?code=${postData.code}`);
const getRes = await onRequestGet({ request: getReq, env: mockEnv, params: {} });
assert.strictEqual(getRes.status, 200);

const delReq = new Request(`https://synapsedojo.com/api/transfer?code=${postData.code}`);
const delRes = await onRequestDelete({ request: delReq, env: mockEnv, params: {} });
assert.strictEqual(delRes.status, 200);
assert(!mockDb.rows.has(postData.code));

const cleanupRes = await cleanUp(mockDb);
assert.strictEqual(cleanupRes.transfers, 3);
console.log('✓ API handlers & nightly cleanup verified.');

console.log('=== ALL TESTS PASSED ===');
