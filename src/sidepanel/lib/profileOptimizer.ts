// Profile Optimizer: LinkedIn profile ka text + Story Bank -> AI suggestions.
// Har draft par: humanizer (code) -> zaroorat ho to ek AI rewrite (sab drafts ek saath) -> claim check.
import optimizerPrompt from "../../prompts/profile-optimizer.md?raw";
import { HUMANIZER_SKILL, PROFILE_OPTIMIZER_SKILL } from "../../prompts/skills";
import { checkClaims } from "../../shared/claimCheck";
import { humanize } from "../../shared/humanizer";
import { SECTIONS } from "../../shared/types";
import type { BgResponse, ChatMessage, ProfileCapture, StoryBank } from "../../shared/types";
import { parseJsonReply } from "./json";

// Ek tayyar draft jo screen par dikhega
export interface Draft {
  text: string;
  sources: string[]; // Story Bank ki lines jinse ye bana
  warnings: string[]; // claim check + bache hue AI nishaan
  need: string; // AI ko kaun sa fact/number aur chahiye
}

export interface ProfileResult {
  scorecard: { section: string; status: "pass" | "needs-work" | "fail"; why: string }[];
  priority: string[];
  headlines: Draft[];
  about: Draft | null;
  experience: { before: string; after: Draft }[];
  skills: { pin: string[]; add: string[] };
  url: { status: "pass" | "fail"; tip: string };
}

const HEADLINE_MAX = 220;
const asStr = (v: unknown) => (typeof v === "string" ? v.trim() : "");
// "(S12)", "(S3, S7)", " S14" jaise ids text se hatao (model kabhi-kabhi likh deta hai)
const stripIds = (t: string) =>
  t
    .replace(/\s*\((?:S\d+(?:\s*,\s*)?)+\)/g, "")
    .replace(/\s*\bS\d+\b(?=[\s.,;)]|$)/g, "")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
// Milaane ke liye: chhote akshar, sirf shabd
const loose = (t: string) => t.toLowerCase().replace(/[^a-z0-9%$]+/g, " ").trim();
const asStrList = (v: unknown) => (Array.isArray(v) ? v.map(asStr).filter(Boolean) : []);

// Story Bank ko S1, S2... ids ke saath (AI "used" mein yahi ids lautata hai)
function numberBank(bank: StoryBank) {
  const byId = new Map<string, string>();
  const lines: string[] = [];
  for (const s of SECTIONS) {
    for (const item of bank.sections[s.id]) {
      const id = `S${byId.size + 1}`;
      byId.set(id, item.text);
      lines.push(`${id} [${s.id}] ${item.text}`);
    }
  }
  return { byId, text: lines.join("\n") };
}

async function ask(messages: ChatMessage[]): Promise<string> {
  const res: BgResponse = await chrome.runtime.sendMessage({ type: "chat", messages });
  if (!res.ok) throw new Error(res.error);
  return res.text;
}

// Jin drafts mein AI nishaan bache hain, unhe EK call mein dobara likhwao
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

export async function optimizeProfile(capture: ProfileCapture, bank: StoryBank): Promise<ProfileResult> {
  const { byId, text: bankText } = numberBank(bank);
  if (!byId.size) throw new Error("Story Bank khaali hai. Pehle Meri Info mein CV daalo.");

  const raw = await ask([
    { role: "system", content: `${optimizerPrompt}\n\n${PROFILE_OPTIMIZER_SKILL}` },
    {
      role: "user",
      content: `## STORY BANK\n${bankText}\n\n## PROFILE (${capture.url})\n${capture.text}`,
    },
  ]);
  const data = parseJsonReply(raw);

  // ---- Kachcha draft banao (used ids -> asli lines) ----
  type Raw = { text: string; used: string[]; need: string; kind: "headline" | "about" | "exp" };
  const toRaw = (v: any, kind: Raw["kind"]): Raw => ({
    text: stripIds(asStr(v?.text ?? v?.after)),
    used: asStrList(v?.used).filter((id) => byId.has(id)),
    need: asStr(v?.need),
    kind,
  });
  const headlineRaw = (Array.isArray(data?.headline) ? data.headline : []).map((h: any) => toRaw(h, "headline"));
  const aboutRaw = toRaw(data?.about, "about");
  // "Pehle" wala bullet sach mein profile mein hona chahiye; AI ne khud banaya ho to wo bullet chhod do
  const profileLoose = loose(capture.text);
  const expList = (Array.isArray(data?.experience) ? data.experience : []).filter((e: any) => {
    const before = loose(asStr(e?.before));
    return before.length > 10 && profileLoose.includes(before);
  });
  const expRaw = expList.map((e: any) => toRaw(e, "exp"));
  const all: Raw[] = [...headlineRaw, aboutRaw, ...expRaw].filter((r) => r.text);

  // ---- Humanizer (code); jahan nishaan bache, ek AI rewrite sab ke liye ----
  const checked = all.map((r) => ({ r, h: humanize(r.text, "profile") }));
  const needs = checked.filter((c) => c.h.needsRewrite);
  let leftover = new Map<Raw, string[]>();
  try {
    const rewritten = await rewriteAll(needs.map((c) => ({ text: c.h.text, issues: c.h.issues })));
    needs.forEach((c, i) => {
      const again = rewritten[i] ? humanize(rewritten[i], "profile") : c.h;
      c.h = again;
      if (again.issues.length) leftover.set(c.r, again.issues);
    });
  } catch {
    // Rewrite fail ho to purana text rakho, nishaan warning mein dikhao
    leftover = new Map(needs.map((c) => [c.r, c.h.issues]));
  }

  // ---- Claim check: sources = use ki gayi lines + tumhari profile ka apna text ----
  const finish = (r: Raw, text: string): Draft => {
    const sources = r.used.map((id) => byId.get(id)!);
    const claim = checkClaims(text, [...sources, capture.text]);
    const warnings = [
      ...claim.unsupported.map((u) => `"${u}" Story Bank/profile mein nahi hai`),
      ...(leftover.get(r) ?? []).map((i) => `AI nishaan: ${i}`),
    ];
    if (r.kind === "headline" && text.length > HEADLINE_MAX) {
      warnings.push(`${text.length} characters, LinkedIn limit ${HEADLINE_MAX} hai`);
    }
    return { text, sources, warnings, need: r.need };
  };
  const final = new Map(checked.map((c) => [c.r, finish(c.r, c.h.text)]));

  const scorecard = (Array.isArray(data?.scorecard) ? data.scorecard : [])
    .map((s: any) => ({
      section: asStr(s?.section),
      status: (["pass", "needs-work", "fail"].includes(s?.status) ? s.status : "needs-work") as
        "pass" | "needs-work" | "fail",
      why: asStr(s?.why),
    }))
    .filter((s: { section: string }) => s.section);

  return {
    scorecard,
    priority: asStrList(data?.priority).slice(0, 3),
    headlines: headlineRaw.map((r: Raw) => final.get(r)).filter(Boolean) as Draft[],
    about: final.get(aboutRaw) ?? null,
    experience: expList
      .map((e: any, i: number) => ({ before: asStr(e?.before), after: final.get(expRaw[i]) }))
      .filter((e: { after?: Draft }) => e.after) as { before: string; after: Draft }[],
    skills: { pin: asStrList(data?.skills?.pin).slice(0, 3), add: asStrList(data?.skills?.add).slice(0, 10) },
    url: { status: data?.url?.status === "pass" ? "pass" : "fail", tip: asStr(data?.url?.tip) },
  };
}
