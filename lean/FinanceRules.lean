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

inductive ContractCheck where
  | amount (status : Check)
  | ceilingConflict
  deriving DecidableEq, Repr

def facilityConsentNumerator : Nat := 2
def facilityConsentDenominator : Nat := 3

theorem facilityConsent_boundary (present consenting : Nat) :
    threshold (some (yenOrdering (facilityConsentNumerator * present) (facilityConsentDenominator * consenting))) = .satisfied ↔
      2 * present ≤ 3 * consenting := by
  exact yen_threshold _ _

def contractAmount (estimateToLimit limitToCeiling : Option Ordering) : ContractCheck :=
  match estimateToLimit, limitToCeiling with
  | some _, some .gt => .ceilingConflict
  | some estimate, some _ => .amount (threshold (some estimate))
  | _, _ => .amount .unknown

theorem contract_amount_satisfied (estimateToLimit limitToCeiling : Ordering) :
    contractAmount (some estimateToLimit) (some limitToCeiling) = .amount .satisfied ↔
      estimateToLimit ≠ .gt ∧ limitToCeiling ≠ .gt := by
  cases estimateToLimit <;> cases limitToCeiling <;> simp [contractAmount, threshold]

theorem contract_missing_estimate (limitToCeiling : Option Ordering) :
    contractAmount none limitToCeiling = .amount .unknown := by
  cases limitToCeiling <;> rfl

def contractKey : ContractCheck → String
  | .amount status => key status
  | .ceilingConflict => "ceiling-conflict"

def orderingCases : List (String × Option Ordering) :=
  [("lt", some .lt), ("eq", some .eq), ("gt", some .gt), ("unknown", none)]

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

def goodsSale (intendedForSale declaredSurplus : Check) : Check :=
  match intendedForSale, declaredSurplus with
  | .satisfied, _ | _, .satisfied => .satisfied
  | .unsatisfied, .unsatisfied => .unsatisfied
  | _, _ => .unknown

theorem goodsSale_requirements (intendedForSale declaredSurplus : Check) :
    goodsSale intendedForSale declaredSurplus = .satisfied ↔
      intendedForSale = .satisfied ∨ declaredSurplus = .satisfied := by
  cases intendedForSale <;> cases declaredSurplus <;> simp [goodsSale]

def cashInspection (regularDaySet inspectorsChecked : Check) : Check :=
  conditions [regularDaySet, inspectorsChecked]

def limitationRenewal (noticeOrDemand madeByMunicipalityUnderLaw : Check) : Check :=
  conditions [noticeOrDemand, madeByMunicipalityUnderLaw]

def staffPropertyRestriction (handlesProperty takesOrExchanges : Check) : Check :=
  conditions [handlesProperty, takesOrExchanges]

def auditRecommendationDisclosure (statesReasons published : Check) : Check :=
  conditions [statesReasons, published]

def temporaryLoan (withinLimit currentYearRevenue : Check) : Check :=
  conditions [withinLimit, currentYearRevenue]

theorem temporaryLoan_requirements (withinLimit currentYearRevenue : Check) :
    temporaryLoan withinLimit currentYearRevenue = .satisfied ↔
      withinLimit = .satisfied ∧ currentYearRevenue = .satisfied := by
  cases withinLimit <;> cases currentYearRevenue <;> simp [temporaryLoan, conditions]

def scopedRequirement (inScope fact : Check) : String :=
  match inScope with
  | .satisfied => key fact
  | .unsatisfied => "outside-scope"
  | .unknown => "unknown"

theorem scopedRequirement_satisfied (inScope fact : Check) :
    scopedRequirement inScope fact = "satisfied" ↔ inScope = .satisfied ∧ fact = .satisfied := by
  cases inScope <;> cases fact <;> simp [scopedRequirement, key]

theorem scopedRequirement_outside (inScope fact : Check) :
    scopedRequirement inScope fact = "outside-scope" ↔ inScope = .unsatisfied := by
  cases inScope <;> cases fact <;> simp [scopedRequirement, key]

