import {
  ACESFilmicToneMapping,
  Box3,
  CanvasTexture,
  Color,
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  MathUtils,
  Mesh,
  MeshPhysicalMaterial,
  PCFShadowMap,
  PMREMGenerator,
  PerspectiveCamera,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
  Scene,
  ShadowMaterial,
  Vector3,
  WebGLRenderer,
  type BufferGeometry,
  type WebGLRenderTarget,
} from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js'
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { MONOGRAM_VIEWBOX, monogramSvgMarkup, type GlyphId } from './monogramPaths'

/* ─── Réglages ──────────────────────────────────────────────────────────────

   Toutes les longueurs sont exprimées en fractions de la hauteur du monogramme
   (1 = du pied au sommet de la barre oblique). Changer la taille du canvas ne
   change donc rien aux proportions du relief. */
export const MONOGRAM_CONFIG = {
  geometry: {
    /** Profondeur d'extrusion, chanfrein non compris. */
    depth: 0.11,
    /** Épaisseur du chanfrein, mesurée dans la profondeur. */
    bevelThickness: 0.018,
    /** Largeur du chanfrein, mesurée sur la face. Rentré dans le tracé : la silhouette reste celle du logo. */
    bevelSize: 0.016,
    bevelSegments: 8,
    curveSegments: 32,
    /** Au-dessous de cet angle (degrés), les normales sont lissées ; au-dessus, l'arête reste vive. */
    creaseAngle: 35,
    /** Étagement des plans sur Z : le E devant, le C derrière, la barre au milieu. */
    zOffset: { E: 0.03, slash: 0, C: -0.03 } satisfies Record<GlyphId, number>,
  },

  framing: {
    /** Part de la hauteur du canvas occupée par le monogramme. */
    heightRatio: 0.65,
    /** Garde-fou : part maximale de la largeur. Sur un canvas trop étroit, la largeur l'emporte. */
    maxWidthRatio: 0.84,
    /** Focale serrée : peu de perspective, les parois latérales restent discrètes. */
    fov: 22,
  },

  material: {
    /** Repli si le composant ne transmet pas les jetons CSS --monogram-main / --monogram-accent. */
    mainColor: '#A44A28',
    accentColor: '#4A433E',
    /** Rugosité moyenne visée, grain compris. */
    mainRoughness: 0.66,
    accentRoughness: 0.56,
    metalness: 0.02,
    clearcoat: 0.04,
    clearcoatRoughness: 0.6,
  },

  grain: {
    /** Côté de la texture procédurale, en pixels. */
    textureSize: 512,
    /** Amplitude de variation de la rugosité : 0,2 = ±10 % autour de la moyenne. */
    intensity: 0.2,
    /** Relief du grain via bumpMap. Rester très bas : au-delà de 0,1 la surface devient sableuse. */
    bumpScale: 0.04,
    /** Taille d'une répétition de la texture, en hauteurs de monogramme. */
    tileSize: 1.4,
    seed: 974,
  },

  light: {
    keyColor: '#FFF4E8',
    keyIntensity: 1.45,
    /** Position neutre de la lumière principale : en haut à gauche, devant. */
    keyPosition: [-1.5, 1.9, 3.4] as const,
    /** Course de la lumière principale quand le curseur va d'un bord à l'autre de la zone. */
    travel: 1.1,
    rimColor: '#FFE7D2',
    rimIntensity: 0.6,
    /** Lumière rasante, à l'opposé : à droite, légèrement en dessous, presque dans le plan. */
    rimPosition: [2.6, -0.9, 0.3] as const,
    environmentIntensity: 0.3,
    shadowMapSize: 1024,
    shadowBias: -0.0004,
    shadowNormalBias: 0.012,
    /** Rayon du filtrage PCF, en texels de la carte d'ombre. */
    shadowRadius: 8,
  },

  shadowCatcher: {
    /** Opacité de l'ombre projetée sur le fond de la page. */
    opacity: 0.14,
    /** Teinte de l'ombre : l'encre du site (--ink-rgb) plutôt qu'un noir pur, froid sur le beige. */
    color: '#2A211B',
    /** Écart entre l'arrière du monogramme et le plan qui reçoit l'ombre. */
    gap: 0.03,
  },

  motion: {
    /** Inclinaison maximale du monogramme sur X et Y, en degrés. */
    maxTiltDeg: 5,
    /** Part de l'écart rattrapée à chaque image (à 60 i/s). */
    damping: 0.085,
    /** Seuil sous lequel le mouvement est considéré comme stabilisé : la boucle s'arrête. */
    epsilon: 0.0004,
  },

  /** Plafond de densité de pixels : au-delà, le coût GPU croît sans gain visible. */
  maxPixelRatio: 2,
} as const

