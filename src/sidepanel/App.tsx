// Side panel: upar tabs, neeche jo tab chuna wo screen
import { useState } from "react";
import InterviewTab from "./components/InterviewTab";
import MeriInfoTab from "./components/MeriInfoTab";
import SettingsTab from "./components/SettingsTab";

type TabId = "info" | "interview" | "settings";

const TABS: { id: TabId; label: string }[] = [
  { id: "info", label: "Meri Info" },
  { id: "interview", label: "Interview" },
  { id: "settings", label: "Settings" },
];

// Aakhri chuna hua tab yaad rakhna (sirf suvidha; na mile to "info")
function loadTab(): TabId {
  try {
    const t = localStorage.getItem("tab");
    return TABS.some((x) => x.id === t) ? (t as TabId) : "info";
  } catch {
    return "info";
  }
}

export default function App() {
  const [tab, setTab] = useState<TabId>(loadTab);

  function choose(t: TabId) {
    setTab(t);
    try {
      localStorage.setItem("tab", t);
    } catch {
      // storage band ho to bhi chalta rahe
    }
  }

  return (
    <main>
      <h1>LinkedIn Assistant</h1>
      <nav className="tabs">
        {TABS.map((t) => (
          <button
            key={t.id}
            className={tab === t.id ? "tab-btn active" : "tab-btn"}
            onClick={() => choose(t.id)}
          >
            {t.label}
          </button>
        ))}
      </nav>
      {tab === "info" && <MeriInfoTab />}
      {tab === "interview" && <InterviewTab />}
      {tab === "settings" && <SettingsTab />}
    </main>
  );
}