def dutyUnlessExcepted (trigger exception : Check) : String :=
  match trigger, exception with
  | .unsatisfied, _ => "outside-scope"
  | .satisfied, .satisfied => "exception-applies"
  | .satisfied, .unsatisfied => "satisfied"
  | _, _ => "unknown"

theorem dutyUnlessExcepted_required (trigger exception : Check) :
    dutyUnlessExcepted trigger exception = "satisfied" ↔
      trigger = .satisfied ∧ exception = .unsatisfied := by
  cases trigger <;> cases exception <;> simp [dutyUnlessExcepted]

def receivableEnforcement (ordinary overdue hasTitle exception : Check) : String :=
  dutyUnlessExcepted (conditions [ordinary, overdue, hasTitle]) exception

theorem receivableEnforcement_required (ordinary overdue hasTitle exception : Check) :
    receivableEnforcement ordinary overdue hasTitle exception = "satisfied" ↔
      ordinary = .satisfied ∧ overdue = .satisfied ∧ hasTitle = .satisfied ∧ exception = .unsatisfied := by
  cases ordinary <;> cases overdue <;> cases hasTitle <;> cases exception <;>
    simp [receivableEnforcement, dutyUnlessExcepted, conditions]

theorem staffPropertyRestriction_requirements (handlesProperty takesOrExchanges : Check) :
    staffPropertyRestriction handlesProperty takesOrExchanges = .satisfied ↔
      handlesProperty = .satisfied ∧ takesOrExchanges = .satisfied := by
  cases handlesProperty <;> cases takesOrExchanges <;> simp [staffPropertyRestriction, conditions]

theorem auditRecommendationDisclosure_requirements (statesReasons published : Check) :
    auditRecommendationDisclosure statesReasons published = .satisfied ↔
      statesReasons = .satisfied ∧ published = .satisfied := by
  cases statesReasons <;> cases published <;> simp [auditRecommendationDisclosure, conditions]

theorem limitationRenewal_requirements (noticeOrDemand madeByMunicipalityUnderLaw : Check) :
    limitationRenewal noticeOrDemand madeByMunicipalityUnderLaw = .satisfied ↔
      noticeOrDemand = .satisfied ∧ madeByMunicipalityUnderLaw = .satisfied := by
  cases noticeOrDemand <;> cases madeByMunicipalityUnderLaw <;> simp [limitationRenewal, conditions]

theorem cashInspection_requirements (regularDaySet inspectorsChecked : Check) :
    cashInspection regularDaySet inspectorsChecked = .satisfied ↔
      regularDaySet = .satisfied ∧ inspectorsChecked = .satisfied := by
  cases regularDaySet <;> cases inspectorsChecked <;> simp [cashInspection, conditions]

structure AnnualDeadline where
  yearOffset : Nat
  month : Nat
  day : Nat
  deriving Lean.ToJson

def accountClosing : AnnualDeadline := ⟨1, 5, 31⟩
def fiscalYearStart : AnnualDeadline := ⟨0, 4, 1⟩

def annualBudgetSubmissionLeadDays (prefectureOrDesignated : Bool) : Nat :=
  if prefectureOrDesignated then 30 else 20

theorem annualBudgetSubmission_boundary (prefectureOrDesignated : Bool) (daysBefore : Nat) :
    threshold (some (yenOrdering (annualBudgetSubmissionLeadDays prefectureOrDesignated) daysBefore)) =
      .satisfied ↔ (if prefectureOrDesignated then 30 else 20) ≤ daysBefore := by
  exact yen_threshold _ _

def afterClosing : Option Ordering → Check
  | some .gt => .satisfied
  | some .lt | some .eq => .unsatisfied
  | none => .unknown

theorem afterClosing_boundary (ordering : Ordering) :
    afterClosing (some ordering) = .satisfied ↔ ordering = .gt := by
  cases ordering <;> simp [afterClosing]

