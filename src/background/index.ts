// Background service worker: extension ka dimaag. Iski koi screen nahi.
// Side panel (aur baad mein LinkedIn page ke buttons) yahan message bhejte hain,
// ye AI call karke jawab lautata hai. API key kabhi LinkedIn page tak nahi jaati.
// Embedding (fingerprint) ka kaam offscreen page karta hai; ye bas message aage bhejta hai.

import feedFilterPrompt from "../prompts/feed-filter.md?raw";
import { parseJsonReply } from "../shared/json";
import { getSettings, getStoryBank } from "../shared/storage";
import { SECTIONS } from "../shared/types";
import type {
  BgRequest,
  BgResponse,
  ChatMessage,
  EmbedResponse,
  Match,
  MatchResponse,
  OffscreenRequest,
  CommentCapture,
  ReplyCapture,
  ProfileCapture,
  RelevanceResponse,
  SectionId,
} from "../shared/types";
import { createProvider } from "./providers";
import { deleteVectors, getAllVectors, putVectors } from "./vectorStore";

// Toolbar icon click karne par side panel khule
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });

const OFFSCREEN_PATH = "offscreen.html";
let creating: Promise<void> | null = null;

// Offscreen page sirf zaroorat par kholo, aur ek hi baar
// (do message ek saath aayen to bhi do page na bane)
async function ensureOffscreen(): Promise<void> {
  const open = await chrome.runtime.getContexts({
    contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT],
    documentUrls: [chrome.runtime.getURL(OFFSCREEN_PATH)],
  });
  if (open.length) return;
  if (!creating) {
    creating = chrome.offscreen
      .createDocument({
        url: OFFSCREEN_PATH,
        reasons: [chrome.offscreen.Reason.WORKERS],
        justification: "Run a local model to embed the Story Bank and posts",
      })
      .finally(() => {
        creating = null;
      });
  }
  await creating;
}

