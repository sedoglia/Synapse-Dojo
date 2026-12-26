import { h, todayKey } from '../dom';
import { store, parseSave, type Settings } from '../storage';
import { t, dateText } from '../i18n';
import { APP_NAME, VERSION, GITHUB_REPO, SITE_URL, CONTACT_EMAIL, ANDROID_PACKAGE } from '../config';
import { render, page, applySettings, langSelect, setLang, socialLinks, tipLine } from '../ui';
import { showHome } from './home';
import { showOnboarding, showStart } from './onboarding';
import { showPrivacy } from './privacy';
import { showGuide } from './guide';
import { showLicense } from './license';
import { isMinor } from '../ageSignal';
import { boardAvailable, boardErrorText, forgetSudokuCount, leaveBoard, nickname, socialAvailable, updateBoardProfile, syncBoard } from '../board';
import { deleteDuelGuest } from '../duel';
import { stopReminder } from '../push';
import { showBoard } from './board';
import { ageSelect, joinCard } from './boardJoin';
import { showGroups } from './groups';
import { showTransferExportDialog, showTransferImportDialog } from '../transfer';
import { lookChoices } from './look';
import { openSudokuReminders, sudokuOptions, sudokuReminderLine } from './sudoku';

/** Escapes a text value for an iCalendar property (RFC 5545 §3.3.11). */
const icsText = (s: string) => s.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\r?\n/g, '\\n');

/** A daily recurring calendar event: a reminder that works on any phone, with no server or push service. */
function downloadReminder(time: string) {
  const [hh = '18', mm = '00'] = /^\d{2}:\d{2}$/.test(time) ? time.split(':') : [];
  const d = new Date();
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const url = location.href.split('#')[0];
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:-//${APP_NAME}//Reminder//EN`,
    'BEGIN:VEVENT',
    `UID:daily-training@${location.host || 'synapse-dojo'}`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${ymd}T${hh}${mm}00`,
    'DURATION:PT15M',
    'RRULE:FREQ=DAILY',
    `SUMMARY:🧠 ${icsText(APP_NAME)}`,
    `DESCRIPTION:${icsText(`${t('reminder.desc')} — ${url}`)}`,
    `URL:${url}`,
    'BEGIN:VALARM',
    'TRIGGER:PT0M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${icsText(APP_NAME)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  download(ics, 'text/calendar', 'synapse-dojo-reminder.ics');
}

function download(text: string, type: string, name: string) {
  const a = h('a', { href: URL.createObjectURL(new Blob([text], { type })), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** Replaces the current save with an exported file, after checking it and asking for confirmation. */
async function importSave(file: File) {
  let data = null;
  try {
    data = parseSave(JSON.parse(await file.text()));
  } catch {
    /* not JSON */
  }
  if (!data) return alert(t('settings.importBad'));
  const last = [...data.runs.map((r) => r.date), ...data.checks.map((c) => c.date)].sort().pop() ?? data.created;
  const displayName = data.name
    ? (data.board ? `${data.name} (${nickname(data.board.nameCode)})` : data.name)
    : (data.board ? nickname(data.board.nameCode) : '—');
  if (!confirm(t('settings.importConfirm', { name: displayName, runs: data.runs.length, last: dateText(last) }))) return;
  store.replace(data);
  await setLang(store.data.settings.lang);
  if (store.data.board) syncBoard();
  alert(t('settings.importDone'));
  if (store.data.name) reopen();
  else showStart();
}

function toggle(key: 'sound' | 'haptics' | 'relaxed' | 'shareOffer' | 'community' | 'rivals', label: string): HTMLElement {
  const box = h('input', {
    type: 'checkbox',
    checked: store.data.settings[key],
    onChange: (e: Event) => {
      (store.data.settings as Settings)[key] = (e.target as HTMLInputElement).checked;
      store.save();
      applySettings();
    },
  });
  return h('label', { class: 'inline' }, box, label);
}

/** Opt-in leaderboard: a clear explanation and a join button, or the player's nickname, groups and how to leave. */
function boardSection(): HTMLElement | null {
  if (!boardAvailable()) return null;
  if (isMinor()) {
    return h('section', { class: 'card form' }, h('h3', {}, `🏆 ${t('settings.board')}`), h('p', { class: 'muted small' }, t('settings.boardMinor')));
  }
  const acc = store.data.board;
  if (!acc) return joinCard(reopen);
  const error = h('p', { class: 'small board-error', role: 'alert' });
  /** Runs a server action with the buttons disabled; shows the error if it fails. */
  const act = async (buttons: HTMLButtonElement[], work: () => Promise<void>) => {
    buttons.forEach((b) => (b.disabled = true));
    error.textContent = '';
    try {
      await work();
      // Redrawing goes back to the top: stay at this section instead.
      const y = window.scrollY;
      reopen();
      window.scrollTo(0, y);
    } catch (e) {
      error.textContent = boardErrorText(e);
      buttons.forEach((b) => (b.disabled = false));
    }
  };

  // The age group saves on its own, without a button, so it says when it is saved and goes back if it couldn't be.
  const saved = h('small', { class: 'board-saved', role: 'status' });
  const age = ageSelect(acc.ageBand, async (ageBand) => {
    age.disabled = true;
    error.textContent = '';
    saved.textContent = '';
    try {
      await updateBoardProfile({ ageBand });
      if (!store.data.board) return reopen(); // the server no longer knows this player
      saved.textContent = `✓ ${t('settings.saved')}`;
    } catch (e) {
      age.value = acc.ageBand ?? '';
      error.textContent = boardErrorText(e);
    }
    age.disabled = false;
  });

  const open = h('button', { class: 'btn primary', onClick: () => showBoard(reopen) }, `🏆 ${t('settings.boardOpen')}`);
  const groups = h('button', { class: 'btn', onClick: () => showGroups(reopen) }, `👥 ${t('settings.boardGroups')}`);
  const rename = h('button', { class: 'btn' }, `🎲 ${t('settings.boardRename')}`);
  rename.addEventListener('click', () => void act([rename], () => updateBoardProfile({ rename: true })));
  const leave = h('button', { class: 'btn ghost' }, t('settings.boardLeave'));
  leave.addEventListener('click', () => {
    if (confirm(t('settings.boardLeaveConfirm'))) void act([leave], leaveBoard);
  });
  return h(
    'section',
    { class: 'card form' },
    h('h3', {}, `🏆 ${t('settings.board')}`),
    h('p', {}, t('settings.boardMember', { name: nickname(acc.nameCode) })),
    h('label', {}, t('settings.boardAge'), age),
    saved,
    h('div', { class: 'row left' }, open, groups),
    h('div', { class: 'row left' }, rename, leave),
    error,
  );
}

/** Rating, sharing and suggestions: how players who like the game can help others find it, or improve it. */
function supportSection(): HTMLElement {
  const copied = h('p', { class: 'muted small', role: 'status', hidden: true });
  const shareApp = async () => {
    const text = t('settings.shareAppText');
    try {
      if (navigator.share) {
        await navigator.share({ title: APP_NAME, text, url: SITE_URL });
        return;
      }
      await navigator.clipboard.writeText(`${text} ${SITE_URL}`);
      copied.textContent = t('settings.linkCopied');
      copied.hidden = false;
    } catch {
      // Cancelled, or neither sharing nor the clipboard is available: nothing else to do.
    }
  };
  const subject = encodeURIComponent(`${t('settings.feedbackSubject')} (v${VERSION})`);
  return h(
    'section',
    { class: 'card form' },
    h('h3', {}, `❤️ ${t('settings.support')}`),
    h('p', { class: 'muted small' }, t('settings.supportHint')),
    h(
      'div',
      { class: 'row left' },
      // Only on Android: the store page opens in whichever store the phone has; elsewhere there is nothing to rate.
      /Android/i.test(navigator.userAgent)
        ? h('a', { class: 'btn primary', href: `market://details?id=${ANDROID_PACKAGE}` }, `⭐ ${t('settings.rate')}`)
        : null,
      h('button', { class: 'btn', type: 'button', onClick: () => void shareApp() }, `📤 ${t('settings.shareApp')}`),
      h('a', { class: 'btn', href: `mailto:${CONTACT_EMAIL}?subject=${subject}` }, `💬 ${t('settings.feedback')}`),
    ),
    copied,
  );
}

