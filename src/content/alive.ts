// Extension reload/update ke baad LinkedIn tab mein purana script chalta rehta hai, par extension se
// baat nahi kar sakta ("Extension context invalidated"). Tab ye script khud ruk jaata hai aur apne buttons hata deta hai.
export function alive(): boolean {
  try {
    return !!chrome.runtime?.id;
  } catch {
    return false;
  }
}

const timers: ReturnType<typeof setInterval>[] = [];

function shutdown() {
  timers.forEach(clearInterval);
  timers.length = 0;
  document.querySelectorAll("#li-assistant-host, .lia-sparkle, .lia-reply, .lia-reply-all").forEach((e) => e.remove());
}

// setInterval jaisa, par extension na rahe to sab band
export function every(fn: () => void, ms: number) {
  const run = () => {
    if (!alive()) return shutdown();
    try {
      fn();
    } catch (e) {
      console.warn("[LIA]", e);
    }
  };
  run();
  timers.push(setInterval(run, ms));
}
