# Plainspoke privacy note

Plainspoke has no server and no account. The developer cannot see your data.

## What stays in your browser

Stored with Chrome's extension storage and IndexedDB, only on this device and Chrome profile:

- your AI provider settings, including your API key
- your Story Bank, CV text and interview chat
- your LinkedIn display name (to recognise your own posts and comments)
- the local matching model and the vectors it makes from your Story Bank
- the post, profile or thread you are currently drafting for (cleared when the browser closes)

Removing the extension deletes all of it.

## What is sent, and where

| Sent to | When | What |
|---|---|---|
| **The AI provider you choose** (OpenAI, Google Gemini, Hostinger, Portkey or your LiteLLM server) | Only when a feature runs: CV import, interview, profile suggestions, ✨ relevance check, comment and reply drafts | The text needed for that task: your Story Bank and CV text, and the LinkedIn profile, post or comments you are drafting for. Your API key goes only to that provider. |
| **Hugging Face** | Once, the first time ✨ runs | A download request for the open matching model. None of your data is sent. |
| **GitHub** | At most once a day, when you open the panel | A request for the latest Plainspoke version number, to show an update notice. None of your data is sent. |

The AI provider's own privacy policy applies to what you send it.

Plainspoke has no analytics, no tracking and no ads.

## What it does on LinkedIn

- It reads the text of LinkedIn pages you have open, in your browser, to find posts and comments.
- It only clicks something when you ask it to: "Insert into comment/reply box" opens that box and
  pastes the draft.
- It never posts, likes, sends messages or connects on your behalf. You press Post yourself.

## Permissions

| Permission | Why |
|---|---|
| Read LinkedIn pages | Show 💡 ✨ ↩️ and read the post, profile or comments you choose |
| Storage | Keep your settings and Story Bank in this browser |
| Side panel | The Plainspoke panel |
| Offscreen document | Run the matching model locally |
| OpenAI, Google, Hostinger, Portkey, Hugging Face | Talk to your chosen AI provider and download the model |
| Any site (optional) | Asked only when you add a LiteLLM server URL, and only for that one server |
