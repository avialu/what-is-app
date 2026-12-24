// The line that tells a player how the question went.
import { readFileSync } from "fs";
const src = readFileSync("src/app.js", "utf8");
const verdict = new Function(`${/const isDuo = .*\n/.exec(src)[0]}${/function verdict[\s\S]*?\n}\n/.exec(src)[0]};return verdict`)();
const is = (o, want) => {
  const { k, last = 0, right = [0], counts = [2, 1], mode = "group", ...s } = o;
  const got = verdict({ q: { k }, me: "a", mode, players: [{ id: "a", last }], result: { right, counts }, ...s });
  console.log(got === want ? "ok  " : "FAIL", JSON.stringify(o), got); if (got !== want) process.exitCode = 1;
};
is({ k: "quote", mine: 0, last: 900 }, "נכון! +900");
is({ k: "quote", mine: 1 }, "לא הפעם");
is({ k: "quote" }, "לא עניתם בזמן");
is({ k: "cap", last: 300 }, "הכיתוב שלכם קיבל קול אחד! +300");
is({ k: "cap", last: 900 }, "הכיתוב שלכם קיבל 3 קולות! +900");
is({ k: "imp", imp: "a", last: 500, mine: 1 }, "הייתם המתחזים! +500");
is({ k: "imp", imp: "a", mine: 1 }, "הייתם המתחזים, ונתפסתם");
is({ k: "fake", actor: "a", last: 250 }, "הזיוף עבד! +250");
is({ k: "me", actor: "a" }, "אף אחד לא זיהה");
is({ k: "me", actor: "a", mode: "couple" }, "הניחוש לא הצליח");
is({ k: "vote", mine: 1, counts: [1, 1], right: [0, 1] }, "אין הסכמה בקבוצה");
is({ k: "vote", mine: 1 }, "הקבוצה חשבה אחרת");
is({ k: "vote", right: [], counts: [0, 0] }, "אף אחד לא הצביע");
is({ k: "vote", mode: "two", mine: 0, last: 500 }, "מסכימים! +500");
is({ k: "same", mode: "two", mine: 0, counts: [1, 1], right: [0, 1] }, "כל אחד בכיוון אחר");
