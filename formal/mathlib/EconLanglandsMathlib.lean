import Mathlib.Probability.Kernel.Composition.Comp

/-!
This adapter deliberately reuses Mathlib's existing composition theorem.
It is a library specialization, not a claim of a new mathematical theorem.
Source authored; not compiled in the authoring environment.
-/

set_option autoImplicit false

namespace EconLanglandsMathlib

open ProbabilityTheory

variable {State Signal Report Action : Type*}
variable [MeasurableSpace State] [MeasurableSpace Signal]
variable [MeasurableSpace Report] [MeasurableSpace Action]

/-- A permitted stochastic garbling followed by a stochastic policy remains
a stochastic policy. These assumptions express probability normalization. -/
theorem lift_is_markov
    (G : Kernel Signal Report) (D : Kernel Report Action)
    [IsMarkovKernel G] [IsMarkovKernel D] : IsMarkovKernel (D.comp G) := by
  infer_instance

/-- A coarser experiment followed by a policy has exactly the same conditional
action law as the richer experiment followed by the simulated policy.
The Markov assumptions enforce the economic stochastic-kernel semantics, even
though the pinned Mathlib composition identity is stated for arbitrary kernels. -/
theorem lift_preserves_action_kernel
    (K : Kernel State Signal) (G : Kernel Signal Report)
    (Q : Kernel State Report) (D : Kernel Report Action)
    [IsMarkovKernel K] [IsMarkovKernel G] [IsMarkovKernel D]
    (hQ : Q = G.comp K) :
    (D.comp G).comp K = D.comp Q := by
  rw [hQ]
  exact Kernel.comp_assoc D G K

/-- Outcome constraints expressed solely through the conditional action kernel
are preserved. Restrictions on privately observed signals need a separate model. -/
theorem lift_preserves_constraint
    (K : Kernel State Signal) (G : Kernel Signal Report)
    (Q : Kernel State Report) (D : Kernel Report Action)
    [IsMarkovKernel K] [IsMarkovKernel G] [IsMarkovKernel D]
    (hQ : Q = G.comp K) (C : Kernel State Action → Prop)
    (hC : C (D.comp Q)) : C ((D.comp G).comp K) := by
  rw [lift_preserves_action_kernel K G Q D hQ]
  exact hC

end EconLanglandsMathlib
