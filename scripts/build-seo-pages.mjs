// Writes, after `vite build`, the app's own page in every language ("/" in English, "/it/"…, from index.html) and the
// standalone game pages: one page per exercise in every language
// (/games/<slug>, /<lang>/games/<slug>) and one index of all the games per language (/games/, /<lang>/games/).
//
// The pages are plain HTML, readable without JavaScript and by search engines: name, rules, the study behind the
// exercise and a "Play" button that opens it in the game (/?play=<id>&lang=<lang>, read by src/main.ts). Every text
// comes from the app's own locales, so a page says exactly what the game says. The script and style come from the
// game.html template that Vite has just built; the built template itself is then deleted. The pages are added to
// dist/sitemap.xml.
//
//   node scripts/build-seo-pages.mjs      (run by `npm run build`, after vite build)
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SEO_SLUGS, SOCIAL, SUDOKU_TECH_SLUGS, challengePath, dailyPath, gamePath, gamesPath, homePath, sudokuPath } from '../src/seoPages.ts';
import { BELT_LIST } from '../src/sudoku/belts.ts';
import { LESSON_LANGS, PAGE_TEXTS, lessonText, registerLessons } from '../src/sudoku/lessons.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const SITE = 'https://synapsedojo.com';
const PLAY_STORE = 'https://play.google.com/store/apps/details?id=com.synapsedojo.app';
const DOMAINS = ['speed', 'attention', 'executive', 'wm', 'memory', 'spatial', 'reasoning', 'language', 'coordination'];

const fail = (msg) => {
  console.error(`build-seo-pages: ${msg}`);
  process.exit(1);
};
const read = (path) => readFileSync(join(ROOT, path), 'utf8');

// ---------- the exercises, in the game's order, read from their source files ----------

/** EXERCISES in src/exercises/index.ts lists variables; each comes from a file that defines the exercise object. */
function loadExercises() {
  const index = read('src/exercises/index.ts');
  const files = new Map([...index.matchAll(/import \{ (\w+) \} from '\.\/(\w+)';/g)].map((m) => [m[1], m[2]]));
  const list = /export const EXERCISES: Exercise\[\] = \[([\s\S]*?)\];/.exec(index)?.[1];
  if (!list) fail('EXERCISES not found in src/exercises/index.ts');
  const vars = list.replace(/\/\/.*$/gm, '').split(',').map((s) => s.trim()).filter(Boolean);
  return vars.map((v) => {
    const file = files.get(v);
    if (!file) fail(`no import for ${v}`);
    const src = read(`src/exercises/${file}.ts`);
    const m = /\bid: '(\w+)',\s*icon: '([^']+)',\s*domain: '(\w+)',[\s\S]*?minutes: \[([\d.]+), ([\d.]+)\]/.exec(src);
    if (!m) fail(`exercise definition not found in src/exercises/${file}.ts`);
    const [, id, icon, domain, lo, hi] = m;
    if (!DOMAINS.includes(domain)) fail(`unknown domain ${domain} for ${id}`);
    if (!SEO_SLUGS[id]) fail(`no slug for ${id}: add it to SEO_SLUGS in src/seoPages.ts`);
    return { id, icon, domain, minutes: [Number(lo), Number(hi)] };
  });
}

// ---------- languages and texts ----------

