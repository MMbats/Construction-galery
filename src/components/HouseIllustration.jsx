import { STAGES, stageIndex } from '../lib/stages'

// Flat elevation drawing, technical style: finished stages solid, the current stage in amber,
// later stages dashed grey. While the walls stage is current they rise with the progress %.
// Colours for each state live in index.css (.ly.done / .ly.now / .ly.todo).
const TYPES = {
  bungalow: { floors: 1, w: 220, fh: 58, roof: 'hip' },
  maisonette: { floors: 2, w: 190, fh: 50, roof: 'gable' },
  mansion: { floors: 2, w: 290, fh: 50, roof: 'hip' },
  flat: { floors: 4, w: 170, fh: 38, roof: 'flat' },
}
const G = 186 // ground line (y)

export default function HouseIllustration({ type = 'maisonette', stage, percent = 0 }) {
  const t = TYPES[type] ?? TYPES.maisonette
  const cur = Math.max(0, stageIndex(stage))
  const st = (i) => (i < cur ? 'done' : i === cur ? 'now' : 'todo')
  const x0 = (400 - t.w) / 2
  const x1 = x0 + t.w
  const H = t.floors * t.fh
  const top = G - H
  const per = 100 / 6
  const frac = cur === 2 ? Math.min(1, Math.max(0.35, (percent - 2 * per) / per)) : 1
  const wTop = G - H * frac
  const nWin = Math.max(2, Math.round(t.w / 55))
  const slot = t.w / nWin
  const doorIdx = Math.floor(nWin / 2)
  const doorX = x0 + (doorIdx + 0.5) * slot
  const doorH = t.fh * 0.68
  const mid = x0 + t.w / 2
  const label = STAGES[cur]?.label

  const roof =
    t.roof === 'gable' ? (
      <polygon className="f" fill="#5e6a73" points={`${x0 - 12},${top} ${x1 + 12},${top} ${mid},${top - 52}`} />
    ) : t.roof === 'hip' ? (
      <>
        <polygon className="f" fill="#5e6a73" points={`${x0 - 16},${top} ${x1 + 16},${top} ${x1 - 36},${top - 44} ${x0 + 36},${top - 44}`} />
        <line x1={x0 - 16} y1={top} x2={x0 + 36} y2={top - 44} />
        <line x1={x1 + 16} y1={top} x2={x1 - 36} y2={top - 44} />
      </>
    ) : (
      <>
        <rect className="f" fill="#4c565d" x={x0 - 6} y={top - 9} width={t.w + 12} height="9" />
        <rect className="f" fill="#6c757c" x={x0 + t.w * 0.62} y={top - 26} width="22" height="17" />
      </>
    )

  const openings = []
  for (let f = 0; f < t.floors; f++)
    for (let i = 0; i < nWin; i++) {
      const cx = x0 + (i + 0.5) * slot
      const wy = G - (f + 1) * t.fh + t.fh * 0.2
      const wh = t.fh * 0.42
      if (f === 0 && i === doorIdx)
        openings.push(
          <g key="door">
            <rect className="f" fill="#8a6a3d" x={cx - 12} y={G - doorH} width="24" height={doorH} />
            <circle className="f" fill="#d9b95b" cx={cx + 7} cy={G - doorH / 2} r="1.5" />
          </g>,
        )
      else
        openings.push(
          <g key={`${f}-${i}`}>
            <rect className="f" fill="#7fb7d9" x={cx - 11} y={wy} width="22" height={wh} />
            <line x1={cx} y1={wy} x2={cx} y2={wy + wh} />
            <line x1={cx - 14} y1={wy + wh + 2} x2={cx + 14} y2={wy + wh + 2} />
          </g>,
        )
    }

  // scaffolding while walls or roof are being built
  const scafTop = (cur === 2 ? wTop : top) - 12
  const nPoles = Math.ceil(t.w / 55) + 1
  const poles = Array.from({ length: nPoles }, (_, i) => x0 - 14 + (i * (t.w + 28)) / (nPoles - 1))
  const levels = []
  for (let y = G - 32; y > scafTop; y -= 32) levels.push(y)

  return (
    <figure className="house">
      <svg viewBox="0 0 400 240" role="img" aria-label={`${type} house, currently at ${label}`}>
        <defs>
          <pattern id="gridbg" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M20 0H0V20" fill="none" stroke="#2d353b" strokeWidth="0.6" />
          </pattern>
        </defs>
        <rect width="400" height="240" fill="#22272b" />
        <rect width="400" height="240" fill="url(#gridbg)" />
        <line x1="20" y1={G} x2="380" y2={G} stroke="#9aa0a6" strokeWidth="1.5" />
        <text x="22" y={G + 11} fontSize="7" fill="#7b848b" letterSpacing="1">GROUND LEVEL</text>

        {/* 0 site preparation */}
        <g className={`ly ${st(0)}`}>
          <rect className="f" fill="#59636b" x={x0 - 34} y={G} width={t.w + 68} height="4" />
          {[x0 - 34, x1 + 34].map((x) => <rect key={x} className="f" fill="#8a6a3d" x={x - 1.5} y={G - 12} width="3" height="12" />)}
          <line x1={x0 - 34} y1={G - 8} x2={x1 + 34} y2={G - 8} />
        </g>

        {/* 1 foundation */}
        <g className={`ly ${st(1)}`}>
          <rect className="f" fill="#6fb0cf" x={x0 - 8} y={G} width={t.w + 16} height="20" />
        </g>

        {/* 2 walls and floors */}
        <g className={`ly ${st(2)}`}>
          <rect className="f" fill="#b4bac0" x={x0} y={wTop} width={t.w} height={G - wTop} />
          {Array.from({ length: t.floors - 1 }, (_, i) => {
            const y = G - (i + 1) * t.fh
            return y > wTop ? <line key={i} x1={x0} x2={x1} y1={y} y2={y} /> : null
          })}
        </g>
        {cur === 2 && frac < 1 && (
          <g className="ly todo">
            <rect x={x0} y={top} width={t.w} height={wTop - top} />
          </g>
        )}

        {/* 3 roof */}
        <g className={`ly ${st(3)}`}>
          {t.roof !== 'flat' && t.floors <= 2 && (
            <rect className="f" fill="#6c757c" x={x0 + t.w * 0.72} y={top - (t.roof === 'gable' ? 46 : 40)} width="14" height="34" />
          )}
          {roof}
        </g>

        {/* 4 windows, doors and porch */}
        <g className={`ly ${st(4)}`}>
          {openings}
          {t.roof !== 'flat' && <rect className="f" fill="#c9cfd4" x={doorX - 22} y={G - doorH - 10} width="44" height="4" />}
        </g>

        {/* 5 finishes: boundary wall with a gate, and a path */}
        <g className={`ly ${st(5)}`}>
          <rect className="f" fill="#9aa2a8" x="24" y={G + 24} width={doorX - 24 - 16} height="9" />
          <rect className="f" fill="#9aa2a8" x={doorX + 16} y={G + 24} width={376 - doorX - 16} height="9" />
          <rect className="f" fill="#6c757c" x={doorX - 10} y={G + 4} width="20" height="20" />
          {[x0 - 20, x1 + 20].map((x) => <circle key={x} className="f" fill="#5f8f6a" cx={x} cy={G - 8} r="9" />)}
        </g>

        {(cur === 2 || cur === 3) && (
          <g stroke="#c9a56b" strokeWidth="1" opacity="0.85">
            {poles.map((x) => <line key={x} x1={x} y1={G} x2={x} y2={scafTop} />)}
            {levels.map((y) => <line key={y} x1={x0 - 14} y1={y} x2={x1 + 14} y2={y} />)}
          </g>
        )}
      </svg>
      <figcaption>
        Now: <strong>{label}</strong>
      </figcaption>
    </figure>
  )
}