def revenueAdvance (yearOrder expenseOrder : Option Ordering) : Check :=
  conditions [afterClosing yearOrder, afterClosing expenseOrder]

theorem revenueAdvance_requires (yearOrder expenseOrder : Option Ordering) :
    revenueAdvance yearOrder expenseOrder = .satisfied ↔ yearOrder = some .gt ∧ expenseOrder = some .gt := by
  have both (a b : Check) : conditions [a, b] = .satisfied ↔ a = .satisfied ∧ b = .satisfied := by
    cases a <;> cases b <;> simp [conditions]
  have greater (order : Option Ordering) : afterClosing order = .satisfied ↔ order = some .gt := by
    cases order with
    | none => simp [afterClosing]
    | some value => simp [afterClosing_boundary]
  simp only [revenueAdvance, both, greater]

def equalAmount : Option Ordering → Check
  | some .eq => .satisfied
  | some .lt | some .gt => .unsatisfied
  | none => .unknown

def fiscalYearOf (calendarYear monthDay : Nat) : Nat :=
  if monthDay < fiscalYearStart.month * 100 + fiscalYearStart.day then calendarYear - 1 else calendarYear

theorem fiscalYearOf_boundary (calendarYear monthDay : Nat) :
    fiscalYearOf calendarYear monthDay = (if monthDay < 401 then calendarYear - 1 else calendarYear) := by
  unfold fiscalYearOf
  have h : fiscalYearStart.month * 100 + fiscalYearStart.day = 401 := by decide
  rw [h]

theorem travel_two_years (first last : Nat) :
    equalAmount (some (yenOrdering last (first + 1))) = .satisfied ↔ last = first + 1 := by
  by_cases h : last = first + 1
  · simp [h, yenOrdering, equalAmount]
  · by_cases lt : last < first + 1 <;> simp [h, lt, yenOrdering, equalAmount]

def financialDisclosureMinimum : Nat := 2
def regularFinancialAuditMinimum : Nat := 1

theorem financialDisclosure_boundary (recorded : Nat) :
    threshold (some (yenOrdering financialDisclosureMinimum recorded)) = .satisfied ↔ 2 ≤ recorded := by
  exact yen_threshold _ _

theorem regularFinancialAudit_boundary (recorded : Nat) :
    threshold (some (yenOrdering regularFinancialAuditMinimum recorded)) = .satisfied ↔ 1 ≤ recorded := by
  exact yen_threshold _ _

def encodedDeadline (rule : AnnualDeadline) (fiscalYear : Nat) : Nat :=
  (fiscalYear + rule.yearOffset) * 10000 + rule.month * 100 + rule.day

theorem accountClosing_date (fiscalYear : Nat) :
    encodedDeadline accountClosing fiscalYear = (fiscalYear + 1) * 10000 + 531 := by
  change (fiscalYear + 1) * 10000 + 5 * 100 + 31 = (fiscalYear + 1) * 10000 + 531
  omega

theorem accountClosing_boundary (fiscalYear : Nat) :
    threshold (some (yenOrdering (encodedDeadline accountClosing fiscalYear) (encodedDeadline accountClosing fiscalYear))) = .satisfied := by
  exact (yen_threshold _ _).2 (Nat.le_refl _)

def checks : List Check := [.satisfied, .unsatisfied, .unknown]

def deferredPropertyMonths : List Nat := [5, 10, 10, 20, 30].map (fun years => years * 12)

theorem deferredPropertyMonths_limits :
    deferredPropertyMonths = [60, 120, 120, 240, 360] := by decide

def administrativeLandUse (land purpose building party : Check) : Check :=
  conditions [land, purpose, building, party]

theorem administrativeLandUse_requiresAll (land purpose building party : Check) :
    administrativeLandUse land purpose building party = .satisfied ↔
      land = .satisfied ∧ purpose = .satisfied ∧ building = .satisfied ∧ party = .satisfied := by
  cases land <;> cases purpose <;> cases building <;> cases party <;> decide

