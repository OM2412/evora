import './SiteDetailPanel.css'

function SiteDetailPanel({ site }) {
  /* --------------------------------------------------
     EMPTY STATE
  -------------------------------------------------- */

  if (!site) {
    return (
      <aside className="site-detail-panel">

        <div className="site-detail-panel__empty">

          <span>
            SITE INTELLIGENCE
          </span>

          <p>
            Select a recommended site from the map
            to inspect its suitability factors.
          </p>

        </div>

      </aside>
    )
  }

  /* --------------------------------------------------
     GENERATE EXPLAINABLE RECOMMENDATION
  -------------------------------------------------- */

  const factors = [
    {
      label: 'demand potential',
      value: site.contributions?.demand ?? site.demandScore,
    },
    {
      label: 'road accessibility',
      value: site.contributions?.accessibility ?? site.accessibilityScore,
    },
    {
      label: 'charging coverage gap',
      value: site.contributions?.chargingGap ?? site.chargingGapScore,
    },
    {
      label: 'renewable integration potential',
      value: site.contributions?.renewable ?? site.renewableScore,
    },
  ]

  const strongestFactors = [...factors]
    .sort(
      (firstFactor, secondFactor) =>
        secondFactor.value - firstFactor.value,
    )
    .slice(0, 2)

  const recommendationReason = site.contributions
    ? `${site.name}'s largest weighted contributions are ${strongestFactors[0].label} and ${strongestFactors[1].label}. ${site.recommendationRank ? 'It is part of the selected subset under the current spacing constraint.' : 'It is a candidate, not a selected recommendation.'}`
    : `${site.name}'s highest demonstration factors are ${strongestFactors[0].label} and ${strongestFactors[1].label}. This is an illustrative score comparison.`

  return (
    <aside className="site-detail-panel">

      {/* ==========================================
          HEADER
      ========================================== */}

      <div className="site-detail-panel__header">

        <span className="site-detail-panel__eyebrow">
          {site.recommendationRank ? 'SELECTED SITE' : 'CANDIDATE SITE'}
        </span>

        <div className="site-detail-panel__title-row">

          <div>

            <h2>
              {site.id}
            </h2>

            <p>
              {site.name}
            </p>

          </div>

          <span className="site-detail-panel__rank">
            {site.recommendationRank ? `#${site.recommendationRank}` : `Rank ${site.rank}`}
          </span>

        </div>

        <span className="site-detail-panel__location">
          {site.area}, Gwalior
        </span>

      </div>

      {/* ==========================================
          SUITABILITY SCORE
      ========================================== */}

      <div className="site-detail-panel__score">

        <strong>
          {site.overallScore.toFixed(1)}
        </strong>

        <div>
          <span>
            Suitability
          </span>

          <span>
            Index
          </span>
        </div>

      </div>

      {/* ==========================================
          DECISION FACTORS
      ========================================== */}

      <div className="site-detail-panel__section">

        <span className="site-detail-panel__section-label">
          DECISION FACTORS
        </span>

        <ScoreBar
          label="Demand Potential"
          score={site.demandScore}
        />

        <ScoreBar
          label="Accessibility"
          score={site.accessibilityScore}
        />

        <ScoreBar
          label="Charging Gap"
          score={site.chargingGapScore}
        />

        <ScoreBar
          label="Renewable Potential"
          score={site.renewableScore}
        />

      </div>

      {/* ==========================================
          EXPLANATION
      ========================================== */}

      <div className="site-detail-panel__section">

        <span className="site-detail-panel__section-label">
          SCORE EXPLANATION
        </span>

        <p className="site-detail-panel__reason">
          {recommendationReason}
        </p>
        {site.contributions && <ul className="site-detail-panel__contributions">
          {Object.entries(site.contributions).map(([factor, value]) =>
            <li key={factor}>{factor}: {value.toFixed(2)} points</li>)}
        </ul>}


      </div>

      {/* ==========================================
          VALIDATION
      ========================================== */}

      <div className="site-detail-panel__section">

        <span className="site-detail-panel__section-label">
          VALIDATION REQUIRED
        </span>

        <div className="site-detail-panel__note">

          <span className="site-detail-panel__note-dot" />

          <p>
            Grid capacity requires field validation.
          </p>

        </div>

        <div className="site-detail-panel__note">

          <span className="site-detail-panel__note-dot" />

          <p>
            Parcel and parking availability require
            site-level verification.
          </p>

        </div>

      </div>

      {/* ==========================================
          FOOTER
      ========================================== */}

      <div className="site-detail-panel__footer">

        <span>
          Prototype recommendation
        </span>

        <strong>
          {site.id}
        </strong>

      </div>

    </aside>
  )
}

/* =====================================================
   SCORE BAR COMPONENT
===================================================== */

function ScoreBar({
  label,
  score,
}) {
  return (
    <div className="site-score-bar">

      <div className="site-score-bar__header">

        <span>
          {label}
        </span>

        <strong>
          {score}
        </strong>

      </div>

      <div className="site-score-bar__track">

        <div
          className="site-score-bar__fill"
          style={{
            width: `${score}%`,
          }}
        />

      </div>

    </div>
  )
}

export default SiteDetailPanel