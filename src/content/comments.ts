// Comments par ↩️ (ek comment ka jawab) aur apni post par "↩️ Sab comments" (poora thread).
// Sirf wahi comments padhta hai jo page par khule hain; "Load more" khud nahi dabata.
// ↩️ sirf: tumhari post ke comments, ya jis thread mein tumhara comment hai. Apne comment par nahi.
// Page par sirf ek jagah haath lagata hai: "Reply box mein daalo" par us comment ka Reply button. Post kabhi nahi.
import { every } from "./alive";
import type { BgResponse, ReplyInsert, ReplyMode, ThreadComment } from "../shared/types";
import {
  EDITOR,
  cleanName,
  POST_SELECTOR,
  myName,
  postAuthor,
  postText,
  postsFromTools,
  sameName,
  sleep,
  textOf,
} from "./feed";

// Naya LinkedIn (2026): har comment = componentkey "replaceableComment_urn:li:comment:(activity:POST,COMMENT)"
const COMMENT_SELECTOR = "[componentkey^='replaceableComment_urn:li:comment:']";
const MAX_COMMENTS = 60;

const commentId = (el: Element) => /,(\d+)\)\s*$/.exec(el.getAttribute("componentkey") ?? "")?.[1] ?? "";
const parentComment = (el: Element) => el.parentElement?.closest<HTMLElement>(COMMENT_SELECTOR) ?? null;
const findComment = (id: string) =>
  Array.from(document.querySelectorAll<HTMLElement>(COMMENT_SELECTOR)).find((c) => commentId(c) === id) ?? null;

// Comment ka text: andar ke replies ka text aur LinkedIn ka kachra hata ke
const NOISE =
  /^(like|reply|replies|\d+\s*(replies|reply|likes?|reactions?)?|load (more|previous) .*|see (more|previous) .*|…\s*more|more|author|edited|•|•?\s*(1st|2nd|3rd\+?|you)|\d+\s*(s|m|h|d|w|mo|y)|show translation|see translation)$/i;

function commentAuthor(el: HTMLElement): string {
  for (const link of Array.from(el.querySelectorAll("a[href*='/in/'], a[href*='/company/']"))) {
    if (link.closest(COMMENT_SELECTOR) !== el) continue; // andar ke reply ka naam nahi
    const name = cleanName(textOf(link));
    if (name) return name;
  }
  return "";
}

function commentText(el: HTMLElement, author: string): string {
  let text = textOf(el);
  el.querySelectorAll(COMMENT_SELECTOR).forEach((inner) => (text = text.replace(textOf(inner), "")));
  const lines = text.split("\n").map((l) => l.trim()).filter((l) => l && !NOISE.test(l));
  // Pehli line naam, doosri aksar headline: dono hatao
  if (lines[0] && sameName(lines[0].replace(/\s*•.*$/, ""), author)) lines.shift();
  if (lines.length > 1) lines.shift();
  return lines.join("\n").slice(0, 1500);
}

function readComment(el: HTMLElement, me: string): ThreadComment {
  const author = commentAuthor(el);
  const parent = parentComment(el);
  return { id: commentId(el), author, text: commentText(el, author), replyTo: parent ? commentId(parent) : "", mine: sameName(author, me) };
}

// Comment kis post ka hai. Kuch pages par comments post ke dabbe ke bahar bante hain: tab page par
// usse pehle aane wali post. ↩️ aur "Sab comments" dono yahi use karte hain, taaki post ek hi element ho.
function pagePosts(): HTMLElement[] {
  const posts = Array.from(document.querySelectorAll<HTMLElement>(POST_SELECTOR)).filter(
    (p) => !p.parentElement?.closest(POST_SELECTOR), // reshare ke andar wali nahi
  );
  return posts.length ? posts : postsFromTools();
}
function postOf(el: HTMLElement): HTMLElement | null {
  const posts = pagePosts();
  const inside = posts.find((p) => p.contains(el));
  if (inside) return inside;
  const before = posts.filter((p) => p.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING);
  return before[before.length - 1] ?? posts[0] ?? null;
}

// Post ke comments: kuch pages par comments post ke dabbe ke bahar bante hain, isliye postOf() se milao
function commentsIn(post: HTMLElement | null): HTMLElement[] {
  const all = Array.from(document.querySelectorAll<HTMLElement>(COMMENT_SELECTOR));
  return (post ? all.filter((c) => postOf(c) === post) : all).slice(0, MAX_COMMENTS);
}

// Is comment ka apna Reply button (andar ke replies wale nahi)
function ownReplyButton(el: HTMLElement): HTMLElement | undefined {
  return Array.from(el.querySelectorAll<HTMLElement>("button")).find(
    (b) => (b.getAttribute("aria-label") === "Reply" || /^reply$/i.test(b.innerText.trim())) && b.closest(COMMENT_SELECTOR) === el,
  );
}

// ---- Panel kholna ----
async function open(mode: ReplyMode, target: string, post: HTMLElement | null, comments: HTMLElement[], btn: HTMLElement) {
  const me = myName();
  try {
    const res: BgResponse = await chrome.runtime.sendMessage({
      type: "reply-open",
      mode,
      target,
      post: { author: post ? postAuthor(post) : "", text: post ? postText(post) : "" },
      comments: comments.map((c) => readComment(c, me)),
    });
    if (!res?.ok) btn.title = `❌ ${res?.error ?? "The extension did not respond"}`;
  } catch {
    btn.textContent = "↻ refresh the page";
  }
}

