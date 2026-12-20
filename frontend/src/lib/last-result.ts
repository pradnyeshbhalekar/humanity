// The score of the check-in just taken, handed to the result screen in memory. Never in the URL:
// anyone could edit /result?score=… to show a different result.

let last: { score: number; userId: number | null } | null = null;

export function rememberResult(score: number, userId: number | null) {
  last = { score, userId };
}

/** The remembered score, if it belongs to whoever is signed in now (or to a visitor). */
export function recallResult(userId: number | null): number | null {
  return last && last.userId === userId ? last.score : null;
}
