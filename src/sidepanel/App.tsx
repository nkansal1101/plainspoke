// Side panel: upar tabs, neeche jo tab chuna wo screen
import { useEffect, useState } from "react";
import CommentTab from "./components/CommentTab";
import InterviewTab from "./components/InterviewTab";
import MeriInfoTab from "./components/MeriInfoTab";
import ReplyTab from "./components/ReplyTab";
import Onboarding from "./components/Onboarding";
import UpdateBanner from "./components/UpdateBanner";
import ProfileTab from "./components/ProfileTab";
import SettingsTab from "./components/SettingsTab";

type TabId = "info" | "interview" | "profile" | "comment" | "reply" | "settings";

const TABS: { id: TabId; label: string }[] = [
  { id: "info", label: "My Info" },
  { id: "interview", label: "Interview" },
  { id: "profile", label: "Profile" },
  { id: "comment", label: "Comment" },
  { id: "reply", label: "Reply" },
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

  // Chuna hua tab tabs ki patti mein dikhta rahe (patti left-right scroll hoti hai)
  useEffect(() => {
    document.querySelector(".tab-btn.active")?.scrollIntoView({ inline: "nearest", block: "nearest" });
  }, [tab]);

  // LinkedIn par 💡/✨/↩️ dabe to background "panelTab" rakhta hai: us tab par jao, phir flag mita do.
  // (panel abhi khula ho ya pehle se khula ho, dono mein kaam kare)
  useEffect(() => {
    const go = (t: unknown) => {
      if (TABS.some((x) => x.id === t)) {
        choose(t as TabId);
        chrome.storage.session.remove("panelTab");
      }
    };
    chrome.storage.session.get("panelTab").then((r) => go(r.panelTab));
    const onChange = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === "session" && changes.panelTab?.newValue) go(changes.panelTab.newValue);
    };
    chrome.storage.onChanged.addListener(onChange);
    return () => chrome.storage.onChanged.removeListener(onChange);
  }, []);

  return (
    <main>
      <h1>
        Plainspoke <span className="muted subtitle">AI assistant for LinkedIn</span>
      </h1>
      <UpdateBanner />
      <Onboarding onGo={choose} />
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
      {tab === "profile" && <ProfileTab />}
      {tab === "comment" && <CommentTab />}
      {tab === "reply" && <ReplyTab />}
      {tab === "settings" && <SettingsTab />}
    </main>
  );
}
