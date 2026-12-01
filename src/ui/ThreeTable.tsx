import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { Slot } from '../engine'
import napUrl from './nap.webp?url'
import { faceUrl } from './Card'
import type { Command, Screen } from './session'
import {
  tableLayout,
  keyOf,
  type CameraPreset,
  type GraphicsQuality,
  type TableColor,
  type TableLayout,
} from './threeLayout'

export type ThreeTableProps = {
  view: Screen
  send: (command: Command) => void
  busy: boolean
  camera: CameraPreset
  quality: GraphicsQuality
  tableColor: TableColor
  animationSpeed: number
  onUnavailable: (error: Error) => void
}

type Pick = { slot: Slot; count: number; id: number }
type DragState = { pick: Pick; pointer: number; x: number; y: number; dragging: boolean }

const faceTextures = new Map<string, THREE.CanvasTexture>()
let textureOwners = 0
let textureGeneration = 0
const feltColors: Record<TableColor, string> = {
  emerald: '#174d3b',
  navy: '#263f5a',
  burgundy: '#563139',
  slate: '#414c50',
}
const qualityOptions = {
  low: { dpr: 1, textureSize: 320, shadows: false, antialias: false },
  medium: { dpr: 1.5, textureSize: 512, shadows: true, antialias: true },
  high: { dpr: 2, textureSize: 768, shadows: true, antialias: true },
} satisfies Record<GraphicsQuality, { dpr: number; textureSize: number; shadows: boolean; antialias: boolean }>

function rasterTexture(url: string, image: HTMLImageElement | ImageBitmap, size: number) {
  const key = `${url}:${size}`
  let texture = faceTextures.get(key)
  if (texture) return texture
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = Math.round(size * 1.4)
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Unable to prepare a card face texture.')
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  texture.minFilter = THREE.LinearMipmapLinearFilter
  faceTextures.set(key, texture)
  return texture
}

function FaceMaterial({ id, size }: { id: number; size: number }) {
  const url = faceUrl(id)
  const image = useTexture(url)
  const texture = useMemo(() => {
    return rasterTexture(url, image.image as HTMLImageElement | ImageBitmap, size)
  }, [image, size, url])
  return <meshBasicMaterial map={texture} toneMapped={false} />
}

function backUrl(player: 0 | 1) {
  const ink = player ? '#622632' : '#15384a'
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="384" height="538" viewBox="0 0 100 140"><rect width="100" height="140" rx="6" fill="#ede2c9"/><rect x="3" y="3" width="94" height="134" rx="4" fill="${ink}"/><rect x="7" y="7" width="86" height="126" rx="3" fill="none" stroke="#dec99f"/><path d="M7 7 93 133M93 7 7 133M7 28 79 133M93 28 21 133M7 112 78 7M93 112 22 7" stroke="#dec99f" stroke-opacity=".55" stroke-width=".7"/><path d="M50 32 78 70 50 108 22 70Z" fill="${ink}" stroke="#d7bd88" stroke-width="1.5"/><path d="M50 38 73 70 50 102 27 70Z" fill="none" stroke="#d7bd88"/><circle cx="50" cy="70" r="13" fill="none" stroke="#d7bd88"/><path d="M44 62h12M50 62v16" stroke="#f0ddb3" stroke-width="2" stroke-linecap="round"/></svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

function BackMaterial({ player, size }: { player: 0 | 1; size: number }) {
  const url = useMemo(() => backUrl(player), [player])
  const image = useTexture(url)
  const texture = useMemo(() => rasterTexture(url, image.image as HTMLImageElement | ImageBitmap, size), [image, size, url])
  return <meshBasicMaterial map={texture} toneMapped={false} />
}

function TextureOwner() {
  useEffect(() => {
    textureOwners++
    textureGeneration++
    return () => {
      textureOwners--
      const generation = ++textureGeneration
      queueMicrotask(() => {
        if (textureOwners !== 0 || textureGeneration !== generation) return
        faceTextures.forEach((texture) => texture.dispose())
        faceTextures.clear()
      })
    }
  }, [])
  return null
}

function Felt({ layout, color }: { layout: TableLayout; color: TableColor }) {
  const texture = useTexture(napUrl)
  useEffect(() => {
    texture.wrapS = THREE.RepeatWrapping
    texture.wrapT = THREE.RepeatWrapping
    texture.repeat.set(3.5, 2.7)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.needsUpdate = true
  }, [texture])
  return (
    <mesh
      receiveShadow
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, layout.top - 0.035, 0]}
    >
      <planeGeometry args={[layout.width, layout.depth]} />
      <meshStandardMaterial map={texture} color={feltColors[color]} roughness={0.96} metalness={0.01} />
    </mesh>
  )
}

