// UI strings. Add a new language by adding a key here and to every
// { bn, en, ar } object in src/data/. RTL languages go in RTL_LANGS.

export const LANGS = [
  { code: 'bn', label: 'বাংলা' },
  { code: 'en', label: 'English' },
  { code: 'ar', label: 'العربية' },
];

export const RTL_LANGS = new Set(['ar']);

const STRINGS = {
  appTitle: { bn: 'হজ প্রশিক্ষণ ৩D', en: 'Hajj Training 3D', ar: 'التدريب على الحج ثلاثي الأبعاد' },
  tamattu: { bn: 'হজে তামাত্তু', en: 'Hajj al-Tamattu', ar: 'حج التمتع' },
  umrah: { bn: 'উমরা', en: 'Umrah', ar: 'العمرة' },
  hajj: { bn: 'হজ', en: 'Hajj', ar: 'الحج' },
  day: { bn: 'জিলহজ', en: 'Dhul Hijjah', ar: 'ذو الحجة' },
  anyDay: { bn: 'হজের আগে', en: 'Before Hajj', ar: 'قبل الحج' },
  start: { bn: 'শুরু করুন', en: 'Start', ar: 'ابدأ' },
  next: { bn: 'পরের ধাপ', en: 'Next step', ar: 'الخطوة التالية' },
  prev: { bn: 'আগের ধাপ', en: 'Previous', ar: 'السابق' },
  duas: { bn: 'দোয়া', en: 'Duas', ar: 'الأدعية' },
  howTo: { bn: 'কী করবেন', en: 'What to do', ar: 'ماذا تفعل' },
  playArabic: { bn: '▶ আরবি', en: '▶ Arabic', ar: '▶ استمع' },
  playBoth: { bn: '▶ আরবি + অর্থ', en: '▶ Arabic + meaning', ar: '▶ مع المعنى' },
  listenGuide: { bn: '🔊 নির্দেশনা শুনুন', en: '🔊 Listen to guide', ar: '🔊 استمع للإرشاد' },
  autoGuide: { bn: 'প্রতি ধাপে নিজে থেকে পড়ে শোনাবে', en: 'Read each step aloud automatically', ar: 'قراءة كل خطوة تلقائيًا' },
  noVoice: {
    bn: 'এই ব্রাউজারে বাংলা বা আরবি ভয়েস পাওয়া যায়নি। ভালো ভয়েসের জন্য Microsoft Edge বা Google Chrome ব্যবহার করুন।',
    en: 'No Arabic or English voice found in this browser. Use Microsoft Edge or Google Chrome for good voices.',
    ar: 'لا يتوفر صوت عربي في هذا المتصفح. استخدم Microsoft Edge أو Google Chrome.',
  },
  sceneSoon: {
    bn: 'এই ধাপের ৩D দৃশ্য শীঘ্রই আসছে। আপাতত নিচের নির্দেশনা পড়ে "সম্পন্ন" চাপুন।',
    en: 'The 3D scene for this step is coming soon. For now, read the guide and press "Done".',
    ar: 'المشهد ثلاثي الأبعاد لهذه الخطوة قريبًا. اقرأ الإرشادات واضغط "تم".',
  },
  done: { bn: 'সম্পন্ন ✓', en: 'Done ✓', ar: 'تم ✓' },
  completed: { bn: 'সম্পন্ন', en: 'Completed', ar: 'مكتمل' },
  round: { bn: 'চক্কর', en: 'Round', ar: 'الشوط' },
  of: { bn: '/', en: '/', ar: '/' },
  controls: {
    bn: 'চলাচল: W A S D / তীর চিহ্ন, অথবা নিচের বোতাম। মাউস টেনে ক্যামেরা ঘোরান।',
    en: 'Move: W A S D / arrow keys, or the buttons below. Drag to rotate the camera.',
    ar: 'التحرك: W A S D أو الأسهم أو الأزرار. اسحب لتدوير الكاميرا.',
  },
  wrongWay: {
    bn: '⚠ উল্টো দিকে যাচ্ছেন! কাবা আপনার বাম পাশে থাকবে।',
    en: '⚠ Wrong direction! Keep the Kaaba on your left.',
    ar: '⚠ الاتجاه خاطئ! اجعل الكعبة عن يسارك.',
  },
  goToStart: {
    bn: 'সবুজ বাতির দাগে (হাজরে আসওয়াদ বরাবর) যান, সেখান থেকে তাওয়াফ শুরু।',
    en: 'Go to the green line (in line with the Black Stone). Tawaf starts there.',
    ar: 'اذهب إلى الخط الأخضر بمحاذاة الحجر الأسود لتبدأ الطواف.',
  },
  roundDone: { bn: 'চক্কর সম্পন্ন! "বিসমিল্লাহি আল্লাহু আকবার"', en: 'Round complete! "Bismillah, Allahu Akbar"', ar: 'اكتمل الشوط! بسم الله والله أكبر' },
  yemeniZone: { bn: 'রুকনে ইয়ামানি → হাজরে আসওয়াদ: "রাব্বানা আতিনা..." পড়ুন', en: 'Yemeni Corner → Black Stone: recite "Rabbana atina..."', ar: 'بين الركنين: ربنا آتنا...' },
  tawafComplete: { bn: '৭ চক্কর সম্পন্ন! এখন মাকামে ইবরাহিমের পেছনে যান।', en: '7 rounds complete! Now go behind Maqam Ibrahim.', ar: 'اكتملت الأشواط السبعة! توجه خلف مقام إبراهيم.' },
  reachedMaqam: { bn: 'মাকামে ইবরাহিমে পৌঁছেছেন। এখানে ২ রাকাত নামাজ পড়ুন।', en: 'You reached Maqam Ibrahim. Pray 2 rakah here.', ar: 'وصلت إلى مقام إبراهيم. صلِّ ركعتين.' },
  autoWalk: { bn: 'স্বয়ংক্রিয় হাঁটা', en: 'Auto-walk', ar: 'مشي تلقائي' },
  stop: { bn: 'থামুন', en: 'Stop', ar: 'توقف' },
  // Miqat tasks
  task_ghusl: { bn: 'গোসল / অজু করুন', en: 'Take ghusl / wudu', ar: 'الاغتسال / الوضوء' },
  'task_ihram-clothes': { bn: 'ইহরামের কাপড় পরুন', en: 'Wear Ihram clothes', ar: 'لبس ثياب الإحرام' },
  task_niyyah: { bn: 'নিয়ত করুন', en: 'Make the intention', ar: 'النية' },
  task_talbiyah: { bn: 'তালবিয়া পড়ুন', en: 'Recite the Talbiyah', ar: 'التلبية' },
  'task_go-mina': { bn: 'মিনায় রওনা দিন', en: 'Set off for Mina', ar: 'التوجه إلى منى' },
  'task_pray-dhuhr-asr': { bn: 'যোহর ও আসর একসাথে পড়ুন', en: 'Pray Dhuhr & Asr together', ar: 'صلاة الظهر والعصر جمعًا' },
  'task_dua-qiblah': { bn: 'কিবলামুখী হয়ে দোয়া করুন', en: 'Make dua facing the Qiblah', ar: 'الدعاء مستقبل القبلة' },
  'task_wait-sunset': { bn: 'সূর্যাস্ত পর্যন্ত থাকুন', en: 'Stay until sunset', ar: 'البقاء حتى الغروب' },
  'task_pray-maghrib-isha': { bn: 'মাগরিব ও ইশা একসাথে পড়ুন', en: 'Pray Maghrib & Isha together', ar: 'صلاة المغرب والعشاء جمعًا' },
  'task_collect-pebbles': { bn: '৭টি কংকর কুড়ান', en: 'Pick up 7 pebbles', ar: 'التقاط ٧ حصيات' },
  'task_rest-night': { bn: 'রাত যাপন করুন', en: 'Spend the night', ar: 'المبيت' },
  'task_fajr-dua': { bn: 'ফজর পড়ে আলো ফোটা পর্যন্ত দোয়া', en: 'Pray Fajr, make dua until light', ar: 'صلاة الفجر والدعاء حتى الإسفار' },
  'task_confirm-sacrifice': { bn: 'কুরবানি হয়েছে কিনা নিশ্চিত হন', en: 'Confirm the sacrifice is done', ar: 'التأكد من ذبح الهدي' },
  task_haircut: { bn: 'চুল মুণ্ডন / ছোট করুন', en: 'Shave or trim hair', ar: 'الحلق أو التقصير' },
  'task_change-clothes': { bn: 'ইহরাম খুলে স্বাভাবিক পোশাক পরুন', en: 'Change into normal clothes', ar: 'لبس الثياب المعتادة' },
  ihramDone: { bn: 'আপনি এখন ইহরাম অবস্থায়। তাওয়াফের জন্য মসজিদুল হারামে চলুন।', en: 'You are now in Ihram. Proceed to Masjid al-Haram for Tawaf.', ar: 'أنت الآن محرم. توجه إلى المسجد الحرام للطواف.' },
  disclaimer: {
    bn: 'প্রশিক্ষণ প্রোটোটাইপ। মাসআলার জন্য নিজের আলেমের সাথে মিলিয়ে নিন।',
    en: 'Training prototype. Confirm rulings with your own scholar.',
    ar: 'نموذج تدريبي. راجع الأحكام مع أهل العلم.',
  },
  progress: { bn: 'অগ্রগতি', en: 'Progress', ar: 'التقدم' },
};

const store = {
  get: (k) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k, v) => {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* storage unavailable (private mode / sandbox) */
    }
  },
};
export { store };

let current = store.get('lang') || 'bn';
const listeners = new Set();

export const getLang = () => current;
export const isRTL = () => RTL_LANGS.has(current);

export function setLang(code) {
  current = code;
  store.set('lang', code);
  document.documentElement.lang = code;
  document.documentElement.dir = isRTL() ? 'rtl' : 'ltr';
  listeners.forEach((fn) => fn(code));
}

export const onLangChange = (fn) => listeners.add(fn);

/** Translate a UI key, or pick the current language from a { bn, en, ar } object. */
export function t(keyOrObj) {
  const obj = typeof keyOrObj === 'string' ? STRINGS[keyOrObj] : keyOrObj;
  if (!obj) return keyOrObj;
  return obj[current] ?? obj.en ?? '';
}

/** Format numbers in the current language's digits. */
export function num(n) {
  const locale = { bn: 'bn-BD', en: 'en-US', ar: 'ar-SA' }[current] || 'en-US';
  return new Intl.NumberFormat(locale).format(n);
}
