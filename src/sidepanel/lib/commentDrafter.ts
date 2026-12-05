// Comment Drafter: feed post (✨ se aayi) + Story Bank -> asli linkedin-comment-drafter skill se
// 2-3 comment variants -> polish (humanizer + rewrite + claim check).
import drafterPrompt from "../../prompts/comment-drafter.md?raw";
import { COMMENT_DRAFTER_SKILL } from "../../prompts/skills";
import { parseJsonReply } from "../../shared/json";
import type { CommentCapture, StoryBank } from "../../shared/types";
import { ask, asStr, asStrList, numberBank, stripIds } from "./ai";
import { polish } from "./polish";

export const REACTIONS = ["LIKE", "PRAISE", "EMPATHY", "INTEREST", "APPRECIATION", "ENTERTAINMENT"] as const;
export type Reaction = (typeof REACTIONS)[number];

export interface CommentVariant {
  text: string;
  template: string; // "T1 Missing-Piece" ...
  reaction: Reaction;
  why: string;
  sources: string[]; // Story Bank lines jo use hui
  warnings: string[];
}

export interface CommentResult {
  skip: string; // skill ne kaha "is post par comment mat karo" to kaaran
  variants: CommentVariant[];
}

export async function draftComments(post: CommentCapture, bank: StoryBank): Promise<CommentResult> {
  const { byId, text: bankText } = numberBank(bank);
  if (!byId.size) throw new Error("Your Story Bank is empty. Upload your CV in My Info first.");

  const raw = await ask([
    { role: "system", content: `${drafterPrompt}\n\n${COMMENT_DRAFTER_SKILL}` },
    {
      role: "user",
      content: `## STORY BANK\n${bankText}\n\n## POST (author: ${post.author || "unknown"})\n${post.text}`,
    },
  ]);
  const data = parseJsonReply(raw);

  const list = (Array.isArray(data?.variants) ? data.variants : [])
    .map((v: any) => ({
      text: stripIds(asStr(v?.text)),
      template: asStr(v?.template),
      reaction: (REACTIONS.includes(v?.reaction) ? v.reaction : "LIKE") as Reaction,
      why: asStr(v?.why),
      used: asStrList(v?.used).filter((id) => byId.has(id)),
    }))
    .filter((v: { text: string }) => v.text)
    .slice(0, 3);

  const polished = await polish(
    list.map((v: { text: string; used: string[] }) => ({
      text: v.text,
      kind: "comment" as const,
      sources: [...v.used.map((id) => byId.get(id)!), post.text, post.author],
    })),
  );

  return {
    skip: asStr(data?.skip),
    variants: list.map((v: any, i: number) => ({
      text: polished[i].text,
      template: v.template,
      reaction: v.reaction,
      why: v.why,
      sources: v.used.map((id: string) => byId.get(id)!),
      warnings: polished[i].warnings,
    })),
  };
}
