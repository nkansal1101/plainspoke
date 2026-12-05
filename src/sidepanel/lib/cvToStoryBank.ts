// CV ke text se Story Bank banana (AI se), aur purani Story Bank ke saath milana
import cvAdapter from "../../prompts/cv-to-story-bank.md?raw";
import { CV_TO_STORY_BANK } from "../../prompts/skills";
import { SECTIONS } from "../../shared/types";
import type { BgResponse, ChatMessage, SectionId, StoryBank, StoryItem } from "../../shared/types";
import { parseJsonReply } from "../../shared/json";

export type Extracted = Record<SectionId, string[]>;

const MAX_CV_CHARS = 30_000; // ~8-10 page. CV isse lambi ho to kaatne ki jagah saaf error.
const MAX_ITEM_CHARS = 200;

// Prompt: chhota adapter + repo ki Story Bank template aur untrusted-content (as-is)
const SYSTEM_PROMPT = `${cvAdapter}\n\n${CV_TO_STORY_BANK}`;

// 1. AI se nikalwao
export async function extractFromCv(cvText: string): Promise<Extracted> {
  if (cvText.length > MAX_CV_CHARS) {
    throw new Error("The CV is too long (over 30,000 characters). Please use a shorter one.");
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
  const data = parseJsonReply(raw);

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
