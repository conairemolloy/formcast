import { useState, useEffect, useMemo } from 'react'
import api from '../api'
import { recentSeasons } from '../season'
import { Loader2 } from 'lucide-react'

const LEAGUES = [
  { id: null,           label: 'ALL' },
  { id: 'EPL',          label: 'EPL' },
  { id: 'Championship', label: 'Championship' },
  { id: 'LaLiga',       label: 'La Liga' },
  { id: 'Segunda',      label: 'Segunda' },
  { id: 'SerieA',       label: 'Serie A' },
  { id: 'SerieB',       label: 'Serie B' },
  { id: 'Bundesliga',   label: 'Bundesliga' },
  { id: 'Bundesliga2',  label: 'Bundesliga 2' },
  { id: 'Ligue1',       label: 'Ligue 1' },
  { id: 'Ligue2',       label: 'Ligue 2' },
  { id: 'ScottishPrem', label: 'Scottish' },
  { id: 'CL',           label: 'Champions League' },
  { id: 'DED',          label: 'Eredivisie' },
  { id: 'EC',           label: 'Euros' },
]

// Current season first (derived from today's date), then the three before it.
const SEASONS = [
  { id: null, label: 'All' },
  ...recentSeasons(4).map(s => ({ id: s, label: s })),
]

function fmt(val) {
  return val == null ? '—' : val
}

function isBlank(v) {
  return v == null || (typeof v === 'number' && isNaN(v))
}

function pair(h, a) {
  if (isBlank(h) && isBlank(a)) return '—'
  return `${isBlank(h) ? '?' : h}-${isBlank(a) ? '?' : a}`
}

function Cards({ yellows, reds }) {
  if (isBlank(yellows) && isBlank(reds)) return <span className="text-[var(--muted-foreground)]/60">—</span>
  const y = isBlank(yellows) ? 0 : yellows
  const r = isBlank(reds) ? 0 : reds
  return (
    <span>
      {y > 0 && <span>{y}🟨</span>}
      {y === 0 && <span className="text-[var(--muted-foreground)]">0🟨</span>}
      {' '}
      {r > 0 && <span>{r}🟥</span>}
      {r === 0 && <span className="text-[var(--muted-foreground)]/60">0🟥</span>}
    </span>
  )
}

function rowBorderStyle(result) {
  if (result === 'H') return { borderLeft: '3px solid color-mix(in srgb, var(--chart-2) 45%, transparent)' }
  if (result === 'A') return { borderLeft: '3px solid color-mix(in srgb, var(--chart-5) 40%, transparent)' }
  return { borderLeft: '3px solid transparent' }
}

