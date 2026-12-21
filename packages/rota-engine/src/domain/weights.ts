/**
 * How much each kind of accumulated load counts when choosing who takes a slot.
 * Exported so the "why this person" panel can show the same numbers the
 * generator used, and so the weighting is testable rather than buried.
 */
export type Weights = {
  shiftsSoFar: number;
  weekendShifts: number;
  holidayShifts: number;
  nightShifts: number;
  restShortfall: number;
};

/**
 * Total shifts dominates, so headcount fairness is never traded away for a
 * softer goal. Holiday and weekend load matter next, then night load, then
 * rest. Changing these changes the rota, so they are covered by tests.
 */
export const defaultWeights: Weights = {
  shiftsSoFar: 10,
  weekendShifts: 6,
  holidayShifts: 8,
  nightShifts: 4,
  restShortfall: 3,
};
