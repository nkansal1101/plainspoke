// Story Bank dikhana aur edit karna. Ye sirf badlav batata hai (onChange);
// save karna upar wale component ka kaam hai. Step 3 mein Interviewer bhi ise use karega.
import { useState } from "react";
import { SECTIONS } from "../../shared/types";
import type { SectionId, StoryBank, StoryItem } from "../../shared/types";

const SOURCE_LABEL: Record<StoryItem["source"], string> = {
  cv: "CV",
  interview: "Interview",
  manual: "You",
};

interface Props {
  bank: StoryBank;
  onChange: (bank: StoryBank) => void;
}

export default function StoryBankEditor({ bank, onChange }: Props) {
  function setItems(section: SectionId, items: StoryItem[]) {
    onChange({ ...bank, sections: { ...bank.sections, [section]: items } });
  }

  return (
    <div className="bank">
      {SECTIONS.map((s) => (
        <Section
          key={s.id}
          label={s.label}
          hint={s.hint}
          items={bank.sections[s.id]}
          onItems={(items) => setItems(s.id, items)}
        />
      ))}
    </div>
  );
}

interface SectionProps {
  label: string;
  hint: string;
  items: StoryItem[];
  onItems: (items: StoryItem[]) => void;
}

function Section({ label, hint, items, onItems }: SectionProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [newText, setNewText] = useState("");

  function startEdit(item: StoryItem) {
    setEditingId(item.id);
    setDraft(item.text);
  }

  function saveEdit() {
    const text = draft.trim();
    if (editingId && text) {
      // Text badla to line "manual" ban jaati hai, taaki nayi CV aane par na mite
      onItems(
        items.map((i) => (i.id === editingId && i.text !== text ? { ...i, text, source: "manual" } : i)),
      );
    }
    setEditingId(null);
  }

  function remove(id: string) {
    onItems(items.filter((i) => i.id !== id));
  }

  function add() {
    const text = newText.trim();
    if (!text) return;
    onItems([...items, { id: crypto.randomUUID(), text, source: "manual" }]);
    setNewText("");
  }

  return (
    <details open={items.length > 0}>
      <summary>
        {label} ({items.length}) {items.length === 0 && "⚠️"}
      </summary>
      <p className="muted hint">{hint}</p>

      <ul className="items">
        {items.map((item) => (
          <li key={item.id} className="item">
            {editingId === item.id ? (
              <input
                autoFocus
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") saveEdit();
                  if (e.key === "Escape") setEditingId(null);
                }}
                onBlur={saveEdit}
              />
            ) : (
              <span className="text">{item.text}</span>
            )}
            <span className={`tag ${item.source}`}>{SOURCE_LABEL[item.source]}</span>
            <button className="icon" title="Edit" aria-label="Edit" onClick={() => startEdit(item)}>
              ✏️
            </button>
            <button className="icon" title="Delete" aria-label="Delete" onClick={() => remove(item.id)}>
              🗑️
            </button>
          </li>
        ))}
      </ul>

      <input
        placeholder="+ Add a line, then press Enter"
        value={newText}
        onChange={(e) => setNewText(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && add()}
      />
    </details>
  );
}
