// Pehli baar ka guide: 3 kadam (AI provider, CV, LinkedIn par use). Kadam apne aap ✅ hote hain
// (storage badalte hi). "Got it" dabane par hamesha ke liye chhup jaata hai.
import { useEffect, useState } from "react";
import { getSettings, getStoryBank } from "../../shared/storage";
import { PROVIDERS, SECTIONS } from "../../shared/types";

type Go = (tab: "info" | "settings") => void;

async function readState() {
  const [settings, bank, { onboardingDone }] = await Promise.all([
    getSettings(),
    getStoryBank(),
    chrome.storage.local.get("onboardingDone"),
  ]);
  const cfg = settings.providers[settings.active];
  const needsUrl = PROVIDERS.find((p) => p.id === settings.active)?.needsUrl;
  return {
    done: onboardingDone === true,
    provider: Boolean(cfg.model && (needsUrl ? cfg.url : cfg.apiKey)),
    cv: SECTIONS.some((s) => bank.sections[s.id].length > 0),
  };
}

export default function Onboarding({ onGo }: { onGo: Go }) {
  const [state, setState] = useState<Awaited<ReturnType<typeof readState>> | null>(null);

  useEffect(() => {
    readState().then(setState);
    const onChange = (_: unknown, area: string) => {
      if (area === "local") readState().then(setState);
    };
    chrome.storage.onChanged.addListener(onChange);
    return () => chrome.storage.onChanged.removeListener(onChange);
  }, []);

  if (!state || state.done) return null;

  const tick = (ok: boolean) => (ok ? "✅" : "⬜");

  return (
    <div className="card onboarding">
      <h3>Welcome to Plainspoke 👋</h3>
      <p className="muted">Three steps to get started:</p>
      <ol className="steps">
        <li>
          {tick(state.provider)} <strong>Connect an AI provider.</strong> Paste an OpenAI or Google Gemini API key
          and a model name, then press Test.{" "}
          {!state.provider && (
            <button className="ghost" onClick={() => onGo("settings")}>
              Open Settings
            </button>
          )}
        </li>
        <li>
          {tick(state.cv)} <strong>Add your CV.</strong> It becomes your Story Bank: every draft uses only facts
          from it. The Interview tab adds stories a CV can't hold.{" "}
          {!state.cv && (
            <button className="ghost" onClick={() => onGo("info")}>
              Open My Info
            </button>
          )}
        </li>
        <li>
          ⬜ <strong>Use it on LinkedIn.</strong> 💡 on your profile for suggestions, ✨ on relevant feed and search
          posts for comment drafts, ↩️ on comments for replies.
        </li>
      </ol>
      <ul className="plain muted">
        <li>🔒 Your data stays in this browser. Drafts are sent only to the AI provider you choose.</li>
        <li>✋ Plainspoke never posts for you. You review every draft and press Post yourself.</li>
        <li>⬇️ The first ✨ downloads a small matching model (~195 MB) once.</li>
      </ul>
      <button onClick={() => chrome.storage.local.set({ onboardingDone: true })}>Got it</button>
    </div>
  );
}
