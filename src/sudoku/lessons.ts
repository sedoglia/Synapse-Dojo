/**
 * The texts of the Synapse Sudoku Dojo's lessons: a name, three short steps (segmenting, Mayer 2009) and a tip, per technique.
 * Each step goes with a stage of the animation on a real grid: where to look, the pattern, what it gives.
 * `{d}` is replaced by the digit(s) of the example on screen. English is built in; a language whose file is not
 * loaded yet falls back to it. Technique names keep the international name next to the translation, as players
 * search for them that way.
 */
import type { LessonId } from './belts';
import type { TechId } from './solver';

export interface LessonText {
  name: string;
  steps: [string, string, string];
  tip: string;
}

type Texts = Record<LessonId | 'nakedQuad' | 'hiddenQuad' | 'jellyfish', LessonText>;

const en: Texts = {
  rules: {
    name: 'The rules',
    steps: [
      'Every row must contain each digit exactly once.',
      'Every column too, and every box with a thick border.',
      'Some digits are given: find the others by logic, never by guessing.',
    ],
    tip: 'A good sudoku has exactly one solution, and logic alone always reaches it.',
  },
  fullHouse: {
    name: 'Last free cell',
    steps: ['Look for a row, column or box with only one empty cell.', 'Check which digit is missing from it.', 'That digit goes in the empty cell: {d}.'],
    tip: 'Always look for nearly full units first: they are the quickest wins.',
  },
  hiddenSingle: {
    name: 'Hidden single',
    steps: ['Pick a digit and a box (or row, or column) that still lacks it.', 'Cross out the cells where {d} cannot go: it is already in their row, column or box.', 'Only one cell is left: {d} goes there.'],
    tip: 'Go through the digits one by one, box by box: it is called scanning.',
  },
  scanning: {
    name: 'Scanning a 9×9 grid',
    steps: ['Choose a digit that already appears often, such as {d}.', 'In a box without it, follow the rows and columns where {d} already is: they rule out cells.', 'When a single cell survives in the box, that is where {d} goes.'],
    tip: 'Start from the digits that appear most: they rule out more cells.',
  },
  nakedSingle: {
    name: 'Naked single',
    steps: ['Pick an empty cell with many digits around it.', 'Rule out every digit already in its row, column and box.', 'Only one digit is left for it: {d}.'],
    tip: 'Useful when scanning by digit gets stuck: think by cell instead.',
  },
  candidates: {
    name: 'Candidates (notes)',
    steps: ['The candidates of a cell are the digits that can still go there.', 'Write them small in the cell, with the pencil ✏️, or let the game show them.', 'Every digit placed removes itself from the candidates of its row, column and box.'],
    tip: 'The harder techniques all work on candidates: from the orange belt you write them yourself.',
  },
  pointing: {
    name: 'Pointing (locked candidates)',
    steps: ['In a box, look at where {d} can still go.', 'All those cells lie on one row or column.', 'So {d} of that box is on that line: remove it from the rest of the line.'],
    tip: 'The box "points" along the line: wherever {d} ends up, the rest of the line cannot have it.',
  },
  claiming: {
    name: 'Claiming (box-line reduction)',
    steps: ['In a row or column, look at where {d} can still go.', 'All those cells are inside one box.', 'The line claims {d} in that box: remove it from the other cells of the box.'],
    tip: 'It is pointing the other way round: from the line to the box.',
  },
  nakedPair: {
    name: 'Naked pair',
    steps: ['Find two cells in the same unit with the same two candidates: {d}.', 'Those two digits must go in those two cells, in some order.', 'Remove them from every other cell of that unit.'],
    tip: 'Two cells, two digits, shared unit: the rest of the unit loses them.',
  },
  hiddenPair: {
    name: 'Hidden pair',
    steps: ['In a unit, look for two digits that can go in only the same two cells: {d}.', 'Those two cells must hold those two digits.', 'Remove every other candidate from those two cells.'],
    tip: 'The pair is "hidden" by other candidates: clearing them reveals a naked pair.',
  },
  nakedTriple: {
    name: 'Naked triple',
    steps: ['Find three cells in a unit whose candidates, together, are only three digits: {d}.', 'A cell may show just two of them: it still counts.', 'Those three digits are locked there: remove them from the rest of the unit.'],
    tip: 'Like the pair, with three: n cells holding n digits in all.',
  },
  hiddenTriple: {
    name: 'Hidden triple',
    steps: ['In a unit, find three digits that can go only in the same three cells: {d}.', 'Those cells must hold those digits.', 'Remove all other candidates from those three cells.'],
    tip: 'Hard to see: look for digits with few places in the unit.',
  },
  nakedQuad: {
    name: 'Naked quad',
    steps: ['Four cells of a unit with four candidates in all: {d}.', 'The four digits are locked in those cells.', 'Remove them from the rest of the unit.'],
    tip: 'Rare: it is the same idea as the pair and the triple.',
  },
  hiddenQuad: {
    name: 'Hidden quad',
    steps: ['Four digits of a unit that fit only in the same four cells: {d}.', 'Those cells must hold those digits.', 'Remove the other candidates from them.'],
    tip: 'Very rare: when you find one, a naked subset is usually easier to see.',
  },
  xWing: {
    name: 'X-Wing',
    steps: ['Find two rows where {d} can go in only two cells, and in the same two columns.', 'The four cells form a rectangle: {d} goes in two opposite corners.', 'Either way, both columns get their {d} there: remove it from the rest of those columns.'],
    tip: 'It works the same with two columns and two rows swapped.',
  },
  skyscraper: {
    name: 'Skyscraper',
    steps: ['Find two rows (or columns) where {d} has only two places each.', 'One end of each is on the same line: those are the base of two towers.', 'One of the two tops holds {d}: any cell seeing both tops cannot have it.'],
    tip: 'It is an X-Wing with one corner shifted.',
  },
  twoStringKite: {
    name: '2-String Kite',
    steps: ['Find a row and a column where {d} has only two places each.', 'One end of the row and one end of the column share a box.', 'One of the two free ends holds {d}: a cell seeing both cannot have it.'],
    tip: 'The two strings are tied together in the box.',
  },
  xyWing: {
    name: 'XY-Wing (Y-Wing)',
    steps: ['A pivot cell has two candidates, XY; two cells it sees have XZ and YZ.', 'Whatever the pivot holds, one of the two wings becomes Z: {d}.', 'Remove Z from any cell that sees both wings.'],
    tip: 'Look for cells with exactly two candidates: they are the bricks of every wing and chain.',
  },
  xyzWing: {
    name: 'XYZ-Wing',
    steps: ['A pivot has three candidates XYZ; two cells it sees have XZ and YZ.', 'Z is in the pivot or in one of the wings: {d}.', 'Remove Z from cells that see all three.'],
    tip: 'Like the XY-Wing, but the pivot also holds Z, so the target must see it too.',
  },
  wWing: {
    name: 'W-Wing',
    steps: ['Two cells far apart have the same two candidates.', 'A row, column or box where one of the digits has only two places joins them.', 'So one of the two cells holds the other digit: remove it from cells seeing both.'],
    tip: 'Two equal pairs and a strong link: three pieces, one deduction.',
  },
  swordfish: {
    name: 'Swordfish',
    steps: ['Find three rows where {d} can go only in the same three columns.', 'The three {d} of those rows must fill those three columns.', 'Remove {d} from the rest of those columns.'],
    tip: 'An X-Wing with three lines: some rows may show only two of the three cells.',
  },
  simpleColoring: {
    name: 'Simple colouring',
    steps: ['Follow {d} through units where it has only two places: they form a chain.', 'Colour the chain in two alternating colours: one colour is all true, the other all false.', 'A cell that sees both colours cannot be {d}; and a colour that sees itself is false.'],
    tip: 'It is the skyscraper and the kite, grown into a longer chain.',
  },
  uniqueRectangle: {
    name: 'Unique rectangle',
    steps: ['Four cells in two rows, two columns and two boxes, with the same two candidates in three of them.', 'If the fourth also became those two, the puzzle would have two solutions.', 'A good sudoku has one: remove those two digits from the fourth cell.'],
    tip: 'It only works because the puzzle has a single solution.',
  },
  jellyfish: {
    name: 'Jellyfish',
    steps: ['Four rows where {d} fits only in the same four columns.', 'Their four {d} fill those columns.', 'Remove {d} from the rest of the columns.'],
    tip: 'The biggest fish: rare, and almost always replaced by something simpler.',
  },
  finnedXWing: {
    name: 'Finned X-Wing',
    steps: ['An X-Wing on {d}, but one row has an extra cell, the fin, inside a box.', 'Either the X-Wing holds or {d} is in the fin.', 'Remove {d} from cells that are in the X-Wing\'s columns and in the fin\'s box.'],
    tip: 'Only cells that the fin sees can lose the digit.',
  },
  xChain: {
    name: 'X-Chain',
    steps: ['Follow {d} through cells joined alternately by strong links (only two places) and weak links (they see each other).', 'The chain starts and ends with a strong link: one of its two ends holds {d}.', 'Remove {d} from cells that see both ends.'],
    tip: 'The longer brother of the skyscraper and the kite.',
  },
  xyChain: {
    name: 'XY-Chain',
    steps: ['Join cells with two candidates, each sharing a digit with the next.', 'If the first cell is not {d}, the chain forces the last to be {d}.', 'So one end is {d}: remove it from cells that see both ends.'],
    tip: 'An XY-Wing is the shortest XY-Chain, with three cells.',
  },
  forcingChain: {
    name: 'Forcing chain (contradiction)',
    steps: ['Pick a cell with two candidates and suppose it holds {d}.', 'Follow the singles that come from it: they lead to a contradiction (a cell or a unit left without options).', 'So {d} is wrong there, and the cell takes the other candidate.'],
    tip: 'It is not guessing: the contradiction is proven step by step, and it is the last tool of the dan.',
  },
};


