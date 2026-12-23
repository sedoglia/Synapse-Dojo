// The texts of the optional reminders (server/push.ts), in the app's 25 languages. Short, never pushy: what is
// waiting, nothing about streaks to lose (docs/basi-scientifiche.md §2.12).

/** 'daily': today's sudoku; 'mind': the daily challenge of the brain training; 'duel': a challenge was played. */
export type PushKind = 'daily' | 'mind' | 'duel';

const TEXTS: Record<string, Record<PushKind, [string, string]>> = {
  en: { daily: ["Today's sudoku is ready", 'A new grid of your belt is waiting in the Synapse Sudoku Dojo.'], mind: ["The daily challenge is ready", "A new lock to open, and your games are waiting."], duel: ['Your challenge has been played', 'Open the Dojo to see who was faster.'] },
  it: { daily: ['Il sudoku di oggi è pronto', 'Una nuova griglia della tua cintura ti aspetta nel Synapse Dojo del Sudoku.'], mind: ["La sfida del giorno è pronta", "C'è un nuovo lucchetto da aprire, e i tuoi giochi ti aspettano."], duel: ['La tua sfida è stata giocata', 'Apri il Dojo per scoprire chi è stato più veloce.'] },
  es: { daily: ['El sudoku de hoy está listo', 'Una nueva cuadrícula de tu cinturón te espera en el Synapse Dojo del Sudoku.'], mind: ["El reto del día está listo", "Hay un candado nuevo por abrir y tus juegos te esperan."], duel: ['Han jugado tu desafío', 'Abre el Dojo para ver quién fue más rápido.'] },
  pt: { daily: ['O sudoku de hoje está pronto', 'Uma nova grade da sua faixa espera por você no Synapse Dojo do Sudoku.'], mind: ["O desafio do dia está pronto", "Há um novo cadeado para abrir, e seus jogos esperam por você."], duel: ['Seu desafio foi jogado', 'Abra o Dojo para ver quem foi mais rápido.'] },
  fr: { daily: ['Le sudoku du jour est prêt', 'Une nouvelle grille de votre ceinture vous attend au Synapse Dojo du Sudoku.'], mind: ["Le défi du jour est prêt", "Un nouveau cadenas à ouvrir, et tes jeux t'attendent."], duel: ['Votre défi a été joué', 'Ouvrez le Dojo pour voir qui a été le plus rapide.'] },
  de: { daily: ['Das Sudoku von heute ist da', 'Ein neues Gitter deines Gürtels wartet im Synapse Sudoku-Dojo.'], mind: ["Das Tagesrätsel ist da", "Ein neues Schloss zum Knacken, und deine Spiele warten auf dich."], duel: ['Deine Herausforderung wurde gespielt', 'Öffne das Dojo und sieh, wer schneller war.'] },
  pl: { daily: ['Dzisiejsze sudoku jest gotowe', 'Nowa plansza twojego pasa czeka w Synapse Dojo Sudoku.'], mind: ["Wyzwanie dnia jest gotowe", "Czeka nowa kłódka do otwarcia i twoje gry."], duel: ['Ktoś zagrał w twoje wyzwanie', 'Otwórz Dojo i zobacz, kto był szybszy.'] },
  ru: { daily: ['Судоку дня готово', 'Новая сетка вашего пояса ждёт в Synapse Додзё судоку.'], mind: ["Задача дня готова", "Вас ждут новый замок и ваши игры."], duel: ['Ваш вызов сыгран', 'Откройте Додзё и узнайте, кто был быстрее.'] },
  uk: { daily: ['Судоку дня готове', 'Нова сітка вашого пояса чекає в Synapse Додзьо судоку.'], mind: ["Завдання дня готове", "На вас чекають новий замок і ваші ігри."], duel: ['Ваш виклик зіграно', 'Відкрийте Додзьо й дізнайтеся, хто був швидшим.'] },
  tr: { daily: ['Bugünün sudokusu hazır', 'Kuşağına uygun yeni bir tablo Synapse Sudoku Dojo’sunda seni bekliyor.'], mind: ["Günün bulmacası hazır", "Açılacak yeni bir kilit var, oyunların da seni bekliyor."], duel: ['Meydan okuman oynandı', 'Kimin daha hızlı olduğunu görmek için Dojo’yu aç.'] },
  ar: { daily: ['سودوكو اليوم جاهز', 'شبكة جديدة من حزامك تنتظرك في Synapse دوجو السودوكو.'], mind: ["تحدّي اليوم جاهز", "قفل جديد ينتظر أن تفتحه، وألعابك في انتظارك."], duel: ['تم لعب تحديك', 'افتح الدوجو لترى من كان أسرع.'] },
  fa: { daily: ['سودوکوی امروز آماده است', 'یک جدول تازه از کمربند تو در Synapse دوجوی سودوکو منتظر است.'], mind: ["چالش امروز آماده است", "یک قفل تازه برای باز کردن هست و بازی‌هایت منتظرند."], duel: ['چالش تو بازی شد', 'دوجو را باز کن و ببین چه کسی سریع‌تر بود.'] },
  ur: { daily: ['آج کا سوڈوکو تیار ہے', 'آپ کی بیلٹ کا ایک نیا گرڈ Synapse سوڈوکو ڈوجو میں انتظار کر رہا ہے۔'], mind: ["آج کا چیلنج تیار ہے", "کھولنے کے لیے ایک نیا تالا ہے، اور آپ کے کھیل منتظر ہیں۔"], duel: ['آپ کا چیلنج کھیلا گیا', 'ڈوجو کھولیں اور دیکھیں کون زیادہ تیز تھا۔'] },
  hi: { daily: ['आज का सुडोकू तैयार है', 'Synapse सुडोकू डोजो में आपकी बेल्ट का एक नया ग्रिड इंतज़ार कर रहा है।'], mind: ["आज की चुनौती तैयार है", "खोलने के लिए एक नया ताला है, और आपके खेल इंतज़ार कर रहे हैं।"], duel: ['आपकी चुनौती खेली गई', 'डोजो खोलें और देखें कि कौन तेज़ था।'] },
  mr: { daily: ['आजचा सुडोकू तयार आहे', 'Synapse सुडोकू डोजोमध्ये तुमच्या बेल्टचा नवा ग्रिड वाट पाहत आहे.'], mind: ["आजचे आव्हान तयार आहे", "उघडण्यासाठी एक नवे कुलूप आहे, आणि तुमचे खेळ वाट पाहत आहेत."], duel: ['तुमचे आव्हान खेळले गेले', 'डोजो उघडा आणि कोण जास्त वेगवान होते ते पाहा.'] },
  bn: { daily: ['আজকের সুডোকু তৈরি', 'Synapse সুডোকু ডোজোতে আপনার বেল্টের একটি নতুন গ্রিড অপেক্ষা করছে।'], mind: ["আজকের চ্যালেঞ্জ তৈরি", "খোলার জন্য একটি নতুন তালা আছে, আর আপনার খেলাগুলো অপেক্ষা করছে।"], duel: ['আপনার চ্যালেঞ্জ খেলা হয়েছে', 'ডোজো খুলে দেখুন কে বেশি দ্রুত ছিল।'] },
  ta: { daily: ['இன்றைய சுடோகு தயார்', 'Synapse சுடோகு டோஜோவில் உங்கள் பெல்ட்டின் புதிய கட்டம் காத்திருக்கிறது.'], mind: ["இன்றைய சவால் தயார்", "திறக்க ஒரு புதிய பூட்டு உள்ளது, உங்கள் விளையாட்டுகளும் காத்திருக்கின்றன."], duel: ['உங்கள் சவால் விளையாடப்பட்டது', 'யார் வேகமாக இருந்தார் என்று பார்க்க டோஜோவைத் திறக்கவும்.'] },
  te: { daily: ['ఈరోజు సుడోకు సిద్ధం', 'Synapse సుడోకు డోజోలో మీ బెల్ట్‌కు చెందిన కొత్త గ్రిడ్ ఎదురుచూస్తోంది.'], mind: ["నేటి సవాలు సిద్ధం", "తెరవడానికి ఒక కొత్త తాళం ఉంది, మీ ఆటలు కూడా ఎదురుచూస్తున్నాయి."], duel: ['మీ సవాలు ఆడబడింది', 'ఎవరు వేగంగా ఉన్నారో చూడటానికి డోజోను తెరవండి.'] },
  th: { daily: ['ซูโดกุวันนี้พร้อมแล้ว', 'ตารางใหม่ระดับสายของคุณรออยู่ใน Synapse โดโจซูโดกุ'], mind: ["ภารกิจประจำวันพร้อมแล้ว", "มีแม่กุญแจใหม่ให้ไข และเกมของคุณรออยู่"], duel: ['มีคนเล่นคำท้าของคุณแล้ว', 'เปิดโดโจเพื่อดูว่าใครเร็วกว่า'] },
  vi: { daily: ['Sudoku hôm nay đã sẵn sàng', 'Một lưới mới theo đai của bạn đang chờ trong Synapse Võ đường Sudoku.'], mind: ["Thử thách hằng ngày đã sẵn sàng", "Có một ổ khóa mới để mở, và các trò chơi đang chờ bạn."], duel: ['Thử thách của bạn đã được chơi', 'Mở Võ đường để xem ai nhanh hơn.'] },
  id: { daily: ['Sudoku hari ini sudah siap', 'Kisi baru sesuai sabukmu menunggu di Synapse Dojo Sudoku.'], mind: ["Tantangan harian sudah siap", "Ada gembok baru untuk dibuka, dan permainanmu menunggu."], duel: ['Tantanganmu sudah dimainkan', 'Buka Dojo untuk melihat siapa yang lebih cepat.'] },
  ja: { daily: ['今日の数独ができました', 'Synapse 数独道場であなたの帯の新しい盤面が待っています。'], mind: ["今日のチャレンジができました", "新しい錠前とあなたのゲームが待っています。"], duel: ['あなたの挑戦がプレイされました', '道場を開いて、どちらが速かったか確かめましょう。'] },
  ko: { daily: ['오늘의 스도쿠가 준비됐어요', 'Synapse 스도쿠 도장에서 내 띠의 새 그리드가 기다리고 있어요.'], mind: ["오늘의 도전이 준비됐어요", "새 자물쇠와 내 게임들이 기다리고 있어요."], duel: ['내 도전이 플레이됐어요', '도장을 열어 누가 더 빨랐는지 확인하세요.'] },
  zh: { daily: ['今日数独已就绪', 'Synapse 数独道场里有一道适合你段位的新题在等你。'], mind: ["今日挑战已就绪", "有一把新锁等你打开，你的游戏也在等你。"], duel: ['你的挑战已有人完成', '打开道场，看看谁更快。'] },
  'zh-TW': { daily: ['今日數獨已就緒', 'Synapse 數獨道場裡有一道適合你段位的新題在等你。'], mind: ["今日挑戰已就緒", "有一把新鎖等你打開，你的遊戲也在等你。"], duel: ['你的挑戰已有人完成', '打開道場，看看誰更快。'] },
};

/** Title and body of a reminder in a language (English if the language is unknown). */
export function pushText(lang: string, kind: PushKind, vars: Record<string, string> = {}): { title: string; body: string } {
  const pair = (TEXTS[lang] ?? TEXTS[lang.split('-')[0]] ?? TEXTS.en)[kind];
  const fill = (s: string) => s.replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? '');
  return { title: fill(pair[0]), body: fill(pair[1]) };
}
