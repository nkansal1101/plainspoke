// Humanizer code checker (AI nahi, sirf code: free aur turant).
// Draft aane ke baad: chhoti cheezein apne aap theek, baaki "issues" mein report.
// needsRewrite = true ho to AI se ek baar rewrite karwana chahiye.
// Niyam linkedin-humanizer V3 (strict tier) se liye: src/prompts/skills/linkedin-humanizer dekho.

export type DraftKind = "comment" | "reply" | "post" | "profile";

export interface HumanizeResult {
  text: string; // auto-fix ke baad ka text
  issues: string[]; // jo code theek nahi kar sakta (AI rewrite ke liye)
  fixes: string[]; // jo code ne khud theek kiya
  needsRewrite: boolean;
}

// Ye shabd ek paragraph mein 3+ ho to AI jaisa lagta hai (1-2 normal English hai)
const VOCAB = [
  "significant(ly)?", "crucial(ly)?", "notably", "particularly", "comprehensive", "insights?",
  "robust", "leverag(e|es|ed|ing)", "foster(s|ed|ing)?", "landscape", "nuanced", "multifaceted",
  "holistic", "streamlin(e|es|ed|ing)", "elevat(e|es|ed|ing)", "empower(s|ed|ing)?",
  "utiliz(e|es|ed|ing)", "facilitat(e|es|ed|ing)", "harness(es|ed|ing)?", "unlock(s|ed|ing)?",
  "navigat(e|es|ed|ing)", "seamless(ly)?", "ecosystem", "delv(e|es|ing)", "tapestry", "realm",
  "journey", "paradigm", "fundamentally", "essentially", "ultimately", "arguably", "undoubtedly",
  "quietly", "compound(s|ing)?", "load-bearing", "game-changer", "deep dive", "move the needle",
  "testament to", "at the end of the day", "in today's fast-paced world",
  // profile/corporate fluff (bot jaisa lagta hai)
  "cutting-edge", "state-of-the-art", "solutions?", "enhanc(e|es|ed|ing)", "boost(s|ed|ing)?",
  "decision-making", "enormous(ly)?", "maximiz(e|es|ed|ing)", "at scale", "passionate",
  "results-oriented", "seasoned", "expert in", "specialist", "drive (operational )?efficiency",
  "operational efficiency",
].map((w) => new RegExp(`\\b${w}\\b`, "gi"));

// Ek bhi mile to rewrite (ye akele hi AI jaise lagte hain aur reach girate hain)
const ALWAYS: [RegExp, string][] = [
  [/(^|\n)\s*the (result|outcome|answer|lesson|catch|kicker|truth)\?/i, '"The result?" jaisa reveal'],
  [/(^|\n)\s*here'?s (what|how|why|the thing)\b/i, '"Here\'s what/how..." reveal'],
  [/(^|\n)\s*(plot twist|spoiler|the twist)\s*[:?]/i, '"Plot twist:" reveal'],
  [/\bit'?s not (just |about )?[^,.!?\n]{1,40}, it'?s\b/i, '"It\'s not X, it\'s Y"'],
  [/\b\w+ isn'?t [^,.!?\n]{1,40}, it'?s\b/i, '"X isn\'t Y, it\'s Z"'],
  [/\bnot [^,.!?\n]{1,40}, but\b/i, '"Not X, but Y"'],
  [/\bthis isn'?t [^.!?\n]{1,40}\. this is\b/i, '"This isn\'t X. This is Y."'],
  [/(^|[.!?]\s+)stop [^,.!?\n]{1,40}[,.] start\b/i, '"Stop X, start Y"'],
  [/\bno \w+[,.] no \w+[,.] (just|only) \w+/i, '"No X. No Y. Just Z."'],
  [/(^|[.!?]\s+|\n\s*)\w+\.\s+\w+\.\s+\w+\.(\s|$)/, '"Short. Punchy. Done." staccato'],
  [/\b(why|how)\? because\b/i, '"Why? Because..." Q&A'],
  [/\b(let me be honest|i'?ll be (honest|real)|honestly\?|real talk|unpopular opinion:|i'?ll say the quiet part)/i, "sincerity announcement"],
  [/\b(i might be wrong,? but|perhaps|it seems)\b/i, "unprompted hedge"],
];

// Shuru mein ye ho to bas hata do (khaali tareef)
const EMPTY_OPENERS = /^\s*(this\.|100%[.!]?|couldn'?t agree more[.!]?|great (post|insight|point)s?[.!]*|love this[.!]*|so true[.!]*)\s*/i;
// Aakhir mein ye ho to bas hata do (bekaar sawaal)
const DEAD_CLOSERS = /\s*(what do you think\??|thoughts\??|agree\??|tag someone who needs (this|to see this)[.!]?)\s*$/i;

export function humanize(input: string, kind: DraftKind = "comment"): HumanizeResult {
  const fixes: string[] = [];
  const issues: string[] = [];
  let text = input.trim();

  const fix = (re: RegExp, to: string, label: string) => {
    const next = text.replace(re, to);
    if (next !== text) {
      fixes.push(label);
      text = next;
    }
  };

  // ---- Auto-fix (matlab nahi badalta) ----
  fix(/[“”]/g, '"', "straightened curly quotes");
  fix(/[‘’]/g, "'", "straightened curly apostrophes");
  fix(/\s*--\s*/g, ", ", 'replaced "--" with a comma');
  fix(/\s+–\s+/g, ", ", "replaced en dash (–) with a comma"); // 7–9 jaise range nahi chhede (wahan spaces nahi)
  fix(EMPTY_OPENERS, "", "removed empty opener");
  fix(DEAD_CLOSERS, "", "removed filler closing question");
  if (kind === "comment" || kind === "reply") fix(/(^|\s)#\w+/g, "", "removed hashtags");

  // Em dash: ~1 per 100 words (kam se kam 1, zyada se zyada 2). Pehle wale rakho, baaki comma.
  const words = text.split(/\s+/).filter(Boolean).length;
  const cap = Math.max(1, Math.min(2, Math.round(words / 100)));
  let seen = 0;
  const dashFixed = text.replace(/\s*—\s*/g, (m) => (++seen <= cap ? m : ", "));
  if (dashFixed !== text) {
    fixes.push(`replaced ${seen - cap} extra em dashes with commas`);
    text = dashFixed;
  }

  text = text.replace(/[ \t]{2,}/g, " ").replace(/ +([,.!?])/g, "$1").trim();
  // Shuruaat hatane ke baad pehla akshar bada karo
  text = text.charAt(0).toUpperCase() + text.slice(1);

  // ---- Detect (AI rewrite ke liye) ----
  for (const [re, label] of ALWAYS) if (re.test(text)) issues.push(label);

  text.split(/\n\s*\n/).forEach((para, i) => {
    const hits = VOCAB.flatMap((re) => para.match(re) ?? []);
    if (hits.length >= 3) {
      issues.push(`Paragraph ${i + 1} has too many AI words: ${hits.map((h) => h.toLowerCase()).join(", ")}`);
    }
  });

  if (!text) issues.push("Nothing left after cleanup");

  return { text, issues, fixes, needsRewrite: issues.length > 0 };
}
