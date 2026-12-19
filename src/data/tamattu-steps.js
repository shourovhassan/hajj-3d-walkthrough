// Hajj al-Tamattu: full step-by-step flow.
//
// Each step:
//   id         unique key
//   phase      'umrah' | 'hajj'
//   day        Dhul Hijjah date (null for Umrah, which can be any day before 8th)
//   place      key into PLACES
//   ruling     'rukn' (pillar) | 'wajib' (required) | 'sunnah'
//   scene      which 3D scene to load (null = not built yet, shown as text only)
//   interaction  what the trainee must do in the scene to complete the step
//   title / summary / instructions  localized { bn, en, ar }
//   duas       [{ id, arabic, translit, meaning: { bn, en, ar } }]
//
// NOTE: MVP content, not yet reviewed by a scholar. Keep wording simple and neutral.

export const PLACES = {
  miqat: { bn: 'মিকাত', en: 'Miqat', ar: 'الميقات' },
  haram: { bn: 'মসজিদুল হারাম', en: 'Masjid al-Haram', ar: 'المسجد الحرام' },
  masa: { bn: 'সাফা ও মারওয়া', en: "Safa & Marwah (Mas'a)", ar: 'المسعى' },
  makkah: { bn: 'মক্কা', en: 'Makkah', ar: 'مكة المكرمة' },
  mina: { bn: 'মিনা', en: 'Mina', ar: 'منى' },
  arafah: { bn: 'আরাফাত', en: 'Arafah', ar: 'عرفة' },
  muzdalifah: { bn: 'মুজদালিফা', en: 'Muzdalifah', ar: 'مزدلفة' },
};

export const RULINGS = {
  rukn: { bn: 'রুকন (ফরজ)', en: 'Pillar (Rukn)', ar: 'ركن' },
  wajib: { bn: 'ওয়াজিব', en: 'Required (Wajib)', ar: 'واجب' },
  sunnah: { bn: 'সুন্নাত', en: 'Sunnah', ar: 'سنة' },
};

