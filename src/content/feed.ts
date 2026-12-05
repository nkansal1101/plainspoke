// Feed par: har dikhne wali post padho -> chhanni 1: shabd (ad, hiring, apni, chhoti) + Story Bank
// relevance (laptop par, free) -> chhanni 2: AI se haan/na (5-5 posts ek call) -> haan par ✨.
// ✨ click = side panel "Comment" tab.
// Sirf padhta hai, LinkedIn par kuch click/post nahi karta.
import { alive, every } from "./alive";
import type { BgResponse, CommentInsert, MatchResponse, RelevanceResponse } from "../shared/types";

// Chhanni 1 sirf saaf bekaar (bilkul alag vishay) hataati hai; asli faisla AI (chhanni 2) karta hai
const MIN_SCORE = 0.3;
const BATCH = 5; // ek AI call mein kitni posts
const BATCH_WAIT = 1500; // 5 na hon to itne ms baad jitni hain utni bhejo
const scores = new WeakMap<HTMLElement, number>(); // chhanni 1 ka score, ✨ par dikhane ke liye
// Relevance sirf asli kaam wali lines se. "Gemini", "AWS" jaisi ek-shabd skill lines sirf shabd milne
// par score dila deti thi (CEO-branding post par Gemini ki wajah se 0.46 aaya tha).
const RELEVANCE_SECTIONS = ["timeline", "achievements", "projects", "opinions"];
const MIN_CHARS = 80;
// Kaun si post dekh li / kis post ka kya id: apne paas yaad rakhte hain. LinkedIn ke elements par
// attribute likhne se React page dobara banata tha aur feed upar-neeche bhaagti thi.
const seen = new WeakSet<HTMLElement>();
const ids = new WeakMap<HTMLElement, string>();

// Feed + search ke "Posts" results (wahan topic khud chun sakte ho)
const isPostsPage = () => /^\/(feed|posts|search\/results\/(content|all))/.test(location.pathname);
// Akeli post ka page: dabba alag ho sakta hai, isliye wahan fallback se bhi dhundhte hain (chhanni wahi)
const isSinglePost = () => /^\/(feed\/update|posts)\//.test(location.pathname);

// ---- Post pehchanna ----
// Naya LinkedIn (2026): post ka bahar wala dabba = componentkey "expanded<id>FeedType_...".
// Purana LinkedIn: data-urn="urn:li:activity:...". Dono dhundhte hain.
export const POST_SELECTOR =
  "[componentkey^='expanded'][componentkey*='FeedType_'], [data-urn^='urn:li:activity:'], [data-id^='urn:li:activity:']";
// Like/Comment/Repost wali patti (naye design mein)
export const TOOLS_SELECTOR = "[componentkey*='replaceableCommentTools']";

// ---- Post ke hisse padhna ----
export const textOf = (el: Element | null) => ((el as HTMLElement | null)?.innerText ?? "").trim();

// Post ke text mein se LinkedIn ka kachra (buttons, ginti, "1st", "3d •") hatao
const NOISE =
  /^(like|comment|comments|repost|reposts|send|share|follow|following|\+ follow|connect|message|see more|…\s*more|\.\.\.\s*more|more|show translation|see translation|reply|\d[\d,.]*\s*(reactions?|comments?|reposts?|likes?)?|•\s*(1st|2nd|3rd\+?)|(1st|2nd|3rd\+?)|\d+\s*(s|m|h|d|w|mo|y)\s*•?.*|edited.*|promoted|sponsored)$/i;

// Upar ki patti: "Feed post", "Naam2d • Follow", "• 2nd" jaisi judi hui lines
// + "Followed by X", "X likes this", "X commented on this" jaisi upar wali social line
const SOCIAL = /^(followed by .+|.+ (likes?|loves?|celebrates?|supports?|finds? this|reposted|commented on|replied to|reacted to|is interested in|insightful|funny).*this.*|.+ reposted this)$/i;
const HEADER = /^(feed post|suggested|.*\d+\s*(s|m|h|d|w|mo|y)\s*•.*|.*•\s*(follow|1st|2nd|3rd\+?)\s*)$/i;

export function postText(post: HTMLElement): string {
  let text = textOf(post);
  const tools = post.querySelector(TOOLS_SELECTOR);
  if (tools) text = text.replace(textOf(tools), "");
  return text
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !NOISE.test(l) && !HEADER.test(l) && !SOCIAL.test(l))
    .join("\n")
    .slice(0, 4000);
}

