import { useState, useEffect, useMemo } from 'react'
import api from '../api'
import { Loader2, CheckCircle2, XCircle, Zap } from 'lucide-react'
import Tooltip from './Tooltip'
import { formatOdds, impliedProbability, useOddsFormat } from '../oddsFormat'

function StatCard({ label, value, sub, tip }) {
  return (
    <div className="fc-card p-4">
      <p className="text-xs text-[var(--muted-foreground)] uppercase tracking-wider mb-1 flex items-center gap-0.5">
        {label}{tip && <Tooltip text={tip} />}
      </p>
      <p className="text-2xl font-bold tabular-nums text-[var(--foreground)]">{value ?? '—'}</p>
      {sub && <p className="text-xs text-[var(--muted-foreground)]/60 mt-0.5">{sub}</p>}
    </div>
  )
}

function EdgeBadge({ edge }) {
  if (edge > 0.10)
    return <span className="px-2 py-0.5 rounded text-xs font-medium bg-[var(--chart-2)]/15 text-[var(--chart-2)]">{(edge * 100).toFixed(1)}%</span>
  return <span className="px-2 py-0.5 rounded text-xs font-medium bg-[var(--chart-3)]/15 text-[var(--chart-3)]">{(edge * 100).toFixed(1)}%</span>
}

const OUTCOME_LABELS = { H: 'Home', D: 'Draw', A: 'Away' }
const OUTCOME_COLORS = {
  H: 'bg-[var(--muted)] text-[var(--muted-foreground)] border border-[var(--border)]',
  D: 'bg-[var(--muted)] text-[var(--muted-foreground)] border border-[var(--border)]',
  A: 'bg-[var(--muted)] text-[var(--muted-foreground)] border border-[var(--border)]',
}
const SORT_OPTIONS = [
  { value: 'edge', label: 'Edge' },
  { value: 'ev',   label: 'EV' },
  { value: 'odds', label: 'Odds' },
  { value: 'date', label: 'Date' },
]

function LiveBetCard({ bet, format }) {
  const outcome = bet.value_outcome
  const edge    = bet.value_edge
  const implied = bet.value_odds ? impliedProbability(bet.value_odds) : null

  return (
    <div className="fc-card p-4 flex flex-col gap-3 hover:border-[var(--primary)]/40 transition-colors">
      {/* Header row */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-[var(--foreground)] truncate">
            {bet.home_team} <span className="text-[var(--muted-foreground)] font-normal">vs</span> {bet.away_team}
          </p>
          <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
            {bet.league}
            {bet.match_date && (
              <span className="mx-1.5 text-[var(--muted-foreground)]/60">·</span>
            )}
            {bet.match_date && (
              <span className="font-mono">{bet.match_date}{bet.match_time ? ` ${bet.match_time}` : ''}</span>
            )}
          </p>
        </div>
        <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--chart-2)]/15 border border-[var(--chart-2)]/30 text-[var(--chart-2)] text-xs font-semibold shrink-0">
          <Zap className="w-3 h-3" />
          LIVE
        </span>
      </div>

      {/* Outcome badge */}
      <div>
        <span className={`inline-block px-2.5 py-1 rounded text-xs font-semibold ${OUTCOME_COLORS[outcome] ?? 'bg-[var(--muted)] text-[var(--muted-foreground)]'}`}>
          {OUTCOME_LABELS[outcome] ?? outcome} win
        </span>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-2 pt-1 border-t border-[var(--border)]">
        <div>
          <p className="text-xs text-[var(--muted-foreground)] mb-0.5">Model</p>
          <p className="text-sm font-semibold text-[var(--foreground)] tabular-nums">
            {bet.value_p_model != null ? `${(bet.value_p_model * 100).toFixed(1)}%` : '—'}
          </p>
        </div>
        <div>
          <p className="text-xs text-[var(--muted-foreground)] mb-0.5">Best odds</p>
          <p className="text-sm font-semibold text-[var(--foreground)] tabular-nums">
            {bet.value_odds != null ? formatOdds(bet.value_odds, format) : '—'}
          </p>
          {implied && (
            <p className="text-xs text-[var(--muted-foreground)] tabular-nums">{(implied * 100).toFixed(1)}% imp.</p>
          )}
        </div>
        <div className="text-right">
          <p className="text-xs text-[var(--muted-foreground)] mb-0.5">Edge</p>
          {edge != null ? <EdgeBadge edge={edge} /> : <span className="text-[var(--muted-foreground)] text-sm">—</span>}
        </div>
      </div>
    </div>
  )
}