const DUA = {
  talbiyah: {
    id: 'talbiyah',
    arabic:
      'لَبَّيْكَ اللَّهُمَّ لَبَّيْكَ، لَبَّيْكَ لَا شَرِيكَ لَكَ لَبَّيْكَ، إِنَّ الْحَمْدَ وَالنِّعْمَةَ لَكَ وَالْمُلْكَ، لَا شَرِيكَ لَكَ',
    translit:
      "Labbayka Allahumma labbayk, labbayka la sharika laka labbayk, innal-hamda wan-ni'mata laka wal-mulk, la sharika lak",
    meaning: {
      bn: 'আমি হাজির, হে আল্লাহ, আমি হাজির। আমি হাজির, আপনার কোনো শরিক নেই, আমি হাজির। নিশ্চয়ই সব প্রশংসা, নিয়ামত ও রাজত্ব আপনারই, আপনার কোনো শরিক নেই।',
      en: 'Here I am, O Allah, here I am. Here I am, You have no partner, here I am. All praise, blessings and dominion are Yours. You have no partner.',
      ar: 'إجابة لك يا الله بعد إجابة، لا شريك لك، الحمد والنعمة والملك لك وحدك.',
    },
  },
  niyyahUmrah: {
    id: 'niyyah-umrah',
    arabic: 'اللَّهُمَّ لَبَّيْكَ عُمْرَةً',
    translit: "Allahumma labbayka 'umrah",
    meaning: {
      bn: 'হে আল্লাহ, আমি উমরার জন্য হাজির।',
      en: "O Allah, here I am for 'Umrah.",
      ar: 'نية الإحرام بالعمرة.',
    },
  },
  niyyahHajj: {
    id: 'niyyah-hajj',
    arabic: 'اللَّهُمَّ لَبَّيْكَ حَجًّا',
    translit: 'Allahumma labbayka hajjan',
    meaning: {
      bn: 'হে আল্লাহ, আমি হজের জন্য হাজির।',
      en: 'O Allah, here I am for Hajj.',
      ar: 'نية الإحرام بالحج.',
    },
  },
  bismillahAkbar: {
    id: 'bismillah-allahu-akbar',
    arabic: 'بِسْمِ اللَّهِ، وَاللَّهُ أَكْبَرُ',
    translit: 'Bismillah, Allahu Akbar',
    meaning: {
      bn: 'আল্লাহর নামে, আল্লাহ সবচেয়ে মহান। (প্রতি চক্করের শুরুতে হাজরে আসওয়াদের দিকে ইশারা করে বলবেন)',
      en: 'In the name of Allah, Allah is the Greatest. (Say it at the start of every round, gesturing toward the Black Stone)',
      ar: 'تقال عند محاذاة الحجر الأسود في بداية كل شوط.',
    },
  },
  rabbana: {
    id: 'rabbana-atina',
    arabic:
      'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ',
    translit: "Rabbana atina fid-dunya hasanah, wa fil-akhirati hasanah, wa qina 'adhaban-nar",
    meaning: {
      bn: 'হে আমাদের রব, আমাদের দুনিয়াতে কল্যাণ দিন, আখিরাতেও কল্যাণ দিন এবং আগুনের শাস্তি থেকে রক্ষা করুন। (রুকনে ইয়ামানি থেকে হাজরে আসওয়াদ পর্যন্ত)',
      en: 'Our Lord, give us good in this world and good in the Hereafter, and protect us from the punishment of the Fire. (Between the Yemeni Corner and the Black Stone)',
      ar: 'يقال بين الركن اليماني والحجر الأسود.',
    },
  },
  maqam: {
    id: 'maqam-ibrahim',
    arabic: 'وَاتَّخِذُوا مِنْ مَقَامِ إِبْرَاهِيمَ مُصَلًّى',
    translit: 'Wattakhidhu min maqami Ibrahima musalla',
    meaning: {
      bn: 'আর তোমরা মাকামে ইবরাহিমকে নামাজের স্থান বানাও। (সূরা বাকারা ২:১২৫)',
      en: 'And take the Station of Ibrahim as a place of prayer. (Al-Baqarah 2:125)',
      ar: 'سورة البقرة: ١٢٥',
    },
  },
  safa: {
    id: 'safa',
    arabic: 'إِنَّ الصَّفَا وَالْمَرْوَةَ مِنْ شَعَائِرِ اللَّهِ',
    translit: "Innas-Safa wal-Marwata min sha'a'irillah",
    meaning: {
      bn: 'নিশ্চয়ই সাফা ও মারওয়া আল্লাহর নিদর্শনগুলোর অন্যতম। (প্রথমবার সাফায় ওঠার সময়)',
      en: 'Indeed, Safa and Marwah are among the symbols of Allah. (When first climbing Safa)',
      ar: 'سورة البقرة: ١٥٨، تقال عند الصعود إلى الصفا أول مرة.',
    },
  },
  tahlil: {
    id: 'tahlil',
    arabic:
      'لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ',
    translit:
      "La ilaha illallahu wahdahu la sharika lah, lahul-mulku wa lahul-hamd, wa huwa 'ala kulli shay'in qadir",
    meaning: {
      bn: 'আল্লাহ ছাড়া কোনো ইলাহ নেই, তিনি এক, তাঁর কোনো শরিক নেই। রাজত্ব তাঁরই, প্রশংসা তাঁরই, তিনি সবকিছুর উপর ক্ষমতাবান।',
      en: 'There is no god but Allah alone, with no partner. His is the dominion and His is the praise, and He has power over all things.',
      ar: 'خير الدعاء دعاء يوم عرفة.',
    },
  },
  takbir: {
    id: 'takbir',
    arabic: 'اللَّهُ أَكْبَرُ',
    translit: 'Allahu Akbar',
    meaning: {
      bn: 'আল্লাহ সবচেয়ে মহান। (প্রতিটি কংকর মারার সময়)',
      en: 'Allah is the Greatest. (With each pebble)',
      ar: 'مع كل حصاة.',
    },
  },
};

