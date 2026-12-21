// English pronunciation lab (Practice hub, English only): the sounds that are hardest for Dari and Pashto speakers,
// each with a short how-to, word pairs that differ by that sound only (minimal pairs), a "which did you hear?" quiz
// and "say it" with speech recognition. Text in Persian and Pashto; the English words are spoken by the device voice.
import type { Lang } from "../content/schema";

type L = Record<Lang, string>;
export interface PronTopic {
  id: string;
  /** The sounds, as learners see them (IPA-ish, short). */
  sounds: string;
  title: L;
  /** How to make the sound: mouth, tongue, lips. */
  tip: L;
  /** Words that differ only by the sound (first = the sound in the title's first part). */
  pairs?: [string, string][];
  /** Words to listen to and say, with an optional note (stress shown in capitals, silent letters, ending sound). */
  words?: { text: string; note?: string }[];
}

export const PRON_TOPICS: PronTopic[] = [
  {
    id: "v-w", sounds: "v · w",
    title: { fa: "v و w", ps: "v او w" },
    tip: {
      fa: "برای v دندان‌های بالا را آرام روی لب پایین بگذار و صدا بده. برای w دندان به لب نمی‌خورد: لب‌ها را گرد کن، مثل «او»، و باز کن.",
      ps: "د v لپاره پورته غاښونه په ورو د لاندې شونډې پر سر کېږده او غږ وکړه. د w لپاره غاښ شونډې ته نه لګېږي: شونډې ګردې کړه، لکه «او»، او بیا یې خلاصې کړه.",
    },
    pairs: [["vest", "west"], ["vine", "wine"], ["vet", "wet"], ["very", "wary"], ["verse", "worse"]],
  },
  {
    id: "th-voiceless", sounds: "θ · s · t",
    title: { fa: "th در think", ps: "th په think کې" },
    tip: {
      fa: "نوک زبان را کمی بین دندان‌های بالا و پایین بگذار و فقط هوا را بیرون بده، بدون صدای گلو. «س» یا «ت» نگو.",
      ps: "د ژبې سر لږ د پورته او لاندې غاښونو ترمنځ کېږده او یوازې هوا بهر کړه، د ستوني له غږ پرته. «س» یا «ت» مه وایه.",
    },
    pairs: [["think", "sink"], ["thin", "tin"], ["three", "tree"], ["thick", "tick"], ["path", "pass"]],
  },
  {
    id: "th-voiced", sounds: "ð · d · z",
    title: { fa: "th در this", ps: "th په this کې" },
    tip: {
      fa: "مثل th قبلی، زبان بین دندان‌ها؛ این بار گلو هم صدا می‌دهد (دستت را روی گلو بگذار، باید لرزش حس کنی). «د» یا «ز» نگو.",
      ps: "لکه پخوانی th، ژبه د غاښونو ترمنځ؛ دا ځل ستونی هم غږ کوي (لاس دې پر ستوني کېږده، رپېدل باید احساس کړې). «د» یا «ز» مه وایه.",
    },
    pairs: [["they", "day"], ["then", "den"], ["those", "doze"], ["breathe", "breeze"], ["though", "dough"]],
  },
  {
    id: "i-ee", sounds: "ɪ · iː",
    title: { fa: "i کوتاه و ee کشیده", ps: "لنډ i او اوږد ee" },
    tip: {
      fa: "ee (مثل sheep) کشیده است و لب‌ها کمی به لبخند باز می‌شوند. i (مثل ship) کوتاه و شل است، کمی نزدیک به «ا»ی کوتاه.",
      ps: "ee (لکه sheep) اوږد دی او شونډې لږ د مسکا په څېر خلاصېږي. i (لکه ship) لنډ او سست دی.",
    },
    pairs: [["ship", "sheep"], ["bit", "beat"], ["live", "leave"], ["fill", "feel"], ["sit", "seat"]],
  },
  {
    id: "a-e", sounds: "æ · e",
    title: { fa: "a در bad و e در bed", ps: "a په bad کې او e په bed کې" },
    tip: {
      fa: "برای æ (bad) دهان را باز کن و فک را پایین بیاور، بین «اَ» و «اِ». برای e (bed) دهان کمتر باز است.",
      ps: "د æ (bad) لپاره خوله خلاصه کړه او ژامه ښکته کړه، د «اَ» او «اِ» ترمنځ. د e (bed) لپاره خوله لږه خلاصه ده.",
    },
    pairs: [["bad", "bed"], ["man", "men"], ["sad", "said"], ["pan", "pen"], ["had", "head"]],
  },
  {
    id: "u-o", sounds: "ʌ · ɒ",
    title: { fa: "u در cup و o در cop", ps: "u په cup کې او o په cop کې" },
    tip: {
      fa: "ʌ (cup) کوتاه و از وسط دهان است، نزدیک «اَ». ɒ (cop) لب‌ها کمی گرد و صدا عقب‌تر، نزدیک «آ»ی کوتاه.",
      ps: "ʌ (cup) لنډ دی او د خولې له منځه راځي، «اَ» ته نږدې. ɒ (cop) شونډې لږ ګردې او غږ شاته، لنډ «آ» ته نږدې.",
    },
    pairs: [["cup", "cop"], ["luck", "lock"], ["hut", "hot"], ["duck", "dock"], ["much", "match"]],
  },
  {
    id: "p-b", sounds: "p · b",
    title: { fa: "p و b", ps: "p او b" },
    tip: {
      fa: "p بی‌صدا است و یک پُف هوا دارد (کاغذ جلوی دهانت تکان می‌خورد). b با صدای گلو و بدون پُف.",
      ps: "p بې‌غږه دی او یو پوف هوا لري (د خولې مخې ته کاغذ ښوري). b د ستوني له غږ سره او بې پوفه.",
    },
    pairs: [["pin", "bin"], ["pear", "bear"], ["pig", "big"], ["cap", "cab"], ["pull", "bull"]],
  },
  {
    id: "clusters", sounds: "sp · st · sk",
    title: { fa: "شروع با دو حرف بی‌صدا", ps: "په دوو بې‌غږه تورو پیل" },
    tip: {
      fa: "پیش از s صدای «اِ» نگذار: school نه «اِسکول»، street نه «اِستریت». مستقیم با «س» شروع کن.",
      ps: "د s نه مخکې «اِ» مه زیاتوه: school نه «اِسکول»، street نه «اِستریت». نېغ په «س» پیل وکړه.",
    },
    words: [{ text: "school" }, { text: "street" }, { text: "spring" }, { text: "sport" }, { text: "small" }, { text: "stop" }, { text: "student" }],
  },
  {
    id: "ed", sounds: "-ed: t · d · ɪd",
    title: { fa: "پایان -ed", ps: "د -ed پای" },
    tip: {
      fa: "-ed سه جور خوانده می‌شود: بعد از صداهای بی‌صدا مثل k, p, s «ت» (walked)، بعد از صداهای صدادار «د» (played)، و بعد از t و d «اِد» (wanted).",
      ps: "-ed درې ډوله لوستل کېږي: له بې‌غږه غږونو لکه k, p, s وروسته «ت» (walked)، له غږلرونکو وروسته «د» (played)، او له t او d وروسته «اِد» (wanted).",
    },
    words: [{ text: "walked", note: "/t/" }, { text: "stopped", note: "/t/" }, { text: "played", note: "/d/" }, { text: "cleaned", note: "/d/" }, { text: "wanted", note: "/ɪd/" }, { text: "needed", note: "/ɪd/" }],
  },
  {
    id: "stress", sounds: "PHO·to",
    title: { fa: "تکیهٔ کلمه", ps: "د کلمې زور" },
    tip: {
      fa: "در هر کلمه یک بخش بلندتر و کشیده‌تر گفته می‌شود (با حروف بزرگ نشان داده شده). جای تکیه معنی را روشن می‌کند.",
      ps: "په هره کلمه کې یوه برخه لوړه او اوږده ویل کېږي (په لویو تورو ښودل شوې). د زور ځای مانا روښانه کوي.",
    },
    words: [{ text: "photograph", note: "PHO-to-graph" }, { text: "photography", note: "pho-TO-gra-phy" }, { text: "about", note: "a-BOUT" }, { text: "teacher", note: "TEA-cher" }, { text: "banana", note: "ba-NA-na" }, { text: "hotel", note: "ho-TEL" }],
  },
  {
    id: "silent", sounds: "kn · wr · -mb",
    title: { fa: "حرف‌های بی‌صدا", ps: "چوپ توري" },
    tip: {
      fa: "بعضی حرف‌ها نوشته می‌شوند اما خوانده نمی‌شوند: k در knife، w در write، s در island، b در climb، h در hour.",
      ps: "ځینې توري لیکل کېږي خو نه لوستل کېږي: k په knife کې، w په write کې، s په island کې، b په climb کې، h په hour کې.",
    },
    words: [{ text: "knife", note: "k" }, { text: "write", note: "w" }, { text: "island", note: "s" }, { text: "climb", note: "b" }, { text: "hour", note: "h" }, { text: "listen", note: "t" }],
  },
];