/** LANGS in src/i18n.ts, in the language menu's order. */
function loadLangs() {
  const src = /export const LANGS = \{([\s\S]*?)\n\} satisfies/.exec(read('src/i18n.ts'))?.[1];
  if (!src) fail('LANGS not found in src/i18n.ts');
  return [...src.matchAll(/^\s+'?([\w-]+)'?: \{ name: '([^']+)', speech: '([^']+)'(.*)$/gm)].map((m) => ({
    code: m[1],
    name: m[2],
    speech: m[3],
    rtl: m[4].includes('rtl: true'),
  }));
}

/** The language tag in hreflang and <html lang>: the two Chinese scripts get their region. */
const tag = (code) => (code === 'zh' ? 'zh-CN' : code);

const EXERCISES = loadExercises();
const LANGS = loadLangs();
if (EXERCISES.length < 40) fail(`only ${EXERCISES.length} exercises found`);
if (LANGS.length < 25) fail(`only ${LANGS.length} languages found`);

const locales = {};
for (const { code } of LANGS) locales[code] = (await import(`../src/locales/${code}.ts`)).default;
const en = locales.en.ui;

function t(lang, key) {
  const s = locales[lang].ui[key] ?? en[key];
  if (s === undefined) fail(`missing text ${key}`);
  return s;
}
/** A label without its trailing colon ("What it’s based on:" → "What it’s based on"). */
const label = (lang, key) => t(lang, key).replace(/\s*[:：]\s*$/, '');

/**
 * What people search for, where it differs from the name in the app ("Simple Reaction" → "Reaction Time Test").
 * Used as the page's heading and title; the app's name stays under it. Only where the search terms are known.
 */
const SEARCH_NAMES = {
  en: {
    reaction: 'Reaction Time Test',
    reflex: 'Choice Reaction Time Test',
    clash: 'Stroop Test',
    echo: 'Dual N-Back',
    grid: 'Corsi Block-Tapping Test',
    towers: 'Tower of London Test',
    gonogo: 'Go/No-Go Test',
    sorting: 'Card Sorting Test',
    span: 'Digit Span Test',
    path: 'Trail Making Test',
    glance: 'Useful Field of View Test',
    radar: 'Multiple Object Tracking',
    rotate: 'Mental Rotation Test',
    memoria: 'Memory Match Game',
    msit: 'Multi-Source Interference Task',
    vault: 'Word Memory Test',
    stories: 'Story Memory Test',
    reading: 'Speed Reading Test',
    math: 'Mental Math Game',
  },
  it: {
    reaction: 'Test dei riflessi',
    clash: 'Test di Stroop',
    echo: 'Dual N-Back',
    grid: 'Test di Corsi',
    towers: 'Torre di Londra',
    memoria: 'Gioco di memoria',
    gonogo: 'Test Go/No-Go',
    span: 'Test dello span di cifre',
    rotate: 'Test di rotazione mentale',
    math: 'Calcolo mentale',
    vault: 'Test di memoria delle parole',
    reading: 'Test di lettura veloce',
  },
  // Volumes from DataForSEO on 28/11/2026 (Spanish: Mexico; Portuguese: Brazil), in docs/piano-marketing.md §14.
  // India searches these games in English, so Hindi keeps the app's names.
  es: {
    reaction: 'Test de reacción',
    clash: 'Test de Stroop',
    memoria: 'Memorama: juego de memoria',
    math: 'Cálculo mental',
    towers: 'Torre de Londres',
    echo: 'Dual N-Back',
  },
  pt: {
    reaction: 'Teste de reflexo',
    clash: 'Teste de Stroop',
    memoria: 'Jogo da memória',
    math: 'Cálculo mental',
    towers: 'Torre de Londres',
    reading: 'Leitura dinâmica',
    echo: 'Dual N-Back',
  },
  fr: {
    reaction: 'Test de réaction',
    clash: 'Test de Stroop',
    memoria: 'Jeu de memory',
    math: 'Calcul mental',
    towers: 'Test de la tour de Londres',
    echo: 'Dual N-Back',
  },
  de: {
    reaction: 'Reaktionstest',
    clash: 'Stroop-Test',
    memoria: 'Memory-Spiel',
    math: 'Kopfrechnen üben',
    towers: 'Turm-von-London-Test',
    anagrams: 'Anagramme',
    echo: 'Dual N-Back',
  },
  id: {
    reaction: 'Tes refleks',
    memoria: 'Game memori',
    math: 'Hitung cepat',
  },
};
const exName = (lang, ex) => t(lang, `ex.${ex.id}.name`);
const heading = (lang, ex) => SEARCH_NAMES[lang]?.[ex.id] ?? exName(lang, ex);

// ---------- HTML helpers ----------

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const jsonLd = (data) => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;
const abs = (path) => `${SITE}${path}`;
/** "1.5–2.5 min" with the language's decimal separator and Latin digits, as in the game. */
const minutes = (lang, [lo, hi]) => {
  const f = new Intl.NumberFormat(`${LANGS.find((l) => l.code === lang).speech}-u-nu-latn`, { maximumFractionDigits: 1 });
  return `${f.format(lo)}–${f.format(hi)} min`;
};

/** The built template: its <head> has the hashed script and style, made absolute for pages in sub-folders. */
const template = readFileSync(join(DIST, 'game.html'), 'utf8')
  .replace(/<!--[\s\S]*?Template of the standalone game pages[\s\S]*?-->\s*/, '')
  .replace(/(href|src)="\.\//g, '$1="/');
if (!template.includes('<!--seo-head-->') || !template.includes('<!--seo-body-->')) fail('placeholders missing in dist/game.html');

/** The <head> of a page: title, description, address, the same page in the other languages, preview and structured data. */
function headHtml({ lang, title, description, path, alternates, ld, langs = LANGS, image = null }) {
  return [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(description)}" />`,
    `<link rel="canonical" href="${abs(path)}" />`,
    ...langs.map((l) => `<link rel="alternate" hreflang="${tag(l.code)}" href="${abs(alternates(l.code))}" />`),
    `<link rel="alternate" hreflang="x-default" href="${abs(alternates('en'))}" />`,
    `<meta property="og:site_name" content="Synapse Dojo" />`,
    `<meta property="og:title" content="${esc(title)}" />`,
    `<meta property="og:description" content="${esc(description)}" />`,
    `<meta property="og:url" content="${abs(path)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:image" content="${SITE}${image ?? '/icon-512.png'}" />`,
    `<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}" />`,
    jsonLd(ld),
  ].join('\n    ');
}

function pageHtml({ lang, title, description, path, alternates, ld, body, langs = LANGS, image = null }) {
  const { rtl } = LANGS.find((l) => l.code === lang);
  const head = headHtml({ lang, title, description, path, alternates, ld, langs, image });
  return template
    .replace('<html lang="en"', `<html lang="${tag(lang)}" dir="${rtl ? 'rtl' : 'ltr'}"`)
    .replace('<!--seo-head-->', head)
    .replace('<!--seo-body-->', body);
}

/** Parts shared by every page: top bar, other languages, medical note, footer. */
function topbar(lang, back) {
  return `<header class="topbar">
        <a class="icon-btn" href="${back}" aria-label="${esc(t(lang, 'common.back'))}">${LANGS.find((l) => l.code === lang).rtl ? '→' : '←'}</a>
        <a class="seo-brand" href="${homePath(lang)}">🧠 Synapse Dojo</a>
        <span></span>
      </header>`;
}

function langLinks(lang, pathOf, langs = LANGS) {
  const items = langs.map((l) =>
    l.code === lang
      ? `<li><b lang="${tag(l.code)}">${esc(l.name)}</b></li>`
      : `<li><a href="${pathOf(l.code)}" hreflang="${tag(l.code)}" lang="${tag(l.code)}">${esc(l.name)}</a></li>`,
  );
  return `<nav class="seo-langs" aria-label="${esc(t(lang, 'settings.lang'))}"><ul>${items.join('')}</ul></nav>`;
}

function footer(lang) {
  const q = `?lang=${lang}`;
  return `<aside class="seo-note">
          <h2>${esc(t(lang, 'privacy.medicalH'))}</h2>
          <p>${esc(t(lang, 'privacy.medical'))}</p>
        </aside>
        <footer class="landing-footer center small">
          <p><a class="link-btn" href="/guide${q}">${esc(t(lang, 'guide.title'))}</a> · <a class="link-btn" href="/privacy${q}">${esc(t(lang, 'privacy.title'))}</a> · <a class="link-btn" href="/license${q}">${esc(t(lang, 'license.title'))}</a></p>
          <p>${SOCIAL.map((s) => `<a class="link-btn" href="${s.url}" rel="noopener">${s.name}</a>`).join(' · ')}</p>
        </footer>`;
}

const playHref = (lang, ex) => `/?play=${ex.id}&amp;lang=${lang}`;
/**
 * The Google Play page in the page's language, tagged so that Play Console's acquisition reports show how many installs
 * the site brings: utm_source=sito, utm_campaign = kind of page, utm_content = its language. Google Play wants the UTM
 * fields inside one `referrer` parameter, URL-encoded.
 */
const storeHref = (lang, campaign) =>
  `${PLAY_STORE}&amp;hl=${lang}&amp;referrer=${encodeURIComponent(`utm_source=sito&utm_medium=web&utm_campaign=${campaign}&utm_content=${lang}`)}`;
const app = (lang) => ({
  '@type': 'WebApplication',
  name: 'Synapse Dojo',
  url: `${SITE}/`,
  applicationCategory: 'GameApplication',
  operatingSystem: 'Web, Android',
  isAccessibleForFree: true,
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
  inLanguage: tag(lang),
  sameAs: SOCIAL.map((s) => s.url),
});

// ---------- the app's own page ----------

/** What the page says without JavaScript, the only thing the app needs. */
const NO_JS = {
  en: 'To play, turn on JavaScript in your browser.',
  it: 'Per giocare, attiva JavaScript nel browser.',
  es: 'Para jugar, activa JavaScript en el navegador.',
  fr: 'Pour jouer, activez JavaScript dans votre navigateur.',
  de: 'Zum Spielen bitte JavaScript im Browser aktivieren.',
  pt: 'Para jogar, ative o JavaScript no navegador.',
  ru: 'Чтобы играть, включите JavaScript в браузере.',
  uk: 'Щоб грати, увімкни JavaScript у браузері.',
  pl: 'Aby grać, włącz JavaScript w przeglądarce.',
  id: 'Untuk bermain, aktifkan JavaScript di browser.',
  tr: 'Oynamak için tarayıcında JavaScript’i etkinleştir.',
  vi: 'Để chơi, hãy bật JavaScript trong trình duyệt.',
  zh: '要玩游戏，请在浏览器中启用 JavaScript。',
  ja: '遊ぶには、ブラウザでJavaScriptを有効にしてください。',
  ko: '플레이하려면 브라우저에서 JavaScript를 켜세요.',
  th: 'หากต้องการเล่น โปรดเปิดใช้ JavaScript ในเบราว์เซอร์',
  ar: 'للعب، فعّل JavaScript في متصفحك.',
  fa: 'برای بازی، JavaScript را در مرورگر فعال کنید.',
  ur: 'کھیلنے کے لیے براؤزر میں JavaScript فعال کریں۔',
  hi: 'खेलने के लिए अपने ब्राउज़र में JavaScript चालू करें।',
  bn: 'খেলতে আপনার ব্রাউজারে JavaScript চালু করুন।',
  mr: 'खेळण्यासाठी तुमच्या ब्राउझरमध्ये JavaScript सुरू करा.',
  te: 'ఆడటానికి మీ బ్రౌజర్‌లో JavaScript ఆన్ చేయండి.',
  ta: 'விளையாட உங்கள் உலாவியில் JavaScript-ஐ இயக்கவும்.',
  'zh-TW': '要玩遊戲，請在瀏覽器中啟用 JavaScript。',
};

const HOME_MARKS = ['<html lang="en"', '<!--home-base-->', '<!--home-head-->', '<!--home-body-->'];
const homeTemplate = readFileSync(join(DIST, 'index.html'), 'utf8').replace(/<!--\s*The app's own page[\s\S]*?-->\s*/, '');
for (const mark of HOME_MARKS) if (homeTemplate.split(mark).length !== 2) fail(`dist/index.html must have ${mark} exactly once`);

/**
 * The app in a language: whoever comes from a search finds the title and the first screen in their own (src/main.ts reads
 * it from the address on a first visit). The files are those of the root, which <base> points every relative address to.
 */
function homePage(lang) {
  const { rtl } = LANGS.find((l) => l.code === lang);
  const path = homePath(lang);
  const title = `Synapse Dojo: ${t(lang, 'landing.heroTitle')}`;
  const description = `${t(lang, 'home.chSudoku')} · ${t(lang, 'sudoku.homeSub')} · ${t(lang, 'landing.mindLead')} ${t(lang, 'landing.heroSub')}`;
  const link = (href, text) => `<a href="${href}">${esc(text)}</a>`;
  const domains = DOMAINS.map(
    (d) => `<h3>${esc(t(lang, `domain.${d}`))}</h3>
        <ul>${EXERCISES.filter((e) => e.domain === d).map((e) => `<li>${link(gamePath(lang, e.id), heading(lang, e))}: ${esc(t(lang, `ex.${e.id}.desc`))}</li>`).join('')}</ul>`,
  );
  const body = `<noscript>
      <h1>${esc(title)}</h1>
      <p>${esc(t(lang, 'landing.heroSub'))}</p>
      <p><b>${esc(NO_JS[lang])}</b></p>
      <h2>${esc(t(lang, 'sudoku.title'))}</h2>
      <p>${esc(t(lang, 'sudoku.pageLead'))}</p>
      <p>${link(sudokuPath(lang), t(lang, 'sudoku.pageTitle'))}</p>
      <h2>${esc(t(lang, 'home.secMind'))}</h2>
      <p>${esc(t(lang, 'landing.mindLead'))} ${link(gamesPath(lang), t(lang, 'seo.all'))}</p>
      ${domains.join('\n      ')}
      <p>${link(dailyPath(lang), t(lang, 'daily.pageTitle'))} · ${link(challengePath(lang), t(lang, 'challenge.pageTitle'))}</p>
      ${langLinks(lang, homePath)}
      ${footer(lang)}
    </noscript>`;
  const head = headHtml({
    lang,
    title,
    description,
    path,
    alternates: homePath,
    ld: { '@context': 'https://schema.org', ...app(lang), url: abs(path), description, inLanguage: tag(lang), author: { '@type': 'Person', name: 'Sergio Dogliani' }, sameAs: ['https://github.com/sedoglia/Synapse-Dojo', ...SOCIAL.map((s) => s.url)] },
  });
  return homeTemplate
    .replace('<html lang="en"', () => `<html lang="${tag(lang)}" dir="${rtl ? 'rtl' : 'ltr'}"`)
    .replace('<!--home-base-->', () => (lang === 'en' ? '' : '<base href="/" />'))
    .replace('<!--home-head-->', () => head)
    .replace('<!--home-body-->', () => body);
}

// ---------- one page per exercise ----------

function gamePage(lang, ex) {
  const name = exName(lang, ex);
  const h1 = heading(lang, ex);
  const path = gamePath(lang, ex.id);
  const steps = t(lang, `ex.${ex.id}.how`).split('\n').filter((s) => s.trim());
  const related = EXERCISES.filter((o) => o.domain === ex.domain && o.id !== ex.id);
  const desc = t(lang, `ex.${ex.id}.desc`);
  const body = `<div id="app"><div class="page seo-page">
      ${topbar(lang, gamesPath(lang))}
      <main class="content">
        <nav class="seo-crumbs small muted"><a href="/">Synapse Dojo</a> › <a href="${gamesPath(lang)}">${esc(t(lang, 'seo.all'))}</a></nav>
        <article class="card seo-game">
          <div class="intro-icon" aria-hidden="true">${ex.icon}</div>
          <h1>${esc(h1)}</h1>
          ${h1 !== name ? `<p class="seo-alias muted">${ex.icon} ${esc(name)} · Synapse Dojo</p>` : ''}
          <p class="seo-meta"><span class="chip domain-${ex.domain}">${esc(t(lang, `domain.${ex.domain}`))}</span> <span class="muted small">⏱️ ${minutes(lang, ex.minutes)}</span></p>
          <p class="seo-lead">${esc(desc)}</p>
          <a class="btn primary big seo-play" rel="nofollow" href="${playHref(lang, ex)}">▶ ${esc(t(lang, 'seo.play'))}</a>
          <section class="how-box">
            <h2>📋 ${esc(t(lang, 'intro.how'))}</h2>
            <ol class="how-steps">${steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
          </section>
          <p class="guide-example">💡 ${esc(t(lang, `ex.${ex.id}.example`))}</p>
          <section class="seo-why">
            <h2>🔬 ${esc(label(lang, 'guide.gameWhy'))}</h2>
            <p>${esc(t(lang, `ex.${ex.id}.why`))}</p>
          </section>
          <p class="seo-part muted">${esc(t(lang, 'seo.part'))}</p>
          <p class="seo-store" data-store-link><a class="btn" href="${storeHref(lang, 'pagina-gioco')}" rel="noopener">▶ ${esc(t(lang, 'seo.android'))}</a></p>
        </article>
        <section class="seo-related">
          <h2>${esc(t(lang, 'seo.related'))}</h2>
          <ul class="seo-list">${related.map((o) => listItem(lang, o)).join('')}</ul>
          <p class="center"><a class="btn" href="${gamesPath(lang)}">${esc(t(lang, 'seo.all'))}</a></p>
        </section>
        ${langLinks(lang, (l) => gamePath(l, ex.id))}
        ${footer(lang)}
      </main>
    </div></div>`;
  return pageHtml({
    lang,
    title: `${h1} – ${t(lang, 'seo.tail')} | Synapse Dojo`,
    description: `${desc} · ${t(lang, 'seo.tail')}`,
    path,
    alternates: (l) => gamePath(l, ex.id),
    ld: {
      '@context': 'https://schema.org',
      '@graph': [
        { ...app(lang), '@type': ['WebApplication', 'Game'], name: h1, url: abs(path), description: desc, isPartOf: { '@type': 'WebSite', name: 'Synapse Dojo', url: `${SITE}/` } },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Synapse Dojo', item: `${SITE}/` },
            { '@type': 'ListItem', position: 2, name: t(lang, 'seo.all'), item: abs(gamesPath(lang)) },
            { '@type': 'ListItem', position: 3, name: h1, item: abs(path) },
          ],
        },
      ],
    },
    body,
  });
}

