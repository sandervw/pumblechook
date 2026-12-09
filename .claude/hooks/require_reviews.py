"""Block `gh pr merge` until review verdicts cover the PR's head commit."""

# Verdicts are PR comments the CTO posts after a reviewer passes.
# Code suffixes come from the simple-code checker.
# Security paths come from the reviews block of .claude/project.json.
# Fails closed: any error, imports included, blocks with exit code 2.

import json
import re
import subprocess
import sys
from pathlib import Path

MERGE_COMMAND = re.compile(r"\bgh\s+pr\s+merge\b(?P<rest>[^;&|]*)")
CHECKER_FOLDER = Path(__file__).resolve().parent.parent / "skills" / "simple-code" / "scripts"


def review_rules() -> tuple[tuple[str, ...], tuple[str, ...]]:
    """Return the code suffixes and the security paths."""
    sys.path.insert(0, str(CHECKER_FOLDER))
    from check_code import CODE_SUFFIXES
    from project import project_settings

    return tuple(CODE_SUFFIXES), tuple(project_settings("reviews")["securityPaths"])


def required_reviews(paths: list[str], code_suffixes: tuple[str, ...], security_paths: tuple[str, ...]) -> list[str]:
    """Name the reviews a PR with these changed paths needs."""
    reviews = []
    if any(path.endswith(code_suffixes) for path in paths):
        reviews.extend(["Simplicity", "Architecture"])
    if any(path.startswith(security_paths) for path in paths):
        reviews.append("Security")
    return reviews


def verdict(review: str, short_head: str) -> str:
    """Write the comment that records a passed review."""
    return f"{review} review: PASS ({short_head})"


def missing_reviews(required: list[str], comments: list[str], short_head: str) -> list[str]:
    """List required reviews with no PASS comment for this head commit."""
    return [review for review in required if not any(verdict(review, short_head) in comment for comment in comments)]


def target_in(rest: str) -> str | None:
    """Take the PR number, URL, or branch from the merge arguments."""
    return next((word for word in rest.split() if not word.startswith("-")), None)


def github(command: list[str]) -> str:
    """Run a gh command and return its output, raising on failure."""
    return subprocess.run(command, capture_output=True, encoding="utf-8", check=True).stdout


def merge_problem(command: str) -> str | None:
    """Explain why this command may not run, or None if it may."""
    match = MERGE_COMMAND.search(command)
    if match is None:
        return None
    target = target_in(match.group("rest"))
    view = ["gh", "pr", "view"] if target is None else ["gh", "pr", "view", target]
    details = json.loads(github([*view, "--json", "number,headRefOid,files,comments"]))
    number = details["number"]
    short_head = details["headRefOid"][:7]
    paths = [file["path"] for file in details["files"]]
    comments = [comment["body"] for comment in details["comments"]]
    missing = missing_reviews(required_reviews(paths, *review_rules()), comments, short_head)
    if not missing:
        return None
    names = " and ".join(f"{review.lower()}-reviewer" for review in missing)
    verdicts = ", ".join(f'"{verdict(review, short_head)}"' for review in missing)
    return (
        f"Merge blocked: PR #{number} needs {names} on commit {short_head}. "
        f"Run each, fix every FAIL, then post {verdicts} with gh pr comment {number}."
    )


def main() -> None:
    """Read the Bash call from stdin and block it when needed."""
    try:
        problem = merge_problem(json.load(sys.stdin)["tool_input"]["command"])
    except Exception as error:  # noqa: BLE001 - fail closed on any surprise
        problem = f"Merge gate error, call blocked: {error!r}"
    if problem is not None:
        print(problem, file=sys.stderr)
        sys.exit(2)


if __name__ == "__main__":
    main()
