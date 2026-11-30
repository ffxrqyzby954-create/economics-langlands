"""Independent mathematical and data-contract checks for the demonstration."""
import itertools
import random
import unittest
from pathlib import Path

from run_experiment import coarsen, law_metrics, load_observations, run, solve_allocation


def vertex_oracle(law, cost, budget):
    """Enumerate polytope vertices: all but at most one action is 0 or 1."""
    m = len(law)
    candidates = []
    for bits in itertools.product([0., 1.], repeat=m):
        if sum(sum(law[i]) * bits[i] for i in range(m)) <= budget + 1e-12:
            candidates.append(bits)
    for fractional in range(m):
        others = [i for i in range(m) if i != fractional]
        for bits in itertools.product([0., 1.], repeat=m - 1):
            a = [0.] * m
            for i, bit in zip(others, bits):
                a[i] = bit
            remaining = budget - sum(sum(law[i]) * a[i] for i in others)
            if sum(law[fractional]) > 0:
                a[fractional] = remaining / sum(law[fractional])
                if -1e-12 <= a[fractional] <= 1 + 1e-12:
                    candidates.append(a)
    return max(law_metrics(law, a, cost)["utility"] for a in candidates)


class ExperimentTests(unittest.TestCase):
    def test_optimizer_against_independent_vertex_enumeration(self):
        rng = random.Random(8417)
        for m in [1, 2, 4, 6]:
            for _ in range(12):
                raw = [[rng.random(), rng.random()] for _ in range(m)]
                total = sum(map(sum, raw))
                law = [[x / total for x in pair] for pair in raw]
                cost, budget = rng.random(), rng.random()
                a = solve_allocation(law, cost, budget)
                actual = law_metrics(law, a, cost)
                self.assertLessEqual(actual["allocation"], budget + 1e-12)
                self.assertAlmostEqual(actual["utility"], vertex_oracle(law, cost, budget), places=11)

    def test_transfer_and_monotonicity(self):
        law = [[.1, .05], [.15, .1], [.25, .05], [.1, .2]]
        for budget in [0, .05, .25, .5, 1]:
            for cost in [0, .1, .4, .9, 1]:
                target = coarsen(law)
                coarse = solve_allocation(target, cost, budget)
                transferred = [coarse[s // 2] for s in range(4)]
                for key, value in law_metrics(target, coarse, cost).items():
                    self.assertAlmostEqual(value, law_metrics(law, transferred, cost)[key], places=13)
                fine = solve_allocation(law, cost, budget)
                self.assertGreaterEqual(law_metrics(law, fine, cost)["utility"] + 1e-12,
                                        law_metrics(target, coarse, cost)["utility"])

    def test_actual_data_timing_and_frozen_policy(self):
        obs = load_observations(Path(__file__).with_name("macrodata.csv"))
        self.assertEqual(len(obs), 200)
        self.assertEqual(obs[0]["quarter"], "1959Q4")
        for row in obs:
            def ordinal(q):
                return int(q[:4]) * 4 + int(q[-1])
            self.assertEqual(ordinal(row["quarter"]) - ordinal(row["feature_quarter"]), 2)
        report = run()
        self.assertEqual(report["specification"]["train_end"], "1994Q3")
        self.assertEqual(report["specification"]["embargoed_targets"], ["1994Q4"])
        self.assertEqual(report["specification"]["train_n"], 140)
        self.assertEqual(report["specification"]["test_n"], 59)
        self.assertEqual(report["policies"]["coarse"]["holdout"],
                         report["policies"]["transferred_coarse"]["holdout"])
        self.assertLess(report["diagnostics"]["exact_transfer_max_absolute_error"], 1e-12)
        self.assertFalse(report["causal_identification"])
        self.assertFalse(report["real_time_backtest"])

    def test_guard_bound_and_condition_status(self):
        rng = random.Random(2234)
        for _ in range(60):
            raw = [[rng.random(), rng.random()] for _ in range(4)]
            total = sum(map(sum, raw))
            law = [[x / total for x in pair] for pair in raw]
            target_raw = [rng.random() for _ in range(4)]
            target = [x / sum(target_raw) for x in target_raw]
            tv = sum(abs(sum(law[i]) - target[i]) for i in range(4)) / 2
            budget = rng.random()
            a = solve_allocation(law, .1, budget)
            scale = budget / (budget + tv)
            self.assertLessEqual(sum(target[i] * scale * a[i] for i in range(4)), budget + 1e-12)
        report = run()
        self.assertFalse(report["revision_demo"]["external_user_feedback"])
        self.assertFalse(report["revision_demo"]["condition_holds_for_empirical_law"]["fine"])
        self.assertGreater(report["revision_demo"]["empirical_signal_tv"]["fine"], .1)


if __name__ == "__main__":
    unittest.main()
