import { useState, useEffect } from 'react'
import api from '../api'
import { Loader2 } from 'lucide-react'
import {
  BarChart, Bar, LineChart, Line, ReferenceLine,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, Legend,
} from 'recharts'
import { CHART, AXIS, GRID, TOOLTIP_STYLE, CATEGORICAL } from '../chartTheme'

const LEAGUE_COLORS = {
  EPL:        CATEGORICAL[0],
  LaLiga:     CATEGORICAL[1],
  Bundesliga: CATEGORICAL[2],
  SerieA:     CATEGORICAL[3],
  Ligue1:     CATEGORICAL[4],
}

function StatCard({ label, value, color, sub }) {
  return (
    <div className="fc-card p-3 md:p-5">
      <p className="text-xs sm:text-sm text-[var(--muted-foreground)] mb-1">{label}</p>
      <p className={`text-2xl md:text-3xl font-bold tabular-nums ${color}`}>{value}</p>
      {sub && <p className="text-xs text-[var(--muted-foreground)]/60 mt-1">{sub}</p>}
    </div>
  )
}

const BarTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null
  return (
    <div style={TOOLTIP_STYLE}>
      <p className="text-[var(--foreground)] font-medium">{label}</p>
      <p style={{ color: CHART.green }}>{(payload[0].value * 100).toFixed(1)}% hit rate</p>
    </div>
  )
}

const SeasonTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null
  return (
    <div className="space-y-0.5" style={TOOLTIP_STYLE}>
      <p className="text-[var(--foreground)] font-medium">{label}</p>
      {payload.map(p => (
        <p key={p.dataKey} style={{ color: p.color }}>
          {p.name}: {Number(p.value).toFixed(1)}%
        </p>
      ))}
    </div>
  )
}

const CalibTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null
  const d = payload[0]?.payload
  if (!d) return null
  return (
    <div className="space-y-0.5" style={TOOLTIP_STYLE}>
      <p className="text-[var(--muted-foreground)] font-medium">{d.bin_label}</p>
      <p style={{ color: CHART.coral }}>Actual: {d.model?.toFixed(1)}%</p>
      <p className="text-[var(--muted-foreground)]">Expected: {d.perfect?.toFixed(1)}%</p>
      <p className="text-[var(--muted-foreground)]/60">{d.count?.toLocaleString()} predictions</p>
    </div>
  )
}

const FeatImportTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null
  return (
    <div style={TOOLTIP_STYLE}>
      <p className="text-[var(--foreground)] font-medium">{label}</p>
      <p style={{ color: CHART.green }}>{(payload[0].value * 100).toFixed(2)}% gain share</p>
    </div>
  )
}

const PnlTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null
  const d = payload[0]?.payload
  if (!d) return null
  return (
    <div className="space-y-0.5" style={TOOLTIP_STYLE}>
      <p className="text-[var(--muted-foreground)]">Match {d.match_number}</p>
      <p style={{ color: d.cumulative_pnl >= 0 ? CHART.green : CHART.red }}>
        £{d.cumulative_pnl >= 0 ? '+' : ''}{d.cumulative_pnl.toFixed(2)}
      </p>
    </div>
  )
}