/**
 * The other languages' lessons live in src/sudoku/lessons/<lang>.json (name, three steps, tip per lesson), loaded
 * only when the Synapse Sudoku Dojo opens (lessonsLoad.ts), so they never weigh on the app's first load.
 */
export type LessonFile = Record<string, [string, string, string, string, string]>;
const TEXTS: Record<string, Partial<Texts>> = { en };

/** Adds a language's lessons, from its JSON file. */
export function registerLessons(lang: string, file: LessonFile) {
  const texts: Partial<Texts> = {};
  for (const [id, [name, a, b, c, tip]] of Object.entries(file)) texts[id as keyof Texts] = { name, steps: [a, b, c], tip };
  TEXTS[lang] = texts;
}

export const lessonsLoaded = (lang: string) => lang in TEXTS;

/** The technique pages' texts, in every language with written lessons. */
export const PAGE_TEXTS: Record<string, { lead: string; title: string; try: string; belt: string; all: string }> = {
  en: {
    title: '{name}: sudoku technique explained',
    lead: 'How to solve sudoku with {name}, explained in three steps. Then try it on a real grid, free and with no ads.',
    try: 'Try it on a real grid',
    belt: 'Belt',
    all: 'All the techniques',
  },
  it: {
    title: '{name}: la tecnica del sudoku spiegata',
    lead: 'Come risolvere il sudoku con {name}, spiegato in tre passi. Poi provalo su una griglia vera, gratis e senza pubblicità.',
    try: 'Provala su una griglia vera',
    belt: 'Cintura',
    all: 'Tutte le tecniche',
  },
  es: { title: "{name}: la técnica de sudoku explicada", lead: "Cómo resolver sudokus con {name}, explicado en tres pasos. Luego pruébalo en una cuadrícula real, gratis y sin anuncios.", try: "Pruébala en una cuadrícula real", belt: "Cinturón", all: "Todas las técnicas" },
  pt: { title: "{name}: a técnica de sudoku explicada", lead: "Como resolver sudoku com {name}, explicado em três passos. Depois experimente numa grade de verdade, grátis e sem anúncios.", try: "Experimente numa grade de verdade", belt: "Faixa", all: "Todas as técnicas" },
  fr: { title: "{name} : la technique de sudoku expliquée", lead: "Comment résoudre un sudoku avec {name}, expliqué en trois étapes. Puis essayez sur une vraie grille, gratuitement et sans publicité.", try: "Essayer sur une vraie grille", belt: "Ceinture", all: "Toutes les techniques" },
  de: { title: "{name}: die Sudoku-Technik erklärt", lead: "Wie man Sudoku mit {name} löst, in drei Schritten erklärt. Dann probier es an einem echten Gitter aus, kostenlos und ohne Werbung.", try: "An einem echten Gitter ausprobieren", belt: "Gürtel", all: "Alle Techniken" },
  pl: { title: "{name}: technika sudoku wyjaśniona", lead: "Jak rozwiązywać sudoku techniką {name}, w trzech krokach. Potem wypróbuj ją na prawdziwej planszy, za darmo i bez reklam.", try: "Wypróbuj na prawdziwej planszy", belt: "Pas", all: "Wszystkie techniki" },
  ru: { title: "{name}: приём судоку с объяснением", lead: "Как решать судоку приёмом «{name}» — в трёх шагах. Затем попробуйте на настоящей сетке, бесплатно и без рекламы.", try: "Попробовать на настоящей сетке", belt: "Пояс", all: "Все приёмы" },
  uk: { title: "{name}: прийом судоку з поясненням", lead: "Як розв'язувати судоку прийомом «{name}» — у трьох кроках. Потім спробуйте на справжній сітці, безкоштовно й без реклами.", try: "Спробувати на справжній сітці", belt: "Пояс", all: "Усі прийоми" },
  tr: { title: "{name}: sudoku tekniği anlatımı", lead: "{name} ile sudoku nasıl çözülür, üç adımda anlatım. Sonra gerçek bir tabloda dene, ücretsiz ve reklamsız.", try: "Gerçek bir tabloda dene", belt: "Kuşak", all: "Tüm teknikler" },
  ar: { title: "{name}: شرح تقنية السودوكو", lead: "كيف تحل السودوكو بتقنية {name}، مشروحة في ثلاث خطوات. ثم جرّبها على شبكة حقيقية، مجانًا وبلا إعلانات.", try: "جرّبها على شبكة حقيقية", belt: "الحزام", all: "كل التقنيات" },
  fa: { title: "{name}: توضیح تکنیک سودوکو", lead: "چگونه سودوکو را با {name} حل کنیم، در سه گام. بعد آن را روی یک جدول واقعی امتحان کن، رایگان و بدون تبلیغ.", try: "روی یک جدول واقعی امتحان کن", belt: "کمربند", all: "همهٔ تکنیک‌ها" },
  ur: { title: "{name}: سوڈوکو تکنیک کی وضاحت", lead: "{name} سے سوڈوکو کیسے حل کریں، تین قدموں میں۔ پھر اسے ایک اصلی گرڈ پر آزمائیں، مفت اور اشتہارات کے بغیر۔", try: "اصلی گرڈ پر آزمائیں", belt: "بیلٹ", all: "تمام تکنیکیں" },
  hi: { title: "{name}: सुडोकू तकनीक समझाई गई", lead: "{name} से सुडोकू कैसे हल करें, तीन चरणों में समझाया गया। फिर इसे एक असली ग्रिड पर आज़माएँ, मुफ़्त और बिना विज्ञापनों के।", try: "असली ग्रिड पर आज़माएँ", belt: "बेल्ट", all: "सभी तकनीकें" },
  mr: { title: "{name}: सुडोकू तंत्र समजावले", lead: "{name} वापरून सुडोकू कसा सोडवायचा, तीन टप्प्यांत. मग खऱ्या ग्रिडवर करून पाहा, मोफत आणि जाहिरातींशिवाय.", try: "खऱ्या ग्रिडवर करून पाहा", belt: "पट्टा", all: "सर्व तंत्रे" },
  bn: { title: "{name}: সুডোকু কৌশলের ব্যাখ্যা", lead: "{name} দিয়ে কীভাবে সুডোকু সমাধান করবেন, তিন ধাপে ব্যাখ্যা। তারপর একটি আসল গ্রিডে চেষ্টা করুন, বিনামূল্যে ও বিজ্ঞাপন ছাড়া।", try: "আসল গ্রিডে চেষ্টা করুন", belt: "বেল্ট", all: "সব কৌশল" },
  ta: { title: "{name}: சுடோகு நுட்பம் விளக்கம்", lead: "{name} மூலம் சுடோகுவை எப்படித் தீர்ப்பது, மூன்று படிகளில். பிறகு ஓர் உண்மையான கட்டத்தில் முயலுங்கள், இலவசமாக, விளம்பரமின்றி.", try: "உண்மையான கட்டத்தில் முயலுங்கள்", belt: "பட்டை", all: "அனைத்து நுட்பங்களும்" },
  te: { title: "{name}: సుడోకు పద్ధతి వివరణ", lead: "{name}తో సుడోకు ఎలా పరిష్కరించాలో మూడు దశల్లో. తర్వాత నిజమైన గ్రిడ్‌పై ప్రయత్నించండి, ఉచితంగా, ప్రకటనలు లేకుండా.", try: "నిజమైన గ్రిడ్‌పై ప్రయత్నించండి", belt: "బెల్ట్", all: "అన్ని పద్ధతులు" },
  th: { title: "{name}: อธิบายเทคนิคซูโดกุ", lead: "วิธีแก้ซูโดกุด้วย {name} อธิบายในสามขั้นตอน แล้วลองกับตารางจริง ฟรีและไม่มีโฆษณา", try: "ลองกับตารางจริง", belt: "สาย", all: "เทคนิคทั้งหมด" },
  vi: { title: "{name}: giải thích kỹ thuật sudoku", lead: "Cách giải sudoku bằng {name}, giải thích trong ba bước. Sau đó thử trên một lưới thật, miễn phí và không quảng cáo.", try: "Thử trên một lưới thật", belt: "Đai", all: "Tất cả kỹ thuật" },
  id: { title: "{name}: teknik sudoku dijelaskan", lead: "Cara menyelesaikan sudoku dengan {name}, dijelaskan dalam tiga langkah. Lalu coba di kisi sungguhan, gratis dan tanpa iklan.", try: "Coba di kisi sungguhan", belt: "Sabuk", all: "Semua teknik" },
  ja: { title: "{name}：数独テクニックの解説", lead: "{name}を使った数独の解き方を3ステップで解説。そのあと本物の盤面で試してみましょう。無料・広告なし。", try: "本物の盤面で試す", belt: "帯", all: "すべてのテクニック" },
  ko: { title: "{name}: 스도쿠 기법 설명", lead: "{name}으로 스도쿠를 푸는 방법을 세 단계로 설명해요. 그다음 실제 그리드에서 무료로, 광고 없이 연습해 보세요.", try: "실제 그리드에서 해 보기", belt: "띠", all: "모든 기법" },
  zh: { title: "{name}：数独技巧详解", lead: "用{name}解数独，三步讲清楚。然后在真实题目上试一试，免费且无广告。", try: "在真实题目上试一试", belt: "段位", all: "全部技巧" },
  'zh-TW': { title: "{name}：數獨技巧詳解", lead: "用{name}解數獨，三步講清楚。然後在真實題目上試一試，免費且無廣告。", try: "在真實題目上試一試", belt: "段位", all: "全部技巧" },
};

export function lessonText(lang: string, id: LessonId | TechId): LessonText {
  return (TEXTS[lang] ?? en)[id as keyof Texts] ?? en[id as keyof Texts];
}

/** Languages whose lessons are written: every language of the app (the technique pages exist in these). */
export const LESSON_LANGS = Object.keys(PAGE_TEXTS);
