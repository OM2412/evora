import { useEffect, useRef, useState } from 'react'
import DashboardTopbar from '../components/dashboard/layout/DashboardTopbar'
import DashboardSidebar from '../components/dashboard/layout/DashboardSidebar'
import SiteDetailPanel from '../components/dashboard/layout/SiteDetailPanel'
import DashboardSummary from '../components/dashboard/layout/DashboardSummary'
import MapCanvas from '../components/dashboard/MapCanvas'
import AnalysisPanel from '../components/dashboard/AnalysisPanel'
import candidateSites from '../data/candidateSites'
import { rankCandidateSites } from '../utils/siteScoring'
import { selectRecommendedSites } from '../utils/siteOptimization'
import { analyzeScenario, loadDataset, unpackReport, resolveSelectedSite } from '../services/analysisApi'
import './DecisionMapPage.css'

function DecisionMapPage() {
  const [activeLayers, setActiveLayers] = useState({ demand: false, renewable: false,
    chargingGap: false, existingChargers: false, accessibility: false, candidateSites: true, recommendedSites: true })
  const [stationCount, setStationCount] = useState(5)
  const [optimizationGoal, setOptimizationGoal] = useState('balanced')
  const [customWeights, setCustomWeights] = useState({ demand: 35, accessibility: 25, chargingGap: 25, renewable: 15 })
  const [minimumSpacing, setMinimumSpacing] = useState('2')
  const [appliedScenario, setAppliedScenario] = useState({ stationCount: 5, optimizationGoal: 'balanced', minimumSpacing: 2 })
  const [mode, setMode] = useState('backend')
  const [dataset, setDataset] = useState(null)
  const [report, setReport] = useState(null)
  const [error, setError] = useState('')
  const [selectedSite, setSelectedSite] = useState(null)
  const [isRunningAnalysis, setIsRunningAnalysis] = useState(false)
  const [loadingDataset, setLoadingDataset] = useState(true)
  const requestRef = useRef(null)

  useEffect(() => {
    if (mode !== 'backend') return
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 15000)
    let cancelled = false
    loadDataset(controller.signal).then(value => { if (!cancelled) setDataset(value) })
      .catch(err => { if (!cancelled) setError(err.name === 'AbortError' ? 'Dataset request timed out.' : err.message) })
      .finally(() => { clearTimeout(timeout); if (!cancelled) setLoadingDataset(false) })
    return () => { cancelled = true; clearTimeout(timeout); controller.abort() }
  }, [mode])
  useEffect(() => () => requestRef.current?.abort(), [])

  const localRanked = mode === 'demo' ? rankCandidateSites(candidateSites, appliedScenario.optimizationGoal) : []
  const localSelected = mode === 'demo' ? selectRecommendedSites(localRanked, appliedScenario.stationCount, appliedScenario.minimumSpacing) : []
  const { rankedSites, recommendedSites } = report && mode === 'backend' ? unpackReport(report) : { rankedSites: localRanked, recommendedSites: localSelected }
  const currentSelectedSite = resolveSelectedSite(rankedSites, recommendedSites, selectedSite?.id)
  const switchMode = value => {
    if (value === 'demo') { setOptimizationGoal('balanced'); setAppliedScenario({ stationCount, optimizationGoal: 'balanced', minimumSpacing: Number(minimumSpacing) }) }
    setMode(value); setReport(null); setDataset(null); setSelectedSite(null); setError(''); setLoadingDataset(value === 'backend')
  }
  const handleRunAnalysis = async () => {
    if (isRunningAnalysis) return
    const next = { stationCount, optimizationGoal, minimumSpacing: Number(minimumSpacing) }
    setError(''); setSelectedSite(null)
    if (mode === 'demo') { setAppliedScenario(next); return }
    setIsRunningAnalysis(true)
    // Clear previous result so a failed run can never be mistaken for a new success.
    setReport(null)
    const controller = new AbortController()
    requestRef.current = controller
    const timeout = setTimeout(() => controller.abort(), 20000)
    try {
      const metadata = dataset || await loadDataset(controller.signal)
      setDataset(metadata)
      const response = await analyzeScenario({ datasetId: metadata.id, stationCount,
        minimumSpacingKm: next.minimumSpacing, profile: optimizationGoal, ...(optimizationGoal === 'custom' ? { customWeights } : {}), sensitivity: true }, controller.signal)
      setReport(response); setAppliedScenario(next)
    } catch (err) {
      setError(err.name === 'AbortError' ? 'Analysis timed out. Retry or reduce the scenario.' : err.message)
    } finally { clearTimeout(timeout); setIsRunningAnalysis(false); requestRef.current = null }
  }
  return <div className="decision-map-page">
    <DashboardTopbar />
    <div className="decision-map-page__workspace">
      <div className="decision-map-page__controls">
        <label className="analysis-mode">Analysis mode
          <select value={mode} disabled={isRunningAnalysis || loadingDataset} onChange={event => switchMode(event.target.value)}>
            <option value="backend">Java API · exact analysis</option><option value="demo">Static demo · greedy only</option>
          </select>
        </label>
        {mode === 'backend' && optimizationGoal === 'custom' && <fieldset className="analysis-custom-weights" disabled={isRunningAnalysis}>
          <legend>Custom factor weights</legend>
          {Object.entries(customWeights).map(([factor, weight]) => <label key={factor}>{factor}
            <input type="number" min="0" max="100" step="1" aria-label={`${factor} weight`} value={weight}
              onChange={event => setCustomWeights(previous => ({ ...previous, [factor]: event.target.value === '' ? '' : Number(event.target.value) }))} />
          </label>)}
          <small>Weights are normalized. At least one must be positive.</small>
        </fieldset>}
        <DashboardSidebar allowCustom={mode === 'backend'} activeLayers={activeLayers} setActiveLayers={setActiveLayers}
          stationCount={stationCount} setStationCount={setStationCount} optimizationGoal={optimizationGoal}
          setOptimizationGoal={setOptimizationGoal} minimumSpacing={minimumSpacing} setMinimumSpacing={setMinimumSpacing}
          onRunAnalysis={handleRunAnalysis} isRunningAnalysis={isRunningAnalysis || loadingDataset} />
      </div>
      <main className="decision-map-page__center">
        <div className="decision-map-page__map"><MapCanvas activeLayers={activeLayers} rankedSites={rankedSites}
          recommendedSites={recommendedSites} onSelectSite={setSelectedSite} isRunningAnalysis={isRunningAnalysis} /></div>
        <AnalysisPanel report={report} mode={mode} dataset={dataset} error={error} pending={isRunningAnalysis} />
      </main>
      <SiteDetailPanel site={currentSelectedSite} />
    </div>
    <DashboardSummary candidateCount={dataset?.sites.length || (mode === 'demo' ? candidateSites.length : 0)}
      recommendedCount={recommendedSites.length} decisionFactorCount={4} optimizationGoal={appliedScenario.optimizationGoal}
      minimumSpacing={appliedScenario.minimumSpacing} isRunningAnalysis={isRunningAnalysis || loadingDataset} />
  </div>
}
export default DecisionMapPage
