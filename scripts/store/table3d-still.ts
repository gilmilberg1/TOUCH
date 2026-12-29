// Renders a table still from the 3D model (used for the club and velvet gallery pictures, 2.0.168).
// Bundle with esbuild, serve with the textures in tex/, and call window.still(table, angle) in a browser.
import * as THREE from 'three'
import { tableMaker, addLights, aimCamera, TEXTURE_NAMES, type Textures } from '../../src/ui/three/tableModels'
declare global { interface Window { still: (table: string, angle: number) => Promise<string> } }
window.still = async (table, angle) => {
  const canvas = document.createElement('canvas')
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true })
  renderer.outputEncoding = THREE.sRGBEncoding
  renderer.setClearColor(0, 0)
  renderer.setSize(1440, 960, false)
  const loader = new THREE.TextureLoader()
  const tex = Object.fromEntries(await Promise.all(TEXTURE_NAMES.map(async n => {
    const t = await loader.loadAsync('tex/' + n + '.webp'); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return [n, t] as const
  }))) as Textures
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1.5, .1, 60)
  addLights(THREE, scene); aimCamera(cam)
  const model = tableMaker(THREE, tex).table(table)
  model.rotation.y = angle
  model.position.set(0, .3, 2.3)
  scene.add(model)
  renderer.render(scene, cam)
  return canvas.toDataURL('image/png')
}
