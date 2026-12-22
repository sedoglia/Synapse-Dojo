import { cleanUp } from '../server/board';
import { sudokuCleanup } from '../server/sudoku';
import { dailyReminders, type PushEnv } from '../server/push';

/**
 * Two crons (wrangler.toml): every night the leaderboard's retention rules; every 5 minutes the optional daily
 * reminders of the Synapse Sudoku Dojo that fall due (server/push.ts). A failure shows up in the Worker's cron events and logs.
 */
export default {
  async scheduled(controller, env) {
    if (controller.cron === '*/5 * * * *') {
      console.log('Sudoku reminders sent:', await dailyReminders(env));
      return;
    }
    // Two separate parts: if the first fails, the second still deletes what is due. The run is then marked as failed.
    const errors: unknown[] = [];
    try {
      console.log('Leaderboard and duels cleanup, rows deleted:', JSON.stringify(await cleanUp(env.DB)));
    } catch (e) {
      console.error('Leaderboard and duels cleanup failed:', e);
      errors.push(e);
    }
    try {
      const sudoku = await env.DB.batch(sudokuCleanup(env.DB, Date.now()));
      console.log('Sudoku cleanup, rows deleted:', sudoku.reduce((n, r) => n + (r.meta.changes ?? 0), 0));
    } catch (e) {
      console.error('Sudoku cleanup failed:', e);
      errors.push(e);
    }
    if (errors.length) throw errors[0];
  },
} satisfies ExportedHandler<PushEnv>;