export const TAMATTU_STEPS = [
  // ───────────── UMRAH ─────────────
  {
    id: 'ihram-umrah',
    phase: 'umrah',
    day: null,
    place: 'miqat',
    ruling: 'rukn',
    scene: 'miqat',
    interaction: { type: 'sequence', tasks: ['ghusl', 'ihram-clothes', 'niyyah', 'talbiyah'] },
    title: { bn: 'উমরার ইহরাম', en: 'Ihram for Umrah', ar: 'الإحرام للعمرة' },
    summary: {
      bn: 'মিকাত পার হওয়ার আগে উমরার নিয়তে ইহরাম বাঁধুন।',
      en: 'Enter Ihram with the intention of Umrah before crossing the Miqat.',
      ar: 'الإحرام بنية العمرة قبل مجاوزة الميقات.',
    },
    instructions: {
      bn: [
        'গোসল বা অজু করুন, নখ-চুল পরিষ্কার করুন।',
        'পুরুষ: দুই টুকরা সেলাইবিহীন সাদা কাপড় পরুন। নারী: সাধারণ শালীন পোশাক, মুখ ও হাত খোলা।',
        'উমরার নিয়ত করুন।',
        'তালবিয়া পড়ুন। পুরুষ জোরে, নারী নিচু স্বরে। এখন থেকে ইহরামের নিষেধাজ্ঞা শুরু।',
      ],
      en: [
        'Take a bath (ghusl) or wudu, trim nails and hair.',
        'Men: two unstitched white sheets. Women: normal modest clothing, face and hands uncovered.',
        "Make the intention (niyyah) for 'Umrah.",
        'Recite the Talbiyah. Men aloud, women quietly. The restrictions of Ihram now begin.',
      ],
      ar: [
        'الاغتسال أو الوضوء والتنظف.',
        'الرجل: إزار ورداء أبيضان غير مخيطين. المرأة: لباس ساتر عادي مع كشف الوجه والكفين.',
        'نية العمرة.',
        'التلبية؛ يجهر بها الرجل وتسر بها المرأة. تبدأ محظورات الإحرام.',
      ],
    },
    duas: [DUA.niyyahUmrah, DUA.talbiyah],
  },
  {
    id: 'tawaf-umrah',
    phase: 'umrah',
    day: null,
    place: 'haram',
    ruling: 'rukn',
    scene: 'tawaf',
    interaction: { type: 'tawaf', rounds: 7 },
    title: { bn: 'উমরার তাওয়াফ', en: 'Tawaf of Umrah', ar: 'طواف العمرة' },
    summary: {
      bn: 'কাবাকে বাম পাশে রেখে হাজরে আসওয়াদ থেকে শুরু করে ৭ চক্কর দিন।',
      en: 'Walk 7 rounds around the Kaaba, starting at the Black Stone, keeping the Kaaba on your left.',
      ar: 'سبعة أشواط حول الكعبة تبدأ من الحجر الأسود والكعبة عن يسارك.',
    },
    instructions: {
      bn: [
        'অজু অবস্থায় থাকুন। তাওয়াফ শুরুর আগে তালবিয়া পড়া বন্ধ করুন।',
        'পুরুষ: ডান কাঁধ খোলা রাখুন (ইযতিবা)। প্রথম ৩ চক্করে ছোট ছোট পায়ে দ্রুত হাঁটুন (রমল), সম্ভব হলে।',
        'হাজরে আসওয়াদের সোজাসুজি সবুজ বাতির দাগে দাঁড়িয়ে ডান হাতে ইশারা করুন ও "বিসমিল্লাহি আল্লাহু আকবার" বলুন।',
        'কাবাকে বাম পাশে রেখে হাঁটুন। হাতিমের (হিজরে ইসমাইল) বাইরে দিয়ে যাবেন।',
        'রুকনে ইয়ামানি থেকে হাজরে আসওয়াদ পর্যন্ত "রাব্বানা আতিনা..." পড়ুন।',
        'আবার হাজরে আসওয়াদে পৌঁছালে ১ চক্কর পূর্ণ। এভাবে ৭ চক্কর।',
      ],
      en: [
        'Be in a state of wudu. Stop reciting the Talbiyah before starting Tawaf.',
        "Men: uncover the right shoulder (idtiba'). Walk briskly with short steps in the first 3 rounds (ramal) if possible.",
        'Stand on the line facing the Black Stone (marked by a green light), gesture with your right hand and say "Bismillah, Allahu Akbar".',
        'Walk with the Kaaba on your left. Go outside the Hijr Ismail (Hatim).',
        'Between the Yemeni Corner and the Black Stone, recite "Rabbana atina...".',
        'Reaching the Black Stone again completes 1 round. Complete 7 rounds.',
      ],
      ar: [
        'كن على وضوء، واقطع التلبية قبل بدء الطواف.',
        'الرجل: الاضطباع، والرمل في الأشواط الثلاثة الأولى إن تيسر.',
        'استقبل الحجر الأسود (عند الضوء الأخضر)، وأشر بيمينك وقل: بسم الله والله أكبر.',
        'اجعل الكعبة عن يسارك، وطف من وراء الحِجر.',
        'بين الركن اليماني والحجر الأسود: ربنا آتنا في الدنيا حسنة...',
        'الوصول إلى الحجر الأسود يكمل شوطًا. سبعة أشواط.',
      ],
    },
    duas: [DUA.bismillahAkbar, DUA.rabbana],
  },
  {
    id: 'salah-maqam',
    phase: 'umrah',
    day: null,
    place: 'haram',
    ruling: 'wajib',
    scene: 'tawaf',
    interaction: { type: 'go-to', target: 'maqam' },
    title: { bn: 'মাকামে ইবরাহিমে ২ রাকাত ও জমজম', en: '2 Rakah at Maqam Ibrahim & Zamzam', ar: 'ركعتا الطواف وزمزم' },
    summary: {
      bn: 'তাওয়াফ শেষে মাকামে ইবরাহিমের পেছনে (ভিড় থাকলে মসজিদের যেকোনো জায়গায়) ২ রাকাত নামাজ পড়ুন, তারপর জমজমের পানি পান করুন।',
      en: 'After Tawaf, pray 2 rakah behind Maqam Ibrahim (anywhere in the mosque if crowded), then drink Zamzam.',
      ar: 'صلاة ركعتين خلف المقام (أو في أي مكان من المسجد عند الزحام) ثم الشرب من زمزم.',
    },
    instructions: {
      bn: ['ডান কাঁধ ঢেকে নিন।', 'মাকামে ইবরাহিমের পেছনে গিয়ে ২ রাকাত নামাজ পড়ুন।', 'জমজমের পানি পান করুন ও দোয়া করুন।'],
      en: ['Cover your right shoulder.', 'Go behind Maqam Ibrahim and pray 2 rakah.', 'Drink Zamzam water and make dua.'],
      ar: ['غطِّ كتفك الأيمن.', 'صلِّ ركعتين خلف مقام إبراهيم.', 'اشرب من ماء زمزم وادعُ.'],
    },
    duas: [DUA.maqam],
  },
  {
    id: 'sai-umrah',
    phase: 'umrah',
    day: null,
    place: 'masa',
    ruling: 'wajib',
    scene: 'sai',
    interaction: { type: 'sai', laps: 7 },
    title: { bn: 'সাফা-মারওয়া সাঈ', en: "Sa'i between Safa and Marwah", ar: 'السعي بين الصفا والمروة' },
    summary: {
      bn: 'সাফা থেকে শুরু করে মারওয়াতে শেষ, মোট ৭ বার। সাফা থেকে মারওয়া = ১ বার।',
      en: 'Start at Safa, end at Marwah, 7 times in total. Safa to Marwah = 1.',
      ar: 'يبدأ بالصفا وينتهي بالمروة، سبعة أشواط.',
    },
    instructions: {
      bn: [
        'সাফায় উঠে কাবার দিকে মুখ করে দোয়া করুন।',
        'মারওয়ার দিকে হাঁটুন। দুই সবুজ বাতির মাঝে পুরুষরা হালকা দৌড়াবেন।',
        'মারওয়ায় পৌঁছালে ১ বার। ৭ম বার মারওয়ায় শেষ হবে।',
      ],
      en: [
        'Climb Safa, face the Kaaba and make dua.',
        'Walk toward Marwah. Men jog lightly between the two green lights.',
        'Reaching Marwah = 1 lap. The 7th lap ends at Marwah.',
      ],
      ar: ['اصعد الصفا واستقبل الكعبة وادعُ.', 'امشِ إلى المروة، ويسعى الرجل بين العلمين الأخضرين.', 'الوصول إلى المروة شوط، وينتهي السابع بالمروة.'],
    },
    duas: [DUA.safa],
  },
  {
    id: 'halq-umrah',
    phase: 'umrah',
    day: null,
    place: 'makkah',
    ruling: 'wajib',
    scene: 'station',
    interaction: { type: 'sequence', tasks: ['haircut', 'change-clothes'] },
    title: { bn: 'চুল কাটা ও ইহরাম খোলা', en: 'Hair cut & leaving Ihram', ar: 'الحلق أو التقصير والتحلل' },
    summary: {
      bn: 'পুরুষ মাথা মুণ্ডন বা চুল ছোট করবেন, নারী চুলের আগা থেকে আঙুলের এক কর পরিমাণ কাটবেন। উমরা শেষ, ইহরাম খুলে স্বাভাবিক জীবন।',
      en: 'Men shave or shorten the hair; women cut a fingertip-length from the ends. Umrah is complete and Ihram ends.',
      ar: 'يحلق الرجل أو يقصر، وتقصر المرأة قدر أنملة. تمت العمرة وحل الإحرام.',
    },
    instructions: {
      bn: ['৮ জিলহজ পর্যন্ত মক্কায় স্বাভাবিকভাবে থাকুন।'],
      en: ['Stay in Makkah normally until the 8th of Dhul Hijjah.'],
      ar: ['ابقَ في مكة حلالًا حتى اليوم الثامن من ذي الحجة.'],
    },
    duas: [],
  },

  // ───────────── HAJJ ─────────────
  {
    id: 'ihram-hajj',
    phase: 'hajj',
    day: 8,
    place: 'makkah',
    ruling: 'rukn',
    scene: 'station',
    interaction: { type: 'sequence', tasks: ['ghusl', 'ihram-clothes', 'niyyah', 'talbiyah', 'go-mina'] },
    title: { bn: 'হজের ইহরাম ও মিনায় যাত্রা', en: 'Ihram for Hajj & go to Mina', ar: 'الإحرام بالحج والتوجه إلى منى' },
    summary: {
      bn: '৮ জিলহজ (ইয়াওমুত তারবিয়া) মক্কায় নিজের থাকার জায়গা থেকেই হজের ইহরাম বাঁধুন, তারপর মিনায় যান।',
      en: '8th Dhul Hijjah (Day of Tarwiyah): enter Ihram for Hajj from where you stay in Makkah, then go to Mina.',
      ar: 'يوم التروية: الإحرام بالحج من مكان الإقامة بمكة ثم التوجه إلى منى.',
    },
    instructions: {
      bn: ['আগের মতো গোসল ও ইহরামের কাপড়।', 'হজের নিয়ত করে তালবিয়া পড়ুন।', 'মিনায় যোহর, আসর, মাগরিব, ইশা ও পরদিন ফজর পড়ুন (৪ রাকাতের নামাজ ২ রাকাত, আলাদা সময়ে)।'],
      en: ['Ghusl and Ihram clothes as before.', 'Make the intention for Hajj and recite the Talbiyah.', 'In Mina pray Dhuhr, Asr, Maghrib, Isha and next Fajr (4-rakah prayers shortened to 2, each at its own time).'],
      ar: ['الاغتسال ولبس الإحرام.', 'نية الحج والتلبية.', 'صلاة الظهر والعصر والمغرب والعشاء والفجر بمنى قصرًا بلا جمع.'],
    },
    duas: [DUA.niyyahHajj, DUA.talbiyah],
  },
  {
    id: 'arafah',
    phase: 'hajj',
    day: 9,
    place: 'arafah',
    ruling: 'rukn',
    scene: 'station',
    interaction: { type: 'sequence', tasks: ['pray-dhuhr-asr', 'dua-qiblah', 'wait-sunset'] },
    title: { bn: 'আরাফাতে অবস্থান', en: 'Standing at Arafah', ar: 'الوقوف بعرفة' },
    summary: {
      bn: '৯ জিলহজ দুপুরের পর থেকে সূর্যাস্ত পর্যন্ত আরাফাতের সীমানার ভেতরে থাকুন। এটাই হজের সবচেয়ে বড় রুকন।',
      en: '9th Dhul Hijjah: stay within the boundaries of Arafah from after noon until sunset. This is the greatest pillar of Hajj.',
      ar: 'التاسع من ذي الحجة: البقاء داخل حدود عرفة من الزوال إلى الغروب. الحج عرفة.',
    },
    instructions: {
      bn: ['যোহর ও আসর একসাথে কসর করে পড়ুন।', 'কিবলামুখী হয়ে বেশি বেশি দোয়া, জিকির ও তওবা করুন।', 'সূর্যাস্তের আগে আরাফাত ছাড়বেন না।'],
      en: ['Pray Dhuhr and Asr combined and shortened.', 'Face the Qiblah and make abundant dua, dhikr and repentance.', 'Do not leave Arafah before sunset.'],
      ar: ['صلاة الظهر والعصر جمعًا وقصرًا.', 'الإكثار من الدعاء والذكر مستقبل القبلة.', 'لا تنصرف قبل غروب الشمس.'],
    },
    duas: [DUA.tahlil],
  },
  {
    id: 'muzdalifah',
    phase: 'hajj',
    day: 9,
    place: 'muzdalifah',
    ruling: 'wajib',
    scene: 'station',
    interaction: { type: 'sequence', tasks: ['pray-maghrib-isha', 'collect-pebbles', 'rest-night', 'fajr-dua'] },
    title: { bn: 'মুজদালিফায় রাত যাপন', en: 'Night at Muzdalifah', ar: 'المبيت بمزدلفة' },
    summary: {
      bn: 'সূর্যাস্তের পর মুজদালিফায় যান, মাগরিব ও ইশা একসাথে পড়ুন, খোলা আকাশের নিচে রাত কাটান। কংকর সংগ্রহ করুন।',
      en: 'After sunset go to Muzdalifah, pray Maghrib and Isha together, spend the night under the open sky. Collect pebbles.',
      ar: 'بعد الغروب إلى مزدلفة، صلاة المغرب والعشاء جمعًا، والمبيت بها، وجمع الحصى.',
    },
    instructions: {
      bn: ['মাগরিব ও ইশা একসাথে (ইশা কসর) পড়ুন।', 'ছোলার দানার মতো ছোট কংকর সংগ্রহ করুন (কমপক্ষে ৭টি, মোট ৪৯ বা ৭০টি)।', 'ফজরের পর আলো ফোটা পর্যন্ত দোয়া করুন, তারপর মিনায় রওনা দিন।'],
      en: ['Pray Maghrib and Isha together (Isha shortened).', 'Collect small pebbles, chickpea size (at least 7; 49 or 70 in total).', 'After Fajr make dua until it is bright, then leave for Mina.'],
      ar: ['صلاة المغرب والعشاء جمعًا وقصر العشاء.', 'التقاط حصى صغيرة بحجم الحمص.', 'الدعاء بعد الفجر حتى الإسفار ثم الدفع إلى منى.'],
    },
    duas: [DUA.tahlil],
  },
  {
    id: 'rami-aqabah',
    phase: 'hajj',
    day: 10,
    place: 'mina',
    ruling: 'wajib',
    scene: 'jamarat',
    interaction: { type: 'throw', targets: ['big'] },
    title: { bn: 'বড় জামারায় কংকর নিক্ষেপ', en: "Stoning Jamrat al-'Aqabah", ar: 'رمي جمرة العقبة' },
    summary: {
      bn: '১০ জিলহজ (ঈদের দিন) শুধু বড় জামারায় (জামরাতুল আকাবা) ৭টি কংকর মারুন। প্রথম কংকরের আগে তালবিয়া বন্ধ।',
      en: "10th Dhul Hijjah (Eid day): throw 7 pebbles at the big Jamrah (al-'Aqabah) only. Stop the Talbiyah before the first pebble.",
      ar: 'يوم النحر: رمي جمرة العقبة بسبع حصيات وقطع التلبية مع أول حصاة.',
    },
    instructions: {
      bn: ['একটা একটা করে ৭টি কংকর মারুন।', 'প্রতিটির সাথে "আল্লাহু আকবার" বলুন।'],
      en: ['Throw 7 pebbles one by one.', 'Say "Allahu Akbar" with each.'],
      ar: ['ارمِ سبع حصيات متعاقبات.', 'كبّر مع كل حصاة.'],
    },
    duas: [DUA.takbir],
  },
  {
    id: 'qurbani',
    phase: 'hajj',
    day: 10,
    place: 'mina',
    ruling: 'wajib',
    scene: 'station',
    interaction: { type: 'sequence', tasks: ['confirm-sacrifice'] },
    title: { bn: 'কুরবানি (হাদি)', en: 'Sacrifice (Hady)', ar: 'ذبح الهدي' },
    summary: {
      bn: 'তামাত্তু হাজিদের জন্য কুরবানি ওয়াজিব। সাধারণত ব্যাংক বা এজেন্সির মাধ্যমে করা হয়, কখন হলো জেনে নিন।',
      en: 'Sacrifice is required for Tamattu pilgrims. Usually arranged via a bank or agency; confirm when it is done.',
      ar: 'الهدي واجب على المتمتع، ويُتأكد من وقت الذبح.',
    },
    instructions: {
      bn: ['কুরবানি সম্পন্ন হওয়ার খবর নিশ্চিত হয়ে তারপর চুল কাটুন (হানাফি মতে ক্রম রক্ষা জরুরি)।'],
      en: ['Confirm the sacrifice is done before cutting your hair (the order matters in the Hanafi school).'],
      ar: ['تأكد من الذبح قبل الحلق (الترتيب واجب عند الحنفية).'],
    },
    duas: [],
  },
  {
    id: 'halq-hajj',
    phase: 'hajj',
    day: 10,
    place: 'mina',
    ruling: 'wajib',
    scene: 'station',
    interaction: { type: 'sequence', tasks: ['haircut', 'change-clothes'] },
    title: { bn: 'মাথা মুণ্ডন ও প্রাথমিক হালাল', en: 'Shave/Trim & first release from Ihram', ar: 'الحلق والتحلل الأول' },
    summary: {
      bn: 'চুল কাটার পর ইহরামের কাপড় খুলতে পারবেন। স্বামী-স্ত্রীর সম্পর্ক ছাড়া সব নিষেধাজ্ঞা উঠে যায়।',
      en: 'After the haircut you may change out of Ihram. All restrictions lift except marital relations.',
      ar: 'بعد الحلق يحل كل شيء إلا النساء.',
    },
    instructions: { bn: ['স্বাভাবিক পোশাক পরুন।'], en: ['Change into normal clothes.'], ar: ['البس ثيابك المعتادة.'] },
    duas: [],
  },
  {
    id: 'tawaf-ifadah',
    phase: 'hajj',
    day: 10,
    place: 'haram',
    ruling: 'rukn',
    scene: 'tawaf',
    interaction: { type: 'tawaf', rounds: 7 },
    title: { bn: 'তাওয়াফে জিয়ারত (ইফাদা)', en: 'Tawaf al-Ifadah', ar: 'طواف الإفاضة' },
    summary: {
      bn: 'মক্কায় গিয়ে ৭ চক্কর তাওয়াফ (হজের রুকন), তারপর সাফা-মারওয়া সাঈ। ১০ থেকে ১২ জিলহজের মধ্যে করা উত্তম।',
      en: "Go to Makkah, perform 7 rounds of Tawaf (a pillar of Hajj), then Sa'i. Best done between the 10th and 12th.",
      ar: 'طواف الإفاضة ركن، ثم سعي الحج، ويُستحب من العاشر إلى الثاني عشر.',
    },
    instructions: {
      bn: ['উমরার তাওয়াফের মতোই, তবে ইযতিবা ও রমল নেই (সাধারণ কাপড়ে)।', 'তাওয়াফ শেষে ২ রাকাত নামাজ, তারপর সাঈ।'],
      en: ["Same as the Umrah Tawaf, but no idtiba' or ramal (normal clothes).", "Pray 2 rakah after Tawaf, then do Sa'i."],
      ar: ['كطواف العمرة بلا اضطباع ولا رمل.', 'ركعتان بعد الطواف ثم السعي.'],
    },
    duas: [DUA.bismillahAkbar, DUA.rabbana],
  },
  {
    id: 'sai-hajj',
    phase: 'hajj',
    day: 10,
    place: 'masa',
    ruling: 'wajib',
    scene: 'sai',
    interaction: { type: 'sai', laps: 7 },
    title: { bn: 'হজের সাঈ', en: "Sa'i of Hajj", ar: 'سعي الحج' },
    summary: {
      bn: 'তামাত্তু হাজিদের জন্য হজের আলাদা সাঈ। উমরার সাঈর মতোই, সাফা থেকে শুরু করে মারওয়াতে শেষ, ৭ বার।',
      en: "Tamattu pilgrims do a separate Sa'i for Hajj. Same as the Umrah Sa'i: Safa to Marwah, 7 times.",
      ar: 'على المتمتع سعي للحج كسعي العمرة، سبعة أشواط من الصفا إلى المروة.',
    },
    instructions: {
      bn: ['সাফায় দোয়া করে শুরু করুন।', 'সবুজ বাতির মাঝে পুরুষরা হালকা দৌড়াবেন।', 'শেষ হলে রাত কাটাতে মিনায় ফিরে যান।'],
      en: ['Start at Safa with dua.', 'Men jog lightly between the green lights.', 'Then return to Mina for the night.'],
      ar: ['ابدأ بالصفا والدعاء.', 'السعي الشديد للرجال بين العلمين.', 'ثم الرجوع إلى منى للمبيت.'],
    },
    duas: [DUA.safa],
  },
  {
    id: 'tashreeq',
    phase: 'hajj',
    day: 11,
    place: 'mina',
    ruling: 'wajib',
    scene: 'jamarat',
    interaction: { type: 'throw', targets: ['small', 'middle', 'big'] },
    title: { bn: 'আইয়ামে তাশরিক: তিন জামারায় কংকর', en: 'Days of Tashreeq: stoning all 3 Jamarat', ar: 'أيام التشريق: رمي الجمرات الثلاث' },
    summary: {
      bn: '১১ ও ১২ জিলহজ (চাইলে ১৩) মিনায় থাকুন। প্রতিদিন দুপুরের পর ছোট, মধ্যম ও বড় জামারায় ৭টি করে কংকর মারুন।',
      en: '11th and 12th (optionally 13th): stay in Mina. Each day after noon, throw 7 pebbles at the small, middle and big Jamrah in that order.',
      ar: 'المبيت بمنى ورمي الجمرات الثلاث بعد الزوال: الصغرى ثم الوسطى ثم العقبة.',
    },
    instructions: {
      bn: ['ক্রম: ছোট → মধ্যম → বড়।', 'ছোট ও মধ্যম জামারার পর কিবলামুখী হয়ে দোয়া করুন।', '১২ তারিখে সূর্যাস্তের আগে মিনা ছাড়লে ১৩ তারিখের কংকর লাগবে না।'],
      en: ['Order: small → middle → big.', 'After the small and middle Jamrah, face the Qiblah and make dua.', 'If you leave Mina before sunset on the 12th, no stoning on the 13th.'],
      ar: ['الترتيب: الصغرى ثم الوسطى ثم العقبة.', 'الدعاء بعد الصغرى والوسطى.', 'من تعجل خرج قبل غروب الثاني عشر.'],
    },
    duas: [DUA.takbir],
  },
  {
    id: 'tawaf-wada',
    phase: 'hajj',
    day: null,
    place: 'haram',
    ruling: 'wajib',
    scene: 'tawaf',
    interaction: { type: 'tawaf', rounds: 7 },
    title: { bn: 'বিদায়ী তাওয়াফ', en: 'Farewell Tawaf (Wada)', ar: 'طواف الوداع' },
    summary: {
      bn: 'মক্কা ছাড়ার আগে শেষ কাজ হিসেবে ৭ চক্কর তাওয়াফ। ঋতুমতী নারীদের জন্য মাফ।',
      en: 'The last act before leaving Makkah: 7 rounds of Tawaf. Excused for women in menstruation.',
      ar: 'آخر العهد بالبيت قبل السفر، ويسقط عن الحائض.',
    },
    instructions: {
      bn: ['এরপর আর সাঈ নেই।', 'আলহামদুলিল্লাহ, আপনার হজ সম্পন্ন!'],
      en: ["No Sa'i after this.", 'Alhamdulillah, your Hajj is complete!'],
      ar: ['لا سعي بعده.', 'الحمد لله، تم حجك!'],
    },
    duas: [DUA.rabbana],
  },
];