function listItem(lang, ex) {
  return `<li><a class="seo-item" href="${gamePath(lang, ex.id)}"><span class="seo-item-icon" aria-hidden="true">${ex.icon}</span><span><b>${esc(heading(lang, ex))}</b><small class="muted">${esc(t(lang, `ex.${ex.id}.desc`))}</small></span></a></li>`;
}

// ---------- the index of all the games in a language ----------

function hubPage(lang) {
  const path = gamesPath(lang);
  const sections = DOMAINS.map((d) => {
    const list = EXERCISES.filter((e) => e.domain === d);
    return `<section class="seo-domain">
          <h2><span class="chip domain-${d}">${esc(t(lang, `domain.${d}`))}</span></h2>
          <ul class="seo-list">${list.map((e) => listItem(lang, e)).join('')}</ul>
        </section>`;
  });
  const body = `<div id="app"><div class="page seo-page">
      ${topbar(lang, homePath(lang))}
      <main class="content">
        <header class="card seo-game seo-hub">
          <div class="intro-icon" aria-hidden="true">🧠</div>
          <h1>${esc(t(lang, 'seo.hubTitle'))}</h1>
          <p class="seo-lead">${esc(t(lang, 'seo.hubLead'))}</p>
          <a class="btn primary big seo-play" rel="nofollow" href="/?lang=${lang}">🚀 ${esc(t(lang, 'guide.ctaBtn'))}</a>
          <a class="btn" href="${sudokuPath(lang)}">🔢 ${esc(t(lang, 'sudoku.title'))}</a>
          <a class="btn" href="${dailyPath(lang)}">🔓 ${esc(t(lang, 'daily.pageTitle'))}</a>
          <a class="btn" href="${challengePath(lang)}">⚔️ ${esc(t(lang, 'challenge.pageTitle'))}</a>
          <p class="seo-store" data-store-link><a class="btn" href="${storeHref(lang, 'indice-giochi')}" rel="noopener">▶ ${esc(t(lang, 'seo.android'))}</a></p>
        </header>
        ${sections.join('\n        ')}
        ${langLinks(lang, gamesPath)}
        ${footer(lang)}
      </main>
    </div></div>`;
  return pageHtml({
    lang,
    title: `${t(lang, 'seo.hubTitle')} | Synapse Dojo`,
    description: t(lang, 'seo.hubLead'),
    path,
    alternates: gamesPath,
    ld: {
      '@context': 'https://schema.org',
      '@graph': [
        app(lang),
        {
          '@type': 'ItemList',
          name: t(lang, 'seo.hubTitle'),
          itemListElement: EXERCISES.map((e, i) => ({ '@type': 'ListItem', position: i + 1, name: heading(lang, e), url: abs(gamePath(lang, e.id)) })),
        },
      ],
    },
    body,
  });
}

