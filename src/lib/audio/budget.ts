// Limits on narration: the free credits left this month, and the money budget (0 = never pay).

export function costUsd(characters: number, pricePerThousand: number): number {
  return Math.round((characters / 1000) * pricePerThousand * 10000) / 10000
}

/** How many pieces, in order, fit in the credits left. Narration stops before the allowance runs out. */
export function piecesThatFit(pieceCredits: number[], remainingCredits: number): number {
  let used = 0
  let n = 0
  for (const c of pieceCredits) {
    if (used + c > remainingCredits) break
    used += c
    n++
  }
  return n
}

export interface AllowanceCheck {
  /** Pieces (in order) that may be generated now. */
  allowedPieces: number
  creditsNeeded: number
  creditsAllowed: number
  /** Money this would cost; 0 on the free plan, where credits are not charged. */
  moneyUsd: number
  moneySpentUsd: number
  reason: string | null
}

/**
 * Applies both limits, counting what has already been used.
 * On the free tier, only credits limit. On a paid tier, the money budget also applies, so a budget of 0 refuses.
 */
export function checkAllowance(opts: {
  pieceCredits: number[]
  pieceChars: number[]
  remainingCredits: number
  tier: string
  pricePerThousand: number
  budgetUsd: number
  moneySpentUsd: number
}): AllowanceCheck {
  const free = opts.tier === 'free'
  let allowed = piecesThatFit(opts.pieceCredits, Math.max(0, opts.remainingCredits))
  let reason: string | null = allowed < opts.pieceCredits.length ? 'free credits for this month would run out' : null
  if (!free) {
    let money = opts.moneySpentUsd
    let k = 0
    for (; k < allowed; k++) {
      const next = money + costUsd(opts.pieceChars[k]!, opts.pricePerThousand)
      if (next > opts.budgetUsd + 1e-9) break
      money = next
    }
    if (k < allowed) { allowed = k; reason = `the money budget of $${opts.budgetUsd.toFixed(2)} would be exceeded` }
  }
  const creditsAllowed = opts.pieceCredits.slice(0, allowed).reduce((s, c) => s + c, 0)
  const moneyUsd = free ? 0 : opts.pieceChars.slice(0, allowed).reduce((s, c) => s + costUsd(c, opts.pricePerThousand), 0)
  return {
    allowedPieces: allowed,
    creditsNeeded: opts.pieceCredits.reduce((s, c) => s + c, 0),
    creditsAllowed,
    moneyUsd: Math.round(moneyUsd * 10000) / 10000,
    moneySpentUsd: opts.moneySpentUsd,
    reason,
  }
}
