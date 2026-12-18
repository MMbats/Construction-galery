import { lazy, Suspense, useState } from 'react'
import { STAGES, stageIndex } from '../lib/stages'
import HouseIllustration from './HouseIllustration'
import ErrorBoundary from './ErrorBoundary'

// The 3D code (~150 KB) is only downloaded if the user taps "View in 3D": kind to weak mobile data.
const House3D = lazy(() => import('./House3D'))

const fmt = (d) => new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

export default function HouseHero({ house, lastUpdate, updates }) {
  const [show3d, setShow3d] = useState(false)
  const flat = <HouseIllustration type={house.house_type} stage={house.current_stage} percent={house.progress_percent} />
  const n = stageIndex(house.current_stage) + 1

  return (
    <section className="card hero">
      <div className="bar">
        <h2>{house.name}</h2>
        <button className="secondary small" onClick={() => setShow3d((v) => !v)}>
          {show3d ? 'Simple view' : 'View in 3D'}
        </button>
      </div>
      {show3d ? (
        <ErrorBoundary fallback={flat}>
          <Suspense fallback={<p className="center muted">Loading 3D…</p>}>
            <House3D type={house.house_type} stage={house.current_stage} percent={house.progress_percent} />
          </Suspense>
        </ErrorBoundary>
      ) : (
        flat
      )}
      <div className="progress" role="progressbar" aria-valuenow={house.progress_percent} aria-valuemin="0" aria-valuemax="100">
        <div style={{ width: house.progress_percent + '%' }} />
      </div>
      <div className="stats">
        <div><strong>{house.progress_percent}%</strong><small>Complete</small></div>
        <div><strong>{n}/{STAGES.length}</strong><small>Stage</small></div>
        <div><strong>{lastUpdate ? fmt(lastUpdate) : '-'}</strong><small>Last update</small></div>
        <div><strong>{updates ?? '-'}</strong><small>Updates</small></div>
      </div>
    </section>
  )
}
