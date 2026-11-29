#!/usr/bin/env python3
"""
max-tray.py — Max system-tray companion (Step 1: the body, no AI yet).

A PyQt6 QSystemTrayIcon with a 5-entry menu:
  Open        -> spawn the Chrome app-mode mini window (bottom-right, above the clock)
  Live STT-TTS-> stub (voice comes in a later step)
  Shhh-Mute   -> stub
  Sit-Idle    -> stub
  Exit        -> kill the Max server + quit the tray

PyQt6 is the only tray option verified to work on Tasos's KDE/Wayland box.
The mini window is a Chromium app-mode window pointed at http://127.0.0.1:PORT/max.
"""
import os
import sys
import shutil
import subprocess
import time
import webbrowser
from pathlib import Path

from PyQt6.QtCore import Qt
from PyQt6.QtGui import QIcon, QAction
from PyQt6.QtWidgets import QApplication, QSystemTrayIcon, QMenu

# ── Config ───────────────────────────────────────────────────────────────────
PORT = int(os.environ.get("MAX_PORT", "8793"))
# The launcher exports MAX_APP_DIR="$(pwd)" — a RELATIVE-looking absolute path
# that may contain symlink components (e.g. /tmp/max.AppImage-xxx/...). The
# node server's /proc/<pid>/cwd is the RESOLVED path, so every comparison must
# resolve symlinks on BOTH sides. (Old bug: APP_DIR was used raw, the cwd
# check never matched, Exit found no PID and killed nothing.)
APP_DIR = Path(os.environ.get("MAX_APP_DIR", str(Path(__file__).resolve().parent))).resolve()
PROFILE_DIR = Path(os.environ.get("MAX_BROWSER_PROFILE", str(Path.home() / ".max-browser")))
URL = f"http://127.0.0.1:{PORT}/max"

# Cache-buster for the mini-window page: Chromium's --app windows aggressively
# cache the page, so after an update the OLD max.html can keep being served
# from the profile cache (the server sends no-cache, but the app window still
# hits the cache). A version stamp in the URL forces a fresh fetch on every
# install — same trick as ismini's version-stamped favicon/profile reset.
# Keep in sync with the "version" in package.json (bump both on release).
APP_VER = "0.1.24"
ICON_PATH = APP_DIR / "web" / "max-tray-icon.png"

# Mini-window size (small, voice-first companion).
WIN_W = 230
WIN_H = 520


def pick_browser():
    for cmd in ("microsoft-edge", "microsoft-edge-stable", "google-chrome",
                "google-chrome-stable", "brave-browser", "chromium", "chromium-browser"):
        p = shutil.which(cmd)
        if p:
            return p
    return None


def screen_size():
    """Return (w, h) of the primary screen via xrandr, else (0, 0)."""
    if shutil.which("xrandr"):
        try:
            out = subprocess.check_output(
                ["xrandr", "--display", os.environ.get("DISPLAY", ":0")],
                stderr=subprocess.DEVNULL, text=True)
            for line in out.splitlines():
                if "current" in line:
                    nums = [int(n) for n in line.split("current")[1].split(",")[0].split("x")]
                    if len(nums) >= 2:
                        return nums[0], nums[1]
        except Exception:
            pass
    return 0, 0


# The single mini-window process (None when closed). We track it so a second
# tray click CLOSES it instead of spawning a duplicate. The Node server stays
# resident (MAX_NO_AUTOEXIT=1), so closing the window never loses the session.
_mini_proc = None


