// Comment tab: feed post (✨ se aayi) + Story Bank -> 2-3 comment variants.
// AI call sirf "Comment banao" dabane par. "Comment box mein daalo" sirf text daalta hai; Post tum khud dabate ho.
import { useEffect, useState } from "react";
import { getStoryBank } from "../../shared/storage";
import type { BgResponse, CommentCapture, CommentInsert } from "../../shared/types";
import { draftComments } from "../lib/commentDrafter";
import type { CommentResult, CommentVariant, Reaction } from "../lib/commentDrafter";

interface SavedResult {
  postId: string;
  result: CommentResult;
}

// Skill ke reaction naam -> LinkedIn ka button
export const REACTION_LABEL: Record<Reaction, string> = {
  LIKE: "👍 Like",
  PRAISE: "👏 Celebrate",
  EMPATHY: "❤️ Love",
  INTEREST: "💡 Insightful",
  APPRECIATION: "🤝 Support",
  ENTERTAINMENT: "😄 Funny",
};

function VariantCard({ v, post }: { v: CommentVariant; post: CommentCapture }) {
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  async function copy() {
    await navigator.clipboard.writeText(v.text);
    setStatus({ ok: true, text: "✓ Copy ho gaya" });
  }

  async function use() {
    if (post.tabId === undefined) return setStatus({ ok: false, text: "LinkedIn tab nahi mila. Copy karke paste karo." });
    const msg: CommentInsert = { type: "comment-insert", postId: post.postId, text: v.text };
    try {
      const res: BgResponse = await chrome.tabs.sendMessage(post.tabId, msg);
      setStatus(res.ok ? { ok: true, text: `✓ ${res.text}` } : { ok: false, text: res.error });
    } catch {
      setStatus({ ok: false, text: "LinkedIn tab se jawab nahi aaya (tab band/refresh hua?). Copy karke paste karo." });
    }
  }

  return (
    <div className="draft">
      <p className="muted">
        <strong>{v.template || "Comment"}</strong> · Reaction: {REACTION_LABEL[v.reaction]}
      </p>
      <p className="draft-text">{v.text}</p>
      <div className="row draft-actions">
        <button onClick={use}>Comment box mein daalo</button>
        <button className="ghost" onClick={copy}>
          Copy
        </button>
        <span className="muted">{v.text.length} chars</span>
      </div>
      {status && <p className={`status ${status.ok ? "ok" : "error"}`}>{status.text}</p>}
      {v.why && <p className="muted">🎯 {v.why}</p>}
      {v.warnings.map((w) => (
        <p key={w} className="status error">
          ⚠️ {w}
        </p>
      ))}
      {v.sources.length > 0 && (
        <details className="sources">
          <summary className="muted">Source ({v.sources.length})</summary>
          <ul>
            {v.sources.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

export default function CommentTab() {
  const [post, setPost] = useState<CommentCapture | null>(null);
  const [saved, setSaved] = useState<SavedResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Session storage se post aur pichla result; naya ✨ dabe to nayi post apne aap aaye
  useEffect(() => {
    chrome.storage.session.get(["commentCapture", "commentResult"]).then((r) => {
      setPost((r.commentCapture as CommentCapture) ?? null);
      setSaved((r.commentResult as SavedResult) ?? null);
    });
    const onChange = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === "session" && changes.commentCapture) setPost((changes.commentCapture.newValue as CommentCapture) ?? null);
    };
    chrome.storage.onChanged.addListener(onChange);
    return () => chrome.storage.onChanged.removeListener(onChange);
  }, []);

  async function run() {
    if (!post) return;
    setBusy(true);
    setError("");
    try {
      const result = await draftComments(post, await getStoryBank());
      const next: SavedResult = { postId: post.postId, result };
      setSaved(next);
      await chrome.storage.session.set({ commentResult: next });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function clear() {
    await chrome.storage.session.remove(["commentCapture", "commentResult"]);
    setPost(null);
    setSaved(null);
    setError("");
  }

  if (!post) {
    return (
      <section className="tab">
        <h2>Comment</h2>
        <p className="muted">
          LinkedIn feed (ya search mein "Posts") par jis post par ✨ dikhe, use dabao. Post yahan aa jayegi.
        </p>
      </section>
    );
  }

  const result = saved?.postId === post.postId ? saved.result : null;

  return (
    <section className="tab">
      <h2>Comment</h2>
      <div className="card">
        <p>
          <strong>{post.author || "Post"}</strong>
        </p>
        <details>
          <summary className="muted">{post.text.slice(0, 140)}…</summary>
          <p className="draft-text">{post.text}</p>
        </details>
      </div>
      <div className="row">
        <button onClick={run} disabled={busy}>
          {busy ? "AI soch raha hai... (15-30 sec)" : result ? "Dobara banao" : "Comment banao"}
        </button>
        <button className="ghost" onClick={clear} disabled={busy}>
          Saaf karo
        </button>
      </div>
      {error && <p className="status error">❌ {error}</p>}

      {result?.skip && <p className="status info">🚫 Skill ki salah: is post par comment mat karo. {result.skip}</p>}
      {result && result.variants.length > 0 && (
        <>
          <p className="muted">Pehle reaction do, phir ek comment chuno. Post button tum khud dabana.</p>
          {result.variants.map((v, i) => (
            <VariantCard key={i} v={v} post={post} />
          ))}
        </>
      )}
    </section>
  );
}
