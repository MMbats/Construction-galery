import { useMemo, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { Edges, OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { stageIndex } from '../lib/stages'
import { progressColor } from '../lib/layouts'

// The estate plan in 3D. Every plot carries a small model of its house at its real stage:
// cleared ground -> slab -> walls rising -> roof -> windows -> finished villa colours.
// Plan pixels / 10 = scene units; the plan's centre is the scene's origin.
const S = 10
const AMBER = '#f0b429'
const RAW = new THREE.Color('#b3b5b1') // bare blockwork
const CLAD = new THREE.Color('#3d4247') // finished dark cladding, as in the villa renders
const FLOOR_H = 1.05

const stageOf = (i, cur, sp) => (i < cur ? 1 : i === cur ? Math.max(0.05, sp / 100) : 0)

function Tree({ x, z, s = 1 }) {
  return (
    <group position={[x, 0, z]} scale={s}>
      <mesh position={[0, 0.35, 0]}>
        <cylinderGeometry args={[0.08, 0.1, 0.7, 6]} />
        <meshStandardMaterial color="#6b4f35" />
      </mesh>
      <mesh position={[0, 1.05, 0]} castShadow>
        <icosahedronGeometry args={[0.55, 0]} />
        <meshStandardMaterial color="#4f7d43" flatShading />
      </mesh>
    </group>
  )
}

function PlotHouse({ plot, house, cx, cz, selected, onSelect, onHover }) {
  const w = plot.w / S
  const d = plot.h / S
  const x = (plot.x + plot.w / 2 - cx) / S
  const z = (plot.y + plot.h / 2 - cz) / S
  const cur = house ? Math.max(0, stageIndex(house.current_stage)) : -1
  const p = (i) => (house ? stageOf(i, cur, house.stage_progress) : 0)
  const fw = w * 0.52
  const fd = d * 0.56
  const H = FLOOR_H * 2
  const roofH = fd * 0.55

  const roofShape = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(-fd / 2 - 0.2, 0)
    s.lineTo(fd / 2 + 0.2, 0)
    s.lineTo(0, roofH)
    s.closePath()
    return s
  }, [fd, roofH])

  const now = (i) => house && cur === i
  const wallH = H * p(2)
  const wallColor = RAW.clone().lerp(CLAD, p(5))
  const windows = Math.round(p(4) * 6)
  const tile = house ? (cur === 0 ? '#9c7b55' : progressColor(house.progress_percent)) : progressColor(0)

  const events = {
    onClick: (e) => {
      e.stopPropagation()
      onSelect(plot.n)
    },
    onPointerOver: (e) => {
      e.stopPropagation()
      onHover(plot.n)
    },
    onPointerOut: () => onHover(null),
  }

  return (
    <group position={[x, 0, z]} {...events}>
      <mesh position={[0, 0.03, 0]} receiveShadow>
        <boxGeometry args={[w - 0.25, 0.06, d - 0.25]} />
        <meshStandardMaterial color={tile} roughness={1} />
        {selected && <Edges color={AMBER} />}
      </mesh>
      {house && p(1) > 0 && (
        <mesh position={[0, 0.06 + 0.09 * p(1), 0]} castShadow receiveShadow>
          <boxGeometry args={[fw + 0.2, 0.18 * p(1), fd + 0.2]} />
          <meshStandardMaterial color="#8fa9b8" emissive={now(1) ? AMBER : '#000'} emissiveIntensity={now(1) ? 0.15 : 0} />
        </mesh>
      )}
      {wallH > 0.02 && (
        <mesh position={[0, 0.24 + wallH / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[fw, wallH, fd]} />
          <meshStandardMaterial color={wallColor} roughness={0.9} emissive={now(2) ? AMBER : '#000'} emissiveIntensity={now(2) ? 0.12 : 0} />
        </mesh>
      )}
      {/* stone feature column, part of the walls once they are up */}
      {p(2) >= 1 && (
        <mesh position={[-fw * 0.18, 0.24 + H / 2 + 0.15, fd / 2 + 0.06]} castShadow>
          <boxGeometry args={[0.35, H + 0.3, 0.14]} />
          <meshStandardMaterial color={p(5) > 0.5 ? '#b9a98f' : '#a8aaa6'} />
        </mesh>
      )}
      {p(3) > 0 && (
        <mesh position={[-(fw + 0.5) / 2, 0.24 + H, 0]} rotation={[0, Math.PI / 2, 0]} scale={[1, 1, p(3)]} castShadow>
          <extrudeGeometry args={[roofShape, { depth: fw + 0.5, bevelEnabled: false }]} />
          <meshStandardMaterial color="#5a4632" side={THREE.DoubleSide} emissive={now(3) ? AMBER : '#000'} emissiveIntensity={now(3) ? 0.15 : 0} />
        </mesh>
      )}
      {Array.from({ length: windows }, (_, i) => {
        const col = i % 3
        const floor = Math.floor(i / 3)
        return (
          <mesh key={i} position={[fw * (0.05 + col * 0.15), 0.24 + FLOOR_H * (floor + 0.55), fd / 2 + 0.02]}>
            <boxGeometry args={[fw * 0.12, FLOOR_H * 0.6, 0.04]} />
            <meshStandardMaterial color="#e8c98a" emissive="#c99a45" emissiveIntensity={0.25} />
          </mesh>
        )
      })}
    </group>
  )
}

export default function Estate3D({ layout, byPlot, selected, onSelect }) {
  const [hover, setHover] = useState(null)
  const b = layout.bounds
  const cx = b.x + b.w / 2
  const cz = b.y + b.h / 2
  const rect = (r) => ({ x: (r.x + r.w / 2 - cx) / S, z: (r.y + r.h / 2 - cz) / S, w: r.w / S, d: r.h / S })

  // street trees along the main roads, spaced every ~4 units
  const trees = useMemo(() => {
    const out = []
    for (let x = b.x + 20; x < b.x + b.w; x += 40) out.push([(x - cx) / S, (96 - cz) / S])
    for (const a of layout.amenities.filter((a) => a.kind === 'park')) {
      for (let i = 0; i < 6; i++) {
        const r = rect(a)
        out.push([r.x + ((i % 2) - 0.5) * r.w * 0.6, r.z + (Math.floor(i / 2) - 1) * r.d * 0.32])
      }
    }
    return out
  }, [layout]) // eslint-disable-line react-hooks/exhaustive-deps

  const info = hover ?? selected
  const h = info != null ? byPlot[info] : null

  return (
    <div className="estate-3d">
      <Canvas shadows camera={{ position: [0, 62, 58], fov: 38 }} dpr={[1, 1.5]} onPointerMissed={() => onSelect(null)}>
        <color attach="background" args={['#dfe6ea']} />
        <fog attach="fog" args={['#dfe6ea', 120, 220]} />
        <hemisphereLight args={['#ffffff', '#8a9a7a', 1.1]} />
        <directionalLight
          position={[30, 50, 25]}
          intensity={1.6}
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-camera-left={-60}
          shadow-camera-right={60}
          shadow-camera-top={35}
          shadow-camera-bottom={-35}
          shadow-bias={-0.0005}
        />

        {/* ground, roads, amenities */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
          <planeGeometry args={[b.w / S + 30, b.h / S + 30]} />
          <meshStandardMaterial color="#9fb58a" />
        </mesh>
        {layout.roads.map((r, i) => {
          const q = rect(r)
          return (
            <mesh key={i} position={[q.x, 0.01, q.z]} receiveShadow>
              <boxGeometry args={[q.w, 0.02, q.d]} />
              <meshStandardMaterial color="#6f757a" roughness={1} />
            </mesh>
          )
        })}
        {layout.amenities.map((a) => {
          const q = rect(a)
          return (
            <mesh key={a.label} position={[q.x, 0.04, q.z]} receiveShadow>
              <boxGeometry args={[q.w - 0.4, 0.08, q.d - 0.4]} />
              <meshStandardMaterial color={a.kind === 'yard' ? '#b49a74' : '#7fae6a'} roughness={1} />
            </mesh>
          )
        })}
        <mesh position={[(layout.roundabout.x - cx) / S, 0.08, (layout.roundabout.y - cz) / S]}>
          <cylinderGeometry args={[layout.roundabout.r / S, layout.roundabout.r / S, 0.16, 24]} />
          <meshStandardMaterial color="#6f9f5a" />
        </mesh>
        <mesh position={[(layout.gate.x - cx) / S, 0.6, (layout.gate.y + 12 - cz) / S]} castShadow>
          <boxGeometry args={[3, 1.2, 1.4]} />
          <meshStandardMaterial color="#a0522d" />
        </mesh>
        {trees.map(([x, z], i) => (
          <Tree key={i} x={x} z={z} />
        ))}

        {layout.plots.map((p) => (
          <PlotHouse
            key={p.n}
            plot={p}
            house={byPlot[p.n]}
            cx={cx}
            cz={cz}
            selected={selected === p.n}
            onSelect={onSelect}
            onHover={setHover}
          />
        ))}

        <OrbitControls makeDefault enableDamping minDistance={12} maxDistance={130} maxPolarAngle={Math.PI / 2.3} screenSpacePanning={false} />
      </Canvas>
      {info != null && (
        <div className="estate-tip">
          Plot {info}
          {layout.special[info] ? ` · ${layout.special[info]}` : ''}
          {h ? ` · ${h.progress_percent}%` : ' · no house yet'}
        </div>
      )}
      <small>Drag to rotate · right-drag or two fingers to move · scroll or pinch to zoom · tap a plot</small>
    </div>
  )
}