def _spawn_mini_window():
    """Open the mini window and remember the process handle."""
    browser = pick_browser()
    if not browser:
        return None
    PROFILE_DIR.mkdir(parents=True, exist_ok=True)

    sw, sh = screen_size()
    if sw and sh:
        # Bottom-right, above the taskbar (~48px). Leave a small margin.
        x = max(0, sw - WIN_W - 16)
        y = max(0, sh - WIN_H - 64)
    else:
        x, y = 0, 0

    ozone = []
    if os.environ.get("DISPLAY"):
        ozone = ["--ozone-platform=x11"]

    cmd = [
        browser,
        f"--user-data-dir={PROFILE_DIR}",
        f"--app={URL}?v={APP_VER}",
        "--no-first-run",
        "--no-default-browser-check",
        "--no-service-autorun",
        "--disable-features=Translate,MediaRouter",
        "--class=max",
        f"--app-icon={ICON_PATH}",
        *ozone,
        f"--window-size={WIN_W},{WIN_H}",
        f"--window-position={x},{y}",
    ]
    return subprocess.Popen(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def _mini_window_alive():
    """True when the mini window we spawned is still running."""
    return _mini_proc is not None and _mini_proc.poll() is None


def _close_mini_window():
    """Close the mini window (best-effort). Session is safe — server is resident."""
    global _mini_proc
    if _mini_proc is None:
        return
    try:
        _mini_proc.terminate()
    except Exception:
        pass
    try:
        _mini_proc.wait(timeout=3)
    except Exception:
        try:
            _mini_proc.kill()
        except Exception:
            pass
    _mini_proc = None


def toggle_mini_window():
    """Tray click: open the window if closed, close it if open (no duplicates).

    The user can also close the window by hand (the X on its title bar); that
    exits the browser process, so a dead handle means "closed" — the next click
    opens a fresh one.
    """
    global _mini_proc
    if _mini_window_alive():
        _close_mini_window()
    else:
        _mini_proc = _spawn_mini_window()


def _pid_alive(pid):
    """True when the PID still exists (EPERM counts as alive — it's just not ours)."""
    try:
        os.kill(pid, 0)
        return True
    except ProcessLookupError:
        return False
    except Exception:
        return True


def _find_max_server_pid():
    """Find the actual node process running Max's web.js from THIS app dir.

    The launcher's PID file holds the `setsid` wrapper's PID, not the node
    process's PID (setsid forks). So we scan /proc for a process whose argv
    contains a `web.js` argument AND whose cwd is this app dir. Returns the
    PID or None.

    Two old failure modes, both fixed here:
      1. `b"web.js" in cmdline` tested the WHOLE byte blob — any process whose
         cmdline merely CONTAINED the substring "web.js" (a shell running a
         debug command, an editor, even this tray's own parent) matched.
         Now we compare individual NUL-separated argv entries.
      2. The cwd comparison used the raw MAX_APP_DIR env value, but /proc's
         cwd is the resolved path — mismatched on AppImage runs (and anywhere
         the path has symlinks). Now both sides are resolved.
    """
    app_dir = str(APP_DIR)
    for pid_dir in Path("/proc").iterdir():
        if not pid_dir.name.isdigit():
            continue
        try:
            argv = (pid_dir / "cmdline").read_bytes().split(b"\0")
            if not any(a == b"web.js" or a.endswith(b"/web.js") for a in argv):
                continue
            cwd = os.path.realpath(os.readlink(str(pid_dir / "cwd")))
            if cwd == app_dir:
                return int(pid_dir.name)
        except Exception:
            continue
    return None


def kill_server():
    """Kill the Max node server (best-effort) before the tray quits.

    SIGTERM, not SIGKILL: web.js has a gracefulShutdown handler that stops the
    llama-server child FIRST — a raw kill would orphan the llama-server and the
    model would stay loaded in RAM (the exact bug this fixes).

    The launcher's PID file holds the `setsid` wrapper's PID, not the node
    process's PID (setsid forks). So we scan /proc for the actual node
    process (cmdline has `web.js` + cwd is this app dir) and SIGTERM it.

    Also wipes sessions.json: Exit = a FULL reset. If the old session file
    survived, the next launch's SessionStore would load it and restore the
    old conversation — but the user's contract is "Exit → reopen from the
    desktop icon = a FRESH session." (Closing the window by X does NOT wipe
    the session — that path keeps the server resident and the conversation
    alive for the next tray click.)
    """
    import time
    pid = _find_max_server_pid()
    if not pid:
        print(f"[max-tray] Exit: no Max server found (APP_DIR={APP_DIR}) — "
              f"nothing to kill.", file=sys.stderr)
    else:
        try:
            os.kill(pid, 15)  # SIGTERM: web.js stops llama-server first
            print(f"[max-tray] Exit: SIGTERM sent to Max server (PID {pid}).",
                  file=sys.stderr)
        except Exception as e:
            print(f"[max-tray] Exit: os.kill({pid}) failed: {e}", file=sys.stderr)
    # Give the server a moment to finish its graceful shutdown (stop llama,
    # remove its own pid file) before we wipe the session — otherwise we
    # could race with its final saveActive() write.
    time.sleep(1.0)
    # Verify it actually died; if not, wait a bit more, then SIGKILL as a
    # last resort (better a dead dog than a zombie holding the model in RAM).
    for _ in range(10):
        if not pid or not _pid_alive(pid):
            break
        time.sleep(0.2)
    if pid and _pid_alive(pid):
        print(f"[max-tray] Exit: server {pid} ignored SIGTERM — SIGKILL.",
              file=sys.stderr)
        try:
            os.kill(pid, 9)
        except Exception:
            pass
        time.sleep(0.5)
    try:
        session_file = Path.home() / "max" / "sessions.json"
        if session_file.exists():
            session_file.unlink()
    except Exception:
        pass


def main():
    app = QApplication(sys.argv)
    app.setQuitOnLastWindowClosed(False)

    if not QSystemTrayIcon.isSystemTrayAvailable():
        print("No system tray available on this desktop.", file=sys.stderr)
        sys.exit(1)

    icon = QIcon(str(ICON_PATH)) if ICON_PATH.exists() else QIcon()
    tray = QSystemTrayIcon(icon)
    tray.setToolTip("Max — your little companion")

    menu = QMenu()
    a_about = QAction("About", menu)
    a_about.triggered.connect(lambda: webbrowser.open("https://ismini.app"))
    a_exit = QAction("Exit", menu)
    # Exit = the WHOLE dog goes: close the window, kill the server (frees the
    # model from RAM), then quit the tray. (Old bug: it killed the server but
    # never closed the window, so the window stayed open on a dead backend.)
    a_exit.triggered.connect(lambda: (_close_mini_window(), kill_server(), app.quit()))

    menu.addAction(a_about)
    menu.addSeparator()
    menu.addAction(a_exit)

    tray.setContextMenu(menu)
    # Left-click toggles the mini window (open if closed, close if open).
    tray.activated.connect(lambda reason: toggle_mini_window() if reason == QSystemTrayIcon.ActivationReason.Trigger else None)
    tray.show()

    sys.exit(app.exec())


if __name__ == "__main__":
    main()
