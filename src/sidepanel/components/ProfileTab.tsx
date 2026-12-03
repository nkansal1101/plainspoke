// Profile tab: LinkedIn profile (💡 se aaya) + Story Bank -> suggestions.
// AI call sirf "Suggestions banao" dabane par. Result session storage mein, taaki panel
// band-khula karne par dobara kharcha na ho. Extension LinkedIn par kuch nahi badalta: tum Copy karke paste karte ho.
import { useEffect, useState } from "react";
import { getStoryBank } from "../../shared/storage";
import type { ProfileCapture } from "../../shared/types";
import { optimizeProfile } from "../lib/profileOptimizer";
import type { Draft, ProfileResult } from "../lib/profileOptimizer";

interface SavedResult {
  url: string;
  at: number;
  result: ProfileResult;
}

const STATUS_ICON = { pass: "✅", "needs-work": "🟡", fail: "❌" } as const;
const SECTION_LABEL: Record<string, string> = {
  headline: "Headline",
  about: "About",
  experience: "Experience",
  skills: "Skills",
  url: "Custom URL",
};

function ago(ms: number) {
  const min = Math.round((Date.now() - ms) / 60000);
  return min < 1 ? "abhi" : min < 60 ? `${min} min pehle` : `${Math.round(min / 60)} ghante pehle`;
}

// Ek draft: text, Copy, Source lines, chetavaniyaan
function DraftCard({ draft, showCount }: { draft: Draft; showCount?: boolean }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    await navigator.clipboard.writeText(draft.text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }
  return (
    <div className="draft">
      <p className="draft-text">{draft.text}</p>
      <div className="row draft-actions">
        <button className="ghost" onClick={copy}>
          {copied ? "✓ Copy ho gaya" : "Copy"}
        </button>
        {showCount && <span className="muted">{draft.text.length}/220</span>}
      </div>
      {draft.warnings.map((w) => (
        <p key={w} className="status error">
          ⚠️ {w}
        </p>
      ))}
      {draft.need && <p className="muted">💬 Aur behtar banane ke liye: {draft.need}</p>}
      {draft.sources.length > 0 && (
        <details className="sources">
          <summary className="muted">Source ({draft.sources.length})</summary>
          <ul>
            {draft.sources.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

export default function ProfileTab() {
  const [capture, setCapture] = useState<ProfileCapture | null>(null);
  const [saved, setSaved] = useState<SavedResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Session storage se profile aur pichla result; 💡 dobara dabe to naya profile apne aap aaye
  useEffect(() => {
    chrome.storage.session.get(["profileCapture", "profileResult"]).then((r) => {
      setCapture((r.profileCapture as ProfileCapture) ?? null);
      setSaved((r.profileResult as SavedResult) ?? null);
    });
    const onChange = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === "session" && changes.profileCapture) setCapture((changes.profileCapture.newValue as ProfileCapture) ?? null);
    };
    chrome.storage.onChanged.addListener(onChange);
    return () => chrome.storage.onChanged.removeListener(onChange);
  }, []);

  async function run() {
    if (!capture) return;
    setBusy(true);
    setError("");
    try {
      const result = await optimizeProfile(capture, await getStoryBank());
      const next: SavedResult = { url: capture.url, at: Date.now(), result };
      setSaved(next);
      await chrome.storage.session.set({ profileResult: next });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  // Profile aur uska result dono hatao (agli baar 💡 se nayi profile aayegi)
  async function clear() {
    await chrome.storage.session.remove(["profileCapture", "profileResult"]);
    setCapture(null);
    setSaved(null);
    setError("");
  }

  if (!capture) {
    return (
      <section className="tab">
        <h2>Profile</h2>
        <p className="muted">
          LinkedIn par apni profile kholo aur neeche-right 💡 dabao. Profile yahan aa jayegi.
        </p>
      </section>
    );
  }

  // 💡 dabaya, page abhi scroll karke padha ja raha hai
  if (!capture.text) {
    return (
      <section className="tab">
        <h2>Profile</h2>
        {capture.error ? (
          <p className="status error">❌ {capture.error}</p>
        ) : (
          <p className="status info">Profile padh raha hoon... (page neeche tak scroll hoga, 2-4 sec)</p>
        )}
      </section>
    );
  }

  const result = saved?.url === capture.url ? saved.result : null;

  return (
    <section className="tab">
      <h2>Profile</h2>
      <p className="muted">
        Padhi: {capture.url.replace(/^https?:\/\/(www\.)?/, "")} · {ago(capture.at)}
      </p>
      <div className="row">
        <button onClick={run} disabled={busy}>
          {busy ? "AI soch raha hai... (20-40 sec)" : result ? "Dobara banao" : "Suggestions banao"}
        </button>
        <button className="ghost" onClick={clear} disabled={busy}>
          Saaf karo
        </button>
      </div>
      {error && <p className="status error">❌ {error}</p>}

      {result && (
        <>
          {result.scorecard.length > 0 && (
            <div className="card">
              <h3>Scorecard</h3>
              <ul className="plain">
                {result.scorecard.map((s) => (
                  <li key={s.section}>
                    {STATUS_ICON[s.status]} <strong>{SECTION_LABEL[s.section] ?? s.section}:</strong> {s.why}
                  </li>
                ))}
              </ul>
              <p className="muted">Photo, banner aur Featured extension nahi dekh sakta, unhe khud check karo.</p>
            </div>
          )}

          {result.priority.length > 0 && (
            <div className="card">
              <h3>Sabse pehle ye karo</h3>
              <ol>
                {result.priority.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ol>
            </div>
          )}

          {result.headlines.length > 0 && (
            <div className="card">
              <h3>Headline (koi ek chuno)</h3>
              {result.headlines.map((d, i) => (
                <DraftCard key={i} draft={d} showCount />
              ))}
            </div>
          )}

          {result.about && (
            <div className="card">
              <h3>About</h3>
              <p className="muted">Pehli ~270 characters "see more" se pehle dikhti hain.</p>
              <DraftCard draft={result.about} />
            </div>
          )}

          {result.experience.length > 0 && (
            <div className="card">
              <h3>Experience bullets</h3>
              {result.experience.map((e, i) => (
                <div key={i}>
                  {e.before && <p className="before">Pehle: {e.before}</p>}
                  <DraftCard draft={e.after} />
                </div>
              ))}
            </div>
          )}

          {(result.skills.pin.length > 0 || result.skills.add.length > 0) && (
            <div className="card">
              <h3>Skills</h3>
              {result.skills.pin.length > 0 && <p>📌 Top par pin karo: {result.skills.pin.join(", ")}</p>}
              {result.skills.add.length > 0 && <p>➕ Jodo: {result.skills.add.join(", ")}</p>}
            </div>
          )}

          {result.url.tip && (
            <div className="card">
              <h3>Custom URL {STATUS_ICON[result.url.status]}</h3>
              <p>{result.url.tip}</p>
            </div>
          )}
        </>
      )}
    </section>
  );
}
