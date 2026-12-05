import { h, flash, gameRandom } from '../dom';
import { CHECK_TRIALS, dotsRatio, dotsTrial, type Dot } from '../trials';
import { t } from '../i18n';
import { onKeys } from '../widgets';
import type { Exercise } from './types';

/** Draws a cloud laid out by dotsTrial (src/trials.ts, which the server replays to check a duel's answers). */
function renderDotCloud(dots: Dot[]): HTMLElement {
  const box = h('div', { class: 'dot-cloud' });
  for (const d of dots) {
    box.append(
      h('div', {
        class: 'dot-item',
        style: { top: `${d.top}%`, left: `${d.left}%`, width: `${d.size}px`, height: `${d.size}px` },
      }),
    );
  }
  return box;
}

export const dots: Exercise = {
  id: 'dots',
  icon: '🔴',
  domain: 'language',
  name: 'ex.dots.name',
  desc: 'ex.dots.desc',
  how: 'ex.dots.how',
  why: 'ex.dots.why',
  example: 'ex.dots.example',
  minutes: [1, 2],
  levels: { min: 1, max: 12, start: 2 },
  levelLabel: (l) => `${(dotsRatio(l) * 100).toFixed(0)}%`,

  async run(ctx) {
    const trials = ctx.count(20, CHECK_TRIALS.dots, 4);
    const st = ctx.stair(trials, 1, 12);

    const hint = h('div', { class: 'dots-hint' }, t('ex.dots.hint'));
    const container = h('div', { class: 'dots-container' });
    const leftBox = h('div', { class: 'dots-side left' });
    const rightBox = h('div', { class: 'dots-side right' });
    container.append(leftBox, rightBox);

    let onSelect: ((side: 'left' | 'right') => void) | null = null;
    const btnLeft = h('button', { class: 'btn dots-btn', onPointerdown: () => onSelect?.('left') }, `👈 ${t('ex.dots.left')}`);
    const btnRight = h('button', { class: 'btn dots-btn', onPointerdown: () => onSelect?.('right') }, `${t('ex.dots.right')} 👉`);
    const controls = h('div', { class: 'dots-controls' }, btnLeft, btnRight);

    ctx.stage.append(hint, container, controls);

    onKeys(ctx, {
      ArrowLeft: () => onSelect?.('left'),
      ArrowRight: () => onSelect?.('right'),
    });

    let correct = 0;

    for (let i = 0; i < trials; i++) {
      ctx.progress(i / trials, `${i + 1}/${trials}`);

      leftBox.replaceChildren();
      rightBox.replaceChildren();
      controls.classList.add('hidden');
      hint.textContent = t('ex.dots.hint');

      const trial = dotsTrial(gameRandom, st.level);
      await ctx.wait(trial.delay);
      const { more: moreSide, leftCount, rightCount } = trial;

      leftBox.append(renderDotCloud(trial.left));
      rightBox.append(renderDotCloud(trial.right));
      flash(container, 'pop', 150);

      // Comfortable display time: 1500ms at start, 2200ms in practice
      const displayMs = (ctx.mode === 'practice' ? 2200 : Math.max(800, Math.round(1500 - (st.level - 1) * 70))) * ctx.pace;
      await ctx.wait(displayMs);

      // Mask dots and prompt response
      leftBox.replaceChildren(h('div', { class: 'dot-mask' }, '?'));
      rightBox.replaceChildren(h('div', { class: 'dot-mask' }, '?'));
      controls.classList.remove('hidden');

      const chosen = await ctx.input<'left' | 'right'>((done) => {
        onSelect = done;
        return () => (onSelect = null);
      });

      const ok = ctx.track(st, chosen === moreSide, {
        was: `${leftCount} vs ${rightCount}`,
        ans: chosen,
      });

      if (ok) {
        correct++;
        flash(chosen === 'left' ? btnLeft : btnRight, 'good', 250);
      } else {
        flash(chosen === 'left' ? btnLeft : btnRight, 'bad', 400);
      }

      leftBox.textContent = String(leftCount);
      rightBox.textContent = String(rightCount);
      await ctx.wait(ok ? 350 : 800);
    }
    ctx.progress(1);

    const { score, timeBonus } = ctx.withTimeBonus(st.score(), 1.8);
    return {
      score,
      detail: t('ex.dots.detail', { ok: correct, n: trials }),
      level: st.next(),
      timeBonus,
    };
  },
};