function WoodTable({ layout }: { layout: TableLayout }) {
  const top = layout.top - 0.07
  const geometry = useMemo(
    () => new RoundedBoxGeometry(layout.width + 0.62, 0.9, layout.depth + 0.62, 7, 0.28),
    [layout.depth, layout.width],
  )
  const bars = [
    { size: [layout.width, 0.018, 0.035] as [number, number, number], position: [0, top + 0.01, -layout.depth / 2 - 0.08] as [number, number, number] },
    { size: [layout.width, 0.018, 0.035] as [number, number, number], position: [0, top + 0.01, layout.depth / 2 + 0.08] as [number, number, number] },
    { size: [0.035, 0.018, layout.depth] as [number, number, number], position: [-layout.width / 2 - 0.08, top + 0.01, 0] as [number, number, number] },
    { size: [0.035, 0.018, layout.depth] as [number, number, number], position: [layout.width / 2 + 0.08, top + 0.01, 0] as [number, number, number] },
  ]
  return (
    <group>
      <mesh geometry={geometry} position={[0, top - 0.46, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#402b1d" roughness={0.3} metalness={0.12} />
      </mesh>
      {bars.map((bar, i) => (
        <mesh key={i} position={bar.position} castShadow>
          <boxGeometry args={bar.size} />
          <meshStandardMaterial color="#b49760" roughness={0.3} metalness={0.72} />
        </mesh>
      ))}
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => (
        <mesh key={`${x}-${z}`} position={[x * (layout.width / 2 - 0.72), top - 1.5, z * (layout.depth / 2 - 0.72)]} castShadow>
          <boxGeometry args={[0.24, 2.1, 0.24]} />
          <meshStandardMaterial color="#302116" roughness={0.42} />
        </mesh>
      ))}
    </group>
  )
}

function Chair({ z, facing }: { z: number; facing: number }) {
  return (
    <group position={[0, 0, z]} rotation={[0, facing, 0]}>
      <mesh position={[0, 0.52, 0]} castShadow>
        <boxGeometry args={[2.8, 0.28, 2.2]} />
        <meshStandardMaterial color="#30251d" roughness={0.7} />
      </mesh>
      <mesh position={[0, 1.25, -0.85]} castShadow>
        <boxGeometry args={[2.8, 1.45, 0.28]} />
        <meshStandardMaterial color="#382b21" roughness={0.65} />
      </mesh>
      <mesh position={[0, 1.25, -0.69]}>
        <boxGeometry args={[2.35, 1.1, 0.025]} />
        <meshStandardMaterial color="#263b32" roughness={0.82} />
      </mesh>
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, zz]) => (
        <mesh key={`${x}-${zz}`} position={[x * 1.14, 0.25, zz * 0.82]} castShadow>
          <boxGeometry args={[0.13, 0.62, 0.13]} />
          <meshStandardMaterial color="#2a1e17" roughness={0.42} />
        </mesh>
      ))}
    </group>
  )
}

