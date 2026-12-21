import { useMemo, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { Html, OrbitControls } from '@react-three/drei'
import * as THREE from 'three'

// "Explore the villa": the Elimi Meadow villa's ground floor. Lifting the roof cuts the walls
// down to 1.2 m, the usual floor-plan view, so every room can be seen from above.
// Room positions are traced from the developer's marketing floor plan (metres, approximate),
// so treat it as an artist's impression until we have the architect's measured drawings.
// x = left -> right, z = back (courtyard) -> front (lounge, entrance).
const ROOMS = [
  { name: 'Bedroom 2', x: [1.6, 5.0], z: [0.2, 3.6], floor: '#c9b79a', bed: true },
  { name: 'Courtyard', x: [5.2, 8.6], z: [0.2, 3.6], floor: '#8fae74', open: true },
  { name: 'DSQ', x: [8.6, 11.8], z: [0.2, 2.1], floor: '#c9b79a', bed: 'single' },
  { name: 'DSQ bath', x: [8.6, 11.8], z: [2.1, 3.6], floor: '#d9c9c9' },
  { name: 'Bathroom', x: [1.0, 5.0], z: [3.6, 5.8], floor: '#d9c9c9' },
  { name: 'Bedroom 3', x: [0.8, 5.0], z: [5.8, 9.6], floor: '#c9b79a', bed: true },
  { name: 'Stairs & pantry', x: [5.0, 6.8], z: [3.6, 10.6], floor: '#b9a68a' },
  { name: 'Kitchen', x: [6.8, 11.8], z: [3.6, 8.6], floor: '#e6dccb', island: true },
  { name: 'Dining', x: [6.8, 11.8], z: [8.6, 10.6], floor: '#e6dccb', table: true },
  { name: 'Study', x: [0.4, 5.0], z: [9.6, 12.6], floor: '#c9b79a' },
  { name: 'Lounge', x: [5.0, 12.8], z: [10.6, 15.4], floor: '#e6dccb', sofa: true },
  { name: 'Entrance porch', x: [0.4, 5.0], z: [12.6, 16.6], floor: '#9a958c', open: true },
]
const W = 12.8 // overall width
const D = 16.6 // overall depth
const WALL_H = 2.9
const T = 0.15 // wall thickness

const mid = (r) => [(r.x[0] + r.x[1]) / 2 - W / 2, (r.z[0] + r.z[1]) / 2 - D / 2]
const size = (r) => [r.x[1] - r.x[0], r.z[1] - r.z[0]]

function Room({ r, night, wallH }) {
  const [cx, cz] = mid(r)
  const [w, d] = size(r)
  const wall = <meshStandardMaterial color="#f1ece3" roughness={0.9} />
  const walls = r.open
    ? []
    : [
        [cx, cz - d / 2, w, T],
        [cx, cz + d / 2, w, T],
        [cx - w / 2, cz, T, d],
        [cx + w / 2, cz, T, d],
      ]
  return (
    <group>
      <mesh position={[cx, 0.02, cz]} receiveShadow>
        <boxGeometry args={[w - 0.02, 0.04, d - 0.02]} />
        <meshStandardMaterial color={r.floor} roughness={0.85} />
      </mesh>
      {walls.map(([x, z, ww, dd], i) => (
        <mesh key={i} position={[x, wallH / 2, z]} castShadow receiveShadow>
          <boxGeometry args={[ww, wallH, dd]} />
          {wall}
        </mesh>
      ))}
      {r.bed && (
        <group position={[cx, 0, cz]}>
          <mesh position={[0, 0.25, 0]} castShadow>
            <boxGeometry args={r.bed === 'single' ? [1.0, 0.45, 2.0] : [1.6, 0.45, 2.0]} />
            <meshStandardMaterial color="#e8e6df" />
          </mesh>
          <mesh position={[0, 0.5, 0.25]} castShadow>
            <boxGeometry args={r.bed === 'single' ? [1.0, 0.08, 1.3] : [1.6, 0.08, 1.3]} />
            <meshStandardMaterial color="#6f8a5e" />
          </mesh>
        </group>
      )}
      {r.island && (
        <mesh position={[cx, 0.45, cz]} castShadow>
          <boxGeometry args={[1.0, 0.9, 2.2]} />
          <meshStandardMaterial color="#efefec" />
        </mesh>
      )}
      {r.table && (
        <mesh position={[cx, 0.38, cz]} castShadow>
          <boxGeometry args={[2.4, 0.76, 1.0]} />
          <meshStandardMaterial color="#6b4a2b" />
        </mesh>
      )}
      {r.sofa && (
        <group position={[cx, 0, cz + 0.6]}>
          <mesh position={[0, 0.3, 0]} castShadow>
            <boxGeometry args={[2.6, 0.6, 0.9]} />
            <meshStandardMaterial color="#b8b1a3" />
          </mesh>
          <mesh position={[0, 0.22, -1.4]} castShadow>
            <boxGeometry args={[1.2, 0.44, 0.7]} />
            <meshStandardMaterial color="#6b4a2b" />
          </mesh>
        </group>
      )}
      {night && !r.open && <pointLight position={[cx, 2.4, cz]} color="#ffcf8a" intensity={6} distance={6} decay={2} />}
      <Html position={[cx, 0.1, cz]} center className="room-label" zIndexRange={[10, 0]}>
        {r.name}
      </Html>
    </group>
  )
}

// Sun position, colour and sky for an hour of the day (6:00 sunrise to 19:00 sunset, Nairobi).
function sky(hour) {
  const t = (hour - 6) / 13 // 0 sunrise .. 1 sunset
  const up = Math.sin(Math.PI * Math.min(Math.max(t, 0), 1))
  const day = Math.max(0, Math.min(1, up * 2.2))
  return {
    sun: [Math.cos(Math.PI * t) * 30, Math.max(up, 0.05) * 30, 12],
    sunIntensity: 0.1 + 2.0 * day,
    sunColor: new THREE.Color('#ffb36b').lerp(new THREE.Color('#fff6e8'), day),
    ambient: 0.15 + 0.9 * day,
    bg: new THREE.Color('#141b2b').lerp(new THREE.Color('#cfe3f2'), day),
    night: day < 0.25,
  }
}

export default function VillaExplore() {
  const [hour, setHour] = useState(16)
  const [roofOff, setRoofOff] = useState(true)
  const s = useMemo(() => sky(hour), [hour])
  const time = `${String(Math.floor(hour)).padStart(2, '0')}:${hour % 1 ? '30' : '00'}`

  return (
    <div className="villa">
      <div className="villa-tools">
        <button className="secondary small" onClick={() => setRoofOff((v) => !v)}>
          {roofOff ? 'Put the roof on' : 'Lift the roof'}
        </button>
        <label className="villa-sun">
          <span>Time {time}</span>
          <input type="range" min="6" max="21" step="0.5" value={hour} onChange={(e) => setHour(Number(e.target.value))} />
        </label>
      </div>
      <div className="villa-stage">
        <Canvas shadows camera={{ position: [6, 22, 15], fov: 40 }} dpr={[1, 1.5]}>
          <color attach="background" args={[s.bg]} />
          <hemisphereLight args={['#ffffff', '#6b7a5a', s.ambient]} />
          <directionalLight
            position={s.sun}
            color={s.sunColor}
            intensity={s.sunIntensity}
            castShadow
            shadow-mapSize={[2048, 2048]}
            shadow-camera-left={-14}
            shadow-camera-right={14}
            shadow-camera-top={14}
            shadow-camera-bottom={-14}
            shadow-bias={-0.0005}
          />
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
            <planeGeometry args={[60, 60]} />
            <meshStandardMaterial color="#7f9a68" />
          </mesh>
          {ROOMS.map((r) => (
            <Room key={r.name} r={r} night={s.night} wallH={roofOff ? 1.2 : WALL_H} />
          ))}
          {/* roof on: a slab over the built area (the gable comes with the measured drawings) */}
          {!roofOff && (
            <mesh position={[0, WALL_H + 0.1, -0.6]} castShadow>
              <boxGeometry args={[W + 0.4, 0.2, 15.6]} />
              <meshStandardMaterial color="#5a4632" />
            </mesh>
          )}
          <OrbitControls makeDefault enableDamping target={[0, 0, 0]} minDistance={8} maxDistance={45} maxPolarAngle={Math.PI / 2.1} />
        </Canvas>
      </div>
      <small className="muted">Ground floor · artist's impression traced from the marketing floor plan · upper floor to follow when we have the drawings</small>
    </div>
  )
}
