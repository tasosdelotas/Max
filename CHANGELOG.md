# Changelog

All notable changes to Max are documented in this file.

Max is a young project — the first entries are the fork + rename + the new face.

## [0.1.24] - 2026-11-29

### Changed
- **First install now fetches Max's brain automatically.** The GitHub release
  can't carry the 2.5 GB model (GitHub's per-asset cap is 2 GiB), so
  `install.sh` now downloads `Max.gguf` from `https://max.ismini.app/Max.gguf`
  when the source doesn't bundle one — exactly like Nio's recipe. Local dev
  installs (source folder with the model) are untouched. If the download
  fails, the installer says so clearly and tells you where to get the file.

## [0.1.23] - 2026-11-29

### Fixed
- **Scrollbar actually visible again (tasos caught it: "the scroll bar
  disappeared for good").** v0.1.22 used `scrollbar-width:none`, which means
  *no scrollbar at all* — the `::-webkit-scrollbar` rules never got to draw.
  Now: `scrollbar-width:thin` + `scrollbar-color` (the non-Webkit fallback)
  alongside the `::-webkit-scrollbar` rules, which in Chromium (Edge/Chrome —
  the only browsers Max runs in) replace the fat grey default with the slim
  5px rounded amber thumb. The bar is back, thin and pretty, in both scroll
  areas (chat + Help modal).

## [0.1.22] - 2026-11-29

### Removed
- **The 🍪 walk-time/idle nudge is gone (tasos's call).** It didn't fire in his
  real-world 5-minute test, and Max stays as minimal as possible. Removed fully —
  no dead code: the whole nudge block in `web.js` (idle timer, goodbye regex,
  `conversationIsOpen()`, `maybeNudge()`, the hidden internal-note turn, the
  `lastUserMessageAt` bookkeeping), the `nudgeIdleMinutes` key in `config.json`,
  and every "nudge" mention in README + MAX-VISION. (Nio still carries the
  working reference if it ever comes back.)

### Changed
- **The chat scrollbar is beautiful now (tasos: "fat, flat, ugly… full of
  corners… grey with white background").** The fat grey Chromium default is
  replaced with a slim 5px, fully rounded, amber-tinted thumb on a transparent
  track — it brightens on hover and while dragging. Applied to both scroll
  areas (the chat + the Help modal body). Pure CSS, works in every Chromium
  browser Max can run in (Edge/Chrome).

## [0.1.21] - 2026-11-29

### Removed
- **The 🎤 dictation mic button is gone for good (tasos's call).** It was confusing:
  you had to click it, speak, then close it and hit Enter — and if you didn't close it
  first, it kept transcribing on the fly and wrote unrelated things into the typing area.
  Users who want to talk to Max use the **🎙️ Live** button on top (hands-free voice
  conversation). Removed fully — no dead code: the button's HTML, its `.btn`/`.btn.mic`
  CSS, the `mic` element reference, its click listener, and its Help-modal row are all
  gone. The mic machinery itself (start/stopListening, recGen, micStopPromise) stays —
  **Live mode runs on it**.

## [0.1.20] - 2026-11-29

### Changed / Fixed
- **Avatar reverted INSIDE the bubble (tasos's call).** The "face outside the bubble"
  experiment (v0.1.16–0.1.19) caused two real-world bugs — the row kept rendering centered
  and, worse, **Max's reply bubbles stopped appearing** (TTS played, no text) — so it's
  fully reverted: the 22px face is back next to "MAX" inside every bubble, the old
  `.bubble`/`.bubble.max`/`.bubble.user` CSS is restored byte-for-byte, and `addBubble()`
  / `addMaxStreaming()` / `failTurn()` / the `token` handler are back to the proven
  pre-v0.1.16 code. No dead `.face`/`.bubble-body` CSS or JS left behind.

## [0.1.19] - 2026-11-29

### Fixed
- **Face + bubble pinned left (take 3 — the real one).** v0.1.17/0.1.18 failed because the
  base `.bubble` rule (same specificity, later in the sheet) still carried `max-width:82%`
  and overrode `.bubble.max`'s `max-width:100%` — the row stayed 82% wide and centered.
  The 82% cap is now removed from `.bubble` and lives only on `.bubble.user`, so Max's
  face+bubble rows are truly left-hugging. (Also fixed the missing-bubble symptom: the
  streaming reply now renders in `.bubble-body` correctly on every turn.)

## [0.1.18] - 2026-11-29

### Fixed
- **Face + bubble truly pinned left (take 2).** v0.1.17's `align-self:flex-start` was
  overridden by the base `.bubble` rule's `max-width:82%` (same specificity, later in the
  sheet), so the row was still 82% wide and sat in the middle. The max-specific rule now
  also sets `flex:0 0 auto` (row width = face + text only) and the 82% cap no longer
  applies to max rows — face + bubble hug the left edge, long replies wrap.

## [0.1.17] - 2026-11-29

### Fixed
- **Max's face + bubble pinned to the left edge.** After moving the avatar outside the
  bubble, the whole row stretched to full width and sat in the middle of the window.
  `.bubble.max` is now `align-self:flex-start` again and the bubble body no longer grows
  to fill the row (`flex:0 1 auto`), so face + bubble hug the left side like before —
  short replies stay short, long ones wrap.

## [0.1.16] - 2026-11-29

### Changed
- **Max's face moved outside his bubbles.** The avatar now sits **to the left of** each of
  his turn bubbles (not inside them) and grew 22 → **30 px**, so you can actually tell it's
  a dog's head. His name + text now live in a `.bubble-body` inside the bubble; the
  streaming dots and reply text target that body too. User bubbles are untouched.

## [0.1.15] - 2026-11-29

### Changed
- **Help modal: no more horizontal scrollbar.** Each row's title (🔊 Mute, Left-click,
  He's quiet, …) now sits **above** its description instead of beside it, so the slim
  modal fits everything in its width (option 1 — titles above text, tasos's preferred
  option).

## [0.1.14] - 2026-11-29

### Changed
- **Uninstall section simplified for newcomers.** The Help modal no longer tells users to
  type a terminal command or lists what gets removed / how to keep data — it just points
  them to the `uninstall.sh` file inside the `~/max` folder (double-click to run; it asks
  for confirmation itself).

## [0.1.13] - 2026-11-29

### Added
- **Uninstall instructions in the Help modal.** A new **Uninstall** section at the bottom of the
  ❓ guide tells the user exactly how to remove Max: `bash ~/max/uninstall.sh` (what it removes —
  app, desktop icon, app-menu entry, theme icons, and — after confirming — all data), how to keep
  your chats/memory (back up `~/max/memory.md` + `~/max/sessions.json` first, or delete the folder
  manually), and the note that voice/TTS settings live in the browser profile.

## [0.1.12] - 2026-11-29

### Changed
- **❓ Help button restyled + repositioned.** Now a proper **round amber `.ctl` button**
  (identical to Mute/Live/Settings — it previously used a separate square-ish style) and moved
  to the **right end** of the topbar. Topbar order is now **Mute · Live · Settings · Help**.
  Removed the now-dead `#settingsBtn` CSS override (the gear is a `.ctl` too — no dead code).

## [0.1.11] - 2026-11-29

### Added
- **❓ Help button + in-window guide.** A new button in the topbar (Mute · Live · **Help** ·
  Settings) opens a small, scrollable modal that explains everything to the user: the window
  buttons, the tray icon (left-click / right-click / Exit), how his memory works (and that he
  saves it quietly), and quick help for "he's quiet / slow / stuck". Closes via the ✕, the
  backdrop, or **Escape**. Same amber language as the rest of Max. (Borrowed from ismini's
  Help modal, re-sized for Max's 230px window.)
- **`install-max.sh`** — the **double-click installer** (ismini philosophy). A bash script with
  its own tar.gz payload appended after the `__MAX_PAYLOAD_BELOW__` marker: no FUSE, no AppImage
  runtime, works on any distro with bash+tar+gzip. On double-click it splits itself, extracts to
  a temp dir, runs the real `install.sh` (installs into `~/max` + desktop icon), shows ONE
  confirmation dialog, and cleans up. If a file manager extracts it instead of running it, the
  user gets a folder with `install.sh` — the manual path. Never worse.
- **`push-to-github.sh`** — the publisher (ismini recipe). GitHub repo = **source only** (never
  `node/`/`llama-cpp/`/`models/` — the 100 MiB hard limit). Release assets = `Max-linux-x64.AppImage`
  (double-click installer, ~190 MB) + `Max-linux-x64.zip` (power users, ~190 MB). The **model ships
  separately** (R2 / direct link) because the full payload (~2.9 GB) exceeds the 2 GiB per-asset
  cap. Fresh `upload_url`, delete-old-asset-first, `--data-binary`, verify-by-upload-response.

### Changed
- **`install.sh`** — two ismini-grade hardening upgrades: (1) **symlink-safe `$DEST`** (resolves
  `$HOME` symlinks so `bash ~/max/install.sh` can't take the copy branch and `rm -rf` its own
  install); (2) **source-integrity gate** — verifies the source has every file the app needs
  (module-load chain + bundled Node + the model) **before** deleting anything, so a partial source
  can't wipe a working install and then crash.
- **Topbar** — now 4 uniform 28px amber buttons (Mute · Live · Help · Settings); gap tightened to
  6px so all four fit in the locked 230px window without resizing it.
- **`BUILD.md`** — rewritten to the ismini-style recipe (the old FUSE/AppDir one-liner is dead).
- **`README.md`** — "Getting Max" now describes the double-click installer + desktop icon; the
  tray menu, window buttons, and uninstall sections updated to reality (no more "coming soon").

## [Unreleased] — v0.1 (pre-release)

### Added
- **Max the tray companion (Step 1 body).** A little fluffy dog that lives in the system
  tray (PyQt6 `QSystemTrayIcon`) with a 5-item menu: **Open / Live STT-TTS / Shhh-Mute /
  Sit-Idle / Exit**. Left-clicking the dog (or **Open**) pops up a mini window above the
  clock (bottom-right). **Open + Exit are functional; the other three are stubs for now.**
- **`web/max.html`** — the mini window: the dog, chat bubbles, a text input, and a 🎤 button.
  Self-contained (own CSS/JS, no imports). Voice + full AI wiring land in the next step.
- **`max` launcher** (bash) — starts the resident Node server on **8793** (auto-exit off via
  `MAX_NO_AUTOEXIT=1`, so the server stays alive while the tray lives) and launches the tray.
- **`max-tray.py`** — the PyQt6 tray dog + menu.
- **`max.jpeg`** — Max's photo avatar (the fluffy dog). Shown in the mini window, tinted amber
  with a hologram glow + bob animation. Served at `/max.jpeg`.
- **`max.png`** — transparent master icon (white background knocked out), 512px-tall. The
  single source for the app icon / favicon / taskbar set. Served at `/max.png`.
- **`web/max-tray-icon.png`** — the 64×64 tray glyph, generated from `max.png`.

### Changed
- **Renamed Nio → Max everywhere** (the fork was built from Nio's skeleton). Every `Nio` name
  became `Max` across `web.js`, `agent.js`, `llama-backend.js`, `sessions.js`, `user-memory.js`,
  `package.json`, `.gitignore`, `system-prompt.md`, `install.sh`, `uninstall.sh`, `AppRun`,
  `max.desktop`, `max` launcher, `README.md`, and `BUILD.md`. The model is now `models/Max.gguf`.
  A repo-wide grep for `nio`/`NIO_`/`~/Nio` returns **zero** hits (only intentional sibling-port
  cross-references remain, and those are reworded to be name-free).
- **Ports** — web **8793**, llama **8093** (`config.json`), distinct from ismini (8787/8080) and
  Nio (8791/8091) so all three agents can run at once.
- **Data dir** — Max's home is `~/max` (via `MAX_HOME`), with its own `memory.md` + `models/`.

### Removed (trim)
- **The old full Nio WebUI** — deleted `web/index.html` and its legacy assets (`blue.jpg`,
  `nio-avatar.png`, `nio.gif`, `welcome.gif`, `manifest.webmanifest`). The `/` route now
  **302-redirects to `/max`**. The shared backend API (`/send`, `/events`, `/state`,
  `/transcript`, `/new`, `/pause`, `/api/*`, `/live-tts.js`, `/max.png`, `/max.jpeg`) is kept.
- **The CSS-drawn dog** in `max.html` (the gradient `.body`/`.head`/`.ear`/`.eye`/`.tail`/etc.
  divs) — replaced by the real `max.jpeg` photo. No dead CSS left behind.

### Added (voice + controls, wired to the existing backend)
- **Max can now talk back.** `web/max.html` is wired to the backend: text input → `/send`,
  replies stream back over `/events` (SSE: `token` → `done`) into the chat bubbles. Reuses the
  same proven backend ismini/Nio use — no new server code.
- **🔇 Mute button** (top-left of the window) — toggles Max's TTS voice on/off.
- **🎙️ Live button** (top-right) — continuous hands-free voice conversation (STT + TTS).
- **⚙️ Settings** — TTS voice picker + STT language picker (same list as ismini/Nio), saved to
  `localStorage`. Defaults to a female English voice on a fresh install.
- **🎤 Mic** — voice dictation into the input box (browser `SpeechRecognition`).
- **Tray menu trimmed to two entries:** **About** (opens https://ismini.app) and **Exit**.
  The old Open / Live / Shhh-Mute / Sit-Idle entries are gone — those now live as buttons in the
  window. Left-clicking the tray dog still toggles the window (open/close, session preserved).

### Fixed
- **Live mode never sent the voice, then echoed Max's own voice back.** Two bugs
  in one: the transcript was never sent to the model, and the first loop fix kept
  the mic open continuously, so Max's TTS was picked up by his own mic and fed
  straight back into the model — an endless echo. `web/max.html` now runs the
  **exact proven live loop Nio/ismini use**, ported verbatim:
  - a silence watcher auto-sends the transcript after **900 ms of quiet** (VAD);
  - on send, the mic is **closed first** (`stopListening()` before `sendTurn()`);
  - the `done` handler waits on a **`micStopPromise`** so Max only starts talking
    once the mic is *truly* closed (a generation counter, `recGen`, makes sure a
    stopped recognizer's late callbacks can't resurrect it);
  - when the voice finishes, the mic reopens only after a **3000 ms settle delay**
    (`SPEAKER_SETTLE_MS`), then drops the next **1.5 s** of audio (`DISCARD_MS`)
    so the tail of Max's own voice is never transcribed;
  - `speak()` now wraps **`speakRobust()`** (Nio's recipe: cancel → 60 ms → speak →
    250 ms start-check → retry ×3) so a Chromium-dropped utterance can't leave Max
    mute mid-conversation; its `onDone` fires exactly once and drives the mic reopen.
  **Esc** exits Live mode.
- **Reopening the window lost the conversation.** The server is resident
  (`MAX_NO_AUTOEXIT=1`) and keeps the session alive across window closes — but
  the front-end never asked for it. A fresh window started with only the
  hardcoded "Woof!" bubble, so the chat *looked* empty even though the session
  was safe on the server. Ported Nio's `resync()` recipe: on the SSE `hello`,
  if the server reports messages, fetch `/transcript` and redraw the chat —
  closing the window (X) and reopening it (tray click) now restores the whole
  conversation. (If Live mode was on, it's turned off first — no resync into
  a live mic.)
- **Exit left half the dog behind — and the session contract was fuzzy.**
  The lifecycle is now explicit and matches the user's contract exactly:
  - *Window X* → window closes, **server stays resident**, session survives.
    Tray click reopens the window and `resync()` restores the conversation.
    (The model stays loaded "for no one" only until the next tray click —
    that's the point of a tray companion.)
  - *Tray → Exit* → **full reset**: close the window → SIGTERM the server
    (graceful shutdown stops the llama-server child, freeing the model from
    RAM) → **wipe `sessions.json`** → quit the tray. Reopening Max from the
    desktop icon now starts a **truly fresh** session — the old conversation
    is gone from disk, not just hidden.
  - While in there: `kill_server()` sends **SIGTERM** (not a raw kill — a raw
    kill would orphan the llama-server and the model would stay in RAM). The
    launcher's PID file holds the `setsid` wrapper's PID, not the node
    process's PID (setsid forks) — so the old `_pid_is_max()` check was
    looking at the wrong process and never killing the server. Now
    `kill_server()` scans `/proc` for the **actual node process** (cmdline
    has `web.js` + cwd is this app dir) and SIGTERMs it. A 1 s pause after
    the SIGTERM lets the server finish its graceful shutdown (and its final
    `saveActive()` write) before the session file is wiped — no race.
- **Tray → Exit still left the server running (second fix).** The first
  `/proc` scan had two silent failures: it matched the substring `web.js`
  anywhere in a process's cmdline blob (so it could lock onto the wrong
  process — or none), and it compared the raw `MAX_APP_DIR` env value against
  `/proc/<pid>/cwd`, which is the *resolved* path — a mismatch whenever the
  path contains symlinks (e.g. AppImage runs), so the real server was never
  found and nothing was killed. Now: `APP_DIR` is resolved at startup, the
  scan compares individual argv entries (`web.js` or `*/web.js`), and the cwd
  is resolved on both sides. `kill_server()` also **verifies the server died**
  (polls up to 2 s, then SIGKILL as a last resort) and logs to stderr what it
  did — so a future regression is visible, not silent. Verified end-to-end:
  live server found, SIGTERM'd, port freed, llama-server child stopped, model
  unloaded from RAM, pid file gone.
- **Taskbar-hiding attempt — reverted by design (2026-11-28).** Tasos wanted
  Max to live in the tray only (no taskbar button). We tried setting
  `_NET_WM_STATE_SKIP_TASKBAR` + `SKIP_PAGER` (and later the `UTILITY` window
  type) on the Chromium app-mode window via python3-xlib. The properties were
  set correctly, but **KWin Wayland (managing XWayland windows) still showed
  the taskbar button** — it doesn't honor the hide the way pure-X11 WMs do.
  Rather than fight a compositor-specific quirk and risk a bug magnet across
  Wayland/X11 distros, tasos decided: **let each distro/WM decide about the
  taskbar icon; the tray icon is the anchor and must work everywhere.** The
  taskbar-hiding code was removed (no dead code left). The mini window is a
  normal app-mode window again — on some WMs it shows a taskbar button, on
  others it doesn't; the tray dog is always there and is the primary
  interface.
- **Mute button was one click behind.** Two bugs in one: the button's HTML
  started in the muted look (`🔇` + `off` class) while the JS state started
  **unmuted** (`ttsOn = true`) — so a fresh install showed "muted" while Max was
  actually talking. And the click handler passed the *current* state to
  `setMute()` instead of the *next* one, so every click landed one step behind
  (first click "did nothing", second click fixed it). The button now starts in
  the unmuted look to match the state, and a click flips to `!ttsOn` — icon and
  voice always agree, every click counts.
- **Max read his emoji out loud.** TTS now runs the reply through `textForSpeech()`
  first: emoji, pictographs, dingbats, flags, ZWJ/variation-selector glue are stripped
  (and the gaps they leave collapsed) before `speechSynthesis` gets the text. The chat
  bubbles keep the emoji — only the spoken text is cleaned. A reply that is nothing but
  emoji is simply not spoken.
- **Typing area hid long text.** The input was a single-line `<input>` — long
  messages scrolled and disappeared. It's now an auto-growing `<textarea>` —
  ismini's proven `autosize()` recipe: height = min(scrollHeight, 140 px),
  re-fitted on the `input` event, after **every programmatic value set**
  (dictation, live auto-send, clear-after-send, mic resume), on window resize,
  and once after fonts load. The ➤/🎤 buttons stay on the input's first line
  as it grows. **Enter sends, Shift+Enter adds a newline.**
- **⚠️ REGRESSION I introduced, then fixed — "dots forever" (2026-11-28).**
  The first auto-grow revision wrapped the textarea's `value` in an
  `Object.defineProperty` getter/setter. The setter called the native
  prototype setter **without the element as `this`** → `Uncaught TypeError:
  Illegal invocation` at page load (line 507). Because the whole UI is one
  ES module, that single error **aborted the script before the EventSource
  wiring ran** — the page loaded, the bubble appeared, but no reply could
  ever arrive: three blinking dots, forever, with a perfectly healthy server.
  (This masqueraded as a cache/zombie/install problem for hours — the
  console error was the smoking gun.) Fix: the wrapper is **gone**; the box
  now uses ismini's plain recipe — `autoGrow()` called directly after each
  `input.value = ...`. Verified end-to-end: `hi` → full streamed reply,
  zero `defineProperty` left in the served page.
- **Stale page after updates (the "fix never appeared" bug).** Chromium's
  `--app` windows cache the page aggressively, so after re-installing, the OLD
  `max.html` could keep being served from the `~/.max-browser` profile cache
  even though the server sends `no-cache`. The tray now opens the window with a
  **version-stamped URL** (`/max?v=0.1.0`, `APP_VER` in `max-tray.py`, kept in
  sync with `package.json`) — a new install always busts the cache and loads
  the fresh page. `package.json` now carries a real `version` field (0.1.0).
- **"Max's model engine stopped" on a clean install.** The backend only looked for the model
  in `~/max/models`, but the `max` launcher never copies the model there (only the AppImage
  does, on first run) — so a folder install (install.sh / git clone) booted with an empty
  model list and every "hi" died with a 409. `llama-backend.js` now scans **two** model roots
  in priority order: `~/max/models` first (the AppImage's permanent brain, survives updates),
  then `<app>/models` (the folder the app runs from — the source folder in dev). A clean
  install now finds `models/Max.gguf` out of the box. Verified end-to-end: model loads from
  the source folder, `/send` returns 202, and a real turn streams back.

### Fixed
- **Old avatar kept showing after a swap (the 1-year image cache).** The
  `/max-avatar.png` route sent `cache-control: public, max-age=31536000`, so
  Chromium's app-mode window cached the FIRST avatar for a year — after tasos
  swapped in the new face (v0.1.8), the window still showed the old one, even
  though the file on disk was new. The `?v=` stamp only busts the PAGE cache,
  not the image URL. Fix: the route now sends **`no-cache`** (the avatar is a
  face that gets swapped; revalidating a 1 MB local image is free). For this
  one-time fix, `~/.max-browser` (the throwaway profile cache) was cleared —
  sessions live on the server, not in the profile. Cache-buster bumped to
  `?v=0.1.9`.

### Changed (look & feel)
- **Window slimmed again: 260 → 230 px (2026-11-28, tasos's call).** Tasos:
  "make the window slimer." Fourth round of slimming: `WIN_W` in `max-tray.py`
  went 380 → 340 → 300 → 260 → **230**; the page's `max-width` in
  `web/max.html` went 340 → 300 → 260 → 220 → **190 px** (topbar, chat and
  input bar all use it), side padding trimmed 12→10 px to match. Height stays
  520 px. Cache-buster bumped to `?v=0.1.10`.
- **Bubble avatar: swapped to the new head portrait (2026-11-28, tasos's call).**
  Tasos sent a new photo (`max3.jpeg` — a 1024×1024 circular head portrait of
  Max on white). The white background was made **transparent** (feathered
  25→45 threshold on the color distance, pure-PIL, no numpy) and the result
  replaced `web/max-avatar.png` (now 1024×1024, ~1.2 MB). The page CSS is
  unchanged — the 22px round avatar in every max bubble now shows the new
  face. The old head-crop of `max.jpeg` is gone (replaced, not kept — no
  dead assets). Cache-buster bumped to `?v=0.1.8`.
- **Bubble avatar: head-only crop, a little bigger (2026-11-28, tasos's call).**
  Tasos: "make a nicer avatar for max's turn bubble, with only his head and a
  little bigger." New asset **`web/max-avatar.png`** — a 400×400 head-only
  crop of `max.jpeg` (top of the fur to just below the nose, centered on his
  face) with a **circular transparent mask** (soft 3px feathered edge), saved
  at 96px. Served at **`/max-avatar.png`** (new route in `web.js`, 1-year
  cache). The bubble avatar now points at it (both the hardcoded "Woof!" bubble
  and `addBubble()`), and the CSS shrank the `object-position` fiddling — the
  crop is already head-framed — and grew the avatar **16px → 22px**. The full
  `max.jpeg` is untouched (still the source photo, still served at
  `/max.jpeg`). Cache-buster bumped to `?v=0.1.7`.
- **Send button removed, mic button shrunk (2026-11-28, tasos's call).**
  Tasos: "make the send and the voice dictation buttons smaller — or better
  remove the send button. Everybody knows that can send with enter." The ➤
  send button is **gone** (HTML, JS listener, no dead code) — **Enter sends,
  Shift+Enter adds a newline**, and the input placeholder now says
  "Say something to Max… (Enter sends)" so first-time users see it. The 🎤
  mic button shrank 40×40 → **32×32** (font 18→14 px) to match the slimmer
  window. Cache-buster bumped to `?v=0.1.6`.
- **Window slimmed 380 → 340 → 300 → 260 px (2026-11-28, tasos's call).** The
  mini window was a touch wide for a voice-first companion. Three rounds of
  slimming: `WIN_W` in `max-tray.py` went 380 → 340 → 300 → **260**, and the
  page's `max-width` in `web/max.html` went 340 → 300 → 260 → **220 px**
  (topbar, chat and input bar all use it), with the side padding trimmed
  14→12 px to match. Height stays 520 px. Cache-buster bumped to `?v=0.1.5`.
- **Slim topbar + the dog got a face, not a body (2026-11-28, tasos's call).**
  The topbar was eating vertical space and the standing dog photo read as
  "an alien body". Now: topbar padding slimmed (4px→2px), all three buttons
  (🔊 Mute · 🎙️ Live · ⚙️ Settings) shrunk 38×38 → **28×28** (font 17→13px),
  and the topbar dog is **gone** (no dead CSS/HTML left). Max's face now lives
  where a face belongs: a **16px round avatar next to "MAX" in every one of
  his bubbles** (`object-position: center 20%` crops to his head, not his
  paws). User bubbles stay text-only. The ⚙️ Settings button was also
  recolored from its odd blue to the **same amber** as Mute/Live — the topbar
  row is now one uniform color. Cache-buster bumped to `?v=0.1.2` so the new
  face + color reach open installs.
- **Avatar shrunk + raised.** The dog took a third of the mini window; the
  stage is now 64×70 (was 100×110), the dog 56×66 (was 84×100), and the top
  margin is gone — Max now sits right under the control bar, almost touching
  the top of the window. Original colors, no tint, no glow (unchanged).
- **Gear button aligned with Mute/Live.** The ⚙️ was absolutely positioned at
  `top:46px`, a full ~34px below the Mute/Live line. It now lives **inside the
  topbar** (same flex row: Mute left · spacer · Live · gear right), so it can
  never drift out of the horizontal line again. The settings popup anchors
  just below the topbar's right edge. A 10px gap between the topbar buttons
  keeps Live and the gear from sticking together.
- **Avatar moved INTO the topbar + gear sized to match.** The dog was still
  sitting below the buttons, eating chat space. It now lives **inside the
  topbar row itself** — between Mute and Live — so the topbar is: Mute · 🐕
  · Live · ⚙️. The stage is compact (48×44), the dog is 40×44, aligned to
  the bottom of the stage so it sits at the same level as the buttons. The
  chat area starts immediately below the topbar — no dog eating chat space.
  The gear button was 30×30 while Mute/Live are 38×38 — it's now 38×38
  (font 17px) so the topbar row is uniform.

### Notes
- **Brain:** currently runs on the Nio-class 4B model (`models/Max.gguf`, Qwen3.5-4B Q4_K_M).
  Max's own brain is a later decision. The model is picked from `~/max/models` (AppImage)
  or the app's own `models/` folder (folder install) — no manual copying needed.
- **Status:** tray + mini window + the dog + voice (TTS/STT/Live) + settings are done and
  smoke-tested. The 🍪 walk-time nudge and the AppImage build are next. See `MAX-VISION.md`.
- **Not yet pushed** — source only, per tasos's rule (no push until he says go).
