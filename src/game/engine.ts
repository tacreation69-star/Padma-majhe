import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { SatmathaAudio } from './audio';
import {
  applySubsurfaceScattering,
  BoatMaterialAssets,
  CNGMaterialAssets,
  createCityBus,
  createCityTree,
  createCNG,
  createMarketUmbrella,
  createPedestrian,
  createPlayerCharacter,
  createRickshaw,
  createRiverBoat,
  createSatmathaMonument,
  createStreetLamp,
  createTeaStall,
  createYamahaR15,
  HinoBusMaterialAssets,
  PedestrianRig,
  PlayerRig,
  RickshawMaterialAssets,
  TreeMaterialAssets,
  VehicleRig,
} from './models';
import {
  createAsphaltPBR,
  createBambooWeavePBR,
  createBarkPBR,
  createCNGCanvasTexture,
  createCNGDecalTexture,
  createContactShadowTex,
  createDiamondMeshTexture,
  createFacadePBR,
  createFoliagePBR,
  createHinoBannerTexture,
  createHinoFriezeTexture,
  createHinoPinwheelTexture,
  createHinoRearLogoTexture,
  createHinoSideLiveryTexture,
  createLeafClusterCardTexture,
  createRickshawArtTexture,
  createRickshawHoodTexture,
  createSidewalkPBR,
  createSignboardTexture,
  createWaterNormalMap,
  createWoodPlankPBR,
  FacadeStyle,
  PBRMapSet,
} from './textures';
import {
  AVENUE_COUNT,
  BRIDGE_ZS,
  CameraMode,
  EAST_EW_ROADS,
  EAST_NS_ROADS,
  GameState,
  HudSnapshot,
  LANDMARKS,
  loadProgress,
  RIVER_CENTER_X,
  RIVER_HALF_W,
  saveProgress,
  ShoutBubble,
  TimeOfDay,
  VehicleKind,
  WORLD_BOUND,
} from './types';

interface VehicleActor {
  group: THREE.Group;
  rig: VehicleRig;
  wheelRot: number;
  steerAngle: number;
  pedalPhase: number;
  mode: 'ring' | 'avenue' | 'bridge_ew' | 'east_ns' | 'east_ew' | 'parked';
  angle: number;
  radius: number;
  baseSpeed: number;
  avenueIndex: number;
  roadCoord: number;
  dist: number;
  dir: number;
  kind: VehicleKind;
  x: number;
  z: number;
  yaw: number;
  speedCur: number;
  halfW: number;
  halfL: number;
  colRadius: number;
}

interface EjectedNpc {
  rig: ReturnType<typeof createPedestrian>;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  age: number;
  text: string;
  fleeAngle: number;
}

interface BoatActor {
  group: THREE.Group;
  oar: THREE.Group;
  x: number;
  z: number;
  speed: number;
  dir: number;
  phase: number;
}

interface StarPickup {
  mesh: THREE.Mesh;
  x: number;
  z: number;
  collected: boolean;
  phase: number;
}

interface OBBCollider {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  yaw: number;
}

interface CircleCollider {
  x: number;
  z: number;
  r: number;
}