/** Where Settings goes back to (the home screen, or the Dojo when opened from there). */
let settingsBack: () => void = showHome;
/** Settings drawn again (after a change, or back from a screen opened here), keeping where its arrow leads. */
const reopen = () => showSettings(undefined, settingsBack);

/**
 * Every option of the site in one place, grouped: profile, general, the brain training, the Sudoku Dojo, reminders,
 * online, data. `focus` scrolls to a section (the Dojo's link opens its own); `back` is where the arrow leads.
 */
export function showSettings(focus?: unknown, back: () => void = showHome) {
  settingsBack = back;
  const nameInput = h('input', { class: 'input', value: store.data.name, maxlength: 24 });
  nameInput.addEventListener('change', () => {
    store.data.name = nameInput.value.trim() || store.data.name;
    store.save();
  });

  const online = boardAvailable() || socialAvailable();
  const sudokuCard = h('section', { class: 'card form', id: 'settings-sudoku' }, h('h3', {}, `🔢 ${t('sudoku.title')}`), ...sudokuOptions());

  render(
    page(
      t('settings.title'),
      settingsBack,
      h('section', { class: 'card form' }, h('h3', {}, `👤 ${t('settings.secProfile')}`), h('label', {}, t('settings.name'), nameInput), h('label', {}, t('settings.lang'), langSelect(reopen))),
      h(
        'section',
        { class: 'card form' },
        h('h3', {}, `🎛️ ${t('settings.secGeneral')}`),
        toggle('sound', t('settings.sound')),
        toggle('haptics', t('settings.haptics')),
        toggle('shareOffer', t('settings.shareOffer')),
      ),
      h('section', { class: 'card form' }, h('h3', {}, `🎨 ${t('look.title')}`), ...lookChoices()),
      h('section', { class: 'card form' }, h('h3', {}, `🧠 ${t('home.secMind')}`), toggle('relaxed', t('settings.relaxed'))),
      sudokuCard,
      (() => {
        const time = h('input', { class: 'input time', type: 'time', value: '18:00' });
        return h(
          'section',
          { class: 'card form' },
          h('h3', {}, `🔔 ${t('settings.secReminders')}`),
          h('b', {}, `⏰ ${t('settings.reminder')}`),
          h('p', { class: 'muted small' }, t('settings.reminderHint')),
          h(
            'div',
            { class: 'row left' },
            h('label', { class: 'inline' }, t('settings.reminderTime'), time),
            h('button', { class: 'btn', onClick: () => downloadReminder(time.value || '18:00') }, `📅 ${t('settings.reminderBtn')}`),
          ),
          h('b', { class: 'settings-sub' }, `🔔 ${t('settings.rmPush')}`),
          h('p', { class: 'muted small' }, sudokuReminderLine()),
          h('div', { class: 'row left' }, h('button', { class: 'btn', onClick: () => openSudokuReminders(reopen) }, `🔔 ${t('settings.manage')}`)),
        );
      })(),
      online
        ? h(
            'section',
            { class: 'card form' },
            h('h3', {}, `🌐 ${t('settings.secOnline')}`),
            // Only where the server exists: a copy opened from a file never sends anything.
            boardAvailable() ? toggle('community', t('settings.community')) : null,
            boardAvailable() ? h('p', { class: 'muted small' }, t('settings.communityHint')) : null,
            // The private rivalries of the online duels (not for a minor in the Android app, who has no online duels).
            socialAvailable() ? toggle('rivals', t('settings.rivals')) : null,
            socialAvailable() ? h('p', { class: 'muted small' }, t('settings.rivalsHint')) : null,
          )
        : null,
      boardSection(),
      (() => {
        const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true });
        file.addEventListener('change', () => {
          const f = file.files?.[0];
          file.value = '';
          if (f) void importSave(f);
        });
        return h(
          'section',
          { class: 'card form' },
          h('h3', {}, `💾 ${t('settings.data')}`),
          h('p', { class: 'muted small' }, t('settings.dataHint')),
          h(
            'div',
            { class: 'row left', style: { marginBottom: '8px' } },
            h('button', { class: 'btn primary', onClick: showTransferExportDialog }, `☁️ ${t('settings.transferExport')}`),
            h('button', { class: 'btn', onClick: () => showTransferImportDialog('', reopen) }, `📥 ${t('settings.transferImport')}`),
          ),
          h(
            'div',
            { class: 'row left' },
            h('button', { class: 'btn', onClick: () => download(store.exportJson(), 'application/json', `synapse-dojo-${todayKey()}.json`) }, `⬇️ ${t('settings.export')}`),
            h('button', { class: 'btn', onClick: () => file.click() }, `⬆️ ${t('settings.import')}`),
            file,
          ),
        );
      })(),
      supportSection(),
      h(
        'section',
        { class: 'card' },
        h(
          'button',
          {
            class: 'btn danger',
            onClick: () => {
              if (confirm(t('settings.resetConfirm'))) {
                // Starting over also takes this player off the leaderboard (if offline, the server forgets them after 30 idle days).
                leaveBoard().catch(() => {});
                // Likewise its duels, if it dueled as a guest (the server deletes guests after 30 days anyway).
                deleteDuelGuest().catch(() => {});
                // And the reminders: they would go on arriving with nothing left here to turn them off.
                stopReminder().catch(() => {});
                forgetSudokuCount();
                store.reset();
                applySettings();
                showOnboarding();
              }
            },
          },
          t('settings.reset'),
        ),
      ),
      h(
        'p',
        { class: 'center small' },
        h('button', { class: 'link-btn', onClick: () => showGuide(reopen) }, `📖 ${t('guide.title')}`),
        h('span', {}, ' · '),
        h('button', { class: 'link-btn', onClick: () => showPrivacy(reopen) }, t('privacy.title')),
        h('span', {}, ' · '),
        h('button', { class: 'link-btn', onClick: () => showLicense(reopen) }, t('license.title')),
        h('span', {}, ' · '),
        h('a', { class: 'link-btn', href: GITHUB_REPO, target: '_blank', rel: 'noopener noreferrer' }, 'GitHub'),
      ),
      socialLinks(),
      tipLine(),
      h(
        'p',
        { class: 'muted small center' },
        `${APP_NAME} v${VERSION} · `,
        h('a', { href: GITHUB_REPO, target: '_blank', rel: 'noopener noreferrer', style: 'text-decoration: underline;' }, 'GitHub (sedoglia/Synapse-Dojo)'),
        ` · ${t('settings.about')}`,
      ),
    ),
  );
  if (focus === 'sudoku') sudokuCard.scrollIntoView({ block: 'start' });
}
