import { STAGES, stageIndex } from '../lib/stages'

// Flat (2D) view of the house: the light-weight default. Finished stages are solid, the current
// stage glows, later stages are ghosted. While the walls stage is current they rise with progress %.
const TYPES = {
  bungalow: { floors: 1, w: 220, fh: 58, roof: 'hip' },
  maisonette: { floors: 2, w: 190, fh: 50, roof: 'gable' },
  mansion: { floors: 2, w: 290, fh: 50, roof: 'hip' },
  flat: { floors: 4, w: 170, fh: 38, roof: 'flat' },
}
const G = 186 // ground line (y)
const INK = '#5a554c'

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
  const painted = cur >= 5
  const mid = x0 + t.w / 2
  const label = STAGES[cur]?.label

  const roof =
    t.roof === 'gable' ? (
      <>
        <polygon fill="url(#tiles)" points={`${x0 - 12},${top} ${x1 + 12},${top} ${mid},${top - 52}`} />
        <rect fill="#6e3a24" x={x0 - 12} y={top - 1} width={t.w + 24} height="4" />
      </>
    ) : t.roof === 'hip' ? (
      <>
        <polygon fill="url(#tiles)" points={`${x0 - 16},${top} ${x1 + 16},${top} ${x1 - 36},${top - 44} ${x0 + 36},${top - 44}`} />
        <line x1={x0 - 16} y1={top} x2={x0 + 36} y2={top - 44} />
        <line x1={x1 + 16} y1={top} x2={x1 - 36} y2={top - 44} />
        <rect fill="#6e3a24" x={x0 - 16} y={top - 1} width={t.w + 32} height="4" />
      </>
    ) : (
      <>
        <rect fill="#7b766c" x={x0 - 6} y={top - 10} width={t.w + 12} height="10" />
        <rect fill="#3b6ea5" x={x0 + t.w * 0.62} y={top - 28} width="22" height="18" rx="3" />
        <ellipse fill="#5b8cc0" cx={x0 + t.w * 0.62 + 11} cy={top - 28} rx="11" ry="3" />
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
            <rect fill="#f4f1ea" x={cx - 15} y={G - doorH - 3} width="30" height={doorH + 3} />
            <rect fill="#6b4423" x={cx - 12} y={G - doorH} width="24" height={doorH} />
            <rect fill="#7f5530" x={cx - 9} y={G - doorH + 4} width="7" height={doorH / 2 - 6} />
            <rect fill="#7f5530" x={cx + 2} y={G - doorH + 4} width="7" height={doorH / 2 - 6} />
            <circle fill="#d9b95b" cx={cx + 8} cy={G - doorH / 2} r="1.6" />
          </g>,
        )
      else
        openings.push(
          <g key={`${f}-${i}`}>
            <rect fill="#f4f1ea" x={cx - 14} y={wy - 2} width="28" height={wh + 4} />
            <rect fill="url(#glass)" x={cx - 11} y={wy} width="22" height={wh} />
            <line x1={cx} y1={wy} x2={cx} y2={wy + wh} />
            <line x1={cx - 11} y1={wy + wh / 2} x2={cx + 11} y2={wy + wh / 2} />
            <rect fill="#d8d0c0" x={cx - 16} y={wy + wh + 2} width="32" height="3" />
          </g>,
        )
    }

  // scaffolding while walls or roof are being built
  const scafTop = (cur === 2 ? wTop : top) - 12
  const poles = []
  const nPoles = Math.ceil(t.w / 55) + 1
  for (let i = 0; i < nPoles; i++) poles.push(x0 - 14 + (i * (t.w + 28)) / (nPoles - 1))
  const levels = []
  for (let y = G - 32; y > scafTop; y -= 32) levels.push(y)

  const treeX = [Math.max(24, x0 - 44), Math.min(376, x1 + 44)]

  return (
    <figure className="house">
      <svg viewBox="0 0 400 240" role="img" aria-label={`${type} house, currently at ${label}`}>
        <defs>
          <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#b9dcf5" />
            <stop offset="1" stopColor="#eef6fb" />
          </linearGradient>
          <linearGradient id="grass" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#8fb35f" />
            <stop offset="1" stopColor="#6c9348" />
          </linearGradient>
          <linearGradient id="plaster" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f6e9d1" />
            <stop offset="1" stopColor="#e6d3b2" />
          </linearGradient>
          <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#cfe9fa" />
            <stop offset="1" stopColor="#7fb0d4" />
          </linearGradient>
          <radialGradient id="bush" cx="0.35" cy="0.3" r="0.8">
            <stop offset="0" stopColor="#7fb35a" />
            <stop offset="1" stopColor="#3f7a35" />
          </radialGradient>
          <pattern id="blocks" width="24" height="16" patternUnits="userSpaceOnUse">
            <rect width="24" height="16" fill="#c9c3b5" />
            <path d="M0 0H24M0 8H24M12 0V8M0 8V16M24 8V16" stroke="#9a9487" strokeWidth="1" fill="none" />
          </pattern>
          <pattern id="tiles" width="18" height="9" patternUnits="userSpaceOnUse">
            <rect width="18" height="9" fill="#a8573a" />
            <path d="M0 8.5H18M9 0V4.5M0 4.5H18M0 0V4.5M18 0V4.5" stroke="#7d3f29" strokeWidth="0.8" fill="none" />
          </pattern>
        </defs>

        {/* scenery */}
        <rect width="400" height="240" fill="url(#sky)" />
        <circle cx="338" cy="42" r="17" fill="#ffe27a" opacity="0.95" />
        <g fill="#fff" opacity="0.85">
          <ellipse cx="70" cy="42" rx="26" ry="8" /><ellipse cx="92" cy="36" rx="18" ry="8" /><ellipse cx="52" cy="38" rx="16" ry="6" />
          <ellipse cx="250" cy="28" rx="22" ry="6" /><ellipse cx="268" cy="24" rx="14" ry="6" />
        </g>
        <path d="M0 160 Q70 132 150 156 T300 150 T400 158 V190 H0Z" fill="#b5cf98" />
        <path d="M0 172 Q90 150 190 170 T400 166 V190 H0Z" fill="#9fbf7c" />
        <rect y={G} width="400" height="54" fill="url(#grass)" />
        <ellipse cx="200" cy={G + 4} rx={t.w / 2 + 26} ry="7" fill="#000" opacity="0.16" />

        {/* 0 site preparation: cleared earth, pegs and string line */}
        <g className={`ly ${st(0)}`} stroke={INK} strokeWidth="0.8">
          <ellipse fill="#b89868" cx="200" cy={G + 10} rx={t.w / 2 + 38} ry="15" />
          {[x0 - 26, x1 + 26].map((x) => <rect key={x} fill="#8a6a3d" x={x - 1.5} y={G - 8} width="3" height="14" />)}
          <line x1={x0 - 26} y1={G - 4} x2={x1 + 26} y2={G - 4} stroke="#d94f3a" />
        </g>

        {/* 1 foundation */}
        <g className={`ly ${st(1)}`} stroke={INK} strokeWidth="0.8">
          <rect fill="#8a8780" x={x0 - 6} y={G - 3} width={t.w + 12} height="11" />
          <rect fill="#a29f98" x={x0 - 6} y={G - 3} width={t.w + 12} height="3" />
        </g>

        {/* 2 walls and floors */}
        <g className={`ly ${st(2)}`} stroke={INK} strokeWidth="0.8">
          <rect fill={painted ? 'url(#plaster)' : 'url(#blocks)'} x={x0} y={wTop} width={t.w} height={G - wTop - 2} />
          {Array.from({ length: t.floors - 1 }, (_, i) => {
            const y = G - (i + 1) * t.fh
            return y > wTop ? <line key={i} x1={x0} x2={x1} y1={y} y2={y} strokeWidth="2.5" /> : null
          })}
        </g>
        {cur === 2 && frac < 1 && (
          <g className="ly todo">
            <rect x={x0} y={top} width={t.w} height={wTop - top} />
          </g>
        )}

        {/* 3 roof (chimney first so the roof overlaps it) */}
        <g className={`ly ${st(3)}`} stroke={INK} strokeWidth="0.8">
          {t.roof !== 'flat' && t.floors <= 2 && (
            <>
              <rect fill="#9c5b46" x={x0 + t.w * 0.72} y={top - (t.roof === 'gable' ? 46 : 40)} width="14" height="34" />
              <rect fill="#7a4333" x={x0 + t.w * 0.72 - 2} y={top - (t.roof === 'gable' ? 48 : 42)} width="18" height="4" />
            </>
          )}
          {roof}
        </g>

        {/* 4 windows, doors, porch and steps */}
        <g className={`ly ${st(4)}`} stroke={INK} strokeWidth="0.7">
          {openings}
          {t.roof !== 'flat' && (
            <>
              <rect fill="#e6e0d2" x={doorX - 22} y={G - doorH - 12} width="44" height="5" />
              <rect fill="#e6e0d2" x={doorX - 21} y={G - doorH - 7} width="3" height={doorH + 7} />
              <rect fill="#e6e0d2" x={doorX + 18} y={G - doorH - 7} width="3" height={doorH + 7} />
            </>
          )}
          <rect fill="#a8a294" x={doorX - 18} y={G - 3} width="36" height="4" />
          <rect fill="#b8b2a4" x={doorX - 22} y={G + 1} width="44" height="4" />
        </g>

        {/* 5 finishes: trees, boundary wall with gate, path, bushes */}
        <g className={`ly ${st(5)}`} stroke={INK} strokeWidth="0.7">
          {treeX.map((x) => (
            <g key={x}>
              <rect fill="#6b4a2b" x={x - 3} y={G - 34} width="6" height="36" />
              <circle fill="url(#bush)" cx={x} cy={G - 46} r="20" />
            </g>
          ))}
          {[x0 - 20, x1 + 20].map((x) => <circle key={x} fill="url(#bush)" cx={x} cy={G - 8} r="12" />)}
          <polygon fill="#d9d3c4" points={`${doorX - 9},${G + 5} ${doorX + 9},${G + 5} ${doorX + 20},${G + 44} ${doorX - 20},${G + 44}`} />
          <rect fill="#d8d0c0" x="14" y={G + 16} width={doorX - 14 - 18} height="11" />
          <rect fill="#d8d0c0" x={doorX + 18} y={G + 16} width={400 - 14 - doorX - 18} height="11" />
          <rect fill="#c9c1ae" x={doorX - 22} y={G + 13} width="5" height="16" />
          <rect fill="#c9c1ae" x={doorX + 17} y={G + 13} width="5" height="16" />
        </g>

        {/* scaffolding and material piles while building */}
        {(cur === 2 || cur === 3) && (
          <g stroke="#b08d57" strokeWidth="1.6">
            {poles.map((x) => <line key={x} x1={x} y1={G} x2={x} y2={scafTop} />)}
            {levels.map((y) => (
              <g key={y}>
                <line x1={x0 - 14} y1={y} x2={x1 + 14} y2={y} />
                <rect fill="#c9a56b" stroke="none" x={x0 - 14} y={y - 3} width={t.w + 28} height="3" />
              </g>
            ))}
          </g>
        )}
        {cur <= 3 && (
          <g stroke={INK} strokeWidth="0.7">
            <rect fill="#a8a294" x={x1 + 30} y={G + 8} width="16" height="8" />
            <rect fill="#a8a294" x={x1 + 46} y={G + 8} width="16" height="8" />
            <rect fill="#a8a294" x={x1 + 38} y={G} width="16" height="8" />
          </g>
        )}
      </svg>
      <figcaption>Now: <strong>{label}</strong></figcaption>
    </figure>
  )
}