/* ─── Grain procédural ──────────────────────────────────────────────────────

   Une texture en niveaux de gris, calculée une fois dans un canvas hors écran.
   Deux couches : un grain au pixel près (la poussière minérale) et un bruit de
   valeur à maille de 8 px (de petits amas qui évitent l'aspect « neige » d'un
   bruit blanc pur). La maille boucle sur les bords : la texture se répète sans
   couture. Le générateur pseudo-aléatoire est amorcé : même graine, même grain,
   à chaque chargement.

   Les valeurs sont centrées vers le blanc : la texture sert de multiplicateur
   de rugosité (roughnessMap lit le canal vert) compris entre 1 - intensité et 1.
   `mean` renvoie la moyenne, pour que le matériau compense et garde la
   rugosité visée. */

function mulberry32(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export type GrainTexture = {
  texture: CanvasTexture
  mean: number
}

export function createGrainTexture(
  size: number = MONOGRAM_CONFIG.grain.textureSize,
  intensity: number = MONOGRAM_CONFIG.grain.intensity,
  seed: number = MONOGRAM_CONFIG.grain.seed,
): GrainTexture {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')
  if (!context) throw new Error('grain: 2d context unavailable')

  const random = mulberry32(seed)
  const cell = 8
  const period = Math.max(1, Math.floor(size / cell))
  const lattice = new Float32Array(period * period)
  for (let i = 0; i < lattice.length; i++) lattice[i] = random()

  const smooth = (t: number) => t * t * (3 - 2 * t)
  const image = context.createImageData(size, size)
  const data = image.data

  for (let y = 0; y < size; y++) {
    const gy = y / cell
    const y0 = Math.floor(gy) % period
    const y1 = (y0 + 1) % period
    const fy = smooth(gy - Math.floor(gy))

    for (let x = 0; x < size; x++) {
      const gx = x / cell
      const x0 = Math.floor(gx) % period
      const x1 = (x0 + 1) % period
      const fx = smooth(gx - Math.floor(gx))

      const top = lattice[y0 * period + x0] + (lattice[y0 * period + x1] - lattice[y0 * period + x0]) * fx
      const bottom = lattice[y1 * period + x0] + (lattice[y1 * period + x1] - lattice[y1 * period + x0]) * fx
      const clusters = top + (bottom - top) * fy

      const noise = 0.6 * random() + 0.4 * clusters
      const value = 1 - intensity * (1 - noise)
      const byte = Math.round(MathUtils.clamp(value, 0, 1) * 255)

      const offset = (y * size + x) * 4
      data[offset] = byte
      data[offset + 1] = byte
      data[offset + 2] = byte
      data[offset + 3] = 255
    }
  }

  context.putImageData(image, 0, 0)

  const texture = new CanvasTexture(canvas)
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  /* Donnée, pas couleur : pas de conversion sRGB (NoColorSpace, la valeur par défaut). */
  return { texture, mean: 1 - intensity / 2 }
}

/* ─── Scène ─────────────────────────────────────────────────────────────── */

export type MonogramSceneOptions = {
  /** Faux en mouvement réduit : une image fixe, aucune réaction au curseur. */
  interactive: boolean
  /** Couleurs lues dans les jetons CSS ; à défaut, celles de MONOGRAM_CONFIG. */
  colors?: { main?: string; accent?: string }
  canvasClassName?: string
  /** Appelé une fois, quand la première image est réellement à l'écran. */
  onFirstFrame?: () => void
  /** Le GPU a repris le contexte : le composant repasse sur le SVG. */
  onContextLost?: () => void
}

export type MonogramSceneHandle = {
  dispose: () => void
}

/**
 * Monte la scène dans `container` (le canvas est créé ici, puis retiré au
 * démontage). Renvoie `null`, sans rien écrire en console, si WebGL 2 n'est
 * pas disponible ou si la construction échoue.
 */
export function createMonogramScene(
  container: HTMLElement,
  options: MonogramSceneOptions,
): MonogramSceneHandle | null {
  const cfg = MONOGRAM_CONFIG

  /* Le contexte est demandé ici plutôt que par WebGLRenderer : en cas d'échec,
     getContext renvoie null en silence, alors que le constructeur de Three
     écrit une erreur en console avant de lever. Three r163+ exige WebGL 2. */
  const canvas = document.createElement('canvas')
  if (options.canvasClassName) canvas.className = options.canvasClassName
  canvas.setAttribute('aria-hidden', 'true')

  let gl: WebGL2RenderingContext | null = null
  try {
    gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
      powerPreference: 'default',
    })
  } catch {
    gl = null
  }
  if (!gl) return null

  const geometries: BufferGeometry[] = []
  const materials: Array<MeshPhysicalMaterial | ShadowMaterial> = []
  let grain: GrainTexture | null = null
  let envTarget: WebGLRenderTarget | null = null
  let renderer: WebGLRenderer | null = null

  const releaseResources = () => {
    geometries.forEach((geometry) => geometry.dispose())
    materials.forEach((material) => material.dispose())
    grain?.texture.dispose()
    envTarget?.dispose()
    if (renderer) {
      renderer.dispose()
      renderer.forceContextLoss()
    }
    canvas.remove()
  }

  try {
    renderer = new WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true })
    renderer.outputColorSpace = SRGBColorSpace
    renderer.toneMapping = ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.0
    renderer.shadowMap.enabled = true
    /* PCFSoftShadowMap a été retiré de Three (r18x) : le demander affiche un
       avertissement et retombe sur PCFShadowMap. La douceur vient désormais de
       shadow.radius, filtré sur un disque de Vogel. */
    renderer.shadowMap.type = PCFShadowMap
    renderer.setClearColor(0x000000, 0)

    const scene = new Scene()

    /* Éclairage d'environnement : une pièce neutre, préfiltrée une fois, puis
       la pièce et le générateur sont libérés. Seule la texture reste. */
    const pmrem = new PMREMGenerator(renderer)
    const room = new RoomEnvironment()
    envTarget = pmrem.fromScene(room, 0.04)
    room.dispose()
    pmrem.dispose()
    scene.environment = envTarget.texture
    scene.environmentIntensity = cfg.light.environmentIntensity

    /* ── Géométrie ── */
    const svg = new SVGLoader().parse(monogramSvgMarkup())
    const unit = MONOGRAM_VIEWBOX.height
    const geometryById = new Map<GlyphId, BufferGeometry>()

    for (const path of svg.paths) {
      const node = path.userData.node
      const id = node instanceof Element ? (node.getAttribute('id') as GlyphId | null) : null
      if (!id) continue

      const extruded = new ExtrudeGeometry(path.toShapes(), {
        depth: cfg.geometry.depth * unit,
        bevelEnabled: true,
        bevelThickness: cfg.geometry.bevelThickness * unit,
        bevelSize: cfg.geometry.bevelSize * unit,
        bevelOffset: -cfg.geometry.bevelSize * unit,
        bevelSegments: cfg.geometry.bevelSegments,
        curveSegments: cfg.geometry.curveSegments,
      })

      /* ExtrudeGeometry n'indexe pas ses sommets : chaque triangle porte sa
         normale propre, et les huit bandes du chanfrein se verraient comme des
         facettes. toCreasedNormals moyenne les normales tant que l'angle entre
         faces voisines reste sous le seuil (les bandes du chanfrein, ~11°, et
         les segments des courbes du C) et garde vives les vraies arêtes (les
         angles droits du E). */
      const geometry = toCreasedNormals(extruded, MathUtils.degToRad(cfg.geometry.creaseAngle))
      if (geometry !== extruded) extruded.dispose()

      /* Repère SVG : y descend. Un demi-tour autour de X retourne y (et z)
         sans miroir : contrairement à scale(1, -1, 1), le sens des triangles
         est conservé, les faces avant restent des faces avant. La face visible
         devient la base d'extrusion, chanfrein compris. */
      geometry.rotateX(Math.PI)

      geometries.push(geometry)
      geometryById.set(id, geometry)
    }

    if (geometryById.size !== 3) throw new Error('monogram: glyph paths missing')

    /* Normalisation : la Box3 globale des trois géométries donne la hauteur
       réelle (barre oblique comprise) ; tout est mis à l'échelle pour qu'elle
       vaille 1. */
    const unionBox = new Box3()
    for (const geometry of geometries) {
      geometry.computeBoundingBox()
      if (geometry.boundingBox) unionBox.union(geometry.boundingBox)
    }
    const unionSize = unionBox.getSize(new Vector3())
    const scale = 1 / unionSize.y
    for (const geometry of geometries) {
      geometry.scale(scale, scale, scale)
      geometry.computeBoundingBox()
      geometry.computeBoundingSphere()
    }

    /* ── Matières ── */
    const grainTexture = createGrainTexture()
    grain = grainTexture
    /* Les UV d'ExtrudeGeometry sont les coordonnées du tracé, en unités de la
       police : la répétition est donc exprimée dans ces unités. */
    const uvRepeat = 1 / (cfg.grain.tileSize * unit)
    grainTexture.texture.repeat.set(uvRepeat, uvRepeat)
    grainTexture.texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())

    const makeMaterial = (color: string, roughness: number) => {
      const material = new MeshPhysicalMaterial({
        color: new Color(color),
        roughness: Math.min(1, roughness / grainTexture.mean),
        metalness: cfg.material.metalness,
        clearcoat: cfg.material.clearcoat,
        clearcoatRoughness: cfg.material.clearcoatRoughness,
        roughnessMap: grainTexture.texture,
        bumpMap: grainTexture.texture,
        bumpScale: cfg.grain.bumpScale,
      })
      materials.push(material)
      return material
    }

    const mainMaterial = makeMaterial(options.colors?.main || cfg.material.mainColor, cfg.material.mainRoughness)
    const accentMaterial = makeMaterial(
      options.colors?.accent || cfg.material.accentColor,
      cfg.material.accentRoughness,
    )

    /* ── Assemblage ──
       pivot      → porte la micro-inclinaison, reste à l'origine
       └ content  → recentré sur (0, 0, 0) d'après la Box3 de l'ensemble
         └ E, /, C → chacun sur son plan Z */
    const pivot = new Group()
    const content = new Group()
    pivot.add(content)
    scene.add(pivot)

    const glyphOrder: GlyphId[] = ['E', 'slash', 'C']
    for (const id of glyphOrder) {
      const geometry = geometryById.get(id)!
      const mesh = new Mesh(geometry, id === 'slash' ? accentMaterial : mainMaterial)
      mesh.position.z = cfg.geometry.zOffset[id]
      mesh.castShadow = true
      mesh.receiveShadow = true
      content.add(mesh)
    }

    content.updateMatrixWorld(true)
    const box = new Box3().setFromObject(content)
    const center = box.getCenter(new Vector3())
    const size = box.getSize(new Vector3())
    content.position.sub(center)

    /* ── Lumières ── */
    const keyBase = new Vector3(...cfg.light.keyPosition)
    const key = new DirectionalLight(new Color(cfg.light.keyColor), cfg.light.keyIntensity)
    key.position.copy(keyBase)
    key.castShadow = true
    key.shadow.mapSize.set(cfg.light.shadowMapSize, cfg.light.shadowMapSize)
    key.shadow.bias = cfg.light.shadowBias
    key.shadow.normalBias = cfg.light.shadowNormalBias
    key.shadow.radius = cfg.light.shadowRadius
    /* Le volume de la caméra d'ombre épouse le monogramme et son ombre : plus
       il est serré, plus chaque texel de la carte est fin. */
    const reach = Math.max(size.x, size.y) * 0.8
    key.shadow.camera.left = -reach
    key.shadow.camera.right = reach
    key.shadow.camera.top = reach
    key.shadow.camera.bottom = -reach
    key.shadow.camera.near = 0.5
    key.shadow.camera.far = keyBase.length() + 3
    key.shadow.camera.updateProjectionMatrix()
    scene.add(key, key.target)

    const rim = new DirectionalLight(new Color(cfg.light.rimColor), cfg.light.rimIntensity)
    rim.position.set(...cfg.light.rimPosition)
    rim.castShadow = false
    scene.add(rim, rim.target)

    /* ── Ombre sur le fond de la page ──
       Un plan invisible juste derrière le monogramme, qui ne rend que l'ombre
       reçue. Assez grand pour déborder du champ : son bord ne se voit jamais. */
    const catcherGeometry = new PlaneGeometry(12, 12)
    const catcherMaterial = new ShadowMaterial({
      color: new Color(cfg.shadowCatcher.color),
      opacity: cfg.shadowCatcher.opacity,
    })
    catcherMaterial.depthWrite = false
    geometries.push(catcherGeometry)
    materials.push(catcherMaterial)
    const catcher = new Mesh(catcherGeometry, catcherMaterial)
    catcher.position.z = -size.z / 2 - cfg.shadowCatcher.gap
    catcher.receiveShadow = true
    scene.add(catcher)

    /* ── Caméra ── */
    const camera = new PerspectiveCamera(cfg.framing.fov, 1, 0.1, 50)
    const frame = (aspect: number) => {
      camera.aspect = aspect
      const halfTan = Math.tan(MathUtils.degToRad(cfg.framing.fov / 2))
      const byHeight = size.y / (cfg.framing.heightRatio * 2 * halfTan)
      const byWidth = size.x / (cfg.framing.maxWidthRatio * 2 * halfTan * aspect)
      const distance = Math.max(byHeight, byWidth)
      camera.position.set(0, 0, distance)
      camera.near = distance / 10
      camera.far = distance * 4
      camera.lookAt(0, 0, 0)
      camera.updateProjectionMatrix()
    }
    frame(1)

    /* ── Rendu à la demande ──
       Aucune boucle permanente. Un mouvement du curseur réveille la boucle ;
       elle s'endort d'elle-même quand la position amortie a rejoint la cible.
       Hors écran ou onglet masqué, elle ne repart pas. */
    const maxTilt = MathUtils.degToRad(cfg.motion.maxTiltDeg)
    const target = { x: 0, y: 0 }
    const current = { x: 0, y: 0 }
    let frameId = 0
    let lastTime = 0
    let onScreen = true
    let pageVisible = !document.hidden
    let hasSize = false
    let stale = true
    let firstFrameSent = false
    let disposed = false

    const canRender = () => !disposed && hasSize && onScreen && pageVisible

    const draw = () => {
      pivot.rotation.x = -current.y * maxTilt
      pivot.rotation.y = current.x * maxTilt
      key.position.set(
        keyBase.x + current.x * cfg.light.travel,
        keyBase.y + current.y * cfg.light.travel,
        keyBase.z,
      )
      renderer!.render(scene, camera)
      stale = false
      if (!firstFrameSent) {
        firstFrameSent = true
        /* La première image est soumise ; elle sera peinte à la prochaine
           frame. On attend celle-ci avant de masquer le SVG de repli. */
        requestAnimationFrame(() => {
          if (!disposed) options.onFirstFrame?.()
        })
      }
    }

    const tick = (now: number) => {
      frameId = 0
      if (!canRender()) {
        lastTime = 0
        stale = true
        return
      }

      const dt = lastTime === 0 ? 1 / 60 : Math.min((now - lastTime) / 1000, 0.1)
      lastTime = now
      /* Lerp indépendant de la cadence : même amortissement à 60 ou 120 Hz. */
      const k = 1 - Math.pow(1 - cfg.motion.damping, dt * 60)
      current.x += (target.x - current.x) * k
      current.y += (target.y - current.y) * k

      const settled =
        Math.abs(target.x - current.x) < cfg.motion.epsilon &&
        Math.abs(target.y - current.y) < cfg.motion.epsilon
      if (settled) {
        current.x = target.x
        current.y = target.y
      }

      draw()

      if (settled) {
        lastTime = 0
      } else {
        frameId = requestAnimationFrame(tick)
      }
    }

    const wake = () => {
      if (frameId !== 0 || !canRender()) return
      const atRest = current.x === target.x && current.y === target.y
      if (atRest && !stale) return
      frameId = requestAnimationFrame(tick)
    }

    /* Redimensionner un canvas efface son contenu : l'image est refaite dans
       le même rappel, avant que le navigateur ne peigne. */
    const resizeObserver = new ResizeObserver(() => {
      const width = container.clientWidth
      const height = container.clientHeight
      if (width === 0 || height === 0) {
        hasSize = false
        return
      }
      hasSize = true
      renderer!.setPixelRatio(Math.min(window.devicePixelRatio || 1, cfg.maxPixelRatio))
      renderer!.setSize(width, height, false)
      frame(width / height)
      if (canRender()) draw()
      else stale = true
    })

    const intersectionObserver = new IntersectionObserver((entries) => {
      onScreen = entries[entries.length - 1].isIntersecting
      if (!canRender()) return
      if (stale) draw()
      wake()
    })

    const onVisibilityChange = () => {
      pageVisible = !document.hidden
      if (!canRender()) return
      if (stale) draw()
      wake()
    }

    const setTarget = (event: PointerEvent) => {
      const rect = container.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) return
      target.x = MathUtils.clamp(((event.clientX - rect.left) / rect.width) * 2 - 1, -1, 1)
      target.y = MathUtils.clamp(-(((event.clientY - rect.top) / rect.height) * 2 - 1), -1, 1)
      wake()
    }

    const release = () => {
      target.x = 0
      target.y = 0
      wake()
    }

    const onContextLost = () => {
      options.onContextLost?.()
    }

    container.appendChild(canvas)
    resizeObserver.observe(container)
    intersectionObserver.observe(container)
    document.addEventListener('visibilitychange', onVisibilityChange)
    canvas.addEventListener('webglcontextlost', onContextLost)
    if (options.interactive) {
      container.addEventListener('pointermove', setTarget, { passive: true })
      container.addEventListener('pointerleave', release)
      container.addEventListener('pointercancel', release)
    }

    return {
      dispose: () => {
        if (disposed) return
        disposed = true
        if (frameId !== 0) cancelAnimationFrame(frameId)
        resizeObserver.disconnect()
        intersectionObserver.disconnect()
        document.removeEventListener('visibilitychange', onVisibilityChange)
        canvas.removeEventListener('webglcontextlost', onContextLost)
        container.removeEventListener('pointermove', setTarget)
        container.removeEventListener('pointerleave', release)
        container.removeEventListener('pointercancel', release)
        key.shadow.dispose()
        releaseResources()
      },
    }
  } catch {
    releaseResources()
    return null
  }
}
