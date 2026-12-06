<p align="center"><img src="public/icons/icon128.png" width="96" alt="Plainspoke icon"></p>

# Plainspoke: AI Assistant for LinkedIn

Honest LinkedIn drafts that sound like you. Plainspoke helps you improve your profile, comment on
relevant posts and reply to comments, using only facts from your own Story Bank. It never posts for you.

> Plainspoke is an independent project. It is not affiliated with, endorsed by or sponsored by LinkedIn.

## What it does

| Where | What you get |
|---|---|
| **💡 Your profile** | A scorecard plus rewritten headline, About and experience bullets |
| **✨ Feed and search posts** | Marks posts worth your comment, then drafts 2-3 comments with a suggested reaction |
| **↩️ Comments** | Drafts replies to a comment, or to every open comment on your post at once |
| **My Info / Interview** | Builds your Story Bank from your CV and a short AI interview |

Every draft goes through a humanizer pass (removes AI-sounding phrasing) and a claim check (flags any
number or name that isn't in your Story Bank or on the page).

## Install (about 2 minutes)

1. **[⬇️ Download plainspoke.zip](https://github.com/nkansal1101/plainspoke/releases/latest/download/plainspoke.zip)** (always the latest version) and unzip it.
2. Open `chrome://extensions` in Chrome and turn on **Developer mode** (top right).
3. Click **Load unpacked** and pick the unzipped `plainspoke` folder.
4. Pin Plainspoke from the puzzle icon, then click it to open the side panel.

**Updating:** download the zip again from the same link, replace the files in the same folder, then click ↻ on
`chrome://extensions`. Your data stays, even if you use a different folder.

Chrome may sometimes ask whether to keep developer-mode extensions enabled. That is normal for
extensions installed this way.

## Set up

1. **Settings:** pick a provider, paste your API key and a model name, then press **Test**.
   - OpenAI: [get a key](https://platform.openai.com/api-keys)
   - Google Gemini: [get a key](https://aistudio.google.com/apikey)
   - Also supported: Hostinger AI Router, Portkey, and your own LiteLLM server
2. **My Info:** upload your CV (PDF). Review the Story Bank lines it creates.
3. **Interview (optional but recommended):** answer a few questions so drafts can use real stories,
   lessons and opinions, not just CV lines.

You pay your AI provider directly for the calls you make. A typical comment or reply costs a fraction
of a cent; the ✨ relevance check sends small batches of posts.

## Privacy

Short version: your data stays in your browser, and drafts are sent only to the AI provider you choose.
Full details in [PRIVACY.md](PRIVACY.md).

## Build from source

```bash
npm install
npm run build      # output in dist/
```

Then load `dist/` with **Load unpacked**.

## Credits

The writing logic uses the skill files from
the open [linkedin-skills](https://github.com/sergebulaev/linkedin-skills) project (MIT License),
included unchanged in `src/prompts/skills/` with their [license](src/prompts/skills/LICENSE).
Local matching uses [EmbeddingGemma](https://huggingface.co/onnx-community/embeddinggemma-300m-ONNX)
via [Transformers.js](https://github.com/huggingface/transformers.js).

## License

[Apache License 2.0](LICENSE) © 2026 Loopnest. See [NOTICE](NOTICE). The bundled linkedin-skills files keep their own MIT license.
