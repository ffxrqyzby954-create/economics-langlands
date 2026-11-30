#!/usr/bin/env python3
"""Reproduce the finite information-to-reserve allocation illustration.

Uses only Python's standard library. The CSV is a frozen public-domain
statsmodels macrodata snapshot, not a real-time vintage database. See
methodology.md for the precise distinction between theory and evidence.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import json
import math
import random
import statistics
from pathlib import Path


ROOT = Path(__file__).resolve().parent
EXPECTED_SHA256 = "d93c0d3a7a77ef83c3af14e46032bb1d02ae3a512b22ab94159a8ca226fcf708"
FINE_LABELS = ["Faster growth / non-rising unemployment", "Faster growth / rising unemployment",
               "Slower growth / non-rising unemployment", "Slower growth / rising unemployment"]
COARSE_LABELS = ["Faster growth", "Slower growth"]


def load_observations(path: Path) -> list[dict]:
    raw = path.read_bytes()
    digest = hashlib.sha256(raw).hexdigest()
    if digest != EXPECTED_SHA256:
        raise ValueError(f"Data hash mismatch: expected {EXPECTED_SHA256}, got {digest}")
    rows = [{k: float(v) for k, v in row.items()} for row in csv.DictReader(raw.decode().splitlines())]
    observations = []
    # Target q uses growth/unemployment change from q-2, each needing q-3.
    # The two-quarter gap reduces release-timing leakage but cannot undo vintage revisions.
    for q in range(3, len(rows)):
        feature = q - 2
        current, prior = rows[q], rows[q - 1]
        feature_row, feature_prior = rows[feature], rows[feature - 1]
        period = f"{int(current['year'])}Q{int(current['quarter'])}"
        feature_period = f"{int(feature_row['year'])}Q{int(feature_row['quarter'])}"
        observations.append({
            "quarter": period,
            "year": int(current["year"]),
            "feature_quarter": feature_period,
            "gdp_growth_feature": 100 * (feature_row["realgdp"] / feature_prior["realgdp"] - 1),
            "unemployment_change_feature": feature_row["unemp"] - feature_prior["unemp"],
            "target_growth": 100 * (current["realgdp"] / prior["realgdp"] - 1),
            "state": int(current["realgdp"] < prior["realgdp"]),
        })
    return observations


def label_observations(observations: list[dict], cutoff: float) -> list[dict]:
    out = []
    for row in observations:
        slower = int(row["gdp_growth_feature"] <= cutoff)
        rising = int(row["unemployment_change_feature"] > 0)
        out.append({**row, "fine_signal": 2 * slower + rising, "coarse_signal": slower})
    return out


def joint_law(rows: list[dict], alpha: float) -> list[list[float]]:
    counts = [[alpha, alpha] for _ in range(4)]
    for row in rows:
        counts[row["fine_signal"]][row["state"]] += 1
    total = sum(sum(c) for c in counts)
    return [[c / total for c in pair] for pair in counts]


def coarsen(law: list[list[float]]) -> list[list[float]]:
    return [[law[2 * t][z] + law[2 * t + 1][z] for z in range(2)] for t in range(2)]


def solve_allocation(law: list[list[float]], cost: float, budget: float) -> list[float]:
    """Exact fractional-knapsack solution: allocate to descending posterior benefit.

    Constraints: 0 <= a_s <= 1; sum_s P(s) a_s <= budget.
    Objective: sum_s a_s [P(s,1) - cost P(s)].
    Negative or zero marginal utility cells receive no resources; deterministic
    ordering breaks exact ties without changing the optimum.
    """
    marginals = [sum(pair) for pair in law]
    risks = [pair[1] / marginal if marginal else 0 for pair, marginal in zip(law, marginals)]
    policy = [0.0] * len(law)
    remaining = budget
    for s in sorted(range(len(law)), key=lambda s: (-risks[s], s)):
        if marginals[s] == 0 or risks[s] <= cost or remaining <= 1e-14:
            continue
        policy[s] = min(1.0, remaining / marginals[s])
        remaining = max(0.0, remaining - marginals[s] * policy[s])
    return policy


def law_metrics(law: list[list[float]], policy: list[float], cost: float) -> dict:
    resource = sum(sum(pair) * a for pair, a in zip(law, policy))
    covered = sum(pair[1] * a for pair, a in zip(law, policy))
    return {"utility": covered - cost * resource, "allocation": resource, "covered_contractions": covered}


def evaluate(rows: list[dict], policy: list[float], signal: str, cost: float, budget: float) -> dict:
    actions = [policy[row[signal]] for row in rows]
    utilities = [action * (row["state"] - cost) for row, action in zip(rows, actions)]
    actual = statistics.mean(actions)
    contractions = sum(row["state"] for row in rows)
    covered = sum(action * row["state"] for row, action in zip(rows, actions))
    return {
        "n": len(rows), "utility": statistics.mean(utilities), "allocation": actual,
        "budget_excess": max(0.0, actual - budget),
        "contraction_coverage": covered / contractions if contractions else None,
        "utilities": utilities,
    }


def block_interval(values: list[float], length: int = 4, draws: int = 2000, seed: int = 20261130) -> list[float]:
    """Exploratory circular moving-block interval, conditional on fitted policies."""
    rng = random.Random(seed)
    estimates = []
    for _ in range(draws):
        sample = []
        while len(sample) < len(values):
            start = rng.randrange(len(values))
            sample.extend(values[(start + j) % len(values)] for j in range(length))
        estimates.append(statistics.mean(sample[:len(values)]))
    estimates.sort()
    return [estimates[int(.025 * draws)], estimates[int(.975 * draws) - 1]]


def run(cost: float = .1, budget: float = .25, alpha: float = .5, radius: float = .1) -> dict:
    if not 0 <= cost <= 1 or not 0 <= budget <= 1 or alpha <= 0 or not 0 <= radius <= 1:
        raise ValueError("Require cost, budget and radius in [0,1] and a positive pseudocount.")
    raw = load_observations(ROOT / "macrodata.csv")
    # The final 1994 quarter is embargoed: its target would not be released by
    # the end-of-1994 decision for 1995Q1. This is still not a vintage backtest.
    train_raw = [row for row in raw if row["quarter"] <= "1994Q3"]
    cutoff = statistics.median(row["gdp_growth_feature"] for row in train_raw)
    observations = label_observations(raw, cutoff)
    train = [row for row in observations if row["quarter"] <= "1994Q3"]
    test = [row for row in observations if row["year"] >= 1995]
    fine_law = joint_law(train, alpha)
    coarse_law = coarsen(fine_law)
    prior = [sum(pair[z] for pair in fine_law) for z in range(2)]
    fine_policy = solve_allocation(fine_law, cost, budget)
    coarse_policy = solve_allocation(coarse_law, cost, budget)
    baseline_policy = solve_allocation([prior], cost, budget)
    # Pull back a coarse policy through the deterministic garbling.
    transferred_policy = [coarse_policy[s // 2] for s in range(4)]
    baseline_fine = baseline_policy * 4
    guard_scale = budget / (budget + radius) if budget + radius else 0.
    policies = {
        "fine": (fine_policy, "fine_signal", fine_law),
        "coarse": (coarse_policy, "coarse_signal", coarse_law),
        "transferred_coarse": (transferred_policy, "fine_signal", fine_law),
        "no_information": (baseline_fine, "fine_signal", fine_law),
        "no_reserve": ([0.] * 4, "fine_signal", fine_law),
        "guarded_fine": ([guard_scale * a for a in fine_policy], "fine_signal", fine_law),
        "guarded_coarse": ([guard_scale * a for a in coarse_policy], "coarse_signal", coarse_law),
    }
    policy_results = {}
    for name, (policy, signal, law) in policies.items():
        policy_results[name] = {"allocation_by_signal": policy, "training_law": law_metrics(law, policy, cost),
                                "training_observed": evaluate(train, policy, signal, cost, budget),
                                "holdout": evaluate(test, policy, signal, cost, budget)}
    fine_u = policy_results["fine"]["holdout"]["utilities"]
    coarse_u = policy_results["coarse"]["holdout"]["utilities"]
    paired = [a - b for a, b in zip(fine_u, coarse_u)]
    # Remove raw utilities from metrics, but retain complete predictions below.
    for result in policy_results.values():
        for sample in ["training_observed", "holdout"]:
            result[sample].pop("utilities")
    identity_errors = {
        metric: abs(policy_results["coarse"]["training_law"][metric] -
                    policy_results["transferred_coarse"]["training_law"][metric])
        for metric in ["utility", "allocation", "covered_contractions"]
    }
    fine_counts = [[sum(row["fine_signal"] == s and row["state"] == z for row in train)
                    for z in range(2)] for s in range(4)]
    test_counts = [[sum(row["fine_signal"] == s and row["state"] == z for row in test)
                   for z in range(2)] for s in range(4)]
    test_law = [[x / len(test) for x in pair] for pair in test_counts]
    empirical_tv = {
        "fine": sum(abs(sum(p) - sum(q)) for p, q in zip(fine_law, test_law)) / 2,
        "coarse": sum(abs(sum(p) - sum(q)) for p, q in zip(coarse_law, coarsen(test_law))) / 2,
    }
    return {
        "study_id": "EL-STUDY-001", "schema_version": "1.0.0", "experiment_version": "1.1.0",
        "title": "Information coarsening and constrained reserve allocation",
        "evidence_class": "historical_predictive_illustration",
        "causal_identification": False, "real_time_backtest": False,
        "provenance": {
            "file": "macrodata.csv", "sha256": EXPECTED_SHA256, "bytes": (ROOT / "macrodata.csv").stat().st_size,
            "raw_url": "https://raw.githubusercontent.com/statsmodels/statsmodels/v0.14.4/statsmodels/datasets/macrodata/macrodata.csv",
            "documentation_url": "https://www.statsmodels.org/stable/datasets/generated/macrodata.html",
            "version": "statsmodels v0.14.4 dataset", "original_snapshot_accessed": "2009-12-15",
            "source_commit": "054a626210d919ebdd6296fa6b8d895f767bd544",
            "retrieved_date": "2026-11-30",
            "original_sources": ["Federal Reserve Bank of St. Louis (FRED)", "U.S. Bureau of Labor Statistics"],
            "license": "Public domain, as stated by the dataset publisher",
            "raw_rows": 203, "raw_start": "1959Q1", "raw_end": "2009Q3",
            "variables_used": ["year", "quarter", "realgdp", "unemp"],
            "script_sha256": hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
        },
        "specification": {
            "target": "GDP contraction in target quarter q: realgdp[q] < realgdp[q-1]",
            "signals": "GDP growth and unemployment change at q-2; q-3 supplies their differences",
            "fine_signal_labels": FINE_LABELS, "coarse_signal_labels": COARSE_LABELS,
            "coarsening_map": [0, 0, 1, 1], "growth_cutoff_percent": cutoff,
            "growth_cutoff_rule": "Training-sample median only; slower includes equality",
            "unemployment_cutoff": "Strictly positive change = rising",
            "pseudocount_per_state_fine_signal_cell": alpha,
            "cost": cost, "budget": budget,
            "utility": "a * (state - cost)",
            "budget_constraint": "sum_s P_training_smoothed(s) * a_s <= budget",
            "decision": "a_s in [0,1] is a reserve share or randomized binary action probability",
            "interpretation": "Normalized stylized reserve benefit, not market returns or estimated welfare",
            "train_start": train[0]["quarter"], "train_end": train[-1]["quarter"], "train_n": len(train),
            "test_start": test[0]["quarter"], "test_end": test[-1]["quarter"], "test_n": len(test),
            "embargoed_targets": ["1994Q4"],
            "train_contractions": sum(row["state"] for row in train),
            "test_contractions": sum(row["state"] for row in test),
            "fitted_once": True, "hyperparameter_search": False,
        },
        "training_law": {"fine_joint": fine_law, "coarse_joint": coarse_law,
                         "fine_counts": fine_counts, "prior": prior},
        "holdout_law": {"fine_joint": test_law, "coarse_joint": coarsen(test_law),
                        "fine_counts": test_counts,
                        "prior": [sum(pair[z] for pair in test_law) for z in range(2)],
                        "smoothing": "none; held out and never used by fitting"},
        "policies": policy_results,
        "diagnostics": {
            "exact_transfer_max_absolute_error": max(identity_errors.values()),
            "identity_errors": identity_errors,
            "training_law_fine_minus_coarse": policy_results["fine"]["training_law"]["utility"] - policy_results["coarse"]["training_law"]["utility"],
            "holdout_fine_minus_coarse": statistics.mean(paired),
            "holdout_difference_exploratory_95pct_block_interval": block_interval(paired),
            "block_length_quarters": 4, "bootstrap_draws": 2000, "bootstrap_seed": 20261130,
            "interval_scope": "Descriptive circular block bootstrap of paired holdout scores, conditional on fitted policies; not a causal or finite-sample confidence guarantee",
        },
        "revision_demo": {
            "kind": "computed_data_diagnostic_and_retrospective_replay",
            "external_user_feedback": False,
            "trigger": "Fixed train-calibrated policies exceed their expected reserve budget on the empirical holdout distribution",
            "classification": "distribution_change_or_model_scope_failure; not a mathematical counterexample",
            "proposal": "Scale each fitted reserve policy by budget / (budget + radius)",
            "radius": radius, "scale": guard_scale,
            "radius_selection": "Illustrative 0.10 default; not optimized for holdout, and introduced after inspecting the base-policy budget diagnostic",
            "sufficient_condition": "TV(target signal law, fitted training signal law) <= radius",
            "derivation": "For 0<=a<=1, target E[a] <= training E[a]+TV <= budget+radius; scaling gives target expected allocation <= budget",
            "empirical_signal_tv": empirical_tv,
            "condition_holds_for_empirical_law": {key: value <= radius + 1e-12 for key, value in empirical_tv.items()},
            "status": "candidate_revision_replayed; population_radius_unverified; no_prospective_validation",
            "scope": "The empirical TV diagnostic compares two finite laws; it is not a bound on unknown future distributions",
        },
        "limitations": [
            "The 2009 snapshot contains revisions; calendar lagging is not a real-time vintage reconstruction.",
            "This is a small, single-country historical illustration with 59 holdout quarters.",
            "GDP contraction is one negative quarter, not an NBER recession classification.",
            "Reserve payoffs and costs are normalized assumptions, not observed asset returns or measured social welfare.",
            "The budget is imposed under the smoothed training law; fixed policies can exceed it under a shifted holdout distribution.",
            "Blackwell dominance concerns attainable policies under the same law, not the out-of-sample ordering of separately estimated optimizers.",
            "Risk estimates are coarse and stationary; unmodeled regime changes and model selection uncertainty remain.",
            "No real external user feedback or causal effect has been observed in this study.",
        ],
        "holdout_predictions": [{**row, "fine_allocation": fine_policy[row["fine_signal"]],
                                  "coarse_allocation": coarse_policy[row["coarse_signal"]],
                                  "guarded_fine_allocation": guard_scale * fine_policy[row["fine_signal"]],
                                  "guarded_coarse_allocation": guard_scale * coarse_policy[row["coarse_signal"]],
                                  "baseline_allocation": baseline_policy[0]} for row in test],
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cost", type=float, default=.1)
    parser.add_argument("--budget", type=float, default=.25)
    parser.add_argument("--alpha", type=float, default=.5)
    parser.add_argument("--radius", type=float, default=.1)
    parser.add_argument("--output", type=Path, default=ROOT / "results.json")
    args = parser.parse_args()
    result = run(args.cost, args.budget, args.alpha, args.radius)
    args.output.write_text(json.dumps(result, indent=2, ensure_ascii=False, allow_nan=False) + "\n", encoding="utf-8")
    print(json.dumps({"output": str(args.output), "train_n": result["specification"]["train_n"],
                      "holdout_n": result["specification"]["test_n"],
                      "diagnostics": result["diagnostics"],
                      "holdout": {name: x["holdout"] for name, x in result["policies"].items()}}, indent=2))


if __name__ == "__main__":
    main()
