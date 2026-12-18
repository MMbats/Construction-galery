import { useMemo } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { stageIndex } from '../lib/stages'

// Procedural 3D house (no model files needed). Finished stages are solid and textured, the current
// stage glows and shows scaffolding, later stages are ghosted. While the walls stage is current,
// the walls rise with the progress %. A Blender .glb can replace this later.
const TYPES = {
  bungalow: { floors: 1, w: 10, d: 8, fh: 3, roof: 'hip' },
  maisonette: { floors: 2, w: 8, d: 8, fh: 3, roof: 'gable' },
  mansion: { floors: 2, w: 14, d: 10, fh: 3.2, roof: 'hip' },
  flat: { floors: 4, w: 9, d: 8, fh: 2.8, roof: 'flat' },
}
const ACCENT = '#c2410c'
const BASE = 0.3 // top of the foundation

/* ---------- small procedural textures (drawn once, a few KB each) ---------- */
function rng(seed) {
  let s = seed
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}
function canvasTex(size, draw) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  draw(c.getContext('2d'), size)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}
let TEX
function textures() {
  if (TEX) return TEX
  TEX = {
    // 4 blocks x 4 courses; one tile = 1.6 m x 0.8 m (see repeat below)
    block: canvasTex(256, (g, n) => {
      const r = rng(7)
      g.fillStyle = '#8f8a7e'
      g.fillRect(0, 0, n, n)
      const bw = n / 4
      for (let y = 0; y < 4; y++)
        for (let x = -1; x < 4; x++) {
          const l = 168 + Math.floor(r() * 30)
          g.fillStyle = `rgb(${l},${l - 5},${l - 14})`
          g.fillRect(x * bw + (y % 2) * (bw / 2) + 2, y * bw + 2, bw - 4, bw - 4)
        }
    }),
    roof: (() => {
      const t = canvasTex(256, (g, n) => {
        const r = rng(11)
        const rows = 8
        const rh = n / rows
        for (let y = 0; y < rows; y++) {
          for (let x = -1; x < 6; x++) {
            const l = 150 + Math.floor(r() * 30)
            g.fillStyle = `rgb(${l},${Math.floor(l * 0.5)},${Math.floor(l * 0.3)})`
            g.fillRect(x * (n / 6) + (y % 2) * (n / 12) + 1, y * rh, n / 6 - 2, rh - 2)
          }
        }
      })
      t.repeat.set(0.6, 0.6)
      return t
    })(),
    grass: (() => {
      const t = canvasTex(128, (g, n) => {
        const r = rng(3)
        g.fillStyle = '#76964a'
        g.fillRect(0, 0, n, n)
        for (let i = 0; i < 700; i++) {
          g.fillStyle = r() > 0.5 ? 'rgba(60,90,30,0.5)' : 'rgba(150,180,90,0.5)'
          g.fillRect(r() * n, r() * n, 2, 3)
        }
      })
      t.repeat.set(14, 14)
      return t
    })(),
  }
  return TEX
}

/* ---------- materials: done = solid, now = soft accent glow, todo = ghost ---------- */
function mat(state, color, extra = {}) {
  if (state === 'todo') return { color: '#8b8780', transparent: true, opacity: 0.14, depthWrite: false }
  if (state === 'now') return { color, emissive: ACCENT, emissiveIntensity: 0.22, roughness: 0.85, ...extra }
  return { color, roughness: 0.85, ...extra }
}

