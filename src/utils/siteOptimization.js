export function calculateDistanceKm(lat1, lon1, lat2, lon2) {
  if (![lat1, lon1, lat2, lon2].every(Number.isFinite) ||
    Math.abs(lat1) > 90 || Math.abs(lat2) > 90 || Math.abs(lon1) > 180 || Math.abs(lon2) > 180) {
    throw new Error('Invalid coordinates')
  }
  const rad = value => value * Math.PI / 180
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2
  return 6371.0088 * 2 * Math.asin(Math.sqrt(Math.max(0, Math.min(1, a))))
}
export function selectRecommendedSites(rankedSites, stationCount = 5, minimumSpacingKm = 2) {
  if (!Number.isInteger(stationCount) || stationCount < 1 || stationCount > 20 ||
    !Number.isFinite(minimumSpacingKm) || minimumSpacingKm < 0 || minimumSpacingKm > 100) {
    throw new Error('Invalid station count or spacing')
  }
  const selected = []
  for (const candidate of rankedSites) {
    if (selected.length >= stationCount) break
    if (selected.every(site => calculateDistanceKm(candidate.latitude, candidate.longitude,
      site.latitude, site.longitude) >= minimumSpacingKm)) selected.push(candidate)
  }
  return selected.map((site, index) => ({ ...site, recommendationRank: index + 1 }))
}
