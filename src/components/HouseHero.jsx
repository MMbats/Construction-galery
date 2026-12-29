import { lazy, Suspense, useState } from 'react'
import { STAGES, stageIndex } from '../lib/stages'
import { has3d, MODELS } from '../lib/models'
import HouseIllustration from './HouseIllustration'
import ErrorBoundary from './ErrorBoundary'

// The 3D code is only downloaded if a real model exists for this house type AND the user taps "View in 3D".
const House3D = lazy(() => import('./House3D'))
const VillaExplore = lazy(() => import('./VillaExplore'))

const fmt = (d) => new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

export default function HouseHero({ house, lastUpdate, updates }) {
  const [show3d, setShow3d] = useState(false)
  const [explore, setExplore] = useState(false)
  const flat = <HouseIllustration type={house.house_type} stage={house.current_stage} stageProgress={house.stage_progress} />
  const i = stageIndex(house.current_stage)

  return (
    <section className="card hero">
      <div className="bar">
        <h2>{house.name}</h2>
        <span className="row">
          {has3d(house.house_type) && house.house_type === 'villa' && (
            <button className="secondary small" onClick={() => setExplore((v) => !v)}>
              {explore ? 'Close tour' : 'Explore the villa'}
            </button>
          )}
          {has3d(house.house_type) && (
            <button className="secondary small" onClick={() => setShow3d((v) => !v)}>
              {show3d ? 'Simple view' : 'View in 3D'}
            </button>
          )}
        </span>
      </div>
      {explore && (
        <ErrorBoundary fallback={<p className="muted">3D could not load on this device.</p>}>
          <Suspense fallback={<p className="center muted">Loading the villa…</p>}>
            <VillaExplore />
          </Suspense>
        </ErrorBoundary>
      )}
      {show3d && has3d(house.house_type) ? (
        <ErrorBoundary fallback={flat}>
          <Suspense fallback={<p className="center muted">Loading 3D…</p>}>
            <House3D type={house.house_type} stage={house.current_stage} stageProgress={house.stage_progress} url={MODELS[house.house_type]} />
          </Suspense>
        </ErrorBoundary>
      ) : (
        flat
      )}
      <div className="progress" role="progressbar" aria-valuenow={house.progress_percent} aria-valuemin="0" aria-valuemax="100">
        <div style={{ width: house.progress_percent + '%' }} />
      </div>
      <p className="muted center-text">
        {STAGES[i]?.label}: <strong>{house.stage_progress}%</strong> of this stage done
      </p>
      <div className="stats">
        <div><strong>{house.progress_percent}%</strong><small>Whole house</small></div>
        <div><strong>{i + 1}/{STAGES.length}</strong><small>Stage</small></div>
        <div><strong>{lastUpdate ? fmt(lastUpdate) : '-'}</strong><small>Last update</small></div>
        <div><strong>{updates ?? '-'}</strong><small>Updates</small></div>
      </div>
    </section>
  )
}
