import { lazy, Suspense, useState } from 'react'
import { Link } from 'react-router-dom'
import { STAGES, stageIndex } from '../lib/stages'
import { progressColor } from '../lib/layouts'
import ErrorBoundary from './ErrorBoundary'

const Estate3D = lazy(() => import('./Estate3D'))

// The whole estate on one plan: every plot coloured by how far its house is.
// Tap a plot to see its stage and jump to the house. Plots without a house record show as empty.
export default function EstateMap({ layout, houses, links = true, canReport = true, initialView = 'plan' }) {
  const [view, setView] = useState(initialView)
  const [sel, setSel] = useState(null)
  const byPlot = Object.fromEntries(houses.map((h) => [h.unit_number, h]))
  const picked = sel != null ? byPlot[sel] : null
  const b = layout.bounds

  return (
    <section className="card estate">
      <div className="bar">
        <h2>Estate plan</h2>
        <div className="seg">
          <button className={view === 'plan' ? 'on' : ''} onClick={() => setView('plan')}>Plan</button>
          <button className={view === '3d' ? 'on' : ''} onClick={() => setView('3d')}>3D</button>
        </div>
      </div>

      {view === 'plan' ? (
        <svg className="estate-svg" viewBox={`${b.x} ${b.y} ${b.w} ${b.h}`} role="img" aria-label={`${layout.title} plot plan`}>
          <rect x={b.x} y={b.y} width={b.w} height={b.h} className="es-ground" />
          {layout.roads.map((r, i) => (
            <rect key={i} x={r.x} y={r.y} width={r.w} height={r.h} className="es-road" />
          ))}
          <circle cx={layout.roundabout.x} cy={layout.roundabout.y} r={layout.roundabout.r} className="es-green" />
          {layout.amenities.map((a) => (
            <g key={a.label}>
              <rect x={a.x + 3} y={a.y + 3} width={a.w - 6} height={a.h - 6} rx="8" className={a.kind === 'yard' ? 'es-yard' : 'es-green'} />
              <text x={a.x + a.w / 2} y={a.y + a.h / 2} className="es-amenity">{a.label}</text>
            </g>
          ))}
          <text x={layout.gate.x} y={layout.gate.y - 8} className="es-amenity">{layout.gate.label}</text>
          {layout.plots.map((p) => {
            const h = byPlot[p.n]
            const pct = h?.progress_percent ?? 0
            return (
              <g key={p.n} className={'es-plot' + (sel === p.n ? ' on' : '') + (h ? '' : ' none')} onClick={() => setSel(p.n)}>
                <rect x={p.x + 2} y={p.y + 2} width={p.w - 4} height={p.h - 4} rx="3" fill={layout.special[p.n] ? '#cfe4f4' : progressColor(h ? pct : 0)} />
                {h?.needsWork > 0 && <circle cx={p.x + p.w - 10} cy={p.y + 10} r="5" className="es-issue" />}
                <text x={p.x + p.w / 2} y={p.y + p.h / 2} className={pct > 55 ? 'light' : ''}>{p.n}</text>
                <title>{`Plot ${p.n}` + (h ? ` · ${pct}%` : ' · no house record yet')}</title>
              </g>
            )
          })}
        </svg>
      ) : (
        <ErrorBoundary fallback={<p className="muted">3D view could not load on this device.</p>}>
          <Suspense fallback={<div className="estate-3d loading">Loading 3D…</div>}>
            <Estate3D layout={layout} byPlot={byPlot} selected={sel} onSelect={setSel} />
          </Suspense>
        </ErrorBoundary>
      )}

      <div className="es-legend">
        <span><i style={{ background: progressColor(0) }} /> Not started</span>
        <span className="es-ramp"><i />0 → 100%</span>
        <span><i className="es-issue-dot" /> Issue to fix</span>
      </div>

      {sel != null && (
        <div className="es-picked">
          <strong>Plot {sel}{layout.special[sel] ? ` · ${layout.special[sel]}` : ''}</strong>
          {picked ? (
            <>
              <span className="muted">
                {picked.name} · {picked.progress_percent}% · {STAGES[stageIndex(picked.current_stage)]?.label} ({picked.stage_progress}% of stage)
              </span>
              {links && (
                <span className="row">
                  {canReport && <Link className="btnlink" to={`/report?house=${picked.id}`}>New report</Link>}
                  <Link className="btnlink secondary" to={`/dashboard?house=${picked.id}`}>Open house</Link>
                </span>
              )}
            </>
          ) : (
            <span className="muted">No house record for this plot yet. Add it under Add houses.</span>
          )}
        </div>
      )}
    </section>
  )
}