// Pehla profile/company link aksar sirf photo hota hai (text khaali); pehla naam wala link lo
// Social line ("Followed by X") ke andar wala naam author nahi hai, use chhodo
export function postAuthor(post: HTMLElement): string {
  const lines = textOf(post).split("\n").map((l) => l.trim());
  const social = lines.filter((l) => SOCIAL.test(l)).join("\n");
  for (const link of Array.from(post.querySelectorAll("a[href*='/in/'], a[href*='/company/']"))) {
    const name = cleanName(textOf(link));
    if (name && social.includes(name)) continue;
    if (name) return name;
  }
  return "";
}

// Naye design mein post ka link page par nahi milta; "Use" ke liye post ko id se dobara dhundhenge
// Har page-load ka apna prefix, taaki refresh ke baad purana id kisi aur post par na lage
const PAGE = Math.random().toString(36).slice(2, 7);
let nextId = 1;
const byId = new Map<string, WeakRef<HTMLElement>>();
function postId(post: HTMLElement): string {
  let id = ids.get(post);
  if (!id) {
    id = `${PAGE}-${nextId++}`;
    ids.set(post, id);
    byId.set(id, new WeakRef(post));
  }
  return id;
}
function postUrl(post: HTMLElement): string {
  const urn = post.dataset.urn || post.dataset.id || "";
  return urn ? `https://www.linkedin.com/feed/update/${urn}/` : location.href;
}

// Feed ke left card se apna naam (apni posts/comments pehchanne ke liye). Jis page par card na ho,
// wahan pichli baar ka yaad rakha naam (chrome.storage.local, sirf is browser mein).
let savedName = "";
chrome.storage.local
  .get("myName")
  .then((r) => (savedName = typeof r.myName === "string" ? r.myName : ""))
  .catch(() => {});
export function myName(): string {
  // Card ka pehla link photo hota hai (text khaali); pehla naam wala link lo
  const links = Array.from(
    document.querySelectorAll("[componentkey='feedIdentityModuleComponentRef'] a, .feed-identity-module__actor-meta a"),
  );
  const name = links.map((a) => cleanName(textOf(a))).find(Boolean) ?? "";
  if (name && name !== savedName && alive()) {
    savedName = name;
    chrome.storage.local.set({ myName: name }).catch(() => {});
  }
  return name || savedName;
}
// Naam ke link mein LinkedIn ", Open to work", "Verified Profile", "Premium Profile", "1st", "2d •" chipka deta hai
export function cleanName(raw: string): string {
  const first = raw.split("\n").map((l) => l.trim()).find(Boolean) ?? "";
  return first
    .split(",")[0]
    .replace(/\s*•.*$/, "")
    .replace(/\s+(verified|premium)\b.*$/i, "")
    .replace(/\s+(1st|2nd|3rd\+?)$/i, "")
    .replace(/\d+\s*(s|m|h|d|w|mo|y)$/, "")
    .trim();
}

// Naam milana: LinkedIn kabhi CAPITAL mein dikhata hai
export const sameName = (a: string, b: string) => !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();

