import Lean

namespace FinanceRules

inductive Check where
  | satisfied
  | unsatisfied
  | unknown
  deriving DecidableEq, Repr

def key : Check → String
  | .satisfied => "satisfied"
  | .unsatisfied => "unsatisfied"
  | .unknown => "unknown"

def threshold (ordering : Option Ordering) : Check :=
  match ordering with
  | some .lt | some .eq => .satisfied
  | some .gt => .unsatisfied
  | none => .unknown

theorem threshold_boundary (ordering : Ordering) :
    threshold (some ordering) = .satisfied ↔ ordering ≠ .gt := by
  cases ordering <;> simp [threshold]

theorem threshold_missing : threshold none = .unknown := rfl

def yenOrdering (estimate limit : Nat) : Ordering :=
  if estimate < limit then .lt else if estimate = limit then .eq else .gt

theorem yen_threshold (estimate limit : Nat) :
    threshold (some (yenOrdering estimate limit)) = .satisfied ↔ estimate ≤ limit := by
  rw [threshold_boundary]
  by_cases below : estimate < limit
  · simp [yenOrdering, below, Nat.le_of_lt below]
  · by_cases equal : estimate = limit
    · simp [yenOrdering, below, equal]
    · have above : ¬ estimate ≤ limit := by omega
      simp [yenOrdering, below, equal, above]

def conditions : List Check → Check
  | [] => .satisfied
  | .unsatisfied :: _ => .unsatisfied
  | .satisfied :: remaining => conditions remaining
  | .unknown :: remaining =>
    if conditions remaining = .unsatisfied then .unsatisfied else .unknown

theorem conditions_satisfied (facts : List Check) :
    conditions facts = .satisfied ↔ ∀ fact ∈ facts, fact = .satisfied := by
  induction facts with
  | nil => simp [conditions]
  | cons fact remaining ih =>
    cases fact with
    | satisfied => simp [conditions, ih]
    | unsatisfied => simp [conditions]
    | unknown =>
      by_cases h : conditions remaining = .unsatisfied <;> simp [conditions, h]

theorem conditions_unsatisfied (facts : List Check) :
    conditions facts = .unsatisfied ↔ .unsatisfied ∈ facts := by
  induction facts with
  | nil => simp [conditions]
  | cons fact remaining ih =>
    cases fact with
    | satisfied => simp [conditions, ih]
    | unsatisfied => simp [conditions]
    | unknown =>
      by_cases h : conditions remaining = .unsatisfied
      · simp [conditions, h, ih.mp h]
      · simp [conditions, h, mt ih.mpr h]

def carryAuthorization (expectedUnspent budgetAuthorization : Check) : Check :=
  conditions [expectedUnspent, budgetAuthorization]

def accidentCarry (commitment unavoidable unfinishedBecauseOfAccident : Check) : Check :=
  conditions [commitment, unavoidable, unfinishedBecauseOfAccident]

theorem carryAuthorization_requirements (expectedUnspent budgetAuthorization : Check) :
    carryAuthorization expectedUnspent budgetAuthorization = .satisfied ↔
      expectedUnspent = .satisfied ∧ budgetAuthorization = .satisfied := by
  rw [carryAuthorization, conditions_satisfied]
  constructor
  · intro tools
    exact ⟨tools _ (by simp), tools _ (by simp)⟩
  · rintro ⟨rfl, rfl⟩
    simp

theorem accidentCarry_requirements (commitment unavoidable unfinishedBecauseOfAccident : Check) :
    accidentCarry commitment unavoidable unfinishedBecauseOfAccident = .satisfied ↔
      commitment = .satisfied ∧ unavoidable = .satisfied ∧ unfinishedBecauseOfAccident = .satisfied := by
  rw [accidentCarry, conditions_satisfied]
  constructor
  · intro tools
    exact ⟨tools _ (by simp), tools _ (by simp), tools _ (by simp)⟩
  · rintro ⟨rfl, rfl, rfl⟩
    simp

def checks : List Check := [.satisfied, .unsatisfied, .unknown]

def row (inputs : List String) (result : Check) : Lean.Json :=
  Lean.toJson (inputs ++ [key result])

def ruleTables : Lean.Json :=
  Lean.Json.mkObj [
    ("threshold", Lean.toJson ([
      row ["lt"] (threshold (some .lt)), row ["eq"] (threshold (some .eq)),
      row ["gt"] (threshold (some .gt)), row ["unknown"] (threshold none)] : List Lean.Json)),
    ("carryAuthorization", Lean.toJson (checks.flatMap (fun a =>
      checks.map (fun b => row [key a, key b] (carryAuthorization a b))))),
    ("accidentCarry", Lean.toJson (checks.flatMap (fun a =>
      checks.flatMap (fun b =>
        checks.map (fun c => row [key a, key b, key c] (accidentCarry a b c))))))
  ]

end FinanceRules

def main : IO Unit :=
  IO.println FinanceRules.ruleTables.compress
