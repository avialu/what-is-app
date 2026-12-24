// Reads a WhatsApp export and turns it into questions. Runs only in the host's browser.
const BIDI = /[​-‏‪-‮⁦-⁩﻿]/g;
const HEAD = /^\[?(\d{1,4})[./-](\d{1,2})[./-](\d{1,4}),?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([ap]\.?\s?m\.?|לפנה["״]צ|אחה["״]צ)?\s*\]?\s*(?:-\s)?\s*(.*)$/i;
const FILE_RE = /([^\s<>:"\/\\|]+\.(jpe?g|png|webp|mp4|opus|ogg|m4a|mp3|pdf|gif|vcf|docx?|3gp|mov|aac))/i;
const DELETED = /^(הודעה זו נמחקה|מחקת הודעה זו|ההודעה נמחקה|This message was deleted|You deleted this message)/i;
const OMITTED = /^<?\s*(Media omitted|המדיה לא נכללה|(image|video|video note|audio|sticker|GIF|document|Contact card) omitted|(התמונה|הסרטון|הסטיקר|השמע|המסמך|ה-?GIF|המדיה)\s.{0,12}(הושמט|נכלל).*)\s*>?\.?$/i;
const EDITED = /\s*<\s*(This message was edited|ההודעה נערכה|הודעה זו נערכה)\s*>\s*$/i;
const LAUGH = /ח{3,}|😂|🤣|😹|\b(ha){2,}|\blo+l\b|\blmao\b/i;
const GREET = /מזל טוב|יום הולדת|יומולדת|שבת שלום|חג שמח|בוקר טוב|לילה טוב|ערב טוב|שבוע טוב|שנה טובה|תרגיש|רפואה שלמה|בהצלחה|happy birthday|good (morning|night)/i;
const DULL = /(^|\s)\d{1,2}[:.]\d{2}(\s|$)|(^|\s)ב-?\d{1,2}(\s|$)|באיזו? שעה|מתי (נפגשים|יוצאים|אתם)|איפה (נפגשים|אתם)|כתובת|חניה|חנייה|פייבוקס|(^|\s)[בל]?ביט(\s|$)|להעביר לי|תעבירו|שקל|₪|ש["״]ח|קישור|טופס|תזכורת|מי (בא|מגיע)(ה|ים)?(\s|\?|$)|מאשר|מצורף|הועבר/;
const STORY = /נשבע|מאמינ|הזוי|בטעות|פתאום|במקום|נרדמ|שכחתי|נתקע|התברר|בחיים לא|אף פעם|תמיד|אמא של|אבא של|סבתא|חלמתי|גיליתי|החלטתי|השכנ|למה (אני|אתה|את|כל)/;
const LEAN = /^(כן|לא|גם|אז|אבל|כי|זה|זאת|הוא|היא|הם|הן|אותו|אותה|אותם|שם|ואז|אה|אוקיי|סבבה|ברור|נכון|בדיוק)([\s,.!?]|$)/; // leans on the message before it
const EMOJI = /\p{Extended_Pictographic}/gu;
const SECRET = /https?:|www\.|\S+@\S+\.\S+|\d[\d -]{5,}\d|סיסמ|password|קוד אימות|חשבון בנק/i; // hidden unless the host turns it off
const STOP = new Set("של את על עם זה זאת זו לא כן אני אתה את אתם הוא היא הם הן אנחנו יש אין גם אבל או אם כי מה מי איך למה מתי איפה כל רק עוד כבר אז פה שם טוב יותר הכי היה היתה הייתה להיות לי לך לו לה לנו לכם להם שלי שלך שלו שלה שלנו אותי אותך אותו אותה אחד אחת שני אחרי לפני בין עד כמו ממש היום מחר אתמול עכשיו צריך רוצה יכול אפשר בסדר אוקיי תודה סבבה the and you for that this with have are was not but what your from just can all out get like will".split(" "));

// group history lines: "X added Y", "Y left"... Hebrew and English
const Q = /["“״]([^"“”״]+)["”״]/g;
const EV = [
  ["name", /^(.+?) (?:שינה|שינתה|changed)(?: את)? (?:שם הקבוצה|נושא הקבוצה|the group name|the subject|this group's name)(.*)$/i],
  ["icon", /^(.+?) (?:שינה|שינתה|החליף|החליפה|עדכן|עדכנה|changed)(?: את)? (?:תמונת הקבוצה|סמל הקבוצה|the group icon|this group's icon)/i],
  ["desc", /^(.+?) (?:שינה|שינתה|עדכן|עדכנה|changed)(?: את)? (?:תיאור הקבוצה|the group description)/i],
  ["make", /^(.+?) (?:יצר|יצרה|created)(?: את)? (?:הקבוצה|קבוצה|group|this group)/i],
  ["make", /(?:נוצרה על ידי|created by) (.+)$/i],
  ["join", /^(.+?) (?:הצטרף|הצטרפה|joined)(?=\s|$)/i],
  ["kick", /^(.+?) (?:הסיר|הסירה|removed)(?: את)? (.+)$/i],
  ["join", /^(.+?) (?:was added|נוסף|נוספה)(?=\s|\.|$)/i],
  ["add", /^(.+?) (?:הוסיף|הוסיפה|added)(?: את)? (.+)$/i],
  ["left", /^(.+?) (?:עזב|עזבה|יצא|יצאה|left)(?: את הקבוצה| מהקבוצה| the group)?\.?$/i],
];
function sysEvents(t, at) {
  t = t.replace(/\s+/g, " ").trim();
  const nm = (s) => { s = (s || "").replace(/^~\s*/, "").replace(/\.$/, "").trim(); return !s || s.length > 40 || /^(את|אתה|אותך|את\/ה|you)$/i.test(s) ? null : s; };
  for (const [k, re] of EV) {
    const m = re.exec(t);
    if (!m) continue;
    if (k === "name") { const q = [...m[2].matchAll(Q)].map((x) => x[1].trim()); return [{ k, at, by: nm(m[1]), to: q[q.length - 1] }]; }
    if (k === "add" || k === "kick") {
      let l = m[2].replace(/ (?:לקבוצה|מהקבוצה|to the group|from the group)\.?$/i, "").split(/,\s*|\s+and\s+/);
      if (l.length > 1) l = l.flatMap((x, i) => (i === l.length - 1 ? x.split(/ ו[-־]?(?=\S+$)/) : [x]));
      return l.map((x) => ({ k, at, by: nm(m[1]), who: nm(x) }));
    }
    return k === "join" || k === "left" ? [{ k, at, who: nm(m[1]) }] : [{ k, at, by: nm(m[1]) }];
  }
  return [];
}

// An iPhone export without media still says what each file was. Android only says that there was one: "unknown".
// "media" is a sticker, GIF, document or contact card.
const omittedKind = (t) => /image|התמונה/i.test(t) ? "photo" : /video|הסרטון/i.test(t) ? "video" : /audio|השמע/i.test(t) ? "voice" : /^<?\s*(Media omitted|המדיה)/i.test(t) ? "unknown" : "media";

function parseChat(text) {
  const rows = [];
  let cur = null;
  const months = { a: 0, b: 0 };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/[  ]/g, " ");
    const m = HEAD.exec(line.replace(BIDI, ""));
    if (m) {
      const body = m[8];
      const c = body.indexOf(": ");
      const end = c < 0 && /^[^:]{1,60}:$/.test(body) ? body.length - 1 : c;
      if (+m[1] > 12 && m[1].length < 3) months.a++;
      if (+m[2] > 12) months.b++;
      cur = { d: m, from: end > 0 ? body.slice(0, end).replace(/^~\s*/, "").trim() : null, text: end > 0 ? body.slice(end + 1).trim() : body, sys: /:\s‎/.test(line) };
      rows.push(cur);
    } else if (cur && line.trim()) cur.text += "\n" + line.replace(BIDI, "").trim();
  }
  const mdy = months.b > 0 && months.a === 0;
  const out = [], events = [];
  const drop = new Set(), real = new Set(), crypt = (r) => /(מוצפנות מקצה לקצה|end-to-end encrypted)/i.test(r.text);
  // iPhone exports log system lines under the group's name, so that name is not a person. In a two-person chat the same lines come under the contact's name, who is one.
  for (const r of rows) if (r.from && !r.sys && !crypt(r)) real.add(r.from);
  const two = new Set(rows.map((r) => r.from).filter(Boolean)).size <= 2;
  const when = (d) => {
    let [y, mo, da] = d[1].length === 4 ? [+d[1], +d[2], +d[3]] : mdy ? [+d[3], +d[1], +d[2]] : [+d[3], +d[2], +d[1]];
    if (y < 100) y += 2000;
    let h = +d[4];
    if (d[7]) { const pm = /^p|אחה/i.test(d[7]); h = (h % 12) + (pm ? 12 : 0); }
    return { hour: h, at: new Date(y, mo - 1, da, h, +d[5], +(d[6] || 0)).getTime() };
  };
  for (const r of rows) {
    if (!r.from || r.sys) events.push(...sysEvents(r.text, when(r.d).at));
    if (!r.from) continue;
    if (crypt(r)) { if (!two || !real.has(r.from)) drop.add(r.from); continue; }
    const w = when(r.d);
    const o = { from: r.from, at: w.at, hour: w.hour, text: r.text.replace(EDITED, "").trim(), kind: "text" };
    const f = FILE_RE.exec(o.text);
    const attached = f && (/<\s*(attached|מצורף|צורף)/i.test(o.text) || /\([^)]*(attached|מצורף|צורף)[^)]*\)/i.test(o.text));
    if (DELETED.test(o.text)) o.kind = "deleted";
    else if (OMITTED.test(o.text)) { o.kind = omittedKind(o.text); o.text = ""; }
    else if (attached) {
      o.file = f[1];
      o.kind = /jpe?g|png/i.test(f[2]) ? "photo" : /opus|ogg|m4a|aac/i.test(f[2]) ? "voice" : /mp4|3gp|mov/i.test(f[2]) && !/GIF/i.test(f[1]) ? "video" : "media";
      o.text = o.text.replace(/<[^>]*>/g, "").replace(f[1], "").replace(/\([^)]*(attached|מצורף|צורף)[^)]*\)/i, "").trim();
    } else if (r.sys) continue;
    o.text = o.text.replace(/@\+?\d{7,}/g, "@מישהו");
    out.push(o);
  }
  const res = out.filter((m) => !drop.has(m.from));
  res.events = events;
  return res;
}

function senders(msgs) {
  const c = new Map();
  for (const m of msgs) c.set(m.from, (c.get(m.from) || 0) + 1);
  return [...c].sort((a, b) => b[1] - a[1]).map(([id, n]) => ({ id, n }));
}

const shuf = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
// n random items that pass a test. Looks only until it has enough, so a long chat isn't scanned for each question.
const pick = (a, n, ok = () => true) => {
  const left = [...a], out = [];
  for (let i = 0; i < left.length && out.length < n; i++) {
    const j = i + ((Math.random() * (left.length - i)) | 0);
    [left[i], left[j]] = [left[j], left[i]];
    if (ok(left[i])) out.push(left[i]);
  }
  return out;
};
const words = (t) => t.replace(/https?:\S+/g, "").match(/[\p{L}][\p{L}'"׳״]*/gu) || [];
const fmt = (n) => n.toLocaleString("he-IL");

const VOTES = ["מי הכי מזמין משלוחים?", "מי הכי עצלן?", "מי תמיד יודע הכול?", "מי הכי מאחר?", "מי יבטל ברגע האחרון?", "מי היה שורד הכי פחות זמן באי בודד?", "מי יירדם ראשון במסיבה?", "מי הכי דרמטי?", "מי קורא ולא עונה?", "מי היה מסתבך עם שוטר בגלל ויכוח?", "מי הכי קמצן?", "מי ישלח הודעה לאקס בשלוש בלילה?", "מי יהיה מפורסם יום אחד?", "מי ילך לאיבוד גם עם וייז?", "מי שולח הקלטות של חמש דקות?", "מי הכי תחרותי?", "מי יבכה בסרט מצויר?", "מי היה מנצח בריאליטי?", "מי תמיד רעב?", "מי הכי יגיד ׳אני כבר בדרך׳ מהמיטה?", "מי יתחיל דיאטה ביום ראשון?", "מי היה מדבר עם החתול כאילו הוא בן אדם?", "מי היה שורף פסטה?", "מי שומר צילומי מסך של הכול?", "מי תמיד צודק, לדעתו?", "מי היה נשבר ראשון בחדר בריחה?", "מי הכי יקנה משהו מיותר באינטרנט?", "מי היה ראש ממשלה הכי מצחיק?"];

// "who knows me": the player answers in secret, the others guess
const ME = [["מה קונים קודם אחרי זכייה בלוטו?", "דירה", "טיסה לקצה העולם", "כלום, חוסכים", "משהו מיותר לגמרי"], ["מה לוקחים לאי בודד?", "טלפון", "כרית", "אוכל להרבה זמן", "חבר אחד מהקבוצה"], ["מה עושים בשבת בבוקר?", "ישנים עד הצהריים", "ים", "ספורט", "בית קפה"], ["מה הכי מעצבן בנסיעה?", "פקקים", "נהגים אחרים", "מי שבוחר את המוזיקה", "לחפש חניה"], ["איזה כוח על?", "לעוף", "להיות רואה ואינו נראה", "לקרוא מחשבות", "לעצור את הזמן"], ["מה הפחד הכי גדול?", "ג׳וקים", "גבהים", "לדבר מול קהל", "סוללה על אחוז אחד"], ["מה מזמינים בשתיים בלילה?", "פיצה", "המבורגר", "שווארמה", "גלידה"], ["מה עושים כשמישהו מתקשר בלי לתאם?", "עונים מיד", "מסננים", "כותבים ״הכול בסדר?״", "בוהים במסך עד שנגמר"], ["איזו חופשה?", "בטן גב", "טרק", "עיר גדולה", "הבית, בלי אנשים"], ["מה הסוד לערב טוב?", "אוכל", "מוזיקה", "החברים הנכונים", "ללכת הביתה מוקדם"], ["מה הדבר הראשון בבוקר?", "קפה", "טלפון", "נודניק", "מקלחת"], ["על מה מוציאים יותר מדי כסף?", "אוכל בחוץ", "בגדים", "גאדג׳טים", "נסיעות"], ["איזה מקצוע בחיים אחרים?", "שף", "מוזיקאי", "אסטרונאוט", "חוואי"], ["מה עושים במסיבה?", "רוקדים", "עומדים ליד האוכל", "מדברים עם כולם", "מלטפים את הכלב"], ["איך מתמודדים עם ריב?", "מדברים מיד", "שותקים יומיים", "שולחים ממים", "מתנצלים גם בלי סיבה"], ["מה הכי קשה לוותר עליו לחודש?", "קפה", "רשתות חברתיות", "מתוקים", "שינה"]];
const ME_COUPLE = [["איך הכי כיף לי לקבל אהבה?", "מילים טובות", "חיבוק", "מתנה", "שמישהו ישטוף כלים"], ["מה הדייט המושלם שלי?", "מסעדה טובה", "פיקניק בטבע", "סרט בבית", "הופעה"], ["מה הכי מעצבן אותי בבית?", "כלים בכיור", "בגדים על הכיסא", "אור דולק סתם", "שמישהו גמר ולא קנה חדש"], ["מה שבה את ליבי בהתחלה?", "העיניים", "הצחוק", "הסגנון", "השיחות"], ["איזו מתנה הכי תשמח אותי?", "חופשה", "משהו בעבודת יד", "גאדג׳ט", "יום שלם בלי מטלות"], ["מה עוזר לי אחרי ריב?", "לדבר מיד", "שעה לבד", "משהו מתוק", "להתנהג כאילו כלום"], ["איזו מטלה בבית הכי שנואה עליי?", "כלים", "כביסה", "זבל", "ניקוי המקלחת"], ["איפה בא לי לגור בעוד עשר שנים?", "ליד הים", "בעיר", "במושב", "בחו״ל"], ["מה הכי רומנטי בעיניי?", "פתק קטן", "ארוחה שבישלו לי", "הפתעה באמצע היום", "טיול בלי טלפונים"], ["מה מציל לי יום גרוע?", "אוכל", "חיבוק", "סדרה", "שקט"], ["מתי הכי כדאי לא לדבר איתי?", "לפני הקפה", "כשבא לי אוכל", "באמצע סדרה", "מיד אחרי העבודה"], ["על מה הכי קשה לי להתפשר?", "על המזגן", "על האוכל", "על הסדרה", "על הצד במיטה"]];
const ME_TWO = [["למה אתקשר אליך בשתיים בלילה?", "יש סיפור שחייבים לשמוע", "נתקעתי בלי טרמפ", "סתם משעמם לי", "לא אתקשר, אשלח הודעה"], ["מה הכי כיף לי שנעשה ביחד?", "לאכול", "לצאת", "לרכל", "כלום, וזה הקטע"], ["לאיזה טיול בא לי שניסע?", "תאילנד", "רואד טריפ", "סוף שבוע באירופה", "צימר בצפון"], ["מה הכי חשוב לי בחברות?", "כנות", "הומור", "זמינות", "שמירת סודות"], ["מה הכי סביר שאשכח?", "יום הולדת", "לענות להודעה", "איפה החניתי", "מה סיפרו לי אתמול"], ["איזה עסק בא לי שנפתח?", "מסעדה", "פודקאסט", "בית קפה עם כלבים", "אפליקציה שלא תצליח"], ["במה הכי כדאי להתייעץ איתי?", "אהבה", "כסף", "איפה לאכול", "עדיף שלא"], ["מה יגרום לי לבטל תוכניות?", "גשם", "ספה", "סדרה חדשה", "שום דבר, תמיד בא לי"]];
// "same answer": everyone picks in secret, and whoever picked alike scores
const SAME = [["ים או הר?", "ים", "הר", "הספה"], ["מה אוכלים הערב?", "פיצה", "סושי", "המבורגר", "מה שיש במקרר"], ["לאן טסים מחר?", "יוון", "תאילנד", "ניו יורק", "איטליה"], ["מה רואים?", "קומדיה", "מתח", "דוקו", "משהו שכבר ראינו"], ["כלב או חתול?", "כלב", "חתול", "שניהם", "אף אחד מהם"], ["מה שמים על הפיצה?", "זיתים", "פטריות", "בצל", "אננס"], ["באיזו שעה נגמר ערב טוב?", "עשר", "חצות", "שתיים", "בזריחה"], ["איזו עונה?", "קיץ", "חורף", "אביב", "סתיו"], ["מה לוקחים מבית שעולה באש?", "טלפון", "אלבום תמונות", "מחשב", "את האוכל מהמקרר"], ["איזה חטיף קונים לדרך?", "במבה", "ביסלי", "שוקולד", "גרעינים"], ["מה עושים עם מיליון שקל?", "דירה", "טיול", "חוסכים", "מבזבזים בשבוע"], ["איך מגיעים?", "מוקדם", "בדיוק בזמן", "רבע שעה באיחור", "לא מגיעים"], ["מתוק או מלוח?", "מתוק", "מלוח", "קודם מלוח ואז מתוק"], ["איפה יושבים במסעדה?", "ליד החלון", "בפינה", "בחוץ", "על הבר"], ["מה ההמצאה הכי טובה?", "מזגן", "אינטרנט", "פיצה", "כפתור הנודניק"], ["לאיזו תקופה חוזרים?", "שנות השמונים", "שנות התשעים", "ימי הביניים", "נשארים כאן"], ["איזה ממרח?", "חומוס", "טחינה", "שוקולד", "גבינה"], ["מה הכי גרוע?", "פקק", "תור ארוך", "וואי פיי איטי", "טלפון בלי סוללה"]];
const SAME_COUPLE = [["לאן יוצאים לערב זוגי?", "מסעדה", "סרט", "הליכה על הים", "נשארים בבית"], ["איזו טמפרטורה במזגן?", "19", "22", "24", "בלי מזגן"], ["מי היה מסדר את הבית אם היינו זוכים בלוטו?", "עוזר בית", "רובוט", "אנחנו, כמו תמיד", "עוברים למלון"], ["איך חוגגים יום שנה?", "חופשה", "מסעדה", "מתנות", "נזכרים בו יום אחרי"], ["איזה ריב הכי שלנו?", "מה אוכלים", "מי שכח", "מתי יוצאים", "אנחנו לא רבים"], ["איזו חיית מחמד נגדל?", "כלב", "חתול", "דג", "צמח זה מספיק"], ["מה השיר שלנו?", "משהו שקט ורומנטי", "להיט לריקודים", "ישראלי ישן", "אין לנו שיר"], ["מה הסופ״ש המושלם?", "צימר", "ים", "חברים", "לישון"]];
const VOTES_COUPLE = ["מי נרדם ראשון באמצע הסרט?", "מי גונב את השמיכה?", "מי מתנצל ראשון אחרי ריב?", "מי מחליט בסוף מה אוכלים?", "מי יותר בקטע הרומנטי?", "למי לוקח יותר זמן להתארגן?", "מי זוכר תאריכים חשובים?", "מי מתחיל את הוויכוחים?", "מי התחיל עם מי?", "מי מבשל יותר טוב?", "מי שולט בשלט?", "מי אומר ׳לא רעב׳ ואז אוכל מהצלחת של השני?", "מי שואל ׳על מה חושבים?׳", "מי היה שורד יותר זמן לבד בבית?"];

// imposter: everyone gets the first word, one player gets the second (or the other way round)
const IMP = [["פיצה", "המבורגר"], ["ים", "בריכה"], ["חתונה", "יום הולדת"], ["קפה", "תה"], ["כלב", "חתול"], ["אוטובוס", "רכבת"], ["גלידה", "ארטיק"], ["כדורגל", "כדורסל"], ["מנגל", "פיקניק"], ["צבא", "בית ספר"], ["סושי", "פלאפל"], ["קולנוע", "תיאטרון"], ["גיטרה", "פסנתר"], ["שלג", "גשם"], ["מטוס", "מסוק"], ["רופא", "וטרינר"], ["אבטיח", "מלון"], ["בירה", "יין"], ["קמפינג", "מלון נופש"], ["טיקטוק", "אינסטגרם"], ["מכולת", "סופר"], ["דייט", "ראיון עבודה"], ["סבתא", "אמא"], ["אופניים", "קורקינט"], ["חומוס", "טחינה"], ["בוס", "מורה"]];

/* msgs: parsed messages with .from already mapped to display names; files: Map lower-case name -> {size, blob()} */
function buildPools(msgs, members, { skip = new Set(), banned = [], files = new Map(), clean = true, customVotes = [], mode = "group" } = {}) {
  const duo = mode !== "group";
  const inGame = new Set(members);
  const ban = banned.map((b) => b.toLowerCase());
  const okText = (t) => !(clean && SECRET.test(t)) && !ban.some((b) => t.toLowerCase().includes(b));
  const opts = (right, all, n = 4) => { const o = shuf([right, ...pick(all.filter((x) => x !== right), n - 1)]); return { o, a: o.indexOf(right) }; };
  const pools = { quote: [], pair: [], most: [], word: [], photo: [], pic: [], act: [], vote: [], next: [], me: [], same: [], fake: [], cap: [], imp: [] };

  const flag = msgs.map((m) => (m.kind === "text" ? LAUGH.test(m.text) ? 1 : 0 : 0));
  // how did the group react? each person who laughed counts once, and less if other messages came in between
  const heat = (i) => {
    const me = msgs[i].from, laughed = new Set(), spoke = new Set();
    let s = 0, between = 0;
    for (let j = i + 1; j < Math.min(msgs.length, i + 14) && between < 4; j++) {
      const x = msgs[j];
      if (x.at - msgs[i].at > 6e5) break;
      const ha = flag[j] & 1;
      if (x.from !== me) {
        spoke.add(x.from);
        if (ha && !laughed.has(x.from)) { laughed.add(x.from); s += (/ח{6,}|🤣|😂{2,}/.test(x.text) ? 4 : 3) * 0.5 ** between; }
      }
      if (!ha || words(x.text).length > 3) between++;
    }
    return s + Math.min(3, spoke.size) * 0.4;
  };
  const good = [], cand = [];
  const freq = new Map(), by = new Map(), copies = new Map();
  msgs.forEach((m, i) => {
    if (m.kind !== "text" || !inGame.has(m.from)) return;
    const ws = words(m.text);
    copies.set(m.text, (copies.get(m.text) || 0) + 1);
    for (const w of ws) {
      freq.set(w, (freq.get(w) || 0) + 1);
      if (!by.has(m.from)) by.set(m.from, new Map());
      const b = by.get(m.from); b.set(w, (b.get(w) || 0) + 1);
    }
    if (m.text.length >= 10 && m.text.length <= 170 && ws.length >= 3 && okText(m.text)) cand.push({ m, i, ws });
  });
  const old = (...keys) => keys.some((k) => skip.has(hash(k)));

  // ---- the piece of chat shown with the answer ----
  // c: { l: lines, w: text to highlight }. A line is a message { n, t, h, m: it is the answer } or a note { s }.
  const KIND = { photo: "📷 תמונה", video: "🎬 סרטון", voice: "🎤 הקלטה", deleted: "🚫 ההודעה נמחקה", unknown: "📎 קובץ", media: "📎 קובץ" };
  const cut = (t, n = 230) => (t.length > n ? t.slice(0, n).trimEnd() + "…" : t);
  const shown = (m) => m && inGame.has(m.from) && (m.kind !== "text" || m.text) && okText(m.text);
  const dayOf = (t) => new Date(t).toLocaleDateString("he-IL", { day: "numeric", month: "long", year: "numeric" });
  const clock = (t) => { const d = new Date(t); return d.getHours() + ":" + String(d.getMinutes()).padStart(2, "0"); };
  const span = (ms) => { const h = ms / 36e5; return h >= 48 ? `${Math.round(h / 24)} ימים` : h >= 2 ? `${Math.round(h)} שעות` : `${Math.round(ms / 6e4)} דקות`; };
  // items: message indexes, or notes as strings. v lists the texts, so that a later question won't ask about what was already seen.
  const convo = (items, marks = [], w) => {
    if (!items.every((x) => typeof x === "string" || shown(msgs[x]))) return {};
    const l = [], v = [];
    let day = "";
    for (const x of items) {
      if (typeof x === "string") { l.push({ s: x }); continue; }
      const m = msgs[x], d = dayOf(m.at);
      if (d !== day) l.push({ s: (day = d) });
      l.push({ n: m.from, h: clock(m.at), t: cut(m.kind === "text" ? m.text : [KIND[m.kind], m.kind !== "deleted" && m.text].filter(Boolean).join(" ")), ...(marks.includes(x) ? { m: 1 } : {}) });
      if (m.text) v.push(m.text);
      if (m.file) v.push("p:" + m.file);
    }
    return { c: { l, ...(w ? { w } : {}) }, v };
  };
  // what was said right after message i
  const after = (i, n, ms = 6e5) => { const r = []; for (let j = i + 1; j <= i + n && shown(msgs[j]) && msgs[j].at - msgs[j - 1].at <= ms; j++) r.push(j); return r; };
  const before = (i, ms = 6e5) => (shown(msgs[i - 1]) && msgs[i].at - msgs[i - 1].at <= ms ? [i - 1] : []);
  const laughs = (i) => { const r = new Set(); for (let j = i + 1; j < Math.min(msgs.length, i + 9) && msgs[j].at - msgs[i].at < 6e5; j++) if (flag[j] && msgs[j].from !== msgs[i].from && inGame.has(msgs[j].from)) r.add(msgs[j].from); return r.size; };
  const laughed = (i) => { const n = laughs(i); return n ? ` · ${n === 1 ? "אחד צחק" : `${n} צחקו`} מזה` : ""; };
  // replies are worth showing only when somebody laughed
  const replies = (i) => { const r = after(i, 3), k = r.findLastIndex((j) => flag[j] && msgs[j].from !== msgs[i].from); return k < 0 ? {} : convo([i, ...r.slice(0, k + 1)], [i]); };
  for (const { m, i, ws } of cand) {
    const t = m.text, n = t.length;
    let s = Math.random() * 1.2 + heat(i);
    s += n >= 20 && n <= 110 ? 1 : n > 140 ? -1 : 0;
    s += Math.min(1.5, ws.filter((w) => w.length >= 4 && freq.get(w) <= 3).length * 0.4); // unusual words
    s += Math.min(0.8, ws.filter((w) => w.length >= 3 && !STOP.has(w) && freq.get(w) >= 4 && by.get(m.from).get(w) / freq.get(w) > 0.6).length * 0.4); // sounds like this person
    if (STORY.test(t)) s += 1;
    if (/[!?]{2,}/.test(t)) s += 0.5;
    if (LEAN.test(t)) s -= 1;
    if (DULL.test(t)) s -= 2.5;
    if (GREET.test(t)) s -= 4;
    if (copies.get(t) > 1 || (t.match(/\n/g) || []).length > 1 || (t.match(EMOJI) || []).length > 4) s -= 3; // pasted or forwarded
    if (LAUGH.test(t) && ws.length < 5) s -= 2;
    if (old(t)) s -= 100; // already played: only when nothing else is left
    good.push({ m, i, ws, s });
  }
  good.sort((a, b) => b.s - a.s);
  // best first, but spread between people and evenings, so one chatterbox or one funny night doesn't fill the game
  const spread = (list, who) => {
    const c = new Map(), days = new Map();
    return [...list].sort((a, b) => b.s - a.s).slice(0, 900).map((x) => {
      const d = Math.floor(x.m.at / 108e5), n = c.get(who(x)) || 0, e = days.get(d) || 0;
      c.set(who(x), n + 1); days.set(d, e + 1);
      return { x, r: x.s - n * 0.8 - e * 1.5 };
    }).sort((a, b) => b.r - a.r).map((y) => y.x);
  };
  const named = (g) => g.m.text.includes(g.m.from) || g.m.text.includes(g.m.from.split(" ")[0]); // the message gives its writer away

  let used = new Set();
  // with two people "who wrote it" has only two answers, so it is left to groups
  if (members.length >= 2 && !duo) for (const g of spread(good.filter((g) => !named(g)), (x) => x.m.from)) {
    if (pools.quote.length >= 40) break;
    if (used.has(g.m.text)) continue;
    used.add(g.m.text);
    pools.quote.push({ k: "quote", q: "מי כתב את זה?", b: [g.m.text], ...opts(g.m.from, members), f: new Date(g.m.at).toLocaleDateString("he-IL", { month: "long", year: "numeric" }) + laughed(g.i), ...replies(g.i), u: [g.m.text] });
  }

  // a message and the quick answer to it; the exchange is as good as both sides
  const score = new Map(good.map((g) => [g.i, g.s]));
  const prs = [];
  for (const g of good) {
    const p = msgs[g.i - 1];
    if (!p || p.kind !== "text" || p.from === g.m.from || !inGame.has(p.from) || g.m.at - p.at > 18e4 || p.text.length < 6 || p.text.length > 150 || !okText(p.text)) continue;
    prs.push({ ...g, p, s: g.s + Math.max(-2, score.get(g.i - 1) ?? 0) * 0.4 + (p.text.includes("?") ? 1 : 0) + (LEAN.test(g.m.text) ? 1 : 0) - (old(p.text) ? 100 : 0) });
  }
  const quick = new Map(); // how many quick answers each person gave each other person
  for (let i = 1; i < msgs.length; i++) { const a = msgs[i], b = msgs[i - 1]; if (a.from !== b.from && a.at - b.at <= 18e4) { const k = a.from + "\n" + b.from; quick.set(k, (quick.get(k) || 0) + 1); } }
  const replied = (a, b) => ({ u: "פעמים שכתבו זה אחרי זה תוך 3 דקות", l: [[a, b], [b, a]].map(([x, y]) => [`${y}, ואז ${x}`, quick.get(x + "\n" + y) || 0]).sort((x, y) => y[1] - x[1]) });
  if (members.length >= 2 && !duo) {
    const all = [];
    for (const a of members) for (const b of members) if (a !== b) all.push(`${a}, ואז ${b}`);
    used = new Set();
    for (const g of spread(prs, (x) => x.m.from)) {
      if (pools.pair.length >= 30) break;
      if (used.has(g.m.text) || used.has(g.p.text)) continue;
      used.add(g.m.text); used.add(g.p.text);
      const right = `${g.p.from}, ואז ${g.m.from}`, swap = `${g.m.from}, ואז ${g.p.from}`;
      const o = shuf([right, swap, ...pick(all.filter((x) => x !== right && x !== swap), 2)]);
      pools.pair.push({ k: "pair", q: "מי כתב, ומי כתב מיד אחריו?", b: [g.p.text, g.m.text], o, a: o.indexOf(right), st: replied(g.m.from, g.p.from), u: [g.p.text, g.m.text] });
    }
  }

  // what came next, real or fake
  const short = (g) => g.m.text.length <= 120 && !g.m.text.includes("\n");
  const G2 = good.filter(short), G3 = G2.filter((g) => g.s > 0).length >= 40 ? G2.filter((g) => g.s > 0) : G2;
  used = new Set();
  for (const g of spread(prs.filter(short), (x) => x.m.from)) {
    if (pools.next.length >= 24) break;
    const p = g.p;
    if (p.text.length < 8 || used.has(g.m.text) || used.has(p.text)) continue;
    const other = (x) => x.m.text !== g.m.text && x.m.text !== p.text && Math.abs(x.m.text.length - g.m.text.length) < 45 && Math.abs(x.m.at - g.m.at) > 18e5;
    const wrong = [...new Set([...pick(G3, 3, (x) => other(x) && x.m.from === g.m.from), ...pick(G3, 6, other)].map((x) => x.m.text))].slice(0, 3);
    if (wrong.length < 3) continue;
    used.add(g.m.text); used.add(p.text);
    const o = shuf([g.m.text, ...wrong]);
    pools.next.push({ k: "next", q: "מה נכתב מיד אחר כך?", b: [`${p.from}: ${p.text}`], o, a: o.indexOf(g.m.text), f: `ההמשך האמיתי הגיע מ־${g.m.from}, ${dayOf(g.m.at)}`, u: [g.m.text, p.text] });
  }
  const trios = [];
  if (!duo) for (const n of shuf(members)) {
    const t = [...new Set(G2.filter((g) => g.m.from === n && !named(g)).slice(0, 30).map((g) => g.m.text))];
    for (let j = 0; j + 3 <= t.length && j < 9; j += 3) trios.push({ j, q: { k: "fake", q: `איזו הודעה של ${n} מזויפת?`, m: n, r: t.slice(j, j + 3), u: t.slice(j, j + 3) } });
  }
  pools.fake = trios.sort((a, b) => a.j - b.j).map((x) => x.q); // everyone's best three first
  const mine = mode === "couple" ? ME_COUPLE : mode === "two" ? ME_TWO : [];
  pools.me = [...shuf(mine), ...shuf(ME)].map(([q, ...o]) => ({ k: "me", q, o: duo ? o.map((x) => (x === "חבר אחד מהקבוצה" ? "מי שמשחק איתי" : x)) : o, u: ["e:" + q] }));
  pools.same = shuf([...(mode === "couple" ? SAME_COUPLE : []), ...SAME]).map(([q, ...o]) => ({ k: "same", q, o, u: ["b:" + q] }));
  // words the group really uses come first
  if (!duo) pools.imp = shuf(IMP).sort((a, b) => (freq.has(b[0]) || freq.has(b[1]) ? 1 : 0) - (freq.has(a[0]) || freq.has(a[1]) ? 1 : 0)).map((w) => ({ k: "imp", q: "מי המתחזה?", u: ["i:" + w], w: Math.random() < 0.5 ? w : [w[1], w[0]] }));

  // who is the most...
  const st = {};
  for (const n of members) st[n] = { n: 0, len: 0, texts: 0, laugh: 0, night: 0, morn: 0, q: 0, media: 0, voice: 0, unk: 0, del: 0, emo: 0, short: 0, streak: 0, open: 0, kill: 0, sorry: 0, late: 0, food: 0, love: 0, me: 0, excl: 0 };
  let run = 0;
  msgs.forEach((m, i) => {
    const p = msgs[i - 1], x = msgs[i + 1];
    run = p && p.from === m.from ? run + 1 : 1;
    const s = st[m.from];
    if (!s) return;
    s.n++; s.streak = Math.max(s.streak, run);
    if (m.hour < 5) s.night++;
    if (m.hour >= 5 && m.hour < 8) s.morn++;
    if (m.kind === "deleted") return void s.del++;
    if (m.kind === "voice") s.voice++;
    if (m.kind === "photo" || m.kind === "video") s.media++;
    if (m.kind === "unknown") s.unk++;
    if (p && m.at - p.at > 216e5) s.open++;
    if (x && x.at - m.at > 216e5) s.kill++;
    const t = m.text;
    if (!t || m.kind !== "text") return;
    s.texts++; s.len += t.length;
    if (LAUGH.test(t)) s.laugh++;
    if (t.includes("?")) s.q++;
    if (t.includes("!")) s.excl++;
    s.emo += (t.match(EMOJI) || []).length;
    if (!/\s/.test(t)) s.short++;
    if (/סליחה|מצטער|sorry/i.test(t)) s.sorry++;
    if (/מאחר|אאחר|בדרך|עוד \d+ ד/.test(t)) s.late++;
    if (/אוכל|רעב|פיצה|המבורגר|סושי|שווארמה|פלאפל|וולט|משלוח/.test(t)) s.food++;
    if (/אוהב|אהוב|❤|😍|🥰/.test(t)) s.love++;
    if (/(^|\s)אני(\s|$)/.test(t)) s.me++;
  });
  // Evidence for the winner. at: indexes of n's messages; the best of them by rank, or one of the few best when there is no "most".
  const mineAt = new Map(members.map((n) => [n, []]));
  msgs.forEach((m, i) => mineAt.get(m.from)?.push(i));
  const texts = (n, f = () => true) => mineAt.get(n).filter((i) => msgs[i].kind === "text" && shown(msgs[i]) && msgs[i].text.length <= 230 && f(msgs[i].text, msgs[i]));
  const best = (l, rank) => l.reduce((a, i) => { const r = rank(i); return !a || r > a.r ? { i, r } : a; }, null)?.i;
  const nice = (i) => score.get(i) ?? (msgs[i].text.length > 12 ? -2 : -5);
  const some = (l) => pick([...l].sort((x, y) => nice(y) - nice(x)).slice(0, 4), 1)[0];
  const one = (i, w, ctx = []) => (i == null ? {} : convo([...ctx, i, ...(after(i, 1, 3e5))], [i], w));
  const like = (re) => (n) => { const i = some(texts(n, (t) => re.test(t))); return one(i, i != null && re.exec(msgs[i].text)[0].trim()); };
  const extreme = (re) => (n) => { const len = (i) => Math.max(0, ...(msgs[i].text.match(re) || []).map((x) => x.length)), i = best(texts(n), (i) => len(i) + (msgs[i].text.match(re) || []).length * 0.1); return i == null || !len(i) ? {} : one(i, msgs[i].text.match(re).sort((a, b) => b.length - a.length)[0]); };
  const busiest = (f, unit) => (n) => { const c = new Map(); for (const i of mineAt.get(n)) if (f(msgs[i])) { const d = dayOf(msgs[i].at); c.set(d, (c.get(d) || 0) + 1); } const [d, k] = [...c].sort((a, b) => b[1] - a[1])[0] || []; return k > 2 ? { f: `היום הכי עמוס: ${d}, ${fmt(k)} ${unit}` } : {}; };
  const hours = (lo, hi) => (n) => one(some(texts(n, (t, m) => m.hour >= lo && m.hour < hi)));
  const quiet = (n, kill) => { // the longest silence next to a message of n
    const l = mineAt.get(n).filter((i) => shown(msgs[i]) && msgs[i + (kill ? 1 : -1)]), gap = (i) => (kill ? msgs[i + 1].at - msgs[i].at : msgs[i].at - msgs[i - 1].at), i = best(l, gap);
    return i == null || gap(i) < 216e5 ? {} : convo(kill ? [...before(i), i, `ואז ${span(gap(i))} של שקט`] : [`אחרי ${span(gap(i))} של שקט`, i, ...after(i, 2, 36e5)], [i]);
  };
  const row = (n) => { // the longest run of messages nobody answered
    let end = -1, top = 0, c = 0;
    msgs.forEach((m, i) => { c = i && msgs[i - 1].from === m.from ? c + 1 : 1; if (m.from === n && c > top) { top = c; end = i; } });
    const l = []; for (let i = end - top + 1; i <= end; i++) if (shown(msgs[i])) l.push(i);
    return l.length < 3 ? {} : convo(top <= 5 ? l : [...l.slice(0, 3), `ועוד ${top - 4} הודעות ברצף`, l[l.length - 1]], l);
  };
  const wordy = (n) => { const i = best(mineAt.get(n).filter((i) => msgs[i].kind === "text" && shown(msgs[i])), (i) => msgs[i].text.length); return i == null ? {} : { ...convo([i, ...(msgs[i].text.length > 230 ? [`ועוד ${fmt(msgs[i].text.length - 230)} תווים`] : []), ...after(i, 1)], [i]), f: `ההודעה הכי ארוכה: ${fmt(msgs[i].text.length)} תווים` }; };
  const oneWord = (n) => { const i = best(texts(n, (t) => !/\s/.test(t)).filter((i) => before(i).length && msgs[i - 1].from !== n && msgs[i - 1].kind === "text"), (i) => Math.min(200, msgs[i - 1].text.length)); return i == null ? {} : convo([i - 1, i], [i]); };
  const laughing = (n) => { const i = best(texts(n, (t) => LAUGH.test(t)).filter((i) => before(i).length && msgs[i - 1].from !== n), (i) => Math.max(0, ...(msgs[i].text.match(/ח{3,}|[😂🤣]+/gu) || []).map((x) => x.length)) + Math.max(0, score.get(i - 1) ?? 0)); return i == null ? {} : convo([i - 1, i], [i]); };
  // question, count, unit, evidence, counts files, has no total
  const M = [
    ["מי הכי חופר בקבוצה?", (s) => s.n, "הודעות", busiest(() => true, "הודעות")], ["מי כותב את ההודעות הכי ארוכות?", (s) => (s.texts > 15 ? Math.round(s.len / s.texts) : 0), "תווים בממוצע", wordy, 0, 1],
    ["מי הכי צוחק?", (s) => s.laugh, "הודעות עם צחוק", laughing], ["מי הכי פעיל בלילה, בין חצות לחמש?", (s) => s.night, "הודעות", hours(0, 5)],
    ["מי כותב כשכולם עוד ישנים, בין חמש לשמונה בבוקר?", (s) => s.morn, "הודעות", hours(5, 8)], ["מי שואל הכי הרבה שאלות?", (s) => s.q, "הודעות עם שאלה", extreme(/\?+/g)],
    ["מי שולח הכי הרבה תמונות וסרטונים?", (s) => s.media, "קבצים", busiest((m) => m.kind === "photo" || m.kind === "video", "קבצים"), 1], ["מי מכור להקלטות קוליות?", (s) => s.voice, "הקלטות", busiest((m) => m.kind === "voice", "הקלטות"), 1],
    ["מי מוחק הכי הרבה הודעות?", (s) => s.del, "הודעות שנמחקו", busiest((m) => m.kind === "deleted", "הודעות שנמחקו")], ["מי שופך הכי הרבה אימוג׳ים?", (s) => s.emo, "אימוג׳ים", (n) => one(best(texts(n), (i) => (msgs[i].text.match(EMOJI) || []).length))],
    ["מי הכי עונה במילה אחת?", (s) => s.short, "הודעות של מילה אחת", oneWord], ["מי שלח הכי הרבה הודעות ברצף בלי שאף אחד ענה?", (s) => s.streak, "הודעות ברצף", row, 0, 1],
    ["מי מעיר את הקבוצה אחרי שתיקה ארוכה?", (s) => s.open, "פעמים", (n) => quiet(n, false)], ["מי הורג את השיחה? אחרי ההודעה שלו כולם שותקים", (s) => s.kill, "פעמים", (n) => quiet(n, true)],
    ["מי הכי מתנצל?", (s) => s.sorry, "התנצלויות", like(/סליחה|מצטערת?|sorry/i)], ["מי הכי כותב שהוא ״בדרך״ או מאחר?", (s) => s.late, "פעמים", like(/מאחרת?|אאחר|בדרך|עוד \d+ ד[^\s]*/)],
    ["מי הכי מדבר על אוכל?", (s) => s.food, "הודעות", like(/אוכל|רעב|פיצה|המבורגר|סושי|שווארמה|פלאפל|וולט|משלוח/)], ["מי הכי מפזר אהבה?", (s) => s.love, "הודעות", like(/אוהבת?|אהובה?|❤️?|😍|🥰/)],
    ["מי הכי אומר ״אני״?", (s) => s.me, "הודעות", (n) => one(best(texts(n, (t) => /(^|\s)אני(\s|$)/.test(t)), (i) => msgs[i].text.split(/\s+/).filter((w) => w === "אני").length * 10 + nice(i)), "אני")], ["מי הכי צועק עם סימני קריאה!", (s) => s.excl, "הודעות", extreme(/!+/g)],
  ];
  const unk = members.some((n) => st[n].unk);
  for (const [q, fn, unit, show, file, avg] of shuf(M)) { // file: counts files, so it must hold even if every unknown file of the others was of this kind
    const r = members.map((n) => [n, fn(st[n])]).sort((a, b) => b[1] - a[1]);
    if (r.length < 2 || r[0][1] < 3 || r[0][1] < r[1][1] * 1.05) continue; // skip near-ties: the answer must be clear
    if (file && r.slice(1).some(([n, v]) => v + st[n].unk >= r[0][1])) continue;
    const sum = r.reduce((a, x) => a + x[1], 0), hide = file && unk;
    pools.most.push({ k: "most", q, ...opts(r[0][0], members), ...(hide ? {} : { st: { u: unit, l: r.slice(0, 6).filter((x) => x[1]), ...(avg ? {} : { t: sum }) }, ...show(r[0][0]) }), u: ["m:" + q] });
  }

  // with two people "who is the most" is a coin flip, so most of these ask how many instead
  if (duo) {
    const N = [["כמה הודעות", (s) => s.n], ["כמה הודעות עם צחוק", (s) => s.laugh], ["כמה הודעות בין חצות לחמש בבוקר", (s) => s.night], ["כמה הודעות עם סימן שאלה", (s) => s.q], ...(unk ? [] : [["כמה תמונות וסרטונים", (s) => s.media], ["כמה הקלטות קוליות", (s) => s.voice]]), ["כמה הודעות שנמחקו", (s) => s.del], ["כמה אימוג׳ים", (s) => s.emo], ["כמה הודעות של מילה אחת", (s) => s.short], ["כמה התנצלויות", (s) => s.sorry], ["כמה הודעות על אוכל", (s) => s.food], ["כמה הודעות עם אהבה או לב", (s) => s.love], ["כמה פעמים ״אני״", (s) => s.me]];
    const num = [];
    for (const [q, fn] of N) for (const n of members) {
      const v = fn(st[n]);
      if (v < 8) continue;
      const k = (Math.random() * 4) | 0, o = [0, 1, 2, 3].map((i) => { const x = v * 2.2 ** (i - k); return i === k ? v : x > 200 ? Math.round(x / 10) * 10 + (v % 10) : Math.round(x); });
      if (new Set(o).size < 4) continue;
      num.push({ k: "most", q: `${q} יש ל${/^[א-ת]/.test(n) ? "" : "־"}${n} בצ׳אט?`, o: o.map(fmt), a: k, st: { u: q.replace(/^כמה /, ""), l: members.map((x) => [x, fn(st[x])]).sort((a, b) => b[1] - a[1]), t: members.reduce((a, x) => a + fn(st[x]), 0) }, u: ["n:" + q] });
    }
    const who = pools.most, how = shuf(num);
    pools.most = [];
    while (who.length || how.length) pools.most.push(...how.splice(0, 2), ...who.splice(0, 1));
  }

  // missing word
  const content = [...freq].filter(([w, c]) => w.length >= 3 && c >= 2 && !STOP.has(w) && !LAUGH.test(w) && okText(w) && !inGame.has(w)).map(([w]) => w);
  const blanks = [];
  used = new Set();
  if (content.length >= 12) for (const g of spread(good, (x) => x.m.from)) {
    if (blanks.length >= 24) break;
    if (used.has(g.m.text) || g.ws.length < 4) continue;
    const c = g.ws.filter((w) => w.length >= 3 && !STOP.has(w) && !LAUGH.test(w) && !inGame.has(w));
    if (!c.length) continue;
    // hide the surprising word: rare in this group, and near the end, where the joke usually is
    const worth = (w) => -Math.log2(freq.get(w)) + g.m.text.lastIndexOf(w) / g.m.text.length + Math.min(7, w.length) * 0.15;
    const w = c.sort((a, b) => worth(b) - worth(a))[0];
    const at = g.m.text.lastIndexOf(w);
    const near = content.filter((x) => x !== w && !g.ws.includes(x) && x.slice(0, 3) !== w.slice(0, 3) && Math.abs(x.length - w.length) <= 2 && (x[0] === w[0] || x.slice(-2) === w.slice(-2)));
    const far = content.filter((x) => x !== w && !g.ws.includes(x) && Math.abs(x.length - w.length) <= 3);
    const wrong = [...new Set([...pick(near, 2), ...pick(far, 5)])].slice(0, 3);
    if (wrong.length < 3) continue;
    used.add(g.m.text);
    const o = shuf([w, ...wrong]);
    blanks.push({ k: "word", q: `מה המילה החסרה בהודעה של ${g.m.from}?`, f: `${freq.get(w) > 1 ? `״${w}״ מופיעה בצ׳אט ${fmt(freq.get(w))} פעמים` : `הפעם היחידה שמישהו כתב ״${w}״ בצ׳אט`} · ${dayOf(g.m.at)}`, b: [g.m.text.slice(0, at) + "_____" + g.m.text.slice(at + w.length)], o, a: o.indexOf(w), u: [g.m.text] });
  }
  // signature words
  const sig = [];
  // the word in action: several times in a row if that ever happened, otherwise a few good messages
  const usage = (n, w) => {
    const l = texts(n, (t) => t.includes(w) && words(t).includes(w)), runs = [];
    for (const i of l) { const r = runs[runs.length - 1]; r && r[r.length - 1] === i - 1 ? r.push(i) : runs.push([i]); }
    const run = runs.sort((a, b) => b.length - a.length)[0];
    if (!run) return {};
    const seen = new Set(), few = [...l].sort((a, b) => nice(b) - nice(a)).filter((i) => !seen.has(msgs[i].text) && seen.add(msgs[i].text)).slice(0, 3).sort((a, b) => a - b);
    const show = run.length > 1 ? run.slice(0, 4) : few;
    return convo(show, [], w);
  };
  if (!duo) for (const n of members) {
    const b = by.get(n);
    if (!b) continue;
    const best = [...b].filter(([w, c]) => c >= 4 && w.length >= 3 && !STOP.has(w) && !LAUGH.test(w) && !inGame.has(w) && okText(w) && c / freq.get(w) >= 0.6).sort((x, y) => (y[1] * y[1]) / freq.get(y[0]) - (x[1] * x[1]) / freq.get(x[0])).slice(0, 3);
    for (const [w, c] of best) sig.push({ k: "word", q: "מי כתב הכי הרבה את המילה הזאת?", b: [w], ...opts(n, members), f: `${n}: ${fmt(c)} פעמים מתוך ${fmt(freq.get(w))}`, ...usage(n, w), u: ["w:" + w] });
  }
  const sb = shuf(sig);
  while (blanks.length || sb.length) { if (blanks.length) pools.word.push(blanks.shift()); if (blanks.length) pools.word.push(blanks.shift()); if (sb.length) pools.word.push(sb.shift()); }

  // photos
  const ph = [];
  msgs.forEach((m, i) => {
    if (m.kind !== "photo" || !m.file || !inGame.has(m.from)) return;
    const f = files.get(m.file.toLowerCase());
    if (!f || f.size < 15000) return;
    const t = m.text; // pictures people reacted to or captioned come first
    ph.push({ m, i, f, s: Math.random() * 1.2 + heat(i) + (t && okText(t) && words(t).length > 1 ? 1 : 0) - (old("p:" + m.file) ? 100 : 0) });
  });
  const sp = spread(ph, (x) => x.m.from);
  Object.defineProperty(pools, "pics", { value: sp.map((x) => x.f) }); // best and unplayed first; not a category
  const reacts = [];
  for (const x of sp) {
    const t = x.m.text; // only a caption sent with the photo itself: a message that came later may be about something else
    if (t && t.length >= 6 && t.length <= 150 && words(t).length >= 2 && okText(t)) reacts.push({ ...x, t });
  }
  for (const x of ph.length >= 4 ? reacts.slice(0, 15) : []) {
    const ph2 = ph.filter((y) => y.m.text !== x.t), o = shuf([x, ...[...shuf(ph2.filter((y) => Math.abs(y.m.at - x.m.at) > 18e5)), ...shuf(ph2.filter((y) => y.m.file !== x.m.file && Math.abs(y.m.at - x.m.at) <= 18e5))].slice(0, 3)]); // others from the same event would fit too
    if (o.length < 4) continue;
    pools.pic.push({ k: "pic", q: `עם איזו תמונה נשלח הכיתוב של ${x.m.from}?`, b: [x.t], f: dayOf(x.m.at) + laughed(x.i), o: ["1", "2", "3", "4"], ph: o.map((y) => y.f), a: o.indexOf(x), u: ["p:" + x.m.file, x.t] });
  }
  if (members.length >= 2 && !duo) for (const x of sp.slice(0, 20)) pools.photo.push({ k: "photo", q: "מי שלח את התמונה?", ph1: x.f, b: x.m.text && okText(x.m.text) ? [x.m.text.slice(0, 120)] : undefined, ...opts(x.m.from, members), f: dayOf(x.m.at) + laughed(x.i), ...replies(x.i), u: ["p:" + x.m.file] });

  if (!duo) pools.cap = sp.slice(0, 20).map((x) => ({ k: "cap", q: "כתבו כיתוב לתמונה", ph1: x.f, u: ["p:" + x.m.file] }));
  if (members.length >= 3 && !duo) for (let i = 0; i < 15; i++) pools.act.push({ k: "act", q: "את מי מחקים כאן?" });
  pools.vote = [...shuf(customVotes), ...(mode === "couple" ? shuf([...VOTES_COUPLE, ...VOTES.filter((q) => !q.includes("לאקס"))]) : shuf(VOTES))].map((q) => ({ k: "vote", q, own: customVotes.includes(q), u: ["v:" + q] }));
  for (const k in pools) for (const q of pools[k]) q.old = old(...(q.u || []));
  return pools;
}

// the questions of a chat, with the names the host chose. names: Map from the name in the export to the name in the game
function makePools(msgs, files, { names, members, ...opts }) {
  return buildPools(msgs.map((m) => ({ ...m, from: names.get(m.from) || m.from })), members, { ...opts, files });
}

// a short fingerprint, so "already played" can be remembered without keeping the messages themselves
function hash(t) { let a = 5381, b = 52711; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = (a * 33) ^ c; b = (b * 31) ^ c; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); }

// n questions, best of each chosen category, split evenly; short categories hand their share to the others.
// A message or picture appears once per game, and what was already played comes back only when nothing new is left.
// members: how many people the questions are about. It sets how often each category comes up (SHARE), and for two it keeps
// questions whose only answers are the two of them rare.
const sizeOf = (n) => (n === 2 ? "d" : n <= 5 ? "s" : n <= 12 ? "m" : "l");
const SHARE = {
  d: { me: 2 },
  s: { me: 1.5, fake: 1.5, act: 1.5, vote: 0.7, same: 0.7 }, // a turn comes round quickly; a majority of three says little
  m: {},
  l: { me: 0.5, fake: 0.5, act: 0.5, cap: 0.5, imp: 0.5, quote: 1.5, most: 1.5, vote: 1.5 }, // one person acting while thirty wait
};
// A category is from the chat only when the history itself holds the one right answer. These don't, so they are off until the host
// turns them on, and then up to a quarter of the game, spread along it. They go beyond that when the chat has nothing new left, or
// when nothing else was chosen. The host's own questions always count as wanted.
const GENERAL = new Set(["cap", "fake", "vote", "me", "same", "act", "imp"]);
const general = (q) => GENERAL.has(q.k) && !q.own;
function mix(pools, cats, n, members = 8) {
  const duo = members === 2, share = SHARE[sizeOf(members)];
  const coin = (q) => duo && q.k !== "vote" && q.o?.length === 2, most = Math.ceil(n / 5);
  const left = Object.fromEntries(cats.map((c) => [c, [...pools[c]]]));
  const out = [], taken = new Set(), count = {};
  const few = Math.ceil(n / 4);
  let coins = 0, gen = 0;
  for (const c of cats) count[c] = Math.random() * 0.5; // a random order, also when there are fewer questions than categories
  for (const old of [false, true]) for (const [maxCoin, maxGen] of [[duo ? most : Infinity, few], [Infinity, few], [Infinity, Infinity]]) while (out.length < n) {
    const next = (c) => left[c].findIndex((q) => !!q.old === old && (coins < maxCoin || !coin(q)) && (!general(q) || gen + 0.5 <= (maxGen * (out.length + 1)) / n) && !(q.u || []).some((k) => taken.has(k)));
    let live = cats.filter((c) => next(c) >= 0);
    if (!live.length) break;
    if (live.length > 1 && out.length) live = live.filter((c) => c !== out[out.length - 1].k);
    const due = (c) => (count[c] + 0.5) / (share[c] || 1);
    const c = live.reduce((a, b) => (due(b) < due(a) ? b : a));
    const q = left[c].splice(next(c), 1)[0];
    for (const k of [...(q.u || []), ...(q.v || [])]) taken.add(k); // v: messages shown with the answer
    if (coin(q)) coins++;
    if (general(q)) gen++;
    count[c]++;
    out.push(q);
  }
  return out;
}

// ---- files ----
// Minimal zip reader: reads only the directory and the entries we need, so a huge export doesn't fill the phone's memory.
async function openZip(file) {
  const tail = new DataView(await file.slice(Math.max(0, file.size - 66000)).arrayBuffer());
  let e = tail.byteLength - 22;
  while (e >= 0 && tail.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error("zip");
  const size = tail.getUint32(e + 12, true), off = tail.getUint32(e + 16, true);
  const buf = await file.slice(off, off + size).arrayBuffer();
  const v = new DataView(buf), out = [];
  for (let p = 0; p + 46 <= buf.byteLength && v.getUint32(p, true) === 0x02014b50;) {
    const method = v.getUint16(p + 10, true), cs = v.getUint32(p + 20, true), us = v.getUint32(p + 24, true);
    const nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), lo = v.getUint32(p + 42, true);
    const name = new TextDecoder().decode(new Uint8Array(buf, p + 46, nl)).split("/").pop();
    out.push({ name, size: us, async blob() {
      const h = new DataView(await file.slice(lo, lo + 30).arrayBuffer());
      const s = lo + 30 + h.getUint16(26, true) + h.getUint16(28, true);
      const d = file.slice(s, s + cs);
      return method === 0 ? d : new Response(d.stream().pipeThrough(new DecompressionStream("deflate-raw"))).blob();
    } });
    p += 46 + nl + xl + cl;
  }
  return out;
}
// The export comes with everything in it. We keep the text and the photos; videos, voice notes, stickers and documents are only counted, from the text.
async function readExport(list) {
  let entries = [];
  for (const f of list) {
    const sig = new Uint8Array(await f.slice(0, 2).arrayBuffer());
    if (sig[0] === 0x50 && sig[1] === 0x4b) entries.push(...(await openZip(f)));
    else entries.push({ name: f.name, size: f.size, blob: async () => f });
  }
  const txts = entries.filter((e) => /\.txt$/i.test(e.name)).sort((a, b) => b.size - a.size);
  if (!txts.length) throw new Error("notxt");
  let msgs = [], src = null;
  for (const t of txts.slice(0, 5)) { const r = parseChat(await (await t.blob()).text()); if (r.length > msgs.length) { msgs = r; src = t; } }
  if (!msgs.length) throw new Error("notchat");
  const title = (src.name.replace(/\.txt$/i, "").match(/(?:WhatsApp Chat with|צ['׳]אט WhatsApp עם|WhatsApp Chat -)\s*(.+)/i) || list[0].name.replace(/\.(zip|txt)$/i, "").match(/(?:WhatsApp Chat with|צ['׳]אט WhatsApp עם|WhatsApp Chat -)\s*(.+)/i) || [])[1] || "";
  return { msgs, title: title.trim(), files: new Map(entries.filter((e) => /\.(jpe?g|png)$/i.test(e.name)).map((e) => [e.name.toLowerCase(), e])) };
}
// sq: crop to a centered square (profile pictures)
async function shrink(entry, max, sq) {
  const src = await entry.blob();
  const url = URL.createObjectURL(new Blob([src], { type: src.type || (/png$/i.test(entry.name) ? "image/png" : "image/jpeg") }));
  try {
    const im = new Image();
    im.src = url;
    await im.decode();
    const w = im.naturalWidth, h = im.naturalHeight, s = Math.min(w, h);
    const k = Math.min(1, max / (sq ? s : Math.max(w, h)));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round((sq ? s : w) * k)); c.height = Math.max(1, Math.round((sq ? s : h) * k));
    const g = c.getContext("2d");
    g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
    if (sq) g.drawImage(im, (w - s) / 2, (h - s) / 2, s, s, 0, 0, c.width, c.height);
    else g.drawImage(im, 0, 0, c.width, c.height);
    const b = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.72));
    c.width = c.height = 0;
    return b;
  } finally { URL.revokeObjectURL(url); }
}
