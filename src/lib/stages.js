// Order matters: index in this list = how far along the build is.
// weight = share of the whole house (adds up to 100). MUST match the weights in migration 0010.
export const STAGES = [
  { key: 'site_preparation', label: 'Site preparation', weight: 5 },
  { key: 'foundation', label: 'Foundation', weight: 15 },
  { key: 'walls_and_floors', label: 'Walls & floors', weight: 35 },
  { key: 'roof', label: 'Roof', weight: 15 },
  { key: 'windows_doors_services', label: 'Windows, doors & services', weight: 20 },
  { key: 'finishes', label: 'Finishes', weight: 10 },
]
export const stageIndex = (key) => STAGES.findIndex((s) => s.key === key)

// Overall % from the current stage and how far through it the work is (same maths as the database trigger).
export function overallPercent(stageKey, stageProgress) {
  const i = Math.max(0, stageIndex(stageKey))
  const done = STAGES.slice(0, i).reduce((sum, s) => sum + s.weight, 0)
  return Math.round(done + (STAGES[i].weight * stageProgress) / 100)
}
