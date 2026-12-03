// Interview tab: AI ek-ek sawaal poochta hai, jawab se Story Bank ki lines suggest karta hai
import { useEffect, useRef, useState } from "react";
import { getInterview, getStoryBank, resetInterview, saveInterview, saveStoryBank } from "../../shared/storage";
import { SECTIONS } from "../../shared/types";
import type { Interview, InterviewTurn, StoryBank } from "../../shared/types";
import { nextTurn } from "../lib/interviewer";

const STOP_MESSAGE = "I want to stop the interview now. Give me the summary.";
const sectionLabel = (id: string) => SECTIONS.find((s) => s.id === id)?.label ?? id;

export default function InterviewTab() {
  const [iv, setIv] = useState<Interview | null>(null);
  const [bank, setBank] = useState<StoryBank | null>(null);
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => {
    Promise.all([getInterview(), getStoryBank()]).then(([i, b]) => {
      setIv(i);
      setBank(b);
    });
  }, []);

  // Naya message aaye to neeche scroll
  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth" });
  }, [iv?.turns.length, busy]);

  if (!iv || !bank) return <p className="muted">Load ho raha hai...</p>;

  const lastTurn = iv.turns[iv.turns.length - 1];
  const done = Boolean(iv.summary) || (lastTurn?.role === "assistant" && !lastTurn.text);

  async function update(next: Interview) {
    setIv(next);
    await saveInterview(next);
  }

  // Di gayi chat ke saath AI se agli turn lo
  async function ask(turns: InterviewTurn[]) {
    if (!bank) return;
    setBusy(true);
    setError("");
    try {
      const t = await nextTurn(bank, turns);
      const aiTurn: InterviewTurn = { role: "assistant", text: t.question, suggestions: t.suggestions };
      await update({ turns: [...turns, aiTurn], summary: t.question ? "" : t.summary || "Interview khatam." });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function send(text: string) {
    if (!iv || !text.trim() || busy) return;
    const turns: InterviewTurn[] = [...iv.turns, { role: "user", text: text.trim() }];
    await update({ ...iv, turns });
    setAnswer("");
    await ask(turns);
  }

  // Jodo / Chhodo
  async function decide(turnIdx: number, sugIdx: number, add: boolean) {
    if (!iv || !bank) return;
    const sug = iv.turns[turnIdx].suggestions![sugIdx];

    if (add) {
      const nextBank: StoryBank = {
        ...bank,
        sections: {
          ...bank.sections,
          [sug.section]: [
            ...bank.sections[sug.section],
            { id: crypto.randomUUID(), text: sug.text, source: "interview" },
          ],
        },
      };
      setBank(await saveStoryBank(nextBank));
    }

    const turns = iv.turns.map((t, i) =>
      i !== turnIdx
        ? t
        : {
            ...t,
            suggestions: t.suggestions!.map((s, j) =>
              j === sugIdx ? { ...s, status: add ? ("added" as const) : ("skipped" as const) } : s,
            ),
          },
    );
    await update({ ...iv, turns });
  }

  async function restart() {
    if (!confirm("Chat saaf ho jayegi (Story Bank waisi hi rahegi). Naya interview shuru karein?")) return;
    await resetInterview();
    setIv({ turns: [], summary: "" });
    setError("");
  }

  return (
    <section className="tab">
      <h2>Interview</h2>
      <p className="muted hint">
        AI ek-ek sawaal poochega aur tumhare jawab se Story Bank ki lines suggest karega. Sirf wahi judega
        jo tum "Jodo" karoge.
      </p>

      {iv.turns.length === 0 && !busy && <button onClick={() => ask([])}>Interview shuru karo</button>}

      <div className="chat">
        {iv.turns.map((t, ti) => (
          <div key={ti} className={`turn ${t.role}`}>
            {t.suggestions?.length ? (
              <div className="suggestions">
                <span className="muted">💾 Story Bank mein jodein?</span>
                {t.suggestions.map((s, si) => (
                  <div key={si} className={`suggestion ${s.status}`}>
                    <span>
                      <strong>{sectionLabel(s.section)}:</strong> {s.text}
                    </span>
                    {s.status === "pending" ? (
                      <span className="row">
                        <button onClick={() => decide(ti, si, true)}>Jodo</button>
                        <button className="secondary" onClick={() => decide(ti, si, false)}>
                          Chhodo
                        </button>
                      </span>
                    ) : (
                      <span className="muted">{s.status === "added" ? "✓ Juda" : "Chhoda"}</span>
                    )}
                  </div>
                ))}
              </div>
            ) : null}
            {t.text && (
              <p className="bubble">
                {t.role === "assistant" ? "🤖 " : "👤 "}
                {t.text}
              </p>
            )}
          </div>
        ))}

        {busy && <p className="muted">🤖 soch raha hai...</p>}
        {iv.summary && <p className="preview">📋 {iv.summary}</p>}
        {error && (
          <p className="status error">
            ❌ {error}{" "}
            <button className="ghost" onClick={() => ask(iv.turns)}>
              Dobara try
            </button>
          </p>
        )}
        <div ref={bottom} />
      </div>

      {iv.turns.length > 0 && !done && (
        <>
          <textarea
            rows={3}
            value={answer}
            placeholder="Jawab likho... (Enter = bhejo, Shift+Enter = nayi line)"
            disabled={busy}
            onChange={(e) => setAnswer(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send(answer);
              }
            }}
          />
          <div className="row">
            <button onClick={() => send(answer)} disabled={busy || !answer.trim()}>
              Bhejo
            </button>
            <button className="secondary" onClick={() => send(STOP_MESSAGE)} disabled={busy}>
              Interview khatam
            </button>
          </div>
        </>
      )}

      {iv.turns.length > 0 && (
        <button className="ghost" onClick={restart} disabled={busy}>
          Naya interview
        </button>
      )}
    </section>
  );
}
