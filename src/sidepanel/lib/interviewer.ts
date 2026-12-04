// Interviewer: prompt + Story Bank + chat jod kar AI se agla sawaal aur save suggestions lena
import interviewerPrompt from "../../prompts/interviewer.md?raw";
import { INTERVIEWER_SKILL } from "../../prompts/skills";
import { SECTIONS } from "../../shared/types";
import type { BgResponse, ChatMessage, InterviewTurn, SectionId, StoryBank, Suggestion } from "../../shared/types";
import { parseJsonReply } from "../../shared/json";

export interface NextTurn {
  suggestions: Suggestion[];
  question: string; // khaali = interview khatam
  summary: string;
}

const SECTION_IDS = SECTIONS.map((s) => s.id);
const MAX_WORDS = 25;

// Story Bank ko saade text mein, taaki AI ko pata ho kya pehle se hai
function bankAsText(bank: StoryBank): string {
  return SECTIONS.map((s) => {
    const lines = bank.sections[s.id].map((i) => `- ${i.text}`);
    return `${s.id}:\n${lines.length ? lines.join("\n") : "(empty)"}`;
  }).join("\n\n");
}

export async function nextTurn(bank: StoryBank, turns: InterviewTurn[]): Promise<NextTurn> {
  const messages: ChatMessage[] = [
    { role: "system", content: `${interviewerPrompt}\n\n${INTERVIEWER_SKILL}\n\n## STORY BANK\n${bankAsText(bank)}` },
  ];

  if (turns.length === 0) {
    messages.push({ role: "user", content: "Start the interview." });
  } else {
    // Zyada tar APIs chahti hain ki pehla message user ka ho
    if (turns[0].role === "assistant") messages.push({ role: "user", content: "Start the interview." });
    for (const t of turns) {
      // AI ke purane jawab JSON mein bhejo, taaki model agla jawab bhi JSON mein de
      // (saada text bhejne par model saade text ki nakal karta hai)
      const content =
        t.role === "assistant"
          ? JSON.stringify({
              save: (t.suggestions ?? []).map((s) => ({ section: s.section, text: s.text })),
              question: t.text,
              summary: "",
            })
          : t.text;
      messages.push({ role: t.role, content });
    }
  }

  const res: BgResponse = await chrome.runtime.sendMessage({ type: "chat", messages });
  if (!res.ok) throw new Error(res.error);
  return parseTurn(res.text, bank);
}

// AI ka JSON check karo: galat section, khaali ya bahut lambi line, duplicate, sab hatao
function parseTurn(raw: string, bank: StoryBank): NextTurn {
  const data = parseJsonReply(raw);

  const existing = new Set(
    SECTIONS.flatMap((s) => bank.sections[s.id].map((i) => i.text.toLowerCase().trim())),
  );

  const suggestions: Suggestion[] = (Array.isArray(data?.save) ? data.save : [])
    .filter(
      (s: any) =>
        s &&
        SECTION_IDS.includes(s.section) &&
        typeof s.text === "string" &&
        s.text.trim() &&
        s.text.trim().split(/\s+/).length <= MAX_WORDS + 10 && // thodi chhoot
        !existing.has(s.text.toLowerCase().trim()),
    )
    .map((s: any) => ({ section: s.section as SectionId, text: s.text.trim(), status: "pending" as const }));

  return {
    suggestions,
    question: typeof data?.question === "string" ? data.question.trim() : "",
    summary: typeof data?.summary === "string" ? data.summary.trim() : "",
  };
}
