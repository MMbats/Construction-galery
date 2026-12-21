import { elimiMeadows } from './elimiMeadows'

// Estate plans we have drawn, matched to a project by its name.
const LAYOUTS = [{ match: /elimi|nazarene/i, layout: elimiMeadows }]

export const layoutForProject = (name) => LAYOUTS.find((l) => l.match.test(name || ''))?.layout ?? null

// Plot colour by overall progress: sand = no work yet, then light to deep green as the house is built.
const EMPTY = [232, 226, 212]
const LOW = [214, 232, 205]
const HIGH = [38, 112, 72]
export function progressColor(pct) {
  if (pct == null || pct <= 0) return `rgb(${EMPTY})`
  const t = Math.min(1, pct / 100)
  return `rgb(${LOW.map((a, i) => Math.round(a + (HIGH[i] - a) * t))})`
}