def settlementMeetingDeadline (dayOrder : Option Ordering) (byMeeting : Check) : Check :=
  match dayOrder with
  | some .lt => .satisfied
  | some .eq => byMeeting
  | some .gt => .unsatisfied
  | none => .unknown

theorem settlementMeetingDeadline_sameDay (byMeeting : Check) :
    settlementMeetingDeadline (some .eq) byMeeting = byMeeting := rfl

theorem settlementMeetingDeadline_after (byMeeting : Check) :
    settlementMeetingDeadline (some .gt) byMeeting = .unsatisfied := rfl

def anyCondition (grounds : List Check) : Check :=
  if grounds.contains .satisfied then .satisfied
  else if grounds.contains .unknown then .unknown else .unsatisfied

def administrativePermitRevocation (publicNeed violation : Check) : Check :=
  anyCondition [publicNeed, violation]

theorem administrativePermitRevocation_requiresGround (publicNeed violation : Check) :
    administrativePermitRevocation publicNeed violation = .satisfied ↔
      publicNeed = .satisfied ∨ violation = .satisfied := by
  cases publicNeed <;> cases violation <;> decide

def authorizedPaymentExpense (listed disruption regulated : Check) : Check :=
  anyCondition [listed, conditions [disruption, regulated]]

def goodsTransferException (fixedPrice saleOrSurplus designated : Check) : Check :=
  anyCondition [fixedPrice, conditions [saleOrSurplus, designated]]

theorem goodsTransferException_satisfied (fixedPrice saleOrSurplus designated : Check) :
    goodsTransferException fixedPrice saleOrSurplus designated = .satisfied ↔
      fixedPrice = .satisfied ∨ (saleOrSurplus = .satisfied ∧ designated = .satisfied) := by
  cases fixedPrice <;> cases saleOrSurplus <;> cases designated <;> decide

theorem authorizedPaymentExpense_satisfied (listed disruption regulated : Check) :
    authorizedPaymentExpense listed disruption regulated = .satisfied ↔
      listed = .satisfied ∨ (disruption = .satisfied ∧ regulated = .satisfied) := by
  cases listed <;> cases disruption <;> cases regulated <;> decide

def recurringExpense (kind term price regulation : Check) : Check :=
  conditions [kind, term, price, regulation]

def paymentOrderTiming (fixed utilities telecom recurring : Check) : Check :=
  anyCondition [fixed, utilities, telecom, recurring]

theorem paymentOrderTiming_satisfied (fixed utilities telecom recurring : Check) :
    paymentOrderTiming fixed utilities telecom recurring = .satisfied ↔
      fixed = .satisfied ∨ utilities = .satisfied ∨ telecom = .satisfied ∨ recurring = .satisfied := by
  cases fixed <;> cases utilities <;> cases telecom <;> cases recurring <;> decide

theorem recurringExpense_satisfied (kind term price regulation : Check) :
    recurringExpense kind term price regulation = .satisfied ↔
      kind = .satisfied ∧ term = .satisfied ∧ price = .satisfied ∧ regulation = .satisfied := by
  cases kind <;> cases term <;> cases price <;> cases regulation <;> decide

def cancellationGround (eligibility report records inspection : Check) : Check :=
  anyCondition [eligibility, report, records, inspection]

def noBidContract (noBidder noWinnerOnRebid originalPrice otherTerms : Check) : Check :=
  conditions [anyCondition [noBidder, noWinnerOnRebid], originalPrice, otherTerms]

theorem noBidContract_requiresGround (noBidder noWinnerOnRebid originalPrice otherTerms : Check) :
    noBidContract noBidder noWinnerOnRebid originalPrice otherTerms = .satisfied ↔
      (noBidder = .satisfied ∨ noWinnerOnRebid = .satisfied) ∧ originalPrice = .satisfied ∧ otherTerms = .satisfied := by
  cases noBidder <;> cases noWinnerOnRebid <;> cases originalPrice <;> cases otherTerms <;> decide