// ---- Chhantna ----
const HIRING =
  /\b(we'?re hiring|we are hiring|is hiring|are hiring|#hiring|hiring for|hiring!|now hiring|job opening|openings?\b.{0,20}\b(role|position|team)|open (position|role)s?|join (our|my) team|apply (now|here|via|at|through)|apply\s*:|how to apply|interested candidates|share (your|their) (cv|resume)|send (your|me your|in your) (cv|resume)|dm (me )?(your )?(cv|resume)|drop (your )?(cv|resume)|referrals?\b|job description|\bjd\b|experience\s*:\s*\d|years? of experience required|location\s*:\s*\w|#opentowork|#jobs?\b|#careers?\b|looking for (a|an) [\w\s-]{0,30}(engineer|developer|designer|manager|intern|lead|analyst))/i;

// Naya role / promotion / certificate / anniversary: "Congrats" ke alawa kehne ko kuch nahi hota
const ANNOUNCEMENT =
  /\b(excited to (share|announce)|happy to (share|announce)|thrilled to (share|announce|join)|pleased to (share|announce)|proud to (share|announce)|delighted to (share|announce)|starting a new position|started a new position|new chapter|new role|i'?ve (just )?(completed|earned|received)|i (just )?(completed|earned|received) (a|my|the)|certified|certification|work anniversary|celebrating \d+ years?)\b/i;

function skipReason(post: HTMLElement, rawText: string): string {
  // Tedhe quotes (’ “) ko seedha karo, warna "We’re hiring" jaisa nahi pakda jata
  const text = rawText.replace(/[’‘]/g, "'").replace(/[“”]/g, '"');
  const whole = textOf(post);
  if (/(^|\n)\s*(promoted|sponsored)\s*(\n|$)/i.test(whole)) return "ad";
  if (text.length < MIN_CHARS) return "short";
  if (HIRING.test(text)) return "hiring";
  if (ANNOUNCEMENT.test(text)) return "announcement";
  const me = myName();
  if (sameName(postAuthor(post), me)) return "own";
  return "";
}

// ---- ✨ button (Shadow DOM, post ke upar-right) ----
function addSparkle(post: HTMLElement, why: string, score?: number) {
  const scoreText = score === undefined ? "" : ` ${score.toFixed(2)}`;
  const host = document.createElement("div");
  host.className = "lia-sparkle";
  host.style.cssText = "position:absolute;top:10px;right:56px;z-index:5;";
  const shadow = host.attachShadow({ mode: "closed" });
  shadow.innerHTML = `
    <style>
      button { border:1px solid #0a66c2; background:#fff; color:#0a66c2; border-radius:14px;
        font:600 13px system-ui,sans-serif; padding:3px 9px; cursor:pointer; }
      button:hover { background:#eaf3fc; }
    </style>
    <button>✨${scoreText}</button>`;
  const btn = shadow.querySelector("button")!;
  btn.title = `${score === undefined ? "" : `Story Bank score: ${score.toFixed(2)}\n`}AI: ${why}\n\nClick to draft a comment`;
  btn.addEventListener("click", async (e) => {
    e.stopPropagation();
    try {
      const res: BgResponse = await chrome.runtime.sendMessage({
        type: "comment-open",
        url: postUrl(post),
        postId: postId(post),
        author: postAuthor(post),
        text: postText(post),
      });
      if (!res?.ok) btn.title = `❌ ${res?.error ?? "The extension did not respond"}`;
    } catch {
      btn.textContent = "↻ refresh the page";
    }
  });
  if (getComputedStyle(post).position === "static") post.style.position = "relative";
  post.appendChild(host);
}

// ---- Chhanni 2: AI se haan/na (5-5 posts ek call mein) ----
const aiQueue: HTMLElement[] = [];
let aiTimer: ReturnType<typeof setTimeout> | undefined;
let aiBusy = false;

function queueForAi(post: HTMLElement) {
  aiQueue.push(post);
  clearTimeout(aiTimer);
  if (aiQueue.length >= BATCH) sendToAi();
  else aiTimer = setTimeout(sendToAi, BATCH_WAIT);
}

async function sendToAi() {
  if (aiBusy || !aiQueue.length) return;
  aiBusy = true;
  const batch = aiQueue.splice(0, BATCH);
  try {
    const res: RelevanceResponse = await chrome.runtime.sendMessage({
      type: "relevance",
      posts: batch.map((p) => ({ id: postId(p), author: postAuthor(p), text: postText(p) })),
    });
    if (!res.ok) console.warn(`[LIA] AI chhanni error: ${res.error}`);
    for (const v of res.ok ? res.verdicts : []) {
      const post = batch.find((p) => postId(p) === v.id);
      if (v.comment && post?.isConnected) addSparkle(post, v.why, scores.get(post));
    }
  } catch (e) {
    console.warn(`[LIA] AI chhanni error: ${e instanceof Error ? e.message : String(e)}`);
  }
  aiBusy = false;
  if (aiQueue.length) sendToAi();
}

// ---- Chhanni 1: ek-ek karke (model ek saath bahut kaam na le) ----
const queue: HTMLElement[] = [];
let working = false;

async function work() {
  if (working) return;
  working = true;
  while (queue.length) {
    const post = queue.shift()!;
    const text = postText(post);
    if (skipReason(post, text)) continue;
    try {
      const res: MatchResponse = await Promise.race([
        chrome.runtime.sendMessage({ type: "match", text, top: 3, sections: RELEVANCE_SECTIONS }),
        new Promise<MatchResponse>((r) => setTimeout(() => r({ ok: false, error: "No response in 20 sec" }), 20_000)),
      ]);
      // Ek line ka milna sanyog ho sakta hai; top 3 ka average dekho
      const top = res.ok ? res.matches : [];
      const score = top.length ? top.reduce((sum, m) => sum + m.score, 0) / top.length : 0;
      if (score >= MIN_SCORE && post.isConnected) {
        scores.set(post, score);
        queueForAi(post);
      }
    } catch {
      break; // extension reload hua; page refresh tak band
    }
  }
  working = false;
}

// ---- Sirf screen par aayi posts (har post ek baar) ----
// Naye LinkedIn ka post-dabba khud ka size nahi rakhta (sirf lapet-ta hai), isliye
// IntersectionObserver nahi chalta. Andar ka pehla asli size wala hissa dekh ke khud check karte hain.
function boxOf(el: HTMLElement): DOMRect | null {
  const r = el.getBoundingClientRect();
  if (r.height > 0) return r;
  for (const child of Array.from(el.children) as HTMLElement[]) {
    const cr = boxOf(child);
    if (cr) return cr;
  }
  return null;
}
const onScreen = (r: DOMRect) => r.top < window.innerHeight + 200 && r.bottom > -200;

// Post-dabba na mile to: Like/Comment patti se upar chadho jab tak post ka text aur author link na mil jaaye
export function postsFromTools(): HTMLElement[] {
  const out: HTMLElement[] = [];
  document.querySelectorAll<HTMLElement>(TOOLS_SELECTOR).forEach((tools) => {
    let el = tools.parentElement;
    while (el && el !== document.body) {
      if (el.querySelector("a[href*='/in/'], a[href*='/company/']") && textOf(el).length > 200) break;
      el = el.parentElement;
    }
    if (el && el !== document.body && !out.includes(el)) out.push(el);
  });
  return out;
}

function scan() {
  if (!isPostsPage()) return;
  let posts = Array.from(document.querySelectorAll<HTMLElement>(POST_SELECTOR));
  if (!posts.length && isSinglePost()) posts = postsFromTools();
  let added = false;
  posts.forEach((post) => {
    if (seen.has(post)) return;
    if (post.parentElement?.closest(POST_SELECTOR)) return; // andar wali (reshare) nahi
    const box = boxOf(post);
    if (!box || !onScreen(box)) return; // abhi screen par nahi, agli baar dekhenge
    seen.add(post);
    queue.push(post);
    added = true;
  });
  if (added) work();
}

// ---- Side panel ka "Comment box mein daalo": post ka comment box kholo, text daalo. Post NAHI dabata. ----
export const EDITOR = "[contenteditable='true'], [role='textbox']";
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function commentButton(post: HTMLElement): HTMLElement | null {
  const buttons = Array.from(post.querySelectorAll<HTMLElement>("button"));
  const label = (b: HTMLElement) => `${b.getAttribute("aria-label") ?? ""} ${b.innerText}`.trim();
  // "Comment" wala button, "12 comments" (ginti) wala nahi
  const exact = buttons.find((b) => /\bcomment\b/i.test(label(b)) && !/\d/.test(label(b)));
  if (exact) return exact;
  // Naye design mein button par text nahi: Like/Comment/Repost/Send patti ka doosra button
  const tools = post.querySelector(TOOLS_SELECTOR);
  return (tools?.querySelectorAll<HTMLElement>("button")[1] as HTMLElement | undefined) ?? null;
}

async function insertComment(req: CommentInsert): Promise<BgResponse> {
  const post = byId.get(req.postId)?.deref();
  if (!post?.isConnected) return { ok: false, error: "The post is no longer on the page (refreshed or scrolled away?). Copy and paste it instead." };
  post.scrollIntoView({ block: "center" });
  let editor = post.querySelector<HTMLElement>(EDITOR);
  if (!editor) {
    const btn = commentButton(post);
    if (!btn) return { ok: false, error: "Comment button not found. Copy and paste it instead." };
    btn.click();
    for (let i = 0; i < 25 && !editor; i++) {
      await sleep(200);
      editor = post.querySelector<HTMLElement>(EDITOR);
    }
  }
  if (!editor) return { ok: false, error: "The comment box didn't open. Copy and paste it instead." };
  editor.focus();
  document.execCommand("selectAll"); // box mein pehle se kuch ho to badal do
  document.execCommand("insertText", false, req.text);
  return { ok: true, text: "Added to the comment box. Read it, then press Post yourself." };
}

chrome.runtime.onMessage.addListener((req: CommentInsert, _sender, sendResponse) => {
  if (req?.type !== "comment-insert") return false;
  insertComment(req).then(sendResponse);
  return true;
});

export function startFeed() {
  every(scan, 1500); // LinkedIn scroll par nayi posts jodta rehta hai
}
