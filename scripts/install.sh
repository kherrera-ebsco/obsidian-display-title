#!/usr/bin/env bash
# Build the plugin and install it into a vault by symlink. Usage: scripts/install.sh [vault-path]
set -euo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
VAULT="${1:-/path/to/vault}"
PLUGINS="$VAULT/.obsidian/plugins"
ID="display-title"

[ -d "$VAULT/.obsidian" ] || { echo "Not an Obsidian vault: $VAULT" >&2; exit 1; }

(cd "$REPO" && npm run build)

mkdir -p "$PLUGINS"
if [ -L "$PLUGINS/$ID" ]; then
  [ "$(readlink "$PLUGINS/$ID")" = "$REPO/dist" ] || { echo "$PLUGINS/$ID points elsewhere; remove it first" >&2; exit 1; }
elif [ -e "$PLUGINS/$ID" ]; then
  echo "$PLUGINS/$ID exists and is not a symlink; remove it first" >&2
  exit 1
else
  ln -s "$REPO/dist" "$PLUGINS/$ID"
fi

# Seed the author's configuration only when none exists; never overwrite.
if [ ! -e "$REPO/dist/data.json" ]; then
  cat > "$REPO/dist/data.json" <<'JSON'
{"properties":["title","aliases","parent"],"locations":{"tabs":true,"explorer":true,"backlinks":true,"canvas":true}}
JSON
fi

# Obsidian keeps the enabled-plugin list in memory and can overwrite this file, so only edit it
# while Obsidian is closed (set DISPLAY_TITLE_INSTALL_WHILE_RUNNING=1 to override).
python3 - "$VAULT/.obsidian/community-plugins.json" "$ID" <<'PY'
import json, os, subprocess, sys, tempfile
path, plugin_id = sys.argv[1:3]
ids = json.load(open(path)) if os.path.exists(path) else []
if plugin_id in ids:
    sys.exit(0)
running = subprocess.run(["pgrep", "-x", "Obsidian"], capture_output=True).returncode == 0
if running and os.environ.get("DISPLAY_TITLE_INSTALL_WHILE_RUNNING") != "1":
    sys.exit(f"Obsidian is running and may overwrite {path}. Quit Obsidian and re-run this script.")
ids.append(plugin_id)
fd, tmp = tempfile.mkstemp(dir=os.path.dirname(path), prefix=".community-plugins.", suffix=".tmp")
with os.fdopen(fd, "w") as f:
    json.dump(ids, f, indent=2)
    f.write("\n")
os.replace(tmp, path)
print(f"Enabled {plugin_id} in {path}")
PY
echo "Installed. Restart Obsidian (or reload plugins) to load it."
