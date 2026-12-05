// Profile Optimizer: LinkedIn profile ka text + Story Bank -> AI suggestions.
// Har draft par polish(): humanizer -> zaroorat ho to ek AI rewrite -> claim check.
import optimizerPrompt from "../../prompts/profile-optimizer.md?raw";
import { PROFILE_OPTIMIZER_SKILL } from "../../prompts/skills";
import type { ProfileCapture, StoryBank } from "../../shared/types";
import { parseJsonReply } from "../../shared/json";
import { ask, asStr, asStrList, numberBank, stripIds } from "./ai";
import { polish } from "./polish";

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
// Milaane ke liye: chhote akshar, sirf shabd
const loose = (t: string) => t.toLowerCase().replace(/[^a-z0-9%$]+/g, " ").trim();

export async function optimizeProfile(capture: ProfileCapture, bank: StoryBank): Promise<ProfileResult> {
  const { byId, text: bankText } = numberBank(bank);
  if (!byId.size) throw new Error("Your Story Bank is empty. Upload your CV in My Info first.");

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

  // ---- polish: humanizer + rewrite + claim check (sources = use ki gayi lines + tumhari profile) ----
  const polished = await polish(
    all.map((r) => ({ text: r.text, kind: "profile" as const, sources: [...r.used.map((id) => byId.get(id)!), capture.text] })),
  );
  const final = new Map(
    all.map((r, i): [Raw, Draft] => {
      const { text, warnings } = polished[i];
      if (r.kind === "headline" && text.length > HEADLINE_MAX) {
        warnings.push(`${text.length} characters, LinkedIn's limit is ${HEADLINE_MAX}`);
      }
      return [r, { text, sources: r.used.map((id) => byId.get(id)!), warnings, need: r.need }];
    }),
  );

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
