// Side panel ke AI helpers: background se chat, Story Bank ko S-ids ke saath, chhote text helpers
import { SECTIONS } from "../../shared/types";
import type { BgResponse, ChatMessage, StoryBank } from "../../shared/types";

export async function ask(messages: ChatMessage[]): Promise<string> {
  const res: BgResponse = await chrome.runtime.sendMessage({ type: "chat", messages });
  if (!res.ok) throw new Error(res.error);
  return res.text;
}

// Story Bank ko S1, S2... ids ke saath (AI "used" mein yahi ids lautata hai)
export function numberBank(bank: StoryBank) {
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

export const asStr = (v: unknown) => (typeof v === "string" ? v.trim() : "");
export const asStrList = (v: unknown) => (Array.isArray(v) ? v.map(asStr).filter(Boolean) : []);

// "(S12)", "(S3, S7)", " S14" jaise ids text se hatao (model kabhi-kabhi likh deta hai)
export const stripIds = (t: string) =>
  t
    .replace(/\s*\((?:S\d+(?:\s*,\s*)?)+\)/g, "")
    .replace(/\s*\bS\d+\b(?=[\s.,;)]|$)/g, "")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
