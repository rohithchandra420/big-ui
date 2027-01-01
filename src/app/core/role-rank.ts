/**
 * Who may act on whom, kept in step with big-api `utils/roleRank.js`: nobody
 * edits someone above their own role, gives a role above their own, or resets
 * the password of someone above their own role. The same role is allowed.
 */
const RANK: { [role: string]: number } = { VOL: 1, TL: 2, ADMIN: 3, DIR: 4, DEV: 5 };

/** True when `actorRole` is the same as or above `targetRole`. An unknown role is never allowed. */
export function rankCovers(actorRole: string, targetRole: string): boolean {
  const actor = RANK[actorRole], target = RANK[targetRole];
  return !!actor && !!target && actor >= target;
}
