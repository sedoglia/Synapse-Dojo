/**
 * The sudoku board: grid, number pad, notes, undo, and the hint that teaches in three steps (where to look, which
 * technique, the cells). The game in progress lives in the save and is written at every move, so leaving and coming
 * back finds it as it was.
 */
import { h } from '../dom';
import { sfx, haptic } from '../audio';
import { store } from '../storage';
import { t, meta } from '../i18n';
import { onBack, render } from '../ui';
import { clock } from '../daily';
import { bit, digitsOf, geometry, parse, baseCandidates, type Geometry } from '../sudoku/grid';
import { cageOf, decodeCages, DIAGONALS, extraUnits, variantPeers, type Variant } from '../sudoku/variants';
import { makeState, nextStep, type Step } from '../sudoku/solver';
import { lessonText, lessonsLoaded } from '../sudoku/lessons';
import { loadLessons } from '../sudoku/lessonsLoad';
import type { Aids } from '../sudoku/bank';
import type { SudokuGameSave } from '../sudoku/save';
import { showLookDialog } from './look';

export interface SudokuResult {
  secs: number;
  hints: number;
  errors: number;
  filled: boolean;
  /** Time on the clock in ms, the final grid and the order the cells were filled (challenges, daily board). */
  ms: number;
  grid: string;
  seq: number[][];
}

/** A game's variant, from its save ("x", or "k" + the encoded cages). */
export function variantOf(code: string | undefined): Variant | null {
  if (!code) return null;
  if (code === 'x') return { kind: 'x' };
  if (code.startsWith('k')) {
    const cages = decodeCages(code.slice(1));
    return cages ? { kind: 'killer', cages } : null;
  }
  return null;
}

export interface PlayOpts {
  title: string;
  aids: Aids;
  onDone: (r: SudokuResult) => void;
  onQuit: () => void;
  /** Gives the grid up for good (asked first there): a small button under the number pad. */
  discard?: { label: string; run: () => void };
  /** A line above the grid (the technique being practised, the exam's grid number…). */
  note?: string;
  /** Challenges: mistakes and hints cost time, said on the hint button. */
  penalties?: boolean;
}

interface Snapshot {
  values: number[];
  notes: number[];
  elim: number[];
}

/** Italian articles before 1 and 8 ("l'8", not "il 8"), the only language whose lessons need it. */
export function fillDigit(text: string, digits: number[]): string {
  const out = text.replaceAll('{d}', digits.join(', '));
  if (meta().speech !== 'it-IT') return out;
  return out.replace(/\b([Ii])l ([18])\b/g, (_, i: string, d: string) => `${i === 'I' ? 'L' : 'l'}'${d}`).replace(/\bsul ([18])\b/g, "sull'$1");
}

export function unitName(g: Geometry, u: number): string {
  const n = g.n;
  if (u < n) return t('sudoku.unitRow', { n: u + 1 });
  if (u < 2 * n) return t('sudoku.unitCol', { n: u - n + 1 });
  return t('sudoku.unitBox', { n: u - 2 * n + 1 });
}

/**
 * The grid element alone, used by the game and by the lessons: `paint` redraws it from values and candidates, with
 * optional highlights.
 */
export interface GridView {
  el: HTMLElement;
  cells: HTMLButtonElement[];
  paint: (p: Paint) => void;
}

export interface Paint {
  values: number[];
  givens: boolean[];
  /** Candidates shown in each empty cell. */
  notes: number[];
  sel?: number;
  /** Cells shown as wrong. */
  wrong?: Set<number>;
  /** Highlights of a hint or a lesson. */
  units?: number[];
  pattern?: number[];
  patternDigits?: number[];
  elim?: { cell: number; digit: number }[];
  place?: { cell: number; digit: number }[];
  /** Highlight peers and equal digits of the selected cell. */
  peers?: boolean;
  /** Colours painted by the player. */
  colors?: number[];
}

