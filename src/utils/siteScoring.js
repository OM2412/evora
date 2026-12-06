const weightProfiles = {
  balanced: { demand: .35, accessibility: .25, chargingGap: .25, renewable: .15 },
  demand: { demand: .5, accessibility: .2, chargingGap: .2, renewable: .1 },
  renewable: { demand: .25, accessibility: .2, chargingGap: .2, renewable: .35 },
  coverage: { demand: .25, accessibility: .2, chargingGap: .4, renewable: .15 },
}
export function calculateSuitability(site, optimizationGoal = 'balanced') {
  const weights = weightProfiles[optimizationGoal]
  if (!weights) throw new Error('Unknown optimization goal')
  let score = 0
  for (const [factor, weight] of Object.entries(weights)) {
    const value = site[`${factor}Score`]
    if (!Number.isFinite(value) || value < 0 || value > 100) throw new Error('Invalid factor score')
    score += value * weight
  }
  return score
}
export function rankCandidateSites(sites, optimizationGoal = 'balanced') {
  return sites.map(site => ({ ...site, overallScore: calculateSuitability(site, optimizationGoal) }))
    .sort((a, b) => b.overallScore - a.overallScore || a.id.localeCompare(b.id))
    .map((site, index) => ({ ...site, rank: index + 1 }))
}
