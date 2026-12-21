import { useSearchParams } from 'react-router-dom'
import HouseIllustration from '../components/HouseIllustration'
import House3D from '../components/House3D'
import { OverviewView } from './Admin'
import EstateMap from '../components/EstateMap'
import VillaExplore from '../components/VillaExplore'
import { elimiMeadows } from '../lib/layouts/elimiMeadows'
import { STAGES, overallPercent } from '../lib/stages'

// Development-only preview of the house views (route is not registered in production builds).
// Example: /dev/house?type=maisonette&stage=walls_and_floors&pct=40
const SAMPLE = [
  { id: 'a', name: 'House 4', house_type: 'maisonette', current_stage: 'walls_and_floors', stage_progress: 60, progress_percent: 41, claim_code: 'K7M2XP', lastUpdate: '2026-12-19', needsWork: 1, awaitingClient: 0, unread: 2, clients: ['Jack'] },
  { id: 'b', name: 'House 5', house_type: 'bungalow', current_stage: 'foundation', stage_progress: 70, progress_percent: 16, claim_code: 'R4TQ9N', lastUpdate: '2026-12-16', needsWork: 0, awaitingClient: 1, unread: 0, clients: [] },
  { id: 'c', name: 'House 6', house_type: 'bungalow', current_stage: 'roof', stage_progress: 40, progress_percent: 61, claim_code: 'W8HD3C', lastUpdate: '2026-12-18', needsWork: 0, awaitingClient: 0, unread: 0, clients: ['Jack (Client)'] },
]

// 60 of the 70 plots with a house, at a spread of stages (plots near the gate are furthest along).
const ESTATE = Array.from({ length: 70 }, (_, i) => i + 1)
  .filter((n) => n % 7 !== 3)
  .map((n) => {
    const stage = STAGES[Math.min(5, Math.floor(((n * 37) % 70) / 12))].key
    const sp = (n * 23) % 100
    return { id: 'p' + n, unit_number: n, name: 'Plot ' + n, house_type: 'villa', current_stage: stage, stage_progress: sp, progress_percent: overallPercent(stage, sp), needsWork: n % 11 === 0 ? 1 : 0 }
  })

export default function DevHouse() {
  const [p] = useSearchParams()
  const type = p.get('type') || 'maisonette'
  const stage = p.get('stage') || 'walls_and_floors'
  const sp = Number(p.get('sp') || 60)
  if (p.get('view') === 'villa')
    return (
      <main className="page wide">
        <h1>Explore the villa</h1>
        <VillaExplore />
      </main>
    )
  if (p.get('view') === 'estate')
    return (
      <main className="page wide">
        <h1>Estate plan (sample data)</h1>
        <EstateMap layout={elimiMeadows} houses={ESTATE} links={false} initialView={p.get('mode') || 'plan'} />
      </main>
    )
  if (p.get('view') === 'overview')
    return (
      <main className="page wide">
        <h1 style={{ marginBottom: '1rem' }}>Overview (sample data)</h1>
        <OverviewView houses={SAMPLE} role="admin" copied="" onCopy={() => {}} />
      </main>
    )
  return (
    <main className="page">
      <h1>{type} · {stage} · {sp}% of stage</h1>
      <HouseIllustration type={type} stage={stage} stageProgress={sp} />
      <House3D type={type} stage={stage} stageProgress={sp} />
    </main>
  )
}
