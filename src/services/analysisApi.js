const configuredBase = import.meta.env?.VITE_API_BASE_URL || ''

async function request(path, options = {}) {
  const response = await fetch(`${configuredBase}/api/v1${path}`, {
    ...options,
    signal: options.signal || AbortSignal.timeout(20000),
    headers: { 'Content-Type': 'application/json', ...options.headers },
  })
  const body = await response.json().catch(() => null)
  if (!response.ok) throw new Error(body?.detail || `Analysis service returned HTTP ${response.status}`)
  if (!body) throw new Error('Analysis service returned an invalid response')
  return body
}

export function loadDataset(signal) {
  return request('/dataset', { signal })
}

export function analyzeScenario(scenario, signal) {
  return request('/analysis', { method: 'POST', body: JSON.stringify(scenario), signal })
}

export function unpackReport(report) {
  const rankedSites = report.rankedSites.map(({ site, ...analysis }) => ({ ...site, ...analysis }))
  const selected = new Set(report.exact.siteIds)
  const recommendedSites = rankedSites.filter(site => selected.has(site.id))
    .map((site, index) => ({ ...site, recommendationRank: index + 1 }))
  return { rankedSites, recommendedSites }
}

export function resolveSelectedSite(rankedSites, recommendedSites, selectedId) {
  return recommendedSites.find(site => site.id === selectedId) ||
    rankedSites.find(site => site.id === selectedId) || recommendedSites[0] || null
}
