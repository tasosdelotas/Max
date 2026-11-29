#!/bin/bash
# Max installer: puts the app in ~/max and installs the launcher.
# Run it from anywhere — the extracted zip folder, a git clone, wherever.
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
# Resolve $DEST to its canonical path (symlinks resolved). If $HOME traverses a
# symlink (e.g. /home/user -> /mnt/home/user), an unresolved "$HOME/max" would
# differ from the resolved $DIR as a string, so running bash ~/max/install.sh
# would take the copy branch and rm -rf its own install. Resolving both sides
# makes DIR == DEST in that case.
DEST="$(cd "$HOME" 2>/dev/null && pwd)/max"
[ -n "$DEST" ] || DEST="$HOME/max"

running_app_pids() {
  local proc pid arg
  local -a argv
  for proc in /proc/[0-9]*; do
    [ -r "$proc/cmdline" ] || continue
    argv=()
    mapfile -d '' -t argv < "$proc/cmdline" 2>/dev/null || true
    for arg in "${argv[@]}"; do
      # Match BOTH forms: the max launcher runs `node web.js` with a RELATIVE
      # path (after cd-ing into the app dir), so argv holds "web.js", not the
      # absolute $DEST/web.js. For the relative form, confirm the process's CWD
      # is $DEST — otherwise we'd match an unrelated `node web.js` elsewhere.
      if [ "$arg" = "$DEST/web.js" ]; then
        pid="${proc##*/}"
        printf '%s\n' "$pid"
        break
      fi
      if [ "$arg" = "web.js" ] && [ -d "$proc/cwd" ] && [ "$(readlink -f "$proc/cwd" 2>/dev/null)" = "$DEST" ]; then
        pid="${proc##*/}"
        printf '%s\n' "$pid"
        break
      fi
    done
  done
}

stop_running_app() {
  local pid attempt
  local -a pids
  mapfile -t pids < <(running_app_pids)
  [ "${#pids[@]}" -gt 0 ] || return 0
  echo "Stopping the running Max app before replacing its files..."
  for pid in "${pids[@]}"; do
    if ! kill "$pid" 2>/dev/null; then
      echo "ERROR: could not stop Max (PID $pid); no app files were replaced." >&2
      exit 1
    fi
  done
  for attempt in {1..20}; do
    mapfile -t pids < <(running_app_pids)
    [ "${#pids[@]}" -eq 0 ] && return 0
    sleep 0.25
  done
  echo "ERROR: Max is still running; close it and retry. No app files were replaced." >&2
  exit 1
}

# ── Prerequisite: Max's OWN bundled Node (18+) — no system Node is used ──
# Max is 100% self-contained: it ships Node in the 'node/' folder and runs on
# that binary only. The installer therefore REQUIRES the bundled Node and never
# falls back to a system-wide node (that fallback was a leftover from when Max
# borrowed LM Studio's Node).
node_path=""
if [ -x "$DIR/node/bin/node" ]; then
  node_path="$DIR/node/bin/node"
elif [ -d "$DIR/node-v"*"-linux-x64" ]; then
  for c in "$DIR"/node-v*-linux-x64/bin/node; do
    [ -x "$c" ] && node_path="$c" && break
  done
fi
if [ -z "$node_path" ]; then
  echo
  echo "ERROR: Max's bundled Node.js was not found."
  echo "Max must include its own Node in the 'node/' folder (node/bin/node)."
  echo "(Max does NOT use a system Node.js — that is by design.)"
  echo
  echo "Fix: download a Node.js 18+ linux-x64 build from https://nodejs.org/, extract it,"
  echo "and place the extracted folder as './node' inside the Max source folder."
  exit 1
fi

node_version="$("$node_path" --version 2>/dev/null || echo v0.0.0)"
node_major="${node_version#v}"
node_major="${node_major%%.*}"
case "$node_major" in ''|*[!0-9]*) node_major=0 ;; esac

if [ "$node_major" -lt 18 ]; then
  echo
  echo "ERROR: bundled Node.js is $node_version, but Max needs 18 or newer."
  echo
  echo "Replace the bundled Node: download Node.js 18+ (linux-x64) from https://nodejs.org/,"
  echo "extract it, and put the folder in place as './node' inside the Max source folder."
  exit 1
fi

echo "Node.js $node_version found - OK."