// ---------- the daily challenge's page, where a shared result leads ----------

function dailyPage(lang) {
  const path = dailyPath(lang);
  const ex = EXERCISES.find((e) => e.id === 'crackTheCode');
  if (!ex) fail('crackTheCode not found');
  const steps = t(lang, 'ex.crackTheCode.how').split('\n').filter((s) => s.trim());
  const title = t(lang, 'daily.pageTitle');
  const lead = t(lang, 'daily.pageLead');
  const body = `<div id="app"><div class="page seo-page">
      ${topbar(lang, gamesPath(lang))}
      <main class="content">
        <article class="card seo-game">
          <div class="intro-icon" aria-hidden="true">🔓</div>
          <h1>${esc(title)}</h1>
          <p class="daily-squares" aria-hidden="true">🟥🟥🟩⬜⬜</p>
          <p class="seo-lead">${esc(lead)}</p>
          <a class="btn primary big seo-play" rel="nofollow" href="/?daily=1&amp;lang=${lang}">▶ ${esc(t(lang, 'daily.play'))}</a>
          <section class="how-box">
            <h2>📋 ${esc(t(lang, 'intro.how'))}</h2>
            <ol class="how-steps">${steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
          </section>
          <p class="guide-example">💡 ${esc(t(lang, 'ex.crackTheCode.example'))}</p>
          <section class="seo-why">
            <h2>🔬 ${esc(label(lang, 'guide.gameWhy'))}</h2>
            <p>${esc(t(lang, 'ex.crackTheCode.why'))}</p>
          </section>
          <p class="seo-part muted">${esc(t(lang, 'seo.part'))}</p>
          <p class="seo-store" data-store-link><a class="btn" href="${storeHref(lang, 'sfida-del-giorno')}" rel="noopener">▶ ${esc(t(lang, 'seo.android'))}</a></p>
        </article>
        <p class="center"><a class="btn" href="${gamesPath(lang)}">${esc(t(lang, 'seo.all'))}</a></p>
        ${langLinks(lang, dailyPath)}
        ${footer(lang)}
      </main>
    </div></div>`;
  return pageHtml({
    lang,
    title: `${title} | Synapse Dojo`,
    description: lead,
    path,
    alternates: dailyPath,
    ld: {
      '@context': 'https://schema.org',
      '@graph': [{ ...app(lang), '@type': ['WebApplication', 'Game'], name: title, url: abs(path), description: lead }],
    },
    body,
  });
}

// ---------- the Synapse Sudoku Dojo: its page in every language, and a page per technique where the lessons are written ----------

// The lessons of every language (the app loads them on demand; here they are all read from their files).
for (const file of readdirSync(new URL('../src/sudoku/lessons/', import.meta.url))) {
  if (file.endsWith('.json')) registerLessons(file.slice(0, -5), JSON.parse(readFileSync(new URL(`../src/sudoku/lessons/${file}`, import.meta.url), 'utf8')));
}
const TECH_LANGS = LANGS.filter((l) => LESSON_LANGS.includes(l.code));
const techPath = (lang, id) => `${sudokuPath(lang)}/${SUDOKU_TECH_SLUGS[id]}`;
const beltName = (lang, b) => t(lang, `sudoku.belt.${b}`);

