// Reply Handler: thread (↩️ se aaya) + Story Bank -> asli linkedin-reply-handler skill se jawab
// -> polish (humanizer + rewrite + claim check). Single = 1-2 jawab ek comment ke; thread = har kaam ke comment ka ek.
import handlerPrompt from "../../prompts/reply-handler.md?raw";
import { REPLY_HANDLER_SKILL } from "../../prompts/skills";
import { parseJsonReply } from "../../shared/json";
import type { ReplyCapture, StoryBank, ThreadComment } from "../../shared/types";
import { ask, asStr, asStrList, numberBank, stripIds } from "./ai";
import { REACTIONS } from "./commentDrafter";
import type { Reaction } from "./commentDrafter";
import { polish } from "./polish";

export interface ReplyDraft {
  commentId: string;
  text: string;
  template: string;
  reaction: Reaction;
  why: string;
  need: string;
  sources: string[];
  warnings: string[];
}

export interface ReplyResult {
  dropped: { commentId: string; reason: string }[];
  replies: ReplyDraft[];
}

export async function draftReplies(cap: ReplyCapture, bank: StoryBank, me: string): Promise<ReplyResult> {
  const { byId, text: bankText } = numberBank(bank);
  if (!byId.size) throw new Error("Your Story Bank is empty. Upload your CV in My Info first.");
  const known = new Map(cap.comments.map((c) => [c.id, c]));

  const comments = cap.comments.map(({ id, author, text, replyTo }) => ({ id, author, text, replyTo }));
  const raw = await ask([
    { role: "system", content: `${handlerPrompt}\n\n${REPLY_HANDLER_SKILL}` },
    {
      role: "user",
      content:
        `## STORY BANK\n${bankText}\n\n## MODE\n${cap.mode}${cap.mode === "single" ? `\nTARGET: ${cap.target}` : ""}` +
        `\n\n## ME\n${me || "unknown"}\n\n## POST (author: ${cap.post.author || "unknown"})\n${cap.post.text}` +
        `\n\n## COMMENTS\n${JSON.stringify(comments)}`,
    },
  ]);
  const data = parseJsonReply(raw);

  const list = (Array.isArray(data?.replies) ? data.replies : [])
    .map((r: any) => ({
      commentId: asStr(r?.id),
      text: stripIds(asStr(r?.text)),
      template: asStr(r?.template),
      reaction: (REACTIONS.includes(r?.reaction) ? r.reaction : "LIKE") as Reaction,
      why: asStr(r?.why),
      need: asStr(r?.need),
      used: asStrList(r?.used).filter((id) => byId.has(id)),
    }))
    // Sirf asli comments ke jawab, apne comment ke kabhi nahi; single mode mein sirf target
    .filter((r: { commentId: string; text: string }) => {
      const c = known.get(r.commentId);
      return r.text && c && !c.mine && (cap.mode === "thread" || r.commentId === cap.target);
    })
    .slice(0, cap.mode === "single" ? 2 : 60);

  // Facts: use hui Story Bank lines + post + poora thread
  const threadText = [cap.post.text, ...cap.comments.map((c: ThreadComment) => `${c.author}: ${c.text}`)].join("\n");
  const polished = await polish(
    list.map((r: { text: string; used: string[] }) => ({
      text: r.text,
      kind: "reply" as const,
      sources: [...r.used.map((id) => byId.get(id)!), threadText],
    })),
  );

  return {
    dropped: (Array.isArray(data?.dropped) ? data.dropped : [])
      .map((d: any) => ({ commentId: asStr(d?.id), reason: asStr(d?.reason) }))
      .filter((d: { commentId: string }) => known.has(d.commentId)),
    replies: list.map((r: any, i: number) => ({
      commentId: r.commentId,
      text: polished[i].text,
      template: r.template,
      reaction: r.reaction,
      why: r.why,
      need: r.need,
      sources: r.used.map((id: string) => byId.get(id)!),
      warnings: polished[i].warnings,
    })),
  };
}
