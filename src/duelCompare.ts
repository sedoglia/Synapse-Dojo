/**
 * Who won a duel's game, without anything of the app around it: shared by the app (src/duel.ts) and the server
 * (server/duelPoints.ts, for the private rivalries), so both always agree on the winner.
 */
export interface Comparable {
  m: string;
  ok: number;
  n: number;
  ms: number;
}

/** Who did better: 1 if `a`, -1 if `b`, 0 for a draw. */
export function compareScores(a: Comparable, b: Comparable): number {
  const sign = (v: number) => (v > 0 ? 1 : v < 0 ? -1 : 0);
  if (a.ok !== b.ok) return sign(a.ok - b.ok);
  // A game given up (no answers at all) loses to one played, even played badly.
  if ((a.n === 0) !== (b.n === 0)) return a.n === 0 ? -1 : 1;
  if (a.m === 'lock' && a.n !== b.n) return sign(b.n - a.n);
  // Same right answers: fewer mistakes wins (in these games the number of answers is not fixed).
  if (a.m === 'solve' && a.n !== b.n) return sign(b.n - a.n);
  // With no right answer there is no time to compare (in the puzzles it would only add up the timers that ran out).
  if ((a.m === 'trials' || a.m === 'solve') && a.ok === 0) return 0;
  // A time of 0 means no right answer was timed (only held back in Go/No-Go): it never beats a measured time.
  if (a.m === 'trials' && (a.ms === 0 || b.ms === 0)) return a.ms === b.ms ? 0 : a.ms === 0 ? -1 : 1;
  return sign(b.ms - a.ms);
}

/** Games won by each side in a duel or series: [mine, theirs] from the point of view of `me`. */
export function tally(me: Comparable[], them: Comparable[]): { mine: number; theirs: number; per: number[] } {
  const per = me.map((s, i) => (them[i] ? compareScores(s, them[i]) : 0));
  return { mine: per.filter((v) => v > 0).length, theirs: per.filter((v) => v < 0).length, per };
}