def declinedAwardContract (declined amountInLimit otherTerms : Check) : Check :=
  conditions [declined, amountInLimit, otherTerms]

theorem declinedAwardContract_requiresAll (declined amountInLimit otherTerms : Check) :
    declinedAwardContract declined amountInLimit otherTerms = .satisfied ↔
      declined = .satisfied ∧ amountInLimit = .satisfied ∧ otherTerms = .satisfied := by
  cases declined <;> cases amountInLimit <;> cases otherTerms <;> decide

theorem cancellationGround_requiresAny (eligibility report records inspection : Check) :
    cancellationGround eligibility report records inspection = .satisfied ↔
      eligibility = .satisfied ∨ report = .satisfied ∨ records = .satisfied ∨ inspection = .satisfied := by
  cases eligibility <;> cases report <;> cases records <;> cases inspection <;> decide

def paymentProviderQualification (capital experience credit : Check) : Check :=
  conditions [capital, experience, credit]

def contributionCharge (benefit amount ordinance noTaxConflict : Check) : Check :=
  conditions [benefit, amount, ordinance, noTaxConflict]

theorem contributionCharge_requires (benefit amount ordinance noTaxConflict : Check) :
    contributionCharge benefit amount ordinance noTaxConflict = .satisfied ↔
      benefit = .satisfied ∧ amount = .satisfied ∧ ordinance = .satisfied ∧ noTaxConflict = .satisfied := by
  cases benefit <;> cases amount <;> cases ordinance <;> cases noTaxConflict <;> simp [contributionCharge, conditions]

def specialAccountExpense (account growth expense amount : Check) : Check :=
  conditions [account, growth, expense, amount]

theorem specialAccountExpense_requires (account growth expense amount : Check) :
    specialAccountExpense account growth expense amount = .satisfied ↔
      account = .satisfied ∧ growth = .satisfied ∧ expense = .satisfied ∧ amount = .satisfied := by
  cases account <;> cases growth <;> cases expense <;> cases amount <;> simp [specialAccountExpense, conditions]

def longTermContract (across statutory leasedService disruption ordinance : Check) : Check :=
  conditions [across, anyCondition [statutory, conditions [leasedService, disruption, ordinance]]]

theorem longTermContract_requires (across statutory leasedService disruption ordinance : Check) :
    longTermContract across statutory leasedService disruption ordinance = .satisfied ↔
      across = .satisfied ∧
        (statutory = .satisfied ∨ (leasedService = .satisfied ∧ disruption = .satisfied ∧ ordinance = .satisfied)) := by
  cases across <;> cases statutory <;> cases leasedService <;> cases disruption <;> cases ordinance <;>
    simp [longTermContract, conditions, anyCondition]

def debtGrounds (a b c d e : Check) : Check :=
  anyCondition [a, b, c, d, e]

theorem debtGrounds_requiresOne (a b c d e : Check) :
    debtGrounds a b c d e = .satisfied ↔
      a = .satisfied ∨ b = .satisfied ∨ c = .satisfied ∨ d = .satisfied ∨ e = .satisfied := by
  cases a <;> cases b <;> cases c <;> cases d <;> cases e <;> simp [debtGrounds, anyCondition]

def deferredPropertyPayment (difficulty secured waiver interest term : Check) : Check :=
  conditions [difficulty, anyCondition [secured, waiver], interest, term]

theorem deferredPropertyPayment_requires (difficulty secured waiver interest term : Check) :
    deferredPropertyPayment difficulty secured waiver interest term = .satisfied ↔
      difficulty = .satisfied ∧ (secured = .satisfied ∨ waiver = .satisfied) ∧
      interest = .satisfied ∧ term = .satisfied := by
  cases difficulty <;> cases secured <;> cases waiver <;> cases interest <;> cases term <;>
    simp [deferredPropertyPayment, conditions, anyCondition]

