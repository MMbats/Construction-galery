// Order matters: index in this list = how far along the build is.
export const STAGES = [
  { key: 'site_preparation', label: 'Site preparation' },
  { key: 'foundation', label: 'Foundation' },
  { key: 'walls_and_floors', label: 'Walls & floors' },
  { key: 'roof', label: 'Roof' },
  { key: 'windows_doors_services', label: 'Windows, doors & services' },
  { key: 'finishes', label: 'Finishes' },
]
export const stageIndex = (key) => STAGES.findIndex((s) => s.key === key)