// Custom lightweight velocity-reactive Motion Blur shader pass
const VelocityMotionBlurShader = {
  uniforms: {
    tDiffuse: { value: null },
    uBlurAmount: { value: 0.0 },
    uBlurDir: { value: new THREE.Vector2(0, 0) },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uBlurAmount;
    uniform vec2 uBlurDir;
    varying vec2 vUv;
    void main() {
      if (uBlurAmount < 0.002) {
        gl_FragColor = texture2D(tDiffuse, vUv);
        return;
      }
      vec2 radial = (vUv - 0.5) * uBlurAmount;
      vec2 dir = radial + uBlurDir * uBlurAmount * 0.55;
      vec4 sum = vec4(0.0);
      sum += texture2D(tDiffuse, clamp(vUv - dir * 2.0, 0.001, 0.999)) * 0.10;
      sum += texture2D(tDiffuse, clamp(vUv - dir * 1.0, 0.001, 0.999)) * 0.22;
      sum += texture2D(tDiffuse, vUv) * 0.36;
      sum += texture2D(tDiffuse, clamp(vUv + dir * 1.0, 0.001, 0.999)) * 0.22;
      sum += texture2D(tDiffuse, clamp(vUv + dir * 2.0, 0.001, 0.999)) * 0.10;
      gl_FragColor = sum;
    }
  `,
};

// Gradient sky dome shader with warm Golden Hour sun disc
const SkyDomeShader = {
  uniforms: {
    uTopColor: { value: new THREE.Color(0x2d4b73) },
    uHorizonColor: { value: new THREE.Color(0xeda462) },
    uSunColor: { value: new THREE.Color(0xffe8b0) },
    uSunDir: { value: new THREE.Vector3(0.58, 0.24, -0.78).normalize() },
  },
  vertexShader: `
    varying vec3 vWorldDir;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldDir = normalize(position);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    uniform vec3 uTopColor;
    uniform vec3 uHorizonColor;
    uniform vec3 uSunColor;
    uniform vec3 uSunDir;
    varying vec3 vWorldDir;
    void main() {
      float h = clamp(vWorldDir.y, 0.0, 1.0);
      vec3 sky = mix(uHorizonColor, uTopColor, pow(h, 0.58));
      float sunAmt = max(dot(normalize(vWorldDir), normalize(uSunDir)), 0.0);
      sky += uSunColor * pow(sunAmt, 14.0) * 0.32;
      sky += vec3(1.0, 0.95, 0.82) * pow(sunAmt, 240.0) * 1.45;
      gl_FragColor = vec4(sky, 1.0);
    }
  `,
};

// Realistic Animated 3D Wave River Shader with Fresnel reflection, sun glitter, & bank foam
const RiverWaveShader = {
  uniforms: {
    uTime: { value: 0 },
    uNormalMap: { value: null },
    uSunDir: { value: new THREE.Vector3(0.58, 0.24, -0.78).normalize() },
    uSunColor: { value: new THREE.Color(0xffdfa6) },
    uDeepColor: { value: new THREE.Color(0x0b4252) },
    uShallowColor: { value: new THREE.Color(0x1b7a85) },
    uSkyColor: { value: new THREE.Color(0xf0b57d) },
    uFogColor: { value: new THREE.Color(0xe2a46c) },
    uFogDensity: { value: 0.003 },
    uHalfWidth: { value: RIVER_HALF_W },
  },
  vertexShader: `
    uniform float uTime;
    varying vec3 vWorldPos;
    varying vec2 vUv;
    varying float vWaveCrest;

    void main() {
      vUv = uv;
      vec3 pos = position;
      // Gentle rolling river waves matching sampleRiverWave() CPU formula for boats!
      float w1 = sin(pos.x * 0.22 + pos.z * 0.14 + uTime * 1.45) * 0.16;
      float w2 = cos(pos.x * 0.34 - pos.z * 0.21 + uTime * 1.85) * 0.10;
      float w3 = sin(pos.z * 0.42 + uTime * 2.15) * 0.06;
      pos.y += w1 + w2 + w3;
      vWaveCrest = clamp((w1 + w2 + w3 + 0.32) / 0.64, 0.0, 1.0);

      vec4 wp = modelMatrix * vec4(pos, 1.0);
      vWorldPos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    uniform float uTime;
    uniform sampler2D uNormalMap;
    uniform vec3 uSunDir;
    uniform vec3 uSunColor;
    uniform vec3 uDeepColor;
    uniform vec3 uShallowColor;
    uniform vec3 uSkyColor;
    uniform vec3 uFogColor;
    uniform float uFogDensity;
    uniform float uHalfWidth;

    varying vec3 vWorldPos;
    varying vec2 vUv;
    varying float vWaveCrest;

    void main() {
      // Dual scrolling multi-octave ripple normal sampling
      vec2 uv1 = vUv * vec2(3.5, 22.0) + vec2(uTime * 0.025, uTime * 0.085);
      vec2 uv2 = vUv * vec2(6.0, 34.0) + vec2(-uTime * 0.035, uTime * 0.055);
      vec3 n1 = texture2D(uNormalMap, uv1).xyz * 2.0 - 1.0;
      vec3 n2 = texture2D(uNormalMap, uv2).xyz * 2.0 - 1.0;
      vec3 N = normalize(vec3((n1.x + n2.x) * 0.42, 1.0, (n1.y + n2.y) * 0.42));

      vec3 V = normalize(cameraPosition - vWorldPos);
      vec3 L = normalize(uSunDir);

      // Bank proximity for shallow tint & gentle animated shoreline foam
      float bankDist = uHalfWidth - abs(vUv.x - 0.5) * 2.0 * uHalfWidth;
      float shallowMask = 1.0 - smoothstep(0.0, 4.5, bankDist);
      float foamNoise = sin(vWorldPos.z * 0.7 + uTime * 2.2) * 0.5 + 0.5;
      float foam = (1.0 - smoothstep(0.15, 1.45 + foamNoise * 0.9, bankDist)) * (0.45 + foamNoise * 0.55);

      vec3 baseWater = mix(uDeepColor, uShallowColor, shallowMask * 0.7 + vWaveCrest * 0.25);

      // Fresnel sky reflection
      float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.4);
      vec3 col = mix(baseWater, uSkyColor, clamp(fresnel * 0.85, 0.0, 0.78));

      // Shimmering sun specular glitter dancing across wave crests
      vec3 H = normalize(L + V);
      float specBroad = pow(max(dot(N, H), 0.0), 36.0) * 0.42;
      float specSharp = pow(max(dot(N, H), 0.0), 220.0) * 1.45;
      col += uSunColor * (specBroad + specSharp);

      // Subtle white crest micro-sparkle & bank foam
      col = mix(col, vec3(0.92, 0.95, 0.96), clamp(foam * 0.65, 0.0, 0.75));
      col += vec3(0.85, 0.92, 0.96) * pow(vWaveCrest, 4.0) * 0.06;

      // Match Three.js FogExp2 distance blend
      float dist = length(cameraPosition - vWorldPos);
      float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
      col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

      gl_FragColor = vec4(col, 0.96);
    }
  `,
};

function sampleRiverWaveHeight(localX: number, localZ: number, time: number): number {
  const w1 = Math.sin(localX * 0.22 + localZ * 0.14 + time * 1.45) * 0.16;
  const w2 = Math.cos(localX * 0.34 - localZ * 0.21 + time * 1.85) * 0.1;
  const w3 = Math.sin(localZ * 0.42 + time * 2.15) * 0.06;
  return w1 + w2 + w3;
}

const TOTAL_STARS = 30;

export class SatmathaEngine {
  private container: HTMLElement;
  private onHudChange: (snapshot: HudSnapshot) => void;
  private audio: SatmathaAudio;

  private isSoftwareGl = false;
  private isMobile = false;
  private shadowTick = 0;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private motionBlurPass: ShaderPass | null = null;

  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private fog!: THREE.FogExp2;
  private skyMat!: THREE.ShaderMaterial;
  private riverMat!: THREE.ShaderMaterial;
  private waterNormalTex!: THREE.CanvasTexture;
  private volumetricShafts: THREE.Mesh[] = [];
  private lampBulbs: THREE.MeshStandardMaterial[] = [];
  private facadeMaterials: THREE.MeshStandardMaterial[] = [];
  private sunDir = new THREE.Vector3(0.58, 0.24, -0.78).normalize();

  private player!: PlayerRig;
  private vehicles: VehicleActor[] = [];
  private pedestrians: PedestrianRig[] = [];
  private pedStates: { x: number; z: number; sepX: number; sepZ: number; y: number }[] = [];
  private ejectedNpcs: EjectedNpc[] = [];
  private currentShoutBubble: ShoutBubble | null = null;
  private tmpProjVec = new THREE.Vector3();
  private contactShadowTex!: THREE.CanvasTexture;
  private boats: BoatActor[] = [];
  private stars: StarPickup[] = [];
  private obbColliders: OBBCollider[] = [];
  private circleColliders: CircleCollider[] = [];
  private pbrSets: PBRMapSet[] = [];
  private extraTextures: THREE.Texture[] = [];

  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private worldTime = 0;
  private webglError = false;

  // Game State
  private state: GameState = 'TITLE_MENU';
  private timeOfDay: TimeOfDay = 'GOLDEN_HOUR';
  private cameraMode: CameraMode = 'THIRD_PERSON';
  private discoveredIds = new Set<string>();
  private starsCollected = 0;
  private nearbyLandmark: string | null = null;
  private discoveryBanner: { id: number; title: string; subtitle: string } | null = null;
  private bannerTimer = 0;
  private bannerSeq = 1;

  // Player kinematics
  private px = 0;
  private py = 0.08;
  private pz = 30.8;
  private vy = 0;
  private facingYaw = 0;
  private camYaw = 0;
  private camPitch = 0.26;
  private prevCamYaw = 0;
  private walkCycle = 0;
  private isGrounded = true;
  private isSprinting = false;
  private bellTimer = 9;
  private minimapEmitTimer = 0;

  // Vehicle Driving State
  private drivingActor: VehicleActor | null = null;
  private nearbyActor: VehicleActor | null = null;
  private speedKmh = 0;

  // Input state (GTA 5 on-foot + driving pedals/steering)
  private keys = new Set<string>();
  private joyX = 0;
  private joyY = 0;
  private sprintTouch = false;
  private steerLeftTouch = false;
  private steerRightTouch = false;
  private gasTouch = false;
  private brakeTouch = false;
  private handbrakeTouch = false;
  private lookPointerId: number | null = null;
  private lastLookX = 0;
  private lastLookY = 0;
  private lastLookTime = -10;
  private camRoll = 0;
  private lastHudKey = '';

  constructor(container: HTMLElement, onHudChange: (snapshot: HudSnapshot) => void) {
    this.container = container;
    this.onHudChange = onHudChange;

    const saved = loadProgress();
    this.timeOfDay = saved.timeOfDay;
    this.starsCollected = saved.starsCollected;
    saved.discoveredIds.forEach((id) => this.discoveredIds.add(id));
    this.audio = new SatmathaAudio(saved.muted);

    try {
      this.initScene();
      this.buildCityWorld();
      this.applyTimeOfDay(this.timeOfDay, true);
      this.bindEvents();
      this.emitHud(true);
      this.lastTime = performance.now();
      this.scheduleNextFrame();
    } catch {
      this.webglError = true;
      this.emitHud(true);
    }
  }

  private detectSoftwareGl(): boolean {
    try {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2') || probe.getContext('webgl');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return true;
    }
  }

  private initScene(): void {
    this.isSoftwareGl = this.detectSoftwareGl();
    this.isMobile =
      window.matchMedia?.('(pointer: coarse)').matches || Math.min(window.innerWidth, window.innerHeight) < 820;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && !this.isMobile,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.86;
    const maxDpr = this.isSoftwareGl ? 1 : this.isMobile ? 1.25 : 1.75;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if (this.isMobile && !this.isSoftwareGl) {
      this.renderer.shadowMap.autoUpdate = false;
      this.renderer.shadowMap.needsUpdate = true;
    }

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(0xe2a46c, 0.0022);
    this.scene.fog = this.fog;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.55;
    pmrem.dispose();

    const aspect = w / Math.max(1, h);
    this.camera = new THREE.PerspectiveCamera(aspect < 0.82 ? 68 : 56, aspect, 0.25, 780);

    this.skyMat = new THREE.ShaderMaterial({
      ...SkyDomeShader,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(680, 20, 14), this.skyMat);
    this.scene.add(skyDome);

    this.sunLight = new THREE.DirectionalLight(0xffb86a, 1.95);
    this.sunLight.position.copy(this.sunDir).multiplyScalar(95);
    this.sunLight.castShadow = !this.isSoftwareGl;
    const smSize = this.isMobile ? 1024 : 2048;
    this.sunLight.shadow.mapSize.set(smSize, smSize);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 220;
    const d = this.isMobile ? 54 : 70;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.hemiLight = new THREE.HemisphereLight(0x8aa8d6, 0x74553b, 0.68);
    this.scene.add(this.hemiLight);

    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));

      const bloomScale = this.isMobile ? 0.32 : 0.45;
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(128, Math.floor(w * bloomScale)), Math.max(128, Math.floor(h * bloomScale))),
        0.06,
        0.28,
        1.15
      );
      this.composer.addPass(this.bloomPass);

      this.motionBlurPass = new ShaderPass(VelocityMotionBlurShader);
      this.motionBlurPass.enabled = false;
      this.composer.addPass(this.motionBlurPass);

      this.composer.addPass(new OutputPass());
    }
  }

  private avenueSafeMaxDist(avenueIndex: number): number {
    const a = (avenueIndex * Math.PI * 2) / AVENUE_COUNT;
    const cosA = Math.cos(a);
    if (cosA > 0.12) {
      return Math.max(38, Math.floor((RIVER_CENTER_X - RIVER_HALF_W - 10) / cosA));
    }
    return 172;
  }

  private isOnEastPark(x: number, z: number): boolean {
    return x > 118 && x < 172 && z > 2 && z < 70;
  }

  private isOnAnyRoad(x: number, z: number, margin = 0): boolean {
    const r = Math.hypot(x, z);
    if (r > 14.2 - margin && r < 28.6 + margin) return true;
    const westEdge = RIVER_CENTER_X - RIVER_HALF_W;
    const eastEdge = RIVER_CENTER_X + RIVER_HALF_W;
    // East-Bank North-South Boulevards
    for (const rx of EAST_NS_ROADS) {
      if (Math.abs(x - rx) < 6.4 + margin && Math.abs(z) < 214) return true;
    }
    // East-Bank East-West Cross Streets & Bridge Connectors
    for (const rz of EAST_EW_ROADS) {
      const isBridge = (BRIDGE_ZS as readonly number[]).includes(rz);
      const minX = isBridge ? westEdge - 24 : eastEdge;
      if (Math.abs(z - rz) < 6.4 + margin && x > minX && x < 264) return true;
    }
    // Seven radiating avenues (capped cleanly on west side of Karatoya river)
    if (r >= 26) {
      for (let i = 0; i < AVENUE_COUNT; i++) {
        const a = (i * Math.PI * 2) / AVENUE_COUNT;
        const along = x * Math.cos(a) + z * Math.sin(a);
        const maxAlong = Math.cos(a) > 0.12 ? Math.min(192, (westEdge - 2) / Math.cos(a)) : 192;
        if (along < 26 || along > maxAlong) continue;
        const perp = Math.abs(-x * Math.sin(a) + z * Math.cos(a));
        if (perp < 6.4 + margin) return true;
      }
    }
    return false;
  }

  private isOnSidewalk(x: number, z: number): boolean {
    const r = Math.hypot(x, z);
    if (r >= 28.5 && r <= 32.8) return true;
    const westEdge = RIVER_CENTER_X - RIVER_HALF_W;
    const eastEdge = RIVER_CENTER_X + RIVER_HALF_W;
    for (const rx of EAST_NS_ROADS) {
      if (Math.abs(x - rx) >= 6.0 && Math.abs(x - rx) <= 10.4 && Math.abs(z) < 212) return true;
    }
    for (const rz of EAST_EW_ROADS) {
      if (Math.abs(z - rz) >= 6.0 && Math.abs(z - rz) <= 10.4 && x > eastEdge && x < 262) return true;
    }
    for (let i = 0; i < AVENUE_COUNT; i++) {
      const a = (i * Math.PI * 2) / AVENUE_COUNT;
      const along = x * Math.cos(a) + z * Math.sin(a);
      const maxAlong = Math.cos(a) > 0.12 ? Math.min(188, (westEdge - 2) / Math.cos(a)) : 188;
      if (along < 29 || along > maxAlong) continue;
      const perp = Math.abs(-x * Math.sin(a) + z * Math.cos(a));
      if (perp >= 6.0 && perp <= 10.4) return true;
    }
    return false;
  }

  private bridgeHeightAt(x: number, z: number): number {
    const onAnyBridge = BRIDGE_ZS.some((bz) => Math.abs(z - bz) <= 5.6);
    if (!onAnyBridge) return -1;
    const westEdge = RIVER_CENTER_X - RIVER_HALF_W;
    const eastEdge = RIVER_CENTER_X + RIVER_HALF_W;
    if (x >= westEdge && x <= eastEdge) return 0.68;
    if (x >= westEdge - 10 && x < westEdge) return ((x - (westEdge - 10)) / 10) * 0.68;
    if (x > eastEdge && x <= eastEdge + 10) return ((eastEdge + 10 - x) / 10) * 0.68;
    return -1;
  }

  private isOnBridgeDeck(x: number, z: number): boolean {
    return this.bridgeHeightAt(x, z) >= 0;
  }

  private buildCityWorld(): void {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const asphaltPBR = createAsphaltPBR(maxAniso, 32, 32);
    const avenueSidewalkPBR = createSidewalkPBR(maxAniso, 28, 1.5);
    const ringSidewalkPBR = createSidewalkPBR(maxAniso, 16, 16);
    const barkPBR = createBarkPBR(maxAniso);
    const foliagePBR = createFoliagePBR(maxAniso);
    const leafCardTex = createLeafClusterCardTexture(maxAniso);
    const woodPlankPBR = createWoodPlankPBR(maxAniso);
    const bambooWeavePBR = createBambooWeavePBR(maxAniso);
    this.pbrSets.push(
      asphaltPBR,
      avenueSidewalkPBR,
      ringSidewalkPBR,
      barkPBR,
      foliagePBR,
      woodPlankPBR,
      bambooWeavePBR
    );
    this.extraTextures.push(leafCardTex);

    const facadeStyles: FacadeStyle[] = ['plaza', 'glass_tower', 'terracotta', 'cream_flats'];
    const facadeSets = facadeStyles.map((st) => {
      const s = createFacadePBR(st, maxAniso);
      this.pbrSets.push(s);
      this.extraTextures.push(s.emissiveMap);
      return s;
    });

    this.waterNormalTex = createWaterNormalMap(maxAniso);
    const contactShadowTex = createContactShadowTex();
    this.extraTextures.push(this.waterNormalTex, contactShadowTex);

    const treeAssets: TreeMaterialAssets = {
      barkMat: new THREE.MeshStandardMaterial({
        map: barkPBR.map,
        normalMap: barkPBR.normalMap,
        normalScale: new THREE.Vector2(1.4, 1.4),
        roughnessMap: barkPBR.roughnessMap,
        roughness: 1.0,
        aoMap: barkPBR.aoMap,
        aoMapIntensity: 0.9,
      }),
      foliageMat: applySubsurfaceScattering(
        new THREE.MeshStandardMaterial({
          map: foliagePBR.map,
          normalMap: foliagePBR.normalMap,
          normalScale: new THREE.Vector2(1.25, 1.25),
          roughnessMap: foliagePBR.roughnessMap,
          roughness: 1.0,
          aoMap: foliagePBR.aoMap,
          aoMapIntensity: 0.85,
        }),
        this.sunDir,
        0xffd268,
        0.52
      ),
      leafCardMat: applySubsurfaceScattering(
        new THREE.MeshStandardMaterial({
          map: leafCardTex,
          alphaTest: 0.42,
          side: THREE.DoubleSide,
          roughness: 0.72,
        }),
        this.sunDir,
        0xffe07d,
        0.65
      ),
    };

    const boatAssets: BoatMaterialAssets = {
      woodMat: new THREE.MeshStandardMaterial({
        map: woodPlankPBR.map,
        normalMap: woodPlankPBR.normalMap,
        normalScale: new THREE.Vector2(1.4, 1.4),
        roughnessMap: woodPlankPBR.roughnessMap,
        roughness: 1.0,
        aoMap: woodPlankPBR.aoMap,
        aoMapIntensity: 0.88,
      }),
      bambooMat: new THREE.MeshStandardMaterial({
        map: bambooWeavePBR.map,
        normalMap: bambooWeavePBR.normalMap,
        normalScale: new THREE.Vector2(1.5, 1.5),
        roughnessMap: bambooWeavePBR.roughnessMap,
        roughness: 1.0,
        aoMap: bambooWeavePBR.aoMap,
        aoMapIntensity: 0.9,
      }),
    };

    const asphaltMat = new THREE.MeshStandardMaterial({
      map: asphaltPBR.map,
      normalMap: asphaltPBR.normalMap,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughnessMap: asphaltPBR.roughnessMap,
      roughness: 1.0,
      aoMap: asphaltPBR.aoMap,
      aoMapIntensity: 0.75,
      metalness: 0.1,
    });

    const avenueSidewalkMat = new THREE.MeshStandardMaterial({
      map: avenueSidewalkPBR.map,
      normalMap: avenueSidewalkPBR.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughnessMap: avenueSidewalkPBR.roughnessMap,
      roughness: 1.0,
      aoMap: avenueSidewalkPBR.aoMap,
      aoMapIntensity: 0.82,
      metalness: 0.04,
    });

    const ringSidewalkMat = new THREE.MeshStandardMaterial({
      map: ringSidewalkPBR.map,
      normalMap: ringSidewalkPBR.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: ringSidewalkPBR.roughnessMap,
      roughness: 1.0,
      aoMap: ringSidewalkPBR.aoMap,
      aoMapIntensity: 0.8,
      metalness: 0.04,
    });

    const planterMat = new THREE.MeshStandardMaterial({ color: 0x7c736a, roughness: 0.88 });
    const soilMat = new THREE.MeshStandardMaterial({ color: 0x3b2c1e, roughness: 0.96 });
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x366935, roughness: 0.95 });

    // 1. Split City Ground into West & East Banks across expanded 700x700m visual expanse!
    const westEdge = RIVER_CENTER_X - RIVER_HALF_W; // 57
    const eastEdge = RIVER_CENTER_X + RIVER_HALF_W; // 95
    const westW = westEdge - -350; // 407
    const eastW = 350 - eastEdge; // 255

    const westGroundPBR = createAsphaltPBR(maxAniso, 26, 44);
    const eastGroundPBR = createAsphaltPBR(maxAniso, 16, 44);
    this.pbrSets.push(westGroundPBR, eastGroundPBR);
    const westMat = new THREE.MeshStandardMaterial({
      map: westGroundPBR.map,
      normalMap: westGroundPBR.normalMap,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughnessMap: westGroundPBR.roughnessMap,
      roughness: 1.0,
      aoMap: westGroundPBR.aoMap,
      aoMapIntensity: 0.75,
      metalness: 0.1,
    });
    const eastMat = new THREE.MeshStandardMaterial({
      map: eastGroundPBR.map,
      normalMap: eastGroundPBR.normalMap,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughnessMap: eastGroundPBR.roughnessMap,
      roughness: 1.0,
      aoMap: eastGroundPBR.aoMap,
      aoMapIntensity: 0.75,
      metalness: 0.1,
    });

    const westGeo = new THREE.PlaneGeometry(westW, 700);
    westGeo.setAttribute('uv1', westGeo.attributes.uv);
    westGeo.rotateX(-Math.PI / 2);
    const westGround = new THREE.Mesh(westGeo, westMat);
    westGround.position.set(-350 + westW * 0.5, 0, 0);
    westGround.receiveShadow = true;
    this.scene.add(westGround);

    const eastGeo = new THREE.PlaneGeometry(eastW, 700);
    eastGeo.setAttribute('uv1', eastGeo.attributes.uv);
    eastGeo.rotateX(-Math.PI / 2);
    const eastGround = new THREE.Mesh(eastGeo, eastMat);
    eastGround.position.set(eastEdge + eastW * 0.5, 0, 0);
    eastGround.receiveShadow = true;
    this.scene.add(eastGround);

    // 2. Satmatha Central Ring Road white dashes
    const dashMat = new THREE.MeshBasicMaterial({
      color: 0xeaeef2,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    for (let i = 0; i < 28; i++) {
      const a = (i * Math.PI * 2) / 28;
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 2.5), dashMat);
      dash.rotation.x = -Math.PI / 2;
      dash.rotation.z = -a;
      dash.position.set(Math.cos(a) * 21.8, 0.02, Math.sin(a) * 21.8);
      this.scene.add(dash);
    }

    // 3. Seven long radiating avenues extending out to r = 188m (stopping cleanly at the river!)
    for (let i = 0; i < AVENUE_COUNT; i++) {
      const a = (i * Math.PI * 2) / AVENUE_COUNT;
      const avGroup = new THREE.Group();
      avGroup.rotation.y = -a;

      // Painted road centerline dashes (skip over river channel!)
      for (let d = 31; d < 184; d += 9) {
        const dx = Math.cos(a) * d;
        const dz = Math.sin(a) * d;
        if (dx > westEdge - 10 && dx < eastEdge + 10) continue;
        if (Math.abs(dx - westEdge) < 12 && BRIDGE_ZS.some((bz) => Math.abs(dz - bz) < 8)) continue;
        const line = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 0.34), dashMat);
        line.rotation.x = -Math.PI / 2;
        line.position.set(d, 0.025, 0);
        avGroup.add(line);
      }

      // Zebra crossing at Satmatha roundabout entrance
      for (let z = -3.8; z <= 3.8; z += 1.25) {
        const stripe = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.65), dashMat);
        stripe.rotation.x = -Math.PI / 2;
        stripe.position.set(29.8, 0.028, z);
        avGroup.add(stripe);
      }

      // Left & Right raised brick ফুটপাত (segmented so sidewalks NEVER slice across the river or bridges!)
      for (const side of [-1, 1]) {
        const segLen = 10;
        const segGeo = new THREE.BoxGeometry(segLen, 0.28, 4.4);
        segGeo.setAttribute('uv1', segGeo.attributes.uv);
        for (let d = 35; d < 184; d += segLen) {
          const wx = Math.cos(a) * d - Math.sin(a) * (side * 8.2);
          const wz = Math.sin(a) * d + Math.cos(a) * (side * 8.2);
          if (wx > westEdge - 5.5 && wx < eastEdge + 5.5) continue;
          if (wx > westEdge - 14 && wx < eastEdge + 14 && BRIDGE_ZS.some((bz) => Math.abs(wz - bz) < 8.5)) {
            continue;
          }
          const sw = new THREE.Mesh(segGeo, avenueSidewalkMat);
          sw.position.set(d, 0.14, side * 8.2);
          sw.receiveShadow = true;
          avGroup.add(sw);
        }

        // Tall Bangladeshi buildings lining avenues out into the expanded city
        for (let r = 44; r < 176; r += 22) {
          const wx = Math.cos(a) * r - Math.sin(a) * (side * 17.5);
          const wz = Math.sin(a) * r + Math.cos(a) * (side * 17.5);
          // Skip river channel and East Park open green area
          if (wx > RIVER_CENTER_X - RIVER_HALF_W - 12 && wx < RIVER_CENTER_X + RIVER_HALF_W + 14) continue;
          if (wx > 110 && wx < 170 && Math.abs(wz - 10) < 34) continue;
          if (Math.hypot(wx, wz) < 36) continue;

          const fIdx = Math.floor(Math.abs(i * 5 + r * 3)) % facadeSets.length;
          const fSet = facadeSets[fIdx];
          const bw = 12 + ((i * 7 + r) % 6);
          const bd = 11 + ((i * 3 + r) % 5);
          const bh = 16 + ((i * 11 + r * 2) % 30);

          const bGeo = new THREE.BoxGeometry(bw, bh, bd);
          bGeo.setAttribute('uv1', bGeo.attributes.uv);
          const bMat = new THREE.MeshStandardMaterial({
            map: fSet.map,
            normalMap: fSet.normalMap,
            normalScale: new THREE.Vector2(1.0, 1.0),
            roughnessMap: fSet.roughnessMap,
            roughness: 1.0,
            aoMap: fSet.aoMap,
            aoMapIntensity: 0.88,
            metalness: fIdx === 1 ? 0.48 : 0.06,
            emissive: 0xffd07a,
            emissiveMap: fSet.emissiveMap,
            emissiveIntensity: 0.2,
          });
          this.facadeMaterials.push(bMat);

          const building = new THREE.Mesh(bGeo, bMat);
          building.position.set(wx, bh * 0.5, wz);
          building.rotation.y = -a;
          building.castShadow = true;
          building.receiveShadow = true;
          this.scene.add(building);

          const parapet = new THREE.Mesh(
            new THREE.BoxGeometry(bw + 0.4, 0.85, bd + 0.4),
            planterMat
          );
          parapet.position.set(wx, bh + 0.42, wz);
          parapet.rotation.y = -a;
          this.scene.add(parapet);

          this.obbColliders.push({
            x: wx,
            z: wz,
            halfW: bw * 0.5 + 0.2,
            halfD: bd * 0.5 + 0.2,
            yaw: -a,
          });
        }

        // Street lamps along extended avenues (with solid pole colliders!)
        for (let r = 38; r < 170; r += 30) {
          const lx = Math.cos(a) * r - Math.sin(a) * (side * 6.5);
          const lz = Math.sin(a) * r + Math.cos(a) * (side * 6.5);
          if (lx > RIVER_CENTER_X - RIVER_HALF_W - 2 && lx < RIVER_CENTER_X + RIVER_HALF_W + 2) continue;
          if (lx > westEdge - 14 && lx < eastEdge + 14 && BRIDGE_ZS.some((bz) => Math.abs(lz - bz) < 8.5)) {
            continue;
          }
          const lamp = createStreetLamp();
          lamp.group.position.set(lx, 0.28, lz);
          lamp.group.rotation.y = -a;
          this.scene.add(lamp.group);
          this.lampBulbs.push(lamp.bulbMat);
          this.circleColliders.push({ x: lx, z: lz, r: 0.28 });
        }

        // Realistic textured trees STRICTLY inside raised sidewalk planters!
        for (let r = 46; r < 168; r += 34) {
          const tx = Math.cos(a) * r - Math.sin(a) * (side * 9.0);
          const tz = Math.sin(a) * r + Math.cos(a) * (side * 9.0);
          if (tx > RIVER_CENTER_X - RIVER_HALF_W - 4 && tx < RIVER_CENTER_X + RIVER_HALF_W + 4) continue;
          if (tx > westEdge - 14 && tx < eastEdge + 14 && BRIDGE_ZS.some((bz) => Math.abs(tz - bz) < 9.5)) {
            continue;
          }
          if (this.isOnAnyRoad(tx, tz, 1.0)) continue;

          const planter = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.34, 2.1), planterMat);
          planter.position.set(tx, 0.42, tz);
          planter.rotation.y = -a;
          planter.receiveShadow = true;
          this.scene.add(planter);

          const soil = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.36, 1.75), soilMat);
          soil.position.set(tx, 0.43, tz);
          soil.rotation.y = -a;
          this.scene.add(soil);

          const tree = createCityTree(i * 5.7 + r + side, treeAssets, contactShadowTex, 0.88 + ((i + r) % 2) * 0.14);
          tree.position.set(tx, 0.56, tz);
          this.scene.add(tree);

          this.circleColliders.push({ x: tx, z: tz, r: 0.72 });
        }
      }

      this.scene.add(avGroup);
    }

    // 4. Outer Circular Sidewalk Ring around Satmatha
    const ringWalkGeo = new THREE.RingGeometry(28.5, 32.8, 56);
    ringWalkGeo.setAttribute('uv1', ringWalkGeo.attributes.uv);
    ringWalkGeo.rotateX(-Math.PI / 2);
    const ringWalk = new THREE.Mesh(ringWalkGeo, ringSidewalkMat);
    ringWalk.position.y = 0.08;
    ringWalk.receiveShadow = true;
    this.scene.add(ringWalk);

    // 5. Satmatha Central Monument
    const satmathaSign = createSignboardTexture('সাতমাথা চত্বর', '#184e43', '#ffda75', maxAniso);
    this.extraTextures.push(satmathaSign);
    const monument = createSatmathaMonument(satmathaSign, treeAssets, contactShadowTex);
    this.scene.add(monument.group);
    this.lampBulbs.push(...monument.lampBulbs);
    this.circleColliders.push({ x: 0, z: 0, r: 7.4 });
    for (let i = 0; i < 4; i++) {
      const ta = (i * Math.PI * 2) / 4 + 0.35;
      this.circleColliders.push({ x: Math.cos(ta) * 9.0, z: Math.sin(ta) * 9.0, r: 0.65 });
    }

    // 6. Authentic Bengali Shop Signboards & Tea Stalls across the expanded city
    const shopSigns = [
      { label: 'চায়ের টং', bg: '#7c2d12', fg: '#fde68a', x: -12, z: 36 },
      { label: 'বড় বাজার', bg: '#1e3a5f', fg: '#f8fafc', x: -62, z: -14 },
      { label: 'বগুড়া দই ঘর', bg: '#065f46', fg: '#fde047', x: -20, z: -40 },
      { label: 'শাপলা বুকস', bg: '#7f1d1d', fg: '#fef3c7', x: 24, z: -32 },
      { label: 'বাস স্ট্যান্ড', bg: '#1e293b', fg: '#fde68a', x: -124, z: -44 },
      { label: 'দক্ষিণ মার্কেট', bg: '#4c1d95', fg: '#f8fafc', x: -34, z: 128 },
    ];
    shopSigns.forEach((s) => {
      if (this.isOnAnyRoad(s.x, s.z, 1.0)) return;
      const st = createSignboardTexture(s.label, s.bg, s.fg, maxAniso);
      this.extraTextures.push(st);
      const stall = createTeaStall(st, contactShadowTex);
      stall.group.position.set(s.x, 0.08, s.z);
      stall.group.lookAt(0, 0.08, 0);
      this.scene.add(stall.group);
      this.lampBulbs.push(stall.bulbMat);
      this.circleColliders.push({ x: s.x, z: s.z, r: 2.0 });
    });

    // Colorful SSS Market Umbrellas on outer sidewalk ring
    const umbColors = [0xd94848, 0xe8a338, 0x2563eb, 0x0d9488, 0xec4899];
    for (let i = 0; i < 10; i++) {
      const ang = (i * Math.PI * 2) / 10 + 0.32;
      const ux = Math.cos(ang) * 31.6;
      const uz = Math.sin(ang) * 31.6;
      if (this.isOnAnyRoad(ux, uz, 1.4)) continue;
      if (Math.hypot(ux - this.px, uz - this.pz) < 5) continue;
      const umb = createMarketUmbrella(umbColors[i % umbColors.length], this.sunDir, contactShadowTex);
      umb.position.set(ux, 0.08, uz);
      this.scene.add(umb);
      this.circleColliders.push({ x: ux, z: uz, r: 0.45 });
    }

    // 6.5. Full East-Bank Twin City across the Karatoya Bridges (পূর্ব শহর!)
    this.contactShadowTex = contactShadowTex;
    this.buildEastBankCity(
      eastEdge,
      dashMat,
      avenueSidewalkMat,
      planterMat,
      soilMat,
      grassMat,
      facadeSets,
      treeAssets,
      contactShadowTex,
      maxAniso
    );

    // 7. Wide Wave-Animated Karatoya River + 3 Bridges + Ghat + 10 Realistic Curved Boats
    this.buildRiverAndBridges(ringSidewalkMat, boatAssets);

    // 8. Soft Volumetric Sunbeam Shafts
    this.buildVolumetricSunbeams();

    // 9. Animated & Parked Drivable Vehicles (with authentic blueprint CNG textures!)
    const cngMeshTex = createDiamondMeshTexture(maxAniso, 4, 7);
    const cngRearMeshTex = createDiamondMeshTexture(maxAniso, 3.5, 2);
    const cngCanvasTex = createCNGCanvasTexture(maxAniso);
    const cngBadgeTex = createCNGDecalTexture('CNG', '', 'transparent', '#f8fafc', maxAniso);
    const cngPlateWhiteTex = createCNGDecalTexture('বগুড়া থ', '১১-২৪৮৫', '#f1f5f9', '#111827', maxAniso);
    const cngPlateGreenTex = createCNGDecalTexture('CNG', 'ঢাকা থ', '#146c43', '#fef3c7', maxAniso);
    const cngSideStencilTex = createCNGDecalTexture('বগুড়া-থ', '১১-২৪৮৫', '#f5c22e', '#111827', maxAniso);
    this.extraTextures.push(
      cngMeshTex,
      cngRearMeshTex,
      cngCanvasTex,
      cngBadgeTex,
      cngPlateWhiteTex,
      cngPlateGreenTex,
      cngSideStencilTex
    );
    const cngAssets: CNGMaterialAssets = {
      meshTex: cngMeshTex,
      rearMeshTex: cngRearMeshTex,
      canvasTex: cngCanvasTex,
      badgeTex: cngBadgeTex,
      plateWhiteTex: cngPlateWhiteTex,
      plateGreenTex: cngPlateGreenTex,
      sideStencilTex: cngSideStencilTex,
    };

    const rickshawHoodTex = createRickshawHoodTexture(maxAniso);
    const rickshawArtTex = createRickshawArtTexture(maxAniso);
    this.extraTextures.push(rickshawHoodTex, rickshawArtTex);
    const rickshawAssets: RickshawMaterialAssets = {
      hoodTex: rickshawHoodTex,
      artTex: rickshawArtTex,
    };

    const hinoSideLeftTex = createHinoSideLiveryTexture(maxAniso, false);
    const hinoSideRightTex = createHinoSideLiveryTexture(maxAniso, true);
    const hinoBannerTex = createHinoBannerTexture(maxAniso);
    const hinoRearLogoTex = createHinoRearLogoTexture(maxAniso);
    const hinoPinwheelTex = createHinoPinwheelTexture(maxAniso);
    const hinoFriezeTex = createHinoFriezeTexture(maxAniso);
    this.extraTextures.push(
      hinoSideLeftTex,
      hinoSideRightTex,
      hinoBannerTex,
      hinoRearLogoTex,
      hinoPinwheelTex,
      hinoFriezeTex
    );
    const hinoAssets: HinoBusMaterialAssets = {
      sideLeftTex: hinoSideLeftTex,
      sideRightTex: hinoSideRightTex,
      bannerTex: hinoBannerTex,
      rearLogoTex: hinoRearLogoTex,
      pinwheelTex: hinoPinwheelTex,
      friezeTex: hinoFriezeTex,
    };

    this.populateTraffic(contactShadowTex, cngAssets, rickshawAssets, hinoAssets);

    // 10. Animated Rounded Walking Crowd
    this.populateCrowd(contactShadowTex);

    // 11. Collectible Golden Stars across the whole city
    this.populateStars();

    // 12. Playable Rounded Hero Character
    this.player = createPlayerCharacter(contactShadowTex);
    this.player.group.position.set(this.px, this.py, this.pz);
    this.scene.add(this.player.group);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private buildEastBankCity(
    eastEdge: number,
    dashMat: THREE.MeshBasicMaterial,
    sidewalkMat: THREE.MeshStandardMaterial,
    planterMat: THREE.MeshStandardMaterial,
    soilMat: THREE.MeshStandardMaterial,
    grassMat: THREE.MeshStandardMaterial,
    facadeSets: (PBRMapSet & { emissiveMap: THREE.CanvasTexture })[],
    treeAssets: TreeMaterialAssets,
    contactShadowTex: THREE.CanvasTexture,
    maxAniso: number
  ): void {
    // West-side pocket park trees (preserve original Satmatha corner greenery)
    const westTrees: [number, number][] = [
      [25, 44], [30, 38], [20, 46], [48, 30], [48, -28], [-32, 34], [-36, 22],
    ];
    westTrees.forEach(([tx, tz], idx) => {
      if (this.isOnAnyRoad(tx, tz, 2.0)) return;
      const tree = createCityTree(idx * 3.3 + 7, treeAssets, contactShadowTex, 0.96 + (idx % 3) * 0.16);
      tree.position.set(tx, 0.1, tz);
      this.scene.add(tree);
      this.circleColliders.push({ x: tx, z: tz, r: 0.72 });
    });

    // 1. East-Bank Road Centerline Dashes (North-South Boulevards)
    for (const rx of EAST_NS_ROADS) {
      for (let z = -204; z <= 204; z += 11) {
        if (EAST_EW_ROADS.some((rz) => Math.abs(z - rz) < 8.5)) continue;
        const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 3.4), dashMat);
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(rx, 0.025, z);
        this.scene.add(dash);
      }
      // Segmented raised brick sidewalks along both sides of each boulevard
      const swSeg = new THREE.BoxGeometry(4.2, 0.28, 12);
      swSeg.setAttribute('uv1', swSeg.attributes.uv);
      for (const side of [-1, 1]) {
        const sx = rx + side * 8.2;
        for (let z = -202; z <= 202; z += 12) {
          if (EAST_EW_ROADS.some((rz) => Math.abs(z - rz) < 10.5)) continue;
          const sw = new THREE.Mesh(swSeg, sidewalkMat);
          sw.position.set(sx, 0.14, z);
          sw.receiveShadow = true;
          this.scene.add(sw);
        }
      }
      // Street lamps along East-Bank boulevards
      for (let z = -180; z <= 180; z += 44) {
        if (EAST_EW_ROADS.some((rz) => Math.abs(z - rz) < 10.5)) continue;
        for (const side of [-1, 1]) {
          const lx = rx + side * 6.6;
          const lamp = createStreetLamp();
          lamp.group.position.set(lx, 0.28, z);
          lamp.group.rotation.y = side > 0 ? Math.PI : 0;
          this.scene.add(lamp.group);
          this.lampBulbs.push(lamp.bulbMat);
          this.circleColliders.push({ x: lx, z, r: 0.28 });
        }
      }
    }

    // 2. East-Bank East-West Cross Streets (Dashes + Sidewalks)
    for (const rz of EAST_EW_ROADS) {
      for (let x = eastEdge + 6; x <= 258; x += 11) {
        if (EAST_NS_ROADS.some((rx) => Math.abs(x - rx) < 8.5)) continue;
        const dash = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.36), dashMat);
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(x, 0.025, rz);
        this.scene.add(dash);
      }
      const swSegEW = new THREE.BoxGeometry(12, 0.28, 4.2);
      swSegEW.setAttribute('uv1', swSegEW.attributes.uv);
      for (const side of [-1, 1]) {
        const sz = rz + side * 8.2;
        for (let x = eastEdge + 8; x <= 254; x += 12) {
          if (EAST_NS_ROADS.some((rx) => Math.abs(x - rx) < 10.5)) continue;
          const sw = new THREE.Mesh(swSegEW, sidewalkMat);
          sw.position.set(x, 0.14, sz);
          sw.receiveShadow = true;
          this.scene.add(sw);
        }
      }
    }

    // 3. Lush East-Bank City Park Block (ওপার সবুজ পার্ক: cleanly framed inside x=123..167, z=8..64!)
    const eastLawn = new THREE.Mesh(new THREE.BoxGeometry(44, 0.2, 56), grassMat);
    eastLawn.position.set(145, 0.1, 36);
    eastLawn.receiveShadow = true;
    this.scene.add(eastLawn);

    // Park walkway cross-paths
    const parkPathMat = new THREE.MeshStandardMaterial({ color: 0xbfae93, roughness: 0.92 });
    const pPath1 = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.24, 52), parkPathMat);
    pPath1.position.set(145, 0.12, 36);
    pPath1.receiveShadow = true;
    const pPath2 = new THREE.Mesh(new THREE.BoxGeometry(40, 0.24, 4.2), parkPathMat);
    pPath2.position.set(145, 0.12, 36);
    pPath2.receiveShadow = true;
    this.scene.add(pPath1, pPath2);

    const parkTrees: [number, number][] = [
      [130, 16], [160, 16], [130, 56], [160, 56], [134, 28], [156, 44], [132, 46], [158, 26],
    ];
    parkTrees.forEach(([tx, tz], idx) => {
      const tree = createCityTree(idx * 4.1 + 88, treeAssets, contactShadowTex, 1.0 + (idx % 2) * 0.18);
      tree.position.set(tx, 0.2, tz);
      this.scene.add(tree);
      this.circleColliders.push({ x: tx, z: tz, r: 0.72 });
    });

    // 4. Dense East-Bank Skyline Blocks (Modern tall Bangladeshi buildings filling EVERY block!)
    const colXs = [145, 203, 256];
    const rowZs = [-176, -106, -36, 36, 106, 176];
    let seed = 1;
    for (const bx of colXs) {
      for (const bz of rowZs) {
        if (this.isOnEastPark(bx, bz)) continue;
        // Place 2 distinct buildings per block for rich urban variety
        const offsets: [number, number][] = bx === 256 ? [[0, 0]] : [[-12, -10], [12, 10]];
        for (const [ox, oz] of offsets) {
          seed += 1;
          const wx = bx + ox;
          const wz = bz + oz;
          if (this.isOnAnyRoad(wx, wz, 8.5)) continue;
          if (this.isOnEastPark(wx, wz)) continue;

          const fIdx = (seed * 3 + Math.abs(Math.round(wx + wz))) % facadeSets.length;
          const fSet = facadeSets[fIdx];
          const bw = bx === 256 ? 18 : 16 + (seed % 5);
          const bd = 16 + ((seed * 3) % 6);
          const bh = 18 + ((seed * 7) % 34);

          const bGeo = new THREE.BoxGeometry(bw, bh, bd);
          bGeo.setAttribute('uv1', bGeo.attributes.uv);
          const bMat = new THREE.MeshStandardMaterial({
            map: fSet.map,
            normalMap: fSet.normalMap,
            normalScale: new THREE.Vector2(1.0, 1.0),
            roughnessMap: fSet.roughnessMap,
            roughness: 1.0,
            aoMap: fSet.aoMap,
            aoMapIntensity: 0.88,
            metalness: fIdx === 1 ? 0.5 : 0.08,
            emissive: 0xffd07a,
            emissiveMap: fSet.emissiveMap,
            emissiveIntensity: 0.2,
          });
          this.facadeMaterials.push(bMat);

          const bld = new THREE.Mesh(bGeo, bMat);
          bld.position.set(wx, bh * 0.5, wz);
          bld.castShadow = true;
          bld.receiveShadow = true;
          this.scene.add(bld);

          const parapet = new THREE.Mesh(
            new THREE.BoxGeometry(bw + 0.45, 0.9, bd + 0.45),
            planterMat
          );
          parapet.position.set(wx, bh + 0.45, wz);
          this.scene.add(parapet);

          this.obbColliders.push({
            x: wx,
            z: wz,
            halfW: bw * 0.5 + 0.2,
            halfD: bd * 0.5 + 0.2,
            yaw: 0,
          });
        }
      }
    }

    // Extra riverfront plaza planter trees between East Bank wall (x=95) and Boulevard x=116
    for (let z = -190; z <= 190; z += 36) {
      if (EAST_EW_ROADS.some((rz) => Math.abs(z - rz) < 13)) continue;
      const tx = 103.5;
      const planter = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.34, 2.1), planterMat);
      planter.position.set(tx, 0.17, z);
      planter.receiveShadow = true;
      this.scene.add(planter);
      const soil = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.36, 1.75), soilMat);
      soil.position.set(tx, 0.18, z);
      this.scene.add(soil);
      const tree = createCityTree(z * 0.3 + 210, treeAssets, contactShadowTex, 0.92);
      tree.position.set(tx, 0.34, z);
      this.scene.add(tree);
      this.circleColliders.push({ x: tx, z, r: 0.72 });
    }

    // 5. East-Bank Bengali Shop Signboards & Tea Stalls
    const eastShops = [
      { label: 'পূর্ব বেকারি', bg: '#7c2d12', fg: '#fde68a', x: 186, z: -12 },
      { label: 'নতুন বাজার', bg: '#065f46', fg: '#fde047', x: 186, z: 128 },
      { label: 'করতোয়া ক্যাফে', bg: '#1e3a5f', fg: '#f8fafc', x: 128, z: -12 },
      { label: 'বাস টার্মিনাল', bg: '#1e293b', fg: '#38bdf8', x: 244, z: 84 },
    ];
    eastShops.forEach((s) => {
      if (this.isOnAnyRoad(s.x, s.z, 1.0)) return;
      const st = createSignboardTexture(s.label, s.bg, s.fg, maxAniso);
      this.extraTextures.push(st);
      const stall = createTeaStall(st, contactShadowTex);
      stall.group.position.set(s.x, 0.08, s.z);
      stall.group.lookAt(174, 0.08, 0);
      this.scene.add(stall.group);
      this.lampBulbs.push(stall.bulbMat);
      this.circleColliders.push({ x: s.x, z: s.z, r: 2.0 });
    });
  }

  private buildRiverAndBridges(sidewalkMat: THREE.Material, boatAssets: BoatMaterialAssets): void {
    // Subdivided river geometry so vertex shader creates real gentle 3D rolling waves smoothly on mobile!
    const riverGeo = new THREE.PlaneGeometry(RIVER_HALF_W * 2, 700, 16, 92);
    riverGeo.rotateX(-Math.PI / 2);

    this.riverMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uNormalMap: { value: this.waterNormalTex },
        uSunDir: { value: this.sunDir.clone() },
        uSunColor: { value: new THREE.Color(0xffdfa6) },
        uDeepColor: { value: new THREE.Color(0x0b4252) },
        uShallowColor: { value: new THREE.Color(0x1b7a85) },
        uSkyColor: { value: new THREE.Color(0xf0b57d) },
        uFogColor: { value: new THREE.Color(0xe2a46c) },
        uFogDensity: { value: 0.0022 },
        uHalfWidth: { value: RIVER_HALF_W },
      },
      vertexShader: RiverWaveShader.vertexShader,
      fragmentShader: RiverWaveShader.fragmentShader,
      transparent: true,
    });

    const river = new THREE.Mesh(riverGeo, this.riverMat);
    river.position.set(RIVER_CENTER_X, -0.44, 0);
    this.scene.add(river);

    // Dark riverbed beneath translucent water for natural depth
    const bed = new THREE.Mesh(
      new THREE.PlaneGeometry(RIVER_HALF_W * 2 + 6, 700),
      new THREE.MeshBasicMaterial({ color: 0x051c24 })
    );
    bed.rotation.x = -Math.PI / 2;
    bed.position.set(RIVER_CENTER_X, -2.0, 0);
    this.scene.add(bed);

    // Flush Concrete Embankment Walls (top flush at y = 0.0, cleanly OPEN at every bridge!)
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x7d766b, roughness: 0.88 });
    const curbTrimMat = new THREE.MeshStandardMaterial({ color: 0xc2bbb0, roughness: 0.78 });
    const gapRanges = BRIDGE_ZS.map((bz) => [bz - 6.0, bz + 6.0]).sort((a, b) => a[0] - b[0]);
    const wallSpans: [number, number][] = [];
    let cursor = -350;
    for (const [gStart, gEnd] of gapRanges) {
      if (gStart > cursor) wallSpans.push([cursor, gStart]);
      cursor = gEnd;
    }
    if (350 > cursor) wallSpans.push([cursor, 350]);

    for (const side of [-1, 1]) {
      const wx = RIVER_CENTER_X + side * (RIVER_HALF_W + 0.7);
      for (const [z0, z1] of wallSpans) {
        const len = z1 - z0;
        const cz = (z0 + z1) * 0.5;
        // Main retaining wall going down into the river (top flush at y = 0.0!)
        const wall = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.2, len), wallMat);
        wall.position.set(wx, -1.1, cz);
        wall.receiveShadow = true;
        this.scene.add(wall);

        // Low riverside promenade safety rail (height 0.55m, skips Ghat opening at z=21..35 west side!)
        const isGhatZone = side === -1 && cz > 10 && cz < 45;
        if (!isGhatZone) {
          const cap = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.34, len), curbTrimMat);
          cap.position.set(wx, 0.17, cz);
          cap.receiveShadow = true;
          this.scene.add(cap);
        }
      }
    }

    // Traditional red-brick Ghat steps descending right into the open rippling river!
    for (let s = 0; s < 7; s++) {
      const step = new THREE.Mesh(
        new THREE.BoxGeometry(1.6, 0.28, 14),
        new THREE.MeshStandardMaterial({ color: s % 2 === 0 ? 0xa3533d : 0x864230, roughness: 0.86 })
      );
      step.position.set(RIVER_CENTER_X - RIVER_HALF_W + 0.2 + s * 0.9, 0.04 - s * 0.16, 28);
      step.receiveShadow = true;
      this.scene.add(step);
    }

    // 3 Grand Realistic Arch-Truss River Bridges (উত্তর সেতু, করতোয়া সেতু, দক্ষিণ সেতু!)
    const bridgeDeckMat = new THREE.MeshStandardMaterial({ color: 0x3b3f46, roughness: 0.88, metalness: 0.08 });
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0xd9d2c5, roughness: 0.62, metalness: 0.1 });
    const pierMat = new THREE.MeshStandardMaterial({ color: 0x8a847a, roughness: 0.86 });
    const archRedMat = new THREE.MeshStandardMaterial({ color: 0x9e2a2b, roughness: 0.48, metalness: 0.22 });
    const archWhiteMat = new THREE.MeshStandardMaterial({ color: 0xe6e1d6, roughness: 0.52, metalness: 0.14 });
    const dashMat = new THREE.MeshBasicMaterial({ color: 0xf1f5f9 });
    const westEdge = RIVER_CENTER_X - RIVER_HALF_W;
    const eastEdge = RIVER_CENTER_X + RIVER_HALF_W;

    for (const bz of BRIDGE_ZS) {
      // Main flat bridge deck spanning river cleanly (top at y = 0.68)
      const deck = new THREE.Mesh(new THREE.BoxGeometry(RIVER_HALF_W * 2 + 2.0, 0.68, 11.4), bridgeDeckMat);
      deck.position.set(RIVER_CENTER_X, 0.34, bz);
      deck.castShadow = true;
      deck.receiveShadow = true;
      this.scene.add(deck);

      // Sloped approach ramps smoothly connecting West/East roads (y=0.0) up to bridge deck (y=0.68)!
      const rampLen = 10.0;
      const rampAngle = Math.atan2(0.68, rampLen);
      for (const side of [-1, 1]) {
        const rx = side < 0 ? westEdge - rampLen * 0.5 : eastEdge + rampLen * 0.5;
        const ramp = new THREE.Mesh(new THREE.BoxGeometry(rampLen + 0.4, 0.45, 11.4), bridgeDeckMat);
        ramp.position.set(rx, 0.34 - 0.22, bz);
        ramp.rotation.z = side < 0 ? rampAngle : -rampAngle;
        ramp.receiveShadow = true;
        this.scene.add(ramp);

        // Ramp side curb walls (open ends, NEVER blocking road entry!)
        for (const zs of [-1, 1]) {
          const rCurb = new THREE.Mesh(new THREE.BoxGeometry(rampLen + 0.4, 0.9, 0.42), concreteMat);
          rCurb.position.set(rx, 0.72, bz + zs * 5.45);
          rCurb.rotation.z = side < 0 ? rampAngle : -rampAngle;
          this.scene.add(rCurb);
        }

        // Connector road dashed centerlines leading onto the bridges from East Bank
        if (side > 0) {
          for (let dx = eastEdge + 12; dx < 120; dx += 6) {
            const dLine = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.3), dashMat);
            dLine.rotation.x = -Math.PI / 2;
            dLine.position.set(dx, 0.03, bz);
            this.scene.add(dLine);
          }
        }
      }

      // White painted centerlines across the bridge deck
      for (let bx = westEdge + 2; bx < eastEdge - 1; bx += 5.5) {
        const dash = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.3), dashMat);
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(bx, 0.695, bz);
        this.scene.add(dash);
      }

      // Massive concrete bridge piers standing right in the river water!
      for (const px of [RIVER_CENTER_X - 9.5, RIVER_CENTER_X + 9.5]) {
        for (const pzOff of [-3.6, 3.6]) {
          const pier = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.45, 3.0, 12), pierMat);
          pier.position.set(px, -1.1, bz + pzOff);
          pier.castShadow = true;
          this.scene.add(pier);
        }
        const capBeam = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.55, 10.6), pierMat);
        capBeam.position.set(px, -0.05, bz);
        this.scene.add(capBeam);
      }

      // Raised pedestrian footpaths, balusters, top railings, arches & warm bridge lamps!
      const isMain = bz === 0;
      for (const side of [-1, 1]) {
        const railZ = bz + side * 5.45;
        // Raised brick footpath strip along bridge edge
        const fpGeo = new THREE.BoxGeometry(RIVER_HALF_W * 2 + 2.0, 0.16, 1.5);
        fpGeo.setAttribute('uv1', fpGeo.attributes.uv);
        const fp = new THREE.Mesh(fpGeo, sidewalkMat);
        fp.position.set(RIVER_CENTER_X, 0.76, bz + side * 4.55);
        fp.receiveShadow = true;
        this.scene.add(fp);

        // Top horizontal concrete handrail + base curb
        const topRail = new THREE.Mesh(new THREE.BoxGeometry(RIVER_HALF_W * 2 + 2.2, 0.18, 0.38), concreteMat);
        topRail.position.set(RIVER_CENTER_X, 1.66, railZ);
        topRail.castShadow = true;
        this.scene.add(topRail);

        const baseRail = new THREE.Mesh(new THREE.BoxGeometry(RIVER_HALF_W * 2 + 2.2, 0.28, 0.44), concreteMat);
        baseRail.position.set(RIVER_CENTER_X, 0.84, railZ);
        this.scene.add(baseRail);

        // Baluster posts every 2.8m along the railing
        for (let bx = westEdge; bx <= eastEdge; bx += 2.8) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.78, 0.28), concreteMat);
          post.position.set(bx, 1.28, railZ);
          this.scene.add(post);
        }

        // Graceful overhead steel arch + vertical suspender cables!
        const arch = new THREE.Mesh(
          new THREE.TorusGeometry(RIVER_HALF_W * 0.94, isMain ? 0.46 : 0.32, 8, 32, Math.PI),
          isMain ? archRedMat : archWhiteMat
        );
        arch.position.set(RIVER_CENTER_X, 0.72, railZ);
        arch.scale.set(1, isMain ? 0.5 : 0.38, 1);
        arch.castShadow = true;
        this.scene.add(arch);

        const archScaleY = isMain ? 0.5 : 0.38;
        const archR = RIVER_HALF_W * 0.94;
        for (let c = -4; c <= 4; c++) {
          const cxOff = c * 3.4;
          const h = Math.sqrt(Math.max(0, archR * archR - cxOff * cxOff)) * archScaleY;
          if (h < 1.0) continue;
          const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, h, 5), concreteMat);
          cable.position.set(RIVER_CENTER_X + cxOff, 0.72 + h * 0.5, railZ);
          this.scene.add(cable);
        }

        // Glowing decorative bridge lamps on both sides
        for (const lx of [westEdge + 6, RIVER_CENTER_X, eastEdge - 6]) {
          const bLamp = createStreetLamp();
          bLamp.group.position.set(lx, 0.84, railZ);
          this.scene.add(bLamp.group);
          this.lampBulbs.push(bLamp.bulbMat);
        }
      }
    }

    // 10 Realistic Curved Wooden Bangladeshi Boats (ছইওয়ালা দেশি নৌকা) with animated boatmen!
    for (let i = 0; i < 10; i++) {
      const { group, oar } = createRiverBoat(boatAssets);
      const bz = -175 + i * 38;
      const laneOff = (i % 3 - 1) * 8.2;
      const bx = RIVER_CENTER_X + laneOff;
      const dir = i % 2 === 0 ? 1 : -1;
      group.position.set(bx, -0.45, bz);
      group.rotation.y = dir > 0 ? Math.PI : 0;
      this.scene.add(group);
      this.boats.push({
        group,
        oar,
        x: bx,
        z: bz,
        speed: 2.1 + (i % 3) * 0.65,
        dir,
        phase: i * 1.5,
      });
    }
  }

  private buildVolumetricSunbeams(): void {
    const beamGeo = new THREE.ConeGeometry(18, 92, 18, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xffc978,
      transparent: true,
      opacity: 0.012,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const positions: [number, number, number][] = [
      [8, 34, -14],
      [74, 36, -24],
      [-40, 32, -40],
    ];
    for (const [bx, by, bz] of positions) {
      const shaft = new THREE.Mesh(beamGeo, beamMat.clone());
      shaft.position.set(bx, by, bz);
      shaft.rotation.z = -0.58;
      shaft.rotation.x = 0.24;
      this.scene.add(shaft);
      this.volumetricShafts.push(shaft);
    }
  }

  private vehicleMetrics(kind: VehicleKind): { halfW: number; halfL: number; colRadius: number } {
    if (kind === 'bus') return { halfW: 1.4, halfL: 4.25, colRadius: 4.4 };
    if (kind === 'cng') return { halfW: 0.85, halfL: 1.45, colRadius: 1.65 };
    if (kind === 'bike') return { halfW: 0.45, halfL: 1.08, colRadius: 1.2 };
    return { halfW: 0.75, halfL: 1.4, colRadius: 1.5 };
  }

  private populateTraffic(
    shadowTex: THREE.CanvasTexture,
    cngAssets: CNGMaterialAssets,
    rickshawAssets: RickshawMaterialAssets,
    hinoAssets: HinoBusMaterialAssets
  ): void {
    const rickColors = [0xd92638, 0xc81e1e, 0xe11d48, 0xb91c1c, 0xd92638];
    const busColors = [0xc93838, 0x1d4ed8, 0x15803d, 0xb45309];

    // 10 parked EMPTY drivable vehicles across Satmatha AND East-Bank Twin City!
    const parkedSpecs: { kind: VehicleKind; x: number; z: number; yaw: number; color: number }[] = [
      { kind: 'bike', x: -1.6, z: 24.8, yaw: Math.PI / 2 - 0.08, color: 0 },
      { kind: 'cng', x: 5.0, z: 25.8, yaw: Math.PI / 2 - 0.16, color: 0 },
      { kind: 'rickshaw', x: -5.2, z: 25.8, yaw: Math.PI / 2 + 0.16, color: 0xd92638 },
      { kind: 'bus', x: 12.2, z: 23.6, yaw: Math.PI - Math.atan2(23.6, 12.2), color: 0x1d4ed8 },
      { kind: 'bike', x: 112.5, z: -2, yaw: 0, color: 0 },
      { kind: 'cng', x: 112.5, z: 6, yaw: 0, color: 0 },
      { kind: 'rickshaw', x: 170.8, z: 18, yaw: 0, color: 0xd92638 },
      { kind: 'bike', x: 177.2, z: -22, yaw: Math.PI, color: 0 },
      { kind: 'cng', x: 228.5, z: 86, yaw: 0, color: 0 },
      { kind: 'bus', x: 235.5, z: 54, yaw: Math.PI, color: 0xc93838 },
    ];
    for (const p of parkedSpecs) {
      const rig =
        p.kind === 'cng'
          ? createCNG(shadowTex, cngAssets)
          : p.kind === 'bus'
            ? createCityBus(p.color, shadowTex, hinoAssets)
            : p.kind === 'bike'
              ? createYamahaR15(shadowTex)
              : createRickshaw(p.color, shadowTex, rickshawAssets);
      // Parked vehicles MUST have an EMPTY driver seat!
      if (rig.driverGroup) rig.driverGroup.visible = false;
      rig.group.position.set(p.x, 0, p.z);
      rig.group.rotation.y = p.yaw;
      this.scene.add(rig.group);
      const m = this.vehicleMetrics(p.kind);
      this.vehicles.push({
        group: rig.group,
        rig,
        wheelRot: 0,
        steerAngle: 0,
        pedalPhase: 0,
        mode: 'parked',
        angle: 0,
        radius: 0,
        baseSpeed: 0,
        avenueIndex: 0,
        roadCoord: 0,
        dist: 0,
        dir: 1,
        kind: p.kind,
        x: p.x,
        z: p.z,
        yaw: p.yaw,
        speedCur: 0,
        ...m,
      });
    }

    // 11 vehicles driving front-first around Satmatha roundabout (with visible drivers!)
    for (let i = 0; i < 11; i++) {
      const mod = i % 4;
      const kind: VehicleKind =
        mod === 0 ? 'rickshaw' : mod === 1 ? 'cng' : mod === 2 ? 'bus' : 'bike';
      const rig =
        kind === 'rickshaw'
          ? createRickshaw(rickColors[i % rickColors.length], shadowTex, rickshawAssets)
          : kind === 'cng'
            ? createCNG(shadowTex, cngAssets)
            : kind === 'bike'
              ? createYamahaR15(shadowTex)
              : createCityBus(busColors[i % busColors.length], shadowTex, hinoAssets);
      if (rig.driverGroup) rig.driverGroup.visible = true;
      const angle = (i * Math.PI * 2) / 11;
      const radius = kind === 'rickshaw' ? 18.2 : kind === 'bike' ? 21.0 : 24.4;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const yaw = Math.PI - angle;
      rig.group.position.set(x, 0, z);
      rig.group.rotation.y = yaw;
      this.scene.add(rig.group);
      const m = this.vehicleMetrics(kind);
      this.vehicles.push({
        group: rig.group,
        rig,
        wheelRot: 0,
        steerAngle: 0,
        pedalPhase: i * 1.3,
        mode: 'ring',
        angle,
        radius,
        baseSpeed:
          kind === 'rickshaw' ? 0.13 : kind === 'cng' ? 0.2 : kind === 'bike' ? 0.28 : 0.15,
        avenueIndex: 0,
        roadCoord: 0,
        dist: 0,
        dir: 1,
        kind,
        x,
        z,
        yaw,
        speedCur: 0,
        ...m,
      });
    }

    // 10 vehicles cruising ONLY along safe radiating land avenues (NEVER entering Karatoya river!)
    const safeAvenues = [1, 2, 3, 4, 5, 6];
    for (let i = 0; i < 10; i++) {
      const mod = i % 4;
      const kind: VehicleKind =
        mod === 0 ? 'bus' : mod === 1 ? 'cng' : mod === 2 ? 'rickshaw' : 'bike';
      const rig =
        kind === 'cng'
          ? createCNG(shadowTex, cngAssets)
          : kind === 'bus'
            ? createCityBus(busColors[i % busColors.length], shadowTex, hinoAssets)
            : kind === 'bike'
              ? createYamahaR15(shadowTex)
              : createRickshaw(rickColors[i % rickColors.length], shadowTex, rickshawAssets);
      if (rig.driverGroup) rig.driverGroup.visible = true;
      const avenueIndex = safeAvenues[i % safeAvenues.length];
      const maxD = this.avenueSafeMaxDist(avenueIndex) - 5;
      const dist = Math.min(maxD, 40 + ((i * 21) % Math.max(20, maxD - 40)));
      const dir = i % 2 === 0 ? 1 : -1;
      const a = (avenueIndex * Math.PI * 2) / AVENUE_COUNT;
      const laneOff = dir * 3.1;
      const x = Math.cos(a) * dist - Math.sin(a) * laneOff;
      const z = Math.sin(a) * dist + Math.cos(a) * laneOff;
      const yaw = Math.atan2(-Math.cos(a) * dir, -Math.sin(a) * dir);
      rig.group.position.set(x, 0, z);
      rig.group.rotation.y = yaw;
      this.scene.add(rig.group);
      const m = this.vehicleMetrics(kind);
      this.vehicles.push({
        group: rig.group,
        rig,
        wheelRot: 0,
        steerAngle: 0,
        pedalPhase: i * 0.9,
        mode: 'avenue',
        angle: 0,
        radius: 0,
        baseSpeed: kind === 'bike' ? 10.5 : kind === 'cng' ? 8.0 : kind === 'bus' ? 6.5 : 4.2,
        avenueIndex,
        roadCoord: 0,
        dist,
        dir,
        kind,
        x,
        z,
        yaw,
        speedCur: 0,
        ...m,
      });
    }

    // 6 Bridge-crossing vehicles riding smoothly across all 3 bridges into the East-Bank city!
    for (let i = 0; i < 6; i++) {
      const kinds: VehicleKind[] = ['bus', 'cng', 'bike', 'rickshaw', 'cng', 'bus'];
      const kind = kinds[i];
      const rig =
        kind === 'cng'
          ? createCNG(shadowTex, cngAssets)
          : kind === 'bus'
            ? createCityBus(busColors[i % busColors.length], shadowTex, hinoAssets)
            : kind === 'bike'
              ? createYamahaR15(shadowTex)
              : createRickshaw(rickColors[i % rickColors.length], shadowTex, rickshawAssets);
      if (rig.driverGroup) rig.driverGroup.visible = true;
      const bz = BRIDGE_ZS[i % BRIDGE_ZS.length];
      const dir = i % 2 === 0 ? 1 : -1;
      const x = 62 + (i % 3) * 58;
      const z = bz + dir * 2.55;
      const yaw = dir > 0 ? -Math.PI / 2 : Math.PI / 2;
      const y = Math.max(0, this.bridgeHeightAt(x, z));
      rig.group.position.set(x, y, z);
      rig.group.rotation.y = yaw;
      this.scene.add(rig.group);
      const m = this.vehicleMetrics(kind);
      this.vehicles.push({
        group: rig.group,
        rig,
        wheelRot: 0,
        steerAngle: 0,
        pedalPhase: i * 1.1,
        mode: 'bridge_ew',
        angle: 0,
        radius: 0,
        baseSpeed: kind === 'bike' ? 11.2 : kind === 'cng' ? 8.4 : kind === 'bus' ? 6.8 : 4.5,
        avenueIndex: 0,
        roadCoord: bz,
        dist: x,
        dir,
        kind,
        x,
        z,
        yaw,
        speedCur: 0,
        ...m,
      });
    }

    // 9 East-Bank Boulevard vehicles cruising North-South across the new Twin City!
    for (let i = 0; i < 9; i++) {
      const mod = i % 4;
      const kind: VehicleKind =
        mod === 0 ? 'cng' : mod === 1 ? 'bus' : mod === 2 ? 'bike' : 'rickshaw';
      const rig =
        kind === 'cng'
          ? createCNG(shadowTex, cngAssets)
          : kind === 'bus'
            ? createCityBus(busColors[i % busColors.length], shadowTex, hinoAssets)
            : kind === 'bike'
              ? createYamahaR15(shadowTex)
              : createRickshaw(rickColors[i % rickColors.length], shadowTex, rickshawAssets);
      if (rig.driverGroup) rig.driverGroup.visible = true;
      const rx = EAST_NS_ROADS[i % EAST_NS_ROADS.length];
      const dir = i % 2 === 0 ? 1 : -1;
      const z = -150 + ((i * 47) % 300);
      const x = rx - dir * 3.0;
      const yaw = dir > 0 ? Math.PI : 0;
      rig.group.position.set(x, 0, z);
      rig.group.rotation.y = yaw;
      this.scene.add(rig.group);
      const m = this.vehicleMetrics(kind);
      this.vehicles.push({
        group: rig.group,
        rig,
        wheelRot: 0,
        steerAngle: 0,
        pedalPhase: i * 0.7,
        mode: 'east_ns',
        angle: 0,
        radius: 0,
        baseSpeed: kind === 'bike' ? 11.0 : kind === 'cng' ? 8.2 : kind === 'bus' ? 6.6 : 4.4,
        avenueIndex: 0,
        roadCoord: rx,
        dist: z,
        dir,
        kind,
        x,
        z,
        yaw,
        speedCur: 0,
        ...m,
      });
    }

    // 4 East-Bank Cross-Street vehicles along z = -140 and z = 140
    for (let i = 0; i < 4; i++) {
      const kind: VehicleKind = i % 2 === 0 ? 'cng' : 'rickshaw';
      const rig =
        kind === 'cng'
          ? createCNG(shadowTex, cngAssets)
          : createRickshaw(rickColors[i % rickColors.length], shadowTex, rickshawAssets);
      if (rig.driverGroup) rig.driverGroup.visible = true;
      const rz = i < 2 ? -140 : 140;
      const dir = i % 2 === 0 ? 1 : -1;
      const x = 128 + (i % 2) * 84;
      const z = rz + dir * 2.9;
      const yaw = dir > 0 ? -Math.PI / 2 : Math.PI / 2;
      rig.group.position.set(x, 0, z);
      rig.group.rotation.y = yaw;
      this.scene.add(rig.group);
      const m = this.vehicleMetrics(kind);
      this.vehicles.push({
        group: rig.group,
        rig,
        wheelRot: 0,
        steerAngle: 0,
        pedalPhase: i * 1.4,
        mode: 'east_ew',
        angle: 0,
        radius: 0,
        baseSpeed: kind === 'cng' ? 7.8 : 4.2,
        avenueIndex: 0,
        roadCoord: rz,
        dist: x,
        dir,
        kind,
        x,
        z,
        yaw,
        speedCur: 0,
        ...m,
      });
    }
  }

  private populateCrowd(shadowTex: THREE.CanvasTexture): void {
    // 18 pedestrians on outer circular sidewalk
    for (let i = 0; i < 18; i++) {
      const p = createPedestrian(i * 2.1 + 1, this.sunDir, shadowTex);
      this.scene.add(p.group);
      this.pedestrians.push({
        ...p,
        mode: 'ring',
        angle: (i * Math.PI * 2) / 18,
        radius: 29.7 + (i % 3) * 0.85,
        speed: 0.05 + (i % 4) * 0.014,
        dir: i % 2 === 0 ? 1 : -1,
        streetIndex: 0,
        dist: 0,
        side: 1,
        phase: i * 1.4,
      });
    }

    // 18 pedestrians along safe radiating west avenues (NEVER walking into river!)
    const safeAvenues = [1, 2, 3, 4, 5, 6];
    for (let i = 0; i < 18; i++) {
      const p = createPedestrian(i * 3.7 + 19, this.sunDir, shadowTex);
      this.scene.add(p.group);
      const av = safeAvenues[i % safeAvenues.length];
      const maxD = this.avenueSafeMaxDist(av) - 4;
      this.pedestrians.push({
        ...p,
        mode: 'street',
        angle: 0,
        radius: 0,
        speed: 2.0 + (i % 3) * 0.5,
        dir: i % 2 === 0 ? 1 : -1,
        streetIndex: av,
        dist: Math.min(maxD, 36 + ((i * 15) % Math.max(18, maxD - 36))),
        side: i % 2 === 0 ? 1 : -1,
        phase: i * 2.1,
      });
    }

    // 6 pedestrians crossing the 3 bridges!
    for (let i = 0; i < 6; i++) {
      const p = createPedestrian(i * 5.2 + 50, this.sunDir, shadowTex);
      this.scene.add(p.group);
      const bz = BRIDGE_ZS[i % BRIDGE_ZS.length];
      this.pedestrians.push({
        ...p,
        mode: 'bridge',
        angle: 0,
        radius: 0,
        speed: 2.0 + (i % 2) * 0.4,
        dir: i % 2 === 0 ? 1 : -1,
        streetIndex: bz,
        dist: RIVER_CENTER_X - 12 + (i % 3) * 10,
        side: i % 2 === 0 ? 4.2 : -4.2,
        phase: i * 1.1,
      });
    }

    // 12 pedestrians strolling the new East-Bank Twin City boulevard sidewalks!
    for (let i = 0; i < 12; i++) {
      const p = createPedestrian(i * 4.3 + 92, this.sunDir, shadowTex);
      this.scene.add(p.group);
      const rx = EAST_NS_ROADS[i % EAST_NS_ROADS.length];
      this.pedestrians.push({
        ...p,
        mode: 'east_ns',
        angle: 0,
        radius: 0,
        speed: 1.9 + (i % 3) * 0.45,
        dir: i % 2 === 0 ? 1 : -1,
        streetIndex: rx,
        dist: -165 + ((i * 31) % 330),
        side: i % 2 === 0 ? 1 : -1,
        phase: i * 1.7,
      });
    }

    this.pedStates = this.pedestrians.map(() => ({ x: 0, z: 0, sepX: 0, sepZ: 0, y: 0.08 }));
  }

  private populateStars(): void {
    const starGeo = new THREE.OctahedronGeometry(0.7, 0);
    const starMat = new THREE.MeshStandardMaterial({
      color: 0xffd54f,
      emissive: 0xffa726,
      emissiveIntensity: 0.72,
      metalness: 0.85,
      roughness: 0.16,
    });

    const eastStarSpots: [number, number][] = [
      [135, 22], [155, 22], [135, 50], [155, 50],
      [174, 0], [232, -72], [174, 140], [232, 72], [203, -140], [174, -72],
    ];

    for (let i = 0; i < TOTAL_STARS; i++) {
      const mesh = new THREE.Mesh(starGeo, starMat);
      let sx = 0;
      let sz = 0;
      if (i < 7) {
        const a = (i * Math.PI * 2) / 7;
        sx = Math.cos(a) * 30.8;
        sz = Math.sin(a) * 30.8;
      } else if (i < 13) {
        const bz = BRIDGE_ZS[(i - 7) % BRIDGE_ZS.length];
        sx = RIVER_CENTER_X + (i % 2 === 0 ? -10 : 10);
        sz = bz;
      } else if (i < 20) {
        const safeAves = [1, 2, 3, 4, 5, 6, 3];
        const a = (safeAves[i - 13] * Math.PI * 2) / AVENUE_COUNT;
        const d = Math.min(92, this.avenueSafeMaxDist(safeAves[i - 13]) - 6);
        sx = Math.cos(a) * d;
        sz = Math.sin(a) * d;
      } else {
        [sx, sz] = eastStarSpots[(i - 20) % eastStarSpots.length];
      }
      mesh.position.set(sx, 1.5, sz);
      this.scene.add(mesh);
      this.stars.push({ mesh, x: sx, z: sz, collected: false, phase: i * 0.9 });
    }
  }

  // ---------- Solid Collision Helpers ----------

  private resolveStaticCollisions(
    x: number,
    z: number,
    radius: number,
    isVehicle = false
  ): { x: number; z: number; hit: boolean } {
    let rx = Math.max(-WORLD_BOUND, Math.min(WORLD_BOUND, x));
    let rz = Math.max(-WORLD_BOUND, Math.min(WORLD_BOUND, z));
    let hit = false;

    // Solid outer curb barrier keeping ALL vehicles out of Satmatha monument island!
    if (isVehicle) {
      const islandMinD = 14.95 + radius;
      const islandDSq = rx * rx + rz * rz;
      if (islandDSq < islandMinD * islandMinD) {
        hit = true;
        const d = Math.sqrt(islandDSq) || 0.001;
        rx = (rx / d) * islandMinD;
        rz = (rz / d) * islandMinD;
      }
    }

    for (const c of this.obbColliders) {
      const wdx = rx - c.x;
      const wdz = rz - c.z;
      const maxR = Math.hypot(c.halfW, c.halfD) + radius + 0.5;
      if (wdx * wdx + wdz * wdz > maxR * maxR) continue;

      const cos = Math.cos(c.yaw);
      const sin = Math.sin(c.yaw);
      // True inverse rotation for Three.js rotation.y = yaw
      const lx = wdx * cos - wdz * sin;
      const lz = wdx * sin + wdz * cos;

      const closestX = Math.max(-c.halfW, Math.min(c.halfW, lx));
      const closestZ = Math.max(-c.halfD, Math.min(c.halfD, lz));
      const dx = lx - closestX;
      const dz = lz - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        hit = true;
        let nlx = lx;
        let nlz = lz;
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          nlx += (dx / dist) * (radius - dist);
          nlz += (dz / dist) * (radius - dist);
        } else {
          const penX = c.halfW - Math.abs(lx);
          const penZ = c.halfD - Math.abs(lz);
          if (penX < penZ) nlx = lx >= 0 ? c.halfW + radius : -c.halfW - radius;
          else nlz = lz >= 0 ? c.halfD + radius : -c.halfD - radius;
        }
        rx = c.x + nlx * cos + nlz * sin;
        rz = c.z - nlx * sin + nlz * cos;
      }
    }

    for (const cc of this.circleColliders) {
      const dx = rx - cc.x;
      const dz = rz - cc.z;
      const minD = cc.r + radius;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD * minD) {
        hit = true;
        const d = Math.sqrt(dSq) || 0.001;
        rx = cc.x + (dx / d) * minD;
        rz = cc.z + (dz / d) * minD;
      }
    }

    // River embankments & solid bridge railings shrunk cleanly by entity radius!
    const inRiverSpanX =
      rx > RIVER_CENTER_X - RIVER_HALF_W - radius * 0.4 &&
      rx < RIVER_CENTER_X + RIVER_HALF_W + radius * 0.4;
    if (inRiverSpanX) {
      let nearestBz: number = BRIDGE_ZS[0];
      let bestBridgeD = Math.abs(rz - nearestBz);
      for (let i = 1; i < BRIDGE_ZS.length; i++) {
        const d = Math.abs(rz - BRIDGE_ZS[i]);
        if (d < bestBridgeD) {
          bestBridgeD = d;
          nearestBz = BRIDGE_ZS[i];
        }
      }
      const railHalfClear = Math.max(1.5, 5.1 - radius);
      if (bestBridgeD <= 5.4) {
        // On a bridge approach/deck: keep cleanly inside the two bridge railings!
        if (rz < nearestBz - railHalfClear) {
          hit = true;
          rz = nearestBz - railHalfClear;
        } else if (rz > nearestBz + railHalfClear) {
          hit = true;
          rz = nearestBz + railHalfClear;
        }
      } else {
        hit = true;
        if (rx < RIVER_CENTER_X) rx = RIVER_CENTER_X - RIVER_HALF_W - radius * 0.4;
        else rx = RIVER_CENTER_X + RIVER_HALF_W + radius * 0.4;
      }
    }

    return { x: rx, z: rz, hit };
  }

  private resolvePedestrianCollisions(x: number, z: number, radius: number): { x: number; z: number } {
    let rx = x;
    let rz = z;
    const minD = radius + 0.44;
    const minDSq = minD * minD;
    for (let i = 0; i < this.pedStates.length; i++) {
      const ps = this.pedStates[i];
      const dx = rx - ps.x;
      const dz = rz - ps.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < minDSq) {
        const d = Math.sqrt(dSq) || 0.001;
        rx = ps.x + (dx / d) * minD;
        rz = ps.z + (dz / d) * minD;
      }
    }
    return { x: rx, z: rz };
  }

  private animateVehicleRig(v: VehicleActor, speed: number, targetSteer: number, dt: number): void {
    const clampedSteer = Math.max(-0.48, Math.min(0.48, targetSteer));
    v.steerAngle = THREE.MathUtils.lerp(v.steerAngle, clampedSteer, Math.min(1, dt * 10));

    for (const pivot of v.rig.frontSteer) {
      pivot.rotation.y = v.steerAngle;
    }

    if (Math.abs(speed) > 0.02) {
      v.wheelRot -= (speed * dt) / v.rig.wheelRadius;
      for (const w of v.rig.spinWheels) {
        w.rotation.x = v.wheelRot;
      }
    }

    if (v.rig.crank && v.rig.leftLeg && v.rig.rightLeg) {
      if (Math.abs(speed) > 0.02) {
        v.pedalPhase += speed * dt * 2.4;
      }
      v.rig.crank.rotation.x = -v.pedalPhase;
      v.rig.leftLeg.rotation.x = Math.sin(v.pedalPhase) * 0.34;
      v.rig.rightLeg.rotation.x = -Math.sin(v.pedalPhase) * 0.34;
    }
    if (v.rig.leftArm && v.rig.rightArm) {
      v.rig.leftArm.rotation.y = v.steerAngle * 0.38;
      v.rig.rightArm.rotation.y = v.steerAngle * 0.38;
    }
  }

  /** Exact 4-axis 2D Separating Axis Theorem (SAT) test between two oriented vehicle OBBs. */
  private testVehicleOBB(
    a: VehicleActor,
    b: VehicleActor
  ): { nx: number; nz: number; depth: number } | null {
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const maxD = a.colRadius + b.colRadius + 0.5;
    if (dx * dx + dz * dz > maxD * maxD) return null;

    const ca = Math.cos(a.yaw);
    const sa = Math.sin(a.yaw);
    const cb = Math.cos(b.yaw);
    const sb = Math.sin(b.yaw);

    // Local right (+X) and back (+Z) axes in world XZ for Three.js rotation.y = yaw
    const ax0x = ca, ax0z = -sa;
    const ax1x = sa, ax1z = ca;
    const bx0x = cb, bx0z = -sb;
    const bx1x = sb, bx1z = cb;

    const axes: [number, number][] = [
      [ax0x, ax0z],
      [ax1x, ax1z],
      [bx0x, bx0z],
      [bx1x, bx1z],
    ];

    let minOverlap = Infinity;
    let bestNx = 0;
    let bestNz = 0;

    for (let i = 0; i < 4; i++) {
      const ux = axes[i][0];
      const uz = axes[i][1];
      const dist = dx * ux + dz * uz;
      const ra =
        a.halfW * Math.abs(ax0x * ux + ax0z * uz) +
        a.halfL * Math.abs(ax1x * ux + ax1z * uz);
      const rb =
        b.halfW * Math.abs(bx0x * ux + bx0z * uz) +
        b.halfL * Math.abs(bx1x * ux + bx1z * uz);
      const overlap = ra + rb - Math.abs(dist);
      if (overlap <= 0) return null;
      if (overlap < minOverlap) {
        minOverlap = overlap;
        const sign = dist >= 0 ? 1 : -1;
        bestNx = ux * sign;
        bestNz = uz * sign;
      }
    }

    return { nx: bestNx, nz: bestNz, depth: minOverlap };
  }

  /** Solid OBB push-out for a point/circle against all vehicles (fixed rotation.y sign!). */
  private resolveVehicleCollisions(
    x: number,
    z: number,
    radius: number,
    ignoreVehicle: VehicleActor | null
  ): { x: number; z: number } {
    let rx = x;
    let rz = z;
    for (const v of this.vehicles) {
      if (v === ignoreVehicle) continue;
      const maxD = v.colRadius + radius + 0.6;
      const wdx = rx - v.x;
      const wdz = rz - v.z;
      if (wdx * wdx + wdz * wdz > maxD * maxD) continue;

      const cos = Math.cos(v.yaw);
      const sin = Math.sin(v.yaw);
      // True inverse rotation for Three.js rotation.y = yaw
      const lx = wdx * cos - wdz * sin;
      const lz = wdx * sin + wdz * cos;

      const hw = v.halfW + radius;
      const hl = v.halfL + radius;

      if (Math.abs(lx) < hw && Math.abs(lz) < hl) {
        const penX = hw - Math.abs(lx);
        const penZ = hl - Math.abs(lz);
        let nlx = lx;
        let nlz = lz;
        if (penX < penZ) nlx = lx >= 0 ? hw : -hw;
        else nlz = lz >= 0 ? hl : -hl;
        rx = v.x + nlx * cos + nlz * sin;
        rz = v.z - nlx * sin + nlz * cos;
      }
    }
    return { x: rx, z: rz };
  }

  /** Pull GTA 5 chase camera forward if a building OBB blocks line of sight. */
  private pullCameraClearOfBuildings(
    targetX: number,
    targetZ: number,
    camX: number,
    camZ: number
  ): { x: number; z: number } {
    let bx = camX;
    let bz = camZ;
    const dx = camX - targetX;
    const dz = camZ - targetZ;
    const steps = 6;
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const sx = targetX + dx * t;
      const sz = targetZ + dz * t;
      let blocked = false;
      for (const c of this.obbColliders) {
        const wdx = sx - c.x;
        const wdz = sz - c.z;
        const cos = Math.cos(c.yaw);
        const sin = Math.sin(c.yaw);
        const lx = wdx * cos - wdz * sin;
        const lz = wdx * sin + wdz * cos;
        if (Math.abs(lx) < c.halfW + 0.45 && Math.abs(lz) < c.halfD + 0.45) {
          blocked = true;
          break;
        }
      }
      if (blocked) {
        const safeT = Math.max(0.28, (s - 1) / steps);
        bx = targetX + dx * safeT;
        bz = targetZ + dz * safeT;
        break;
      }
    }
    return { x: bx, z: bz };
  }

  private surfaceHeightAt(x: number, z: number): number {
    const bh = this.bridgeHeightAt(x, z);
    if (bh >= 0) return bh;
    const r = Math.hypot(x, z);
    if (r < 14.5) return 0.56;
    if (r >= 28.5 && r <= 32.8) return 0.08;
    if (this.isOnSidewalk(x, z)) return 0.28;
    return 0.0;
  }

  // ---------- Time of Day & Balanced Lighting ----------

  public setTimeOfDay(tod: TimeOfDay): void {
    this.timeOfDay = tod;
    this.applyTimeOfDay(tod, false);
    saveProgress({
      discoveredIds: Array.from(this.discoveredIds),
      starsCollected: this.starsCollected,
      muted: this.audio.isMuted(),
      timeOfDay: this.timeOfDay,
    });
    this.emitHud(true);
  }

  private applyTimeOfDay(tod: TimeOfDay, immediate: boolean): void {
    if (tod === 'GOLDEN_HOUR') {
      this.sunDir.set(0.58, 0.24, -0.78).normalize();
      this.sunLight.color.setHex(0xffb86a);
      this.sunLight.intensity = 1.95;
      this.hemiLight.color.setHex(0x8aa8d6);
      this.hemiLight.groundColor.setHex(0x74553b);
      this.hemiLight.intensity = 0.68;
      this.fog.color.setHex(0xe2a46c);
      this.fog.density = 0.0028;
      this.skyMat.uniforms.uTopColor.value.setHex(0x2d4b73);
      this.skyMat.uniforms.uHorizonColor.value.setHex(0xeda462);
      this.skyMat.uniforms.uSunColor.value.setHex(0xffe8b0);
      this.skyMat.uniforms.uSunDir.value.copy(this.sunDir);
      this.riverMat.uniforms.uSunDir.value.copy(this.sunDir);
      this.riverMat.uniforms.uSunColor.value.setHex(0xffdfa6);
      this.riverMat.uniforms.uDeepColor.value.setHex(0x0b4252);
      this.riverMat.uniforms.uShallowColor.value.setHex(0x1b7a85);
      this.riverMat.uniforms.uSkyColor.value.setHex(0xf0b57d);
      this.riverMat.uniforms.uFogColor.value.setHex(0xe2a46c);
      this.riverMat.uniforms.uFogDensity.value = 0.0028;
      this.renderer.toneMappingExposure = 0.86;
      this.scene.environmentIntensity = 0.55;
      for (const s of this.volumetricShafts) (s.material as THREE.MeshBasicMaterial).opacity = 0.012;
      for (const b of this.lampBulbs) b.emissiveIntensity = 0.35;
      for (const fm of this.facadeMaterials) fm.emissiveIntensity = 0.06;
      if (this.bloomPass) {
        this.bloomPass.strength = 0.06;
        this.bloomPass.threshold = 1.15;
        this.bloomPass.radius = 0.28;
      }
    } else if (tod === 'MORNING') {
      this.sunDir.set(-0.45, 0.62, -0.64).normalize();
      this.sunLight.color.setHex(0xfff4d9);
      this.sunLight.intensity = 1.85;
      this.hemiLight.color.setHex(0x9dd2ff);
      this.hemiLight.groundColor.setHex(0x887c66);
      this.hemiLight.intensity = 0.78;
      this.fog.color.setHex(0xcbe0eb);
      this.fog.density = 0.0022;
      this.skyMat.uniforms.uTopColor.value.setHex(0x2f7dc4);
      this.skyMat.uniforms.uHorizonColor.value.setHex(0xd4e8f2);
      this.skyMat.uniforms.uSunColor.value.setHex(0xffffff);
      this.skyMat.uniforms.uSunDir.value.copy(this.sunDir);
      this.riverMat.uniforms.uSunDir.value.copy(this.sunDir);
      this.riverMat.uniforms.uSunColor.value.setHex(0xffffff);
      this.riverMat.uniforms.uDeepColor.value.setHex(0x0c5973);
      this.riverMat.uniforms.uShallowColor.value.setHex(0x2496ab);
      this.riverMat.uniforms.uSkyColor.value.setHex(0xcce6f5);
      this.riverMat.uniforms.uFogColor.value.setHex(0xcbe0eb);
      this.riverMat.uniforms.uFogDensity.value = 0.0022;
      this.renderer.toneMappingExposure = 0.84;
      this.scene.environmentIntensity = 0.5;
      for (const s of this.volumetricShafts) (s.material as THREE.MeshBasicMaterial).opacity = 0.0;
      for (const b of this.lampBulbs) b.emissiveIntensity = 0.0;
      for (const fm of this.facadeMaterials) fm.emissiveIntensity = 0.0;
      if (this.bloomPass) {
        this.bloomPass.strength = 0.03;
        this.bloomPass.threshold = 1.25;
        this.bloomPass.radius = 0.25;
      }
    } else {
      this.sunDir.set(0.42, 0.52, -0.74).normalize();
      this.sunLight.color.setHex(0x8cb4f5);
      this.sunLight.intensity = 0.75;
      this.hemiLight.color.setHex(0x28436e);
      this.hemiLight.groundColor.setHex(0x181c24);
      this.hemiLight.intensity = 0.52;
      this.fog.color.setHex(0x101829);
      this.fog.density = 0.0036;
      this.skyMat.uniforms.uTopColor.value.setHex(0x050914);
      this.skyMat.uniforms.uHorizonColor.value.setHex(0x1c2b4a);
      this.skyMat.uniforms.uSunColor.value.setHex(0xb8d0ff);
      this.skyMat.uniforms.uSunDir.value.copy(this.sunDir);
      this.riverMat.uniforms.uSunDir.value.copy(this.sunDir);
      this.riverMat.uniforms.uSunColor.value.setHex(0xa8c8ff);
      this.riverMat.uniforms.uDeepColor.value.setHex(0x041321);
      this.riverMat.uniforms.uShallowColor.value.setHex(0x0c2c42);
      this.riverMat.uniforms.uSkyColor.value.setHex(0x223659);
      this.riverMat.uniforms.uFogColor.value.setHex(0x101829);
      this.riverMat.uniforms.uFogDensity.value = 0.0036;
      this.renderer.toneMappingExposure = 0.98;
      this.scene.environmentIntensity = 0.4;
      for (const s of this.volumetricShafts) (s.material as THREE.MeshBasicMaterial).opacity = 0.0;
      for (const b of this.lampBulbs) b.emissiveIntensity = 1.8;
      for (const fm of this.facadeMaterials) fm.emissiveIntensity = 0.55;
      if (this.bloomPass) {
        this.bloomPass.strength = 0.24;
        this.bloomPass.threshold = 0.98;
        this.bloomPass.radius = 0.35;
      }
    }
    this.sunLight.position.copy(this.sunDir).multiplyScalar(95);
    if (immediate) {
      this.sunLight.updateMatrixWorld();
    }
  }

  // ---------- Public API ----------

  public startGame(): void {
    this.audio.unlock();
    this.state = 'PLAYING';
    this.audio.setAmbientActive(true);
    this.emitHud(true);
  }

  public togglePause(): void {
    if (this.state === 'PLAYING') {
      this.state = 'PAUSED';
      this.clearAllInputs();
      this.audio.setAmbientActive(false);
      this.audio.setVehiclePaused(true);
      this.emitHud(true);
    } else if (this.state === 'PAUSED') {
      this.state = 'PLAYING';
      this.lastTime = performance.now();
      this.audio.setAmbientActive(true);
      this.audio.setVehiclePaused(false);
      this.emitHud(true);
    }
  }

  public toggleCamera(): void {
    this.cameraMode = this.cameraMode === 'THIRD_PERSON' ? 'FIRST_PERSON' : 'THIRD_PERSON';
    this.emitHud(true);
  }

  public toggleMute(): void {
    this.audio.unlock();
    const muted = this.audio.toggleMute();
    saveProgress({
      discoveredIds: Array.from(this.discoveredIds),
      starsCollected: this.starsCollected,
      muted,
      timeOfDay: this.timeOfDay,
    });
    this.emitHud(true);
  }

  public setJoystick(x: number, y: number): void {
    this.joyX = Math.max(-1, Math.min(1, x));
    this.joyY = Math.max(-1, Math.min(1, y));
  }

  public setSprintTouch(active: boolean): void {
    this.sprintTouch = active;
  }

  public setSteerLeft(active: boolean): void {
    this.steerLeftTouch = active;
  }

  public setSteerRight(active: boolean): void {
    this.steerRightTouch = active;
  }

  public setGas(active: boolean): void {
    this.gasTouch = active;
  }

  public setBrake(active: boolean): void {
    this.brakeTouch = active;
  }

  public setHandbrake(active: boolean): void {
    this.handbrakeTouch = active;
  }

  private clearAllInputs(): void {
    this.keys.clear();
    this.joyX = 0;
    this.joyY = 0;
    this.sprintTouch = false;
    this.steerLeftTouch = false;
    this.steerRightTouch = false;
    this.gasTouch = false;
    this.brakeTouch = false;
    this.handbrakeTouch = false;
    this.lookPointerId = null;
  }

  public triggerJump(): void {
    if (this.state !== 'PLAYING' || this.drivingActor || !this.isGrounded) return;
    this.audio.unlock();
    this.vy = 7.4;
    this.isGrounded = false;
  }

  public ringBell(): void {
    this.audio.unlock();
    if (this.drivingActor && this.drivingActor.kind !== 'rickshaw') {
      this.audio.playHorn(this.drivingActor.kind);
    } else {
      this.audio.playRickshawBell();
    }
  }

  public enterOrExitVehicle(): void {
    if (this.state !== 'PLAYING') return;
    this.audio.unlock();

    if (this.drivingActor) {
      const v = this.drivingActor;
      v.speedCur = 0;
      v.mode = 'parked';
      const rightX = Math.cos(v.yaw);
      const rightZ = -Math.sin(v.yaw);
      let ex = v.x - rightX * (v.halfW + 1.25);
      let ez = v.z - rightZ * (v.halfW + 1.25);
      const res = this.resolveStaticCollisions(ex, ez, 0.45);
      if (res.hit) {
        ex = v.x + rightX * (v.halfW + 1.25);
        ez = v.z + rightZ * (v.halfW + 1.25);
      }
      const exVeh = this.resolveVehicleCollisions(ex, ez, 0.45, null);
      const exStat = this.resolveStaticCollisions(exVeh.x, exVeh.z, 0.45);
      this.px = exStat.x;
      this.pz = exStat.z;
      this.py = this.surfaceHeightAt(this.px, this.pz);
      this.facingYaw = v.yaw;
      this.camRoll = 0;
      v.group.rotation.set(0, v.yaw, 0);
      // Empty the driver seat immediately when the player exits!
      if (v.rig.driverGroup) v.rig.driverGroup.visible = false;
      this.drivingActor = null;
      this.speedKmh = 0;
      this.player.group.visible = this.cameraMode === 'THIRD_PERSON';
      this.audio.stopVehicleSound();
      this.audio.playEnterExit();
      this.emitHud(true);
      return;
    }

    if (this.nearbyActor) {
      const target = this.nearbyActor;
      const wasOccupiedByNpc = target.mode !== 'parked';
      if (wasOccupiedByNpc) {
        this.spawnEjectedDriver(target);
        this.audio.playHijackShout();
      } else {
        this.audio.playEnterExit();
      }
      target.mode = 'parked';
      target.speedCur = 0;
      if (target.rig.driverGroup) target.rig.driverGroup.visible = true;
      this.drivingActor = target;
      this.camYaw = target.yaw;
      this.camPitch = 0.24;
      this.player.group.visible = false;
      this.audio.startVehicleSound(target.kind);
      this.emitHud(true);
    }
  }

  private spawnEjectedDriver(v: VehicleActor): void {
    const rightX = Math.cos(v.yaw);
    const rightZ = -Math.sin(v.yaw);
    // Throw NPC cleanly to the opposite side from where the player boarded
    const sideDot = (this.px - v.x) * rightX + (this.pz - v.z) * rightZ;
    const ejectSign = sideDot >= 0 ? -1 : 1;
    const sx = v.x + rightX * ejectSign * (v.halfW + 0.95);
    const sz = v.z + rightZ * ejectSign * (v.halfW + 0.95);
    const sy = Math.max(0.08, this.bridgeHeightAt(v.x, v.z));

    const rig = createPedestrian(Math.random() * 100 + 3, this.sunDir, this.contactShadowTex);
    rig.group.position.set(sx, sy, sz);
    rig.group.rotation.y = v.yaw;
    this.scene.add(rig.group);

    const fleeAngle = Math.atan2(rightX * ejectSign, rightZ * ejectSign);
    this.ejectedNpcs.push({
      rig,
      x: sx,
      y: sy,
      z: sz,
      vx: rightX * ejectSign * 5.2,
      vy: 4.4,
      vz: rightZ * ejectSign * 5.2,
      yaw: v.yaw,
      age: 0,
      text: 'বাঁচাও! আমাকে বাঁচাও!',
      fleeAngle,
    });
  }

  private updateEjectedNpcs(dt: number): void {
    for (let i = this.ejectedNpcs.length - 1; i >= 0; i--) {
      const npc = this.ejectedNpcs[i];
      npc.age += dt;
      if (npc.age > 5.8) {
        this.scene.remove(npc.rig.group);
        this.ejectedNpcs.splice(i, 1);
        continue;
      }

      if (npc.age < 0.72) {
        // Knocked sideways through the air, tumbling down onto the asphalt!
        npc.vy -= 14.5 * dt;
        npc.x += npc.vx * dt;
        npc.z += npc.vz * dt;
        npc.y += npc.vy * dt;
        const groundY = Math.max(0.02, this.bridgeHeightAt(npc.x, npc.z));
        if (npc.y < groundY) {
          npc.y = groundY;
          npc.vy = -npc.vy * 0.18;
          npc.vx *= 0.6;
          npc.vz *= 0.6;
        }
        npc.rig.group.rotation.set(
          Math.min(Math.PI * 0.48, npc.age * 3.1),
          npc.yaw,
          Math.sin(npc.age * 9) * 0.25
        );
        npc.rig.leftArm.rotation.x = -2.1;
        npc.rig.rightArm.rotation.x = -1.8;
        npc.rig.leftLeg.rotation.x = 0.6;
        npc.rig.rightLeg.rotation.x = -0.5;
      } else if (npc.age < 1.95) {
        // Lying stunned on the road waving arms for help!
        npc.vx *= Math.max(0, 1 - dt * 6);
        npc.vz *= Math.max(0, 1 - dt * 6);
        npc.x += npc.vx * dt;
        npc.z += npc.vz * dt;
        npc.y = Math.max(0.22, this.bridgeHeightAt(npc.x, npc.z) + 0.18);
        npc.rig.group.rotation.set(Math.PI * 0.48, npc.yaw, 0);
        const wave = Math.sin(npc.age * 11) * 0.5;
        npc.rig.leftArm.rotation.x = -2.2 + wave;
        npc.rig.rightArm.rotation.x = -2.2 - wave;
      } else {
        // Scrambles up and runs away shouting!
        const speed = 4.6;
        npc.x += Math.sin(npc.fleeAngle) * speed * dt;
        npc.z += Math.cos(npc.fleeAngle) * speed * dt;
        const safe = this.resolveStaticCollisions(npc.x, npc.z, 0.42, false);
        npc.x = safe.x;
        npc.z = safe.z;
        npc.y = Math.max(0.08, this.bridgeHeightAt(npc.x, npc.z));
        npc.rig.group.rotation.set(0, npc.fleeAngle + Math.PI, 0);
        const swing = Math.sin(npc.age * 12) * 0.72;
        npc.rig.leftLeg.rotation.x = swing;
        npc.rig.rightLeg.rotation.x = -swing;
        npc.rig.leftArm.rotation.x = -2.1 + swing * 0.35;
        npc.rig.rightArm.rotation.x = -2.1 - swing * 0.35;
      }

      npc.rig.group.position.set(npc.x, npc.y, npc.z);
    }
  }

  private updateShoutBubbleProjection(): void {
    this.currentShoutBubble = null;
    if (this.state !== 'PLAYING' || this.ejectedNpcs.length === 0) return;
    const latest = this.ejectedNpcs[this.ejectedNpcs.length - 1];
    if (latest.age > 3.9) return;

    this.tmpProjVec.set(latest.x, latest.y + (latest.age < 1.95 ? 1.45 : 2.25), latest.z);
    this.tmpProjVec.project(this.camera);
    if (this.tmpProjVec.z > 1) return;

    const sx = (this.tmpProjVec.x * 0.5 + 0.5) * 100;
    const sy = (-this.tmpProjVec.y * 0.5 + 0.5) * 100;
    this.currentShoutBubble = {
      x: Math.max(18, Math.min(82, Math.round(sx * 2) / 2)),
      y: Math.max(16, Math.min(78, Math.round(sy * 2) / 2)),
      text: latest.text,
    };
  }

  public teleportTo(x: number, z: number): void {
    this.audio.unlock();
    const safe = this.resolveStaticCollisions(
      x,
      z,
      this.drivingActor ? this.drivingActor.halfW + 0.3 : 0.45,
      Boolean(this.drivingActor)
    );
    if (this.drivingActor) {
      this.drivingActor.x = safe.x;
      this.drivingActor.z = safe.z;
      this.drivingActor.speedCur = 0;
      this.drivingActor.group.position.set(safe.x, this.surfaceHeightAt(safe.x, safe.z), safe.z);
    }
    this.px = safe.x;
    this.pz = safe.z;
    this.py = this.surfaceHeightAt(safe.x, safe.z);
    this.vy = 0;
    this.isGrounded = true;
    this.emitHud(true);
  }

  public teleportToBridge(): void {
    this.teleportTo(RIVER_CENTER_X - 22, 0);
    this.camYaw = -Math.PI / 2;
    if (this.drivingActor) this.drivingActor.yaw = -Math.PI / 2;
  }

  public teleportToSatmatha(): void {
    this.teleportTo(0, 30.8);
    this.camYaw = 0;
    this.camPitch = 0.26;
  }

  public returnToTitle(): void {
    this.state = 'TITLE_MENU';
    this.clearAllInputs();
    this.isSprinting = false;
    this.audio.stopVehicleSound(true);
    this.audio.setAmbientActive(false);
    this.emitHud(true);
  }

  // ---------- Event Handlers ----------

  private handleResize = (): void => {
    if (!this.renderer || this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const aspect = w / Math.max(1, h);
    this.camera.aspect = aspect;
    // Dynamic FOV feels natural in BOTH portrait & landscape mobile!
    this.camera.fov = aspect < 0.82 ? 68 : 56;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) this.composer.setSize(w, h);
    if (this.bloomPass) {
      const bloomScale = this.isMobile ? 0.32 : 0.45;
      this.bloomPass.resolution.set(
        Math.max(128, Math.floor(w * bloomScale)),
        Math.max(128, Math.floor(h * bloomScale))
      );
    }
  };

  private handleOrientation = (): void => {
    window.setTimeout(this.handleResize, 120);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (this.state === 'TITLE_MENU' && (e.code === 'Enter' || e.code === 'Space')) {
      this.startGame();
      return;
    }
    if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) {
      this.togglePause();
      return;
    }
    if (e.code === 'KeyC' && !e.repeat) {
      this.toggleCamera();
      return;
    }
    if ((e.code === 'KeyE' || e.code === 'KeyF') && !e.repeat && this.state === 'PLAYING') {
      this.enterOrExitVehicle();
      return;
    }
    if (e.code === 'KeyH' && !e.repeat && this.state === 'PLAYING') {
      this.ringBell();
      return;
    }
    if (e.code === 'Space' && !e.repeat && this.state === 'PLAYING') {
      this.triggerJump();
    }
    this.keys.add(e.code);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (this.state !== 'PLAYING' || this.lookPointerId !== null) return;
    this.audio.unlock();
    this.lookPointerId = e.pointerId;
    this.lastLookX = e.clientX;
    this.lastLookY = e.clientY;
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.state !== 'PLAYING' || e.pointerId !== this.lookPointerId) return;
    const dx = e.clientX - this.lastLookX;
    const dy = e.clientY - this.lastLookY;
    this.lastLookX = e.clientX;
    this.lastLookY = e.clientY;
    this.camYaw -= dx * 0.0052;
    this.camPitch = Math.max(-0.08, Math.min(0.95, this.camPitch + dy * 0.0042));
    this.lastLookTime = this.worldTime;
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (e.pointerId === this.lookPointerId) this.lookPointerId = null;
  };

  private handleBlur = (): void => {
    this.clearAllInputs();
  };

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('orientationchange', this.handleOrientation);
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
  }

  private unbindEvents(): void {
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleOrientation);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    const dom = this.renderer?.domElement;
    if (dom) dom.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
  }

  // ---------- Frame Loop ----------

  private cancelLoop(): void {
    if (this.frameId) {
      cancelAnimationFrame(this.frameId);
      clearTimeout(this.frameId);
      this.frameId = 0;
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (gl && typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) this.afterDraw(this.tick);
    else this.frameId = requestAnimationFrame(this.tick);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0), 0.05);

    if (this.state !== 'PAUSED') {
      this.update(dt);
    }

    if (this.isMobile && !this.isSoftwareGl) {
      this.shadowTick = (this.shadowTick + 1) & 1;
      if (this.shadowTick === 0) this.renderer.shadowMap.needsUpdate = true;
    }

    if (this.isSoftwareGl || !this.composer) {
      this.renderer.render(this.scene, this.camera);
    } else {
      this.composer.render();
    }
    this.scheduleNextFrame();
  };

  private update(dt: number): void {
    this.worldTime += dt;
    // Animate realistic 3D river waves shader!
    this.riverMat.uniforms.uTime.value = this.worldTime;

    this.updateLivingCity(dt);
    this.updateEjectedNpcs(dt);

    if (this.state === 'TITLE_MENU') {
      const a = this.worldTime * 0.14 + 0.5;
      const dist = this.camera.aspect < 0.82 ? 52 : 46;
      this.camera.position.set(
        Math.cos(a) * dist,
        16.5 + Math.sin(this.worldTime * 0.35) * 1.8,
        Math.sin(a) * dist
      );
      this.camera.lookAt(8, 4.5, 0);
      if (this.motionBlurPass) this.motionBlurPass.uniforms.uBlurAmount.value = 0;
      return;
    }

    this.bellTimer -= dt;
    if (this.bellTimer <= 0 && !this.drivingActor) {
      this.audio.playRickshawBell();
      this.bellTimer = 9 + Math.random() * 10;
    }

    let inX = this.joyX;
    let inZ = this.joyY;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) inX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) inX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) inZ -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) inZ += 1;

    const mag = Math.hypot(inX, inZ);
    if (mag > 1) {
      inX /= mag;
      inZ /= mag;
    }

    this.isSprinting = this.sprintTouch || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    let moving = false;

    if (this.drivingActor) {
      const v = this.drivingActor;
      const maxSpd =
        v.kind === 'bike'
          ? this.isSprinting ? 39.0 : 28.5
          : v.kind === 'cng'
            ? this.isSprinting ? 27.0 : 19.0
            : v.kind === 'bus'
              ? this.isSprinting ? 21.5 : 15.5
              : this.isSprinting ? 14.8 : 10.8;
      const accel = v.kind === 'bike' ? 28 : v.kind === 'cng' ? 20 : v.kind === 'bus' ? 12 : 14;

      // GTA 5 Driving Inputs: dedicated Left/Right steering + Gas/Brake pedals + Space Handbrake
      let steerIn = inX;
      if (this.steerLeftTouch) steerIn -= 1;
      if (this.steerRightTouch) steerIn += 1;
      steerIn = Math.max(-1, Math.min(1, steerIn));

      const gas =
        this.gasTouch || this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : Math.max(0, -this.joyY);
      const brake =
        this.brakeTouch || this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : Math.max(0, this.joyY);
      const handbrake = this.handbrakeTouch || this.keys.has('Space');

      if (handbrake) {
        v.speedCur *= Math.max(0, 1 - dt * 8.5);
        if (Math.abs(v.speedCur) < 0.25) v.speedCur = 0;
      } else if (gas > 0.08 && brake <= 0.08) {
        v.speedCur += gas * accel * dt;
      } else if (brake > 0.08) {
        if (v.speedCur > 0.35) {
          // Strong forward braking before engaging reverse (just like GTA 5!)
          v.speedCur = Math.max(0, v.speedCur - accel * 1.9 * dt);
        } else {
          v.speedCur -= brake * accel * 0.72 * dt;
        }
      } else {
        v.speedCur *= Math.max(0, 1 - dt * 2.8);
      }

      v.speedCur = Math.max(-maxSpd * 0.42, Math.min(maxSpd, v.speedCur));
      if (Math.abs(v.speedCur) < 0.08 && gas <= 0.08 && brake <= 0.08) v.speedCur = 0;

      const baseTurnRate =
        v.kind === 'bike' ? 2.75 : v.kind === 'bus' ? 1.65 : v.kind === 'cng' ? 2.45 : 2.65;
      const driftBoost = handbrake ? 1.38 : 1.0;
      const speedTurnFactor =
        Math.min(1, Math.abs(v.speedCur) / 2.6) * (v.speedCur >= -0.05 ? 1 : -1);
      if (Math.abs(steerIn) > 0.06 && Math.abs(v.speedCur) > 0.15) {
        v.yaw -= steerIn * baseTurnRate * driftBoost * speedTurnFactor * dt;
      }

      const fwdX = -Math.sin(v.yaw);
      const fwdZ = -Math.cos(v.yaw);
      const nx = v.x + fwdX * v.speedCur * dt;
      const nz = v.z + fwdZ * v.speedCur * dt;

      const stat = this.resolveStaticCollisions(nx, nz, v.halfW + 0.2, true);
      if (stat.hit) v.speedCur *= 0.25;
      v.x = stat.x;
      v.z = stat.z;

      // Exact 4-axis SAT collision against every other vehicle (no ghosting/clipping!)
      for (let iter = 0; iter < 2; iter++) {
        for (const other of this.vehicles) {
          if (other === v) continue;
          const hit = this.testVehicleOBB(v, other);
          if (!hit) continue;
          const pad = hit.depth + 0.02;
          // Push driven vehicle out strongly and nudge other vehicle slightly if not parked static
          if (other.mode === 'parked') {
            v.x -= hit.nx * pad * 0.72;
            v.z -= hit.nz * pad * 0.72;
            other.x += hit.nx * pad * 0.28;
            other.z += hit.nz * pad * 0.28;
            const oStat = this.resolveStaticCollisions(other.x, other.z, other.halfW + 0.15, true);
            other.x = oStat.x;
            other.z = oStat.z;
            other.group.position.set(other.x, Math.max(0, this.bridgeHeightAt(other.x, other.z)), other.z);
          } else {
            v.x -= hit.nx * pad * 0.6;
            v.z -= hit.nz * pad * 0.6;
            other.x += hit.nx * pad * 0.4;
            other.z += hit.nz * pad * 0.4;
            const oStat = this.resolveStaticCollisions(other.x, other.z, other.halfW + 0.15, true);
            other.x = oStat.x;
            other.z = oStat.z;
            other.group.position.set(other.x, Math.max(0, this.bridgeHeightAt(other.x, other.z)), other.z);
          }
          // Damp speed only along impact direction so vehicle slides cleanly!
          const impactDot = fwdX * hit.nx + fwdZ * hit.nz;
          if (Math.sign(v.speedCur) === Math.sign(impactDot) && Math.abs(impactDot) > 0.2) {
            v.speedCur *= 0.22;
          }
        }
      }

      const finalStat = this.resolveStaticCollisions(v.x, v.z, v.halfW + 0.2, true);
      v.x = finalStat.x;
      v.z = finalStat.z;

      const vyBridge = Math.max(0, this.bridgeHeightAt(v.x, v.z));
      const targetRoll =
        steerIn *
        Math.min(1, Math.abs(v.speedCur) / 14) *
        (v.kind === 'bike' ? 0.28 : v.kind === 'rickshaw' ? 0.085 : v.kind === 'cng' ? 0.055 : 0.032);
      this.camRoll = THREE.MathUtils.lerp(this.camRoll, targetRoll, Math.min(1, dt * (v.kind === 'bike' ? 9.5 : 8)));
      v.group.position.set(v.x, vyBridge, v.z);
      v.group.rotation.set(0, v.yaw, this.camRoll);
      this.animateVehicleRig(v, v.speedCur, -steerIn * 0.46, dt);

      this.px = v.x;
      this.pz = v.z;
      this.py = vyBridge;
      this.facingYaw = v.yaw;
      this.speedKmh = Math.round(Math.abs(v.speedCur) * 3.6);
      this.audio.updateVehicleSound(v.kind, this.speedKmh, gas > 0.08, brake > 0.08 || handbrake, dt);
      this.nearbyActor = null;
      moving = Math.abs(v.speedCur) > 0.5;

      // GTA 5 dynamic chase FOV & 1.8s manual look grace period before auto-centering behind car
      const baseFov = this.camera.aspect < 0.82 ? 68 : 56;
      const targetFov = baseFov + Math.min(10, (this.speedKmh / 90) * 10);
      if (Math.abs(this.camera.fov - targetFov) > 0.05) {
        this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, dt * 4));
        this.camera.updateProjectionMatrix();
      }

      if (this.lookPointerId === null && this.worldTime - this.lastLookTime > 1.8 && Math.abs(v.speedCur) > 0.7) {
        let diff = v.yaw - this.camYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.camYaw += diff * Math.min(1, dt * 3.4);
      }

      if (this.cameraMode === 'FIRST_PERSON') {
        const eyeY = vyBridge + (v.kind === 'bus' ? 2.42 : v.kind === 'bike' ? 1.56 : 1.72);
        const fwdOff = v.kind === 'bus' ? 3.25 : v.kind === 'bike' ? 0.28 : 0.3;
        this.camera.position.set(v.x + fwdX * fwdOff, eyeY, v.z + fwdZ * fwdOff);
        this.camera.lookAt(v.x - Math.sin(this.camYaw) * 12, eyeY - Math.sin(this.camPitch) * 3, v.z - Math.cos(this.camYaw) * 12);
      } else {
        const dist = v.kind === 'bus' ? 14.5 : v.kind === 'bike' ? 6.4 : 9.4;
        const hOff = v.kind === 'bus' ? 3.2 : v.kind === 'bike' ? 1.75 : 2.1;
        const lookY = vyBridge + (v.kind === 'bus' ? 2.0 : v.kind === 'bike' ? 1.15 : 1.25);
        const rawCx = v.x + Math.sin(this.camYaw) * Math.cos(this.camPitch) * dist;
        const cy = vyBridge + hOff + Math.sin(this.camPitch) * dist;
        const rawCz = v.z + Math.cos(this.camYaw) * Math.cos(this.camPitch) * dist;
        const safeCam = this.pullCameraClearOfBuildings(v.x, v.z, rawCx, rawCz);
        this.camera.position.set(safeCam.x, Math.max(1.4, cy), safeCam.z);
        this.camera.lookAt(v.x, lookY, v.z);
      }
      this.audio.tickFootstep(dt, false, false);
    } else {
      this.speedKmh = 0;
      const baseFov = this.camera.aspect < 0.82 ? 68 : 56;
      if (Math.abs(this.camera.fov - baseFov) > 0.05) {
        this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, baseFov, Math.min(1, dt * 5));
        this.camera.updateProjectionMatrix();
      }
      const moveSpeed = this.isSprinting ? 13.5 : 6.8;
      moving = mag > 0.08;

      if (moving) {
        const forwardX = -Math.sin(this.camYaw);
        const forwardZ = -Math.cos(this.camYaw);
        const rightX = Math.cos(this.camYaw);
        const rightZ = -Math.sin(this.camYaw);

        const wx = rightX * inX - forwardX * inZ;
        const wz = rightZ * inX - forwardZ * inZ;

        const stat = this.resolveStaticCollisions(this.px + wx * moveSpeed * dt, this.pz + wz * moveSpeed * dt, 0.42);
        const veh = this.resolveVehicleCollisions(stat.x, stat.z, 0.42, null);
        const ped = this.resolvePedestrianCollisions(veh.x, veh.z, 0.42);
        this.px = ped.x;
        this.pz = ped.z;

        const targetYaw = Math.atan2(-wx, -wz);
        let diff = targetYaw - this.facingYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.facingYaw += diff * Math.min(1, dt * 11);

        this.walkCycle += dt * (this.isSprinting ? 13.5 : 9.0);
      } else {
        const veh = this.resolveVehicleCollisions(this.px, this.pz, 0.42, null);
        const ped = this.resolvePedestrianCollisions(veh.x, veh.z, 0.42);
        const stat = this.resolveStaticCollisions(ped.x, ped.z, 0.42);
        this.px = stat.x;
        this.pz = stat.z;
      }

      const groundY = this.surfaceHeightAt(this.px, this.pz);
      if (!this.isGrounded || this.py > groundY + 0.05) {
        this.vy -= 20 * dt;
        this.py += this.vy * dt;
        if (this.py <= groundY) {
          this.py = groundY;
          this.vy = 0;
          this.isGrounded = true;
        }
      } else {
        this.py = THREE.MathUtils.lerp(this.py, groundY, Math.min(1, dt * 18));
      }

      this.player.group.visible = this.cameraMode === 'THIRD_PERSON';
      this.player.group.position.set(this.px, this.py, this.pz);
      this.player.body.rotation.y = this.facingYaw;
      this.player.body.position.y = moving
        ? Math.abs(Math.sin(this.walkCycle)) * (this.isSprinting ? 0.08 : 0.04)
        : Math.sin(this.worldTime * 2.2) * 0.015;
      const swing = moving ? Math.sin(this.walkCycle) * (this.isSprinting ? 0.85 : 0.52) : 0;
      this.player.leftLeg.rotation.x = swing;
      this.player.rightLeg.rotation.x = -swing;
      this.player.leftArm.rotation.x = -swing * 0.8;
      this.player.rightArm.rotation.x = swing * 0.8;

      this.audio.tickFootstep(dt, moving && this.isGrounded, this.isSprinting);

      let closest: VehicleActor | null = null;
      let bestDist = 5.2;
      for (const v of this.vehicles) {
        const d = Math.hypot(this.px - v.x, this.pz - v.z) - (v.kind === 'bus' ? 1.8 : 0);
        if (d < bestDist) {
          bestDist = d;
          closest = v;
        }
      }
      this.nearbyActor = closest;

      if (this.cameraMode === 'FIRST_PERSON') {
        this.camera.position.set(this.px, this.py + 1.66, this.pz);
        this.camera.lookAt(
          this.px - Math.sin(this.camYaw) * Math.cos(this.camPitch),
          this.py + 1.66 - Math.sin(this.camPitch),
          this.pz - Math.cos(this.camYaw) * Math.cos(this.camPitch)
        );
      } else {
        const camDist = this.camera.aspect < 0.82 ? 8.6 : 7.0;
        const rawCx = this.px + Math.sin(this.camYaw) * Math.cos(this.camPitch) * camDist;
        const cy = this.py + 1.8 + Math.sin(this.camPitch) * camDist;
        const rawCz = this.pz + Math.cos(this.camYaw) * Math.cos(this.camPitch) * camDist;
        const safeCam = this.pullCameraClearOfBuildings(this.px, this.pz, rawCx, rawCz);
        this.camera.position.set(safeCam.x, Math.max(1.2, cy), safeCam.z);
        this.camera.lookAt(this.px, this.py + 1.4, this.pz);
      }
    }

    this.sunLight.target.position.set(this.px, 0, this.pz);
    this.sunLight.position.copy(this.sunDir).multiplyScalar(95).add(this.sunLight.target.position);

    if (this.motionBlurPass) {
      const yawVel = Math.min(1, (Math.abs(this.camYaw - this.prevCamYaw) / Math.max(0.01, dt)) * 0.16);
      const speedBlur = this.drivingActor
        ? Math.min(0.012, (this.speedKmh / 75) * 0.01)
        : moving && this.isSprinting
          ? 0.0075
          : 0;
      const targetBlur = Math.min(0.015, speedBlur + yawVel * 0.006);
      const nextBlur = THREE.MathUtils.lerp(
        this.motionBlurPass.uniforms.uBlurAmount.value,
        targetBlur,
        Math.min(1, dt * 8)
      );
      this.motionBlurPass.uniforms.uBlurAmount.value = nextBlur;
      this.motionBlurPass.uniforms.uBlurDir.value.set((this.camYaw - this.prevCamYaw) * 0.55, 0);
      this.motionBlurPass.enabled = nextBlur > 0.0022;
    }
    this.prevCamYaw = this.camYaw;

    this.checkExploration(dt);
    this.updateShoutBubbleProjection();

    // Emit live minimap position smoothly at ~5Hz (saves React SVG re-renders on mobile!)
    this.minimapEmitTimer += dt;
    if (this.minimapEmitTimer >= 0.2 || this.currentShoutBubble !== null) {
      this.minimapEmitTimer = 0;
      this.emitHud(true);
    } else {
      this.emitHud(false);
    }
  }

  private updateLivingCity(dt: number): void {
    for (const v of this.vehicles) {
      if (v === this.drivingActor || v.mode === 'parked') continue;

      const fwdX = -Math.sin(v.yaw);
      const fwdZ = -Math.cos(v.yaw);
      const rightX = Math.cos(v.yaw);
      const rightZ = -Math.sin(v.yaw);

      // 1. Check forward braking for on-foot/driving player
      let blocked = false;
      if (this.state === 'PLAYING') {
        const toPX = this.px - v.x;
        const toPZ = this.pz - v.z;
        const ahead = toPX * fwdX + toPZ * fwdZ;
        const lat = Math.abs(toPX * rightX + toPZ * rightZ);
        if (ahead > 0 && ahead < v.halfL + 4.2 && lat < v.halfW + 1.2) {
          blocked = true;
        }
      }

      // 2. Check forward braking for ANY other vehicle ahead (AI, parked, or player!)
      if (!blocked) {
        for (const o of this.vehicles) {
          if (o === v) continue;
          const dx = o.x - v.x;
          const dz = o.z - v.z;
          const ahead = dx * fwdX + dz * fwdZ;
          if (ahead <= 0 || ahead > v.halfL + o.halfL + 3.6) continue;
          const lat = Math.abs(dx * rightX + dz * rightZ);
          if (lat < v.halfW + o.halfW + 0.55) {
            blocked = true;
            break;
          }
        }
      }

      // 3. Check forward braking for any pedestrian crossing ahead
      if (!blocked) {
        for (let i = 0; i < this.pedStates.length; i++) {
          const ps = this.pedStates[i];
          const dx = ps.x - v.x;
          const dz = ps.z - v.z;
          const ahead = dx * fwdX + dz * fwdZ;
          if (ahead > 0 && ahead < v.halfL + 2.8) {
            const lat = Math.abs(dx * rightX + dz * rightZ);
            if (lat < v.halfW + 0.65) {
              blocked = true;
              break;
            }
          }
        }
      }

      const paceScale = blocked ? 0.0 : 1.0;

      if (v.mode === 'ring') {
        v.angle += v.baseSpeed * paceScale * dt;
        v.x = Math.cos(v.angle) * v.radius;
        v.z = Math.sin(v.angle) * v.radius;
        v.yaw = Math.PI - v.angle;
        v.group.position.set(v.x, 0, v.z);
        v.group.rotation.y = v.yaw;
        this.animateVehicleRig(v, v.baseSpeed * v.radius * paceScale, -0.18, dt);
      } else if (v.mode === 'avenue') {
        const maxD = this.avenueSafeMaxDist(v.avenueIndex) - 3;
        v.dist += v.baseSpeed * v.dir * paceScale * dt;
        if (v.dist > maxD) v.dir = -1;
        if (v.dist < 36) v.dir = 1;
        const a = (v.avenueIndex * Math.PI * 2) / AVENUE_COUNT;
        const laneOff = v.dir * 3.1;
        v.x = Math.cos(a) * v.dist - Math.sin(a) * laneOff;
        v.z = Math.sin(a) * v.dist + Math.cos(a) * laneOff;
        v.yaw = Math.atan2(-Math.cos(a) * v.dir, -Math.sin(a) * v.dir);
        v.group.position.set(v.x, 0, v.z);
        v.group.rotation.y = v.yaw;
        this.animateVehicleRig(v, v.baseSpeed * paceScale, 0, dt);
      } else if (v.mode === 'bridge_ew') {
        v.dist += v.baseSpeed * v.dir * paceScale * dt;
        if (v.dist > 248) v.dir = -1;
        if (v.dist < 40) v.dir = 1;
        v.x = v.dist;
        v.z = v.roadCoord + v.dir * 2.55;
        v.yaw = v.dir > 0 ? -Math.PI / 2 : Math.PI / 2;
        const y = Math.max(0, this.bridgeHeightAt(v.x, v.z));
        v.group.position.set(v.x, y, v.z);
        v.group.rotation.y = v.yaw;
        this.animateVehicleRig(v, v.baseSpeed * paceScale, 0, dt);
      } else if (v.mode === 'east_ns') {
        v.dist += v.baseSpeed * v.dir * paceScale * dt;
        if (v.dist > 192) v.dir = -1;
        if (v.dist < -192) v.dir = 1;
        v.x = v.roadCoord - v.dir * 3.0;
        v.z = v.dist;
        v.yaw = v.dir > 0 ? Math.PI : 0;
        v.group.position.set(v.x, 0, v.z);
        v.group.rotation.y = v.yaw;
        this.animateVehicleRig(v, v.baseSpeed * paceScale, 0, dt);
      } else if (v.mode === 'east_ew') {
        v.dist += v.baseSpeed * v.dir * paceScale * dt;
        if (v.dist > 248) v.dir = -1;
        if (v.dist < 108) v.dir = 1;
        v.x = v.dist;
        v.z = v.roadCoord + v.dir * 2.9;
        v.yaw = v.dir > 0 ? -Math.PI / 2 : Math.PI / 2;
        v.group.position.set(v.x, 0, v.z);
        v.group.rotation.y = v.yaw;
        this.animateVehicleRig(v, v.baseSpeed * paceScale, 0, dt);
      }
    }

    // Global 2-iteration SAT vehicle-vs-vehicle solid solver: ZERO cars overlapping cars ever!
    for (let iter = 0; iter < 2; iter++) {
      for (let i = 0; i < this.vehicles.length; i++) {
        const a = this.vehicles[i];
        for (let j = i + 1; j < this.vehicles.length; j++) {
          const b = this.vehicles[j];
          const hit = this.testVehicleOBB(a, b);
          if (!hit) continue;
          const pad = hit.depth + 0.03;
          const aStatic = a.mode === 'parked' || a === this.drivingActor;
          const bStatic = b.mode === 'parked' || b === this.drivingActor;
          if (aStatic && !bStatic) {
            b.x += hit.nx * pad;
            b.z += hit.nz * pad;
          } else if (bStatic && !aStatic) {
            a.x -= hit.nx * pad;
            a.z -= hit.nz * pad;
          } else {
            a.x -= hit.nx * pad * 0.5;
            a.z -= hit.nz * pad * 0.5;
            b.x += hit.nx * pad * 0.5;
            b.z += hit.nz * pad * 0.5;
          }
        }
      }
    }
    for (const v of this.vehicles) {
      if (v === this.drivingActor) continue;
      const st = this.resolveStaticCollisions(v.x, v.z, v.halfW + 0.15, true);
      v.x = st.x;
      v.z = st.z;
      v.group.position.set(v.x, Math.max(0, this.bridgeHeightAt(v.x, v.z)), v.z);
    }

    // Compute base pedestrian positions (avenue lane shifted inward to 7.05m so clear of planters at 9.0m!)
    const decay = Math.max(0, 1 - dt * 3.5);
    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];
      const st = this.pedStates[i];
      p.phase += dt * 7.2;
      const swing = Math.sin(p.phase) * 0.52;
      p.leftLeg.rotation.x = swing;
      p.rightLeg.rotation.x = -swing;
      p.leftArm.rotation.x = -swing * 0.65;
      p.rightArm.rotation.x = swing * 0.65;

      st.sepX *= decay;
      st.sepZ *= decay;

      let bx = 0;
      let bz = 0;
      let by = 0.08;
      if (p.mode === 'ring') {
        p.angle += p.speed * p.dir * dt;
        bx = Math.cos(p.angle) * p.radius;
        bz = Math.sin(p.angle) * p.radius;
        by = 0.08;
        p.group.rotation.y = p.dir > 0 ? Math.PI - p.angle : -p.angle;
      } else if (p.mode === 'street') {
        const maxD = this.avenueSafeMaxDist(p.streetIndex) - 3;
        p.dist += p.speed * p.dir * dt;
        if (p.dist > maxD) p.dir = -1;
        if (p.dist < 33) p.dir = 1;
        const a = (p.streetIndex * Math.PI * 2) / AVENUE_COUNT;
        bx = Math.cos(a) * p.dist - Math.sin(a) * (p.side * 7.05);
        bz = Math.sin(a) * p.dist + Math.cos(a) * (p.side * 7.05);
        by = 0.28;
        p.group.rotation.y = Math.atan2(-Math.cos(a) * p.dir, -Math.sin(a) * p.dir);
      } else if (p.mode === 'east_ns') {
        p.dist += p.speed * p.dir * dt;
        if (p.dist > 192) p.dir = -1;
        if (p.dist < -192) p.dir = 1;
        bx = p.streetIndex + p.side * 7.4;
        bz = p.dist;
        by = 0.28;
        p.group.rotation.y = p.dir > 0 ? Math.PI : 0;
      } else {
        p.dist += p.speed * p.dir * dt;
        if (p.dist > RIVER_CENTER_X + 18) p.dir = -1;
        if (p.dist < RIVER_CENTER_X - 18) p.dir = 1;
        bx = p.dist;
        bz = p.streetIndex + p.side;
        by = 0.72;
        p.group.rotation.y = p.dir > 0 ? -Math.PI / 2 : Math.PI / 2;
      }
      st.x = bx + st.sepX;
      st.z = bz + st.sepZ;
      st.y = by;
    }

    // 2-iteration solid separation: pedestrians vs pedestrians, vs vehicles, vs static world, vs player!
    const pedMinD = 0.96;
    const pedMinDSq = pedMinD * pedMinD;
    for (let iter = 0; iter < 2; iter++) {
      for (let i = 0; i < this.pedStates.length; i++) {
        const a = this.pedStates[i];
        for (let j = i + 1; j < this.pedStates.length; j++) {
          const b = this.pedStates[j];
          if (Math.abs(a.y - b.y) > 0.35) continue;
          const dx = b.x - a.x;
          const dz = b.z - a.z;
          const dSq = dx * dx + dz * dz;
          if (dSq < pedMinDSq) {
            const d = Math.sqrt(dSq) || 0.001;
            const push = (pedMinD - d) * 0.52;
            const nx = dx / d;
            const nz = dz / d;
            a.x -= nx * push;
            a.z -= nz * push;
            a.sepX -= nx * push;
            a.sepZ -= nz * push;
            b.x += nx * push;
            b.z += nz * push;
            b.sepX += nx * push;
            b.sepZ += nz * push;
          }
        }
      }
    }

    for (let i = 0; i < this.pedestrians.length; i++) {
      const st = this.pedStates[i];
      // Keep pedestrians strictly out of ALL vehicles, planters, lamps, walls & rivers!
      const vRes = this.resolveVehicleCollisions(st.x, st.z, 0.52, null);
      const sRes = this.resolveStaticCollisions(vRes.x, vRes.z, 0.48, false);
      st.x = sRes.x;
      st.z = sRes.z;

      if (!this.drivingActor && this.state === 'PLAYING') {
        const dx = st.x - this.px;
        const dz = st.z - this.pz;
        const dSq = dx * dx + dz * dz;
        if (dSq < 0.88 * 0.88) {
          const d = Math.sqrt(dSq) || 0.001;
          st.x = this.px + (dx / d) * 0.88;
          st.z = this.pz + (dz / d) * 0.88;
        }
      }

      const mag = Math.hypot(st.sepX, st.sepZ);
      if (mag > 1.2) {
        st.sepX = (st.sepX / mag) * 1.2;
        st.sepZ = (st.sepZ / mag) * 1.2;
      }
      this.pedestrians[i].group.position.set(st.x, st.y, st.z);
    }

    // Boats bob, pitch, roll on real rolling river waves & boatmen row their oars!
    for (const b of this.boats) {
      b.phase += dt * 2.2;
      b.z += b.speed * b.dir * dt;
      if (b.z > 210) b.z = -210;
      if (b.z < -210) b.z = 210;

      const localX = b.x - RIVER_CENTER_X;
      const wh = sampleRiverWaveHeight(localX, b.z, this.worldTime);
      const whFront = sampleRiverWaveHeight(localX, b.z + b.dir * 2.4, this.worldTime);
      const whSide = sampleRiverWaveHeight(localX + 1.0, b.z, this.worldTime);
      const pitch = (whFront - wh) * 0.25;
      const roll = (whSide - wh) * 0.35;

      b.group.position.set(b.x, -0.52 + wh + 0.08, b.z);
      b.group.rotation.set(pitch, b.dir > 0 ? Math.PI : 0, roll);
      // Gentle rhythmic rowing motion (বৈঠা চালানো!)
      b.oar.rotation.x = Math.sin(b.phase) * 0.42;
      b.oar.rotation.z = Math.cos(b.phase) * 0.16;
    }

    for (const st of this.stars) {
      if (st.collected) continue;
      st.phase += dt * 3.0;
      st.mesh.position.y = 1.5 + Math.sin(st.phase) * 0.28;
      st.mesh.rotation.y += dt * 2.2;
    }
  }

  private checkExploration(dt: number): void {
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.discoveryBanner = null;
    }

    let nearest: string | null = null;
    for (const lm of LANDMARKS) {
      const dist = Math.hypot(this.px - lm.x, this.pz - lm.z);
      if (dist < lm.radius) {
        nearest = lm.nameBn;
        if (!this.discoveredIds.has(lm.id)) {
          this.discoveredIds.add(lm.id);
          this.discoveryBanner = {
            id: this.bannerSeq++,
            title: lm.nameBn,
            subtitle: `${lm.hintBn} · আবিষ্কৃত ${this.discoveredIds.size}/${LANDMARKS.length}`,
          };
          this.bannerTimer = 3.0;
          this.audio.playLandmarkDiscovered();
          saveProgress({
            discoveredIds: Array.from(this.discoveredIds),
            starsCollected: this.starsCollected,
            muted: this.audio.isMuted(),
            timeOfDay: this.timeOfDay,
          });
        }
      }
    }
    this.nearbyLandmark = nearest;

    const pickupR = this.drivingActor ? 3.5 : 2.2;
    for (const st of this.stars) {
      if (st.collected) continue;
      if (Math.hypot(this.px - st.x, this.pz - st.z) < pickupR) {
        st.collected = true;
        st.mesh.visible = false;
        this.starsCollected += 1;
        this.audio.playStar();
        saveProgress({
          discoveredIds: Array.from(this.discoveredIds),
          starsCollected: this.starsCollected,
          muted: this.audio.isMuted(),
          timeOfDay: this.timeOfDay,
        });
      }
    }
  }

  private emitHud(force: boolean): void {
    const nearK = this.nearbyActor?.kind ?? '';
    const drvK = this.drivingActor?.kind ?? '';
    const sb = this.currentShoutBubble;
    const key = `${this.state}|${this.timeOfDay}|${this.cameraMode}|${this.discoveredIds.size}|${this.starsCollected}|${this.nearbyLandmark ?? ''}|${this.discoveryBanner?.id ?? 0}|${sb ? `${sb.x},${sb.y}` : ''}|${this.audio.isMuted() ? 1 : 0}|${this.isSprinting ? 1 : 0}|${nearK}|${drvK}|${this.speedKmh}|${this.webglError ? 1 : 0}`;
    if (!force && key === this.lastHudKey) return;
    this.lastHudKey = key;

    this.onHudChange({
      state: this.state,
      timeOfDay: this.timeOfDay,
      cameraMode: this.cameraMode,
      discoveredIds: Array.from(this.discoveredIds),
      totalLandmarks: LANDMARKS.length,
      starsCollected: this.starsCollected,
      totalStars: TOTAL_STARS,
      nearbyLandmark: this.nearbyLandmark,
      discoveryBanner: this.discoveryBanner,
      shoutBubble: sb,
      muted: this.audio.isMuted(),
      isSprinting: this.isSprinting,
      nearbyVehicle: this.nearbyActor?.kind ?? null,
      drivingVehicle: this.drivingActor?.kind ?? null,
      speedKmh: this.speedKmh,
      playerX: this.px,
      playerZ: this.pz,
      playerYaw: this.facingYaw,
      vehicleDots: this.vehicles.map((v) => ({ x: v.x, z: v.z, kind: v.kind })),
      fpsMode: this.isSoftwareGl ? 'compat' : 'full',
      webglError: this.webglError,
    });
  }

  public destroy(): void {
    this.disposed = true;
    this.cancelLoop();
    this.unbindEvents();
    this.audio.destroy();

    if (this.scene) {
      this.scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material?.dispose();
          }
        }
      });
    }
    this.pbrSets.forEach((s) => {
      s.map.dispose();
      s.normalMap.dispose();
      s.roughnessMap.dispose();
      s.aoMap.dispose();
    });
    this.extraTextures.forEach((t) => t.dispose());
    this.composer?.dispose();
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer.domElement.parentNode?.removeChild(this.renderer.domElement);
    }
  }
}
