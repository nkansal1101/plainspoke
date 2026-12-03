// Background service worker: extension ka dimaag. Iski koi screen nahi.
// Side panel (aur baad mein LinkedIn page ke buttons) yahan message bhejte hain,
// ye AI call karke jawab lautata hai. API key kabhi LinkedIn page tak nahi jaati.
// Embedding (fingerprint) ka kaam offscreen page karta hai; ye bas message aage bhejta hai.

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
        justification: "Story Bank aur posts ke embeddings banane ke liye local model chalana",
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
    return res ?? { ok: false, error: "Model page ne jawab nahi diya" };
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
    const matches: Match[] = records
      .filter((r) => sectionOf.has(r.id))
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
    const provider = createProvider(await getSettings());
    const messages: ChatMessage[] =
      req.type === "test" ? [{ role: "user", content: "Reply with just: OK" }] : req.messages;
    const text = await provider.chat(messages);
    return { ok: true, text };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

chrome.runtime.onMessage.addListener((req: BgRequest, _sender, sendResponse) => {
  // Sirf apne messages; offscreen ke liye ya status wale messages chhod do
  switch (req?.type) {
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
    default:
      return false;
  }
});
