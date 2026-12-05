// Settings tab: provider, key, model, Save aur Test
import { useEffect, useState } from "react";
import { getSettings, saveSettings } from "../../shared/storage";
import { PROVIDERS } from "../../shared/types";
import type { BgResponse, ProviderConfig, ProviderId, Settings } from "../../shared/types";

type Status = { kind: "ok" | "error" | "info"; text: string } | null;

// Model ke khaane mein halka sa hint
const MODEL_HINT: Record<ProviderId, string> = {
  openai: "jaise gpt-5.6-luna",
  gemini: "jaise gemini-3.8-flash",
  hostinger: "jaise qwen-3.8",
  portkey: "Portkey dashboard wala model naam",
  litellm: "LiteLLM config wala model naam",
};

export default function SettingsTab() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [showKey, setShowKey] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status>(null);

  // Screen khulte hi ek baar: saved settings laao
  useEffect(() => {
    getSettings().then(setSettings);
  }, []);

  if (!settings) return <p className="muted">Load ho raha hai...</p>;

  const active = settings.active;
  const info = PROVIDERS.find((p) => p.id === active)!;
  const config = settings.providers[active];

  // Sirf active provider ki config badlo, baaki waise hi rahein
  function updateConfig(patch: Partial<ProviderConfig>) {
    setSettings((s) =>
      s && {
        ...s,
        providers: { ...s.providers, [s.active]: { ...s.providers[s.active], ...patch } },
      },
    );
    setStatus(null);
  }

  function changeProvider(id: ProviderId) {
    setSettings((s) => s && { ...s, active: id });
    setStatus(null);
  }

  // true = save ho gaya
  async function save(): Promise<boolean> {
    if (!settings) return false;

    // LiteLLM: us server ke liye Chrome se permission maango (pehle se hai to popup nahi aayega)
    if (info.needsUrl && config.url) {
      let origin: string;
      try {
        const u = new URL(config.url);
        origin = `${u.protocol}//${u.hostname}/*`;
      } catch {
        setStatus({ kind: "error", text: "URL sahi nahi hai, jaise http://localhost:4000" });
        return false;
      }
      const granted = await chrome.permissions.request({ origins: [origin] });
      if (!granted) {
        setStatus({ kind: "error", text: "Chrome permission nahi mili, LiteLLM call nahi ho payegi" });
        return false;
      }
    }

    await saveSettings(settings);
    return true;
  }

  async function onSave() {
    if (await save()) setStatus({ kind: "ok", text: "✅ Save ho gaya" });
  }

  async function onTest() {
    setBusy(true);
    setStatus({ kind: "info", text: "Testing..." });
    try {
      if (!(await save())) return;
      const res: BgResponse = await chrome.runtime.sendMessage({ type: "test" });
      setStatus(
        res.ok
          ? { kind: "ok", text: `✅ ${info.label} chal raha hai: "${res.text.slice(0, 80)}"` }
          : { kind: "error", text: `❌ ${res.error}` },
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="tab">
      <h2>AI Settings</h2>

      <label>
        Provider
        <select value={active} onChange={(e) => changeProvider(e.target.value as ProviderId)}>
          {PROVIDERS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
      </label>

      {info.needsUrl && (
        <label>
          Server URL
          <input
            value={config.url}
            placeholder="jaise http://localhost:4000"
            onChange={(e) => updateConfig({ url: e.target.value.trim() })}
          />
        </label>
      )}

      <label>
        API key {info.needsUrl && <span className="muted">(optional)</span>}
        {info.keyUrl && (
          <a className="muted" href={info.keyUrl} target="_blank" rel="noreferrer">
            {" "}
            (key yahan se lo)
          </a>
        )}
        <div className="row">
          <input
            type={showKey ? "text" : "password"}
            value={config.apiKey}
            autoComplete="off"
            onChange={(e) => updateConfig({ apiKey: e.target.value.trim() })}
          />
          <button type="button" className="ghost" onClick={() => setShowKey((v) => !v)}>
            {showKey ? "Chhupao" : "Dikhao"}
          </button>
        </div>
      </label>

      <label>
        Model
        <input
          value={config.model}
          placeholder={MODEL_HINT[active]}
          onChange={(e) => updateConfig({ model: e.target.value.trim() })}
        />
      </label>

      <div className="row">
        <button onClick={onSave} disabled={busy}>
          Save
        </button>
        <button onClick={onTest} disabled={busy} className="secondary">
          {busy ? "Testing..." : "Test"}
        </button>
      </div>

      {status && <p className={`status ${status.kind}`}>{status.text}</p>}
    </section>
  );
}