function Box({ p, s, state, color, extra }) {
  return (
    <mesh position={p} castShadow={state !== 'todo'} receiveShadow>
      <boxGeometry args={s} />
      <meshStandardMaterial {...mat(state, color, extra)} />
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
  const c = '#b08d57'
  return (
    <group>
      {poles.map(([x, z]) => (
        <mesh key={`${x}-${z}`} position={[x, top / 2, z]} castShadow>
          <boxGeometry args={[0.1, top, 0.1]} />
          <meshStandardMaterial color={c} />
        </mesh>
      ))}
      {levels.map((y) => (
        <group key={y}>
          {[-1, 1].map((s) => (
            <mesh key={`a${s}`} position={[0, y, s * (d / 2 + o)]}>
              <boxGeometry args={[w + 2 * o, 0.08, 0.08]} />
              <meshStandardMaterial color={c} />
            </mesh>
          ))}
          {[-1, 1].map((s) => (
            <mesh key={`b${s}`} position={[s * (w / 2 + o), y, 0]}>
              <boxGeometry args={[0.08, 0.08, d + 2 * o]} />
              <meshStandardMaterial color={c} />
            </mesh>
          ))}
          <mesh position={[0, y - 0.05, d / 2 + o]} castShadow>
            <boxGeometry args={[w + 2 * o, 0.06, 0.8]} />
            <meshStandardMaterial color="#c9a56b" />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function Model({ type, cur, percent }) {
  const t = TYPES[type] ?? TYPES.maisonette
  const tex = textures()
  const st = (i) => (i < cur ? 'done' : i === cur ? 'now' : 'todo')
  const H = t.floors * t.fh
  const per = 100 / 6
  // While the walls stage is current, walls rise with the overall progress inside that stage.
  const frac = cur === 2 ? Math.min(1, Math.max(0.35, (percent - 2 * per) / per)) : 1
  const wallH = cur === 2 ? H * frac : H
  const nWin = Math.max(2, Math.round(t.w / 2.8))
  const slot = t.w / nWin
  const doorIdx = Math.floor(nWin / 2)
  const doorX = (doorIdx - nWin / 2 + 0.5) * slot
  const painted = cur >= 5

  const wallTex = useMemo(() => {
    const mk = (len) => {
      const x = tex.block.clone()
      x.needsUpdate = true
      x.repeat.set(len / 1.6, wallH / 0.8)
      return x
    }
    return { x: mk(t.d), z: mk(t.w) }
  }, [tex, t.w, t.d, wallH])

  const gableShape = useMemo(() => {
    const s = new THREE.Shape()
    const hw = t.w / 2 + 0.4
    s.moveTo(-hw, 0)
    s.lineTo(hw, 0)
    s.lineTo(0, 2.6)
    s.closePath()
    return s
  }, [t.w])

  const wallFace = (i) =>
    i === 2 || i === 3
      ? mat(st(2), '#b8b2a4')
      : painted
        ? mat(st(2), '#efe0c6', { roughness: 0.95 })
        : mat(st(2), '#ffffff', { map: i < 2 ? wallTex.x : wallTex.z })

  const hipR = (t.w + 1.2) / Math.SQRT2
  const roofMap = { map: tex.roof, roughness: 0.75 }
  const openings = []
  for (const side of [1, -1])
    for (let f = 0; f < t.floors; f++)
      for (let i = 0; i < nWin; i++) {
        const x = -t.w / 2 + (i + 0.5) * slot
        const z = side * (t.d / 2 + 0.03)
        const s4 = st(4)
        if (f === 0 && i === doorIdx && side === 1)
          openings.push(
            <group key="door">
              <Box p={[x, BASE + 1.15, z]} s={[1.35, 2.3, 0.1]} state={s4} color="#f4f1ea" />
              <Box p={[x, BASE + 1.05, z + 0.05]} s={[1.1, 2.1, 0.08]} state={s4} color="#6b4423" />
              <Box p={[x + 0.4, BASE + 1.05, z + 0.12]} s={[0.08, 0.2, 0.06]} state={s4} color="#d9b95b" extra={{ metalness: 0.6 }} />
            </group>,
          )
        else {
          const y = BASE + f * t.fh + t.fh * 0.58
          openings.push(
            <group key={`${side}-${f}-${i}`}>
              <Box p={[x, y, z]} s={[1.1, 1.4, 0.08]} state={s4} color="#f4f1ea" />
              <Box p={[x, y, z + side * 0.03]} s={[0.9, 1.2, 0.08]} state={s4} color="#8fb8d8" extra={{ metalness: 0.25, roughness: 0.15 }} />
              <Box p={[x, y - 0.75, z + side * 0.08]} s={[1.25, 0.08, 0.22]} state={s4} color="#d8d0c0" />
            </group>,
          )
        }
      }

  return (
    <group>
      {/* grass */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[40, 48]} />
        <meshStandardMaterial map={tex.grass} />
      </mesh>

      {/* 0 site preparation: cleared earth, pegs, and material piles while building */}
      <group>
        <Box p={[0, 0.03, 0]} s={[t.w + 6, 0.06, t.d + 6]} state={st(0)} color="#b89868" />
        {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => (
          <Box key={`${a}${b}`} p={[a * (t.w / 2 + 3), 0.5, b * (t.d / 2 + 3)]} s={[0.12, 1, 0.12]} state={st(0)} color="#8a6a3d" />
        ))}
      </group>
      {cur <= 3 && (
        <group position={[t.w / 2 + 3.6, 0, t.d / 2 - 1.5]}>
          {[[0, 0.2, 0], [0.9, 0.2, 0], [0.45, 0.6, 0]].map((p) => (
            <mesh key={p.join()} position={p} castShadow>
              <boxGeometry args={[0.8, 0.4, 0.5]} />
              <meshStandardMaterial color="#a8a294" />
            </mesh>
          ))}
          <mesh position={[0.4, 0.4, 1.6]} castShadow>
            <coneGeometry args={[1, 0.8, 14]} />
            <meshStandardMaterial color="#d6b87a" />
          </mesh>
        </group>
      )}

      {/* 1 foundation */}
      <Box p={[0, BASE / 2 - 0.1, 0]} s={[t.w + 0.6, BASE + 0.2, t.d + 0.6]} state={st(1)} color="#8a8780" extra={{ roughness: 1 }} />

      {/* 2 walls and floors (rising while this is the current stage) */}
      <group>
        <mesh position={[0, BASE + wallH / 2, 0]} castShadow={st(2) !== 'todo'} receiveShadow>
          <boxGeometry args={[t.w, wallH, t.d]} />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <meshStandardMaterial key={i} attach={`material-${i}`} {...wallFace(i)} />
          ))}
        </mesh>
        {cur === 2 && frac < 1 && (
          <Box p={[0, BASE + (wallH + H) / 2, 0]} s={[t.w, H - wallH, t.d]} state="todo" color="#8b8780" />
        )}
        {Array.from({ length: t.floors - 1 }, (_, i) => {
          const y = (i + 1) * t.fh
          const s = cur > 2 ? 'done' : cur === 2 && y < wallH ? 'now' : 'todo'
          return <Box key={i} p={[0, BASE + y, 0]} s={[t.w + 0.2, 0.14, t.d + 0.2]} state={s} color="#8a8780" />
        })}
      </group>

      {/* 3 roof */}
      <group position={[0, BASE + H, 0]}>
        {t.roof === 'gable' && (
          <mesh position={[0, 0, -(t.d + 0.8) / 2]} castShadow={st(3) !== 'todo'}>
            <extrudeGeometry args={[gableShape, { depth: t.d + 0.8, bevelEnabled: false }]} />
            <meshStandardMaterial {...mat(st(3), '#ffffff', roofMap)} />
          </mesh>
        )}
        {t.roof === 'hip' && (
          <group scale={[1, 1, t.d / t.w]} position={[0, 1.2, 0]}>
            <mesh rotation={[0, Math.PI / 4, 0]} castShadow={st(3) !== 'todo'}>
              <cylinderGeometry args={[hipR * 0.3, hipR, 2.4, 4]} />
              <meshStandardMaterial {...mat(st(3), '#ffffff', roofMap)} />
            </mesh>
          </group>
        )}
        {t.roof === 'flat' && (
          <>
            <Box p={[0, 0.15, 0]} s={[t.w + 0.6, 0.3, t.d + 0.6]} state={st(3)} color="#6e6a63" />
            <mesh position={[t.w * 0.2, 0.9, 0]} castShadow={st(3) !== 'todo'}>
              <cylinderGeometry args={[0.6, 0.6, 1.2, 14]} />
              <meshStandardMaterial {...mat(st(3), '#3b6ea5', { metalness: 0.3 })} />
            </mesh>
          </>
        )}
        {t.roof !== 'flat' && t.floors <= 2 && (
          <Box p={[t.w * 0.28, 1.5, 0]} s={[0.7, 2.2, 0.7]} state={st(3)} color="#9c5b46" />
        )}
      </group>

      {/* 4 windows, doors, porch and steps */}
      <group>
        {openings}
        {t.roof !== 'flat' && (
          <group>
            <Box p={[doorX, BASE + 2.55, t.d / 2 + 0.7]} s={[2.4, 0.15, 1.5]} state={st(4)} color="#e6e0d2" />
            <Box p={[doorX - 1.05, BASE + 1.25, t.d / 2 + 1.3]} s={[0.12, 2.5, 0.12]} state={st(4)} color="#e6e0d2" />
            <Box p={[doorX + 1.05, BASE + 1.25, t.d / 2 + 1.3]} s={[0.12, 2.5, 0.12]} state={st(4)} color="#e6e0d2" />
          </group>
        )}
        <Box p={[doorX, 0.12, t.d / 2 + 0.7]} s={[2, 0.24, 1.2]} state={st(4)} color="#a8a294" />
      </group>

      {/* 5 finishes: boundary wall with gate gap, path, bushes, trees */}
      <group>
        {(() => {
          const px = t.w / 2 + 4.5
          const pz = t.d / 2 + 4.5
          const gate = 1.6
          const wallC = '#d8d0c0'
          return (
            <>
              <Box p={[0, 0.6, -pz]} s={[px * 2, 1.2, 0.25]} state={st(5)} color={wallC} />
              <Box p={[-px, 0.6, 0]} s={[0.25, 1.2, pz * 2]} state={st(5)} color={wallC} />
              <Box p={[px, 0.6, 0]} s={[0.25, 1.2, pz * 2]} state={st(5)} color={wallC} />
              <Box p={[(-px - gate + doorX) / 2 - 0.0, 0.6, pz]} s={[px - gate + doorX, 1.2, 0.25]} state={st(5)} color={wallC} />
              <Box p={[(px + gate + doorX) / 2, 0.6, pz]} s={[px - gate - doorX, 1.2, 0.25]} state={st(5)} color={wallC} />
            </>
          )
        })()}
        <Box p={[doorX, 0.04, t.d / 2 + 3.2]} s={[1.4, 0.08, 5]} state={st(5)} color="#d9d3c4" />
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * (t.w / 2 + 1.5), 0.55, t.d / 2 + 0.6]} castShadow={st(5) !== 'todo'}>
            <sphereGeometry args={[0.7, 16, 12]} />
            <meshStandardMaterial {...mat(st(5), '#4f8a3a')} />
          </mesh>
        ))}
        {[[-1, -1], [1, -1]].map(([a, b]) => (
          <group key={`${a}${b}`} position={[a * (t.w / 2 + 2.6), 0, b * (t.d / 2 + 2.2)]}>
            <mesh position={[0, 1, 0]} castShadow={st(5) !== 'todo'}>
              <cylinderGeometry args={[0.15, 0.2, 2, 8]} />
              <meshStandardMaterial {...mat(st(5), '#6b4a2b')} />
            </mesh>
            <mesh position={[0, 2.8, 0]} castShadow={st(5) !== 'todo'}>
              <sphereGeometry args={[1.3, 16, 12]} />
              <meshStandardMaterial {...mat(st(5), '#4f8a3a')} />
            </mesh>
          </group>
        ))}
      </group>

      {/* scaffolding while walls or roof are being built */}
      {(cur === 2 || cur === 3) && <Scaffold w={t.w} d={t.d} top={BASE + (cur === 2 ? wallH : H) + 1.5} />}
    </group>
  )
}

export default function House3D({ type, stage, percent = 0 }) {
  const cur = Math.max(0, stageIndex(stage))
  const t = TYPES[type] ?? TYPES.maisonette
  return (
    <div className="house3d">
      <Canvas shadows camera={{ position: [18, 10, 20], fov: 36 }} dpr={[1, 1.5]}>
        <color attach="background" args={['#dcebf7']} />
        <fog attach="fog" args={['#dcebf7', 45, 95]} />
        <hemisphereLight args={['#e0eefc', '#8d7b5f', 0.9]} />
        <directionalLight
          position={[12, 18, 9]}
          intensity={1.7}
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
          autoRotateSpeed={0.7}
          minDistance={14}
          maxDistance={40}
          maxPolarAngle={Math.PI / 2.05}
          target={[0, (t.floors * t.fh) / 2, 0]}
        />
      </Canvas>
      <small className="muted">Drag to rotate · pinch to zoom</small>
    </div>
  )
}