function Room({ layout }: { layout: TableLayout }) {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.62, 0]} receiveShadow>
        <planeGeometry args={[100, 100]} />
        <meshStandardMaterial color="#191715" roughness={0.93} />
      </mesh>
      <mesh position={[0, 7.2, -layout.depth / 2 - 2.6]}>
        <boxGeometry args={[layout.width + 24, 15, 0.6]} />
        <meshStandardMaterial color="#211a15" roughness={0.87} />
      </mesh>
      <mesh position={[0, 2.2, -layout.depth / 2 - 2.25]}>
        <boxGeometry args={[layout.width + 8, 0.035, 0.025]} />
        <meshStandardMaterial color="#9b7545" roughness={0.37} metalness={0.55} />
      </mesh>
      <Chair z={-layout.depth / 2 - 1.15} facing={Math.PI} />
      <Chair z={layout.depth / 2 + 1.15} facing={0} />
      <mesh position={[0, 2.05, -layout.depth / 2 - 1.85]}>
        <sphereGeometry args={[0.42, 18, 14]} />
        <meshStandardMaterial color="#30251f" roughness={0.78} />
      </mesh>
      <mesh position={[0, 1.18, -layout.depth / 2 - 1.65]}>
        <capsuleGeometry args={[0.62, 1.05, 4, 10]} />
        <meshStandardMaterial color="#273a34" roughness={0.82} />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * (layout.width / 2 + 2.4), 5.2, -layout.depth / 2 - 2.1]}>
          <mesh>
            <boxGeometry args={[0.42, 1.2, 0.12]} />
            <meshStandardMaterial color="#34261a" roughness={0.56} />
          </mesh>
          <pointLight color="#f4c580" intensity={17} distance={11} decay={2} />
          <mesh position={[0, -0.05, 0.28]}>
            <sphereGeometry args={[0.16, 14, 12]} />
            <meshStandardMaterial color="#f4c580" emissive="#d89a4c" emissiveIntensity={1.3} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function Card({ card, layout, quality, selected, dragPosition, animationSpeed, reducedMotion, onAnimationChange, onClick, onPointerDown }: {
  card: TableLayout['cards'][number]
  layout: TableLayout
  quality: GraphicsQuality
  selected: boolean
  dragPosition?: [number, number, number]
  animationSpeed: number
  reducedMotion: boolean
  onAnimationChange: (key: string, active: boolean) => void
  onClick: (event: ThreeEvent<MouseEvent>) => void
  onPointerDown: (event: ThreeEvent<PointerEvent>) => void
}) {
  const width = layout.cardWidth
  const height = layout.cardHeight
  const textureSize = qualityOptions[quality].textureSize
  const group = useRef<THREE.Group>(null)
  const firstPosition = useRef(true)
  const wasDragging = useRef(false)
  const transition = useRef({
    from: new THREE.Vector3(),
    to: new THREE.Vector3(),
    fromRotation: 0,
    toRotation: 0,
    elapsed: 0,
    duration: 0,
    active: false,
  })
  const invalidate = useThree((state) => state.invalidate)
  const isAnimating = useRef(false)
  const markAnimating = (active: boolean) => {
    if (isAnimating.current === active) return
    isAnimating.current = active
    onAnimationChange(card.key, active)
  }
  const geometry = useMemo(
    () => new RoundedBoxGeometry(width, 0.045, height, 5, Math.min(0.055, width * 0.06)),
    [height, width],
  )
  const url = card.face && card.id !== null ? faceUrl(card.id) : card.back === null ? '' : backUrl(card.back)
  useLayoutEffect(() => {
    if (!group.current) return
    const target = new THREE.Vector3(card.position[0], card.position[1] + (selected ? 0.15 : 0), card.position[2])
    if (dragPosition) {
      group.current.position.set(...dragPosition)
      wasDragging.current = true
      transition.current.active = false
      markAnimating(false)
      return
    }
    if (wasDragging.current) {
      group.current.position.copy(target)
      wasDragging.current = false
      transition.current.active = false
      markAnimating(false)
      return
    }
    if (firstPosition.current || reducedMotion) {
      group.current.position.copy(target)
      group.current.rotation.y = card.rotation
      firstPosition.current = false
      markAnimating(false)
      return
    }
    if (group.current.position.distanceToSquared(target) < 0.0001) {
      markAnimating(false)
      return
    }
    const current = transition.current
    current.from.copy(group.current.position)
    current.to.copy(target)
    current.fromRotation = group.current.rotation.y
    current.toRotation = card.rotation
    current.elapsed = 0
    current.duration = 0.34 / animationSpeed
    current.active = true
    markAnimating(true)
    invalidate()
  }, [
    animationSpeed,
    card.key,
    card.position[0],
    card.position[1],
    card.position[2],
    card.rotation,
    selected,
    dragPosition?.[0],
    dragPosition?.[1],
    dragPosition?.[2],
    invalidate,
    onAnimationChange,
    reducedMotion,
  ])
  useEffect(() => () => markAnimating(false), [card.key, onAnimationChange])
  useFrame((_, delta) => {
    const current = transition.current
    if (!current.active || !group.current) return
    current.elapsed += delta
    const progress = Math.min(1, current.elapsed / current.duration)
    const eased = progress * progress * (3 - 2 * progress)
    group.current.position.lerpVectors(current.from, current.to, eased)
    group.current.position.y += Math.sin(Math.PI * eased) * 0.42
    group.current.rotation.y = THREE.MathUtils.lerp(current.fromRotation, current.toRotation, eased)
      + Math.sin(Math.PI * eased) * 0.055
    if (progress === 1) {
      group.current.position.copy(current.to)
      group.current.rotation.y = current.toRotation
      current.active = false
      markAnimating(false)
    } else invalidate()
  })
  return (
    <group ref={group}>
      <mesh
        geometry={geometry}
        castShadow
        receiveShadow
        onClick={onClick}
        onPointerDown={onPointerDown}
      >
        <meshStandardMaterial color={card.face ? '#e7dfca' : '#ded3bb'} roughness={0.48} metalness={0.02} />
      </mesh>
      {url && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.024, 0]} receiveShadow>
          <planeGeometry args={[width * 0.94, height * 0.94]} />
          <Suspense fallback={<meshBasicMaterial color={card.face ? '#f5efdf' : '#173b49'} />}>
            {card.face && card.id !== null
              ? <FaceMaterial id={card.id} size={textureSize} />
              : card.back !== null
                ? <BackMaterial player={card.back} size={textureSize} />
                : null}
          </Suspense>
        </mesh>
      )}
    </group>
  )
}

