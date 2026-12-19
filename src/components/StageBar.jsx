import { STAGES, stageIndex } from '../lib/stages'

// Six small segments, one per build stage: finished stages full, the current one partly filled.
export default function StageBar({ stage, stageProgress }) {
  const cur = stageIndex(stage)
  return (
    <div className="stagebar" aria-hidden="true">
      {STAGES.map((s, i) => (
        <span key={s.key} title={s.label}>
          <i style={{ width: i < cur ? '100%' : i === cur ? `${stageProgress}%` : '0%' }} />
        </span>
      ))}
    </div>
  )
}
