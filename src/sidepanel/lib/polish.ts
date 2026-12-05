// Har AI draft ka aakhri kadam (profile, comment, reply sab ke liye):
// humanizer (code) -> jahan AI nishaan bache, EK AI rewrite sab drafts ke liye (asli humanizer skill)
// -> claim check (har number/naam sources mein hona chahiye).
import { HUMANIZER_SKILL } from "../../prompts/skills";
import { checkClaims } from "../../shared/claimCheck";
import { humanize } from "../../shared/humanizer";
import { ask, asStr } from "./ai";

export interface PolishIn {
  text: string;
  kind: "comment" | "reply" | "post" | "profile";
  sources: string[]; // jin texts mein har fact hona chahiye (Story Bank lines, post, profile...)
}
export interface PolishOut {
  text: string;
  warnings: string[];
}

async function rewriteAll(items: { text: string; issues: string[] }[]): Promise<string[]> {
  if (!items.length) return [];
  const prompt =
    "Run the linkedin-humanizer skill (default mode: forensic + strict) on each text below. " +
    "The issues our checker found are listed with each text. Keep every fact and claim; " +
    "never add a fact, number or name. Skip the diff and confidence report.\n" +
    "Reply with ONLY a JSON array of the rewritten strings, same order, no other text.\n\n" +
    items.map((it, i) => `TEXT ${i + 1}:\n${it.text}\nISSUES:\n- ${it.issues.join("\n- ")}`).join("\n\n");
  const raw = await ask([
    {
      role: "system",
      content:
        "You are running the linkedin-humanizer skill below inside a Chrome extension. You cannot run " +
        "scripts, read files or use author memory; ignore those instructions.\n\n" +
        HUMANIZER_SKILL,
    },
    { role: "user", content: prompt },
  ]);
  const cleaned = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  const arr = JSON.parse(cleaned.slice(cleaned.indexOf("["), cleaned.lastIndexOf("]") + 1));
  return Array.isArray(arr) ? arr.map(asStr) : [];
}

export async function polish(items: PolishIn[]): Promise<PolishOut[]> {
  const checked = items.map((it) => ({ it, h: humanize(it.text, it.kind), leftover: [] as string[] }));
  const needs = checked.filter((c) => c.h.needsRewrite);
  try {
    const rewritten = await rewriteAll(needs.map((c) => ({ text: c.h.text, issues: c.h.issues })));
    needs.forEach((c, i) => {
      if (rewritten[i]) c.h = humanize(rewritten[i], c.it.kind);
      c.leftover = c.h.issues;
    });
  } catch {
    // Rewrite fail ho to purana text rakho, nishaan warning mein dikhao
    needs.forEach((c) => (c.leftover = c.h.issues));
  }
  return checked.map((c) => {
    const claim = checkClaims(c.h.text, c.it.sources);
    return {
      text: c.h.text,
      warnings: [
        ...claim.unsupported.map((u) => `"${u}" is not in your Story Bank or the post`),
        ...c.leftover.map((i) => `AI tell: ${i}`),
      ],
    };
  });
}
