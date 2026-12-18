import { useMemo } from 'react'
import { Canvas } from '@react-three/fiber'
import { Edges, OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { stageIndex } from '../lib/stages'

// Architectural-model style 3D house, generated in code (no model files). Same language as the 2D
// drawing: finished stages solid, the current stage amber, later stages faint outlines.
// While the walls stage is current they rise with the progress %. A Blender .glb can replace this.
const TYPES = {
  bungalow: { floors: 1, w: 10, d: 8, fh: 3, roof: 'hip' },
  maisonette: { floors: 2, w: 8, d: 8, fh: 3, roof: 'gable' },
  mansion: { floors: 2, w: 14, d: 10, fh: 3.2, roof: 'hip' },
  flat: { floors: 4, w: 9, d: 8, fh: 2.8, roof: 'flat' },
}
const AMBER = '#f0b429'
const BASE = 0.3 // top of the foundation

function mat(state, color, extra = {}) {
  if (state === 'todo') return { color: '#8e969c', transparent: true, opacity: 0.04, depthWrite: false }
  if (state === 'now') return { color: '#7a6830', emissive: AMBER, emissiveIntensity: 0.3, roughness: 0.9 }
  return { color, roughness: 0.9, ...extra }
}
const edgeColor = (state) => (state === 'now' ? AMBER : state === 'todo' ? '#7d868d' : '#2b3237')

function Box({ p, s, state, color, extra, edges = true }) {
  return (
    <mesh position={p} castShadow={state !== 'todo'} receiveShadow>
      <boxGeometry args={s} />
      <meshStandardMaterial {...mat(state, color, extra)} />
      {edges && <Edges color={edgeColor(state)} threshold={15} />}
    </mesh>
  )
}

function Scaffold({ w, d, top }) {
  const o = 0.9
  const nx = Math.ceil(w / 2.5)
  const nz = Math.ceil(d / 2.5)
  const poles = []
  for (let i = 0; i <= nx; i++) for (const z of [-d / 2 - o, d / 2 + o]) poles.push([-w / 2 + (i * w) / nx, z])
  for (let i = 1; i < nz; i++) for (const x of [-w / 2 - o, w / 2 + o]) poles.push([x, -d / 2 + (i * d) / nz])
  const levels = []
  for (let y = 1.8; y < top; y += 1.8) levels.push(y)
  const c = '#c9a56b'
  return (
    <group>
      {poles.map(([x, z]) => (
        <mesh key={`${x}-${z}`} position={[x, top / 2, z]}>
          <boxGeometry args={[0.08, top, 0.08]} />
          <meshStandardMaterial color={c} />
        </mesh>
      ))}
      {levels.map((y) => (
        <group key={y}>
          {[-1, 1].map((s) => (
            <mesh key={`a${s}`} position={[0, y, s * (d / 2 + o)]}>
              <boxGeometry args={[w + 2 * o, 0.06, 0.06]} />
              <meshStandardMaterial color={c} />
            </mesh>
          ))}
          {[-1, 1].map((s) => (
            <mesh key={`b${s}`} position={[s * (w / 2 + o), y, 0]}>
              <boxGeometry args={[0.06, 0.06, d + 2 * o]} />
              <meshStandardMaterial color={c} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}

function Model({ type, cur, percent }) {
  const t = TYPES[type] ?? TYPES.maisonette
  const st = (i) => (i < cur ? 'done' : i === cur ? 'now' : 'todo')
  const H = t.floors * t.fh
  const per = 100 / 6
  const frac = cur === 2 ? Math.min(1, Math.max(0.35, (percent - 2 * per) / per)) : 1
  const wallH = H * frac
  const nWin = Math.max(2, Math.round(t.w / 2.8))
  const slot = t.w / nWin
  const doorIdx = Math.floor(nWin / 2)
  const doorX = (doorIdx - nWin / 2 + 0.5) * slot
  const wallColor = cur >= 5 ? '#e9e2d3' : '#b4bac0'

  const gableShape = useMemo(() => {
    const s = new THREE.Shape()
    const hw = t.w / 2 + 0.4
    s.moveTo(-hw, 0)
    s.lineTo(hw, 0)
    s.lineTo(0, 2.6)
    s.closePath()
    return s
  }, [t.w])
  const hipR = (t.w + 1.2) / Math.SQRT2
  const roofMat = <meshStandardMaterial {...mat(st(3), '#5e6a73')} />

  const openings = []
  for (const side of [1, -1])
    for (let f = 0; f < t.floors; f++)
      for (let i = 0; i < nWin; i++) {
        const x = -t.w / 2 + (i + 0.5) * slot
        const z = side * (t.d / 2 + 0.03)
        const s4 = st(4)
        if (f === 0 && i === doorIdx && side === 1)
          openings.push(<Box key="door" p={[x, BASE + 1.05, z + 0.03]} s={[1.1, 2.1, 0.1]} state={s4} color="#8a6a3d" />)
        else
          openings.push(
            <Box
              key={`${side}-${f}-${i}`}
              p={[x, BASE + f * t.fh + t.fh * 0.58, z]}
              s={[0.95, 1.25, 0.08]}
              state={s4}
              color="#7fb7d9"
              extra={{ metalness: 0.2, roughness: 0.2 }}
            />,
          )
      }

  const px = t.w / 2 + 4.5
  const pz = t.d / 2 + 4.5
  const gate = 1.6

  return (
    <group>
      {/* ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[40, 64]} />
        <meshStandardMaterial color="#2b3238" />
      </mesh>
      <gridHelper args={[80, 40, '#3d484f', '#2f383e']} position={[0, 0.01, 0]} />

      {/* 0 site preparation */}
      <Box p={[0, 0.03, 0]} s={[t.w + 6, 0.06, t.d + 6]} state={st(0)} color="#59636b" />
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => (
        <Box key={`${a}${b}`} p={[a * (t.w / 2 + 3), 0.5, b * (t.d / 2 + 3)]} s={[0.12, 1, 0.12]} state={st(0)} color="#8a6a3d" edges={false} />
      ))}

      {/* 1 foundation */}
      <Box p={[0, BASE / 2 - 0.1, 0]} s={[t.w + 0.6, BASE + 0.2, t.d + 0.6]} state={st(1)} color="#6fb0cf" />

      {/* 2 walls and floors (rising while this is the current stage) */}
      <Box p={[0, BASE + wallH / 2, 0]} s={[t.w, wallH, t.d]} state={st(2)} color={wallColor} />
      {cur === 2 && frac < 1 && <Box p={[0, BASE + (wallH + H) / 2, 0]} s={[t.w, H - wallH, t.d]} state="todo" color="#8e969c" />}
      {Array.from({ length: t.floors - 1 }, (_, i) => {
        const y = (i + 1) * t.fh
        const s = cur > 2 ? 'done' : cur === 2 && y < wallH ? 'now' : 'todo'
        return <Box key={i} p={[0, BASE + y, 0]} s={[t.w + 0.2, 0.14, t.d + 0.2]} state={s} color="#8e969c" />
      })}

      {/* 3 roof */}
      <group position={[0, BASE + H, 0]}>
        {t.roof === 'gable' && (
          <mesh position={[0, 0, -(t.d + 0.8) / 2]} castShadow={st(3) !== 'todo'}>
            <extrudeGeometry args={[gableShape, { depth: t.d + 0.8, bevelEnabled: false }]} />
            {roofMat}
            <Edges color={edgeColor(st(3))} threshold={15} />
          </mesh>
        )}
        {t.roof === 'hip' && (
          <group scale={[1, 1, t.d / t.w]} position={[0, 1.2, 0]}>
            <mesh rotation={[0, Math.PI / 4, 0]} castShadow={st(3) !== 'todo'}>
              <cylinderGeometry args={[hipR * 0.3, hipR, 2.4, 4]} />
              {roofMat}
              <Edges color={edgeColor(st(3))} threshold={15} />
            </mesh>
          </group>
        )}
        {t.roof === 'flat' && <Box p={[0, 0.15, 0]} s={[t.w + 0.6, 0.3, t.d + 0.6]} state={st(3)} color="#4c565d" />}
        {t.roof !== 'flat' && t.floors <= 2 && <Box p={[t.w * 0.28, 1.5, 0]} s={[0.7, 2.2, 0.7]} state={st(3)} color="#6c757c" />}
      </group>

      {/* 4 windows, door, porch */}
      <group>{openings}</group>
      {t.roof !== 'flat' && <Box p={[doorX, BASE + 2.55, t.d / 2 + 0.7]} s={[2.4, 0.15, 1.5]} state={st(4)} color="#c9cfd4" />}

      {/* 5 finishes: painted walls (above), boundary wall with a gate, path */}
      <Box p={[0, 0.5, -pz]} s={[px * 2, 1, 0.25]} state={st(5)} color="#9aa2a8" />
      <Box p={[-px, 0.5, 0]} s={[0.25, 1, pz * 2]} state={st(5)} color="#9aa2a8" />
      <Box p={[px, 0.5, 0]} s={[0.25, 1, pz * 2]} state={st(5)} color="#9aa2a8" />
      <Box p={[(-px - gate + doorX) / 2, 0.5, pz]} s={[px - gate + doorX, 1, 0.25]} state={st(5)} color="#9aa2a8" />
      <Box p={[(px + gate + doorX) / 2, 0.5, pz]} s={[px - gate - doorX, 1, 0.25]} state={st(5)} color="#9aa2a8" />
      <Box p={[doorX, 0.04, t.d / 2 + 3.2]} s={[1.4, 0.08, 5]} state={st(5)} color="#6c757c" />

      {(cur === 2 || cur === 3) && <Scaffold w={t.w} d={t.d} top={BASE + (cur === 2 ? wallH : H) + 1.5} />}
    </group>
  )
}

export default function House3D({ type, stage, percent = 0 }) {
  const cur = Math.max(0, stageIndex(stage))
  const t = TYPES[type] ?? TYPES.maisonette
  return (
    <div className="house3d">
      <Canvas shadows camera={{ position: [18, 11, 20], fov: 36 }} dpr={[1, 1.5]}>
        <color attach="background" args={['#22272b']} />
        <fog attach="fog" args={['#22272b', 45, 100]} />
        <hemisphereLight args={['#dfe7ee', '#2b3238', 1.0]} />
        <directionalLight
          position={[12, 18, 9]}
          intensity={1.6}
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-camera-left={-22}
          shadow-camera-right={22}
          shadow-camera-top={22}
          shadow-camera-bottom={-22}
          shadow-bias={-0.0005}
        />
        <Model type={type} cur={cur} percent={percent} />
        <OrbitControls
          makeDefault
          enablePan={false}
          enableDamping
          autoRotate
          autoRotateSpeed={0.6}
          minDistance={14}
          maxDistance={40}
          maxPolarAngle={Math.PI / 2.05}
          target={[0, (t.floors * t.fh) / 2, 0]}
        />
      </Canvas>
      <small>Drag to rotate · pinch to zoom</small>
    </div>
  )
}