function EmptySlot({ zone, top, onClick }: {
  zone: TableLayout['zones'][number]
  top: number
  onClick: (event: ThreeEvent<MouseEvent>) => void
}) {
  return (
    <mesh
      rotation={[-Math.PI / 2, 0, 0]}
      position={[zone.x, top + 0.018, zone.z]}
      onClick={onClick}
    >
      <planeGeometry args={[zone.width, zone.depth]} />
      <meshBasicMaterial color="#d7c59d" transparent opacity={0.16} depthWrite={false} />
    </mesh>
  )
}

function PointerTracker({ onMove, onUp, onCancel }: {
  onMove: (pointer: number, x: number, y: number, ray: THREE.Ray) => void
  onUp: (pointer: number, x: number, y: number, ray: THREE.Ray) => void
  onCancel: (pointer: number) => void
}) {
  const { camera, gl } = useThree()
  const callbacks = useRef({ onMove, onUp, onCancel })
  callbacks.current = { onMove, onUp, onCancel }
  useEffect(() => {
    const pointer = new THREE.Vector2()
    const raycaster = new THREE.Raycaster()
    const rayFor = (event: PointerEvent) => {
      const bounds = gl.domElement.getBoundingClientRect()
      pointer.set(
        ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
        -((event.clientY - bounds.top) / bounds.height) * 2 + 1,
      )
      raycaster.setFromCamera(pointer, camera)
      return raycaster.ray.clone()
    }
    const move = (event: PointerEvent) => callbacks.current.onMove(event.pointerId, event.clientX, event.clientY, rayFor(event))
    const up = (event: PointerEvent) => callbacks.current.onUp(event.pointerId, event.clientX, event.clientY, rayFor(event))
    const cancel = (event: PointerEvent) => callbacks.current.onCancel(event.pointerId)
    gl.domElement.addEventListener('pointermove', move)
    gl.domElement.addEventListener('pointerup', up)
    gl.domElement.addEventListener('pointercancel', cancel)
    return () => {
      gl.domElement.removeEventListener('pointermove', move)
      gl.domElement.removeEventListener('pointerup', up)
      gl.domElement.removeEventListener('pointercancel', cancel)
    }
  }, [camera, gl])
  return null
}