export const PRON_TEXT: Record<Lang, {
  title: string; sub: string; card: string; cardSub: string; how: string; pairs: string; words: string; quiz: string;
  quizQ: string; play: string; slow: string; say: string; listening: string; good: string; heard: (w: string) => string;
  tryAgain: string; noMic: string; score: (n: string, m: string) => string; again: string; next: string; back: string;
}> = {
  fa: {
    title: "تلفظ انگلیسی", sub: "صداهایی که برای فارسی‌زبان‌ها سخت‌اند: گوش بده، فرقشان را پیدا کن و بگو.",
    card: "تلفظ", cardSub: "v و w، th، ship و sheep و بیشتر", how: "چطور بگویی", pairs: "جفت کلمه‌ها", words: "کلمه‌ها",
    quiz: "کدام را شنیدی؟", quizQ: "گوش بده و کلمه‌ای را که شنیدی انتخاب کن.", play: "پخش", slow: "آهسته", say: "بگو",
    listening: "گوش می‌دهم…", good: "عالی! درست گفتی.", heard: (w) => `شنیدم: «${w}»`, tryAgain: "دوباره امتحان کن.",
    noMic: "میکروفون در دسترس نیست؛ گوش بده و بلند تکرار کن.", score: (n, m) => `${n} از ${m} درست`, again: "دوباره", next: "بعدی", back: "تلفظ",
  },
  ps: {
    title: "انګلیسي تلفظ", sub: "هغه غږونه چې د پښتو او دري ویونکو لپاره سخت دي: واوره، توپیر یې ومومه او ویې وایه.",
    card: "تلفظ", cardSub: "v او w، th، ship او sheep او نور", how: "څنګه یې ووایې", pairs: "د کلمو جوړې", words: "کلمې",
    quiz: "کومه دې واورېده؟", quizQ: "واوره او هغه کلمه وټاکه چې دې واورېده.", play: "غږول", slow: "ورو", say: "ووایه",
    listening: "اورم…", good: "ښه! سم دې وویل.", heard: (w) => `ما واورېدل: «${w}»`, tryAgain: "بیا هڅه وکړه.",
    noMic: "مایکروفون نشته؛ واوره او په لوړ غږ یې تکرار کړه.", score: (n, m) => `${m} کې ${n} سم`, again: "بیا", next: "بل", back: "تلفظ",
  },
};

/** A short "which did you hear?" round: `n` questions, each one pair with the spoken word picked at random. */
export function quizRounds(t: PronTopic, n = 5, rand: () => number = Math.random): { pair: [string, string]; answer: 0 | 1 }[] {
  const pairs = t.pairs ?? [];
  if (!pairs.length) return [];
  const order = pairs.map((p) => ({ p, k: rand() })).sort((a, b) => a.k - b.k).map((x) => x.p);
  return Array.from({ length: n }, (_, i) => ({ pair: order[i % order.length], answer: (rand() < 0.5 ? 0 : 1) as 0 | 1 }));
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z' ]/g, " ").replace(/\s+/g, " ").trim();
/** Did speech recognition hear the word? `ok` when any alternative is the word (alone or inside a short phrase);
 * `other` names the pair word it heard instead, if that was it. */
export function heardWord(alts: string[], word: string, partner?: string): { ok: boolean; other?: string } {
  const w = norm(word), p = partner ? norm(partner) : "";
  const words = alts.map(norm);
  if (words.some((a) => a === w || a.split(" ").includes(w))) return { ok: true };
  if (p && words.some((a) => a === p || a.split(" ").includes(p))) return { ok: false, other: partner };
  return { ok: false };
}