# ── Source integrity: verify the SOURCE is complete BEFORE deleting anything ──
# The copy branch below rm -rf's the user's whole install and then re-copies the
# source. With `set -euo pipefail`, any tar failure (disk full, unreadable file,
# Ctrl-C) aborts right there — leaving the user with NO Max and no recovery path.
# So we refuse to touch an existing install unless the source folder has every
# file the app needs at import time. This list is the module-load chain
# (web.js -> agent.js -> ./tools/*) plus the bundled Node + the model, so a
# partial source can't pass the gate and then crash on launch.
for REQ in web.js agent.js llama-backend.js sessions.js user-memory.js \
           system-prompt.md max max-tray.py config.json package.json \
           web/max.html web/live-tts.js node/bin/node; do
  if [ ! -e "$DIR/$REQ" ]; then
    echo "ERROR: source folder is missing '$REQ'." >&2
    echo "       Refusing to touch your existing install. Re-run from the complete release folder." >&2
    exit 1
  fi
done
# A clean install needs a model — either bundled in the source (local dev) or
# downloadable from R2 (end users of the GitHub release, which can't carry the
# 2.52 GiB brain — GitHub's per-asset cap is 2 GiB). Fail loudly BEFORE the
# rm -rf, and only AFTER the download attempt.
if ! find "$DIR/models" -name '*.gguf' 2>/dev/null | grep -q .; then
  echo "No bundled model in the source — downloading Max's brain from R2..."
  mkdir -p "$DIR/models"
  if command -v curl >/dev/null 2>&1; then
    curl -fL --retry 3 --connect-timeout 15 -o "$DIR/models/Max.gguf" \
      "https://max.ismini.app/Max.gguf" || true
  elif command -v wget >/dev/null 2>&1; then
    wget -q -O "$DIR/models/Max.gguf" "https://max.ismini.app/Max.gguf" || true
  else
    echo "(neither curl nor wget found — cannot download the model)" >&2
  fi
fi
if ! find "$DIR/models" -name '*.gguf' 2>/dev/null | grep -q .; then
  echo "ERROR: no .gguf model available — a clean install needs Max's brain." >&2
  echo "       Download it from https://max.ismini.app/Max.gguf and put it in models/ (e.g. models/Max.gguf), then re-run." >&2
  exit 1
fi

# ── Version check (optional enhancement) ────────────────────────────────────
if [ "$DIR" != "$DEST" ] && [ -f "$DEST/package.json" ]; then
  SRC_VER=$("$node_path" -e "console.log(JSON.parse(require('fs').readFileSync('$DIR/package.json','utf8')).version)" 2>/dev/null || echo "unknown")
  DST_VER=$("$node_path" -e "console.log(JSON.parse(require('fs').readFileSync('$DEST/package.json','utf8')).version)" 2>/dev/null || echo "none")
  if [ "$SRC_VER" != "$DST_VER" ]; then
    echo "Installing $SRC_VER over $DST_VER"
  fi
fi

