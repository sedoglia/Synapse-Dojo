/**
 * Crack the Code (Deductive Safe / Padlock)
 *
 * Design references (paradigms the game is inspired by; no effect of this game has been measured):
 * 1. Deductive reasoning with multiple constraints (Prado, Chadha, & Booth, 2011; Goel, 2007):
 *    combine conditional clues to rule out impossible hypotheses.
 * 2. Working-memory updating (Baddeley, 2000; Miyake et al., 2000):
 *    keep candidate digit sets up to date across clues instead of guessing.
 * 3. Insight / "Aha!" moment (Kounios & Beeman, 2014; Tik et al., 2018):
 *    the final discovery is meant to feel like a small moment of insight.
 * 4. Adaptive difficulty (Kaernbach, 1991; Wilson et al., 2019):
 *    keeps accuracy near ~80%, neither too easy nor too hard.
 */

import { h, flash, gameRandom, withSeed } from '../dom';
import { attemptsFor, cluesCountFor, codeLengthFor, generatePuzzle as makePuzzle } from '../trials';
import { sfx } from '../audio';
import { t } from '../i18n';
import type { Exercise } from './types';
import { burstConfetti } from '../screens/play';

// The lock itself (code, clues, attempts) is built in src/trials.ts, which the server uses to check a duel's lock.
export { attemptsFor, cluesCountFor, codeLengthFor, evaluateClue, solve, type Clue, type ClueType, type Puzzle } from '../trials';

const MAX_LEVEL = 8;

/**
 * Benchmark cracking time in seconds, scaled with deductive complexity (digits to resolve and clues to cross-reference):
 * the speed bonus reference and, three times over, the limit for a level-up crack.
 */
const benchmarkFor = (level: number): number => 14 + codeLengthFor(level) * 6 + cluesCountFor(level) * 2;

/**
 * A lock comes with four to seven clues, of one line or two depending on the language: when the game is taller than the
 * screen it gives up the hint, then the space around the keys, then the reminder of the rule (which the instructions have),
 * and last the words of the attempts left and the ticks, never the size of the text: it was chosen by who reads it.
 */
function fitScreen(stage: HTMLElement, btn: HTMLElement, labels: string[]) {
  const page = document.documentElement;
  // With every label the button will show: a wrong code must not push the keys off the screen.
  const tooTall = () =>
    labels.some((label) => {
      btn.textContent = label;
      return page.scrollHeight > window.innerHeight + 1;
    });
  const now = btn.textContent;
  for (const step of ['fit-1', 'fit-2', 'fit-3', 'fit-4']) {
    if (!tooTall()) break;
    stage.classList.add(step);
  }
  btn.textContent = now;
}

/** A uniquely solvable lock for the level, drawn from the game's source of chance (seeded in a duel). */
export const generatePuzzle = (level: number) => makePuzzle(level, gameRandom);

