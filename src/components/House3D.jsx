import { useMemo } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { stageIndex } from '../lib/stages'

// Procedural 3D house. Same rules as the SVG: finished stages solid, current stage
// glowing in the accent colour, later stages ghosted. Swap for a Blender .glb later.
const TYPES = {
  bungalow: { floors: 1, w: 10, d: 8, fh: 3, roof: 'hip' },
  maisonette: { floors: 2, w: 8, d: 8, fh: 3, roof: 'gable' },
  mansion: { floors: 2, w: 14, d: 10, fh: 3.2, roof: 'hip' },
  flat: { floors: 4, w: 9, d: 8, fh: 2.8, roof: 'flat' },
}
const ACCENT = '#c2410c'
const BASE = 0.3 // top of the foundation

function mat(state, color) {
  if (state === 'todo') return { color: '#8b8780', transparent: true, opacity: 0.16, depthWrite: false }
  if (state === 'now') return { color, emissive: ACCENT, emissiveIntensity: 0.45 }
  return { color }
}

function Model({ type, cur }) {
  const t = TYPES[type] ?? TYPES.maisonette
  const st = (i) => (i < cur ? 'done' : i === cur ? 'now' : 'todo')
  const H = t.floors * t.fh
  const nWin = Math.max(2, Math.round(t.w / 2.8))
  const slot = t.w / nWin
  const doorIdx = Math.floor(nWin / 2)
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
  const openings = []
  for (const side of [1, -1])
    for (let f = 0; f < t.floors; f++)
      for (let i = 0; i < nWin; i++) {
        const x = -t.w / 2 + (i + 0.5) * slot
        const isDoor = f === 0 && i === doorIdx && side === 1
        openings.push(
          <mesh key={`${side}-${f}-${i}`} position={[x, BASE + f * t.fh + (isDoor ? 1.05 : t.fh * 0.58), side * (t.d / 2 + 0.03)]}>
            <boxGeometry args={isDoor ? [1.1, 2.1, 0.1] : [0.9, 1.2, 0.08]} />
            <meshStandardMaterial {...mat(st(4), isDoor ? '#6b4423' : '#9ec5e6')} />
          </mesh>,
        )
      }

  return (
    <group>
      {/* ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[24, 48]} />
        <meshStandardMaterial color="#b5946b" />
      </mesh>

      {/* 0 site preparation */}
      <group>
        <mesh position={[0, 0.03, 0]}>
          <boxGeometry args={[t.w + 4, 0.06, t.d + 4]} />
          <meshStandardMaterial {...mat(st(0), '#cfae82')} />
        </mesh>
        {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => (
          <mesh key={`${a}${b}`} position={[a * (t.w / 2 + 2), 0.5, b * (t.d / 2 + 2)]}>
            <boxGeometry args={[0.12, 1, 0.12]} />
            <meshStandardMaterial {...mat(st(0), '#8a6a3d')} />
          </mesh>
        ))}
      </group>

      {/* 1 foundation */}
      <mesh position={[0, BASE / 2 - 0.1, 0]}>
        <boxGeometry args={[t.w + 0.6, BASE + 0.2, t.d + 0.6]} />
        <meshStandardMaterial {...mat(st(1), '#8a8780')} />
      </mesh>

      {/* 2 walls and floors */}
      <group>
        <mesh position={[0, BASE + H / 2, 0]}>
          <boxGeometry args={[t.w, H, t.d]} />
          <meshStandardMaterial {...mat(st(2), cur >= 5 ? '#f0e1c8' : '#c9c3b6')} />
        </mesh>
        {Array.from({ length: t.floors - 1 }, (_, i) => (
          <mesh key={i} position={[0, BASE + (i + 1) * t.fh, 0]}>
            <boxGeometry args={[t.w + 0.2, 0.14, t.d + 0.2]} />
            <meshStandardMaterial {...mat(st(2), '#8a8780')} />
          </mesh>
        ))}
      </group>

      {/* 3 roof */}
      <group position={[0, BASE + H, 0]}>
        {t.roof === 'gable' && (
          <mesh position={[0, 0, -(t.d + 0.8) / 2]}>
            <extrudeGeometry args={[gableShape, { depth: t.d + 0.8, bevelEnabled: false }]} />
            <meshStandardMaterial {...mat(st(3), '#9a4f2e')} />
          </mesh>
        )}
        {t.roof === 'hip' && (
          <group scale={[1, 1, t.d / t.w]} position={[0, 1.2, 0]}>
            <mesh rotation={[0, Math.PI / 4, 0]}>
              <cylinderGeometry args={[hipR * 0.3, hipR, 2.4, 4]} />
              <meshStandardMaterial {...mat(st(3), '#9a4f2e')} />
            </mesh>
          </group>
        )}
        {t.roof === 'flat' && (
          <mesh position={[0, 0.15, 0]}>
            <boxGeometry args={[t.w + 0.6, 0.3, t.d + 0.6]} />
            <meshStandardMaterial {...mat(st(3), '#6e6a63')} />
          </mesh>
        )}
      </group>

      {/* 4 windows, doors and services */}
      <group>{openings}</group>

      {/* 5 finishes: bushes and a path */}
      <group>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * (t.w / 2 + 1.3), 0.6, t.d / 2 + 0.6]}>
            <sphereGeometry args={[0.7, 16, 12]} />
            <meshStandardMaterial {...mat(st(5), '#5b8a3c')} />
          </mesh>
        ))}
        <mesh position={[(doorIdx - nWin / 2 + 0.5) * slot, 0.05, t.d / 2 + 1.6]}>
          <boxGeometry args={[1.2, 0.1, 3]} />
          <meshStandardMaterial {...mat(st(5), '#d9d3c4')} />
        </mesh>
      </group>
    </group>
  )
}

export default function House3D({ type, stage }) {
  const cur = Math.max(0, stageIndex(stage))
  const t = TYPES[type] ?? TYPES.maisonette
  return (
    <div className="house3d">
      <Canvas camera={{ position: [17, 10, 19], fov: 38 }} dpr={[1, 1.5]}>
        <color attach="background" args={['#e6eff6']} />
        <ambientLight intensity={0.8} />
        <directionalLight position={[10, 16, 8]} intensity={1.4} />
        <Model type={type} cur={cur} />
        <OrbitControls
          enablePan={false}
          autoRotate
          autoRotateSpeed={0.8}
          minDistance={14}
          maxDistance={38}
          maxPolarAngle={Math.PI / 2.05}
          target={[0, (t.floors * t.fh) / 2, 0]}
        />
      </Canvas>
      <small className="muted">Drag to rotate · pinch to zoom</small>
    </div>
  )
}
