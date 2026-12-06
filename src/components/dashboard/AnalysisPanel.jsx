import './AnalysisPanel.css'

export default function AnalysisPanel({ report, mode, dataset, error, pending }) {
  const download = () => {
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `EVORA_${report.dataset.id}_${report.dataset.sha256.slice(0, 12)}.json`
    anchor.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return (
    <section className="analysis-panel" aria-label="Scenario evidence and analytics">
      <div className="analysis-panel__heading">
        <div><span className="analysis-panel__eyebrow">SCENARIO EVIDENCE</span>
          <h2>{mode === 'backend' ? 'Java analysis workspace' : 'Static demonstration'}</h2></div>
        <span className="analysis-panel__badge">DEMO DATA · NOT FIELD VERIFIED</span>
      </div>
      {error && <p className="analysis-panel__error" role="alert">{error} No substitute result has been generated. Check the API and retry.</p>}
      {pending && <p role="status">Computing the scenario and weight variations…</p>}
      {!report && !pending && <p className="analysis-panel__muted">
        {mode === 'backend' ? 'Run Site Analysis to compare exact selection with a greedy baseline and inspect weight sensitivity.' :
          'This mode runs the original greedy method in your browser. Exact comparison and sensitivity require the Java service.'}
      </p>}
      {dataset && <p className="analysis-panel__provenance">{dataset.label} · {dataset.sites.length} candidates · {dataset.verifiedAt ? `Verified ${dataset.verifiedAt}` : 'No field-verification date'}
        {dataset.sha256 && <><br /><span title={dataset.sha256}>Dataset SHA-256: {dataset.sha256.slice(0, 16)}…</span></>}
      </p>}
      {report && <>
        <div className="analysis-panel__metrics">
          <Metric label="Selected / requested" value={`${report.exact.objective.count} / ${report.request.stationCount}`} />
          <Metric label="Mean suitability / 100" value={report.exact.objective.meanSuitability.toFixed(2)} />
          <Metric label="Minimum pair spacing" value={report.exact.objective.minPairDistanceKm == null ? 'N/A — one site' : `${report.exact.objective.minPairDistanceKm.toFixed(2)} km`} />
        </div>
        <h3>Exact selection vs. greedy baseline</h3>
        <div className="analysis-panel__table-wrap"><table>
          <thead><tr><th>Method</th><th>Sites</th><th>Total suitability</th></tr></thead>
          <tbody><tr><td>Exact, count first</td><td>{report.exact.objective.count}</td><td>{report.exact.objective.totalSuitability.toFixed(2)}</td></tr>
            <tr><td>Greedy, score order</td><td>{report.greedy.objective.count}</td><td>{report.greedy.objective.totalSuitability.toFixed(2)}</td></tr></tbody>
        </table></div>
        <p className="analysis-panel__muted">{report.sameCountScoreGain == null ? 'Different station counts: score totals are not directly comparable.' :
          `At the same station count, exact selection gains ${report.sameCountScoreGain.toFixed(2)} suitability points.`}
          {' '}“Exact” applies to this simplified objective, not real-world feasibility.</p>
        {report.selectionStatus === 'CAPACITY_SHORTFALL' && <p className="analysis-panel__error" role="status">The requested number cannot fit under the current spacing. Try fewer stations or smaller spacing.</p>}
        <h3>Applied factor weights</h3>
        <div className="analysis-panel__weights">{Object.entries(report.normalizedWeights).map(([key, value]) =>
          <span key={key}>{key}: {(value * 100).toFixed(1)}%</span>)}</div>
        {report.sensitivity && <>
          <h3>Weight sensitivity · 8 scenarios</h3>
          <p className="analysis-panel__muted">Each factor is changed by ±10%, one at a time, then weights are normalized. Selection counts show stability in these scenarios, not probabilities.</p>
          <div className="analysis-panel__stability">{Object.entries(report.sensitivity.selectionCounts).filter(([,count]) => count > 0).map(([id, count]) =>
            <div key={id}><span>{id}</span><progress max="8" value={count} aria-label={`${id} selected in ${count} of 8 scenarios`} /><strong>{count}/8</strong></div>)}</div>
        </>}
        <details><summary>Data boundaries and constraints</summary><ul>{report.warnings.map(w => <li key={w}>{w}</li>)}</ul></details>
        <button type="button" className="analysis-panel__download" onClick={download}>Download reproducible JSON report</button>
      </>}
    </section>
  )
}
function Metric({ label, value }) {
  return <div><span>{label}</span><strong>{value}</strong></div>
}
