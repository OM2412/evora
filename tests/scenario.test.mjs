import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import sites from '../src/data/candidateSites.js'
import { rankCandidateSites, calculateSuitability } from '../src/utils/siteScoring.js'
import { calculateDistanceKm, selectRecommendedSites } from '../src/utils/siteOptimization.js'
import { unpackReport, resolveSelectedSite } from '../src/services/analysisApi.js'

test('backend dataset preserves all original candidate values', () => {
  assert.deepEqual(JSON.parse(fs.readFileSync(new URL('../backend/src/main/resources/dataset.json', import.meta.url))).sites, sites)
})
test('demo rejects unknown profiles, invalid factors, spacing and zero counts', () => {
  assert.throws(() => calculateSuitability(sites[0], 'unknown'))
  assert.throws(() => calculateSuitability({ ...sites[0], demandScore: NaN }))
  for (const count of [0, -1, 1.5, 21]) assert.throws(() => selectRecommendedSites(sites, count, 2))
  assert.throws(() => selectRecommendedSites(sites, 3, -1))
  assert.throws(() => calculateDistanceKm(91, 0, 0, 0))
})
test('demo enforces all pairwise separation and uses stable score order', () => {
  const ranked = rankCandidateSites(sites)
  const selected = selectRecommendedSites(ranked, 5, 2)
  for (const a of selected) for (const b of selected) if (a.id !== b.id)
    assert.ok(calculateDistanceKm(a.latitude, a.longitude, b.latitude, b.longitude) >= 2)
  assert.deepEqual(ranked, rankCandidateSites([...sites].reverse()))
})
test('API adapter keeps all candidate evidence and ranks selected sites by score', () => {
  const rankedSites = rankCandidateSites(sites).map(site => ({ site, overallScore: site.overallScore, rank: site.rank, contributions: {} }))
  const report = { rankedSites, exact: { siteIds: [rankedSites[2].site.id, rankedSites[0].site.id] } }
  const unpacked = unpackReport(report)
  assert.equal(unpacked.rankedSites.length, 16)
  assert.equal(unpacked.recommendedSites[0].id, rankedSites[0].site.id)
  assert.equal(unpacked.recommendedSites[1].recommendationRank, 2)
})

test('selected-site detail preserves recommendation rank and distinguishes other candidates', () => {
  const ranked = [{ id: 'A', rank: 1 }, { id: 'B', rank: 2 }]
  const recommended = [{ ...ranked[0], recommendationRank: 1 }]
  assert.equal(resolveSelectedSite(ranked, recommended, 'A').recommendationRank, 1)
  assert.equal(resolveSelectedSite(ranked, recommended, 'B').recommendationRank, undefined)
  assert.equal(resolveSelectedSite([], [], null), null)
})
