import { useState, useEffect, useMemo } from 'react'
import api from '../api'
import { Loader2 } from 'lucide-react'
import Tooltip from './Tooltip'

const LEAGUES = [
  { id: 'EPL',        label: 'EPL' },
  { id: 'LaLiga',     label: 'LaLiga' },
  { id: 'SerieA',     label: 'Serie A' },
  { id: 'Bundesliga', label: 'Bundesliga' },
  { id: 'Ligue1',     label: 'Ligue 1' },
]

function PctBadge({ value, highColor, threshold = 50 }) {
  if (value === 0) return <span className="text-[var(--muted-foreground)]/60 tabular-nums">{value.toFixed(1)}%</span>
  const active = value > threshold
  const colors = {
    green: 'bg-[var(--chart-2)]/15 text-[var(--chart-2)]',
    blue:  'bg-[var(--muted)] text-[var(--muted-foreground)]',
    red:   'bg-[var(--chart-5)]/15 text-[var(--chart-5)]',
  }
  if (active) {
    return (
      <span className={`px-2 py-0.5 rounded text-xs font-medium tabular-nums ${colors[highColor]}`}>
        {value.toFixed(1)}%
      </span>
    )
  }
  return <span className="text-[var(--muted-foreground)] tabular-nums text-xs">{value.toFixed(1)}%</span>
}

function leftBorderStyle(pos) {
  if (pos < 4)  return { borderLeft: '3px solid color-mix(in srgb, var(--chart-2) 50%, transparent)' }
  if (pos < 6)  return { borderLeft: '3px solid color-mix(in srgb, var(--chart-3) 50%, transparent)' }
  return { borderLeft: '3px solid transparent' }
}

export default function Tournament() {
  const [rows, setRows]       = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState(null)
  const [league, setLeague]   = useState('EPL')

  useEffect(() => {
    setLoading(true)
    setError(null)
    api.get(`/api/tournament?league=${league}`)
      .then(res => setRows(res.data.data))
      .catch(() => setError('Failed to load tournament data'))
      .finally(() => setLoading(false))
  }, [league])

  const season = rows[0]?.season ?? null

  const matchStats = useMemo(() => {
    if (rows.length === 0 || rows[0].matches_played == null) return null
    return { played: rows[0].matches_played, remaining: rows[0].matches_remaining }
  }, [rows])

  const seasonComplete = matchStats?.remaining === 0

  return (
    <div className="fc-page space-y-5">
      {/* Header */}
      <div>
        <div className="flex items-baseline gap-3">
          <h1 className="text-xl font-semibold text-[var(--foreground)]">Tournament Simulator</h1>
          {season && <span className="text-sm text-[var(--muted-foreground)] font-mono">{season}</span>}
        </div>
        {matchStats && (
          <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
            {matchStats.played} matches played · {matchStats.remaining} remaining
          </p>
        )}
      </div>

      {/* League selector */}
      <div className="flex gap-2">
        {LEAGUES.map(l => (
          <button
            key={l.id}
            onClick={() => setLeague(l.id)}
            className={`px-3 py-1.5 rounded text-sm font-medium transition-colors ${
              league === l.id
                ? 'bg-[var(--primary)]/12 text-[var(--primary)] border border-[var(--primary)]/30'
                : 'bg-[var(--card)] text-[var(--muted-foreground)] border border-[var(--border)] hover:text-[var(--foreground)]'
            }`}
          >
            {l.label}
          </button>
        ))}
      </div>

      {seasonComplete && !loading && (
        <div className="flex items-start gap-2 rounded-lg border border-[var(--chart-3)]/30 bg-[var(--chart-3)]/10 px-4 py-3 text-sm text-[var(--chart-3)]">
          <span className="shrink-0">⚠</span>
          <span>Season complete — showing final standings. Re-run <code className="font-mono text-[var(--chart-3)]">tournament_simulator.py</code> to update for next season.</span>
        </div>
      )}

      {loading && (
        <div className="flex items-center justify-center h-64 gap-3 text-[var(--muted-foreground)]">
          <Loader2 className="w-6 h-6 animate-spin" />
          Loading simulation…
        </div>
      )}
      {error && <div className="text-[var(--chart-5)] p-6">{error}</div>}

      {!loading && !error && (
        <>
          {/* Legend */}
          <div className="flex gap-4 text-xs text-[var(--muted-foreground)]">
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-3 h-3 rounded-sm" style={{ background: 'color-mix(in srgb, var(--chart-2) 35%, transparent)' }} />
              Champions League (top 4)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-3 h-3 rounded-sm" style={{ background: 'color-mix(in srgb, var(--chart-3) 35%, transparent)' }} />
              Europa League (5–6)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-3 h-3 rounded-sm bg-[var(--chart-5)]/20" />
              Relegated
            </span>
          </div>

          <div className="fc-card overflow-x-auto">
            <table className="w-full text-sm min-w-[640px]">
              <thead>
                <tr className="bg-[var(--card)] border-b border-[var(--border)]">
                  <th className="px-4 py-3 text-left text-[var(--muted-foreground)] font-medium w-10">Pos</th>
                  <th className="px-4 py-3 text-left text-[var(--muted-foreground)] font-medium">Team</th>
                  <th className="px-4 py-3 text-right text-[var(--muted-foreground)] font-medium">Pts</th>
                  <th className="px-4 py-3 text-right text-[var(--muted-foreground)] font-medium">GD</th>
                  <th className="px-4 py-3 text-right text-[var(--muted-foreground)] font-medium">
                    Win%<Tooltip text="Championship probability across 100,000 Monte Carlo simulations" />
                  </th>
                  <th className="px-4 py-3 text-right text-[var(--muted-foreground)] font-medium">
                    Top 4%<Tooltip text="Top 4 finish probability — Champions League qualification" />
                  </th>
                  <th className="px-4 py-3 text-right text-[var(--muted-foreground)] font-medium">
                    Top 6%<Tooltip text="Top 6 finish probability — European competition places" />
                  </th>
                  <th className="px-4 py-3 text-right text-[var(--muted-foreground)] font-medium">
                    Relegation%<Tooltip text="Bottom 3 finish probability — relegation to lower division" />
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, i) => {
                  const isChampion  = row.win_pct === 100
                  const isRelegated = row.relegation_pct === 100
                  const rowBg = isChampion
                    ? 'bg-[var(--chart-2)]/8'
                    : isRelegated
                    ? 'bg-[var(--chart-5)]/8'
                    : ''

                  return (
                    <tr
                      key={row.team}
                      className={`border-b border-[var(--border)] hover:bg-[var(--secondary)] transition-colors ${rowBg}`}
                      style={leftBorderStyle(i)}
                    >
                      <td className="px-4 py-3 text-[var(--muted-foreground)] tabular-nums">{i + 1}</td>
                      <td className="px-4 py-3 text-[var(--foreground)] font-medium">{row.team}</td>
                      <td className="px-4 py-3 text-right text-[var(--foreground)] font-semibold tabular-nums">{row.current_pts}</td>
                      <td className="px-4 py-3 text-right text-[var(--foreground)] tabular-nums">
                        {row.current_gd > 0 ? `+${row.current_gd}` : row.current_gd}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <PctBadge value={row.win_pct} highColor="green" />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <PctBadge value={row.top4_pct} highColor="blue" />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <PctBadge value={row.top6_pct} highColor="blue" />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <PctBadge value={row.relegation_pct} highColor="red" />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}