function CameraRig({ preset, layout, aspect, zoom }: {
  preset: CameraPreset
  layout: TableLayout
  aspect: number
  zoom: number
}) {
  const camera = useThree((state) => state.camera)
  const invalidate = useThree((state) => state.invalidate)
  const targetPosition = useRef(new THREE.Vector3())
  const target = useRef(new THREE.Vector3(0, 0.2, 0))
  const currentTarget = useRef(new THREE.Vector3(0, 0.2, 0))
  const look = useMemo(() => {
    const fov = THREE.MathUtils.degToRad(36)
    const horizontal = layout.width * 1.04 / aspect
    const verticalFactor = preset === 'top' ? 1.04 : preset === 'cinematic' ? 0.94 : 0.83
    const distance = Math.max(horizontal, layout.depth * verticalFactor) / (2 * Math.tan(fov / 2)) * zoom
    const elevation = preset === 'player' ? 0.82 : preset === 'cinematic' ? 1.12 : 1
    const forward = preset === 'player' ? 0.57 : preset === 'cinematic' ? 0.36 : 0.035
    return new THREE.Vector3(distance * (preset === 'cinematic' ? 0.1 : 0), distance * elevation, distance * forward)
  }, [aspect, layout.depth, layout.width, preset, zoom])
  useEffect(() => {
    targetPosition.current.copy(look)
    target.current.set(0, 0.2, 0)
    invalidate()
  }, [invalidate, look])
  useFrame((state, delta) => {
    const alpha = 1 - Math.exp(-delta * 5.5)
    camera.position.lerp(targetPosition.current, alpha)
    currentTarget.current.lerp(target.current, alpha)
    camera.lookAt(currentTarget.current)
    if (
      camera.position.distanceTo(targetPosition.current) > 0.025 ||
      currentTarget.current.distanceTo(target.current) > 0.002
    ) state.invalidate()
  })
  return null
}

