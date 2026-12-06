// Data ka dhaancha. Side panel aur background dono isko use karte hain.

// ---- 1. Providers (sirf ye 3) ----
export type ProviderId = "openai" | "gemini" | "hostinger" | "portkey" | "litellm";

// keyUrl = API key kahan se milegi (Settings mein link)
export const PROVIDERS: { id: ProviderId; label: string; needsUrl: boolean; keyUrl?: string }[] = [
  { id: "openai", label: "OpenAI", needsUrl: false, keyUrl: "https://platform.openai.com/api-keys" },
  { id: "gemini", label: "Google Gemini", needsUrl: false, keyUrl: "https://aistudio.google.com/apikey" },
  { id: "hostinger", label: "Hostinger AI Router", needsUrl: false },
  { id: "portkey", label: "Portkey", needsUrl: false },
  { id: "litellm", label: "LiteLLM", needsUrl: true }, // apna server, URL tum doge
];

// Har provider ki apni key, model aur (LiteLLM ke liye) URL
export interface ProviderConfig {
  apiKey: string;
  model: string; // jaise "qwen-3.8" ya Portkey ka model naam
  url: string; // sirf LiteLLM ke liye, baaki mein khaali
}

// Saari settings
export interface Settings {
  active: ProviderId; // abhi kaunsa provider use ho raha hai
  providers: Record<ProviderId, ProviderConfig>;
}

// ---- 2. Story Bank (tumhari info) ----
export type SectionId = "timeline" | "achievements" | "projects" | "skills" | "opinions";

export const SECTIONS: { id: SectionId; label: string; hint: string }[] = [
  { id: "timeline", label: "Timeline", hint: "Role, company, from-to, what you were responsible for" },
  { id: "achievements", label: "Achievements", hint: "Results with numbers, e.g. API latency 2s to 200ms" },
  { id: "projects", label: "Projects", hint: "What you built and your part in it" },
  { id: "skills", label: "Skills", hint: "Tools and technologies" },
  { id: "opinions", label: "Opinions", hint: "Positions you'd defend, lessons, stories" },
];

// Har cheez ek line. Step 4 mein har line = ek RAG tukda.
export interface StoryItem {
  id: string;
  text: string;
  source: "cv" | "interview" | "manual"; // CV badalne par sirf "cv" wali lines badlengi
}

export interface StoryBank {
  sections: Record<SectionId, StoryItem[]>;
  cvName: string; // jaise "resume.pdf"
  cvText: string; // CV ka poora text
  updatedAt: string; // ISO date
}

// ---- 3. Interview (chat) ----
export interface Suggestion {
  section: SectionId;
  text: string;
  status: "pending" | "added" | "skipped"; // Jodo / Chhodo ka nateeja
}

export interface InterviewTurn {
  role: "assistant" | "user";
  text: string; // sawaal ya jawab
  suggestions?: Suggestion[]; // sirf AI ki turn par
}

export interface Interview {
  turns: InterviewTurn[];
  summary: string; // interview khatam hone par
}

// ---- 4. Side panel <-> background ki baat-cheet ----
export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export type BgRequest =
  | { type: "chat"; messages: ChatMessage[] } // AI se jawab likhwao
  | { type: "test"; provider?: ProviderId } // provider (na do to active) ki keys check karo
  | { type: "embed"; kind: EmbedKind; texts: string[] } // fingerprint banao (jawab: EmbedResponse)
  | { type: "match"; text: string; top?: number; sections?: SectionId[] } // Story Bank ki milti lines (jawab: MatchResponse); sections = sirf in sections mein dhundho
  | { type: "profile-open"; url: string } // 💡 dabaya: panel kholo/band karo (jawab text: "opened" | "closed")
  | { type: "profile-capture"; url: string; text: string; error: string } // page padh liya (scroll ke baad)
  | { type: "relevance"; posts: { id: string; author: string; text: string }[] } // AI: kis post par comment banta hai (jawab: RelevanceResponse)
  | { type: "reply-open"; mode: ReplyMode; target: string; post: { author: string; text: string }; comments: ThreadComment[] } // ↩️ dabaya
  | { type: "comment-open"; url: string; postId: string; author: string; text: string }; // feed post par ✨ dabaya

// Feed se aayi post (side panel "Comment" tab padhta hai)
export interface CommentCapture {
  url: string;
  postId: string; // page par post ko dobara dhundhne ke liye ("Use" button)
  tabId?: number; // kis LinkedIn tab mein hai (background bharta hai)
  author: string;
  text: string;
  at: number;
}

// Content script se aaya profile (side panel padhta hai)
export interface ProfileCapture {
  url: string;
  text: string; // khaali = abhi padh rahe hain
  error?: string; // padhne mein dikkat
  at: number; // kab padha (ms)
}

export interface Match {
  id: string;
  section: SectionId;
  text: string;
  score: number; // 0 se 1 ke beech; zyada = zyada milta-julta
}

export type MatchResponse =
  | { ok: true; matches: Match[] }
  | { ok: false; error: string };

export type BgResponse =
  | { ok: true; text: string }
  | { ok: false; error: string };

// ---- Embedding (offscreen page) ----
// query = post/comment jiske liye matching dhoondhni hai, passage = Story Bank ki line
export type EmbedKind = "query" | "passage";

// Background -> offscreen page
export type OffscreenRequest = { target: "offscreen"; type: "embed"; kind: EmbedKind; texts: string[] };

export type EmbedResponse =
  | { ok: true; vectors: number[][] }
  | { ok: false; error: string };

// Offscreen page -> sab (side panel status dikha sake)
export type ModelStatus =
  | { type: "model-status"; state: "loading"; percent: number }
  | { type: "model-status"; state: "ready" }
  | { type: "model-status"; state: "error"; error: string };

export type RelevanceResponse =
  | { ok: true; verdicts: { id: string; comment: boolean; why: string }[] }
  | { ok: false; error: string };

// Side panel -> LinkedIn tab ka content script: draft ko us post ke comment box mein daalo (Post nahi dabata)
export interface CommentInsert {
  type: "comment-insert";
  postId: string;
  text: string;
}

// ---- Replies (Step 7) ----
export type ReplyMode = "single" | "thread";

// Page se padha ek comment. replyTo = jis top-level comment ke neeche hai ("" = khud top-level)
export interface ThreadComment {
  id: string; // LinkedIn ka comment id (urn ka aakhri number)
  author: string;
  text: string;
  replyTo: string;
  mine: boolean;
}

export interface ReplyCapture {
  mode: ReplyMode;
  target: string; // single mode: jis comment ka jawab dena hai
  post: { author: string; text: string };
  comments: ThreadComment[];
  tabId?: number;
  at: number;
}

// Side panel -> content script: is comment ka Reply box kholo, text daalo (Post nahi dabata)
export interface ReplyInsert {
  type: "reply-insert";
  commentId: string;
  text: string;
}
