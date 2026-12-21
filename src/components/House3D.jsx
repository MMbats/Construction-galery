import { useMemo } from 'react'
import { Canvas } from '@react-three/fiber'
import { Edges, OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { stageIndex } from '../lib/stages'

// Architectural model of the house, generated in code (no model files). Every stage shows its real
// construction progress: footing with rebar -> walls rising -> roof sweeping across -> doors and
// windows fitted one by one -> paint and paving. Finished work is solid, the stage in progress has
// an amber outline, stages still to come are faint outlines. A Blender .glb can replace this later.
const TYPES = {
  bungalow: { floors: 1, w: 10, d: 8, fh: 3, roof: 'hip' },
  maisonette: { floors: 2, w: 8, d: 8, fh: 3, roof: 'gable' },
  mansion: { floors: 2, w: 14, d: 10, fh: 3.2, roof: 'hip' },
  flat: { floors: 4, w: 9, d: 8, fh: 2.8, roof: 'flat' },
  villa: { floors: 2, w: 12, d: 9, fh: 3, roof: 'gable' }, // Elimi Meadow villa: 4 bed, 170 sqm
}
const AMBER = '#f0b429'
const BASE = 0.3 // top of the foundation
const RAW = new THREE.Color('#b3b5b1') // bare blockwork
const PLASTER = new THREE.Color('#ece4d4') // painted

// State of build stage i, and how much of it is built (0..1).
const layer = (i, cur, sp) =>
  i < cur ? { state: 'done', p: 1 } : i === cur ? { state: 'now', p: Math.max(0.04, sp / 100) } : { state: 'todo', p: 0 }

function Box({ p, s, color, ghost, now, cast = true, detail = false, extra }) {
  return (
    <mesh position={p} castShadow={!ghost && cast} receiveShadow={!ghost}>
      <boxGeometry args={s} />
      {ghost ? (
        <meshStandardMaterial color="#8e969c" transparent opacity={0.035} depthWrite={false} />
      ) : (
        <meshStandardMaterial color={color} roughness={0.92} emissive={now ? AMBER : '#000000'} emissiveIntensity={now ? 0.1 : 0} {...extra} />
      )}
      {!(detail && ghost) && <Edges color={ghost ? '#586369' : now ? AMBER : '#2a3238'} threshold={15} />}
    </mesh>
  )
}

function Roof({ t, shape, ghost, now, plane }) {
  const hipR = (t.w + 1) / Math.SQRT2
  const mat = ghost ? (
    <meshStandardMaterial color="#8e969c" transparent opacity={0.035} depthWrite={false} />
  ) : (
    <meshStandardMaterial
      color="#4a4f55" roughness={0.8} side={THREE.DoubleSide} clippingPlanes={plane ? [plane] : []}
      emissive={now ? AMBER : '#000000'} emissiveIntensity={now ? 0.1 : 0}
    />
  )
  const edges = <Edges color={ghost ? '#586369' : now ? AMBER : '#2a3238'} threshold={15} />
  const cast = !ghost
  if (t.roof === 'gable')
    return (
      <mesh position={[0, 0, -(t.d + 0.7) / 2]} castShadow={cast}>
        <extrudeGeometry args={[shape, { depth: t.d + 0.7, bevelEnabled: false }]} />
        {mat}
        {edges}
      </mesh>
    )
  if (t.roof === 'hip')
    return (
      <group scale={[1, 1, t.d / t.w]} position={[0, 1.1, 0]}>
        <mesh rotation={[0, Math.PI / 4, 0]} castShadow={cast}>
          <cylinderGeometry args={[hipR * 0.3, hipR, 2.2, 4]} />
          {mat}
          {edges}
        </mesh>
      </group>
    )
  return (
    <mesh position={[0, 0.15, 0]} castShadow={cast}>
      <boxGeometry args={[t.w + 0.5, 0.3, t.d + 0.5]} />
      {mat}
      {edges}
    </mesh>
  )
}

function Model({ type, cur, stageProgress }) {
  const t = TYPES[type] ?? TYPES.maisonette
  const H = t.floors * t.fh
  const L = [0, 1, 2, 3, 4, 5].map((i) => layer(i, cur, stageProgress))

  const shape = useMemo(() => {
    const s = new THREE.Shape()
    const hw = t.w / 2 + 0.35
    s.moveTo(-hw, 0)
    s.lineTo(hw, 0)
    s.lineTo(0, 2.4)
    s.closePath()
    return s
  }, [t.w])

  // roof cover sweeps across (left to right) while the roof is in progress
  const roofPlane = useMemo(() => {
    const c = L[3].state === 'now' ? -(t.w / 2 + 1) + L[3].p * (t.w + 2) : 1000
    return new THREE.Plane(new THREE.Vector3(-1, 0, 0), c)
  }, [L[3].state, L[3].p, t.w]) // eslint-disable-line react-hooks/exhaustive-deps

  // walls start grey blockwork and turn plaster-coloured as the finishes progress
  const wallColor = RAW.clone().lerp(PLASTER, L[5].p)

  const nWin = Math.max(2, Math.round(t.w / 3))
  const slot = t.w / nWin
  const doorIdx = Math.floor(nWin / 2)
  const doorX = (doorIdx - nWin / 2 + 0.5) * slot

  const openings = []
  for (const side of [1, -1])
    for (let f = 0; f < t.floors; f++)
      for (let i = 0; i < nWin; i++)
        openings.push({ x: -t.w / 2 + (i + 0.5) * slot, f, side, door: f === 0 && i === doorIdx && side === 1 })
  openings.sort((a, b) => Number(a.door) - Number(b.door)) // the front door is fitted last
  const installed = L[4].state === 'done' ? openings.length : L[4].state === 'now' ? Math.ceil(L[4].p * openings.length) : 0

  const wallH = H * L[2].p
  const footH = (BASE + 0.2) * Math.max(L[1].p, 0.05)
  const rebar = cur === 1 || cur === 2
  const rx = t.w / 2 - 0.15
  const rz = t.d / 2 - 0.15

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[30, 64]} />
        <meshStandardMaterial color="#252c32" />
      </mesh>
      <gridHelper args={[60, 30, '#2d363c', '#272f35']} position={[0, 0.01, 0]} />

      {/* 0 site preparation: cleared plate and corner pegs */}
      <Box p={[0, 0.03, 0]} s={[t.w + 5, 0.06, t.d + 5]} color="#4a545b" ghost={L[0].state === 'todo'} now={L[0].state === 'now'} />
      {L[0].state !== 'todo' &&
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => (
          <Box key={`${a}${b}`} p={[a * (t.w / 2 + 2.2), 0.45, b * (t.d / 2 + 2.2)]} s={[0.1, 0.9, 0.1]} color="#8a6a3d" detail />
        ))}

      {/* 1 foundation: concrete rises, starter bars stand out of it */}
      {L[1].state !== 'done' && <Box ghost p={[0, BASE / 2 - 0.1, 0]} s={[t.w + 0.5, BASE + 0.2, t.d + 0.5]} />}
      {L[1].state !== 'todo' && (
        <Box p={[0, -0.2 + footH / 2, 0]} s={[t.w + 0.5, footH, t.d + 0.5]} color="#7f9fb3" now={L[1].state === 'now'} />
      )}
      {rebar &&
        [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]].map(([a, b]) => (
          <Box key={`r${a}${b}`} p={[a * rx, BASE + 0.7, b * rz]} s={[0.05, 1.4, 0.05]} color="#8a5a3a" detail cast={false} />
        ))}

      {/* 2 walls and floors rise with the stage progress */}
      {L[2].state !== 'done' && <Box ghost p={[0, BASE + H / 2, 0]} s={[t.w, H, t.d]} />}
      {wallH > 0.02 && <Box p={[0, BASE + wallH / 2, 0]} s={[t.w, wallH, t.d]} color={wallColor} now={L[2].state === 'now'} />}
      {Array.from({ length: t.floors - 1 }, (_, i) => {
        const y = (i + 1) * t.fh
        const built = y < wallH
        return <Box key={i} ghost={!built} p={[0, BASE + y, 0]} s={[t.w + 0.15, 0.12, t.d + 0.15]} color="#9aa3aa" />
      })}

      {/* 3 roof */}
      <group position={[0, BASE + H, 0]}>
        {L[3].state !== 'done' && <Roof t={t} shape={shape} ghost />}
        {L[3].state !== 'todo' && <Roof t={t} shape={shape} now={L[3].state === 'now'} plane={roofPlane} />}
      </group>

      {/* 4 doors and windows are fitted one by one */}
      {openings.slice(0, installed).map((o) => (
        <group key={`${o.side}-${o.f}-${o.x}`}>
          {o.door ? (
            <Box detail p={[o.x, BASE + 1.05, o.side * (t.d / 2 + 0.03)]} s={[1.1, 2.1, 0.08]} color="#6b4a2b" />
          ) : (
            <>
              <Box detail p={[o.x, BASE + o.f * t.fh + t.fh * 0.58, o.side * (t.d / 2 + 0.02)]} s={[1.15, 1.45, 0.05]} color="#e9eaea" />
              <Box detail p={[o.x, BASE + o.f * t.fh + t.fh * 0.58, o.side * (t.d / 2 + 0.06)]} s={[0.95, 1.25, 0.05]} color="#5f86a3" extra={{ metalness: 0.5, roughness: 0.15 }} />
            </>
          )}
        </group>
      ))}

      {/* 5 finishes: the walls turn plaster (above) and the path is laid */}
      {L[5].state !== 'todo' && (
        <Box p={[doorX, 0.04, t.d / 2 + 0.6 + 2 * L[5].p]} s={[1.6, 0.08, 4 * L[5].p]} color="#7b858c" now={L[5].state === 'now'} />
      )}
    </group>
  )
}

export default function House3D({ type, stage, stageProgress = 0 }) {
  const cur = Math.max(0, stageIndex(stage))
  const t = TYPES[type] ?? TYPES.maisonette
  const k = Math.max(t.w, t.d) / 10 // frame bigger houses from further away
  return (
    <div className="house3d">
      <Canvas
        key={type}
        shadows
        camera={{ position: [13.5 * k, 7.5 * k, 15.5 * k], fov: 33 }}
        dpr={[1, 1.5]}
        onCreated={({ gl }) => {
          gl.localClippingEnabled = true // needed for the sweeping roof
        }}
      >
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
        <Model type={type} cur={cur} stageProgress={stageProgress} />
        <OrbitControls
          makeDefault
          enablePan={false}
          enableDamping
          minDistance={10 * k}
          maxDistance={34 * k}
          maxPolarAngle={Math.PI / 2.05}
          target={[0, (t.floors * t.fh) / 2.4, 0]}
        />
      </Canvas>
      <small>Drag to rotate · pinch to zoom</small>
    </div>
  )
}