export function gridView(g: Geometry, onTap?: (i: number) => void, variant: Variant | null = null): GridView {
  const cells: HTMLButtonElement[] = [];
  const place = (i: number) => `${t('sudoku.unitRow', { n: Math.floor(i / g.n) + 1 })}, ${t('sudoku.unitCol', { n: (i % g.n) + 1 })}`;
  let row: HTMLElement | null = null;
  const el = h('div', { class: `sdk-grid sdk-${g.n}${variant ? ` sdk-v-${variant.kind}` : ''}`, role: 'grid', 'aria-label': t('sudoku.title'), style: { gridTemplateColumns: `repeat(${g.n}, 1fr)` } });
  const sees = variant ? variantPeers(g, variant).map((ps) => new Set(ps)) : null;
  const cage = cageOf(variant);
  const diag = new Set(variant?.kind === 'x' ? DIAGONALS.flat() : []);
  for (let i = 0; i < g.cells; i++) {
    const r = Math.floor(i / g.n);
    const c = i % g.n;
    const cls = ['sdk-cell'];
    if ((c + 1) % g.bc === 0 && c < g.n - 1) cls.push('bx-r');
    if ((r + 1) % g.br === 0 && r < g.n - 1) cls.push('bx-b');
    const b = h('button', { class: cls.join(' '), type: 'button', role: 'gridcell', 'aria-label': place(i) });
    if (onTap) b.addEventListener('click', () => onTap(i));
    if (diag.has(i)) b.classList.add('diag');
    if (variant?.kind === 'killer') {
      // Cage outlines: a dashed edge wherever the next cell is in another cage; the sum in the cage's first cell.
      const k = cage[i];
      const edge = (j: number, ok: boolean) => !ok || cage[j] !== k;
      const ck = ['cage'];
      if (edge(i - g.n, r > 0)) ck.push('ct');
      if (edge(i + g.n, r < g.n - 1)) ck.push('cb');
      if (edge(i - 1, c > 0)) ck.push('cl');
      if (edge(i + 1, c < g.n - 1)) ck.push('cr');
      b.append(h('span', { class: ck.join(' '), 'aria-hidden': 'true' }));
      const cg = variant.cages![k];
      if (cg && cg.cells[0] === i) b.dataset.sum = String(cg.sum);
    }
    cells.push(b);
    // Rows only for screen readers: the layout does not see them (display: contents).
    if (c === 0) el.append((row = h('div', { class: 'sdk-row', role: 'row' })));
    row!.append(b);
  }
  // The cage outline lives in a span of its own: redrawing a cell keeps it.
  const keep = (b: HTMLElement) => [...b.querySelectorAll(':scope > .cage')];
  const noteCols = g.n === 9 ? 3 : g.n === 6 ? 3 : 2;
  const paint = (p: Paint) => {
    const selVal = p.sel !== undefined ? p.values[p.sel] : 0;
    const unitCells = new Set((p.units ?? []).flatMap((u) => g.units[u]));
    const pattern = new Set(p.pattern ?? []);
    for (let i = 0; i < g.cells; i++) {
      const b = cells[i];
      const v = p.values[i];
      const cl = b.classList;
      cl.toggle('given', p.givens[i]);
      cl.toggle('sel', p.sel === i);
      cl.toggle('peer', !!p.peers && p.sel !== undefined && p.sel !== i && (sees ? sees[p.sel].has(i) : !!g.sees[p.sel][i]));
      cl.toggle('painted', !!p.colors?.[i]);
      if (p.colors?.[i]) b.dataset.color = String(p.colors[i]);
      else delete b.dataset.color;
      cl.toggle('same', !!p.peers && selVal > 0 && v === selVal && p.sel !== i);
      cl.toggle('wrong', !!p.wrong?.has(i));
      cl.toggle('unit', unitCells.has(i));
      cl.toggle('pattern', pattern.has(i));
      // What a screen reader says of the cell: where it is, what it holds, and whether it is wrong.
      const said = v ? [String(v), p.givens[i] ? t('sudoku.cellGiven') : '', p.wrong?.has(i) ? t('sudoku.cellWrong') : ''] : [t('sudoku.cellEmpty'), p.notes[i] ? `${t('sudoku.notes')}: ${digitsOf(p.notes[i]).join(' ')}` : ''];
      b.setAttribute('aria-label', [place(i), ...said].filter(Boolean).join(', '));
      b.setAttribute('aria-selected', String(p.sel === i));
      // One stop for the Tab key, then the arrows: not 81 stops before the keypad.
      if (p.sel !== undefined && p.sel >= 0) b.setAttribute('tabindex', p.sel === i ? '0' : '-1');
      const placeHere = p.place?.find((x) => x.cell === i);
      cl.toggle('placing', !!placeHere);
      if (v) {
        b.replaceChildren(...keep(b), h('span', { class: 'sdk-val' }, String(v)));
        continue;
      }
      if (placeHere) {
        b.replaceChildren(...keep(b), h('span', { class: 'sdk-val sdk-ghost' }, String(placeHere.digit)));
        continue;
      }
      const m = p.notes[i];
      if (!m) {
        b.replaceChildren(...keep(b));
        continue;
      }
      const notes = h('span', { class: 'sdk-notes', style: { gridTemplateColumns: `repeat(${noteCols}, 1fr)` } });
      for (let d = 1; d <= g.n; d++) {
        const on = (m & bit(d)) !== 0;
        const cls = ['sdk-note'];
        if (on && p.elim?.some((x) => x.cell === i && x.digit === d)) cls.push('elim');
        else if (on && pattern.has(i) && p.patternDigits?.includes(d)) cls.push('hot');
        if (on && selVal === d && p.peers) cls.push('same');
        notes.append(h('span', { class: cls.join(' ') }, on ? String(d) : ''));
      }
      b.replaceChildren(...keep(b), notes);
    }
  };
  return { el, cells, paint };
}

