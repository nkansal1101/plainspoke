// Reply tab: thread (↩️ se aaya) + Story Bank -> jawab. AI call sirf "Reply banao" dabane par.
// "Reply box mein daalo" sirf text daalta hai; Post tum khud dabate ho, ek-ek karke.
import { useEffect, useState } from "react";
import { getStoryBank } from "../../shared/storage";
import type { BgResponse, ReplyCapture, ReplyInsert, ThreadComment } from "../../shared/types";
import { draftReplies } from "../lib/replyHandler";
import type { ReplyDraft, ReplyResult } from "../lib/replyHandler";
import { REACTION_LABEL } from "./CommentTab";

interface SavedResult {
  at: number; // kis capture ka result
  result: ReplyResult;
}

function ReplyCard({ r, comment, cap }: { r: ReplyDraft; comment?: ThreadComment; cap: ReplyCapture }) {
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  async function copy() {
    await navigator.clipboard.writeText(r.text);
    setStatus({ ok: true, text: "✓ Copy ho gaya" });
  }

  async function use() {
    if (cap.tabId === undefined) return setStatus({ ok: false, text: "LinkedIn tab nahi mila. Copy karke paste karo." });
    const msg: ReplyInsert = { type: "reply-insert", commentId: r.commentId, text: r.text };
    try {
      const res: BgResponse = await chrome.tabs.sendMessage(cap.tabId, msg);
      setStatus(res.ok ? { ok: true, text: `✓ ${res.text}` } : { ok: false, text: res.error });
    } catch {
      setStatus({ ok: false, text: "LinkedIn tab se jawab nahi aaya (tab band/refresh hua?). Copy karke paste karo." });
    }
  }

  return (
    <div className="draft">
      {comment && cap.mode === "thread" && (
        <p className="before">
          <strong>{comment.author}:</strong> {comment.text.slice(0, 160)}
        </p>
      )}
      <p className="muted">
        <strong>{r.template || "Reply"}</strong> · Reaction: {REACTION_LABEL[r.reaction]}
      </p>
      <p className="draft-text">{r.text}</p>
      <div className="row draft-actions">
        <button onClick={use}>Reply box mein daalo</button>
        <button className="ghost" onClick={copy}>
          Copy
        </button>
        <span className="muted">{r.text.length} chars</span>
      </div>
      {status && <p className={`status ${status.ok ? "ok" : "error"}`}>{status.text}</p>}
      {r.why && <p className="muted">🎯 {r.why}</p>}
      {r.warnings.map((w) => (
        <p key={w} className="status error">
          ⚠️ {w}
        </p>
      ))}
      {r.need && <p className="muted">💬 Aur behtar banane ke liye: {r.need}</p>}
      {r.sources.length > 0 && (
        <details className="sources">
          <summary className="muted">Source ({r.sources.length})</summary>
          <ul>
            {r.sources.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

export default function ReplyTab() {
  const [cap, setCap] = useState<ReplyCapture | null>(null);
  const [saved, setSaved] = useState<SavedResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    chrome.storage.session.get(["replyCapture", "replyResult"]).then((r) => {
      setCap((r.replyCapture as ReplyCapture) ?? null);
      setSaved((r.replyResult as SavedResult) ?? null);
    });
    const onChange = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === "session" && changes.replyCapture) setCap((changes.replyCapture.newValue as ReplyCapture) ?? null);
    };
    chrome.storage.onChanged.addListener(onChange);
    return () => chrome.storage.onChanged.removeListener(onChange);
  }, []);

  async function run() {
    if (!cap) return;
    setBusy(true);
    setError("");
    try {
      const { myName } = await chrome.storage.local.get("myName");
      const result = await draftReplies(cap, await getStoryBank(), typeof myName === "string" ? myName : "");
      const next: SavedResult = { at: cap.at, result };
      setSaved(next);
      await chrome.storage.session.set({ replyResult: next });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function clear() {
    await chrome.storage.session.remove(["replyCapture", "replyResult"]);
    setCap(null);
    setSaved(null);
    setError("");
  }

  if (!cap) {
    return (
      <section className="tab">
        <h2>Reply</h2>
        <p className="muted">
          Apni post ke kisi comment par (ya jis thread mein tumhara comment hai) ↩️ dabao. Apni post par "↩️ Sab
          comments" se saare khule comments ek saath aate hain.
        </p>
      </section>
    );
  }

  const result = saved?.at === cap.at ? saved.result : null;
  const byId = new Map(cap.comments.map((c) => [c.id, c]));
  const target = byId.get(cap.target);

  return (
    <section className="tab">
      <h2>Reply</h2>
      <div className="card">
        <details>
          <summary className="muted">
            Post ({cap.post.author || "?"}): {cap.post.text.slice(0, 100)}…
          </summary>
          <p className="draft-text">{cap.post.text}</p>
        </details>
        {cap.mode === "single" && target ? (
          <p>
            <strong>{target.author}:</strong> {target.text}
          </p>
        ) : (
          <p className="muted">{cap.comments.length} comments padhe (sirf jo page par khule the)</p>
        )}
      </div>
      <div className="row">
        <button onClick={run} disabled={busy}>
          {busy ? "AI soch raha hai... (15-40 sec)" : result ? "Dobara banao" : "Reply banao"}
        </button>
        <button className="ghost" onClick={clear} disabled={busy}>
          Saaf karo
        </button>
      </div>
      {error && <p className="status error">❌ {error}</p>}

      {result && (
        <>
          {result.dropped.length > 0 && (
            <details className="card">
              <summary className="muted">{result.dropped.length} comment chhode (jawab layak nahi)</summary>
              <ul className="plain">
                {result.dropped.map((d) => (
                  <li key={d.commentId}>
                    <strong>{byId.get(d.commentId)?.author ?? "?"}:</strong> {d.reason}
                  </li>
                ))}
              </ul>
            </details>
          )}
          {result.replies.length === 0 && <p className="status info">Kisi comment ka jawab banta nahi laga.</p>}
          {result.replies.length > 0 && (
            <p className="muted">Pehle comment par reaction do, phir reply. Ek-ek karke Post dabao.</p>
          )}
          {result.replies.map((r, i) => (
            <ReplyCard key={i} r={r} comment={byId.get(r.commentId)} cap={cap} />
          ))}
        </>
      )}
    </section>
  );
}
