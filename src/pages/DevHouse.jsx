import { useSearchParams } from 'react-router-dom'
import HouseIllustration from '../components/HouseIllustration'
import House3D from '../components/House3D'

// Development-only preview of the house views (route is not registered in production builds).
// Example: /dev/house?type=maisonette&stage=walls_and_floors&pct=40
export default function DevHouse() {
  const [p] = useSearchParams()
  const type = p.get('type') || 'maisonette'
  const stage = p.get('stage') || 'walls_and_floors'
  const sp = Number(p.get('sp') || 60)
  return (
    <main className="page">
      <h1>{type} · {stage} · {sp}% of stage</h1>
      <HouseIllustration type={type} stage={stage} stageProgress={sp} />
      <House3D type={type} stage={stage} stageProgress={sp} />
    </main>
  )
}