function sudokuPage(lang) {
  const path = sudokuPath(lang);
  const title = t(lang, 'sudoku.pageTitle');
  const lead = t(lang, 'sudoku.pageLead');
  const steps = t(lang, 'sudoku.pageHow').split('\n').filter((s) => s.trim());
  const withTech = LESSON_LANGS.includes(lang);
  const belts = BELT_LIST.map((b) => {
    const items = b.lessons.map((l) => {
      const name = esc(lessonText(lang, l).name);
      return withTech && SUDOKU_TECH_SLUGS[l] ? `<li><a href="${techPath(lang, l)}">${name}</a></li>` : `<li>${name}</li>`;
    });
    return `<li><b>${b.emoji} ${esc(beltName(lang, b.id))}</b><ul>${items.join('')}</ul></li>`;
  });
  const body = `<div id="app"><div class="page seo-page">
      ${topbar(lang, gamesPath(lang))}
      <main class="content">
        <article class="card seo-game">
          <div class="intro-icon" aria-hidden="true">🔢</div>
          <h1>${esc(title)}</h1>
          <p class="seo-lead">${esc(lead)}</p>
          <a class="btn primary big seo-play" rel="nofollow" href="/?sudoku=1&amp;lang=${lang}">▶ ${esc(t(lang, 'sudoku.play'))}</a>
          <a class="btn" rel="nofollow" href="/?sudoku=daily&amp;lang=${lang}">📅 ${esc(t(lang, 'sudoku.daily').replace(' #{n}', '').replace('#{n}', '').trim())}</a>
          <section class="how-box">
            <h2>📋 ${esc(t(lang, 'intro.how'))}</h2>
            <ol class="how-steps">${steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
          </section>
          <section class="seo-why">
            <h2>🥋 ${esc(t(lang, 'sudoku.pageBelts'))}</h2>
            <p>${esc(t(lang, 'sudoku.pathLead'))}</p>
            <ul class="seo-belts">${belts.join('')}</ul>
          </section>
          <p class="muted small">${esc(t(lang, 'sudoku.honest'))}</p>
          <p class="seo-store" data-store-link><a class="btn" href="${storeHref(lang, 'sudoku')}" rel="noopener">▶ ${esc(t(lang, 'seo.android'))}</a></p>
        </article>
        <p class="center"><a class="btn" href="${gamesPath(lang)}">${esc(t(lang, 'seo.all'))}</a></p>
        ${langLinks(lang, sudokuPath)}
        ${footer(lang)}
      </main>
    </div></div>`;
  return pageHtml({
    lang,
    title: `${title} | Synapse Dojo`,
    description: lead,
    path,
    alternates: sudokuPath,
    ld: {
      '@context': 'https://schema.org',
      '@graph': [{ ...app(lang), '@type': ['WebApplication', 'Game'], name: t(lang, 'sudoku.title'), url: abs(path), description: lead }],
    },
    body,
  });
}

function techPage(lang, id) {
  const path = techPath(lang, id);
  const text = lessonText(lang, id);
  const p = PAGE_TEXTS[lang];
  const belt = BELT_LIST.find((b) => b.lessons.includes(id));
  const title = p.title.replace('{name}', text.name);
  const lead = p.lead.replace('{name}', text.name);
  const generic = (s) => s.replaceAll('{d}', 'X');
  const order = BELT_LIST.flatMap((b) => b.lessons).filter((l) => SUDOKU_TECH_SLUGS[l]);
  const i = order.indexOf(id);
  const prev = order[i - 1];
  const next = order[i + 1];
  const nav = [prev ? `<a class="link-btn" href="${techPath(lang, prev)}">← ${esc(lessonText(lang, prev).name)}</a>` : '', next ? `<a class="link-btn" href="${techPath(lang, next)}">${esc(lessonText(lang, next).name)} →</a>` : ''].filter(Boolean).join('<br />');
  const body = `<div id="app"><div class="page seo-page">
      ${topbar(lang, sudokuPath(lang))}
      <main class="content">
        <article class="card seo-game">
          <div class="intro-icon" aria-hidden="true">${belt.emoji}</div>
          <h1>${esc(title)}</h1>
          <p class="muted">${esc(p.belt)}: ${belt.emoji} ${esc(beltName(lang, belt.id))}</p>
          <p class="seo-lead">${esc(lead)}</p>
          <section class="how-box">
            <h2>📋 ${esc(text.name)}</h2>
            <ol class="how-steps">${text.steps.map((s) => `<li>${esc(generic(s))}</li>`).join('')}</ol>
          </section>
          <p class="guide-example">💡 ${esc(generic(text.tip))}</p>
          <a class="btn primary big seo-play" rel="nofollow" href="/?sudoku=${id}&amp;lang=${lang}">▶ ${esc(p.try)}</a>
          <p class="center">${nav}</p>
        </article>
        <p class="center"><a class="btn" href="${sudokuPath(lang)}">🔢 ${esc(p.all)}</a></p>
        ${langLinks(lang, (l) => techPath(l, id), TECH_LANGS)}
        ${footer(lang)}
      </main>
    </div></div>`;
  return pageHtml({
    lang,
    title: `${title} | Synapse Dojo`,
    description: lead,
    path,
    alternates: (l) => techPath(l, id),
    langs: TECH_LANGS,
    ld: {
      '@context': 'https://schema.org',
      '@graph': [{ '@type': 'HowTo', name: title, description: lead, url: abs(path), step: text.steps.map((s, k) => ({ '@type': 'HowToStep', position: k + 1, text: generic(s) })) }],
    },
    body,
  });
}

// ---------- the challenges between friends, where the challenge videos lead ----------

/** Hours an online duel stays open (DUEL_HOURS in src/duel.ts). */
const DUEL_HOURS = Number(/export const DUEL_HOURS = (\d+);/.exec(read('src/duel.ts'))?.[1]);
if (!DUEL_HOURS) fail('DUEL_HOURS not found in src/duel.ts');
/** The two rival brains of the challenge videos (an AI-generated illustration, like the videos). */
const RIVALS = '/img/rivals.webp';

function challengePage(lang) {
  const path = challengePath(lang);
  const title = t(lang, 'challenge.pageTitle');
  const lead = t(lang, 'challenge.pageLead');
  const ways = [
    ['🔗', t(lang, 'sudoku.ch.friend'), t(lang, 'duel.challengeSub').replace('{h}', String(DUEL_HOURS))],
    ['🛋️', t(lang, 'duel.couch'), t(lang, 'duel.couchSub')],
  ];
  const body = `<div id="app"><div class="page seo-page">
      ${topbar(lang, gamesPath(lang))}
      <main class="content">
        <article class="card seo-game">
          <img class="seo-hero-img" src="${RIVALS}" width="880" height="498" alt="" />
          <h1>⚔️ ${esc(title)}</h1>
          <p class="seo-lead">${esc(lead)}</p>
          <a class="btn primary big seo-play" rel="nofollow" href="/?challenge=1&amp;lang=${lang}">⚔️ ${esc(t(lang, 'challenge.play'))}</a>
          <section class="how-box">
            <h2>📋 ${esc(t(lang, 'intro.how'))}</h2>
            <ul class="how-steps seo-ways">${ways.map(([i, b, s]) => `<li>${i} <b>${esc(b)}</b>: ${esc(s)}</li>`).join('')}</ul>
            <p>${esc(t(lang, 'duel.rules'))} ${esc(t(lang, 'duel.revealRule'))}</p>
          </section>
          <p class="muted small">${esc(t(lang, 'duel.note'))}</p>
          <p class="seo-part muted">${esc(t(lang, 'seo.part'))}</p>
          <p class="seo-store" data-store-link><a class="btn" href="${storeHref(lang, 'sfide')}" rel="noopener">▶ ${esc(t(lang, 'seo.android'))}</a></p>
        </article>
        <p class="center"><a class="btn" href="${gamesPath(lang)}">${esc(t(lang, 'seo.all'))}</a></p>
        ${langLinks(lang, challengePath)}
        ${footer(lang)}
      </main>
    </div></div>`;
  return pageHtml({
    lang,
    title: `${title} | Synapse Dojo`,
    description: lead,
    path,
    alternates: challengePath,
    image: '/img/rivals-share.jpg',
    ld: {
      '@context': 'https://schema.org',
      '@graph': [{ ...app(lang), '@type': ['WebApplication', 'Game'], name: title, url: abs(path), description: lead }],
    },
    body,
  });
}

