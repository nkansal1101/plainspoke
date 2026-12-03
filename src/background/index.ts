// Background service worker: extension ka dimaag. Iski koi screen nahi.
// Side panel (aur baad mein LinkedIn page ke buttons) yahan message bhejte hain,
// ye AI call karke jawab lautata hai. API key kabhi LinkedIn page tak nahi jaati.
// Embedding (fingerprint) ka kaam offscreen page karta hai; ye bas message aage bhejta hai.

import { getSettings } from "../shared/storage";
import type { BgRequest, BgResponse, ChatMessage, EmbedResponse, OffscreenRequest } from "../shared/types";
import { createProvider } from "./providers";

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
    default:
      return false;
  }
});
