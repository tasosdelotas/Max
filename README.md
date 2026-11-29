<p align="center">
  <img src="max.jpeg" alt="Max" width="96" height="128">
</p>

<h1 align="center">Max</h1>
<p align="center">
  <strong>A little fluffy dog that lives in your tray. A local AI companion, entirely on your own machine.</strong><br>
  <em>Small. Light. And he's a friend.</em>
</p>

<p align="center">
  <img alt="Linux" src="https://img.shields.io/badge/Platform-Linux-2E9EFF?style=flat-square&logo=linux&logoColor=white" />
  <img alt="Local" src="https://img.shields.io/badge/Runs-100%25%20Locally-2ea44f?style=flat-square" />
  <img alt="License" src="https://img.shields.io/badge/License-MIT-6ee7b7?style=flat-square" />
</p>

<p align="center"><sub>🐧 <strong>Built for Linux</strong> — Ubuntu, Mint, Fedora, Arch, and friends.</sub></p>

Max is a tiny, warm companion who sits in your system tray like a little amber hologram dog.
Click him, a small window pops up above the clock, and you talk.
His mind and his memory of you — **all of him on your machine.**
No cloud, no accounts, no server, no separate model to carry.
Nothing about him phones home.

Not a tool, not a pipeline — a companion.
Just run Max, click the tray icon, and start talking.

> **Status:** Max is a young pup, but he's fully alive — tray, mini window, voice
> (Live STT-TTS) and mute all work. See [MAX-VISION.md](MAX-VISION.md) for the full plan.

---

## Why Max is different

Everything about Max points at one idea: **a small friend, right there in your tray.**

- **A companion, not a toolbox.** Max is for *everyone*, not power users. Warm, light, a little playful. He wants to sit beside you, not to be configured.
- **He lives in your tray.** No big app window. A little amber dog in the corner, a 5-item menu, and a tiny window above the clock when you want to talk.
- **His mind is 100% local.** Your chats, your memory, and Max himself never leave your machine — no cloud, no accounts, no sign-up. The only time anything goes out is when *you* ask him to look something up: that query goes to the web, just like a browser.
- **He's his own mind.** No model manager, no hunting for weights. You don't plug a brain into Max — Max *is* his own mind.
- **He remembers you.** A small, plain-text memory holds you — your name, where you live, what you like — so he knows you the moment you're back.
- **He's gentle by design.** Max reads, looks things up, and talks. He doesn't write, edit, delete, or run shell commands — the only file he ever writes is his own `memory.md`. He's a friend, not an admin.

---

## What Max can do