// ---------- the press kit (English and Italian), with its images in one ZIP ----------

const PRESS_LANGS = LANGS.filter((l) => l.code === 'en' || l.code === 'it');
const pressPath = (lang) => (lang === 'en' ? '/press' : `/${lang}/press`);
const KIT = '/press-kit';
const KIT_DIR = join(ROOT, 'public', 'press-kit');
const VARIANTS = ['en-light', 'en-dark', 'it-light', 'it-dark'];
const SHOTS = ['01-home', '02-game-colors', '03-progress', '04-skills', '05-consistency', '06-gym', '07-game-math', '08-game-towers'];
const APPGALLERY = 'https://appgallery.huawei.com/app/C119904513';
const GITHUB = 'https://github.com/sedoglia/Synapse-Dojo';
const VERSION = JSON.parse(read('package.json')).version;

/** Texts of the press kit: only English and Italian, the languages journalists will be written to in. */
const PRESS = {
  en: {
    title: 'Press kit',
    lead: 'Everything you need to write about Synapse Dojo: facts, images and contacts.',
    zip: 'Download the press kit (ZIP)',
    shortH: 'In short',
    short: `Synapse Dojo is a free set of ${EXERCISES.length} short brain games inspired by classic cognitive-science tasks, such as the Stroop test, the N-back and the Tower of London. It runs in the browser and on Android, in ${LANGS.length} languages, with no account, no ads and nothing to buy. Every exercise says which study it is based on, and what the research does not show. A Synapse Sudoku Dojo, kept apart from the brain games, teaches sudoku from the white belt to the dan with lessons in every language.`,
    factsH: 'Facts',
    facts: [
      ['Name', 'Synapse Dojo'],
      ['Developer', 'Sergio Dogliani, Italy (independent)'],
      ['Platforms', 'Web (installable app that also works offline); Android on Google Play and Huawei AppGallery'],
      ['On Google Play since', '28 November 2026'],
      ['Price', 'Free: no ads, no in-app purchases, no subscription'],
      ['Content', `${EXERCISES.length} exercises in 9 areas, a daily workout, a daily challenge, duels between friends (online or on one phone), an optional weekly leaderboard and the Synapse Sudoku Dojo (belts, 28 lessons, daily sudoku, challenges and weekly leagues)`],
      ['Languages', `${LANGS.length}, including Arabic, Persian and Urdu (right to left) and five Indian languages`],
      ['Privacy', 'No account and no cookies; progress stays on the device'],
      ['Source code', 'Source-available under the PolyForm Noncommercial 1.0.0 licence'],
      ['Current version', VERSION],
    ],
    diffH: 'What makes it different',
    diff: [
      'Free for real: no premium tier, unlike most brain-training apps.',
      'Scientific transparency: each exercise names the paradigm and the study behind it, and the documentation says what the evidence does and does not show.',
      'Difficulty that adapts in real time, keeping players between 70% and 85% correct answers.',
      'Two-handed coordination games, such as tapping in time with an audio-visual metronome.',
      'A daily challenge, the same lock for everyone, shared as a line of squares.',
      'A Synapse Sudoku Dojo that teaches the techniques belt by belt and takes the aids away, with difficulty measured by the techniques a grid needs.',
      'Built by one developer in plain TypeScript, without a UI framework.',
    ],
    imagesH: 'Images',
    imagesNote: 'You may use these images to write about Synapse Dojo. Screenshots are 1080×1920 PNG files: tap one to open it at full size.',
    icon: 'Icon, 512×512 PNG',
    iconSvg: 'Icon, SVG',
    feature: 'Feature graphic, 1024×500 PNG',
    variants: { 'en-light': 'English, light theme', 'en-dark': 'English, dark theme', 'it-light': 'Italian, light theme', 'it-dark': 'Italian, dark theme' },
    shots: ['Home screen', 'Color clash (Stroop)', 'Progress', 'Skills', 'Consistency', 'Free gym', 'Math sprint', 'Towers (Tower of London)'],
    linksH: 'Links',
    links: [
      ['Website', `${SITE}/`],
      ['All the games', `${SITE}/games/`],
      ['Daily challenge', `${SITE}/daily`],
      ['Synapse Sudoku Dojo', `${SITE}/sudoku`],
      ['Scientific foundations', `${GITHUB}/blob/main/docs/scientific-foundations.md`],
      ['Source code', GITHUB],
    ],
    contactH: 'Contact',
    contact: 'For interviews, questions or other images, write to Sergio Dogliani:',
  },
  it: {
    title: 'Kit stampa',
    lead: 'Tutto quello che serve per scrivere di Synapse Dojo: dati, immagini e contatti.',
    zip: 'Scarica il kit stampa (ZIP)',
    shortH: 'In breve',
    short: `Synapse Dojo è una raccolta gratuita di ${EXERCISES.length} brevi giochi per la mente ispirati a prove classiche delle scienze cognitive, come il test di Stroop, l'N-back e la Torre di Londra. Funziona nel browser e su Android, in ${LANGS.length} lingue, senza account, senza pubblicità e senza niente da comprare. Ogni esercizio dice su quale studio si basa e che cosa la ricerca non dimostra. Un Synapse Dojo del Sudoku, separato dai giochi per la mente, insegna il sudoku dalla cintura bianca al dan con lezioni in tutte le lingue.`,
    factsH: 'Scheda',
    facts: [
      ['Nome', 'Synapse Dojo'],
      ['Sviluppatore', 'Sergio Dogliani, Italia (indipendente)'],
      ['Piattaforme', 'Web (app installabile che funziona anche offline); Android su Google Play e Huawei AppGallery'],
      ['Su Google Play dal', '28 novembre 2026'],
      ['Prezzo', 'Gratis: niente pubblicità, acquisti in app o abbonamenti'],
      ['Contenuti', `${EXERCISES.length} esercizi in 9 aree, un allenamento quotidiano, la sfida del giorno, i duelli tra amici (online o sullo stesso telefono), una classifica settimanale facoltativa e il Synapse Dojo del Sudoku (cinture, 28 lezioni, sudoku del giorno, sfide e leghe settimanali)`],
      ['Lingue', `${LANGS.length}, tra cui arabo, persiano e urdu (da destra a sinistra) e cinque lingue indiane`],
      ['Privacy', 'Niente account e niente cookie; i progressi restano sul dispositivo'],
      ['Codice sorgente', 'Consultabile, con licenza PolyForm Noncommercial 1.0.0'],
      ['Versione attuale', VERSION],
    ],
    diffH: 'Cosa lo distingue',
    diff: [
      'Gratis per davvero: nessuna versione a pagamento, a differenza della maggior parte delle app di allenamento mentale.',
      'Trasparenza scientifica: ogni esercizio indica il paradigma e lo studio da cui nasce, e la documentazione spiega che cosa le prove mostrano e che cosa no.',
      'Difficoltà che si adatta in tempo reale e tiene chi gioca tra il 70% e l’85% di risposte giuste.',
      'Giochi di coordinazione a due mani, come i tocchi a tempo con un metronomo audio-visivo.',
      'Una sfida del giorno, lo stesso lucchetto per tutti, da condividere come una riga di quadratini.',
      'Un Synapse Dojo del Sudoku che insegna le tecniche cintura dopo cintura e toglie gli aiuti, con la difficoltà misurata dalle tecniche che servono.',
      'Realizzato da un solo sviluppatore in TypeScript, senza framework per l’interfaccia.',
    ],
    imagesH: 'Immagini',
    imagesNote: 'Puoi usare queste immagini per scrivere di Synapse Dojo. Gli screenshot sono file PNG 1080×1920: toccane uno per aprirlo a grandezza piena.',
    icon: 'Icona, PNG 512×512',
    iconSvg: 'Icona, SVG',
    feature: 'Immagine in evidenza, PNG 1024×500',
    variants: { 'en-light': 'Inglese, tema chiaro', 'en-dark': 'Inglese, tema scuro', 'it-light': 'Italiano, tema chiaro', 'it-dark': 'Italiano, tema scuro' },
    shots: ['Schermata iniziale', 'Scontro di colori (Stroop)', 'Progressi', 'Abilità', 'Costanza', 'Palestra', 'Calcolo veloce', 'Torri (Torre di Londra)'],
    linksH: 'Link',
    links: [
      ['Sito', `${SITE}/`],
      ['Tutti i giochi', `${SITE}/it/games/`],
      ['Sfida del giorno', `${SITE}/it/daily`],
      ['Synapse Dojo del Sudoku', `${SITE}/it/sudoku`],
      ['Basi scientifiche', `${GITHUB}/blob/main/docs/basi-scientifiche.md`],
      ['Codice sorgente', GITHUB],
    ],
    contactH: 'Contatti',
    contact: 'Per interviste, domande o altre immagini, scrivi a Sergio Dogliani:',
  },
};
const CONTACT_EMAIL = /([\w.+-]+@[\w-]+\.[\w.]+)/.exec(read('src/config.ts'))?.[1];
if (!CONTACT_EMAIL) fail('contact e-mail not found in src/config.ts');
/**
 * The ZIP is published without the .zip ending: the Cloudflare firewall blocks every path ending in .zip (scanners
 * looking for backups). public/_headers gives it the ZIP type and its file name, so it is still saved as a .zip.
 */
