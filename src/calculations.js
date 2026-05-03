const classRank = { A: 7, B: 6, C: 5, D: 4, E: 3, F: 2, G: 1 }

export const MELISSA_WASHES_PER_WEEK = 3
export const WEEKS_PER_YEAR = 52

export function melissaAnnualKwh(machine) {
  return machine.rapidCycleKwh * MELISSA_WASHES_PER_WEEK * WEEKS_PER_YEAR
}

export function totalCost(machine, years, kwhPrice, rapidCycleKwhOverride) {
  const cycleKwh = Number(rapidCycleKwhOverride ?? machine.rapidCycleKwh)
  const annualKwh = cycleKwh * MELISSA_WASHES_PER_WEEK * WEEKS_PER_YEAR
  return Math.round(machine.price + annualKwh * kwhPrice * years)
}

export function melissaScore(machine, budget = 650) {
  const budgetFit = Math.max(0, 100 - Math.max(0, machine.price - budget) / 6)
  const energy = classRank[machine.energyClass] * 12
  const longevity = Math.min(100, machine.lifespan * 7)
  const value = Math.max(0, 100 - machine.price / 14)
  return Math.round(machine.reliability * 0.34 + energy * 0.2 + longevity * 0.2 + value * 0.16 + budgetFit * 0.1)
}

export function breakEvenYears(expensive, cheaper, kwhPrice) {
  const extraPrice = expensive.price - cheaper.price
  const annualSaving = (melissaAnnualKwh(cheaper) - melissaAnnualKwh(expensive)) * kwhPrice
  if (extraPrice <= 0 && annualSaving > 0) return 0
  if (annualSaving <= 0) return null
  return extraPrice / annualSaving
}

export function expectedRepairCost(repairRisks, reliability, horizonYears) {
  const riskFactor = (100 - reliability) / 30
  const horizonFactor = Math.min(1.4, horizonYears / 5)
  return repairRisks.reduce((sum, risk) => sum + risk.probability * risk.repairCost * riskFactor * horizonFactor, 0)
}