function Scene({ layout, camera, quality, color, aspect, zoom, selected, dragPosition, animationSpeed, reducedMotion, onAnimationChange, onCardClick, onSlotClick, onPointerDown, onPointerMove, onPointerUp, onPointerCancel }: {
  layout: TableLayout
  camera: CameraPreset
  quality: GraphicsQuality
  color: TableColor
  aspect: number
  zoom: number
  selected?: Pick
  dragPosition?: [number, number, number]
  animationSpeed: number
  reducedMotion: boolean
  onAnimationChange: (key: string, active: boolean) => void
  onCardClick: (card: TableLayout['cards'][number], event: ThreeEvent<MouseEvent>) => void
  onSlotClick: (slot: Slot, event: ThreeEvent<MouseEvent>) => void
  onPointerDown: (card: TableLayout['cards'][number], event: ThreeEvent<PointerEvent>) => void
  onPointerMove: (pointer: number, x: number, y: number, ray: THREE.Ray) => void
  onPointerUp: (pointer: number, x: number, y: number, ray: THREE.Ray) => void
  onPointerCancel: (pointer: number) => void
}) {
  const shadows = qualityOptions[quality].shadows
  const gl = useThree((state) => state.gl)
  const invalidate = useThree((state) => state.invalidate)
  const renderedFrames = useRef(0)
  useEffect(() => {
    invalidate()
  }, [invalidate])
  useFrame(() => {
    renderedFrames.current++
    if (renderedFrames.current === 2) {
      gl.domElement.dataset.webglReady = 'true'
    }
  })
  const fov = THREE.MathUtils.degToRad(36)
  const verticalFactor = camera === 'top' ? 1.04 : camera === 'cinematic' ? 0.94 : 0.83
  const elevation = camera === 'player' ? 0.82 : camera === 'cinematic' ? 1.12 : 1
  const forward = camera === 'player' ? 0.57 : camera === 'cinematic' ? 0.36 : 0.035
  const cameraDistance = Math.max(layout.width * 1.04 / aspect, layout.depth * verticalFactor)
    / (2 * Math.tan(fov / 2))
    * Math.sqrt(elevation ** 2 + forward ** 2 + (camera === 'cinematic' ? 0.1 ** 2 : 0))
    * zoom
  return (
    <>
      <color attach="background" args={['#171514']} />
      <fog attach="fog" args={['#171514', cameraDistance * 1.25, cameraDistance * 2.3]} />
      <ambientLight intensity={0.52} color="#f6e8d2" />
      <hemisphereLight args={['#e8ddd0', '#211b16', 0.72]} />
      <directionalLight
        castShadow={shadows}
        position={[-6, 15, 8]}
        intensity={2.25}
        color="#fff0d9"
        shadow-mapSize-width={quality === 'high' ? 2048 : 1024}
        shadow-mapSize-height={quality === 'high' ? 2048 : 1024}
        shadow-camera-left={-layout.width}
        shadow-camera-right={layout.width}
        shadow-camera-top={layout.depth}
        shadow-camera-bottom={-layout.depth}
        shadow-bias={-0.00015}
      />
      <pointLight position={[5, 10, -5]} intensity={70} distance={layout.width * 1.25} color="#f2bc78" decay={2} />
      <Room layout={layout} />
      <WoodTable layout={layout} />
      <Felt layout={layout} color={color} />
      <CameraRig preset={camera} layout={layout} aspect={aspect} zoom={zoom} />
      <PointerTracker onMove={onPointerMove} onUp={onPointerUp} onCancel={onPointerCancel} />
      {layout.zones.filter((zone) => !zone.occupied).map((zone) => (
        <EmptySlot
          key={zone.key}
          zone={zone}
          top={layout.top}
          onClick={(event) => onSlotClick(zone.slot, event)}
        />
      ))}
      <Suspense fallback={null}>
        {layout.cards.map((card) => (
          <Card
            key={card.key}
            card={card}
            layout={layout}
            quality={quality}
            selected={selected?.id === card.id}
            dragPosition={selected?.id === card.id ? dragPosition : undefined}
            animationSpeed={animationSpeed}
            reducedMotion={reducedMotion}
            onAnimationChange={onAnimationChange}
            onClick={(event) => onCardClick(card, event)}
            onPointerDown={(event) => onPointerDown(card, event)}
          />
        ))}
      </Suspense>
    </>
  )
}

