#!/usr/bin/env python3
"""Compile the requested package and audit the listed theorem dependencies.

This never converts a source scan into a verified proof status. Missing Lake,
build failure, missing audit output, or unapproved axioms all fail closed.
"""

from __future__ import annotations

import argparse
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys


ROOT = Path(__file__).resolve().parent


def uncomment(text: str) -> str:
    """Strip nested Lean block comments and line comments for an advisory scan."""
    out = []
    i, depth = 0, 0
    while i < len(text):
        if text[i:i + 2] == "/-":
            depth += 1
            i += 2
        elif depth and text[i:i + 2] == "-/":
            depth -= 1
            i += 2
        elif depth:
            i += 1
        elif text[i:i + 2] == "--":
            i = text.find("\n", i)
            if i == -1:
                break
        else:
            out.append(text[i])
            i += 1
    return "".join(out)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--package", choices=("core", "mathlib"), default="core")
    args = parser.parse_args()
    package = ROOT if args.package == "core" else ROOT / "mathlib"
    expected = 5 if args.package == "core" else 3
    allowed = set() if args.package == "core" else {"propext", "Classical.choice", "Quot.sound"}
    sources = sorted(package.glob("*.lean"))
    report = {
        "schema_version": "1.0.0",
        "package": args.package,
        "checked_at_utc": datetime.now(timezone.utc).isoformat(),
        "toolchain": (package / "lean-toolchain").read_text().strip(),
        "source_sha256": {
            f.name: hashlib.sha256(f.read_bytes()).hexdigest() for f in sources
        },
        "compiled": False,
        "compile_status": "not_run",
        "axioms_status": "not_run",
        "axioms_observed": None,
        "axioms_allowed": sorted(allowed),
        "audited_theorem_count": 0,
        "commands_run": [],
    }

    def finish(code: int, reason: str) -> int:
        report["reason"] = reason
        destination = ROOT / "artifacts"
        destination.mkdir(exist_ok=True)
        (destination / f"{args.package}-check.json").write_text(
            json.dumps(report, indent=2) + "\n"
        )
        print(json.dumps(report, indent=2))
        return code

    forbidden = []
    for f in sources:
        for match in re.finditer(r"\b(sorry|admit|axiom|native_decide|unsafe)\b", uncomment(f.read_text())):
            forbidden.append({"file": f.name, "token": match.group(1)})
    report["source_scan"] = {"passed": not forbidden, "findings": forbidden,
                             "scope": "advisory lexical scan; not a kernel check"}
    if forbidden:
        report["compile_status"] = "blocked_source_scan"
        return finish(1, "Forbidden source token requires explicit review.")
    if shutil.which("lake") is None:
        report["compile_status"] = "blocked_missing_toolchain"
        return finish(2, "Lake/Lean is not installed in this environment. No compilation took place.")

    def run(command: list[str]) -> subprocess.CompletedProcess[str]:
        report["commands_run"].append(command)
        return subprocess.run(command, cwd=package, text=True, stdout=subprocess.PIPE,
                              stderr=subprocess.STDOUT, check=False)

    version = run(["lake", "env", "lean", "--version"])
    report["lean_version_output"] = version.stdout.strip()
    if version.returncode != 0 or "4.36.0" not in version.stdout:
        report["compile_status"] = "blocked_toolchain_mismatch"
        return finish(1, "The pinned toolchain could not be confirmed.")
    build = run(["lake", "build"])
    report["build_log"] = build.stdout
    if build.returncode:
        report["compile_status"] = "failed"
        return finish(1, "Lean compilation failed; see build_log.")
    report["compiled"] = True
    report["compile_status"] = "passed"
    audit = run(["lake", "env", "lean", "-DwarningAsError=true", "AxiomAudit.lean"])
    report["axiom_log"] = audit.stdout
    if audit.returncode:
        report["axioms_status"] = "failed"
        return finish(1, "The theorem dependency audit did not compile.")
    counts = len(re.findall(r"does not depend on any axioms|depends on axioms:", audit.stdout))
    observed = set()
    for group in re.findall(r"depends on axioms:\s*\[([^\]]*)\]", audit.stdout, re.S):
        observed.update(x.strip() for x in group.split(",") if x.strip())
    report["audited_theorem_count"] = counts
    report["axioms_observed"] = sorted(observed)
    if counts != expected or observed - allowed or "sorryAx" in audit.stdout:
        report["axioms_status"] = "failed"
        return finish(1, "Missing theorem audit or unapproved axiom dependency.")
    report["axioms_status"] = "passed"
    return finish(0, "Only the explicitly scoped declarations compiled and passed the axiom audit.")


if __name__ == "__main__":
    sys.exit(main())