export default function ValueBets() {
  const [bets, setBets]           = useState([])
  const [liveBets, setLiveBets]   = useState([])
  const [summary, setSummary]     = useState(null)
  const [loading, setLoading]     = useState(true)
  const [liveLoading, setLiveLoading] = useState(true)
  const [error, setError]         = useState(null)
  const [league, setLeague]       = useState('ALL')
  const [outcome, setOutcome]     = useState('ALL')
  const [wonFilter, setWonFilter] = useState('ALL')
  const [sortBy, setSortBy]       = useState('edge')
  const [minEdge, setMinEdge]     = useState(0.05)
  const [oddsFormat, updateOddsFormat] = useOddsFormat()

  useEffect(() => {
    Promise.all([
      api.get('/api/value-bets?limit=200'),
      api.get('/api/value-bets/summary'),
    ])
      .then(([betsRes, sumRes]) => {
        setBets(betsRes.data.data)
        setSummary(sumRes.data.data)
      })
      .catch(() => setError('Failed to load value bets'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    api.get('/api/live/value-bets')
      .then(res => setLiveBets(res.data.data ?? []))
      .catch(() => setLiveBets([]))
      .finally(() => setLiveLoading(false))
  }, [])

  const leagues = useMemo(() => {
    const s = new Set(bets.map(b => b.league).filter(Boolean))
    return ['ALL', ...Array.from(s).sort()]
  }, [bets])

  const filtered = useMemo(() => {
    let rows = bets
    if (league !== 'ALL')  rows = rows.filter(b => b.league === league)
    if (outcome !== 'ALL') rows = rows.filter(b => b.outcome === outcome)
    if (wonFilter === 'WON')  rows = rows.filter(b => b.won === 1)
    if (wonFilter === 'LOST') rows = rows.filter(b => b.won !== 1)
    rows = rows.filter(b => b.edge >= minEdge)
    return [...rows].sort((a, b) => {
      if (sortBy === 'edge') return b.edge - a.edge
      if (sortBy === 'ev')   return b.EV - a.EV
      if (sortBy === 'odds') return b.odds - a.odds
      if (sortBy === 'date') return b.match_date.localeCompare(a.match_date)
      return 0
    })
  }, [bets, league, outcome, wonFilter, sortBy, minEdge])

  const filteredStats = useMemo(() => {
    const withResult = filtered.filter(b => b.won !== null && b.won !== undefined)
    const won = withResult.filter(b => b.won === 1).length
    const meanEdge = filtered.length > 0
      ? filtered.reduce((s, b) => s + b.edge, 0) / filtered.length
      : null
    return {
      count: filtered.length,
      winRate: withResult.length > 0 ? (won / withResult.length * 100).toFixed(1) + '%' : null,
      meanEdge: meanEdge != null ? (meanEdge * 100).toFixed(1) + '%' : null,
    }
  }, [filtered])

  if (loading) return (
    <div className="flex items-center justify-center h-64 gap-3 text-[var(--muted-foreground)]">
      <Loader2 className="w-6 h-6 animate-spin" />
      Loading value bets…
    </div>
  )
  if (error) return <div className="text-[var(--chart-5)] p-6">{error}</div>

  return (
    <div className="fc-page space-y-5">
      <h1 className="text-xl font-semibold text-[var(--foreground)]">Value Bets</h1>

      {/* ── Live value bets ──────────────────────────────────── */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-semibold text-[var(--foreground)]">Live Value Bets</h2>
          <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--chart-2)]/15 border border-[var(--chart-2)]/30 text-[var(--chart-2)] text-xs font-semibold">
            <Zap className="w-3 h-3" />
            LIVE
          </span>
        </div>

        {liveLoading ? (
          <div className="flex items-center gap-2 text-[var(--muted-foreground)] text-sm py-4">
            <Loader2 className="w-4 h-4 animate-spin" />
            Checking current fixtures…
          </div>
        ) : liveBets.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {liveBets.map((bet, i) => (
              <LiveBetCard key={i} bet={bet} format={oddsFormat} />
            ))}
          </div>
        ) : (
          <div className="fc-card px-4 py-5 text-center">
            <p className="text-[var(--muted-foreground)] text-sm">No value bets identified in current fixtures</p>
          </div>
        )}

        <p className="text-xs text-[var(--muted-foreground)]/60">
          Updated weekly — next refresh Monday 6am UTC
        </p>
      </section>

      {/* ── Historical tracker ───────────────────────────────── */}
      <div className="bg-[var(--chart-3)]/10 border border-[var(--chart-3)]/30 rounded-lg px-4 py-3 flex items-start gap-3">
        <span className="text-[var(--chart-3)] text-sm mt-0.5">ℹ</span>
        <div>
          <p className="text-sm font-medium text-[var(--chart-3)]">Backtest simulation — these bets were not placed live</p>
          <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
            Simulated bets on past matches (from 30 Mar 2024) where the model's probability
            exceeded the bookmaker's margin-adjusted implied probability by 5%+, priced at
            Bet365 pre-match odds. Results are the real match outcomes; the bets themselves
            were never published or placed.
          </p>
        </div>
      </div>

      {/* Overall summary */}
      {summary && (
        <div className="grid grid-cols-3 gap-4">
          <StatCard label="Total Bets" value={summary.total_bets} />
          <StatCard label="Bet Win Rate" value={summary.win_rate != null ? `${(summary.win_rate * 100).toFixed(1)}%` : null} />
          <StatCard label="ROI / Bet (backtest)"  value={summary.roi != null ? `${summary.roi > 0 ? '+' : ''}${summary.roi.toFixed(3)}` : null} />
          {/* "Mean CLV" removed: value_bets.csv `clv` is log(p_model / implied) — the
              model's own edge, not closing-line value (no closing odds exist). */}
        </div>
      )}

      {/* League filter */}
      <div className="flex gap-2 flex-wrap">
        {leagues.map(l => (
          <button
            key={l}
            onClick={() => setLeague(l)}
            className={`px-3 py-1.5 rounded text-sm font-medium transition-colors ${
              league === l
                ? 'bg-[var(--primary)]/12 text-[var(--primary)] border border-[var(--primary)]/30'
                : 'bg-[var(--card)] text-[var(--muted-foreground)] border border-[var(--border)] hover:text-[var(--foreground)]'
            }`}
          >
            {l}
          </button>
        ))}
      </div>

      {/* Filters row */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="flex gap-1">
          {['ALL', 'H', 'D', 'A'].map(o => (
            <button
              key={o}
              onClick={() => setOutcome(o)}
              className={`px-3 py-1.5 rounded text-sm font-medium transition-colors ${
                outcome === o
                  ? 'bg-[var(--primary)]/12 text-[var(--primary)] border border-[var(--primary)]/30'
                  : 'bg-[var(--card)] text-[var(--muted-foreground)] border border-[var(--border)] hover:text-[var(--foreground)]'
              }`}
            >
              {o === 'ALL' ? 'All' : OUTCOME_LABELS[o]}
            </button>
          ))}
        </div>

        <div className="flex gap-1">
          {[['ALL', 'All'], ['WON', 'Won'], ['LOST', 'Lost']].map(([val, label]) => (
            <button
              key={val}
              onClick={() => setWonFilter(val)}
              className={`px-3 py-1.5 rounded text-sm font-medium transition-colors ${
                wonFilter === val
                  ? 'bg-[var(--primary)]/12 text-[var(--primary)] border border-[var(--primary)]/30'
                  : 'bg-[var(--card)] text-[var(--muted-foreground)] border border-[var(--border)] hover:text-[var(--foreground)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex gap-1">
          {[['decimal', 'Dec'], ['fractional', 'Frac'], ['american', 'US']].map(([val, label]) => (
            <button
              key={val}
              onClick={() => updateOddsFormat(val)}
              className={`px-3 py-1.5 rounded text-sm font-medium transition-colors ${
                oddsFormat === val
                  ? 'bg-[var(--primary)]/12 text-[var(--primary)] border border-[var(--primary)]/30'
                  : 'bg-[var(--card)] text-[var(--muted-foreground)] border border-[var(--border)] hover:text-[var(--foreground)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 ml-auto">
          <span className="text-xs text-[var(--muted-foreground)]">Sort</span>
          <select
            value={sortBy}
            onChange={e => setSortBy(e.target.value)}
            className="fc-input rounded px-2 py-1.5 text-sm"
          >
            {SORT_OPTIONS.map(o => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Min edge */}
      <div className="flex items-center gap-3">
        <span className="text-xs text-[var(--muted-foreground)] shrink-0">Min Edge</span>
        <input
          type="range"
          min={0.05}
          max={0.30}
          step={0.01}
          value={minEdge}
          onChange={e => setMinEdge(parseFloat(e.target.value))}
          className="w-40 accent-[var(--primary)]"
        />
        <span className="text-sm font-mono text-[var(--primary)] w-12">{(minEdge * 100).toFixed(0)}%</span>
        <span className="ml-auto text-sm text-[var(--muted-foreground)]">
          Showing{' '}
          <span className="text-[var(--foreground)] font-medium">{filteredStats.count}</span>
          {filteredStats.count !== bets.length && ` of ${bets.length}`}
          {' '}bets
          {filteredStats.winRate && <span className="mx-2 text-[var(--muted-foreground)]/60">·</span>}
          {filteredStats.winRate && <span>Win rate: <span className="text-[var(--foreground)]">{filteredStats.winRate}</span></span>}
          {filteredStats.meanEdge && <span className="mx-2 text-[var(--muted-foreground)]/60">·</span>}
          {filteredStats.meanEdge && <span>Mean edge: <span className="text-[var(--foreground)]">{filteredStats.meanEdge}</span></span>}
        </span>
      </div>

      {/* Table */}
      <div className="fc-card overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-[var(--card)] border-b border-[var(--border)]">
              <th className="px-4 py-3 text-left text-[var(--muted-foreground)] font-medium">Date</th>
              <th className="px-4 py-3 text-left text-[var(--muted-foreground)] font-medium">Fixture</th>
              <th className="px-4 py-3 text-center text-[var(--muted-foreground)] font-medium">Out</th>
              <th className="px-4 py-3 text-right text-[var(--muted-foreground)] font-medium">
                <span className="inline-flex items-center justify-end">Model %<Tooltip text="Model Probability — the ensemble's estimated probability of this outcome" /></span>
              </th>
              <th className="px-4 py-3 text-right text-[var(--muted-foreground)] font-medium">
                <span className="inline-flex items-center justify-end">Odds<Tooltip text="Bookmaker Odds — decimal odds offered by the market (e.g. 2.50 = 3/2)" /></span>
              </th>
              <th className="px-4 py-3 text-right text-[var(--muted-foreground)] font-medium">
                <span className="inline-flex items-center justify-end">Edge<Tooltip text="Edge — difference between model probability and implied bookmaker probability. Positive edge means the model thinks this outcome is underpriced." /></span>
              </th>
              <th className="px-4 py-3 text-right text-[var(--muted-foreground)] font-medium">
                <span className="inline-flex items-center justify-end">EV<Tooltip text="Expected Value — average profit per £1 staked if this edge is real. EV > 0 means positive expectation over many bets." /></span>
              </th>
              <th className="px-4 py-3 text-center text-[var(--muted-foreground)] font-medium">
                <span className="inline-flex items-center justify-center">Result<Tooltip text="Whether this bet won or lost" /></span>
              </th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((b, i) => (
              <tr key={i} className="border-b border-[var(--border)] hover:bg-[var(--secondary)] transition-colors">
                <td className="px-4 py-3 text-[var(--muted-foreground)] font-mono text-xs">{b.match_date}</td>
                <td className="px-4 py-3 text-[var(--foreground)]">
                  <span className="font-medium">{b.home_team}</span>
                  <span className="text-[var(--muted-foreground)] mx-1">vs</span>
                  <span className="font-medium">{b.away_team}</span>
                </td>
                <td className="px-4 py-3 text-center">
                  <span className="px-2 py-0.5 rounded bg-[var(--muted)] text-[var(--foreground)] text-xs font-mono">{b.outcome}</span>
                </td>
                <td className="px-4 py-3 text-right text-[var(--foreground)] tabular-nums">
                  {(b.p_model * 100).toFixed(1)}%
                </td>
                <td className="px-4 py-3 text-right text-[var(--foreground)] tabular-nums">
                  {formatOdds(b.odds, oddsFormat)}
                  {b.odds > 1 && (
                    <span className="text-[var(--muted-foreground)]/60 text-xs ml-1">({(impliedProbability(b.odds) * 100).toFixed(1)}% impl.)</span>
                  )}
                </td>
                <td className="px-4 py-3 text-right"><EdgeBadge edge={b.edge} /></td>
                <td className="px-4 py-3 text-right text-[var(--foreground)] tabular-nums">
                  {b.EV > 0
                    ? <span className="text-[var(--chart-2)]">+{b.EV.toFixed(3)}</span>
                    : <span className="text-[var(--chart-5)]">{b.EV.toFixed(3)}</span>
                  }
                </td>
                <td className="px-4 py-3 text-center">
                  {b.won === 1
                    ? <CheckCircle2 className="w-4 h-4 text-[var(--chart-2)] mx-auto" />
                    : <XCircle className="w-4 h-4 text-[var(--chart-5)] mx-auto" />
                  }
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
