import { STAGES, stageIndex } from '../lib/stages'

// Lightweight SVG stand-in for the future 3D model: finished stages are solid,
// the current stage is outlined in the accent colour, later stages are ghosted.
const TYPES = {
  bungalow: { floors: 1, w: 220, fh: 58, roof: 'hip' },
  maisonette: { floors: 2, w: 190, fh: 50, roof: 'gable' },
  mansion: { floors: 2, w: 290, fh: 50, roof: 'hip' },
  flat: { floors: 4, w: 170, fh: 38, roof: 'flat' },
}
const G = 190 // ground line (y)

export default function HouseIllustration({ type = 'maisonette', stage }) {
  const t = TYPES[type] ?? TYPES.maisonette
  const cur = Math.max(0, stageIndex(stage))
  const st = (i) => (i < cur ? 'done' : i === cur ? 'now' : 'todo')
  const x0 = (400 - t.w) / 2
  const x1 = x0 + t.w
  const top = G - t.floors * t.fh
  const nWin = Math.max(2, Math.round(t.w / 55))
  const doorIdx = Math.floor(nWin / 2)
  const slot = t.w / nWin

  const roof =
    t.roof === 'gable'
      ? <polygon className="roof" points={`${x0 - 12},${top} ${x1 + 12},${top} ${x0 + t.w / 2},${top - 50}`} />
      : t.roof === 'hip'
        ? <polygon className="roof" points={`${x0 - 14},${top} ${x1 + 14},${top} ${x1 - 34},${top - 42} ${x0 + 34},${top - 42}`} />
        : <rect className="roof" x={x0 - 6} y={top - 9} width={t.w + 12} height="9" />

  const openings = []
  for (let f = 0; f < t.floors; f++) {
    const y = G - (f + 1) * t.fh + t.fh * 0.22
    for (let i = 0; i < nWin; i++) {
      const cx = x0 + (i + 0.5) * slot
      if (f === 0 && i === doorIdx)
        openings.push(<rect key={`d`} className="door" x={cx - 12} y={G - t.fh * 0.66} width="24" height={t.fh * 0.66} />)
      else openings.push(<rect key={`w${f}-${i}`} className="glass" x={cx - 11} y={y} width="22" height={t.fh * 0.4} />)
    }
  }

  const label = STAGES[cur]?.label
  return (
    <figure className="house">
      <svg viewBox="0 0 400 230" role="img" aria-label={`${type} house, currently at ${label}`}>
        <rect x="0" y={G} width="400" height="40" className="soil" />

        <g className={`ly ${st(0)}`}>
          <rect className="plot" x={x0 - 24} y={G - 3} width={t.w + 48} height="6" />
          {[x0 - 24, x1 + 24].map((x) => <rect key={x} className="peg" x={x - 1.5} y={G - 16} width="3" height="16" />)}
        </g>
        <g className={`ly ${st(1)}`}>
          <rect className="found" x={x0 - 6} y={G - 2} width={t.w + 12} height="12" />
        </g>
        <g className={`ly ${st(2)}`}>
          <rect className={'wall' + (cur >= 5 ? ' painted' : '')} x={x0} y={top} width={t.w} height={G - top - 2} />
          {Array.from({ length: t.floors - 1 }, (_, i) => (
            <line key={i} className="slab" x1={x0} x2={x1} y1={G - (i + 1) * t.fh} y2={G - (i + 1) * t.fh} />
          ))}
        </g>
        <g className={`ly ${st(3)}`}>{roof}</g>
        <g className={`ly ${st(4)}`}>{openings}</g>
        <g className={`ly ${st(5)}`}>
          {[x0 - 30, x1 + 30].map((x) => <circle key={x} className="bush" cx={x} cy={G - 9} r="11" />)}
          <rect className="path" x={x0 + doorIdx * slot + slot / 2 - 10} y={G - 1} width="20" height="9" />
        </g>
      </svg>
      <figcaption>Now: <strong>{label}</strong></figcaption>
    </figure>
  )
}
