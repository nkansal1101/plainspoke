// CV ke text se Story Bank banana (AI se), aur purani Story Bank ke saath milana
import { SECTIONS } from "../../shared/types";
import type { BgResponse, ChatMessage, SectionId, StoryBank, StoryItem } from "../../shared/types";

export type Extracted = Record<SectionId, string[]>;

const MAX_CV_CHARS = 30_000; // ~8-10 page. CV isse lambi ho to kaatne ki jagah saaf error.
const MAX_ITEM_CHARS = 200;

// Prompt English mein, kyunki models English instructions zyada theek follow karte hain
const SYSTEM_PROMPT = `You extract facts from a CV into a JSON "story bank".

Rules:
- Use ONLY what the CV states explicitly. Never add, guess or embellish anything.
- Include a number, percentage, date or company name only if it appears in the CV.
- Each item is one short line (max ~20 words), written plainly.
- "timeline": one line per role: title, company, dates, main responsibility.
- "achievements": results, ideally with the CV's own numbers.
- "projects": what was built and the person's part in it.
- "skills": one tool or technology per item.
- "opinions": always an empty array. A CV does not contain opinions.
- Reply with JSON only, no other text, in exactly this shape:
{"timeline":[],"achievements":[],"projects":[],"skills":[],"opinions":[]}`;

// 1. AI se nikalwao
export async function extractFromCv(cvText: string): Promise<Extracted> {
  if (cvText.length > MAX_CV_CHARS) {
    throw new Error("CV bahut lambi hai (30,000 character se zyada). Chhoti CV do.");
  }
  const messages: ChatMessage[] = [
    { role: "system", content: SYSTEM_PROMPT },
    { role: "user", content: `CV:\n"""\n${cvText}\n"""` },
  ];
  const res: BgResponse = await chrome.runtime.sendMessage({ type: "chat", messages });
  if (!res.ok) throw new Error(res.error);
  return parseExtracted(res.text);
}

// 2. AI ka jawab padho. Model galti kare to bhi crash nahi.
function parseExtracted(raw: string): Extracted {
  // ```json ... ``` ka lapeta hatao
  const cleaned = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();

  let data: any;
  try {
    data = JSON.parse(cleaned);
  } catch {
    // Kabhi model JSON se pehle/baad text likh deta hai: sirf {...} wala hissa uthao
    const match = cleaned.match(/\{[\s\S]*\}/);
    try {
      data = match ? JSON.parse(match[0]) : null;
    } catch {
      data = null;
    }
    if (!data) throw new Error("AI ka jawab samajh nahi aaya, dobara try karo");
  }

  const out = {} as Extracted;
  for (const s of SECTIONS) {
    const value = data?.[s.id];
    out[s.id] =
      s.id === "opinions" || !Array.isArray(value)
        ? []
        : value
            .filter((x: unknown): x is string => typeof x === "string")
            .map((x: string) => x.trim().slice(0, MAX_ITEM_CHARS))
            .filter(Boolean);
  }
  return out;
}

// 3. Milao: purani "interview" + "manual" lines rakho, purani "cv" lines hatao, nayi CV ki jodo
export function mergeCv(old: StoryBank, fresh: Extracted, cvName: string, cvText: string): StoryBank {
  const sections = {} as Record<SectionId, StoryItem[]>;

  for (const s of SECTIONS) {
    const kept = old.sections[s.id].filter((item) => item.source !== "cv");
    const seen = new Set(kept.map((item) => normalize(item.text)));

    const added: StoryItem[] = [];
    for (const text of fresh[s.id]) {
      const key = normalize(text);
      if (seen.has(key)) continue; // duplicate mat jodo
      seen.add(key);
      added.push({ id: crypto.randomUUID(), text, source: "cv" });
    }
    sections[s.id] = [...added, ...kept];
  }

  return { ...old, sections, cvName, cvText };
}

// "API  Latency" aur "api latency" ko ek hi maano
const normalize = (t: string) => t.toLowerCase().replace(/\s+/g, " ").trim();
