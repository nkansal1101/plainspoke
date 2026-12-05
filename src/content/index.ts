// LinkedIn page ke andar chalne wali script.
// Profile page (linkedin.com/in/...) par neeche-right ek 💡 button dikhata hai.
// Click par page ka dikhne wala text padh ke background ko bhejta hai; baaki kaam side panel karta hai.
// Ye script kabhi kuch post nahi karta. Sirf ek jagah page chhoota hai: Comment tab ke "Comment box mein
// daalo" / "Reply box mein daalo" par Comment/Reply button dabake text daalta hai (feed.ts, comments.ts);
// Post button tum khud dabate ho.
import type { BgResponse } from "../shared/types";
import { every } from "./alive";
import { startComments } from "./comments";
import { startFeed } from "./feed";

startFeed(); // feed par ✨ (feed.ts)
startComments(); // comments par ↩️ (comments.ts)

const MAX_CHARS = 25_000;

// ---- 💡 button (Shadow DOM mein, taaki LinkedIn ki CSS se na takraye) ----
const host = document.createElement("div");
host.id = "li-assistant-host";
const shadow = host.attachShadow({ mode: "closed" });
shadow.innerHTML = `
  <style>
    button {
      position: fixed; right: 24px; bottom: 88px; z-index: 2147483647;
      width: 48px; height: 48px; border-radius: 50%; border: none; cursor: pointer;
      background: #0a66c2; color: #fff; font-size: 22px; line-height: 48px;
      box-shadow: 0 2px 10px rgba(0,0,0,.25);
    }
    button:disabled { opacity: .6; cursor: default; }
    .tip {
      position: fixed; right: 80px; bottom: 98px; z-index: 2147483647;
      background: #1d2226; color: #fff; font: 13px system-ui, sans-serif;
      padding: 6px 10px; border-radius: 6px; max-width: 260px; display: none;
    }
  </style>
  <div class="tip"></div>
  <button title="LinkedIn Assistant: profile suggestions">💡</button>
`;
const button = shadow.querySelector("button")!;
const tip = shadow.querySelector<HTMLDivElement>(".tip")!;

function showTip(text: string, ms = 4000) {
  tip.textContent = text;
  tip.style.display = "block";
  setTimeout(() => (tip.style.display = "none"), ms);
}

// ---- Profile page pehchanna (LinkedIn bina reload ke URL badalta hai, isliye har second check) ----
const isProfilePage = () => /^\/in\/[^/]+\/?$/.test(location.pathname);

function syncButton() {
  const onProfile = isProfilePage();
  if (onProfile && !host.isConnected) document.body.appendChild(host);
  if (!onProfile && host.isConnected) host.remove();
}
every(syncButton, 1000);

// ---- Page ka text padhna ----
// Page par kuch click NAHI karte (pehle "see more" click karne se Activity ki post khul jaati thi).
// About ka poora text page mein pehle se hota hai, bas CSS se chhota dikhta hai; innerText poora deta hai.
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

// LinkedIn Experience/Skills/Education tab tak load nahi karta jab tak scroll karke wahan na pahuncho.
// Isliye: dheere-dheere neeche tak scroll (sirf scroll, koi click nahi), phir wapas wahin jahan user tha.
// Naye LinkedIn design mein page window se nahi, andar ke ek box se scroll hota hai. Wo box dhundho.
function findScroller(): HTMLElement {
  let el: HTMLElement | null = document.querySelector("main");
  while (el) {
    const { overflowY } = getComputedStyle(el);
    if (/(auto|scroll)/.test(overflowY) && el.scrollHeight > el.clientHeight + 20) return el;
    el = el.parentElement;
  }
  return (document.scrollingElement as HTMLElement) ?? document.documentElement;
}

// Ek-ek screen neeche (seedha kood ne se beech ke hisse load nahi hote), phir wapas wahin
async function loadWholeProfile() {
  const box = findScroller();
  const start = box.scrollTop;
  for (let step = 0; step < 25; step++) {
    const before = box.scrollHeight;
    box.scrollTop += Math.max(300, box.clientHeight * 0.9);
    await wait(400);
    const atBottom = box.scrollTop + box.clientHeight >= box.scrollHeight - 5;
    if (atBottom && box.scrollHeight === before) break; // neeche pahunch gaye, aur kuch load nahi hua
  }
  box.scrollTop = start;
}

// Ye hisse profile sudhaarne ke kaam ke nahi (doosron ke naam, posts, ads): inhe hata do.
// Baaki sab rakho (About, Experience, Education, Projects, Skills, Recommendations...).
const SKIP_SECTIONS =
  /^(activity|people also viewed|people you may know|more profiles for you|you might like|interests|analytics|resources|suggested for you|causes|promoted|who your viewers also viewed|explore premium profiles|pages for you)\b/i;

const clean = (t: string) => t.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();

async function readProfileText(): Promise<string> {
  await loadWholeProfile();
  const main = (document.querySelector("main") ?? document.body) as HTMLElement;

  // Sirf sabse bahar wale <section> (andar wale dobara na gine jayein)
  const sections = [...main.querySelectorAll<HTMLElement>("section")].filter(
    (s) => !s.parentElement?.closest("section"),
  );
  if (sections.length < 2) return clean(main.innerText).slice(0, MAX_CHARS); // pehchaan fail: pura text

  const kept = sections.filter((s) => {
    const heading = s.querySelector("h2")?.innerText.trim().split("\n")[0] ?? "";
    return !SKIP_SECTIONS.test(heading);
  });
  return kept
    .map((s) => clean(s.innerText))
    .filter(Boolean)
    .join("\n\n")
    .slice(0, MAX_CHARS);
}

// ---- Click ----
// 1) Turant background ko batao: panel khole (Chrome sirf click ke turant baad kholne deta hai) ya band kare.
// 2) Panel khula to page padho (scroll ke saath, 2-4 sec) aur text alag message se bhejo.
button.addEventListener("click", async () => {
  button.disabled = true;
  const url = location.href.split("?")[0];
  try {
    const res: BgResponse = await chrome.runtime.sendMessage({ type: "profile-open", url });
    if (!res?.ok) {
      showTip(`❌ ${res?.error ?? "The extension did not respond"}`);
      return;
    }
    if (res.text !== "opened") return; // panel band kiya, padhna nahi

    const text = await readProfileText();
    const error = text.length < 200 ? "Couldn't read the profile text. Let the page finish loading, then click 💡 again." : "";
    await chrome.runtime.sendMessage({ type: "profile-capture", url, text: error ? "" : text, error });
  } catch {
    // Extension reload hua ho to purani script ka connection toot jaata hai
    showTip("The extension was updated. Refresh this page (Cmd/Ctrl+R), then click 💡.", 6000);
  } finally {
    button.disabled = false;
  }
});