function makeButton(label: string, tip: string, css: string): { host: HTMLElement; btn: HTMLButtonElement } {
  const host = document.createElement("div");
  host.className = "lia-reply";
  host.style.cssText = css;
  const shadow = host.attachShadow({ mode: "closed" });
  shadow.innerHTML = `
    <style>
      button { border:1px solid #0a66c2; background:#fff; color:#0a66c2; border-radius:14px;
        font:600 12px system-ui,sans-serif; padding:2px 8px; cursor:pointer; }
      button:hover { background:#eaf3fc; }
    </style>
    <button>${label}</button>`;
  const btn = shadow.querySelector("button")!;
  btn.title = tip;
  return { host, btn };
}

// ---- Buttons lagana ----
const done = new WeakSet<HTMLElement>();

function scan() {
  const me = myName();
  const comments = Array.from(document.querySelectorAll<HTMLElement>(COMMENT_SELECTOR));
  if (!me) return; // apna naam pata nahi to "apni post / apna thread" tay nahi ho sakta
  for (const el of comments) {
    if (done.has(el)) continue;
    done.add(el);
    const author = commentAuthor(el);
    if (sameName(author, me)) continue; // apne comment ka jawab nahi
    const top = parentComment(el) ?? el; // thread ka top-level comment
    const thread = [top, ...Array.from(top.querySelectorAll<HTMLElement>(COMMENT_SELECTOR))];
    const post = postOf(el);
    const myPost = !!post && sameName(postAuthor(post), me);
    const myThread = thread.some((c) => sameName(commentAuthor(c), me));
    if (!myPost && !myThread) continue;

    // Comment ke apne Reply (💬) button ke bagal mein; na mile to upar-right
    const replyBtn = ownReplyButton(el);
    const { host, btn } = makeButton(
      "↩️",
      "Draft a reply to this comment",
      replyBtn ? "display:inline-flex;align-items:center;margin-left:6px;" : "position:absolute;top:6px;right:120px;z-index:5;",
    );
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      open("single", commentId(el), post, thread, btn);
    });
    if (replyBtn) {
      replyBtn.after(host);
    } else {
      if (getComputedStyle(el).position === "static") el.style.position = "relative";
      el.appendChild(host);
    }
  }

  // Apni post par "↩️ Sab comments": Like/Comment/Repost/Send patti mein, Send (✈️) ke bagal mein.
  // Har scan mein check: LinkedIn patti dobara banaye aur button hat jaaye to phir lagao.
  for (const post of pagePosts()) {
    if (!sameName(postAuthor(post), me)) continue;
    // Patti = Send/Repost button ki parent line (flex). Send ke baad lagao.
    const scope = Array.from(post.querySelectorAll<HTMLElement>("button")).length ? post : document;
    const buttons = Array.from(scope.querySelectorAll<HTMLElement>("button"));
    const label = (b: HTMLElement) => b.getAttribute("aria-label") ?? "";
    let anchor = buttons.find((b) => /\bsend\b/i.test(label(b)));
    if (!anchor) {
      // Send ka label kuch aur hai: Repost ke theek baad wala button hi Send (✈️) hai
      anchor = buttons.find((b) => /repost/i.test(label(b)));
      // (button khud ho ya kisi dabbe mein lipta ho; reaction photos wala hissa nahi)
      const next = anchor?.nextElementSibling as HTMLElement | null | undefined;
      if (next && !next.querySelector("img") && !next.classList.contains("lia-reply-all")) anchor = next;
    }
    const bar = anchor?.parentElement;
    if (!anchor || !bar || bar.querySelector(":scope > .lia-reply-all")) continue;
    const others = commentsIn(post).filter((c) => !sameName(commentAuthor(c), me));
    if (!others.length) continue; // jawab dene layak koi comment khula nahi
    const { host, btn } = makeButton(
      "↩️ Reply all",
      "Draft replies to every comment open on the page",
      "display:inline-flex;align-items:center;align-self:center;margin-left:8px;",
    );
    host.classList.add("lia-reply-all");
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      open("thread", "", post, commentsIn(post), btn);
    });
    anchor.after(host);
  }
}

// ---- Side panel ka "Reply box mein daalo" ----
async function insertReply(req: ReplyInsert): Promise<BgResponse> {
  const el = findComment(req.commentId);
  if (!el) return { ok: false, error: "Comment not found on the page (did it change?). Copy and paste it instead." };
  el.scrollIntoView({ block: "center" });
  const btn = ownReplyButton(el);
  if (!btn) return { ok: false, error: "Reply button not found. Copy and paste it instead." };
  btn.click();

  // Reply box: jo focus mein aaye, warna thread ke andar ka box
  const top = parentComment(el) ?? el;
  let editor: HTMLElement | null = null;
  for (let i = 0; i < 25 && !editor; i++) {
    await sleep(200);
    const active = document.activeElement as HTMLElement | null;
    editor = active?.matches(EDITOR) ? active : top.querySelector<HTMLElement>(EDITOR);
  }
  if (!editor) return { ok: false, error: "The reply box didn't open. Copy and paste it instead." };

  // LinkedIn box mein @naam pehle se daal deta hai; use rakho, text uske baad
  editor.focus();
  const sel = window.getSelection();
  const range = document.createRange();
  range.selectNodeContents(editor);
  range.collapse(false);
  sel?.removeAllRanges();
  sel?.addRange(range);
  const before = editor.innerText.trim();
  document.execCommand("insertText", false, (before ? " " : "") + req.text);
  return { ok: true, text: "Added to the reply box. Read it, then press Post yourself." };
}

chrome.runtime.onMessage.addListener((req: ReplyInsert, _sender, sendResponse) => {
  if (req?.type !== "reply-insert") return false;
  insertReply(req).then(sendResponse);
  return true;
});

export function startComments() {
  every(scan, 1500); // comments khulte/load hote rehte hain
}