export function playSudoku(game: SudokuGameSave, opts: PlayOpts) {
  const g = geometry(game.puzzle.length === 16 ? 4 : game.puzzle.length === 36 ? 6 : 9);
  const givens = parse(game.puzzle).map((v) => v > 0);
  const sol = parse(game.solution);
  let values = parse(game.values);
  let sel: number | undefined = givens.findIndex((x) => !x);
  let notesMode = false;
  // The hint names the technique in the player's language: a game can start from a link, not only from the Dojo.
  const lessonLang = store.data.settings.lang;
  if (!lessonsLoaded(lessonLang)) void loadLessons(lessonLang).then(() => hint && paintHint());
  let colorMode = false;
  let wrongShown = new Set<number>();
  let finished = false;
  const undo: Snapshot[] = [];
  const redo: Snapshot[] = [];
  const variant = variantOf(game.variant);
  const peers = variantPeers(g, variant);
  game.ms ??= game.secs * 1000;
  game.seq ??= [];
  game.colors ??= new Array(g.cells).fill(0);
  /** Candidates from the digits placed, with the variant's extra units. */
  const cands = (vals: readonly number[]) => {
    if (!variant) return baseCandidates(g, vals);
    return vals.map((v, i) => {
      if (v) return 0;
      let m = g.all;
      for (const j of peers[i]) if (vals[j]) m &= ~bit(vals[j]);
      return m;
    });
  };
  /** A right digit placed for the first time: the reveal of a challenge replays these in order. */
  const noteRight = (i: number) => {
    if (!game.seq!.some((x) => x[0] === i)) game.seq!.push([i, Math.round(game.ms! / 100)]);
  };
  let hint: { level: number; step: Step | null; wrong: number | null } | null = null;
  const elimSet = () => new Set(game.elim);

  const save = () => {
    game.values = values.map((v) => String(v)).join('');
    store.save();
  };
  const state = (): Snapshot => ({ values: [...values], notes: [...game.notes], elim: [...game.elim] });
  const snapshot = () => {
    undo.push(state());
    if (undo.length > 150) undo.shift();
    redo.length = 0;
  };
  /** Candidates as shown: written by hand, or every possible digit minus the ones struck out. */
  const shownNotes = (): number[] => {
    if (game.manual) return game.notes.map((m, i) => (values[i] ? 0 : m));
    const base = cands(values);
    const el = elimSet();
    return base.map((m, i) => {
      let x = m;
      for (const d of digitsOf(m)) if (el.has(i * 16 + d)) x &= ~bit(d);
      return x;
    });
  };
  const wrongCells = () => new Set(values.map((v, i) => (v && !givens[i] && v !== sol[i] ? i : -1)).filter((i) => i >= 0));

  // ---------- view ----------
  const grid = gridView(
    g,
    (i) => {
      sel = i;
      if (hint && hint.level < 3) hint = null;
      paint();
    },
    variant,
  );
  const timer = h('span', { class: 'sdk-timer' }, clock(game.secs));
  const errorsChip = h('span', { class: 'sdk-errors' });
  const hintBox = h('div', { class: 'sdk-hint', hidden: true, 'aria-live': 'polite' });
  const status = h('p', { class: 'sdk-status', role: 'status', hidden: true });
  const pad = h('div', { class: `sdk-pad sdk-pad-${g.n}` });
  const padBtns: HTMLButtonElement[] = [];
  for (let d = 1; d <= g.n; d++) {
    const b = h('button', { class: 'sdk-key', type: 'button', onClick: () => press(d) }, h('b', {}, String(d)), h('small', {}, ''));
    padBtns.push(b);
    pad.append(b);
  }
  const notesBtn = h('button', { class: 'sdk-tool', type: 'button', 'aria-pressed': 'false', onClick: () => ((notesMode = !notesMode), paint()) }, '✏️', h('small', {}, t('sudoku.notes')));
  // In the free place of the keypad, as big as a digit: it is used nearly as often.
  const eraseBtn = h('button', { class: 'sdk-key sdk-erase', type: 'button', onClick: () => erase() }, h('b', { 'aria-hidden': 'true' }, '⌫'), h('small', {}, t('sudoku.erase')));
  const undoBtn = h('button', { class: 'sdk-tool', type: 'button', onClick: () => doUndo() }, '↶', h('small', {}, t('sudoku.undo')));
  const redoBtn = h('button', { class: 'sdk-tool', type: 'button', onClick: () => doRedo() }, '↷', h('small', {}, t('sudoku.redo')));
  const hintBtn = h('button', { class: 'sdk-tool', type: 'button', onClick: () => askHint() }, '💡', h('small', {}, opts.penalties ? t('sudoku.hintCost') : t('sudoku.hint')));
  // Colours for experts: from the blue belt, and in the variants.
  const colorBtn =
    game.belt >= 4 || variant
      ? h('button', { class: 'sdk-tool', type: 'button', 'aria-pressed': 'false', onClick: () => ((colorMode = !colorMode), (notesMode = false), paint()) }, '🎨', h('small', {}, t('sudoku.colors')))
      : null;
  const autoBtn = opts.aids.fillNotes
    ? h('button', { class: 'sdk-tool', type: 'button', onClick: () => toggleAuto() }, '✨', h('small', {}, t('sudoku.autoNotes')))
    : null;
  const checkBtn = opts.aids.check && !opts.aids.instantErrors
    ? h('button', { class: 'sdk-tool', type: 'button', onClick: () => check() }, '✔', h('small', {}, t('sudoku.check')))
    : null;
  const tools = h('div', { class: 'sdk-tools' }, undoBtn, redoBtn, notesBtn, colorBtn, autoBtn, checkBtn, hintBtn);
  // Their name alone: a screen reader would also read the picture («pencil, Notes»).
  for (const b of [...tools.children, eraseBtn]) b.setAttribute('aria-label', b.querySelector('small')!.textContent!);

  pad.append(eraseBtn);
  /** What just happened, for who cannot see the grid change. */
  const spoken = h('p', { class: 'sr-only', role: 'status' });
  const say = (text: string) => (spoken.textContent = text);
  const repaintSize = () => view.classList.toggle('sdk-big', !!store.data.sudoku?.big);
  const openLook = () => showLookDialog(repaintSize);
  const lookBtn = h('button', { class: 'icon-btn sdk-look', type: 'button', 'aria-label': t('look.title'), title: t('look.title'), onClick: openLook }, 'Aa');
  // Over the first grid, once: who needs bigger numbers or a darker screen should not have to look for them.
  const offered = store.data.sudoku?.lookOffered ?? true;
  if (store.data.sudoku) store.data.sudoku.lookOffered = true;
  const offer = offered
    ? null
    : h(
        'div',
        { class: 'sdk-look-offer' },
        h('button', { class: 'sdk-look-open', type: 'button', onClick: () => (offer!.remove(), openLook()) }, h('b', { 'aria-hidden': 'true' }, 'Aa'), h('span', {}, t('look.offer'))),
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': t('share.close'), onClick: () => offer!.remove() }, '✕'),
      );

  const quit = () => {
    save();
    opts.onQuit();
  };
  const view = onBack(
    h(
      'div',
      { class: `page sdk-page${store.data.sudoku?.big ? ' sdk-big' : ''}` },
      h(
        'header',
        { class: 'topbar' },
        h('button', { class: 'icon-btn', 'aria-label': t('common.back'), onClick: quit }, '←'),
        h('h1', {}, opts.title),
        h('span', { class: 'sdk-top-right' }, errorsChip, timer, lookBtn),
      ),
      h(
        'main',
        { class: 'content sdk-main' },
        opts.note ? h('p', { class: 'sdk-note-line muted small' }, opts.note) : null,
        offer,
        grid.el,
        status,
        spoken,
        hintBox,
        tools,
        pad,
        opts.discard ? h('button', { class: 'btn ghost small-btn sdk-discard', type: 'button', onClick: () => !finished && opts.discard!.run() }, `🗑️ ${opts.discard.label}`) : null,
      ),
    ),
    quit,
  );

  function paint() {
    const notes = shownNotes();
    const instant = opts.aids.instantErrors ? wrongCells() : new Set<number>();
    const wrong = new Set([...instant, ...wrongShown]);
    const st = hint?.step;
    const showLvl = hint?.level ?? 0;
    grid.paint({
      values,
      givens,
      notes,
      sel,
      wrong,
      peers: true,
      units: showLvl >= 1 && st ? st.units : hint?.wrong !== undefined && hint?.wrong !== null && showLvl >= 1 ? [g.unitsOf[hint.wrong][0]] : [],
      pattern: showLvl >= 3 && st ? st.cells : showLvl >= 2 && hint?.wrong != null ? [hint.wrong] : [],
      patternDigits: st?.digits,
      colors: game.colors,
      elim: showLvl >= 3 && st ? st.elim : [],
      place: showLvl >= 3 && st ? st.place : [],
    });
    // Digits left to place.
    for (let d = 1; d <= g.n; d++) {
      const left = g.n - values.filter((v, i) => v === d && (givens[i] || v === sol[i] || !opts.aids.instantErrors)).length;
      padBtns[d - 1].classList.toggle('done', left <= 0);
      padBtns[d - 1].querySelector('small')!.textContent = left > 0 ? String(left) : '✓';
      padBtns[d - 1].setAttribute('aria-label', colorMode ? `${t('sudoku.colors')} ${d}` : `${d}, ${t('sudoku.keyLeft', { n: Math.max(0, left) })}`);
    }
    notesBtn.classList.toggle('on', notesMode);
    notesBtn.setAttribute('aria-pressed', String(notesMode));
    colorBtn?.classList.toggle('on', colorMode);
    colorBtn?.setAttribute('aria-pressed', String(colorMode));
    pad.classList.toggle('sdk-pad-colors', colorMode);
    redoBtn.disabled = !redo.length;
    autoBtn?.classList.toggle('on', !game.manual);
    errorsChip.textContent = opts.aids.instantErrors && game.errors ? `❌ ${game.errors}` : '';
    undoBtn.disabled = !undo.length;
    paintHint();
  }

  // ---------- moves ----------
  function press(d: number) {
    if (finished || sel === undefined || sel < 0 || givens[sel]) return;
    const i = sel;
    hint = null;
    if (colorMode) {
      if (d > 6) return;
      game.colors![i] = game.colors![i] === d ? 0 : d;
      haptic('tap');
      save();
      paint();
      return;
    }
    if (notesMode && !values[i]) {
      snapshot();
      if (game.manual) game.notes[i] ^= bit(d);
      else {
        const code = i * 16 + d;
        const k = game.elim.indexOf(code);
        if (k >= 0) game.elim.splice(k, 1);
        else if (cands(values)[i] & bit(d)) game.elim.push(code);
      }
      haptic('tap');
      save();
      paint();
      say(grid.cells[i].getAttribute('aria-label') ?? '');
      return;
    }
    snapshot();
    if (values[i] === d) values[i] = 0;
    else {
      values[i] = d;
      wrongShown.delete(i);
      // Hand-written notes: the digit leaves its row, column and box (and the variant's units).
      for (const j of peers[i]) game.notes[j] &= ~bit(d);
      if (d !== sol[i]) {
        game.errors++;
        if (opts.aids.instantErrors) {
          sfx.bad();
          haptic('bad');
        } else haptic('tap');
      } else {
        haptic('tap');
        noteRight(i);
        celebrateUnits(i);
      }
    }
    save();
    paint();
    say(grid.cells[i].getAttribute('aria-label') ?? '');
    afterMove();
  }

  function erase() {
    if (finished || sel === undefined || sel < 0 || givens[sel]) return;
    snapshot();
    if (values[sel]) values[sel] = 0;
    else if (game.manual) game.notes[sel] = 0;
    hint = null;
    save();
    paint();
    say(grid.cells[sel].getAttribute('aria-label') ?? '');
  }

  function doRedo() {
    const s = redo.pop();
    if (!s || finished) return;
    undo.push(state());
    values = s.values;
    game.notes = s.notes;
    game.elim = s.elim;
    hint = null;
    save();
    paint();
  }

  function doUndo() {
    const s = undo.pop();
    if (!s || finished) return;
    redo.push(state());
    values = s.values;
    game.notes = s.notes;
    game.elim = s.elim;
    hint = null;
    save();
    paint();
  }

  function toggleAuto() {
    snapshot();
    if (game.manual) {
      // From hand-written notes to all candidates: counted, like any aid the belt has taken away.
      game.manual = false;
      game.filled = true;
    } else {
      game.notes = shownNotes();
      game.manual = true;
    }
    save();
    paint();
  }

  function check() {
    wrongShown = wrongCells();
    flashStatus(wrongShown.size ? t('sudoku.checkWrong', { n: wrongShown.size }) : t('sudoku.checkOk'));
    paint();
  }

  /** A row, column or box just completed lights up for a moment: small, frequent wins. */
  function celebrateUnits(i: number) {
    const units = [...g.unitsOf[i].map((u) => g.units[u]), ...extraUnits(variant).filter((u) => u.includes(i))];
    for (const unit of units) {
      if (unit.every((j) => values[j] === sol[j])) {
        for (const j of unit) {
          grid.cells[j].classList.remove('flash');
          void grid.cells[j].offsetWidth;
          grid.cells[j].classList.add('flash');
        }
        sfx.ok();
      }
    }
  }

  function afterMove() {
    if (values.some((v) => !v)) return;
    if (values.every((v, i) => v === sol[i])) {
      finished = true;
      stop();
      game.values = values.join('');
      store.save();
      grid.el.classList.add('solved');
      say(t('sudoku.solved'));
      const result = { secs: game.secs, hints: game.hints, errors: game.errors, filled: game.filled, ms: game.ms!, grid: game.values, seq: game.seq! };
      setTimeout(() => opts.onDone(result), 900);
      return;
    }
    flashStatus(t('sudoku.fullWrong'));
  }

  function flashStatus(text: string) {
    status.textContent = text;
    status.hidden = false;
    setTimeout(() => (status.hidden = true), 3500);
  }

  // ---------- hints ----------
  function askHint() {
    if (finished) return;
    if (hint) return advanceHint();
    game.hints++;
    const wrong = [...wrongCells()];
    if (wrong.length) {
      hint = { level: 1, step: null, wrong: wrong[0] };
    } else {
      // The solver works on the true candidates, minus the ones struck out that are really impossible.
      const base = cands(values);
      const el = elimSet();
      const cand = base.map((m, i) => {
        let x = m;
        for (const d of digitsOf(m)) if (el.has(i * 16 + d) && sol[i] !== d) x &= ~bit(d);
        return x;
      });
      // The technique solver knows the classic rules only: in a variant, singles that count its extra units.
      const step = variant ? variantStep(cand) : nextStep(makeState(g, values, cand));
      hint = { level: 1, step, wrong: null };
    }
    save();
    paint();
  }

  function advanceHint() {
    if (!hint) return;
    hint.level = Math.min(3, hint.level + 1);
    paint();
  }

  function applyHint() {
    if (!hint) return;
    snapshot();
    if (hint.wrong !== null) {
      values[hint.wrong] = 0;
    } else if (hint.step) {
      for (const p of hint.step.place) (values[p.cell] = p.digit), noteRight(p.cell);
      for (const e of hint.step.elim) {
        const code = e.cell * 16 + e.digit;
        if (!game.elim.includes(code)) game.elim.push(code);
        game.notes[e.cell] &= ~bit(e.digit);
      }
      for (const p of hint.step.place) for (const j of peers[p.cell]) game.notes[j] &= ~bit(p.digit);
    } else {
      // Nothing the techniques can see: one digit is given, said plainly.
      const i = values.findIndex((v) => !v);
      if (i >= 0) (values[i] = sol[i]), noteRight(i);
    }
    hint = null;
    save();
    paint();
    afterMove();
  }

  function paintHint() {
    if (!hint) {
      hintBox.hidden = true;
      return;
    }
    hintBox.hidden = false;
    const lang = store.data.settings.lang;
    const close = h('button', { class: 'btn ghost small-btn', onClick: () => ((hint = null), paint()) }, '✕');
    if (hint.wrong !== null) {
      hintBox.replaceChildren(
        h('p', {}, `👀 ${t('sudoku.hintWrong', { where: unitName(g, g.unitsOf[hint.wrong][0]) })}`),
        h(
          'div',
          { class: 'row left' },
          hint.level < 2 ? h('button', { class: 'btn small-btn', onClick: advanceHint }, t('sudoku.hintShow')) : h('button', { class: 'btn primary small-btn', onClick: applyHint }, t('sudoku.hintFix')),
          close,
        ),
      );
      return;
    }
    const st = hint.step;
    if (!st) {
      hintBox.replaceChildren(h('p', {}, t('sudoku.hintNone')), h('div', { class: 'row left' }, h('button', { class: 'btn primary small-btn', onClick: applyHint }, t('sudoku.hintApply')), close));
      return;
    }
    const text = lessonText(lang, st.tech);
    const where = st.units.length ? st.units.slice(0, 2).map((u) => unitName(g, u)).join(' · ') : t('sudoku.hintCells');
    const parts: HTMLElement[] = [h('p', {}, `👀 ${t('sudoku.hintWhere', { where })}`)];
    if (hint.level >= 2) parts.push(h('p', {}, h('b', {}, `🥋 ${text.name}`)), h('p', { class: 'small muted' }, fillDigit(text.steps[1], st.digits)));
    const next =
      hint.level === 1
        ? h('button', { class: 'btn small-btn', onClick: advanceHint }, t('sudoku.hintTech'))
        : hint.level === 2
          ? h('button', { class: 'btn small-btn', onClick: advanceHint }, t('sudoku.hintShow'))
          : h('button', { class: 'btn primary small-btn', onClick: applyHint }, t('sudoku.hintApply'));
    parts.push(h('div', { class: 'row left' }, next, close));
    hintBox.replaceChildren(...parts);
  }

  /** A single in a variant: a cell with one candidate left, or a digit with one place left in a unit (extra units too). */
  function variantStep(cand: number[]): Step | null {
    for (let i = 0; i < g.cells; i++) {
      if (!values[i] && digitsOf(cand[i]).length === 1) {
        const d = digitsOf(cand[i])[0];
        return { tech: 'nakedSingle', place: [{ cell: i, digit: d }], elim: [], cells: [i], digits: [d], units: [g.unitsOf[i][0]] };
      }
    }
    const all = [...g.units, ...extraUnits(variant)];
    for (let u = 0; u < all.length; u++) {
      for (let d = 1; d <= g.n; d++) {
        const where = all[u].filter((j) => !values[j] && cand[j] & bit(d));
        if (where.length === 1 && !all[u].some((j) => values[j] === d)) {
          return { tech: 'hiddenSingle', place: [{ cell: where[0], digit: d }], elim: [], cells: all[u], digits: [d], units: u < g.units.length ? [u] : [] };
        }
      }
    }
    return null;
  }

  // ---------- keyboard and time ----------
  const onKey = (e: KeyboardEvent) => {
    if (!view.isConnected) return stop();
    if (e.ctrlKey || e.metaKey || e.altKey) {
      if ((e.key === 'z' || e.key === 'Z') && !finished) (e.preventDefault(), e.shiftKey ? doRedo() : doUndo());
      if ((e.key === 'y' || e.key === 'Y') && !finished) (e.preventDefault(), doRedo());
      return;
    }
    const n = Number(e.key);
    if (n >= 1 && n <= g.n) return press(n);
    if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') return erase();
    if (e.key === 'n' || e.key === 'N') return ((notesMode = !notesMode), paint());
    const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -g.n, ArrowDown: g.n };
    if (e.key in moves) {
      e.preventDefault();
      const s = sel ?? 0;
      const to = s + moves[e.key];
      if (to >= 0 && to < g.cells) sel = to;
      paint();
      // With the focus on the grid it follows the selection, and a screen reader says the new cell.
      if (sel !== undefined && document.activeElement?.classList.contains('sdk-cell')) grid.cells[sel]?.focus();
    }
  };
  document.addEventListener('keydown', onKey);
  // The clock runs only while the grid is on screen; ms are kept for the challenges, where seconds tie too often.
  let last = performance.now();
  const tick = setInterval(() => {
    const now = performance.now();
    const step = Math.min(1000, now - last);
    last = now;
    if (!view.isConnected) return stop();
    if (finished || document.visibilityState !== 'visible') return;
    game.ms! += step;
    const secs = Math.floor(game.ms! / 1000);
    if (secs !== game.secs) {
      game.secs = secs;
      timer.textContent = clock(game.secs);
      if (game.secs % 10 === 0) store.save();
    }
  }, 250);
  /** Solved or left: the clock and the keys go together, or every grid played would stay in memory with its listener. */
  function stop() {
    clearInterval(tick);
    document.removeEventListener('keydown', onKey);
  }

  render(view);
  paint();
}
