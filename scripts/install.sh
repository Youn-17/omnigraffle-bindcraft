#!/usr/bin/env bash
set -euo pipefail

# omnigraffle-bindcraft installer
# Auto-detects Claude Code / Codex / WorkBuddy and configures MCP + skill

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
DIST_INDEX="$PROJECT_DIR/dist/index.js"
SKILL_SRC="$PROJECT_DIR/.claude/skills/sci-diagram.md"

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

info()  { echo -e "${BLUE}[info]${NC}  $1"; }
ok()    { echo -e "${GREEN}[ok]${NC}    $1"; }
warn()  { echo -e "${YELLOW}[skip]${NC}  $1"; }

echo ""
echo "  omnigraffle-bindcraft installer"
echo "  ================================"
echo ""

# --- Step 1: Build ---
if [ ! -f "$DIST_INDEX" ]; then
    info "Building project..."
    cd "$PROJECT_DIR" && npm install && npm run build
    ok "Build complete"
else
    ok "dist/index.js exists"
fi

# --- Step 2: MCP entry (JSON snippet to inject) ---
MCP_ENTRY='"omnigraffle": { "command": "node", "args": ["'"$DIST_INDEX"'"] }'

inject_mcp() {
    local config_file="$1"
    local runtime_name="$2"

    if [ ! -f "$config_file" ]; then
        # Create config with the entry
        mkdir -p "$(dirname "$config_file")"
        cat > "$config_file" <<MCPEOF
{
  "mcpServers": {
    $MCP_ENTRY
  }
}
MCPEOF
        ok "$runtime_name — created $config_file"
        return
    fi

    if grep -q '"omnigraffle"' "$config_file" 2>/dev/null; then
        ok "$runtime_name — omnigraffle already in $config_file"
        return
    fi

    # Insert into existing mcpServers block
    if grep -q '"mcpServers"' "$config_file"; then
        # Use python for safe JSON manipulation
        python3 -c "
import json, sys
with open('$config_file', 'r') as f:
    data = json.load(f)
if 'mcpServers' not in data:
    data['mcpServers'] = {}
data['mcpServers']['omnigraffle'] = {
    'command': 'node',
    'args': ['$DIST_INDEX']
}
with open('$config_file', 'w') as f:
    json.dump(data, f, indent=2)
    f.write('\n')
" 2>/dev/null
        ok "$runtime_name — added omnigraffle to $config_file"
    else
        # No mcpServers key, add it
        python3 -c "
import json
with open('$config_file', 'r') as f:
    data = json.load(f)
data['mcpServers'] = {
    'omnigraffle': {
        'command': 'node',
        'args': ['$DIST_INDEX']
    }
}
with open('$config_file', 'w') as f:
    json.dump(data, f, indent=2)
    f.write('\n')
" 2>/dev/null
        ok "$runtime_name — added mcpServers to $config_file"
    fi
}

install_skill() {
    local skills_dir="$1"
    local runtime_name="$2"
    local target="$skills_dir/omnigraffle-bindcraft.md"

    mkdir -p "$skills_dir"
    if [ -f "$SKILL_SRC" ]; then
        cp "$SKILL_SRC" "$target"
        ok "$runtime_name — skill installed to $target"
    else
        warn "$runtime_name — skill source not found at $SKILL_SRC"
    fi
}

INSTALLED=0

# --- Claude Code ---
if [ -d "$HOME/.claude" ]; then
    info "Detected Claude Code"
    # Prefer project-level, but install globally for discoverability
    inject_mcp "$HOME/.claude/settings.json" "Claude Code"
    install_skill "$HOME/.claude/skills" "Claude Code"
    INSTALLED=$((INSTALLED + 1))
else
    warn "Claude Code not found (~/.claude/)"
fi

# --- Codex ---
if [ -d "$HOME/.codex" ]; then
    info "Detected Codex"
    inject_mcp "$HOME/.codex/config.json" "Codex"
    INSTALLED=$((INSTALLED + 1))
else
    warn "Codex not found (~/.codex/)"
fi

# --- WorkBuddy ---
if [ -d "$HOME/.workbuddy" ]; then
    info "Detected WorkBuddy"
    inject_mcp "$HOME/.workbuddy/.mcp.json" "WorkBuddy"
    install_skill "$HOME/.workbuddy/skills" "WorkBuddy"
    INSTALLED=$((INSTALLED + 1))
else
    warn "WorkBuddy not found (~/.workbuddy/)"
fi

echo ""
if [ $INSTALLED -gt 0 ]; then
    ok "Done! Configured $INSTALLED runtime(s). Restart your agent to load the MCP server."
else
    warn "No supported runtimes found. Manually add to your MCP config:"
    echo ""
    echo "  { \"mcpServers\": { $MCP_ENTRY } }"
    echo ""
fi
