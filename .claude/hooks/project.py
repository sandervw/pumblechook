"""Find the project the hooks guard, and its settings."""

import json
import os
from pathlib import Path


def project_root() -> Path:
    """Return the project folder Claude Code runs in."""
    return Path(os.environ.get("CLAUDE_PROJECT_DIR", "."))


def project_settings(block: str) -> dict:
    """Read one block from the project config."""
    config = json.loads((project_root() / ".claude" / "project.json").read_text(encoding="utf-8"))
    return config[block]
