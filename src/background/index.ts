// Background service worker: extension ka dimaag. Iski koi screen nahi.
// Side panel (aur baad mein LinkedIn page ke buttons) yahan message bhejte hain,
// ye AI call karke jawab lautata hai. API key kabhi LinkedIn page tak nahi jaati.

import { getSettings } from "../shared/storage";
import type { BgRequest, BgResponse, ChatMessage } from "../shared/types";
import { createProvider } from "./providers";

// Toolbar icon click karne par side panel khule
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });

async function handle(req: BgRequest): Promise<BgResponse> {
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
  handle(req).then(sendResponse);
  return true; // "Jawab thodi der mein aayega, connection khula rakho"
});