def recognizedProcurement (supplier subject procedure : Check) : Check :=
  conditions [supplier, subject, procedure]

theorem recognizedProcurement_requiresAll (supplier subject procedure : Check) :
    recognizedProcurement supplier subject procedure = .satisfied ↔
      supplier = .satisfied ∧ subject = .satisfied ∧ procedure = .satisfied := by
  cases supplier <;> cases subject <;> cases procedure <;> decide

theorem paymentProviderQualification_requiresAll (capital experience credit : Check) :
    paymentProviderQualification capital experience credit = .satisfied ↔
      capital = .satisfied ∧ experience = .satisfied ∧ credit = .satisfied := by
  cases capital <;> cases experience <;> cases credit <;> decide

inductive BudgetTransferKind where
  | betweenMajor | betweenMinor | withinMinor | unknown

def budgetTransfer (kind : BudgetTransferKind) (necessary authorized : Check) : String :=
  match kind with
  | .betweenMajor => "unsatisfied"
  | .betweenMinor => key (conditions [necessary, authorized])
  | .withinMinor => "outside-scope"
  | .unknown => "unknown"

theorem budgetTransfer_betweenMajor (necessary authorized : Check) :
    budgetTransfer .betweenMajor necessary authorized = "unsatisfied" := rfl

theorem budgetTransfer_betweenMinor (necessary authorized : Check) :
    budgetTransfer .betweenMinor necessary authorized = "satisfied" ↔
      necessary = .satisfied ∧ authorized = .satisfied := by
  cases necessary <;> cases authorized <;> decide

theorem budgetTransfer_withinMinor (necessary authorized : Check) :
    budgetTransfer .withinMinor necessary authorized = "outside-scope" := rfl

def budgetTransferKinds : List (String × BudgetTransferKind) :=
  [("between-major", .betweenMajor), ("between-minor", .betweenMinor),
    ("within-minor", .withinMinor), ("unknown", .unknown)]

def corporationQuarterDivisor : Nat := 4
def corporationHalfDivisor : Nat := 2

def corporationRatio (toQuarter toHalf : Option Ordering) (ordinance : Check) : Check :=
  match toQuarter, toHalf with
  | _, some .eq | _, some .gt => .satisfied
  | some .lt, _ => .unsatisfied
  | some .eq, some .lt | some .gt, some .lt => ordinance
  | _, _ => .unknown

def corporationQualification (founded eligibleType ratio : Check) : Check :=
  match founded, conditions [eligibleType, ratio] with
  | .satisfied, _ | _, .satisfied => .satisfied
  | .unsatisfied, .unsatisfied => .unsatisfied
  | _, _ => .unknown

theorem corporation_half_boundary (ordinance : Check) :
    corporationRatio (some .gt) (some .eq) ordinance = .satisfied := rfl

theorem corporation_quarter_boundary (ordinance : Check) :
    corporationRatio (some .eq) (some .lt) ordinance = ordinance := rfl

theorem corporation_below_quarter (ordinance : Check) :
    corporationRatio (some .lt) (some .lt) ordinance = .unsatisfied := rfl

theorem corporation_founded_applies (eligibleType ratio : Check) :
    corporationQualification .satisfied eligibleType ratio = .satisfied := by
  cases eligibleType <;> cases ratio <;> rfl

def row (inputs : List String) (result : Check) : Lean.Json :=
  Lean.toJson (inputs ++ [key result])