# ── Copy application files ──────────────────────────────────────────────────
# install.sh is the LOCAL TEST installer (end users run the AppImage, which bakes
# its own model in). So every run is a FRESH CLEAN INSTALL: wipe $DEST and re-copy
# the ENTIRE source tree — code AND the bundled model. No data preservation here;
# "clean" means clean. (This is why the old --exclude='./models' is gone: it left
# a fresh install with an EMPTY models folder, so Max had no brain to load.)
if [ "$DIR" != "$DEST" ]; then
  stop_running_app

  # The gate above already guarantees a model exists in $DIR/models (bundled or
  # downloaded from R2) — otherwise we'd wipe the install and leave Max brainless.

  # Wipe the previous install completely, then copy the whole tree fresh.
  if [ -d "$DEST" ]; then
    echo "Fresh clean install: removing existing $DEST ..."
    rm -rf "$DEST"
  fi
  mkdir -p "$DEST"

  # Copy everything (code + models + config). Skipped: .git (not part of a
  # runnable install), fine-tune/ (dev-only training recipe, never installed),
  # .gitignore (dev-only), and the private project docs BUILD.md / HANDOFF.md /
  # VOICE-BIBLE.md (internal — they're gitignored for the same reason). The
  # model is included on purpose.
  tar -C "$DIR" \
      --exclude='./.git' \
      --exclude='./fine-tune' \
      --exclude='./.gitignore' \
      --exclude='./BUILD.md' \
      --exclude='./HANDOFF.md' \
      --exclude='./VOICE-BIBLE.md' \
      -cf - . | tar -C "$DEST" -xf -

  chmod +x "$DEST/max" "$DEST/install.sh" "$DEST/uninstall.sh" 2>/dev/null || true

  # Flatten the model: Max keeps its brain as a flat models/*.gguf (matches what
  # the AppImage settles on first run). If the source ever ships it in a
  # subfolder again, move it up so the layout is always flat.
  for gguf in "$DEST"/models/*/*.gguf; do
    [ -f "$gguf" ] || continue
    mv -f "$gguf" "$DEST/models/"
  done
  find "$DEST/models" -mindepth 1 -type d -empty -delete 2>/dev/null || true

  # llama-server lives at llama-cpp/llama-server (flat, current) or llama-cpp/bin/llama-server
  # (older bin/ layout) — make whichever is present executable, and drop the now-obsolete
  # empty bin/ dir the old layout left behind.
  if [ -f "$DEST/llama-cpp/llama-server" ]; then
    chmod +x "$DEST/llama-cpp/llama-server"
  elif [ -f "$DEST/llama-cpp/bin/llama-server" ]; then
    chmod +x "$DEST/llama-cpp/bin/llama-server"
  elif [ -f "$DEST/bin/llama-server" ]; then
    chmod +x "$DEST/bin/llama-server"
  fi

  mkdir -p "$DEST/models"

  # A clean install always copies a FRESH config.json from source (the tar above),
  # so there is nothing to preserve or merge — just lock the permissions down.
  if [ ! -f "$DEST/config.json" ]; then
    echo "ERROR: $DEST/config.json missing after copy — the source must include config.json."
    exit 1
  fi
  chmod 600 "$DEST/config.json" 2>/dev/null || true

  # ── Fresh-install notice + integrity check ─────────────────────────────
  # This is always a clean install now, so say so plainly (old chats/memory are
  # gone by design) and verify the core files AND the model all made it across.
  echo ""
  echo "✓ Fresh clean install complete (previous data was removed)."
  if find "$DEST/models" -name '*.gguf' 2>/dev/null | grep -q .; then
    echo "  • Model installed: $(find "$DEST/models" -name '*.gguf' 2>/dev/null | head -1)"
  else
    echo "  • WARNING: no model found in $DEST/models — Max will have nothing to load."
  fi
  # Everything web.js reads at module load / boot — a half-broken copy must be
  # caught HERE, not as an opaque crash on first launch.
  for REQUIRED in web.js agent.js llama-backend.js sessions.js user-memory.js max config.json system-prompt.md web/max.html web/live-tts.js; do
    if [ ! -f "$DEST/$REQUIRED" ]; then
      echo "ERROR: $DEST/$REQUIRED is missing after install — the copy may be incomplete."
      echo "       Re-run from the source folder:  bash $DIR/install.sh"
      exit 1
    fi
  done
  # The bundled Node must be present and runnable (Max never uses system Node).
  if [ ! -x "$DEST/node/bin/node" ]; then
    echo "ERROR: bundled Node ($DEST/node/bin/node) is missing after install."
    echo "       The source folder must include a 'node/' folder. Re-run:  bash $DIR/install.sh"
    exit 1
  fi

  echo "App installed to: $DEST (source folder left untouched: $DIR)"

  if ! bash "$DEST/install.sh"; then
    echo ""
    echo "NOTE: Files were copied to $DEST, but the final setup step failed."
    echo "Re-run from the source folder to retry:  bash $DIR/install.sh"
    exit 1
  fi
  exit 0
fi

# ── Desktop Entries (Runs when DIR == DEST) ─────────────────────────────────
[ -f "$DIR/web.js" ] || { echo "ERROR: app not found in $DIR"; exit 1; }

DESKTOP_DIR="$(xdg-user-dir DESKTOP 2>/dev/null || true)"
if [ -z "$DESKTOP_DIR" ] || [ ! -d "$DESKTOP_DIR" ]; then
  DESKTOP_DIR="$HOME/Desktop"
fi

EXEC_PATH="$DEST/max"
ICON_PATH="$DEST/max.png"

if [ ! -x "$EXEC_PATH" ]; then
  echo "WARNING: $EXEC_PATH not executable — desktop entry may fail" >&2
fi

if [ ! -f "$ICON_PATH" ]; then
  echo "WARNING: $ICON_PATH not found — icon will be missing from launcher" >&2
  ICON_PATH=""
fi

# ── Register the icon in the hicolor theme under the exact WM_CLASS name ──
# KDE/GNOME match a window's WM_CLASS ("max", set by the launcher's
# --class=max) against an icon *name*. Without an icon literally named
# "max" in the theme, the taskbar falls back to a generic placeholder.
if [ -n "$ICON_PATH" ] && [ -f "$ICON_PATH" ]; then
  HC_ICON_DIR="$HOME/.local/share/icons/hicolor"
  # KDE/KWin want CRISP SQUARE icons in the fixed-size taskbar + title-bar slots.
  # The blurry-icon bug came from TWO mistakes, fixed here:
  #   1. Padding: a fit-to-square WITH transparent padding leaves a small statue in
  #      a big box → soft at 16-24px. We want the statue to FILL the square.
  #   2. "-resize px" (no !) only shrinks-to-fit → tiny statue in a transparent box.
  # The master is 1144x858, so an exact px×px resample ("!") just shrinks it —
  # no crop, no padding box, head fully intact at every size.
  # Single source now: generate from the master max.png (the 256px appicon was
  # removed — the master downscales fine and is the one icon we maintain).
  APPICON_SRC="$ICON_PATH"

  for px in 16 22 24 32 48 64 128 256 512; do
    mkdir -p "$HC_ICON_DIR/${px}x${px}/apps"
    if command -v convert >/dev/null 2>&1; then
      # Exact px×px render ("!" forces it), Lanczos anti-aliased. The source already
      # fills the square, so this just resamples crisply — no padding box, no head crop.
      convert "$APPICON_SRC" -resize ${px}x${px}! -filter Lanczos \
        -define png:color-type=6 \
        "$HC_ICON_DIR/${px}x${px}/apps/max.png" 2>/dev/null \
        || cp "$APPICON_SRC" "$HC_ICON_DIR/${px}x${px}/apps/max.png"
    else
      cp "$APPICON_SRC" "$HC_ICON_DIR/${px}x${px}/apps/max.png"
    fi
  done
  gtk-update-icon-cache "$HC_ICON_DIR" >/dev/null 2>&1 || true
  # Bust any stale desktop icon caches so the WM picks up the new icon
  # immediately (KDE's icon-cache.kcache, GTK's per-size caches, etc.).
  rm -f "$HOME/.cache/icon-cache.kcache" 2>/dev/null || true
  find "$HOME/.cache" -maxdepth 2 -name 'icon-cache.*' -delete 2>/dev/null || true
  echo "Icon registered in hicolor theme as square 'max' icons (caches refreshed)."
fi

if [ -d "$DESKTOP_DIR" ]; then
  cat > "$DESKTOP_DIR/max.desktop" <<EOF
[Desktop Entry]
Type=Application
Version=1.0
Name=Max
Comment=Max — your local AI companion
Exec=$EXEC_PATH
$([ -n "$ICON_PATH" ] && echo "Icon=$ICON_PATH")
Terminal=false
Categories=Development;Network;Utility;
StartupWMClass=max
EOF
  chmod +x "$DESKTOP_DIR/max.desktop"
  gio set "$DESKTOP_DIR/max.desktop" metadata::trusted true 2>/dev/null || true
  echo "Desktop launcher installed: $DESKTOP_DIR/max.desktop"
else
  echo "NOTE: no desktop folder found."
fi

if [ -d "$HOME/.local/share/applications" ]; then
  cat > "$HOME/.local/share/applications/max.desktop" <<EOF
[Desktop Entry]
Type=Application
Version=1.0
Name=Max
Comment=Max — your local AI companion
Exec=$EXEC_PATH
$([ -n "$ICON_PATH" ] && echo "Icon=$ICON_PATH")
Terminal=false
Categories=Development;Network;Utility;
StartupWMClass=max
EOF
  chmod +x "$HOME/.local/share/applications/max.desktop"
  if command -v desktop-file-validate >/dev/null 2>&1; then
    if ! desktop-file-validate "$HOME/.local/share/applications/max.desktop" 2>/dev/null; then
      echo "WARNING: desktop entry validation failed"
    fi
  fi
  update-desktop-database "$HOME/.local/share/applications" 2>/dev/null || true
  echo "App menu entry installed."
fi

echo "Done. Start Max with: $DIR/max"

if command -v notify-send >/dev/null 2>&1; then
  if [ -n "$ICON_PATH" ]; then
    notify-send "Max Installation Complete" \
                "Max has been installed successfully! Click the Max icon to start." \
                --icon="$ICON_PATH"
  else
    notify-send "Max Installation Complete" \
                "Max has been installed successfully! Click the Max icon to start."
  fi
fi