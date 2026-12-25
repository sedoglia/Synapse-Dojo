// The API's unexpected errors of the last 30 days, newest first (server/apiErrors.ts):
//
//   node scripts/api-errors.mjs          # the production database (wrangler d1 execute --remote)
//   node scripts/api-errors.mjs --local  # the local one
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const where = process.argv.includes('--local') ? '--local' : '--remote';
const WRANGLER = fileURLToPath(new URL('../node_modules/wrangler/bin/wrangler.js', import.meta.url));
const command = 'SELECT at, method, route, ms, message FROM api_errors ORDER BY at DESC LIMIT 200';
const out = execFileSync(process.execPath, [WRANGLER, 'd1', 'execute', 'synapse-board', where, '--json', '--command', command], { encoding: 'utf8' });
const rows = JSON.parse(out.slice(out.search(/^\[/m)))[0].results;
console.log(rows.length ? `${rows.length} errors (times in UTC)\n` : 'No errors recorded.');
for (const r of rows) console.log(`${new Date(r.at).toISOString().slice(0, 19).replace('T', ' ')}  ${r.method} ${r.route}  ${r.ms} ms\n    ${r.message}`);