def ruleTables : Lean.Json :=
  Lean.Json.mkObj [
    ("threshold", Lean.toJson ([
      row ["lt"] (threshold (some .lt)), row ["eq"] (threshold (some .eq)),
      row ["gt"] (threshold (some .gt)), row ["unknown"] (threshold none)] : List Lean.Json)),
    ("administrativeLandUse", Lean.toJson (checks.flatMap fun a =>
      checks.flatMap fun b => checks.flatMap fun c => checks.map fun d =>
        row [key a, key b, key c, key d] (administrativeLandUse a b c d))),
    ("administrativePermitRevocation", Lean.toJson (checks.flatMap fun a =>
      checks.map fun b => row [key a, key b] (administrativePermitRevocation a b))),
    ("authorizedPaymentExpense", Lean.toJson (checks.flatMap fun a =>
      checks.flatMap fun b => checks.map fun c => row [key a, key b, key c] (authorizedPaymentExpense a b c))),
    ("goodsTransferException", Lean.toJson (checks.flatMap fun a =>
      checks.flatMap fun b => checks.map fun c => row [key a, key b, key c] (goodsTransferException a b c))),
    ("recurringExpense", Lean.toJson (checks.flatMap fun a =>
      checks.flatMap fun b => checks.flatMap fun c => checks.map fun d =>
        row [key a, key b, key c, key d] (recurringExpense a b c d))),
    ("paymentOrderTiming", Lean.toJson (checks.flatMap fun a =>
      checks.flatMap fun b => checks.flatMap fun c => checks.map fun d =>
        row [key a, key b, key c, key d] (paymentOrderTiming a b c d))),
    ("settlementMeetingDeadline", Lean.toJson (orderingCases.flatMap fun a =>
      checks.map fun b => row [a.1, key b] (settlementMeetingDeadline a.2 b))),
    ("cancellationGround", Lean.toJson (checks.flatMap fun a =>
      checks.flatMap fun b => checks.flatMap fun c => checks.map fun d =>
        row [key a, key b, key c, key d] (cancellationGround a b c d))),
    ("noBidContract", Lean.toJson (checks.flatMap fun a =>
      checks.flatMap fun b => checks.flatMap fun c => checks.map fun d =>
        row [key a, key b, key c, key d] (noBidContract a b c d))),
    ("declinedAwardContract", Lean.toJson (checks.flatMap fun a =>
      checks.flatMap fun b => checks.map fun c =>
        row [key a, key b, key c] (declinedAwardContract a b c))),
    ("paymentProviderQualification", Lean.toJson (checks.flatMap fun a =>
      checks.flatMap fun b => checks.map fun c =>
        row [key a, key b, key c] (paymentProviderQualification a b c))),
    ("recognizedProcurement", Lean.toJson (checks.flatMap fun a =>
      checks.flatMap fun b => checks.map fun c =>
        row [key a, key b, key c] (recognizedProcurement a b c))),
    ("budgetTransfer", Lean.toJson (budgetTransferKinds.flatMap fun kind =>
      checks.flatMap fun a => checks.map fun b =>
        Lean.toJson [kind.1, key a, key b, budgetTransfer kind.2 a b])),
    ("corporationDivisors", Lean.toJson [corporationQuarterDivisor, corporationHalfDivisor]),
    ("facilityConsentRatio", Lean.toJson [facilityConsentNumerator, facilityConsentDenominator]),
    ("corporationRatio", Lean.toJson (orderingCases.flatMap fun a =>
      orderingCases.flatMap fun b => checks.map fun c => row [a.1, b.1, key c] (corporationRatio a.2 b.2 c))),
    ("corporationQualification", Lean.toJson (checks.flatMap fun a =>
      checks.flatMap fun b => checks.map fun c => row [key a, key b, key c] (corporationQualification a b c))),
    ("contractAmount", Lean.toJson (orderingCases.flatMap (fun a =>
      orderingCases.map (fun b => Lean.toJson [a.1, b.1, contractKey (contractAmount a.2 b.2)])))),
    ("carryAuthorization", Lean.toJson (checks.flatMap (fun a =>
      checks.map (fun b => row [key a, key b] (carryAuthorization a b))))),
    ("accidentCarry", Lean.toJson (checks.flatMap (fun a =>
      checks.flatMap (fun b =>
        checks.map (fun c => row [key a, key b, key c] (accidentCarry a b c)))))),
    ("goodsSale", Lean.toJson (checks.flatMap (fun a =>
      checks.map (fun b => row [key a, key b] (goodsSale a b))))),
    ("cashInspection", Lean.toJson (checks.flatMap (fun a =>
      checks.map (fun b => row [key a, key b] (cashInspection a b))))),
    ("limitationRenewal", Lean.toJson (checks.flatMap (fun a =>
      checks.map (fun b => row [key a, key b] (limitationRenewal a b))))),
    ("staffPropertyRestriction", Lean.toJson (checks.flatMap (fun a =>
      checks.map (fun b => row [key a, key b] (staffPropertyRestriction a b))))),
    ("auditRecommendationDisclosure", Lean.toJson (checks.flatMap (fun a =>
      checks.map (fun b => row [key a, key b] (auditRecommendationDisclosure a b))))),
    ("scopedRequirement", Lean.toJson (checks.flatMap (fun a =>
      checks.map (fun b => Lean.toJson [key a, key b, scopedRequirement a b])))),
    ("temporaryLoan", Lean.toJson (checks.flatMap (fun a =>
      checks.map (fun b => row [key a, key b] (temporaryLoan a b))))),
    ("dutyUnlessExcepted", Lean.toJson (checks.flatMap (fun a =>
      checks.map (fun b => Lean.toJson [key a, key b, dutyUnlessExcepted a b])))),
    ("receivableEnforcement", Lean.toJson (checks.flatMap (fun a =>
      checks.flatMap (fun b => checks.flatMap (fun c =>
        checks.map (fun d => Lean.toJson [key a, key b, key c, key d, receivableEnforcement a b c d])))))),
    ("accountClosing", Lean.toJson accountClosing),
    ("fiscalYearStart", Lean.toJson fiscalYearStart),
    ("deferredPropertyMonths", Lean.toJson deferredPropertyMonths),
    ("contributionCharge", Lean.toJson (checks.flatMap fun a =>
      checks.flatMap fun b => checks.flatMap fun c => checks.map fun d =>
        row [key a, key b, key c, key d] (contributionCharge a b c d))),
    ("specialAccountExpense", Lean.toJson (checks.flatMap fun a =>
      checks.flatMap fun b => checks.flatMap fun c => checks.map fun d =>
        row [key a, key b, key c, key d] (specialAccountExpense a b c d))),
    ("longTermContract", Lean.toJson (checks.flatMap fun a =>
      checks.flatMap fun b => checks.flatMap fun c => checks.flatMap fun d => checks.map fun e =>
        row [key a, key b, key c, key d, key e] (longTermContract a b c d e))),
    ("debtGrounds", Lean.toJson (checks.flatMap fun a =>
      checks.flatMap fun b => checks.flatMap fun c => checks.flatMap fun d => checks.map fun e =>
        row [key a, key b, key c, key d, key e] (debtGrounds a b c d e))),
    ("deferredPropertyPayment", Lean.toJson (checks.flatMap fun a =>
      checks.flatMap fun b => checks.flatMap fun c => checks.flatMap fun d => checks.map fun e =>
        row [key a, key b, key c, key d, key e] (deferredPropertyPayment a b c d e))),
    ("annualBudgetSubmissionLeadDays", Lean.toJson
      [annualBudgetSubmissionLeadDays true, annualBudgetSubmissionLeadDays false]),
    ("afterClosing", Lean.toJson (orderingCases.map fun a => row [a.1] (afterClosing a.2))),
    ("revenueAdvance", Lean.toJson (orderingCases.flatMap fun a => orderingCases.map fun b =>
      row [a.1, b.1] (revenueAdvance a.2 b.2))),
    ("equalAmount", Lean.toJson (orderingCases.map fun a => row [a.1] (equalAmount a.2))),
    ("minimumCounts", Lean.Json.mkObj [
      ("financialDisclosure", Lean.toJson financialDisclosureMinimum),
      ("regularFinancialAudit", Lean.toJson regularFinancialAuditMinimum)
    ])
  ]

end FinanceRules

def main : IO Unit :=
  IO.println FinanceRules.ruleTables.compress