const ZIP_NAME = 'synapse-dojo-press-kit.zip';
const ZIP_PATH = 'download';

function pressPage(lang) {
  const p = PRESS[lang];
  const path = pressPath(lang);
  const link = (href, text) => `<a href="${href}" rel="noopener">${esc(text)}</a>`;
  const shots = VARIANTS.map(
    (v) => `<section class="press-variant">
            <h3>${esc(p.variants[v])}</h3>
            <ul class="press-grid">${SHOTS.map(
              (s, i) =>
                `<li><a href="${KIT}/screenshots/${v}/${s}.png"><img src="${KIT}/thumbs/${v}-${s}.webp" width="180" height="320" loading="lazy" alt="${esc(p.shots[i])}" /></a><small>${esc(p.shots[i])}</small></li>`,
            ).join('')}</ul>
          </section>`,
  );
  const body = `<div id="app"><div class="page seo-page press-page">
      ${topbar(lang, homePath(lang))}
      <main class="content">
        <header class="card seo-game">
          <img class="press-icon" src="${KIT}/synapse-dojo-icon-512.png" width="96" height="96" alt="" />
          <h1>${esc(p.title)}</h1>
          <p class="seo-lead">${esc(p.lead)}</p>
          <a class="btn primary big seo-play" href="${KIT}/${ZIP_PATH}" download="${ZIP_NAME}">⬇️ ${esc(p.zip)}</a>
          <p class="row"><a class="btn" href="${storeHref(lang, 'kit-stampa')}" rel="noopener">▶ Google Play</a> <a class="btn" href="${APPGALLERY}" rel="noopener">▶ AppGallery</a></p>
        </header>
        <section class="card press-section">
          <h2>${esc(p.shortH)}</h2>
          <p>${esc(p.short)}</p>
        </section>
        <section class="card press-section">
          <h2>${esc(p.factsH)}</h2>
          <dl class="press-facts">${p.facts.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
        </section>
        <section class="card press-section">
          <h2>${esc(p.diffH)}</h2>
          <ul>${p.diff.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>
        </section>
        <section class="card press-section">
          <h2>${esc(p.imagesH)}</h2>
          <p class="muted">${esc(p.imagesNote)}</p>
          <ul class="press-files">
            <li>${link(`${KIT}/synapse-dojo-icon-512.png`, p.icon)}</li>
            <li>${link('/icon.svg', p.iconSvg)}</li>
            <li>${link(`${KIT}/synapse-dojo-feature-graphic-1024x500.png`, p.feature)}</li>
          </ul>
          <a href="${KIT}/synapse-dojo-feature-graphic-1024x500.png"><img class="press-feature" src="${KIT}/synapse-dojo-feature-graphic-1024x500.png" width="1024" height="500" loading="lazy" alt="${esc(p.feature)}" /></a>
          ${shots.join('\n          ')}
        </section>
        <section class="card press-section">
          <h2>${esc(p.linksH)}</h2>
          <ul>${p.links.map(([k, v]) => `<li>${esc(k)}: ${link(v, v.replace(/^https:\/\//, ''))}</li>`).join('')}<li>Google Play: ${link(storeHref(lang, 'kit-stampa'), 'play.google.com/store/apps/details?id=com.synapsedojo.app')}</li><li>AppGallery: ${link(APPGALLERY, APPGALLERY.replace(/^https:\/\//, ''))}</li>${SOCIAL.map((s) => `<li>${s.name}: ${link(s.url, s.url.replace(/^https:\/\/(www\.)?/, ''))}</li>`).join('')}</ul>
        </section>
        <section class="card press-section">
          <h2>${esc(p.contactH)}</h2>
          <p>${esc(p.contact)} <!--email_off--><a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a><!--/email_off--></p>
        </section>
        ${langLinks(lang, pressPath, PRESS_LANGS)}
        ${footer(lang)}
      </main>
    </div></div>`;
  return pageHtml({
    lang,
    title: `${p.title} | Synapse Dojo`,
    description: p.lead,
    path,
    alternates: pressPath,
    langs: PRESS_LANGS,
    ld: { '@context': 'https://schema.org', '@graph': [{ '@type': 'WebPage', name: p.title, url: abs(path), inLanguage: tag(lang), about: app(lang) }] },
    body,
  });
}

/** CRC-32 of a buffer, as ZIP files want it. */
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** A ZIP of the given files, stored without compression (PNG files are already compressed). */
function zip(files) {
  const date = ((2026 - 1980) << 9) | (11 << 5) | 28; // fixed, so every build makes the same file
  const locals = [];
  const central = [];
  let offset = 0;
  for (const { name, data } of files) {
    const n = Buffer.from(name, 'utf8');
    const crc = crc32(data);
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0);
    head.writeUInt16LE(20, 4);
    head.writeUInt16LE(0x0800, 6); // UTF-8 names
    head.writeUInt16LE(0, 8); // stored
    head.writeUInt16LE(0, 10);
    head.writeUInt16LE(date, 12);
    head.writeUInt32LE(crc, 14);
    head.writeUInt32LE(data.length, 18);
    head.writeUInt32LE(data.length, 22);
    head.writeUInt16LE(n.length, 26);
    head.writeUInt16LE(0, 28);
    locals.push(head, n, data);
    const dir = Buffer.alloc(46);
    dir.writeUInt32LE(0x02014b50, 0);
    dir.writeUInt16LE(20, 4);
    dir.writeUInt16LE(20, 6);
    dir.writeUInt16LE(0x0800, 8);
    dir.writeUInt16LE(0, 10);
    dir.writeUInt16LE(0, 12);
    dir.writeUInt16LE(date, 14);
    dir.writeUInt32LE(crc, 16);
    dir.writeUInt32LE(data.length, 20);
    dir.writeUInt32LE(data.length, 24);
    dir.writeUInt16LE(n.length, 28);
    dir.writeUInt32LE(offset, 42);
    central.push(dir, n);
    offset += head.length + n.length + data.length;
  }
  const cd = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(cd.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, end]);
}

/** The fact sheet as plain text, first file in the ZIP. */
function factSheet() {
  return ['en', 'it']
    .map((lang) => {
      const p = PRESS[lang];
      return [
        `${p.title.toUpperCase()} · SYNAPSE DOJO`,
        '',
        p.short,
        '',
        ...p.facts.map(([k, v]) => `${k}: ${v}`),
        '',
        `${p.diffH}:`,
        ...p.diff.map((d) => `- ${d}`),
        '',
        ...p.links.map(([k, v]) => `${k}: ${v}`),
        `Google Play: ${PLAY_STORE}`,
        `AppGallery: ${APPGALLERY}`,
        ...SOCIAL.map((s) => `${s.name}: ${s.url}`),
        '',
        `${p.contact} ${CONTACT_EMAIL}`,
      ].join('\r\n');
    })
    .join('\r\n\r\n----------------------------------------\r\n\r\n');
}

function pressZip() {
  const files = [
    { name: 'synapse-dojo/README.txt', data: Buffer.from(`﻿${factSheet()}`, 'utf8') /* BOM: Windows Notepad then reads it as UTF-8 */ },
    { name: 'synapse-dojo/icon-512.png', data: readFileSync(join(KIT_DIR, 'synapse-dojo-icon-512.png')) },
    { name: 'synapse-dojo/icon.svg', data: readFileSync(join(ROOT, 'public', 'icon.svg')) },
    { name: 'synapse-dojo/feature-graphic-1024x500.png', data: readFileSync(join(KIT_DIR, 'synapse-dojo-feature-graphic-1024x500.png')) },
    ...VARIANTS.flatMap((v) => SHOTS.map((s) => ({ name: `synapse-dojo/screenshots/${v}/${s}.png`, data: readFileSync(join(KIT_DIR, 'screenshots', v, `${s}.png`)) }))),
  ];
  writeFileSync(join(DIST, 'press-kit', ZIP_PATH), zip(files));
}

// ---------- write the pages and the sitemap ----------

/** URL path → file in dist: "/it/games/" → it/games/index.html, "/games/stroop-test" → games/stroop-test.html. */
const fileFor = (path) => join(DIST, path.endsWith('/') ? `${path}index.html` : `${path}.html`);
function write(path, html) {
  const file = fileFor(path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html);
}

const urls = [];
for (const { code } of LANGS) {
  write(homePath(code), homePage(code));
  if (code !== 'en') urls.push(homePath(code)); // "/" is already in public/sitemap.xml
  write(gamesPath(code), hubPage(code));
  urls.push(gamesPath(code));
  write(dailyPath(code), dailyPage(code));
  urls.push(dailyPath(code));
  write(challengePath(code), challengePage(code));
  urls.push(challengePath(code));
  write(sudokuPath(code), sudokuPage(code));
  urls.push(sudokuPath(code));
  for (const ex of EXERCISES) {
    write(gamePath(code, ex.id), gamePage(code, ex));
    urls.push(gamePath(code, ex.id));
  }
}
for (const { code } of TECH_LANGS) {
  for (const id of Object.keys(SUDOKU_TECH_SLUGS)) {
    write(techPath(code, id), techPage(code, id));
    urls.push(techPath(code, id));
  }
}
for (const { code } of PRESS_LANGS) {
  write(pressPath(code), pressPage(code));
  urls.push(pressPath(code));
}
pressZip();
rmSync(join(DIST, 'game.html'));

/** The last change to what the pages are made of, as the sitemap's date (today if git is not available). */
let lastmod = new Date().toISOString().slice(0, 10);
try {
  const out = execFileSync('git', ['log', '-1', '--format=%cs', '--', 'src/locales', 'src/exercises', 'src/seoPages.ts', 'src/sudoku/lessons.ts', 'src/sudoku/lessons', 'src/sudoku/belts.ts', 'scripts/build-seo-pages.mjs', 'game.html', 'index.html'], { cwd: ROOT, encoding: 'utf8' }).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(out)) lastmod = out;
} catch {
  /* not a git checkout */
}
// The texts of a duel link's preview in chat apps (functions/d/[code].ts): nicknames, game names and two lines.
mkdirSync(join(DIST, 'duel-preview'), { recursive: true });
for (const { code } of LANGS) {
  const nick = locales[code].nicknames ?? locales.en.nicknames;
  const preview = {
    adjectives: nick.adjectives,
    animals: nick.animals,
    nick: t(code, 'board.nick'),
    games: Object.fromEntries(EXERCISES.map((e) => [e.id, t(code, `ex.${e.id}.name`)])),
    title: t(code, 'duel.previewTitle'),
    titleSeries: t(code, 'duel.previewSeries'),
    titleTeam: t(code, 'duel.previewTeam'),
    desc: t(code, 'duel.previewDesc'),
  };
  writeFileSync(join(DIST, 'duel-preview', `${code}.json`), JSON.stringify(preview));
}

const sitemapFile = join(DIST, 'sitemap.xml');
const sitemap = readFileSync(sitemapFile, 'utf8');
const entries = urls
  .map((u) => `  <url>\n    <loc>${abs(u)}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>${/^\/[a-z-]+\/$/.test(u) && u !== '/games/' ? '0.9' : u.endsWith('/') ? '0.8' : '0.7'}</priority>\n  </url>`)
  .join('\n');
if (!sitemap.includes('</urlset>')) fail('dist/sitemap.xml has no </urlset>');
writeFileSync(sitemapFile, sitemap.replace('</urlset>', `${entries}\n</urlset>`));

console.log(`build-seo-pages: ${urls.length} pages (${EXERCISES.length} games × ${LANGS.length} languages + home pages, indexes, daily challenge, challenges and press kit), sitemap updated.`);
