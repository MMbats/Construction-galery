import { useMemo } from 'react'
import { Canvas } from '@react-three/fiber'
import { Edges, OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { stageIndex } from '../lib/stages'

// Clean architectural massing model, generated in code (no model files). Same language as the 2D
// drawing: finished stages solid, the current stage amber, later stages faint outlines.
// While the walls stage is current, the walls rise with the progress %. A Blender .glb can replace this.
const TYPES = {
  bungalow: { floors: 1, w: 10, d: 8, fh: 3, roof: 'hip' },
  maisonette: { floors: 2, w: 8, d: 8, fh: 3, roof: 'gable' },
  mansion: { floors: 2, w: 14, d: 10, fh: 3.2, roof: 'hip' },
  flat: { floors: 4, w: 9, d: 8, fh: 2.8, roof: 'flat' },
}
const AMBER = '#f0b429'
const BASE = 0.3 // top of the foundation

function mat(state, color, extra = {}) {
  if (state === 'todo') return { color: '#8e969c', transparent: true, opacity: 0.03, depthWrite: false }
  if (state === 'now') return { color: '#8a7233', emissive: AMBER, emissiveIntensity: 0.22, roughness: 0.9 }
  return { color, roughness: 0.95, ...extra }
}
const edgeColor = (state) => (state === 'now' ? AMBER : state === 'todo' ? '#5a666e' : '#222a30')

// A box with a hairline outline. Tiny details (openings) hide their outline while ghosted, to stay uncluttered.
function Box({ p, s, state, color, extra, detail = false }) {
  return (
    <mesh position={p} castShadow={state !== 'todo'} receiveShadow>
      <boxGeometry args={s} />
      <meshStandardMaterial {...mat(state, color, extra)} />
      {!(detail && state === 'todo') && <Edges color={edgeColor(state)} threshold={15} />}
    </mesh>
  )
}

function Model({ type, cur, percent }) {
  const t = TYPES[type] ?? TYPES.maisonette
  const st = (i) => (i < cur ? 'done' : i === cur ? 'now' : 'todo')
  const H = t.floors * t.fh
  const per = 100 / 6
  const frac = cur === 2 ? Math.min(1, Math.max(0.35, (percent - 2 * per) / per)) : 1
  const wallH = H * frac
  const nWin = Math.max(2, Math.round(t.w / 3))
  const slot = t.w / nWin
  const doorIdx = Math.floor(nWin / 2)
  const doorX = (doorIdx - nWin / 2 + 0.5) * slot
  const wallColor = cur >= 5 ? '#efe9dc' : '#d6dbe0'

  const gableShape = useMemo(() => {
    const s = new THREE.Shape()
    const hw = t.w / 2 + 0.35
    s.moveTo(-hw, 0)
    s.lineTo(hw, 0)
    s.lineTo(0, 2.4)
    s.closePath()
    return s
  }, [t.w])
  const hipR = (t.w + 1) / Math.SQRT2
  const roofMat = <meshStandardMaterial {...mat(st(3), '#59646d')} />

  const openings = []
  for (const side of [1, -1])
    for (let f = 0; f < t.floors; f++)
      for (let i = 0; i < nWin; i++) {
        const x = -t.w / 2 + (i + 0.5) * slot
        const z = side * (t.d / 2 + 0.02)
        const isDoor = f === 0 && i === doorIdx && side === 1
        openings.push(
          <Box
            key={`${side}-${f}-${i}`}
            detail
            p={[x, BASE + (isDoor ? 1.05 : f * t.fh + t.fh * 0.58), z]}
            s={isDoor ? [1.1, 2.1, 0.08] : [1, 1.3, 0.06]}
            state={st(4)}
            color={isDoor ? '#7a5a35' : '#6f8fa8'}
            extra={isDoor ? {} : { metalness: 0.3, roughness: 0.25 }}
          />,
        )
      }

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[30, 64]} />
        <meshStandardMaterial color="#252c32" />
      </mesh>
      <gridHelper args={[60, 30, '#2d363c', '#272f35']} position={[0, 0.01, 0]} />

      {/* 0 site preparation: a cleared plate */}
      <Box p={[0, 0.03, 0]} s={[t.w + 5, 0.06, t.d + 5]} state={st(0)} color="#4a545b" />

      {/* 1 foundation */}
      <Box p={[0, BASE / 2 - 0.1, 0]} s={[t.w + 0.5, BASE + 0.2, t.d + 0.5]} state={st(1)} color="#6fb0cf" />

      {/* 2 walls and floor bands (walls rise while this is the current stage) */}
      <Box p={[0, BASE + wallH / 2, 0]} s={[t.w, wallH, t.d]} state={st(2)} color={wallColor} />
      {cur === 2 && frac < 1 && <Box p={[0, BASE + (wallH + H) / 2, 0]} s={[t.w, H - wallH, t.d]} state="todo" color="#8e969c" />}
      {Array.from({ length: t.floors - 1 }, (_, i) => {
        const y = (i + 1) * t.fh
        const s = cur > 2 ? 'done' : cur === 2 && y < wallH ? 'now' : 'todo'
        return <Box key={i} p={[0, BASE + y, 0]} s={[t.w + 0.15, 0.12, t.d + 0.15]} state={s} color="#9aa3aa" />
      })}

      {/* 3 roof */}
      <group position={[0, BASE + H, 0]}>
        {t.roof === 'gable' && (
          <mesh position={[0, 0, -(t.d + 0.7) / 2]} castShadow={st(3) !== 'todo'}>
            <extrudeGeometry args={[gableShape, { depth: t.d + 0.7, bevelEnabled: false }]} />
            {roofMat}
            <Edges color={edgeColor(st(3))} threshold={15} />
          </mesh>
        )}
        {t.roof === 'hip' && (
          <group scale={[1, 1, t.d / t.w]} position={[0, 1.1, 0]}>
            <mesh rotation={[0, Math.PI / 4, 0]} castShadow={st(3) !== 'todo'}>
              <cylinderGeometry args={[hipR * 0.3, hipR, 2.2, 4]} />
              {roofMat}
              <Edges color={edgeColor(st(3))} threshold={15} />
            </mesh>
          </group>
        )}
        {t.roof === 'flat' && <Box p={[0, 0.15, 0]} s={[t.w + 0.5, 0.3, t.d + 0.5]} state={st(3)} color="#4c565d" />}
      </group>

      {/* 4 doors and windows */}
      <group>{openings}</group>

      {/* 5 finishes: painted walls (colour above) and a paved path */}
      <Box p={[doorX, 0.04, t.d / 2 + 2.5]} s={[1.6, 0.08, 4]} state={st(5)} color="#7b858c" />
    </group>
  )
}

export default function House3D({ type, stage, percent = 0 }) {
  const cur = Math.max(0, stageIndex(stage))
  const t = TYPES[type] ?? TYPES.maisonette
  return (
    <div className="house3d">
      <Canvas shadows camera={{ position: [15, 8.5, 17], fov: 34 }} dpr={[1, 1.5]}>
        <color attach="background" args={['#1d2227']} />
        <fog attach="fog" args={['#1d2227', 40, 80]} />
        <hemisphereLight args={['#e4ebf1', '#252c32', 1.0]} />
        <directionalLight
          position={[10, 16, 8]}
          intensity={1.5}
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-camera-left={-16}
          shadow-camera-right={16}
          shadow-camera-top={16}
          shadow-camera-bottom={-16}
          shadow-bias={-0.0005}
          shadow-normalBias={0.05}
        />
        <Model type={type} cur={cur} percent={percent} />
        <OrbitControls
          makeDefault
          enablePan={false}
          enableDamping
          minDistance={12}
          maxDistance={36}
          maxPolarAngle={Math.PI / 2.05}
          target={[0, (t.floors * t.fh) / 2.2, 0]}
        />
      </Canvas>
      <small>Drag to rotate · pinch to zoom</small>
    </div>
  )
}
