// First: takes the Android app's age signal out of the address before anything else can read it.
import { isMinor } from './ageSignal';
import './style.css';
import { store } from './storage';
import { APP_NAME, SITE_URL } from './config';
import { LANGS, deviceLang, isLang, loadLang, startLang, t, type Lang } from './i18n';
import { byId, type Exercise } from './exercises';
import { playPractice } from './screens/play';
import { showDaily } from './screens/daily';
import { applySettings } from './ui';
import { watchLook } from './look';
import { showAfterGame, showStart } from './screens/onboarding';
import { clearInvite, countFunnel, countSudoku, leaveBoard, resumeBoardSync, takeInviteFromUrl } from './board';
import { refreshReminder } from './push';
import { watchForUpdates } from './update';
import { showTransferImportDialog } from './transfer';
import { inApp, startBackNavigation } from './nav';
import { challengePath, dailyPath, gamePath, homePath, sudokuPath } from './seoPages';
import { showSudoku } from './screens/sudoku';
import { takeDuelFromUrl } from './duel';
import { showDuelLink, showDuels } from './screens/duels';

function takeTransferFromUrl(): string | null {
  const url = new URL(location.href);
  const code = url.searchParams.get('transfer')?.trim();
  if (!code) return null;
  url.searchParams.delete('transfer');
  history.replaceState(null, '', url.toString());
  return code;
}

/**
 * `?play=<exercise id>&lang=<language>`: the "Play" button of a standalone game page (/games/<slug>) opens that
 * exercise straight away; `?daily` (from /daily) opens the daily challenge; `?challenge` (from /challenge) opens the
 * Challenges tab. The page's language is used only on a first visit; afterwards the saved one wins.
 */
function takePlayFromUrl(): { ex: Exercise | null; daily: boolean; challenge: boolean; sudoku: string | null; lang: string | null; push?: boolean } {
  const url = new URL(location.href);
  const id = url.searchParams.get('play');
  const daily = url.searchParams.has('daily');
  const challenge = url.searchParams.has('challenge');
  const lang = url.searchParams.get('lang');
  // ?sudoku opens the Synapse Sudoku Dojo; ?sudoku=daily its daily sudoku, ?sudoku=<lesson> a lesson (from a technique page).
  const sudoku = url.searchParams.get('sudoku');
  if (id === null && !daily && !challenge && sudoku === null && lang === null) return { ex: null, daily: false, challenge: false, sudoku: null, lang: null };
  // &from=push: opened from a reminder (server/push.ts), for the anonymous count.
  const push = url.searchParams.get('from') === 'push';
  for (const k of ['play', 'daily', 'challenge', 'sudoku', 'lang', 'from']) url.searchParams.delete(k);
  history.replaceState(history.state, '', url.toString());
  const ex = (id && byId(id)) || null;
  pointCanonicalAt(ex, daily, challenge, sudoku !== null, lang);
  return { ex, daily, challenge, sudoku, lang, push };
}

/**
 * Search engines that render the app at `?play=<id>`, `?daily` or `?challenge` see a game, not the home page, and may
 * ignore the home's canonical: point it at the standalone page of that game (or of the daily challenge, or of the
 * challenges) in the link's language.
 */
function pointCanonicalAt(ex: Exercise | null, daily: boolean, challenge: boolean, sudoku: boolean, lang: string | null): void {
  const l = isLang(lang) ? lang : 'en';
  const path = ex ? gamePath(l, ex.id) : daily ? dailyPath(l) : challenge ? challengePath(l) : sudoku ? sudokuPath(l) : null;
  const link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (path && link) link.href = `${SITE_URL}${path}`;
}

/** The language of an address like "/it/", where a search engine sends whoever searches in Italian; null at "/". */
const pageLang = (Object.keys(LANGS) as Lang[]).find((l) => l !== 'en' && homePath(l) === location.pathname) ?? null;
const incomingPlay = takePlayFromUrl();
// A duel link (/d/CODE → /?duel=CODE): private to two people, never to be indexed.
const incomingDuel = takeDuelFromUrl();
if (incomingDuel) document.head.append(Object.assign(document.createElement('meta'), { name: 'robots', content: 'noindex' }));
takeInviteFromUrl();
// A minor in the Android app is not offered the leaderboard: a pending invite is dropped, and an existing
// membership is left, which deletes its data on the server (retried at the next start if offline).
if (isMinor()) {
  clearInvite();
  if (store.data.board) leaveBoard().catch(() => {});
}
const incomingTransfer = takeTransferFromUrl();
// The saved language is loaded before the first screen is drawn; on a first visit the link's, the address's or the device's.
const firstLang = isLang(incomingPlay.lang) ? incomingPlay.lang : pageLang;
loadLang(store.fresh && firstLang ? firstLang : startLang()).then((lang) => {
  store.data.settings.lang = lang;
  // A first visit already starts in the device's language: nothing to offer later.
  if (store.fresh) store.data.langOffer = deviceLang();
  // Search engines run the app and take the title from here: the same that scripts/build-seo-pages.mjs writes in the page.
  // Installed, the window needs only the name.
  document.title = inApp() ? APP_NAME : `${APP_NAME}: ${t('landing.heroTitle')}`;
  applySettings();
  watchLook();
  // From a game page: that exercise first, then the usual first screen (a newcomer who finished it can pick a name).
  if (incomingDuel && !incomingTransfer) void showDuelLink(incomingDuel, showAfterGame);
  else if (incomingPlay.ex && !incomingTransfer) {
    countFunnel('arrived');
    void playPractice(incomingPlay.ex, showAfterGame, 'page');
  }
  else if (incomingPlay.daily && !incomingTransfer) {
    if (incomingPlay.push) countSudoku('from_mind');
    showDaily(showAfterGame);
  }
  else if (incomingPlay.challenge && !incomingTransfer) showDuels(showAfterGame);
  else if (incomingPlay.sudoku !== null && !incomingTransfer) showSudoku(showAfterGame, incomingPlay.sudoku || undefined, incomingPlay.push ? 'push' : 'site');
  else showStart();
  startBackNavigation();
  resumeBoardSync();
  void refreshReminder();
  if (incomingTransfer) {
    showTransferImportDialog(incomingTransfer, showStart);
  }
});

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {
    /* offline support is optional */
  });
}
if (import.meta.env.PROD) watchForUpdates();
