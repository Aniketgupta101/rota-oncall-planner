export type Member = {
  id: string;
  name: string;
  countryCode: string;
  timezone: string;
  active: boolean;
};

export type Holiday = {
  countryCode: string;
  /** Local calendar date in the member's country, YYYY-MM-DD. */
  date: string;
  name: string;
};

export type CoverageConfig = {
  year: number;
  /** 1-12. */
  month: number;
  /** Zone whose midnight starts a shift day. */
  referenceTimezone: string;
  shiftsPerDay: number;
  maxConsecutiveDays: number;
};

export type Slot = {
  id: string;
  startUtc: string;
  endUtc: string;
  /** Position within the month, starting at 0. */
  index: number;
};

export type CostBreakdown = {
  shiftsSoFar: number;
  weekendShifts: number;
  holidayShifts: number;
  nightShifts: number;
  restShortfall: number;
  total: number;
};

export type CandidateNote = {
  memberId: string;
  memberName: string;
  cost: number | null;
  /** Set when a hard rule removed this member from the running. */
  blockedBy: string | null;
};

export type Reason = {
  summary: string;
  breakdown: CostBreakdown | null;
  considered: CandidateNote[];
};

export type Assignment = {
  slotId: string;
  memberId: string | null;
  reason: Reason;
  /** Local facts about the shift for the assignee, resolved at assignment time. */
  localStartIso: string | null;
  isWeekendForAssignee: boolean;
  isHolidayForAssignee: boolean;
  isNightForAssignee: boolean;
};

export type MemberLoad = {
  memberId: string;
  memberName: string;
  shifts: number;
  weekendShifts: number;
  holidayShifts: number;
  nightShifts: number;
  hours: number;
};

export type FairnessReport = {
  perMember: MemberLoad[];
  /** Max minus min total shifts across active members. Lower is fairer. */
  shiftSpread: number;
  weekendSpread: number;
  nightSpread: number;
  /** Weighted single number for "how fair is this rota". Lower is fairer. */
  spreadScore: number;
  openSlots: number;
};

export type Rota = {
  config: CoverageConfig;
  slots: Slot[];
  assignments: Assignment[];
  fairness: FairnessReport;
};

export type Weights = {
  shiftsSoFar: number;
  weekendShifts: number;
  holidayShifts: number;
  nightShifts: number;
  restShortfall: number;
};

export const defaultWeights: Weights = {
  shiftsSoFar: 10,
  weekendShifts: 6,
  holidayShifts: 8,
  nightShifts: 4,
  restShortfall: 3,
};
