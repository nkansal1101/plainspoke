// CV claim check (AI nahi, sirf code).
// Draft mein jo numbers aur naam hain, wo sources (use ki gayi Story Bank lines + post ka text)
// mein hone chahiye. Nahi hain to chetavani: shayad AI ne khud bana diya.
// Ye sirf warning hai, draft rokta nahi.

export interface ClaimCheck {
  ok: boolean;
  unsupported: string[]; // jaise ["40%", "Stripe"]
}

// Aam shabd jo bade akshar mein aate hain par "claim" nahi hain
const COMMON = new Set(
  [
    "i", "i'm", "i've", "i'd", "i'll", "ai", "ml", "llm", "llms", "linkedin", "ok", "okay",
    "ceo", "cto", "cfo", "vp", "hr", "pm", "ux", "ui", "api", "apis", "saas", "b2b", "b2c", "mvp", "roi", "kpi",
    "january", "february", "march", "april", "may", "june", "july", "august", "september",
    "october", "november", "december", "monday", "tuesday", "wednesday", "thursday", "friday",
    "saturday", "sunday", "india", "us", "usa", "uk",
  ],
);

// Text ko milane layak banao: chhote akshar, bina commas/extra spaces
const norm = (s: string) => s.toLowerCase().replace(/[,\s]+/g, " ");

// Number ka asli hissa: "$4,730" -> "4730", "40%" -> "40", "3.5x" -> "3.5"
const core = (n: string) => n.replace(/[^\d.]/g, "").replace(/\.$/, "");

function numbersIn(text: string): string[] {
  return text.match(/[$₹€£]?\s?\d[\d,]*(\.\d+)?\s?(%|x\b|k\b|m\b|\+)?/gi)?.map((n) => n.trim()) ?? [];
}

// Sentence ke beech wale bade-akshar shabd (pehla shabd chhod do, wo to hamesha bada hota hai)
function namesIn(text: string): string[] {
  const out: string[] = [];
  // Naya hissa: sentence ke baad, nayi line, headline ka "|" aur ":" ke baad (wahan pehla shabd bada hota hai)
  for (const sentence of text.split(/(?<=[.!?:])\s+|\s*\|\s*|\n+/)) {
    const words = sentence.split(/\s+/);
    words.forEach((raw, i) => {
      const w = raw.replace(/^[^\w]+|[^\w'+.#-]+$/g, "").replace(/'s$/, "");
      if (i === 0 || w.length < 2) return;
      if (/^[A-Z]/.test(w) && !COMMON.has(w.toLowerCase())) out.push(w);
    });
  }
  return out;
}

export function checkClaims(draft: string, sources: string[]): ClaimCheck {
  const src = norm(sources.join("\n"));
  const srcNumbers = new Set(numbersIn(sources.join("\n")).map(core));
  const unsupported = new Set<string>();

  for (const n of numbersIn(draft)) {
    const c = core(n);
    if (!c || c === "1") continue; // "1" jaisa aam number claim nahi hota
    if (!srcNumbers.has(c)) unsupported.add(n);
  }

  for (const name of namesIn(draft)) {
    if (!src.includes(name.toLowerCase())) unsupported.add(name);
  }

  const list = [...unsupported];
  return { ok: list.length === 0, unsupported: list };
}