export const crackTheCode: Exercise = {
  id: 'crackTheCode',
  icon: '🔓',
  domain: 'reasoning',
  name: 'ex.crackTheCode.name',
  desc: 'ex.crackTheCode.desc',
  how: 'ex.crackTheCode.how',
  why: 'ex.crackTheCode.why',
  example: 'ex.crackTheCode.example',
  minutes: [1, 2],
  levels: { min: 1, max: MAX_LEVEL, start: 1 },
  levelLabel: (l) => `${codeLengthFor(l)} 🔢 · ${attemptsFor(l)} 🛡️ · ${cluesCountFor(l)} 💡`,

  async run(ctx) {
    const trials = ctx.count(1, 1, 1);
    const st = ctx.stair(trials, 1, MAX_LEVEL, { target: 0.8 });
    let solvedCount = 0;
    let attempts: { used: number; max: number; solved: boolean; secs: number; code: string; guesses: string[] } | undefined;

    for (let trial = 0; trial < trials; trial++) {
      ctx.progress(trial / trials, `${trial + 1}/${trials}`);
      ctx.stage.replaceChildren();

      const daily = ctx.daily;
      const lvl = daily ? daily.level : ctx.practice ? 1 : st.int;
      // The daily challenge draws its lock from the date, so every player gets the same one.
      const puzzle = daily ? withSeed(daily.seed, () => generatePuzzle(lvl)) : generatePuzzle(lvl);
      const codeLen = puzzle.length;

      // Scratchpad state for digits 0-9: 0 = neutral, 1 = eliminated, 2 = confirmed
      const digitState: number[] = new Array(10).fill(0);
      // Dimmed state for clues (user can mark completed clues)
      const clueDimmed: boolean[] = new Array(puzzle.clues.length).fill(false);

      // Current dial values for player's guess
      const dialValues: number[] = new Array(codeLen).fill(0);
      let focusedDial = 0;
      let triesLeft = ctx.practice ? 99 : attemptsFor(lvl);
      // Every code tried, in order: in a duel the server checks them against the lock it rebuilds from the seed.
      const guesses: string[] = [];
      const startedAt = performance.now();

      // Build Safe / Padlock UI
      ctx.stage.className = 'stage stage-crack-the-code';

      // 1. Padlock Header & Shackle
      const shackle = h('div', { class: 'ctc-shackle' });
      const lockBody = h('div', { class: 'ctc-lock-body' });
      const lockWrap = h('div', { class: 'ctc-lock-wrap' }, shackle, lockBody);

      // Dial elements
      const dialDisplays: HTMLElement[] = [];
      const dialColumns: HTMLElement[] = [];

      for (let i = 0; i < codeLen; i++) {
        const valEl = h('div', { class: 'ctc-dial-val' }, String(dialValues[i]));
        dialDisplays.push(valEl);

        const btnUp = h(
          'button',
          {
            type: 'button',
            class: 'ctc-dial-btn up',
            'aria-label': t('ex.crackTheCode.up'),
            onclick: (e: MouseEvent) => {
              e.stopPropagation();
              setDial(i, (dialValues[i] + 1) % 10);
            },
          },
          '▲',
        );

        const btnDown = h(
          'button',
          {
            type: 'button',
            class: 'ctc-dial-btn down',
            'aria-label': t('ex.crackTheCode.down'),
            onclick: (e: MouseEvent) => {
              e.stopPropagation();
              setDial(i, (dialValues[i] + 9) % 10);
            },
          },
          '▼',
        );

        const dialCol = h(
          'div',
          {
            class: `ctc-dial-col ${i === focusedDial ? 'focused' : ''}`,
            tabIndex: 0,
            onclick: () => {
              setFocused(i);
              setDial(i, (dialValues[i] + 1) % 10);
            },
          },
          btnUp,
          valEl,
          btnDown,
        );
        dialColumns.push(dialCol);
      }

      const dialsRow = h('div', { class: 'ctc-dials-row' }, ...dialColumns);

      // Tries indicator
      const triesText = h('span', { class: 'ctc-tries-text' });
      const triesShort = h('span', { class: 'ctc-tries-short', 'aria-hidden': 'true' });
      const triesEl = h('div', { class: 'ctc-tries-badge' }, triesText, triesShort);
      const showTries = () => {
        triesText.textContent = t('ex.crackTheCode.attempts', { n: triesLeft });
        triesShort.textContent = `🛡️ ${triesLeft}`;
      };
      showTries();

      // Unlock button
      let onUnlockAttempt: (() => void) | null = null;
      const unlockBtn = h(
        'button',
        {
          type: 'button',
          class: 'btn primary big ctc-unlock-btn',
          onclick: () => onUnlockAttempt?.(),
        },
        `🔓 ${t('ex.crackTheCode.unlock')}`,
      );

      lockBody.append(dialsRow, h('div', { class: 'ctc-lock-side' }, triesEl, unlockBtn));

      // 2. Clues List
      const clueRows: HTMLElement[] = [];
      const clueDigitEls: HTMLElement[][] = [];

      puzzle.clues.forEach((clue, clueIdx) => {
        const digitsEl = h('div', { class: 'ctc-clue-digits' });
        const digitRowEls: HTMLElement[] = [];

        clue.guess.forEach((d) => {
          const dSpan = h(
            'span',
            {
              class: 'ctc-clue-digit',
              title: t('ex.crackTheCode.scratchpadHint'),
              onclick: (e: MouseEvent) => {
                e.stopPropagation();
                toggleDigit(d);
              },
            },
            String(d),
          );
          digitRowEls.push(dSpan);
          digitsEl.append(dSpan);
        });
        clueDigitEls.push(digitRowEls);

        // Clue badge description text
        let clueText = '';
        let badgeKind = '';
        if (clue.type === 'none') {
          clueText = t('ex.crackTheCode.clueNone');
          badgeKind = 'badge-none';
        } else if (clue.type === 'well') {
          clueText = clue.count === 1 ? t('ex.crackTheCode.clueWellOne') : t('ex.crackTheCode.clueWellMulti', { n: clue.count });
          badgeKind = 'badge-well';
        } else {
          clueText = clue.count === 1 ? t('ex.crackTheCode.clueWrongOne') : t('ex.crackTheCode.clueWrongMulti', { n: clue.count });
          badgeKind = 'badge-wrong';
        }

        const badge = h('span', { class: `ctc-clue-badge ${badgeKind}` }, clueText);
        const checkIcon = h('span', { class: 'ctc-clue-check' }, '✓');

        const clueRow = h(
          'div',
          {
            class: 'ctc-clue-card',
            onclick: () => {
              clueDimmed[clueIdx] = !clueDimmed[clueIdx];
              sfx.tick();
              updateClueViews();
            },
          },
          digitsEl,
          badge,
          checkIcon,
        );
        clueRows.push(clueRow);
      });

      const cluesList = h('div', { class: 'ctc-clues-list' }, ...clueRows);

      // 3. Scratchpad Bar (0 to 9)
      const scratchChips: HTMLElement[] = [];
      for (let d = 0; d <= 9; d++) {
        const chip = h(
          'button',
          {
            type: 'button',
            class: 'ctc-scratch-chip',
            title: t('ex.crackTheCode.scratchpadHint'),
            onclick: () => toggleDigit(d),
          },
          String(d),
        );
        scratchChips.push(chip);
      }

      const scratchBar = h(
        'div',
        { class: 'ctc-scratch-wrap' },
        h(
          'div',
          { class: 'ctc-scratch-header' },
          h('span', { class: 'ctc-scratch-label' }, `📝 ${t('ex.crackTheCode.scratchpad')}`),
          h('span', { class: 'ctc-scratch-hint' }, t('ex.crackTheCode.scratchpadHint')),
        ),
        h('div', { class: 'ctc-scratch-bar' }, ...scratchChips),
      );

      const ruleBanner = h('div', { class: 'ctc-rule-banner' }, `💡 ${t('ex.crackTheCode.rule')}`);

      // Append all sections into the stage
      ctx.stage.append(lockWrap, ruleBanner, cluesList, scratchBar);
      fitScreen(ctx.stage, unlockBtn, [
        `🔓 ${t('ex.crackTheCode.unlock')}`,
        `❌ ${t('ex.crackTheCode.wrongCode')}`,
        `🔓 ${t('ex.crackTheCode.unlocked')}`,
      ]);

      // Helper UI functions
      function setDial(index: number, val: number) {
        dialValues[index] = val;
        dialDisplays[index].textContent = String(val);
        flash(dialDisplays[index], 'pop', 120);
        sfx.tick();
      }

      function setFocused(index: number) {
        focusedDial = index;
        dialColumns.forEach((col, i) => col.classList.toggle('focused', i === index));
      }

      function toggleDigit(d: number) {
        // Cycle: 0 (neutral) -> 1 (eliminated) -> 2 (confirmed) -> 0
        digitState[d] = (digitState[d] + 1) % 3;
        if (digitState[d] === 1) sfx.bad();
        else if (digitState[d] === 2) sfx.ok(1);
        else sfx.tick();
        updateScratchpadViews();
        updateClueViews();
      }

      function updateScratchpadViews() {
        scratchChips.forEach((chip, d) => {
          chip.classList.toggle('eliminated', digitState[d] === 1);
          chip.classList.toggle('confirmed', digitState[d] === 2);
        });
      }

      function updateClueViews() {
        clueRows.forEach((row, idx) => {
          row.classList.toggle('dimmed', clueDimmed[idx]);
        });
        clueDigitEls.forEach((rowEls, clueIdx) => {
          const guess = puzzle.clues[clueIdx].guess;
          rowEls.forEach((el, i) => {
            const d = guess[i];
            el.classList.toggle('eliminated', digitState[d] === 1);
            el.classList.toggle('confirmed', digitState[d] === 2);
          });
        });
      }

      // Initial view refresh
      updateScratchpadViews();
      updateClueViews();

      if (ctx.practice) {
        ctx.hint(t('ex.crackTheCode.scratchpadHint'));
      }

      // Wait for player to crack the code or run out of attempts
      const solved = await ctx.input<boolean>((done) => {
        let isDone = false;

        onUnlockAttempt = () => {
          if (isDone) return;

          // Check if current dials match solution
          const isCorrect = dialValues.every((v, i) => v === puzzle.solution[i]);
          guesses.push(dialValues.join(''));

          if (isCorrect) {
            isDone = true;
            shackle.classList.add('unlocked');
            unlockBtn.textContent = `🔓 ${t('ex.crackTheCode.unlocked')}`;
            burstConfetti(ctx.stage);
            sfx.clack();
            setTimeout(() => sfx.sparkle(), 180);
            done(true);
          } else {
            triesLeft--;
            showTries();
            unlockBtn.textContent = `❌ ${t('ex.crackTheCode.wrongCode')}`;
            flash(lockBody, 'bad', 400);
            sfx.bad();

            if (triesLeft <= 0) {
              isDone = true;
              // Reveal the correct code in dials
              puzzle.solution.forEach((v, i) => setDial(i, v));
              done(false);
            } else {
              setTimeout(() => {
                if (!isDone) {
                  unlockBtn.textContent = `🔓 ${t('ex.crackTheCode.unlock')}`;
                }
              }, 700);
            }
          }
        };

        // Keyboard navigation
        const onKeyDown = (e: KeyboardEvent) => {
          if (isDone) return;
          if (e.key >= '0' && e.key <= '9') {
            setDial(focusedDial, Number(e.key));
            setFocused((focusedDial + 1) % codeLen);
          } else if (e.key === 'ArrowLeft') {
            setFocused((focusedDial + codeLen - 1) % codeLen);
          } else if (e.key === 'ArrowRight') {
            setFocused((focusedDial + 1) % codeLen);
          } else if (e.key === 'ArrowUp') {
            setDial(focusedDial, (dialValues[focusedDial] + 1) % 10);
          } else if (e.key === 'ArrowDown') {
            setDial(focusedDial, (dialValues[focusedDial] + 9) % 10);
          } else if (e.key === 'Enter') {
            e.preventDefault(); // or it would also press the button clicked last, trying the code again
            onUnlockAttempt?.();
          } else if (e.key === 'Backspace') {
            setDial(focusedDial, 0);
            setFocused((focusedDial + codeLen - 1) % codeLen);
          }
        };

        window.addEventListener('keydown', onKeyDown);

        return () => {
          onUnlockAttempt = null;
          window.removeEventListener('keydown', onKeyDown);
        };
      });

      // A crack counts toward the next level only within a reasonable time for its digits and clues; a slow one still
      // sounds right and counts as solved.
      const secs = (performance.now() - startedAt) / 1000;
      const maxTries = attemptsFor(lvl);
      attempts = { used: maxTries - triesLeft + (solved ? 1 : 0), max: maxTries, solved, secs: Math.round(secs), code: puzzle.solution.join(''), guesses };
      const inTime = ctx.solvedInTime(secs, benchmarkFor(lvl));
      const ok = ctx.track(st, solved && inTime, {
        heard: solved,
        was: solved ? undefined : puzzle.solution.join(' '),
      });

      if (ok) {
        solvedCount++;
        flash(lockBody, 'good', 500);
        await ctx.wait(800);
      } else {
        flash(lockBody, 'bad', 500);
        await ctx.wait(1200);
      }
    }

    ctx.progress(1);
    const { score, timeBonus } = ctx.withTimeBonus(st.score(), benchmarkFor(st.threshold()));
    const detail = t('ex.crackTheCode.detail', { ok: solvedCount, n: trials, lvl: st.int });

    return {
      score,
      detail,
      level: st.next(),
      timeBonus,
      attempts,
    };
  },
};
