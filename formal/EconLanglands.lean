import Init

/-!
An abstract exact-simulation lemma for Economics Langlands.
Status: source authored, not compiled in the authoring environment.
The finite stochastic-matrix construction and economic incentive restrictions
are separate obligations. This file must not be described as their verification.
-/

set_option autoImplicit false

universe u v w

namespace EconLanglands

/-- A policy space together with its economically relevant outcome map. -/
structure Model (Outcome : Type u) where
  Policy : Type v
  outcome : Policy → Outcome

/-- A richer model can reproduce each policy of a coarser model exactly. -/
structure Simulation {Outcome : Type u} (rich coarse : Model.{u, v} Outcome) where
  lift : coarse.Policy → rich.Policy
  outcome_eq : ∀ p, rich.outcome (lift p) = coarse.outcome p

def Simulation.refl {Outcome : Type u} (M : Model.{u, v} Outcome) : Simulation M M where
  lift := fun p => p
  outcome_eq := fun _ => rfl

def Simulation.comp {Outcome : Type u} {R M C : Model.{u, v} Outcome}
    (hRM : Simulation R M) (hMC : Simulation M C) : Simulation R C where
  lift := fun p => hRM.lift (hMC.lift p)
  outcome_eq := fun p => (hRM.outcome_eq (hMC.lift p)).trans (hMC.outcome_eq p)

/-- Composition of concrete policy translations is associative. -/
theorem Simulation.comp_lift_assoc {Outcome : Type u}
    {M₁ M₂ M₃ M₄ : Model.{u, v} Outcome}
    (h₁₂ : Simulation M₁ M₂) (h₂₃ : Simulation M₂ M₃)
    (h₃₄ : Simulation M₃ M₄) (p : M₄.Policy) :
    ((h₁₂.comp h₂₃).comp h₃₄).lift p =
      (h₁₂.comp (h₂₃.comp h₃₄)).lift p := rfl

/-- An outcome can be achieved by at least one policy. -/
def Attainable {Outcome : Type u} (M : Model.{u, v} Outcome) (o : Outcome) : Prop :=
  ∃ p, M.outcome p = o

theorem Simulation.attainable_mono {Outcome : Type u}
    {rich coarse : Model.{u, v} Outcome} (h : Simulation rich coarse)
    {o : Outcome} (ho : Attainable coarse o) : Attainable rich o := by
  obtain ⟨p, hp⟩ := ho
  exact ⟨h.lift p, (h.outcome_eq p).trans hp⟩

/-- Every restriction that depends only on the preserved outcome is inherited. -/
theorem Simulation.feasible_lift {Outcome : Type u}
    {rich coarse : Model.{u, v} Outcome} (h : Simulation rich coarse)
    (feasible : Outcome → Prop) (p : coarse.Policy)
    (hp : feasible (coarse.outcome p)) : feasible (rich.outcome (h.lift p)) := by
  rw [h.outcome_eq p]
  exact hp

/-- A payoff computed from that same outcome is preserved. -/
theorem Simulation.payoff_lift {Outcome : Type u} {Value : Type w}
    {rich coarse : Model.{u, v} Outcome} (h : Simulation rich coarse)
    (payoff : Outcome → Value) (p : coarse.Policy) :
    payoff (rich.outcome (h.lift p)) = payoff (coarse.outcome p) := by
  rw [h.outcome_eq p]

/-- Achievability of a welfare threshold, without assuming an optimizer exists. -/
def Achieves {Outcome : Type u} {Value : Type w}
    (M : Model.{u, v} Outcome) (feasible : Outcome → Prop)
    (payoff : Outcome → Value) (atLeast : Value → Value → Prop)
    (threshold : Value) : Prop :=
  ∃ p, feasible (M.outcome p) ∧ atLeast (payoff (M.outcome p)) threshold

theorem Simulation.achieves_mono {Outcome : Type u} {Value : Type w}
    {rich coarse : Model.{u, v} Outcome} (h : Simulation rich coarse)
    (feasible : Outcome → Prop) (payoff : Outcome → Value)
    (atLeast : Value → Value → Prop) (threshold : Value)
    (hc : Achieves coarse feasible payoff atLeast threshold) :
    Achieves rich feasible payoff atLeast threshold := by
  obtain ⟨p, hp, hv⟩ := hc
  refine ⟨h.lift p, h.feasible_lift feasible p hp, ?_⟩
  rw [h.payoff_lift payoff p]
  exact hv

end EconLanglands