export default function Matches() {
  const [rows, setRows]       = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState(null)
  const [league, setLeague]   = useState(null)
  const [season, setSeason]   = useState(null)
  const [teamSearch, setTeamSearch] = useState('')
  const [limit, setLimit]     = useState(50)

  // Reset limit when filters change
  useEffect(() => { setLimit(50) }, [league, season])

  useEffect(() => {
    setLoading(true)
    setError(null)
    const params = new URLSearchParams({ limit })
    if (league) params.set('league', league)
    if (season) params.set('season', season)
    api.get(`/api/matches?${params}`)
      .then(res => setRows(Array.isArray(res.data?.data) ? res.data.data : []))
      .catch(() => setError('Failed to load match data'))
      .finally(() => setLoading(false))
  }, [league, season, limit])

  const filtered = useMemo(() => {
    if (!teamSearch.trim()) return rows
    const q = teamSearch.trim().toLowerCase()
    return rows.filter(r =>
      r.home_team?.toLowerCase().includes(q) ||
      r.away_team?.toLowerCase().includes(q)
    )
  }, [rows, teamSearch])

  const hasStats = (r) =>
    !isBlank(r.home_shots) || !isBlank(r.away_shots) ||
    !isBlank(r.home_shots_target) || !isBlank(r.away_shots_target) ||
    !isBlank(r.home_corners) || !isBlank(r.away_corners) ||
    !isBlank(r.home_yellows) || !isBlank(r.away_yellows) ||
    !isBlank(r.home_reds) || !isBlank(r.away_reds)

  return (
    <div className="fc-page space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex gap-1 flex-wrap">
          {LEAGUES.map(({ id, label }) => (
            <button
              key={label}
              onClick={() => setLeague(id)}
              className={`px-3 py-1.5 rounded text-sm font-medium transition-colors ${
                league === id
                  ? 'bg-[var(--primary)]/12 text-[var(--primary)] border border-[var(--primary)]/30'
                  : 'bg-[var(--card)] text-[var(--muted-foreground)] border border-[var(--border)] hover:text-[var(--foreground)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <select
          value={season ?? ''}
          onChange={e => setSeason(e.target.value || null)}
          className="fc-input rounded px-3 py-1.5 text-sm [color-scheme:dark]"
        >
          {SEASONS.map(({ id, label }) => (
            <option key={label} value={id ?? ''}>{label}</option>
          ))}
        </select>
        <input
          type="text"
          placeholder="Search team…"
          value={teamSearch}
          onChange={e => setTeamSearch(e.target.value)}
          className="fc-input rounded px-3 py-1.5 text-sm w-full sm:w-48"
        />
      </div>

      {!loading && !error && (
        <p className="text-xs text-[var(--muted-foreground)]">
          Showing{' '}
          <span className="text-[var(--foreground)] font-medium">{rows.length}</span>
          {teamSearch.trim() && filtered.length !== rows.length
            ? <> (<span className="text-[var(--foreground)] font-medium">{filtered.length}</span> matching search)</>
            : ''}{' '}
          matches
        </p>
      )}

      {loading && (
        <div className="flex justify-center py-16 text-[var(--muted-foreground)]">
          <Loader2 className="animate-spin w-6 h-6" />
        </div>
      )}

      {error && (
        <div className="text-[var(--chart-5)] text-sm py-4">{error}</div>
      )}

      {!loading && !error && Array.isArray(filtered) && (
        <div className="fc-card overflow-x-auto mb-2">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--card)]">
                <th className="text-left px-3 py-2.5 text-[var(--muted-foreground)] font-medium whitespace-nowrap">Date</th>
                <th className="text-right px-3 py-2.5 text-[var(--muted-foreground)] font-medium">Home</th>
                <th className="text-center px-3 py-2.5 text-[var(--muted-foreground)] font-medium">Score</th>
                <th className="text-left px-3 py-2.5 text-[var(--muted-foreground)] font-medium">Away</th>
                <th className="text-center px-3 py-2.5 text-[var(--muted-foreground)] font-medium whitespace-nowrap">Shots H-A</th>
                <th className="text-center px-3 py-2.5 text-[var(--muted-foreground)] font-medium whitespace-nowrap">On Target H-A</th>
                <th className="text-center px-3 py-2.5 text-[var(--muted-foreground)] font-medium whitespace-nowrap">Corners H-A</th>
                <th className="text-center px-3 py-2.5 text-[var(--muted-foreground)] font-medium whitespace-nowrap">Cards H / A</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="text-center py-10 text-[var(--muted-foreground)]">No matches found</td>
                </tr>
              )}
              {filtered.map((r, i) => {
                try {
                  return (
                    <tr
                      key={i}
                      style={rowBorderStyle(r.result)}
                      className="border-b border-[var(--border)] hover:bg-[var(--secondary)] transition-colors"
                    >
                      <td className="px-3 py-2.5 text-[var(--muted-foreground)] whitespace-nowrap tabular-nums">
                        {r.match_date ?? '—'}
                      </td>
                      <td className="px-3 py-2.5 text-right text-[var(--foreground)] font-medium">{r.home_team}</td>
                      <td className="px-3 py-2.5 text-center font-bold text-[var(--foreground)] tabular-nums whitespace-nowrap">
                        {!isBlank(r.home_goals) && !isBlank(r.away_goals)
                          ? `${r.home_goals}-${r.away_goals}`
                          : '—'}
                      </td>
                      <td className="px-3 py-2.5 text-left text-[var(--foreground)] font-medium">{r.away_team}</td>
                      {hasStats(r) ? (
                        <>
                          <td className="px-3 py-2.5 text-center text-[var(--foreground)] tabular-nums">{pair(r.home_shots, r.away_shots)}</td>
                          <td className="px-3 py-2.5 text-center text-[var(--foreground)] tabular-nums">{pair(r.home_shots_target, r.away_shots_target)}</td>
                          <td className="px-3 py-2.5 text-center text-[var(--foreground)] tabular-nums">{pair(r.home_corners, r.away_corners)}</td>
                          <td className="px-3 py-2.5 text-center whitespace-nowrap">
                            <Cards yellows={r.home_yellows} reds={r.home_reds} />
                            <span className="text-[var(--muted-foreground)]/60 mx-1">-</span>
                            <Cards yellows={r.away_yellows} reds={r.away_reds} />
                          </td>
                        </>
                      ) : (
                        <td colSpan={4} className="px-3 py-2.5 text-center text-[var(--muted-foreground)]/60 text-xs">
                          No stats available
                        </td>
                      )}
                    </tr>
                  )
                } catch {
                  return (
                    <tr key={i} className="border-b border-[var(--border)]">
                      <td colSpan={8} className="px-3 py-2.5 text-center text-[var(--muted-foreground)]/60 text-xs">
                        Error rendering row
                      </td>
                    </tr>
                  )
                }
              })}
            </tbody>
          </table>
        </div>
      )}
      {!loading && !error && rows.length >= limit && (
        <div className="flex justify-center pt-2">
          <button
            onClick={() => setLimit(l => l + 50)}
            disabled={loading}
            className="px-5 py-2 rounded-lg bg-[var(--card)] border border-[var(--border)] text-sm text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:border-[var(--primary)]/50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Load 50 more
          </button>
        </div>
      )}
    </div>
  )
}