export default function BacktestReport() {
  const [data, setData]                     = useState(null)
  const [calibData, setCalibData]           = useState(null)
  const [hlData, setHlData]                 = useState(null)
  const [pnlData, setPnlData]               = useState(null)
  const [dmData, setDmData]                 = useState(null)
  const [featImportance, setFeatImportance] = useState(null)
  const [modelMetrics, setModelMetrics]     = useState(null)
  const [loading, setLoading]              = useState(true)
  const [error, setError]                   = useState(null)

  useEffect(() => {
    Promise.all([
      api.get('/api/backtest'),
      api.get('/api/backtest/calibration'),
      api.get('/api/backtest/pnl'),
    ])
      .then(([backtestRes, calibRes, pnlRes]) => {
        setData(backtestRes.data.data)
        setCalibData(calibRes.data.data.bins)
        setHlData(calibRes.data.data)
        setPnlData(pnlRes.data.data)
      })
      .catch(() => setError('Failed to load backtest data'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    api.get('/api/backtest/dm-test')
      .then(r => setDmData(r.data.data))
      .catch(() => {})
  }, [])

  useEffect(() => {
    api.get('/api/backtest/model-metrics')
      .then(r => setModelMetrics(r.data.data))
      .catch(() => {})
  }, [])

  useEffect(() => {
    api.get('/api/backtest/feature-importance')
      .then(r => setFeatImportance(r.data.data))
      .catch(() => {})
  }, [])

  if (loading) return (
    <div className="flex items-center justify-center h-64 gap-3 text-[var(--muted-foreground)]">
      <Loader2 className="w-6 h-6 animate-spin" />
      Loading backtest report…
    </div>
  )
  if (error) return <div className="text-[var(--chart-5)] p-6">{error}</div>

  const leagueData = data.by_league.map(l => ({
    ...l,
    hit_rate_pct: +(l.hit_rate * 100).toFixed(1),
  }))

  const seasonData = data.by_season.map(s => ({
    ...s,
    hit_rate_pct: +(s.hit_rate * 100).toFixed(1),
  }))
  const seasonMin = seasonData.length
    ? Math.min(Math.floor(Math.min(...seasonData.map(s => s.hit_rate_pct))) - 3, 63)
    : 55
  const seasonMax = seasonData.length
    ? Math.max(Math.ceil(Math.max(...seasonData.map(s => s.hit_rate_pct))) + 3, 71)
    : 80

  const maxCount = Math.max(...(calibData ?? []).map(d => d.count))
  const chartData = (calibData ?? []).map(d => ({
    bin_label: d.bin_label,
    x:       +(d.mean_predicted * 100).toFixed(1),
    model:   +(d.actual_rate    * 100).toFixed(1),
    perfect: +(d.mean_predicted * 100).toFixed(1),
    count:   d.count,
  }))

  // Per-model holdout metrics from /api/backtest/model-metrics (written by
  // ensemble_v2.py in the same run as the deployed models). brier is null for
  // 2-way models (Elo, Glicko-2) — they have no 3-outcome Brier.
  const comparisonRows = modelMetrics?.models ?? []
  const bestHitRate = comparisonRows.length ? Math.max(...comparisonRows.map(m => m.hit_rate)) : null
  const briers = comparisonRows.map(m => m.brier).filter(b => b != null)
  const bestBrier = briers.length ? Math.min(...briers) : null

  const ModelDot = (props) => {
    const { cx, cy, payload } = props
    if (!payload?.count) return null
    const r = 3 + (payload.count / maxCount) * 9
    return (
      <circle
        key={`calib-dot-${payload.bin_label}`}
        cx={cx}
        cy={cy}
        r={r}
        fill={CHART.coral}
        fillOpacity={0.75}
        stroke={CHART.coral}
        strokeWidth={1}
      />
    )
  }

  return (
    <div className="fc-page space-y-6">
      <h1 className="text-xl font-semibold text-[var(--foreground)]">Backtest Report</h1>

      <div className="fc-card p-5 space-y-3">
        <h3 className="text-[var(--foreground)] font-semibold text-sm">📖 How to read this report</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="bg-[var(--secondary)] rounded-lg p-3">
            <p className="text-[var(--chart-2)] font-medium mb-1">✓ What's working</p>
            <p className="text-[var(--foreground)]">The ensemble beats our Elo baseline on matches it never saw in training ({dmData?.ensemble_hit_rate_nd != null ? `${dmData.ensemble_hit_rate_nd}% vs ${dmData.elo_hit_rate_nd}%` : '66.9% vs 66.1%'} non-draw, 2020–25 walk-forward backtest). Calibration is not yet good — see the Hosmer-Lemeshow test below.</p>
          </div>
          <div className="bg-[var(--secondary)] rounded-lg p-3">
            <p className="text-[var(--chart-3)] font-medium mb-1">⚠ Why P&amp;L looks negative</p>
            <p className="text-[var(--foreground)]">The simulation uses Bet365 pre-match odds, which include the bookmaker's margin. It also bets on every match above 5% edge (3,983 bets), which is unrealistic — no bettor would back every selection.</p>
          </div>
          <div className="bg-[var(--secondary)] rounded-lg p-3">
            <p className="text-[var(--muted-foreground)] font-medium mb-1">📊 What the numbers mean</p>
            <p className="text-[var(--foreground)]">The ensemble's non-draw hit rate ({dmData?.ensemble_hit_rate_nd != null ? `${dmData.ensemble_hit_rate_nd}%` : '66.9%'}, 2020–25 walk-forward) means it picks the correct winner in roughly 2 out of 3 non-draw matches, excluding draws. The cards below are the Elo baseline model. The Brier score measures probability accuracy — lower is better. These figures are measured on matches the model never saw during training.</p>
          </div>
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label="Elo Hit Rate (non-draw)"
          value={`${(data.overall.hit_rate * 100).toFixed(1)}%`}
          color="text-[var(--chart-2)]"
          sub="Binary accuracy — excludes draws"
        />
        <StatCard
          label="Brier Score"
          value={data.overall.brier_score.toFixed(4)}
          color="text-[var(--muted-foreground)]"
          sub="Lower is better"
        />
        <StatCard
          label="Total Matches"
          value={data.overall.total_matches.toLocaleString()}
          color="text-[var(--foreground)]"
          sub="Evaluated predictions"
        />
      </div>

      {/* Hit rate by league */}
      <div className="fc-card p-3 md:p-5">
        <h2 className="text-base font-semibold text-[var(--foreground)] mb-1">Elo Walk-Forward Hit Rate by League (non-draw matches)</h2>
        <p className="text-xs text-[var(--muted-foreground)] mb-4">Excludes drawn matches — binary home/away prediction only</p>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={leagueData} barCategoryGap="30%">
            <CartesianGrid {...GRID} />
            <XAxis dataKey="league" {...AXIS} />
            <YAxis
              domain={[0, 100]}
              tickFormatter={v => `${v}%`}
              {...AXIS}
              width={40}
            />
            <Tooltip content={<BarTooltip />} cursor={{ fill: 'rgba(241,238,228,0.04)' }} />
            <Bar dataKey="hit_rate_pct" radius={[4, 4, 0, 0]}>
              {leagueData.map(entry => (
                <Cell key={entry.league} fill={LEAGUE_COLORS[entry.league] ?? CHART.neutral} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>

        {/* Brier per league table */}
        <div className="mt-4 grid grid-cols-5 gap-2">
          {leagueData.map(l => (
            <div key={l.league} className="text-center">
              <p className="text-xs text-[var(--muted-foreground)]">{l.league}</p>
              <p className="text-sm font-medium text-[var(--foreground)]">{l.brier?.toFixed(4) ?? '—'}</p>
              <p className="text-xs text-[var(--muted-foreground)]/60">Brier</p>
            </div>
          ))}
        </div>
      </div>

      {/* Walk-forward accuracy line chart */}
      <div className="fc-card p-3 md:p-5">
        <h2 className="text-base font-semibold text-[var(--foreground)] mb-1">Walk-Forward Hit Rate by Season</h2>
        <p className="text-xs text-[var(--muted-foreground)] mb-4">Elo model, non-draw matches.</p>
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={seasonData} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
            <CartesianGrid {...GRID} />
            <XAxis dataKey="season" {...AXIS} />
            <YAxis
              domain={[seasonMin, seasonMax]}
              tickFormatter={v => `${v}%`}
              {...AXIS}
              width={44}
            />
            <Tooltip content={<SeasonTooltip />} cursor={{ stroke: CHART.grid }} />
            <Legend
              verticalAlign="top"
              align="right"
              iconType="plainline"
              wrapperStyle={{ fontSize: 12, color: CHART.axis, paddingBottom: 8 }}
            />
            <Line
              name="Hit Rate"
              type="monotone"
              dataKey="hit_rate_pct"
              stroke={CHART.coral}
              strokeWidth={2}
              dot={{ r: 4, fill: CHART.coral, stroke: CHART.coral }}
              activeDot={{ r: 6, fill: CHART.coral, stroke: CHART.cream }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Calibration curve */}
      {calibData && (
        <div className="fc-card p-3 md:p-5">
          <h2 className="text-base font-semibold text-[var(--foreground)] mb-1">
            Calibration Curve — Home Win Predictions
          </h2>
          <p className="text-xs text-[var(--muted-foreground)] mb-4">
            A well-calibrated model follows the diagonal. Dot size reflects number of predictions in each bin.
          </p>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={chartData} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
              <CartesianGrid {...GRID} />
              <XAxis
                dataKey="x"
                type="number"
                domain={[0, 100]}
                tickFormatter={v => `${v}%`}
                {...AXIS}
                width={40}
                label={{ value: 'Predicted Probability', position: 'insideBottom', offset: -4, fill: CHART.axis, fontSize: 11 }}
              />
              <YAxis
                domain={[0, 100]}
                tickFormatter={v => `${v}%`}
                {...AXIS}
                width={44}
                label={{ value: 'Actual Win Rate', angle: -90, position: 'insideLeft', offset: 10, fill: CHART.axis, fontSize: 11 }}
              />
              <Tooltip content={<CalibTooltip />} cursor={{ stroke: CHART.grid }} />
              <Legend
                verticalAlign="top"
                align="right"
                iconType="plainline"
                wrapperStyle={{ fontSize: 12, color: CHART.axis, paddingBottom: 8 }}
              />
              <Line
                name="Perfect"
                type="linear"
                dataKey="perfect"
                stroke={CHART.neutral}
                strokeWidth={1.5}
                strokeDasharray="5 4"
                dot={false}
                activeDot={false}
              />
              <Line
                name="Model"
                type="monotone"
                dataKey="model"
                stroke={CHART.coral}
                strokeWidth={2}
                dot={<ModelDot />}
                activeDot={{ r: 6, fill: CHART.coral, stroke: CHART.cream }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Statistical Tests — Hosmer-Lemeshow + Diebold-Mariano */}
      {hlData && (
        <div className="fc-card p-3 md:p-5">
          <div className="text-xs text-[var(--muted-foreground)] mb-3">
            <p>These are formal statistical tests used by quantitative analysts to validate prediction models. You don't need to understand the maths — the key takeaway is shown in plain English below each result.</p>
          </div>
          <h2 className="text-base font-semibold text-[var(--foreground)] mb-4">Statistical Tests</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

            {/* Hosmer-Lemeshow */}
            <div className="space-y-2">
              <h3 className="text-sm font-medium text-[var(--muted-foreground)] mb-3">Hosmer-Lemeshow Calibration Test</h3>
              <div className="flex justify-between text-sm">
                <span className="text-[var(--muted-foreground)]">χ² statistic</span>
                <span className="font-mono text-[var(--foreground)]">{hlData.hl_statistic?.toFixed(4)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-[var(--muted-foreground)]">p-value</span>
                <span className={`font-mono ${hlData.hl_pvalue > 0.05 ? 'text-[var(--chart-2)]' : 'text-[var(--chart-5)]'}`}>
                  {hlData.hl_pvalue?.toFixed(4)}
                </span>
              </div>
              <div className="flex items-center gap-2 pt-2 mt-2 border-t border-[var(--border)]">
                <span className={`font-bold ${hlData.hl_pvalue > 0.05 ? 'text-[var(--chart-2)]' : 'text-[var(--chart-5)]'}`}>
                  {hlData.hl_pvalue > 0.05 ? '✓' : '✗'}
                </span>
                <span className={`text-sm ${hlData.hl_pvalue > 0.05 ? 'text-[var(--chart-2)]' : 'text-[var(--chart-3)]'}`}>
                  {hlData.hl_interpretation}
                </span>
              </div>
            </div>

            {/* Diebold-Mariano */}
            {dmData ? (
              <div className="space-y-2">
                <h3 className="text-sm font-medium text-[var(--muted-foreground)] mb-3">Diebold-Mariano Significance Test</h3>
                <div className="flex justify-between text-sm">
                  <span className="text-[var(--muted-foreground)]">DM statistic</span>
                  <span className={`font-mono ${dmData.ensemble_better ? 'text-[var(--chart-2)]' : 'text-[var(--chart-5)]'}`}>
                    {dmData.dm_statistic?.toFixed(4)}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-[var(--muted-foreground)]">p-value</span>
                  <span className={`font-mono ${dmData.p_value < 0.05 ? 'text-[var(--chart-2)]' : 'text-[var(--muted-foreground)]'}`}>
                    {dmData.p_value?.toFixed(4)}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-[var(--muted-foreground)]">Ensemble hit rate (all matches)</span>
                  <span className="font-mono text-[var(--chart-2)]">{dmData.ensemble_hit_rate?.toFixed(2)}%</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-[var(--muted-foreground)]">Elo hit rate (all matches)</span>
                  <span className="font-mono text-[var(--foreground)]">{dmData.elo_hit_rate?.toFixed(2)}%</span>
                </div>
                <div className="flex items-center gap-2 pt-2 mt-2 border-t border-[var(--border)]">
                  <span className={`font-bold ${dmData.p_value < 0.05 ? (dmData.ensemble_better ? 'text-[var(--chart-2)]' : 'text-[var(--chart-5)]') : 'text-[var(--muted-foreground)]'}`}>
                    {dmData.p_value < 0.05 ? (dmData.ensemble_better ? '✓' : '✗') : '—'}
                  </span>
                  <span className={`text-sm ${dmData.p_value < 0.05 ? (dmData.ensemble_better ? 'text-[var(--chart-2)]' : 'text-[var(--chart-5)]') : 'text-[var(--muted-foreground)]'}`}>
                    {dmData.interpretation}
                  </span>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-center text-[var(--muted-foreground)]/60 text-sm">
                DM test data unavailable
              </div>
            )}
          </div>
        </div>
      )}

      {/* Model comparison table — per-model holdout metrics (model-metrics endpoint) */}
      {comparisonRows.length > 0 && (
      <div className="fc-card p-3 md:p-5">
        <h2 className="text-base font-semibold text-[var(--foreground)] mb-1">Model Comparison</h2>
        <p className="text-xs text-[var(--muted-foreground)]/60 mb-4">
          Holdout: trained on matches to {modelMetrics.split.train.to}, scored on{' '}
          {modelMetrics.split.holdout.n_matches.toLocaleString()} later matches
          ({modelMetrics.split.holdout.from} – {modelMetrics.split.holdout.to})
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[300px]">
            <thead>
              <tr className="text-[var(--muted-foreground)] text-xs border-b border-[var(--border)]">
                <th className="text-left pb-2 font-medium">Model</th>
                <th className="text-right pb-2 font-medium">Hit Rate</th>
                <th className="text-right pb-2 font-medium">Brier (3-outcome, 0–2)</th>
              </tr>
            </thead>
            <tbody>
              {comparisonRows.map((row, i) => (
                <tr key={row.key} className={i < comparisonRows.length - 1 ? 'border-b border-[var(--border)]' : ''}>
                  <td className="py-2.5 text-[var(--foreground)]">
                    {row.name}
                    {!row.predicts_draws && <span className="text-[var(--muted-foreground)]/60 text-xs"> · H/A only</span>}
                  </td>
                  <td className={`py-2.5 text-right tabular-nums font-medium ${row.hit_rate === bestHitRate ? 'text-[var(--chart-2)]' : 'text-[var(--muted-foreground)]'}`}>
                    {(row.hit_rate * 100).toFixed(2)}%
                  </td>
                  <td className={`py-2.5 text-right tabular-nums font-medium ${row.brier != null && row.brier === bestBrier ? 'text-[var(--chart-2)]' : 'text-[var(--muted-foreground)]'}`}>
                    {row.brier != null ? row.brier.toFixed(4) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-[var(--muted-foreground)]/60 mt-3">
          Hit rate: share of matches where the model's most likely outcome (H/D/A) happened.
          Brier: 3-outcome score on a 0–2 scale, lower is better; guessing ⅓ each scores 0.667.
          Elo and Glicko-2 give no draw probability, so they have no 3-outcome Brier (—) and every draw counts as a miss.
        </p>
      </div>
      )}

      {/* Feature Importance */}
      {featImportance && (
        <div className="fc-card p-3 md:p-5">
          <h2 className="text-base font-semibold text-[var(--foreground)] mb-1">Feature Importance</h2>
          <p className="text-xs text-[var(--muted-foreground)] mb-4">
            Top 15 XGBoost features by gain importance ({featImportance.n_features} total). Method: {featImportance.method}.
          </p>
          <ResponsiveContainer width="100%" height={420}>
            <BarChart
              data={featImportance.features.slice(0, 15)}
              layout="vertical"
              margin={{ top: 4, right: 48, bottom: 4, left: 8 }}
              barCategoryGap="20%"
            >
              <CartesianGrid stroke={CHART.grid} horizontal={false} vertical={true} />
              <XAxis
                type="number"
                domain={[0, 'dataMax']}
                tickFormatter={v => `${(v * 100).toFixed(1)}%`}
                {...AXIS}
              />
              <YAxis
                type="category"
                dataKey="feature"
                width={170}
                {...AXIS}
              />
              <Tooltip content={<FeatImportTooltip />} cursor={{ fill: 'rgba(241,238,228,0.04)' }} />
              <Bar dataKey="importance" radius={[0, 4, 4, 0]}>
                {featImportance.features.slice(0, 15).map((entry, idx) => (
                  <Cell key={entry.feature} fill={idx < 5 ? CHART.coral : CHART.neutral} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Value Bets P&L */}
      {pnlData && (() => {
        const positive = pnlData.final_pnl >= 0
        const lineColor = positive ? CHART.green : CHART.red
        return (
          <div className="fc-card p-3 md:p-5">
            <div className="text-xs text-[var(--muted-foreground)] mb-3 bg-[var(--secondary)] rounded-lg p-3">
              <p className="text-[var(--foreground)] font-medium mb-1">Why does this show a loss?</p>
              <p>This simulation bets £1 on every match where our model finds more than 5% edge — that's 3,983 bets across about 2.6 years, or about 4 per day. In reality, no bettor would back every single selection. The negative result comes from three things: (1) Bet365 pre-match odds include bookmaker margin already baked in, (2) too many bets dilute the genuine edges with noise, and (3) average odds of 3.34 means mostly backing underdogs where variance is high.</p>
            </div>
            <h2 className="text-base font-semibold text-[var(--foreground)] mb-1">Value Bets P&amp;L Simulation</h2>
            <p className="text-xs text-[var(--muted-foreground)] mb-4">£1 flat stake on value bets only (EV &gt; 5%)</p>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
              <StatCard
                label="Final P&L (backtest)"
                value={`${positive ? '+' : ''}£${pnlData.final_pnl.toFixed(2)}`}
                color={positive ? 'text-[var(--chart-2)]' : 'text-[var(--chart-5)]'}
                sub={`simulated, on £${pnlData.total_bets.toLocaleString()} staked`}
              />
              <StatCard
                label="Total Bets"
                value={pnlData.total_bets.toLocaleString()}
                color="text-[var(--foreground)]"
                sub="Value bets identified"
              />
              <StatCard
                label="ROI (backtest)"
                value={`${pnlData.roi >= 0 ? '+' : ''}${pnlData.roi.toFixed(2)}%`}
                color={pnlData.roi >= 0 ? 'text-[var(--chart-2)]' : 'text-[var(--chart-5)]'}
                sub="simulated flat stake — not a live return"
              />
              <StatCard
                label="Bet Win Rate"
                value={`${pnlData.win_rate.toFixed(1)}%`}
                color="text-[var(--muted-foreground)]"
                sub="Share of simulated bets that won"
              />
            </div>

            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={pnlData.chart} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
                <CartesianGrid {...GRID} />
                <XAxis
                  dataKey="match_number"
                  {...AXIS}
                  tickFormatter={v => v.toLocaleString()}
                  label={{ value: 'Match number', position: 'insideBottom', offset: -4, fill: CHART.axis, fontSize: 11 }}
                />
                <YAxis
                  tickFormatter={v => `£${v}`}
                  {...AXIS}
                  width={56}
                />
                <Tooltip content={<PnlTooltip />} cursor={{ stroke: CHART.grid }} />
                <ReferenceLine y={0} stroke={CHART.neutral} strokeDasharray="5 4" />
                <Line
                  type="monotone"
                  dataKey="cumulative_pnl"
                  stroke={lineColor}
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 4, fill: lineColor, stroke: lineColor }}
                />
              </LineChart>
            </ResponsiveContainer>

            <div className="mt-3 space-y-1">
              <p className="text-xs text-center text-[var(--muted-foreground)]/60">
                Historical simulation only — past performance does not guarantee future results
              </p>
              <p className="text-xs text-center text-[var(--muted-foreground)]">
                ⚠ Note: Negative ROI reflects historical odds which include bookmaker margin.
              </p>
            </div>
          </div>
        )
      })()}
    </div>
  )
}