export function ThreeTable({ view, send, busy, camera, quality, tableColor, animationSpeed, onUnavailable }: ThreeTableProps) {
  const stage = useRef<HTMLDivElement>(null)
  const drag = useRef<DragState | undefined>(undefined)
  const ignoreClick = useRef<{ x: number; y: number; at: number } | undefined>(undefined)
  const animatingCards = useRef(new Set<string>())
  const [aspect, setAspect] = useState(1.6)
  const [zoom, setZoom] = useState(1)
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [selected, setSelected] = useState<Pick>()
  const [dragPosition, setDragPosition] = useState<[number, number, number]>()
  useLayoutEffect(() => {
    const element = stage.current
    if (!element) return
    const resize = () => setAspect(element.clientWidth / Math.max(1, element.clientHeight))
    const observer = new ResizeObserver(resize)
    observer.observe(element)
    resize()
    return () => observer.disconnect()
  }, [])
  const layout = useMemo(() => tableLayout(view, aspect), [aspect, view])
  const options = qualityOptions[quality]
  const animationChange = useCallback((key: string, active: boolean) => {
    if (active) animatingCards.current.add(key)
    else animatingCards.current.delete(key)
    if (stage.current) stage.current.dataset.animatingCards = String(animatingCards.current.size)
  }, [])
  useEffect(() => {
    const drawn = view.position.players[view.position.active].drawn
    setSelected(
      !view.proof && view.position.phase === 'drawn' && drawn !== null
        ? { slot: { kind: 'drawn', player: view.position.active }, count: 1, id: drawn }
        : undefined,
    )
    setDragPosition(undefined)
    drag.current = undefined
    ignoreClick.current = undefined
  }, [view])
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReducedMotion(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  useEffect(() => {
    const canvas = stage.current?.querySelector('canvas')
    if (!canvas) return
    const onContextLost = (event: Event) => {
      event.preventDefault()
      onUnavailable(new Error('The WebGL context was lost.'))
    }
    canvas.addEventListener('webglcontextlost', onContextLost)
    return () => canvas.removeEventListener('webglcontextlost', onContextLost)
  }, [onUnavailable])

  function canPick(card: TableLayout['cards'][number]) {
    if (card.id === null || !card.slot) return false
    if (card.slot.kind === 'tableau')
      return view.position.phase !== 'drawn' && (!view.proof || card.count === 1)
    return 'player' in card.slot &&
      card.slot.player === view.position.active &&
      (view.position.phase === 'drawn' ? card.slot.kind === 'drawn' : card.slot.kind === 'reserve')
  }

  function place(pick: Pick, to: Slot) {
    setSelected(undefined)
    setDragPosition(undefined)
    if (pick.count > 1) {
      if (pick.slot.kind !== 'tableau' || to.kind !== 'tableau' || view.proof) return
      send({ kind: 'play', action: { kind: 'chain', from: pick.slot.index, to: to.index, count: pick.count } })
    } else if (view.proof) {
      send({ kind: 'prove', move: { from: pick.slot, to } })
    } else if (pick.slot.kind === 'drawn' && to.kind === 'waste' && pick.slot.player === to.player) {
      send({ kind: 'play', action: { kind: 'discard' } })
    } else {
      send({ kind: 'play', action: { kind: 'move', move: { from: pick.slot, to } } })
    }
  }

  function cardClick(card: TableLayout['cards'][number], event: ThreeEvent<MouseEvent>) {
    event.stopPropagation()
    const ignored = ignoreClick.current
    if (ignored) {
      ignoreClick.current = undefined
      if (Date.now() - ignored.at < 500 && Math.hypot(event.nativeEvent.clientX - ignored.x, event.nativeEvent.clientY - ignored.y) < 8)
        return
    }
    if (busy || animatingCards.current.size) return
    if (card.action === 'draw' && card.back !== null) {
      if (!view.proof && card.back === view.position.active && view.position.phase !== 'drawn')
        send({ kind: 'play', action: { kind: 'draw' } })
      return
    }
    if (card.id === null || !card.slot) return
    if (selected && keyOf(selected.slot) !== keyOf(card.slot)) {
      place(selected, card.slot)
      return
    }
    if (canPick(card))
      setSelected((value) => value?.id === card.id ? undefined : { slot: card.slot!, count: card.count ?? 1, id: card.id! })
  }

  function slotClick(slot: Slot, event: ThreeEvent<MouseEvent>) {
    event.stopPropagation()
    if (!busy && !animatingCards.current.size && selected && keyOf(selected.slot) !== keyOf(slot))
      place(selected, slot)
  }

  function pointerDown(card: TableLayout['cards'][number], event: ThreeEvent<PointerEvent>) {
    if (busy || animatingCards.current.size || !canPick(card) || event.nativeEvent.button !== 0 || !event.nativeEvent.isPrimary)
      return
    event.stopPropagation()
    if (stage.current) stage.current.dataset.dragging = 'true'
    if (event.nativeEvent.target instanceof HTMLCanvasElement)
      event.nativeEvent.target.setPointerCapture(event.pointerId)
    drag.current = {
      pick: { slot: card.slot!, count: card.count ?? 1, id: card.id! },
      pointer: event.pointerId,
      x: event.nativeEvent.clientX,
      y: event.nativeEvent.clientY,
      dragging: false,
    }
  }

  function pointerMove(pointer: number, x: number, y: number, ray: THREE.Ray) {
    const active = drag.current
    if (!active || active.pointer !== pointer) return
    const distance = Math.hypot(x - active.x, y - active.y)
    if (stage.current) stage.current.dataset.dragDistance = distance.toFixed(1)
    if (!active.dragging && distance < 6) return
    active.dragging = true
    setSelected(active.pick)
    const point = ray.intersectPlane(
      new THREE.Plane(new THREE.Vector3(0, 1, 0), -(layout.top + 0.62)),
      new THREE.Vector3(),
    )
    if (point) setDragPosition([point.x, layout.top + 0.62, point.z])
  }

  function pointerUp(pointer: number, x: number, y: number, ray: THREE.Ray) {
    const active = drag.current
    if (!active || active.pointer !== pointer) return
    drag.current = undefined
    if (stage.current) stage.current.dataset.dragging = 'false'
    if (!active.dragging) return
    ignoreClick.current = {
      x,
      y,
      at: Date.now(),
    }
    const point = ray.intersectPlane(
      new THREE.Plane(new THREE.Vector3(0, 1, 0), -(layout.top + 0.03)),
      new THREE.Vector3(),
    )
    if (stage.current)
      stage.current.dataset.releaseWorld = point ? `${point.x.toFixed(2)},${point.z.toFixed(2)}` : 'no-intersection'
    if (point) {
      const zone = layout.zones
        .map((candidate) => {
          const dx = Math.abs(point.x - candidate.x) / (candidate.width / 2)
          const dz = Math.abs(point.z - candidate.z) / (candidate.depth / 2)
          return { candidate, distance: dx * dx + dz * dz, inside: dx <= 1 && dz <= 1 }
        })
        .filter((entry) => entry.inside)
        .sort((a, b) => a.distance - b.distance)[0]?.candidate
      if (stage.current) stage.current.dataset.dropZone = zone ? keyOf(zone.slot) : 'none'
      if (zone && keyOf(zone.slot) !== keyOf(active.pick.slot)) {
        place(active.pick, zone.slot)
        return
      }
    }
    setSelected(undefined)
    setDragPosition(undefined)
  }

  function pointerCancel(pointer: number) {
    if (drag.current?.pointer !== pointer) return
    drag.current = undefined
    if (stage.current) stage.current.dataset.dragging = 'false'
    setSelected(undefined)
    setDragPosition(undefined)
  }

  return (
    <div
      ref={stage}
      className="three-stage"
      role="application"
      aria-label="Three-dimensional TOUCH card table"
      tabIndex={0}
      data-testid="three-stage"
      data-camera={camera}
      data-quality={quality}
      data-animation-speed={animationSpeed}
      data-active-player={view.position.active}
      data-animating-cards={animatingCards.current.size}
      onWheel={(event) => {
        event.preventDefault()
        setZoom((value) => THREE.MathUtils.clamp(value * (event.deltaY > 0 ? 1.08 : 0.92), 0.72, 1.3))
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          setSelected(undefined)
          setDragPosition(undefined)
          drag.current = undefined
        }
      }}
    >
      <Canvas
        shadows={options.shadows}
        dpr={options.dpr}
        camera={{ position: [0, 17, 18], fov: 36, near: 0.1, far: 180 }}
        gl={{ antialias: options.antialias, powerPreference: 'high-performance' }}
        frameloop="demand"
      >
        <Scene
          layout={layout}
          camera={camera}
          quality={quality}
          color={tableColor}
          aspect={aspect}
          zoom={zoom}
          selected={selected}
          dragPosition={dragPosition}
          animationSpeed={animationSpeed}
          reducedMotion={reducedMotion}
          onAnimationChange={animationChange}
          onCardClick={cardClick}
          onSlotClick={slotClick}
          onPointerDown={pointerDown}
          onPointerMove={pointerMove}
          onPointerUp={pointerUp}
          onPointerCancel={pointerCancel}
        />
      </Canvas>
    </div>
  )
}