async function embed(req: Extract<BgRequest, { type: "embed" }>): Promise<EmbedResponse> {
  try {
    if (!req.texts.length) return { ok: true, vectors: [] };
    await ensureOffscreen();
    const msg: OffscreenRequest = { target: "offscreen", type: "embed", kind: req.kind, texts: req.texts };
    const res: EmbedResponse | undefined = await chrome.runtime.sendMessage(msg);
    return res ?? { ok: false, error: "The model page did not respond" };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

// ---- Story Bank -> fingerprints (IndexedDB) ----
// Sirf naya/badla text embed karo, hatai gayi lines ke fingerprint mitao, baaki chhod do
async function syncOnce(): Promise<void> {
  const bank = await getStoryBank();
  const items = SECTIONS.flatMap((s) => bank.sections[s.id]);
  const saved = new Map((await getAllVectors()).map((r) => [r.id, r.text]));

  const toEmbed = items.filter((i) => saved.get(i.id) !== i.text);
  const liveIds = new Set(items.map((i) => i.id));
  const removed = [...saved.keys()].filter((id) => !liveIds.has(id));

  if (toEmbed.length) {
    const res = await embed({ type: "embed", kind: "passage", texts: toEmbed.map((i) => i.text) });
    if (!res.ok) throw new Error(res.error);
    await putVectors(toEmbed.map((i, n) => ({ id: i.id, text: i.text, vector: res.vectors[n] })));
  }
  await deleteVectors(removed);
}

// ---- Matching: text -> Story Bank ki sabse milti lines ----
async function match(req: Extract<BgRequest, { type: "match" }>): Promise<MatchResponse> {
  try {
    const text = req.text.trim();
    if (!text) return { ok: true, matches: [] };

    // Pehle sync pakka karo, taaki abhi-abhi judi line bhi gine
    await syncVectors();
    const [res, records, bank] = await Promise.all([
      embed({ type: "embed", kind: "query", texts: [text.slice(0, 4000)] }),
      getAllVectors(),
      getStoryBank(),
    ]);
    if (!res.ok) throw new Error(res.error);
    const q = res.vectors[0];

    // Har line ka section pata karo (dikhane ke liye)
    const sectionOf = new Map<string, SectionId>();
    for (const s of SECTIONS) for (const i of bank.sections[s.id]) sectionOf.set(i.id, s.id);

    // Dono vectors pehle se length-1 hain, isliye seedha dot product = similarity
    const only = req.sections?.length ? new Set(req.sections) : null;
    const matches: Match[] = records
      .filter((r) => sectionOf.has(r.id) && (!only || only.has(sectionOf.get(r.id)!)))
      .map((r) => ({
        id: r.id,
        section: sectionOf.get(r.id)!,
        text: r.text,
        score: r.vector.reduce((sum, x, k) => sum + x * q[k], 0),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, req.top ?? 3);

    return { ok: true, matches };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

// ---- Feed chhanni 2: AI se "is post par comment banta hai?" (5-5 posts ek call mein) ----
async function relevance(req: Extract<BgRequest, { type: "relevance" }>): Promise<RelevanceResponse> {
  try {
    if (!req.posts.length) return { ok: true, verdicts: [] };
    const [settings, bank] = await Promise.all([getSettings(), getStoryBank()]);
    const bankText = SECTIONS.flatMap((s) => bank.sections[s.id].map((i) => `- [${s.id}] ${i.text}`)).join("\n");
    const system = `${feedFilterPrompt}\n\n## STORY BANK\n${bankText}`;
    const posts = req.posts.map((p) => ({ id: p.id, author: p.author, text: p.text.slice(0, 1500) }));
    const raw = await createProvider(settings).chat([
      { role: "system", content: system },
      { role: "user", content: `POSTS:\n${JSON.stringify(posts)}` },
    ]);
    const data = parseJsonReply(raw);
    const verdicts = (Array.isArray(data?.verdicts) ? data.verdicts : []).map((v: any) => ({
      id: String(v?.id ?? ""),
      comment: v?.comment === true,
      why: typeof v?.why === "string" ? v.why.trim() : "",
    }));
    return { ok: true, verdicts };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

// Ek waqt mein ek hi sync; beech mein naya badlav aaye to khatam hone ke baad ek baar aur
// (jo chal raha hai uska promise lautao, taaki match us ke khatam hone tak ruk sake)
let running: Promise<void> | null = null;
let again = false;
function syncVectors(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    try {
      do {
        again = false;
        await syncOnce();
      } while (again);
    } catch (e) {
      console.warn("Fingerprint sync fail:", e);
    } finally {
      running = null;
    }
  })();
  return running;
}

// Story Bank badle to sync; install/reload aur Chrome start par bhi ek baar
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.storyBank) syncVectors();
});
chrome.runtime.onInstalled.addListener(() => syncVectors());
chrome.runtime.onStartup.addListener(() => syncVectors());

async function chat(req: Extract<BgRequest, { type: "chat" | "test" }>): Promise<BgResponse> {
  try {
    const settings = await getSettings();
    // Test kisi aur provider ka ho sakta hai (Settings mein switch karne se pehle check)
    const provider = createProvider(req.type === "test" && req.provider ? { ...settings, active: req.provider } : settings);
    const messages: ChatMessage[] =
      req.type === "test" ? [{ role: "user", content: "Reply with just: OK" }] : req.messages;
    const text = await provider.chat(messages);
    return { ok: true, text };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

// ---- Side panel kis window mein khula hai (💡 ko toggle banane ke liye) ----
// Background so jaaye to memory khaali ho jaati hai, isliye session storage mein bhi rakhte hain.
const panelOpenIn = new Set<number>();
chrome.storage.session.get("panelWindows").then((r) => {
  for (const id of (r.panelWindows as number[] | undefined) ?? []) panelOpenIn.add(id);
});
const savePanelWindows = () => chrome.storage.session.set({ panelWindows: [...panelOpenIn] });
chrome.sidePanel.onOpened.addListener(({ windowId }) => {
  panelOpenIn.add(windowId);
  savePanelWindows();
});
chrome.sidePanel.onClosed.addListener(({ windowId }) => {
  panelOpenIn.delete(windowId);
  savePanelWindows();
});

// ---- 💡 profile: panel band ho to kholo ("Profile" tab, "padh raha hoon"); khula ho to band karo ----
// session storage = sirf browser band hone tak, disk par permanent nahi.
function profileOpen(req: Extract<BgRequest, { type: "profile-open" }>, windowId?: number): BgResponse {
  if (windowId === undefined) return { ok: false, error: "Tab not found" };

  if (panelOpenIn.has(windowId)) {
    // close() naye Chrome (141+) mein hai; purane mein panel ke X se band karna padega
    if (typeof chrome.sidePanel.close !== "function") {
      return { ok: false, error: "In this Chrome version, close the panel with its X button" };
    }
    chrome.sidePanel.close({ windowId }).catch(() => {});
    return { ok: true, text: "closed" };
  }

  // sidePanel.open ko click ke turant baad (bina await) bulana zaroori hai, warna Chrome mana kar deta hai
  chrome.sidePanel.open({ windowId }).catch(() => {});
  const capture: ProfileCapture = { url: req.url, text: "", at: Date.now() }; // khaali text = "padh raha hoon"
  chrome.storage.session.set({ profileCapture: capture, panelTab: "profile" });
  return { ok: true, text: "opened" };
}

// Page padh liya: asli text rakho (Profile tab apne aap update hota hai)
function profileCapture(req: Extract<BgRequest, { type: "profile-capture" }>): BgResponse {
  const capture: ProfileCapture = { url: req.url, text: req.text, error: req.error || undefined, at: Date.now() };
  chrome.storage.session.set({ profileCapture: capture });
  return { ok: true, text: "" };
}

// ---- ✨ feed post: panel kholo (khula ho to khula rehne do), post rakho, "Comment" tab ----
function commentOpen(req: Extract<BgRequest, { type: "comment-open" }>, tabId?: number, windowId?: number): BgResponse {
  if (windowId === undefined) return { ok: false, error: "Tab not found" };
  chrome.sidePanel.open({ windowId }).catch(() => {}); // click ke turant baad, bina await
  const capture: CommentCapture = { url: req.url, postId: req.postId, author: req.author, text: req.text, tabId, at: Date.now() };
  chrome.storage.session.set({ commentCapture: capture, panelTab: "comment" });
  return { ok: true, text: "opened" };
}

// ---- ↩️ comment: panel kholo, thread rakho, "Reply" tab ----
function replyOpen(req: Extract<BgRequest, { type: "reply-open" }>, tabId?: number, windowId?: number): BgResponse {
  if (windowId === undefined) return { ok: false, error: "Tab not found" };
  chrome.sidePanel.open({ windowId }).catch(() => {}); // click ke turant baad, bina await
  const capture: ReplyCapture = { mode: req.mode, target: req.target, post: req.post, comments: req.comments, tabId, at: Date.now() };
  chrome.storage.session.set({ replyCapture: capture, panelTab: "reply" });
  return { ok: true, text: "opened" };
}

chrome.runtime.onMessage.addListener((req: BgRequest, sender, sendResponse) => {
  // Sirf apne messages; offscreen ke liye ya status wale messages chhod do
  switch (req?.type) {
    case "profile-open":
      sendResponse(profileOpen(req, sender.tab?.windowId));
      return false;
    case "comment-open":
      sendResponse(commentOpen(req, sender.tab?.id, sender.tab?.windowId));
      return false;
    case "reply-open":
      sendResponse(replyOpen(req, sender.tab?.id, sender.tab?.windowId));
      return false;
    case "profile-capture":
      sendResponse(profileCapture(req));
      return false;
    case "chat":
    case "test":
      chat(req).then(sendResponse);
      return true; // "Jawab thodi der mein aayega, connection khula rakho"
    case "embed":
      embed(req).then(sendResponse);
      return true;
    case "match":
      match(req).then(sendResponse);
      return true;
    case "relevance":
      relevance(req).then(sendResponse);
      return true;
    default:
      return false;
  }
});