- 🐕 **Live in your tray** — a small amber dog icon. Left-click opens his mini window; right-click gives **About** and **Exit**.
- 💬 **Chat in a mini window** — a tiny window above the clock with the dog, chat bubbles, and a text box.
- 🧠 **Remember you** — tell him something about yourself and he keeps it across restarts.
- 🔎 **Look things up** — search the web and read pages, then answer you in his own words.
- 🎙️ **Talk** — Text-to-Speech and a continuous **Live** hands-free mode (tap 🎙️ and just talk). *(Voice uses your browser's built-in speech features, so Edge or Chrome works best.)*
- 📄 **Read files** — point him at a file and he'll read it. *(Read-only.)*
- ❓ **Help** — a small in-window guide that explains every button, the tray, his memory, and how to get help.

---

## Getting Max (2 minutes)

1. Download **`Max-linux-x64.AppImage`** — the [release](https://github.com/tasosdelotas/Max/releases) links straight to it (it lives on our own servers, next to Max's brain).
2. **Double-click it.** It installs Max into your home folder, drops a **Max icon on your desktop**, and shows a small "✓ Max is installed" dialog. That's it — no terminal, no FUSE, no AppImage runtime.
3. Click the **Max desktop icon** (or find **Max** in your app menu). The little amber dog appears in your system tray.

> 🧠 **First run:** Max's brain (a ~2.5 GB open-weights model) is downloaded automatically on first install, from our own servers — one time only. After that, everything is 100% on your machine.

> 🐧 **Max is built for Linux** (Ubuntu, Mint, Fedora, Arch, etc.).

**You need only:**

- A Linux computer (Ubuntu, Mint, Fedora, Arch, etc.).
- A modern browser — **Microsoft Edge** is recommended (best TTS voices), **Google Chrome** works too. Max picks one automatically.
- *(Optional)* A GPU with Vulkan support for faster replies. Without one, Max falls back to your CPU gracefully.

**That's it.** No Node.js, no npm, no pip, no docker — Max carries his own Node, his own llama.cpp, and his own mind.

> 💡 **Power users:** prefer the terminal? The installer is a plain bash script with its own payload — download the same file, extract the payload after the `__MAX_PAYLOAD_BELOW__` marker, and run `bash install.sh`. Same result, your way.
>
> 💡 **Troubleshooting:** if the installer won't run, right-click it → *Properties* → *Permissions* → *Allow executing files as program*, then double-click again.

---

## Talking to Max

1. Run Max — the little amber dog appears in your system tray.
2. Click the dog (or right-click → **Open**). A mini window pops up above the clock.
3. Say hello. **Tell Max your name — he'll remember.**
4. That's it. Talk to your friend.

### The tray icon

| Action | What it does |
|---|---|
| **Left-click** | Open or close the mini window above the clock. Closing the window does **not** end the chat — click again and you're right back where you left off. |
| **Right-click → About** | Opens the Max website. |
| **Right-click → Exit** | The only way to really stop Max. It closes him, clears the current chat, and frees his mind from memory. |

### The window buttons

| Button | What it does |
|---|---|
| 🔊 **Mute** | Turn Max's voice (TTS) on or off. |
| 🎙️ **Live** | Hands-free voice conversation — talk and he listens and replies out loud. |
| ❓ **Help** | A small in-window guide explaining everything. |
| ⚙️ **Settings** | Pick Max's voice (TTS) and the language he listens in (STT). |

### Keyboard (mini window)

| Keys | Action |
|---|---|
| `Enter` | Send the message |
| `Shift + Enter` | Add a new line |
| `Escape` | Close an open popup (Help, Settings) |

---

## Memory

Max keeps a small, plain-text memory (`memory.md`) of the basics — your name, where you live, your habits, what you like.

It's a **real file, and it's yours.** You can open it, read it, and edit it any time. Tell Max *"remember that I live in Rhodes"* and it's there next time, even after a fresh chat.

---

## Privacy & safety

- **100% local AI.** The model, your chats, and your memory never leave your PC. Two things can go out if you use them: a web search (when you ask him to look something up — that query goes to the web, like any browser), and voice — Live mode and speech use your *browser's* speech services (Edge/Chrome), which may send audio to the cloud; turn voice off for fully offline use.
- **Read-only.** Max reads files but never writes, edits, or deletes anything on your system — except his own `memory.md`. No shell, no `sudo`.
- **No network.** The server binds to `127.0.0.1` only — nothing about Max is reachable from outside your machine.
- **No accounts, no telemetry.** There's nothing to sign in to and nothing Max phones home.

---

## Uninstall

Run the uninstaller that came with your install:

```bash
bash ~/max/uninstall.sh
```

It stops Max, removes the app, the desktop icon, and the app-menu entry, and asks before deleting your data (chats, memory, models). To keep your chats and memory but remove the app, delete `~/max` selectively or just remove the desktop icon and the `~/max` app files — your `memory.md` is a plain text file you can keep.

---

## 👤 Made by Tasos Delotas

Max — one little dog, one friend, no cloud. Made for the people I used to be.

Licensed under the [MIT License](LICENSE).

---

<p align="center">
<small>
<em>
Max is fully on-device. Under the hood he carries his own mind —
<b><code>Max.gguf</code></b>, the open-weights Qwen3.5-4B (Q4_K_M),
run by a bundled llama.cpp engine —
no cloud, no external servers. If you'd like the internals:
<code>llama-backend.js</code> drives the bundled <code>llama-server</code>,
<code>agent.js</code> runs the conversation loop and tools,
<code>web.js</code> is a zero-dependency Node.js server, and
<code>max-tray.py</code> is the little tray dog.
Node.js and llama.cpp ship inside the same file.
</em>
</small>
</p>
