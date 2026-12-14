// First: takes the Android app's age signal out of the address before anything else can read it.
import { isMinor } from './ageSignal';
import './style.css';
import { store } from './storage';
import { APP_NAME, SITE_URL } from './config';
import { deviceLang, isLang, loadLang, startLang } from './i18n';
import { byId, type Exercise } from './exercises';
import { playPractice } from './screens/play';
import { showDaily } from './screens/daily';
import { applySettings } from './ui';
import { showHome } from './screens/home';
import { showOnboarding } from './screens/onboarding';
import { clearInvite, countFunnel, leaveBoard, resumeBoardSync, takeInviteFromUrl } from './board';
import { watchForUpdates } from './update';
import { showTransferImportDialog } from './transfer';
import { startBackNavigation } from './nav';
import { challengePath, dailyPath, gamePath } from './seoPages';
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
function takePlayFromUrl(): { ex: Exercise | null; daily: boolean; challenge: boolean; lang: string | null } {
  const url = new URL(location.href);
  const id = url.searchParams.get('play');
  const daily = url.searchParams.has('daily');
  const challenge = url.searchParams.has('challenge');
  const lang = url.searchParams.get('lang');
  if (id === null && !daily && !challenge && lang === null) return { ex: null, daily: false, challenge: false, lang: null };
  for (const k of ['play', 'daily', 'challenge', 'lang']) url.searchParams.delete(k);
  history.replaceState(history.state, '', url.toString());
  const ex = (id && byId(id)) || null;
  pointCanonicalAt(ex, daily, challenge, lang);
  return { ex, daily, challenge, lang };
}

/**
 * Search engines that render the app at `?play=<id>`, `?daily` or `?challenge` see a game, not the home page, and may
 * ignore the home's canonical: point it at the standalone page of that game (or of the daily challenge, or of the
 * challenges) in the link's language.
 */
function pointCanonicalAt(ex: Exercise | null, daily: boolean, challenge: boolean, lang: string | null): void {
  const l = isLang(lang) ? lang : 'en';
  const path = ex ? gamePath(l, ex.id) : daily ? dailyPath(l) : challenge ? challengePath(l) : null;
  const link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (path && link) link.href = `${SITE_URL}${path}`;
}

document.title = APP_NAME;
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
// The saved language (on a first visit the device's, if supported) is loaded before the first screen is drawn.
loadLang(store.fresh && isLang(incomingPlay.lang) ? incomingPlay.lang : startLang()).then((lang) => {
  store.data.settings.lang = lang;
  // A first visit already starts in the device's language: nothing to offer later.
  if (store.fresh) store.data.langOffer = deviceLang();
  applySettings();
  const firstScreen = () => (store.data.name ? showHome() : showOnboarding());
  // From a game page: that exercise first, then the usual first screen (where a newcomer picks a name).
  if (incomingDuel && !incomingTransfer) void showDuelLink(incomingDuel, firstScreen);
  else if (incomingPlay.ex && !incomingTransfer) {
    countFunnel('arrived');
    void playPractice(incomingPlay.ex, firstScreen, true);
  }
  else if (incomingPlay.daily && !incomingTransfer) showDaily(firstScreen);
  else if (incomingPlay.challenge && !incomingTransfer) showDuels(firstScreen);
  else firstScreen();
  startBackNavigation();
  resumeBoardSync();
  if (incomingTransfer) {
    showTransferImportDialog(incomingTransfer, () => {
      if (store.data.name) showHome();
      else showOnboarding();
    });
  }
});

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {
    /* offline support is optional */
  });
}
if (import.meta.env.PROD) watchForUpdates();
