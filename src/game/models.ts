import * as THREE from 'three';

export interface TreeMaterialAssets {
  barkMat: THREE.MeshStandardMaterial;
  foliageMat: THREE.MeshStandardMaterial;
  leafCardMat: THREE.MeshStandardMaterial;
}

export interface BoatMaterialAssets {
  woodMat: THREE.MeshStandardMaterial;
  bambooMat: THREE.MeshStandardMaterial;
}

export interface CNGMaterialAssets {
  meshTex: THREE.CanvasTexture;
  rearMeshTex: THREE.CanvasTexture;
  canvasTex: THREE.CanvasTexture;
  badgeTex: THREE.CanvasTexture;
  plateWhiteTex: THREE.CanvasTexture;
  plateGreenTex: THREE.CanvasTexture;
  sideStencilTex: THREE.CanvasTexture;
}

export interface RickshawMaterialAssets {
  hoodTex: THREE.CanvasTexture;
  artTex: THREE.CanvasTexture;
}

export interface HinoBusMaterialAssets {
  sideLeftTex: THREE.CanvasTexture;
  sideRightTex: THREE.CanvasTexture;
  bannerTex: THREE.CanvasTexture;
  rearLogoTex: THREE.CanvasTexture;
  pinwheelTex: THREE.CanvasTexture;
  friezeTex: THREE.CanvasTexture;
}

export interface VehicleRig {
  group: THREE.Group;
  driverGroup?: THREE.Group;
  frontSteer: THREE.Group[];
  spinWheels: THREE.Object3D[];
  wheelRadius: number;
  crank?: THREE.Group;
  leftLeg?: THREE.Group;
  rightLeg?: THREE.Group;
  leftArm?: THREE.Group;
  rightArm?: THREE.Group;
}

/**
 * Injects warm backlit Subsurface Scattering (SSS) wrap-lighting into a
 * MeshStandardMaterial via onBeforeCompile so golden-hour sunlight glows
 * through tree canopies, leaves, and colorful street umbrellas.
 */
export function applySubsurfaceScattering(
  mat: THREE.MeshStandardMaterial,
  sunDir: THREE.Vector3,
  scatterColorHex: number,
  strength = 0.55
): THREE.MeshStandardMaterial {
  const sColor = new THREE.Color(scatterColorHex);
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSssSunDir = { value: sunDir };
    shader.uniforms.uSssColor = { value: sColor };
    shader.uniforms.uSssStrength = { value: strength };

    shader.fragmentShader =
      `
      uniform vec3 uSssSunDir;
      uniform vec3 uSssColor;
      uniform float uSssStrength;
      ` + shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      {
        vec3 viewDirW = normalize(vViewPosition);
        vec3 sunDirV = normalize((viewMatrix * vec4(uSssSunDir, 0.0)).xyz);
        float backScatter = pow(clamp(dot(-viewDirW, sunDirV), 0.0, 1.0), 2.5);
        float rimWrap = pow(clamp(1.0 - abs(dot(normal, viewDirW)), 0.0, 1.0), 1.8) * 0.4;
        outgoingLight += uSssColor * (backScatter + rimWrap) * uSssStrength;
      }
      #include <opaque_fragment>
      `
    );
  };
  return mat;
}

export function createContactShadow(w: number, l: number, tex: THREE.CanvasTexture, opacity = 0.72): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(w, l);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    opacity,
  });
  const m = new THREE.Mesh(geo, mat);
  m.position.y = 0.035;
  return m;
}

export interface PlayerRig {
  group: THREE.Group;
  body: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
}

/**
 * Anatomically rounded, sculpted 3D hero character (no boxy Minecraft shapes!).
 * Features capsule limbs, rounded shoulders/hips, collar, belt, backpack with straps,
 * sculpted head, layered hair, ears, eyes, eyebrows, and rounded sneakers.
 */
export function createPlayerCharacter(shadowTex: THREE.CanvasTexture): PlayerRig {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  group.add(createContactShadow(1.18, 1.18, shadowTex, 0.72));

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xbd815a, roughness: 0.62 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0xd97324, roughness: 0.74 });
  const collarMat = new THREE.MeshStandardMaterial({ color: 0xf4e8d2, roughness: 0.8 });
  const pantMat = new THREE.MeshStandardMaterial({ color: 0x223244, roughness: 0.84 });
  const beltMat = new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.6 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x171311, roughness: 0.78 });
  const bagMat = new THREE.MeshStandardMaterial({ color: 0x1a5a56, roughness: 0.68 });
  const strapMat = new THREE.MeshStandardMaterial({ color: 0x133836, roughness: 0.75 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x272320, roughness: 0.66 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0xebe6dc, roughness: 0.82 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x141210, roughness: 0.25 });

  // Sculpted rounded pelvis / hips
  const hips = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.2, 0.16, 14), pantMat);
  hips.position.y = 0.87;
  hips.scale.set(1.12, 1, 0.82);
  hips.castShadow = true;
  body.add(hips);

  // Leather belt & brass buckle
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.195, 0.055, 14), beltMat);
  belt.position.y = 0.94;
  belt.scale.set(1.13, 1, 0.84);
  body.add(belt);

  // Sculpted rounded torso (tapered chest + capsule fullness)
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.34, 8, 16), shirtMat);
  torso.position.y = 1.24;
  torso.scale.set(1.18, 1.0, 0.76);
  torso.castShadow = true;
  body.add(torso);

  // Shoulder yoke curve for natural athletic silhouette
  const shoulders = new THREE.Mesh(new THREE.CapsuleGeometry(0.125, 0.3, 6, 12), shirtMat);
  shoulders.rotation.z = Math.PI / 2;
  shoulders.position.y = 1.44;
  shoulders.scale.set(1, 1, 0.88);
  shoulders.castShadow = true;
  body.add(shoulders);

  // Shirt collar
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.025, 8, 16), collarMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 1.54, 0.01);
  body.add(collar);

  // Rounded neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.085, 0.16, 12), skinMat);
  neck.position.set(0, 1.58, 0.0);
  neck.castShadow = true;
  body.add(neck);

  // Curved oval Head + Ears + Face details
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 18, 16), skinMat);
  head.position.set(0, 1.77, -0.01);
  head.scale.set(0.94, 1.08, 0.98);
  head.castShadow = true;
  body.add(head);

  // Layered styled hair dome
  const hairTop = new THREE.Mesh(
    new THREE.SphereGeometry(0.198, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat
  );
  hairTop.position.set(0, 1.81, 0.01);
  hairTop.scale.set(0.96, 1.02, 1.02);
  hairTop.rotation.x = -0.18;
  body.add(hairTop);

  // Back hair taper
  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), hairMat);
  hairBack.position.set(0, 1.75, 0.08);
  hairBack.scale.set(1.04, 0.92, 0.72);
  body.add(hairBack);

  // Ears
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), skinMat);
    ear.position.set(side * 0.175, 1.76, 0.0);
    ear.scale.set(0.55, 1, 0.75);
    body.add(ear);
  }

  // Front face eyes & nose (character faces -Z!)
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), eyeMat);
    eye.position.set(side * 0.062, 1.78, -0.178);
    body.add(eye);
  }
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), skinMat);
  nose.position.set(0, 1.745, -0.192);
  nose.scale.set(0.85, 1, 1.1);
  body.add(nose);

  // Rounded traveler backpack with pocket & straps
  const bagMain = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.24, 8, 12), bagMat);
  bagMain.position.set(0, 1.25, 0.22);
  bagMain.scale.set(1.18, 1.0, 0.62);
  bagMain.castShadow = true;
  body.add(bagMain);

  const bagPocket = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.14, 6, 10), strapMat);
  bagPocket.position.set(0, 1.16, 0.29);
  bagPocket.scale.set(1.25, 0.85, 0.5);
  body.add(bagPocket);

  for (const side of [-1, 1]) {
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.022, 6, 16, Math.PI * 1.1), strapMat);
    strap.position.set(side * 0.14, 1.38, 0.02);
    strap.rotation.y = Math.PI / 2;
    strap.rotation.z = -0.35;
    body.add(strap);
  }

  // Sculpted rounded legs with tapered thighs, calves, and sneakers
  const makeLeg = () => {
    const pivot = new THREE.Group();
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.28, 6, 12), pantMat);
    thigh.position.y = -0.22;
    thigh.castShadow = true;
    pivot.add(thigh);

    const calf = new THREE.Mesh(new THREE.CapsuleGeometry(0.078, 0.28, 6, 12), pantMat);
    calf.position.y = -0.56;
    calf.castShadow = true;
    pivot.add(calf);

    // Rounded sneaker + white sole
    const shoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.13, 6, 10), shoeMat);
    shoe.rotation.x = Math.PI / 2;
    shoe.position.set(0, -0.78, -0.045);
    shoe.scale.set(1.05, 1.0, 0.72);
    shoe.castShadow = true;
    pivot.add(shoe);

    const sole = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.078, 0.035, 12), soleMat);
    sole.position.set(0, -0.825, -0.04);
    sole.scale.set(1.0, 1.0, 1.6);
    pivot.add(sole);

    return pivot;
  };

  const leftLeg = makeLeg();
  leftLeg.position.set(-0.115, 0.85, 0);
  const rightLeg = makeLeg();
  rightLeg.position.set(0.115, 0.85, 0);
  body.add(leftLeg, rightLeg);

  // Sculpted rounded arms with sleeve, forearm & rounded hand
  const makeArm = () => {
    const pivot = new THREE.Group();
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.2, 6, 10), shirtMat);
    upper.position.y = -0.14;
    upper.castShadow = true;
    pivot.add(upper);

    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.22, 6, 10), skinMat);
    fore.position.set(0, -0.4, -0.01);
    fore.castShadow = true;
    pivot.add(fore);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), skinMat);
    hand.position.set(0, -0.56, -0.015);
    pivot.add(hand);

    return pivot;
  };

  const leftArm = makeArm();
  leftArm.position.set(-0.285, 1.44, 0);
  const rightArm = makeArm();
  rightArm.position.set(0.285, 1.44, 0);
  body.add(leftArm, rightArm);

  return { group, body, leftLeg, rightLeg, leftArm, rightArm };
}

export interface PedestrianRig {
  group: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  mode: 'ring' | 'street' | 'bridge' | 'east_ns';
  angle: number;
  radius: number;
  speed: number;
  dir: number;
  streetIndex: number;
  dist: number;
  side: number;
  phase: number;
}

/**
 * Rounded, lively Bangladeshi pedestrian with colorful panjabi/shirt/saree tones.
 */
export function createPedestrian(
  seed: number,
  sunDir: THREE.Vector3,
  shadowTex: THREE.CanvasTexture
): {
  group: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
} {
  const g = new THREE.Group();
  g.add(createContactShadow(0.95, 0.95, shadowTex, 0.55));

  const outfits = [0xc94242, 0x2563eb, 0x168a44, 0xd98a1c, 0x7e3af2, 0x0d8a7e, 0xd12c62, 0xebe8e1];
  const color = outfits[Math.floor(Math.abs(Math.sin(seed * 7.3) * 100)) % outfits.length];
  const isLongTunic = Math.sin(seed * 4.1) > 0.25;
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xb67a54, roughness: 0.68 });
  const clothMat = new THREE.MeshStandardMaterial({ color, roughness: 0.78 });
  const pantMat = new THREE.MeshStandardMaterial({ color: 0x2d333d, roughness: 0.88 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x181310, roughness: 0.82 });

  const torso = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.16, isLongTunic ? 0.44 : 0.3, 6, 10),
    clothMat
  );
  torso.position.y = isLongTunic ? 1.08 : 1.15;
  torso.scale.set(1.12, 1, 0.76);
  torso.castShadow = true;
  g.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.165, 12, 12), skinMat);
  head.position.y = 1.62;
  head.scale.set(0.95, 1.06, 0.96);
  head.castShadow = true;
  g.add(head);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.172, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat
  );
  hair.position.set(0, 1.65, 0.01);
  hair.rotation.x = -0.15;
  g.add(hair);

  const makeSimpleLeg = () => {
    const p = new THREE.Group();
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.44, 5, 8), pantMat);
    m.position.y = -0.32;
    m.castShadow = true;
    p.add(m);
    return p;
  };
  const leftLeg = makeSimpleLeg();
  leftLeg.position.set(-0.095, 0.76, 0);
  const rightLeg = makeSimpleLeg();
  rightLeg.position.set(0.095, 0.76, 0);
  g.add(leftLeg, rightLeg);

  const makeSimpleArm = () => {
    const p = new THREE.Group();
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.32, 5, 8), clothMat);
    m.position.y = -0.22;
    p.add(m);
    return p;
  };
  const leftArm = makeSimpleArm();
  leftArm.position.set(-0.23, 1.32, 0);
  const rightArm = makeSimpleArm();
  rightArm.position.set(0.23, 1.32, 0);
  g.add(leftArm, rightArm);

  // Occasional colorful umbrella with warm golden-hour Subsurface Scattering!
  if (Math.sin(seed * 13.7) > 0.65) {
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 1.05, 6),
      new THREE.MeshStandardMaterial({ color: 0x3a3a3a, metalness: 0.6 })
    );
    pole.position.set(0.25, 1.72, 0.04);
    g.add(pole);

    const umbColors = [0xd94848, 0xe8a338, 0x2f6fd6, 0xdb3a7a];
    const umbColor = umbColors[Math.floor(Math.abs(seed * 17)) % umbColors.length];
    const umbMat = applySubsurfaceScattering(
      new THREE.MeshStandardMaterial({ color: umbColor, roughness: 0.6, side: THREE.DoubleSide }),
      sunDir,
      0xffd28a,
      0.58
    );
    const canopy = new THREE.Mesh(new THREE.ConeGeometry(0.86, 0.34, 10, 1, true), umbMat);
    canopy.position.set(0.25, 2.24, 0.04);
    g.add(canopy);
  }

  return { group: g, leftLeg, rightLeg, leftArm, rightArm };
}

/**
 * Iconic Satmatha Central Roundabout Clock/Fountain Spire Monument.
 */
export function createSatmathaMonument(
  signTex: THREE.CanvasTexture,
  treeAssets: TreeMaterialAssets,
  shadowTex: THREE.CanvasTexture
): { group: THREE.Group; lampBulbs: THREE.MeshStandardMaterial[] } {
  const g = new THREE.Group();
  const lampBulbs: THREE.MeshStandardMaterial[] = [];

  const curbMat = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.82 });
  const lawnMat = new THREE.MeshStandardMaterial({ color: 0x356934, roughness: 0.94 });
  const redGranite = new THREE.MeshStandardMaterial({ color: 0x9c2f2f, roughness: 0.45, metalness: 0.15 });
  const creamStone = new THREE.MeshStandardMaterial({ color: 0xe6dfd0, roughness: 0.56 });
  const goldTrim = new THREE.MeshStandardMaterial({ color: 0xe6a82e, roughness: 0.24, metalness: 0.92 });

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(14.5, 14.9, 0.55, 40), curbMat);
  plinth.position.y = 0.27;
  plinth.receiveShadow = true;
  g.add(plinth);

  const lawn = new THREE.Mesh(new THREE.CylinderGeometry(13.6, 13.6, 0.58, 40), lawnMat);
  lawn.position.y = 0.29;
  lawn.receiveShadow = true;
  g.add(lawn);

  const base1 = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 7.3, 0.9, 24), creamStone);
  base1.position.y = 0.95;
  base1.receiveShadow = true;
  base1.castShadow = true;
  g.add(base1);

  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x168599,
    roughness: 0.08,
    metalness: 0.25,
    clearcoat: 1.0,
  });
  const pool = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.6, 0.96, 24), waterMat);
  pool.position.y = 0.98;
  g.add(pool);

  // 7 pillars symbolizing 7 roads!
  const pillarGeo = new THREE.CylinderGeometry(0.32, 0.38, 8.6, 10);
  for (let i = 0; i < 7; i++) {
    const a = (i * Math.PI * 2) / 7;
    const pillar = new THREE.Mesh(pillarGeo, i % 2 === 0 ? creamStone : redGranite);
    pillar.position.set(Math.cos(a) * 2.9, 5.2, Math.sin(a) * 2.9);
    pillar.castShadow = true;
    g.add(pillar);
  }

  const crownRing = new THREE.Mesh(new THREE.TorusGeometry(3.1, 0.42, 12, 28), creamStone);
  crownRing.rotation.x = Math.PI / 2;
  crownRing.position.y = 9.6;
  crownRing.castShadow = true;
  g.add(crownRing);

  const goldenGlobe = new THREE.Mesh(new THREE.SphereGeometry(1.55, 20, 18), goldTrim);
  goldenGlobe.position.y = 11.4;
  goldenGlobe.castShadow = true;
  g.add(goldenGlobe);

  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.32, 4.2, 10), goldTrim);
  spire.position.y = 14.2;
  g.add(spire);

  for (let i = 0; i < 7; i++) {
    const a = (i * Math.PI * 2) / 7 + 0.45;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 3.6, 8), curbMat);
    post.position.set(Math.cos(a) * 11.4, 2.2, Math.sin(a) * 11.4);
    post.castShadow = true;
    g.add(post);

    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xffe4a8,
      emissive: 0xffa838,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 12), bulbMat);
    globe.position.set(Math.cos(a) * 11.4, 4.12, Math.sin(a) * 11.4);
    g.add(globe);
    lampBulbs.push(bulbMat);
  }

  const signMat = new THREE.MeshStandardMaterial({
    map: signTex,
    emissive: 0xffd27a,
    emissiveMap: signTex,
    emissiveIntensity: 0.22,
    roughness: 0.42,
  });
  for (let i = 0; i < 2; i++) {
    const sign = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.4, 0.22), signMat);
    const ang = i * Math.PI;
    sign.position.set(Math.sin(ang) * 7.8, 2.2, Math.cos(ang) * 7.8);
    sign.rotation.y = ang;
    g.add(sign);
  }

  // Lush inner plaza trees (STRICTLY inside the central island!)
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI * 2) / 4 + 0.35;
    const t = createCityTree(i * 4.2 + 1, treeAssets, shadowTex, 0.72);
    t.position.set(Math.cos(a) * 9.0, 0.56, Math.sin(a) * 9.0);
    g.add(t);
  }

  return { group: g, lampBulbs };
}

/**
 * Iconic Bangladeshi Cycle-Rickshaw sculpted from the 2nd 5-view blueprint:
 * bright vermilion-red tubular bicycle frame & mudguards, chrome spoked wheels,
 * scalloped red/gold/emerald-green pleated folding hood with tan fan ribs,
 * plush quilted yellow cushioned seat & pleated valance skirt, hand-painted
 * peacock/lotus rear art board, brown sprung saddle, spinning crankset pedals,
 * pivoting steering fork/handlebar, and FULL sculpted pedaling driver!
 */
export function createRickshaw(
  _hoodColor: number,
  shadowTex: THREE.CanvasTexture,
  assets: RickshawMaterialAssets
): VehicleRig {
  const g = new THREE.Group();
  g.add(createContactShadow(1.62, 3.05, shadowTex, 0.7));

  const frameRedMat = new THREE.MeshStandardMaterial({ color: 0xc93024, metalness: 0.32, roughness: 0.38 });
  const darkRedMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, metalness: 0.25, roughness: 0.45 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1d2024, roughness: 0.9 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.24 });
  const hoodCanvasMat = new THREE.MeshStandardMaterial({
    map: assets.hoodTex,
    roughness: 0.72,
    side: THREE.DoubleSide,
  });
  const hoodRedMat = new THREE.MeshStandardMaterial({ color: 0xd62828, roughness: 0.7, side: THREE.DoubleSide });
  const hoodGreenMat = new THREE.MeshStandardMaterial({ color: 0x1f5e3b, roughness: 0.74, side: THREE.DoubleSide });
  const trimGold = new THREE.MeshStandardMaterial({ color: 0xf0be2e, metalness: 0.3, roughness: 0.44 });
  const bambooRibMat = new THREE.MeshStandardMaterial({ color: 0xd4a36a, roughness: 0.72 });
  const cushionYellowMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.48 });
  const cushionLightMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.52 });
  const saddleMat = new THREE.MeshStandardMaterial({ color: 0x5c3824, roughness: 0.76 });
  const artMat = new THREE.MeshStandardMaterial({ map: assets.artTex, roughness: 0.52 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xb67a54, roughness: 0.68 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.78 });
  const pantMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.86 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x171311, roughness: 0.82 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x241d19, roughness: 0.78 });
  const gripMat = new THREE.MeshStandardMaterial({ color: 0x1e2228, roughness: 0.78 });

  const makeSpokedWheel = (r: number) => {
    const w = new THREE.Group();
    const tireGeo = new THREE.TorusGeometry(r, 0.038, 7, 18);
    tireGeo.rotateY(Math.PI / 2);
    w.add(new THREE.Mesh(tireGeo, tireMat));
    const rimGeo = new THREE.TorusGeometry(r - 0.038, 0.015, 6, 16);
    rimGeo.rotateY(Math.PI / 2);
    w.add(new THREE.Mesh(rimGeo, chromeMat));
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.085, 8), chromeMat);
    hub.rotation.z = Math.PI / 2;
    w.add(hub);
    for (let i = 0; i < 6; i++) {
      const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, r * 1.9, 4), chromeMat);
      sp.rotation.x = (i * Math.PI) / 6;
      w.add(sp);
    }
    return w;
  };

  // Rear left & right wheels + curved red mudguards matching Side & Rear views!
  const wbl = makeSpokedWheel(0.46);
  wbl.position.set(-0.58, 0.48, 0.74);
  const wbr = makeSpokedWheel(0.46);
  wbr.position.set(0.58, 0.48, 0.74);
  g.add(wbl, wbr);

  for (const sx of [-0.58, 0.58]) {
    const rFender = new THREE.Mesh(
      new THREE.CylinderGeometry(0.52, 0.52, 0.14, 14, 1, true, 0, Math.PI),
      frameRedMat
    );
    rFender.rotation.z = Math.PI / 2;
    rFender.position.set(sx, 0.49, 0.74);
    g.add(rFender);
    // Decorative yellow/blue pinstripe hub stay bar
    const axleStay = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.48), frameRedMat);
    axleStay.position.set(sx * 0.86, 0.48, 0.74);
    g.add(axleStay);
  }

  // Pivoting Steering Fork Assembly (front wheel + red fender + chrome fork + swept handlebar + bell!)
  const frontPivot = new THREE.Group();
  frontPivot.position.set(0, 0.88, -0.96);
  g.add(frontPivot);

  const wf = makeSpokedWheel(0.42);
  wf.position.set(0, -0.44, -0.14);
  frontPivot.add(wf);

  const fFender = new THREE.Mesh(
    new THREE.CylinderGeometry(0.47, 0.47, 0.11, 12, 1, true, 0, Math.PI),
    frameRedMat
  );
  fFender.rotation.z = Math.PI / 2;
  fFender.position.set(0, -0.43, -0.14);
  frontPivot.add(fFender);

  for (const fx of [-0.072, 0.072]) {
    const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.019, 0.56, 6), frameRedMat);
    blade.position.set(fx, -0.19, -0.08);
    blade.rotation.x = -0.22;
    frontPivot.add(blade);
  }
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.5, 7), chromeMat);
  stem.position.set(0, 0.21, 0.04);
  stem.rotation.x = -0.2;
  frontPivot.add(stem);

  // Swept-back chrome handlebar with dark grips + brass bell
  const hbar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.74, 7), chromeMat);
  hbar.rotation.z = Math.PI / 2;
  hbar.position.set(0, 0.43, 0.12);
  frontPivot.add(hbar);
  for (const side of [-1, 1]) {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.16, 7), gripMat);
    grip.rotation.z = Math.PI / 2;
    grip.rotation.y = side * -0.28;
    grip.position.set(side * 0.34, 0.42, 0.16);
    frontPivot.add(grip);
  }
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 8), trimGold);
  bell.position.set(0.2, 0.48, 0.12);
  frontPivot.add(bell);

  // Red tubular steel diamond bicycle frame connecting steering head -> saddle -> rear coach!
  const headTube = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.28, 7), frameRedMat);
  headTube.position.set(0, 0.85, -0.92);
  headTube.rotation.x = -0.2;
  g.add(headTube);

  const topTube = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.68, 7), frameRedMat);
  topTube.rotation.x = Math.PI / 2 + 0.1;
  topTube.position.set(0, 0.9, -0.58);
  g.add(topTube);

  const midTube = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.68, 7), frameRedMat);
  midTube.rotation.x = Math.PI / 2 + 0.25;
  midTube.position.set(0, 0.78, -0.58);
  g.add(midTube);

  const downTube = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.82, 7), frameRedMat);
  downTube.rotation.x = 0.82;
  downTube.position.set(0, 0.66, -0.6);
  g.add(downTube);

  const seatTube = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.029, 0.62, 7), frameRedMat);
  seatTube.position.set(0, 0.69, -0.26);
  seatTube.rotation.x = 0.14;
  g.add(seatTube);

  const rearStay = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.86, 7), frameRedMat);
  rearStay.rotation.x = Math.PI / 2;
  rearStay.position.set(0, 0.44, 0.14);
  g.add(rearStay);

  // Diagonal red passenger-tub truss frame bars linking saddle post back to rear chassis
  for (const sy of [0.58, 0.82]) {
    const brace = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.6, 6), frameRedMat);
    brace.rotation.x = Math.PI / 2 + (sy > 0.7 ? -0.3 : 0.22);
    brace.position.set(0, sy, 0.04);
    g.add(brace);
  }

  // Spinning chrome crankset & pedals
  const crank = new THREE.Group();
  crank.position.set(0, 0.42, -0.32);
  const sprocket = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.03, 12), chromeMat);
  sprocket.rotation.z = Math.PI / 2;
  sprocket.position.x = 0.09;
  crank.add(sprocket);
  for (const side of [-1, 1]) {
    const cArm = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.2, 0.035), chromeMat);
    cArm.position.set(side * 0.13, side * 0.08, 0);
    crank.add(cArm);
    const pedal = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.03, 0.08), gripMat);
    pedal.position.set(side * 0.19, side * 0.16, 0);
    crank.add(pedal);
  }
  g.add(crank);

  // Classic brown leather sprung saddle
  const saddle = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.14, 5, 8), saddleMat);
  saddle.rotation.x = Math.PI / 2;
  saddle.scale.set(1.12, 0.65, 1.0);
  saddle.position.set(0, 0.99, -0.24);
  g.add(saddle);

  // ---------- Passenger Coach Tub (Red painted curved sides + Yellow plush seat + Skirt + Art Panel!) ----------
  // Footrest wooden/red lower deck
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.09, 1.12), frameRedMat);
  chassis.position.set(0, 0.46, 0.62);
  chassis.castShadow = true;
  g.add(chassis);

  // Curved vermilion-red side tub body walls
  const seatBox = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.36, 0.86), frameRedMat);
  seatBox.position.set(0, 0.68, 0.78);
  seatBox.castShadow = true;
  g.add(seatBox);

  // Pleated mustard-yellow front valance skirt hanging neatly below seat cushion!
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.22, 0.06), cushionYellowMat);
  skirt.position.set(0, 0.62, 0.34);
  g.add(skirt);
  for (let kx = -0.4; kx <= 0.4; kx += 0.16) {
    const pleat = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, 0.08), trimGold);
    pleat.position.set(kx, 0.62, 0.338);
    g.add(pleat);
  }

  // Lush quilted YELLOW cushioned passenger bench + puffed high backrest + side bolsters!
  const cushion = new THREE.Mesh(new THREE.CapsuleGeometry(0.145, 0.78, 6, 10), cushionYellowMat);
  cushion.rotation.z = Math.PI / 2;
  cushion.position.set(0, 0.88, 0.64);
  g.add(cushion);

  const seatBack = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.46, 0.18), cushionLightMat);
  seatBack.position.set(0, 1.08, 1.06);
  seatBack.rotation.x = -0.14;
  g.add(seatBack);

  const backrestRoll = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.84, 5, 8), cushionYellowMat);
  backrestRoll.rotation.z = Math.PI / 2;
  backrestRoll.position.set(0, 1.29, 1.1);
  g.add(backrestRoll);

  for (const sx of [-0.52, 0.52]) {
    const armrest = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.62), frameRedMat);
    armrest.position.set(sx, 1.0, 0.78);
    g.add(armrest);
    const armPad = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.46, 4, 7), cushionYellowMat);
    armPad.rotation.x = Math.PI / 2;
    armPad.position.set(sx * 0.94, 1.06, 0.76);
    g.add(armPad);
  }

  // Signature Hand-Painted Peacock & Lotus Rear Art Panel (রিকশা আর্ট!)
  const artBoard = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.66, 0.045), artMat);
  artBoard.position.set(0, 0.9, 1.24);
  g.add(artBoard);

  // Ornate gold & red side frame edges flanking rear art panel
  for (const sx of [-0.49, 0.49]) {
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.7, 0.06), darkRedMat);
    edge.position.set(sx, 0.9, 1.23);
    g.add(edge);
  }

  // ---------- Iconic Tall Scalloped RED/GOLD/GREEN Pleated Folding Hood (হুড!) ----------
  // Lofted curved forward-sweeping canopy shell (matches blueprint Side View profile!)
  const archHood = new THREE.Mesh(
    new THREE.CylinderGeometry(0.62, 0.62, 1.18, 16, 1, true, 0, Math.PI),
    hoodCanvasMat
  );
  archHood.rotation.z = Math.PI / 2;
  archHood.rotation.y = Math.PI / 2;
  archHood.position.set(0, 1.56, 0.8);
  archHood.scale.set(1.0, 1.14, 1.02);
  archHood.rotation.x = -0.14;
  archHood.castShadow = true;
  g.add(archHood);

  // Rear arched hood curtain with red & emerald-green sides + golden brocade stripes!
  const backPanel = new THREE.Mesh(new THREE.CircleGeometry(0.62, 16, 0, Math.PI), hoodRedMat);
  backPanel.position.set(0, 1.52, 1.38);
  backPanel.scale.set(1.0, 1.12, 1.0);
  g.add(backPanel);

  // Gold embroidered vertical trim strips flanking the back hood panel
  for (const gx of [-0.34, 0.34]) {
    const gTrim = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.62, 0.025), trimGold);
    gTrim.position.set(gx, 1.66, 1.39);
    g.add(gTrim);
  }
  const backInnerPatch = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.025), hoodGreenMat);
  backInnerPatch.position.set(0, 1.68, 1.39);
  g.add(backInnerPatch);

  // Exposed tan/wooden folding hood fan ribs radiating upward from rear corners (classic Dhaka/Bogura detail!)
  for (const sx of [-0.56, 0.56]) {
    for (let ri = 0; ri < 4; ri++) {
      const ang = -0.5 + ri * 0.34;
      const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.54, 5), bambooRibMat);
      rib.position.set(sx, 1.36 + Math.cos(ang) * 0.14, 0.88 + Math.sin(ang) * 0.16);
      rib.rotation.x = ang;
      g.add(rib);
    }
    // Lower emerald-green canvas wing gusset along side hood
    const sideWing = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.34, 0.72), hoodGreenMat);
    sideWing.position.set(sx * 1.04, 1.5, 0.82);
    sideWing.rotation.z = sx > 0 ? -0.14 : 0.14;
    g.add(sideWing);
    const goldBand = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.055, 0.74), trimGold);
    goldBand.position.set(sx * 1.04, 1.68, 0.82);
    g.add(goldBand);
  }

  // ---------- FULL SCULPTED SEATED RICKSHAW DRIVER (With Face, Arms, Hands, Legs & Feet!) ----------
  const driverGroup = new THREE.Group();
  const dHips = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.16, 5, 8), pantMat);
  dHips.rotation.z = Math.PI / 2;
  dHips.position.set(0, 1.05, -0.25);
  dHips.castShadow = true;
  driverGroup.add(dHips);

  const driverTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.28, 5, 8), shirtMat);
  driverTorso.position.set(0, 1.31, -0.34);
  driverTorso.rotation.x = 0.28;
  driverTorso.castShadow = true;
  driverGroup.add(driverTorso);

  const dNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.068, 0.1, 7), skinMat);
  dNeck.position.set(0, 1.54, -0.4);
  driverGroup.add(dNeck);

  const driverHead = new THREE.Mesh(new THREE.SphereGeometry(0.155, 10, 10), skinMat);
  driverHead.position.set(0, 1.66, -0.43);
  driverHead.scale.set(0.95, 1.06, 0.96);
  driverHead.castShadow = true;
  driverGroup.add(driverHead);

  const driverHair = new THREE.Mesh(
    new THREE.SphereGeometry(0.162, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.55),
    hairMat
  );
  driverHair.position.set(0, 1.69, -0.42);
  driverHair.rotation.x = -0.18;
  driverGroup.add(driverHair);

  const makeDriverLeg = (side: number) => {
    const p = new THREE.Group();
    p.position.set(side * 0.15, 1.02, -0.25);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.26, 4, 7), pantMat);
    thigh.rotation.x = 0.62;
    thigh.position.set(0, -0.14, -0.12);
    p.add(thigh);
    const calf = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.26, 4, 7), pantMat);
    calf.rotation.x = -0.22;
    calf.position.set(0, -0.36, -0.18);
    p.add(calf);
    const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.1, 4, 7), shoeMat);
    foot.rotation.x = Math.PI / 2;
    foot.position.set(0, -0.5, -0.21);
    p.add(foot);
    return p;
  };
  const leftLeg = makeDriverLeg(-1);
  const rightLeg = makeDriverLeg(1);
  driverGroup.add(leftLeg, rightLeg);

  const makeDriverArm = (side: number) => {
    const p = new THREE.Group();
    p.position.set(side * 0.21, 1.44, -0.36);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.2, 4, 7), shirtMat);
    upper.rotation.x = 0.92;
    upper.rotation.z = side * -0.18;
    upper.position.set(side * 0.04, -0.05, -0.15);
    p.add(upper);
    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.22, 4, 7), skinMat);
    fore.rotation.x = 1.25;
    fore.rotation.z = side * -0.12;
    fore.position.set(side * 0.09, -0.1, -0.33);
    p.add(fore);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.048, 7, 7), skinMat);
    hand.position.set(side * 0.12, -0.12, -0.44);
    p.add(hand);
    return p;
  };
  const leftArm = makeDriverArm(-1);
  const rightArm = makeDriverArm(1);
  driverGroup.add(leftArm, rightArm);
  g.add(driverGroup);

  return {
    group: g,
    driverGroup,
    frontSteer: [frontPivot],
    spinWheels: [wf, wbl, wbr],
    wheelRadius: 0.44,
    crank,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
  };
}

/**
 * Authentic Bangladeshi Green CNG Auto-Rickshaw sculpted directly from the
 * 5-view orthographic blueprint: rounded emerald-green body & front mudguard,
 * black central steering fairing with low chrome bullet headlight, yellow
 * upper windshield surround cowl, diamond wire-mesh passenger security doors,
 * weathered olive-green canvas soft-top canopy with mesh rear window,
 * corrugated rear body ribs, louvered rear engine vents, vertical taillights,
 * decals/plates, green cushioned seats, and visible driver gripping handlebars!
 */
export function createCNG(shadowTex: THREE.CanvasTexture, assets: CNGMaterialAssets): VehicleRig {
  const g = new THREE.Group();
  g.add(createContactShadow(1.78, 3.05, shadowTex, 0.72));

  const greenBodyMat = new THREE.MeshPhysicalMaterial({
    color: 0x167847,
    metalness: 0.24,
    roughness: 0.34,
    clearcoat: 0.58,
    clearcoatRoughness: 0.28,
  });
  const greenDarkMat = new THREE.MeshStandardMaterial({
    color: 0x105c36,
    metalness: 0.2,
    roughness: 0.48,
  });
  const greenRibMat = new THREE.MeshStandardMaterial({
    color: 0x1c8a52,
    metalness: 0.22,
    roughness: 0.36,
  });
  const yellowCowlMat = new THREE.MeshPhysicalMaterial({
    color: 0xf0bc30,
    metalness: 0.14,
    roughness: 0.36,
    clearcoat: 0.45,
  });
  const canvasHoodMat = new THREE.MeshStandardMaterial({
    map: assets.canvasTex,
    roughness: 0.92,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  const canvasSeamMat = new THREE.MeshStandardMaterial({
    color: 0x2c4e36,
    roughness: 0.95,
  });
  const blackPlasticMat = new THREE.MeshStandardMaterial({
    color: 0x1c2026,
    roughness: 0.55,
    metalness: 0.25,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x191d22,
    roughness: 0.44,
    metalness: 0.72,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xd0d8e2,
    roughness: 0.2,
    metalness: 0.9,
  });
  const seatGreenMat = new THREE.MeshStandardMaterial({
    color: 0x274d35,
    roughness: 0.84,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1d2024, roughness: 0.9 });
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x17191c, roughness: 0.94 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xc2e2f2,
    roughness: 0.08,
    metalness: 0.1,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const wireMeshDoorMat = new THREE.MeshStandardMaterial({
    map: assets.meshTex,
    alphaTest: 0.35,
    side: THREE.DoubleSide,
    roughness: 0.5,
    metalness: 0.72,
  });
  const wireMeshRearMat = new THREE.MeshStandardMaterial({
    map: assets.rearMeshTex,
    alphaTest: 0.35,
    side: THREE.DoubleSide,
    roughness: 0.5,
    metalness: 0.72,
  });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfff8de,
    emissive: 0xffd580,
    emissiveIntensity: 0.75,
  });
  const amberMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.45,
  });
  const tailRedMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    emissive: 0xdc2626,
    emissiveIntensity: 0.62,
  });
  const badgeMat = new THREE.MeshBasicMaterial({
    map: assets.badgeTex,
    transparent: true,
    alphaTest: 0.2,
    depthWrite: false,
  });
  const plateWhiteMat = new THREE.MeshStandardMaterial({ map: assets.plateWhiteTex, roughness: 0.5 });
  const plateGreenMat = new THREE.MeshStandardMaterial({ map: assets.plateGreenTex, roughness: 0.5 });
  const stencilMat = new THREE.MeshStandardMaterial({ map: assets.sideStencilTex, roughness: 0.55 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xb67a54, roughness: 0.68 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.78 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x171311, roughness: 0.82 });

  // ---------- 1. Lower Chassis Floorpan & Side Sills ----------
  const floor = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.08, 1.98), metalMat);
  floor.position.set(0, 0.31, 0.14);
  floor.castShadow = true;
  g.add(floor);

  for (const sx of [-0.62, 0.62]) {
    const sill = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 1.4), greenDarkMat);
    sill.position.set(sx, 0.31, -0.06);
    g.add(sill);
  }

  // Exposed dark exhaust muffler pipe tucked under rear tail (visible in Rear View!)
  const muffler = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.66, 8), metalMat);
  muffler.rotation.z = Math.PI / 2;
  muffler.position.set(-0.08, 0.24, 1.14);
  g.add(muffler);
  const exhaustTip = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.22, 6), metalMat);
  exhaustTip.rotation.x = Math.PI / 2;
  exhaustTip.position.set(0.28, 0.24, 1.24);
  g.add(exhaustTip);

  // ---------- 2. Sculpted Green Rounded Front Leg-Shield Nose ----------
  const noseShell = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.65, 0.64, 20, 1, false, Math.PI * 0.5, Math.PI),
    greenBodyMat
  );
  noseShell.position.set(0, 0.67, -0.82);
  noseShell.scale.set(1.0, 1.0, 0.72);
  noseShell.castShadow = true;
  g.add(noseShell);

  // Rounded front apron lower skirt curve (connects nose seamlessly down over front fork)
  const noseSkirt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.62, 0.6, 0.14, 18, 1, false, Math.PI * 0.5, Math.PI),
    greenDarkMat
  );
  noseSkirt.position.set(0, 0.38, -0.8);
  noseSkirt.scale.set(0.98, 1.0, 0.66);
  g.add(noseSkirt);

  // Inner front dashboard backing panel (closed behind nose!)
  const dashBack = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.62, 0.16), greenDarkMat);
  dashBack.position.set(0, 0.67, -0.78);
  g.add(dashBack);

  // Rounded lower corner cheek flares sweeping back cleanly beside driver doorway
  for (const sx of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.62, 0.24), greenBodyMat);
    cheek.position.set(sx * 0.58, 0.66, -0.76);
    g.add(cheek);
  }

  // Signature BLACK Central Vertical Steering-Column Fairing on front nose!
  const centerFairing = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.52, 0.14), blackPlasticMat);
  centerFairing.position.set(0, 0.74, -1.24);
  centerFairing.rotation.x = 0.12;
  g.add(centerFairing);

  const fairingBadge = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.055, 0.02), chromeMat);
  fairingBadge.position.set(0, 0.91, -1.3);
  fairingBadge.rotation.x = 0.12;
  g.add(fairingBadge);

  // White painted "CNG" lettering on left front cheek (driver's right = viewer's left!)
  const cngBadge = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.13), badgeMat);
  cngBadge.rotation.y = Math.PI + 0.36;
  cngBadge.position.set(-0.36, 0.84, -1.19);
  g.add(cngBadge);

  // Small white registration number plate on right front cheek
  const frontRightPlate = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.02), plateWhiteMat);
  frontRightPlate.rotation.y = -0.34;
  frontRightPlate.position.set(0.35, 0.84, -1.19);
  g.add(frontRightPlate);

  // Small green plate centered right beneath the windshield
  const frontCenterPlate = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.1, 0.02), plateGreenMat);
  frontCenterPlate.position.set(0, 1.03, -1.26);
  g.add(frontCenterPlate);

  // Low-mounted iconic round chrome bullet headlight (right above front wheel mudguard!)
  const hlBody = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), blackPlasticMat);
  hlBody.scale.set(1, 1, 1.25);
  hlBody.position.set(0, 0.62, -1.28);
  g.add(hlBody);
  const hlRim = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.017, 8, 18), chromeMat);
  hlRim.position.set(0, 0.62, -1.39);
  g.add(hlRim);
  const hlLens = new THREE.Mesh(new THREE.CircleGeometry(0.09, 16), lampMat);
  hlLens.rotation.y = Math.PI;
  hlLens.position.set(0, 0.62, -1.395);
  g.add(hlLens);

  // ---------- 3. YELLOW Upper Windshield Surround Cowl & Turn Signals ----------
  const yellowCowlBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.56, 0.16, 20, 1, false, Math.PI * 0.5, Math.PI),
    yellowCowlMat
  );
  yellowCowlBase.position.set(0, 1.05, -0.82);
  yellowCowlBase.scale.set(1.01, 1.0, 0.72);
  yellowCowlBase.castShadow = true;
  g.add(yellowCowlBase);

  const cowlBack = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.16, 0.24), yellowCowlMat);
  cowlBack.position.set(0, 1.05, -0.86);
  g.add(cowlBack);

  // Twin amber/orange rectangular turn signals tucked on yellow cowl corners!
  for (const sx of [-0.42, 0.42]) {
    const indHousing = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.075, 0.08), blackPlasticMat);
    indHousing.position.set(sx, 1.06, -1.16);
    indHousing.rotation.y = sx < 0 ? 0.34 : -0.34;
    g.add(indHousing);
    const indLens = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.052, 0.09), amberMat);
    indLens.position.set(sx, 1.06, -1.162);
    indLens.rotation.y = sx < 0 ? 0.34 : -0.34;
    g.add(indLens);
  }

  // Tilted Upper Windshield Group (leans gently back like blueprint Side View!)
  const wsGroup = new THREE.Group();
  wsGroup.position.set(0, 1.36, -0.92);
  wsGroup.rotation.x = 0.26;
  g.add(wsGroup);

  // Yellow side A-pillar frames + rounded top yellow brow header
  for (const sx of [-0.56, 0.56]) {
    const pillar = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.46, 6, 10), yellowCowlMat);
    pillar.position.set(sx, 0.02, 0.0);
    pillar.castShadow = true;
    wsGroup.add(pillar);
  }
  const topBrow = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 1.04, 6, 10), yellowCowlMat);
  topBrow.rotation.z = Math.PI / 2;
  topBrow.position.set(0, 0.27, 0.0);
  topBrow.castShadow = true;
  wsGroup.add(topBrow);

  // Hollow 4-bar black rubber windshield gasket framing + truly clear glass pane!
  const gTop = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.045, 0.055), rubberMat);
  gTop.position.set(0, 0.22, -0.02);
  const gBot = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.045, 0.055), rubberMat);
  gBot.position.set(0, -0.2, -0.02);
  const gLeft = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.46, 0.055), rubberMat);
  gLeft.position.set(-0.5, 0.01, -0.02);
  const gRight = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.46, 0.055), rubberMat);
  gRight.position.set(0.5, 0.01, -0.02);
  wsGroup.add(gTop, gBot, gLeft, gRight);

  const wsGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.39), glassMat);
  wsGlass.rotation.y = Math.PI;
  wsGlass.position.set(0, 0.01, -0.028);
  wsGlass.renderOrder = 3;
  wsGroup.add(wsGlass);

  // Single angled windshield wiper sweeping diagonally from bottom-left up-right!
  const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.36, 0.018), blackPlasticMat);
  wiper.position.set(-0.04, -0.04, -0.062);
  wiper.rotation.z = -0.58;
  wsGroup.add(wiper);

  // Rounded black oval side-view mirrors on thin curved stalks
  for (const sx of [-1, 1]) {
    const mArm = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.16, 6), metalMat);
    mArm.rotation.z = Math.PI / 2;
    mArm.position.set(sx * 0.65, 0.12, -0.02);
    wsGroup.add(mArm);
    const mirror = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), blackPlasticMat);
    mirror.scale.set(0.55, 1.15, 0.9);
    mirror.position.set(sx * 0.74, 0.14, -0.02);
    wsGroup.add(mirror);
  }

  // ---------- 4. Open Driver Compartment & Cushioned Pedestal Seat ----------
  const dPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.3, 12), blackPlasticMat);
  dPedestal.scale.set(1.0, 1.0, 1.05);
  dPedestal.position.set(0, 0.48, -0.34);
  g.add(dPedestal);

  const dSeat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.09, 0.38), seatGreenMat);
  dSeat.position.set(0, 0.66, -0.34);
  g.add(dSeat);

  const dBackPost = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.26, 0.04), metalMat);
  dBackPost.position.set(0, 0.74, -0.14);
  g.add(dBackPost);

  const dBack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.07), seatGreenMat);
  dBack.position.set(0, 0.86, -0.13);
  g.add(dBack);

  // ---------- 5. Rear Sculpted Green Corrugated Body Tub & Passenger Seat ----------
  // Inner rear passenger tub floor + side skirt cheeks
  const rearFloor = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.12, 0.84), greenDarkMat);
  rearFloor.position.set(0, 0.38, 0.88);
  g.add(rearFloor);

  // Sculpted green side panels behind the mesh door (with 3 embossed horizontal ribs!)
  for (const sx of [-1, 1]) {
    const sidePanel = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.64, 0.88), greenBodyMat);
    sidePanel.position.set(sx * 0.62, 0.66, 0.86);
    sidePanel.castShadow = true;
    g.add(sidePanel);

    // 3 pressed horizontal body contour ribs matching blueprint Side View!
    for (const ry of [0.58, 0.71, 0.84]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.036, 0.78), greenRibMat);
      rib.position.set(sx * 0.625, ry, 0.86);
      g.add(rib);
    }

    // Small yellow rectangular stencil/registration decal on outer rear side panel!
    const stencil = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.11, 0.24), stencilMat);
    stencil.position.set(sx * 0.688, 0.73, 0.88);
    g.add(stencil);

    // Rear curved green wheel-arch flare framing rear wheel!
    const rFender = new THREE.Mesh(
      new THREE.CylinderGeometry(0.31, 0.31, 0.22, 14, 1, true, 0, Math.PI),
      greenBodyMat
    );
    rFender.rotation.z = Math.PI / 2;
    rFender.position.set(sx * 0.61, 0.29, 0.86);
    g.add(rFender);

    // Black rubber rear mudflap hanging straight behind rear wheel
    const mudflap = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.03), rubberMat);
    mudflap.position.set(sx * 0.6, 0.21, 1.18);
    g.add(mudflap);

    // Signature Tall Rounded-Top BLACK Frame + DIAMOND WIRE-MESH Security Door!
    const doorZ = 0.2;
    const doorW = 0.56;
    const doorTopY = 1.5;
    const doorBotY = 0.38;
    const dFrameX = sx * 0.64;

    const meshPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(doorW - 0.04, doorTopY - doorBotY - 0.04),
      wireMeshDoorMat
    );
    meshPlane.rotation.y = Math.PI / 2;
    meshPlane.position.set(dFrameX, (doorTopY + doorBotY) * 0.5, doorZ);
    g.add(meshPlane);

    // Black tubular door frame (front B-pillar, rear post, bottom bar, top rounded bar)
    const frontPost = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.24, 6), metalMat);
    frontPost.position.set(dFrameX, 0.98, doorZ - doorW * 0.5);
    g.add(frontPost);
    const midPost = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.24, 6), metalMat);
    midPost.position.set(dFrameX, 0.98, doorZ + doorW * 0.5);
    g.add(midPost);
    const dTopBar = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.04, doorW), metalMat);
    dTopBar.position.set(dFrameX, doorTopY, doorZ);
    g.add(dTopBar);
    const dBotBar = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.04, doorW), metalMat);
    dBotBar.position.set(dFrameX, doorBotY, doorZ);
    g.add(dBotBar);
  }

  // Interior dark-green upholstered passenger bench seat + high padded backrest
  const pSeat = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.14, 0.5), seatGreenMat);
  pSeat.position.set(0, 0.68, 0.86);
  g.add(pSeat);
  const pBack = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.44, 0.1), seatGreenMat);
  pBack.position.set(0, 0.96, 1.12);
  g.add(pBack);

  // Rear Green Engine Bay Door + Horizontal Louvered Cooling Vents + Taillights + Bumper!
  const rearWall = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.64, 0.12), greenBodyMat);
  rearWall.position.set(0, 0.67, 1.24);
  rearWall.castShadow = true;
  g.add(rearWall);

  // Recessed louvered cooling engine slots (two neat stacks matching Rear View!)
  for (const vx of [-0.14, 0.14]) {
    for (let vy = 0.56; vy <= 0.86; vy += 0.07) {
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.025, 0.03), greenDarkMat);
      slot.position.set(vx, vy, 1.3);
      g.add(slot);
    }
  }
  const rearBadge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.055, 0.02), chromeMat);
  rearBadge.position.set(0, 0.78, 1.305);
  g.add(rearBadge);

  // Vertical pill-shaped taillight assemblies (red brake + amber indicator!)
  for (const hx of [-0.48, 0.48]) {
    const tlHouse = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.1, 5, 8), blackPlasticMat);
    tlHouse.position.set(hx, 0.72, 1.295);
    g.add(tlHouse);
    const tlAmber = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.065, 0.03), amberMat);
    tlAmber.position.set(hx, 0.77, 1.335);
    g.add(tlAmber);
    const tlRed = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.075, 0.03), tailRedMat);
    tlRed.position.set(hx, 0.68, 1.335);
    g.add(tlRed);
  }

  // White rear license plate on lower-right tail
  const rearPlate = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.12, 0.025), plateWhiteMat);
  rearPlate.position.set(0.35, 0.51, 1.31);
  g.add(rearPlate);

  // Green lower rear bumper bar spanning across tail
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.095, 0.1), greenDarkMat);
  rearBumper.position.set(0, 0.36, 1.28);
  g.add(rearBumper);

  // ---------- 6. Authentic Weathered Olive-Green Canvas Soft-Top Canopy (হুড!) ----------
  // Lofted curved flat-topped canopy shell matching Top/Side/Front/Rear blueprint views!
  const roofWidthHalf = 0.67;
  const roofSegsZ = 8;
  const roofSegsX = 10;
  const roofPos: number[] = [];
  const roofUvs: number[] = [];
  const roofIdx: number[] = [];
  const zFront = -0.82;
  const zBack = 1.28;

  for (let iz = 0; iz <= roofSegsZ; iz++) {
    const vz = iz / roofSegsZ;
    const z = zFront + (zBack - zFront) * vz;
    // Slight width taper at front windshield nose matching Top View!
    const wScale = vz < 0.2 ? 0.9 + (vz / 0.2) * 0.1 : 1.0;
    const crownDropFront = vz < 0.12 ? (1 - vz / 0.12) * 0.055 : 0;
    const crownDropBack = vz > 0.85 ? ((vz - 0.85) / 0.15) * 0.07 : 0;

    for (let ix = 0; ix <= roofSegsX; ix++) {
      const ux = ix / roofSegsX;
      const xn = ux * 2 - 1; // -1..+1
      const x = xn * roofWidthHalf * wScale;
      // Flat center crown rolling smoothly down rounded canvas shoulders!
      const shoulder = Math.pow(Math.abs(xn), 3.2) * 0.14;
      const y = 1.71 - shoulder - crownDropFront - crownDropBack;
      roofPos.push(x, y, z);
      roofUvs.push(ux, vz);
    }
  }
  const rStride = roofSegsX + 1;
  for (let iz = 0; iz < roofSegsZ; iz++) {
    for (let ix = 0; ix < roofSegsX; ix++) {
      const a = iz * rStride + ix;
      const b = (iz + 1) * rStride + ix;
      const c = (iz + 1) * rStride + ix + 1;
      const d = iz * rStride + ix + 1;
      roofIdx.push(a, b, d, b, c, d);
    }
  }
  const roofGeo = new THREE.BufferGeometry();
  roofGeo.setAttribute('position', new THREE.Float32BufferAttribute(roofPos, 3));
  roofGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roofUvs, 2));
  roofGeo.setIndex(roofIdx);
  roofGeo.computeVertexNormals();
  const roofMesh = new THREE.Mesh(roofGeo, canvasHoodMat);
  roofMesh.castShadow = true;
  g.add(roofMesh);

  // Subtle dark green side canvas valance edge & stitched corner ridge ribs
  for (const sx of [-1, 1]) {
    const valance = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.09, 2.06), canvasSeamMat);
    valance.position.set(sx * 0.655, 1.54, 0.23);
    g.add(valance);

    // Full draped canvas rear side quarter behind the diamond wire-mesh door!
    const quarter = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.62, 0.8), canvasHoodMat);
    quarter.position.set(sx * 0.64, 1.27, 0.88);
    quarter.castShadow = true;
    g.add(quarter);
  }

  // Rear Canvas Curtain Flap built with 4 panels around a REAL OPEN MESH WINDOW!
  const rcZ = 1.27;
  const rcTop = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.24, 0.05), canvasHoodMat);
  rcTop.position.set(0, 1.48, rcZ);
  g.add(rcTop);
  const rcBot = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.16, 0.05), canvasHoodMat);
  rcBot.position.set(0, 1.05, rcZ);
  g.add(rcBot);
  for (const sx of [-0.46, 0.46]) {
    const rcSide = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.26, 0.05), canvasHoodMat);
    rcSide.position.set(sx, 1.25, rcZ);
    g.add(rcSide);
  }
  const rearWinMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.26), wireMeshRearMat);
  rearWinMesh.position.set(0, 1.25, rcZ + 0.01);
  g.add(rearWinMesh);
  const rearWinTrim = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.025, 0.06), canvasSeamMat);
  rearWinTrim.position.set(0, 1.38, rcZ);
  g.add(rearWinTrim);
  const rearWinBotTrim = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.025, 0.06), canvasSeamMat);
  rearWinBotTrim.position.set(0, 1.12, rcZ);
  g.add(rearWinBotTrim);

  // ---------- 7. Visible Seated Driver Inside Open Front Cabin (With Full Face, Legs & Shoes!) ----------
  const driverGroup = new THREE.Group();
  const dPantMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.88 });
  const dShoeMat = new THREE.MeshStandardMaterial({ color: 0x171412, roughness: 0.78 });
  const dEyeMat = new THREE.MeshStandardMaterial({ color: 0x12100e, roughness: 0.3 });
  const dWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
  const dMouthMat = new THREE.MeshStandardMaterial({ color: 0x5c261f, roughness: 0.7 });

  const dHips = new THREE.Mesh(new THREE.CapsuleGeometry(0.135, 0.14, 5, 8), dPantMat);
  dHips.rotation.z = Math.PI / 2;
  dHips.position.set(0, 0.74, -0.34);
  driverGroup.add(dHips);

  // Driver Legs (thighs reaching forward + bent calves + shoes planted cleanly on CNG floorpan!)
  for (const side of [-1, 1]) {
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.22, 4, 7), dPantMat);
    thigh.rotation.x = Math.PI / 2 + 0.1;
    thigh.position.set(side * 0.11, 0.72, -0.49);
    driverGroup.add(thigh);
    const calf = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.24, 4, 7), dPantMat);
    calf.rotation.x = -0.18;
    calf.position.set(side * 0.12, 0.54, -0.61);
    driverGroup.add(calf);
    const shoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.09, 4, 6), dShoeMat);
    shoe.rotation.x = Math.PI / 2;
    shoe.position.set(side * 0.12, 0.38, -0.66);
    driverGroup.add(shoe);
  }

  const dTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.145, 0.25, 5, 8), shirtMat);
  dTorso.position.set(0, 0.96, -0.34);
  dTorso.rotation.x = 0.12;
  driverGroup.add(dTorso);
  const dHead = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), skinMat);
  dHead.position.set(0, 1.29, -0.36);
  driverGroup.add(dHead);
  const dHair = new THREE.Mesh(
    new THREE.SphereGeometry(0.146, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.52),
    hairMat
  );
  dHair.position.set(0, 1.32, -0.34);
  dHair.rotation.x = -0.24;
  driverGroup.add(dHair);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), skinMat);
    ear.position.set(side * 0.135, 1.29, -0.36);
    driverGroup.add(ear);
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 5), dWhiteMat);
    sclera.position.set(side * 0.048, 1.305, -0.478);
    driverGroup.add(sclera);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.012, 5, 5), dEyeMat);
    pupil.position.set(side * 0.048, 1.305, -0.494);
    driverGroup.add(pupil);
  }
  const dNose = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 5), skinMat);
  dNose.position.set(0, 1.275, -0.5);
  driverGroup.add(dNose);
  const dMouth = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.014, 0.015), dMouthMat);
  dMouth.position.set(0, 1.235, -0.485);
  driverGroup.add(dMouth);

  const makeDriverArm = (side: number) => {
    const p = new THREE.Group();
    p.position.set(side * 0.18, 1.07, -0.36);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.34, 4, 7), skinMat);
    arm.rotation.x = 1.18;
    arm.position.set(side * 0.03, -0.06, -0.18);
    p.add(arm);
    return p;
  };
  const leftArm = makeDriverArm(-1);
  const rightArm = makeDriverArm(1);
  driverGroup.add(leftArm, rightArm);
  g.add(driverGroup);

  // ---------- 8. Wheels, GREEN Front Mudguard & Steering Assembly ----------
  const makeWheel = () => {
    const wg = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.17, 16), tireMat);
    tire.rotation.z = Math.PI / 2;
    wg.add(tire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.185, 12), chromeMat);
    rim.rotation.z = Math.PI / 2;
    wg.add(rim);
    const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.2, 8), metalMat);
    hubCap.rotation.z = Math.PI / 2;
    wg.add(hubCap);
    // Subtle spoke bar so spinning rotation reads crisply while driving
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.195, 0.22, 0.032), tireMat);
    wg.add(bar);
    return wg;
  };

  // Pivoting front steering fork + GREEN curved mudguard + handlebars!
  const fSteer = new THREE.Group();
  fSteer.position.set(0, 0.26, -1.08);
  const w1 = makeWheel();
  fSteer.add(w1);

  const frontFender = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.3, 0.23, 14, 1, true, 0, Math.PI),
    greenBodyMat
  );
  frontFender.rotation.z = Math.PI / 2;
  frontFender.position.set(0, 0.03, 0);
  fSteer.add(frontFender);

  const steerStem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 0.72, 6), metalMat);
  steerStem.position.set(0, 0.38, 0.18);
  steerStem.rotation.x = -0.34;
  fSteer.add(steerStem);

  const hbar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.56, 6), metalMat);
  hbar.rotation.z = Math.PI / 2;
  hbar.position.set(0, 0.68, 0.32);
  fSteer.add(hbar);
  g.add(fSteer);

  const w2 = makeWheel();
  w2.position.set(-0.6, 0.26, 0.86);
  const w3 = makeWheel();
  w3.position.set(0.6, 0.26, 0.86);
  g.add(w2, w3);

  return {
    group: g,
    driverGroup,
    frontSteer: [fSteer],
    spinWheels: [w1, w2, w3],
    wheelRadius: 0.26,
    leftArm,
    rightArm,
  };
}

/**
 * Authentic Hino 1J "HANIF ENTERPRISE" intercity coach bus sculpted from the
 * 5-view blueprint: metallic silver-to-charcoal livery with white/gray/crimson
 * interlocking chevrons, yellow "HANIF" top windshield banner, Hino front grille
 * with orange-red bumper accent, twin swept headlights, tall white-to-red curved
 * long-arm side mirrors, rooftop white AC unit with 3 fan grilles, red 3-blade
 * pinwheel shoulder emblem, rear logo & vents, zero-Z-fight panoramic transparent
 * glass, AND full visible right-hand driver + 10 passengers (legs, shoes, arms & faces!).
 */
export function createCityBus(
  _colorHex: number,
  shadowTex: THREE.CanvasTexture,
  assets: HinoBusMaterialAssets
): VehicleRig {
  const g = new THREE.Group();
  g.add(createContactShadow(3.15, 9.2, shadowTex, 0.78));

  // Shared PBR material palette (distinct roughness/metalness contrast across adjacent parts)
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xd8dde3, roughness: 0.28, metalness: 0.44 });
  const charcoalMat = new THREE.MeshStandardMaterial({ color: 0x1c2026, roughness: 0.44, metalness: 0.26 });
  const underbodyMat = new THREE.MeshStandardMaterial({ color: 0x14171c, roughness: 0.85, metalness: 0.15 });
  const orangeRedMat = new THREE.MeshStandardMaterial({ color: 0xe04826, roughness: 0.3, metalness: 0.22 });
  const sideLeftMat = new THREE.MeshStandardMaterial({ map: assets.sideLeftTex, roughness: 0.3, metalness: 0.28 });
  const sideRightMat = new THREE.MeshStandardMaterial({ map: assets.sideRightTex, roughness: 0.3, metalness: 0.28 });
  const friezeMat = new THREE.MeshStandardMaterial({ map: assets.friezeTex, roughness: 0.42 });
  const bannerMat = new THREE.MeshBasicMaterial({ map: assets.bannerTex, transparent: true, depthWrite: false });
  const rearLogoMat = new THREE.MeshStandardMaterial({ map: assets.rearLogoTex, roughness: 0.38 });
  const pinwheelMat = new THREE.MeshBasicMaterial({
    map: assets.pinwheelTex,
    transparent: true,
    alphaTest: 0.25,
    depthWrite: false,
  });
  const whiteTrimMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.36, metalness: 0.14 });
  const interiorCeilMat = new THREE.MeshStandardMaterial({
    color: 0xf2ece1,
    emissive: 0xffe4b5,
    emissiveIntensity: 0.14,
    roughness: 0.85,
  });
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x36393f,
    emissive: 0x201d19,
    emissiveIntensity: 0.12,
    roughness: 0.9,
  });
  const seatMat = new THREE.MeshStandardMaterial({
    color: 0x7c2d2d,
    emissive: 0x2e1210,
    emissiveIntensity: 0.16,
    roughness: 0.78,
  });
  const dashMat = new THREE.MeshStandardMaterial({ color: 0x22262c, roughness: 0.62 });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xd8dfe8, metalness: 0.82, roughness: 0.24 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x9ed2ec,
    roughness: 0.08,
    metalness: 0.22,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const cabinLightMat = new THREE.MeshStandardMaterial({
    color: 0xfff6dd,
    emissive: 0xffe1a0,
    emissiveIntensity: 0.8,
    roughness: 0.2,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x171b21, roughness: 0.9 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xc2cbd6, metalness: 0.86, roughness: 0.24 });
  const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x171a20, roughness: 0.52, metalness: 0.34 });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfff6dc,
    emissive: 0xffd580,
    emissiveIntensity: 0.72,
    roughness: 0.14,
  });
  const amberMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.5,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    emissive: 0xdc2626,
    emissiveIntensity: 0.58,
  });
  const greenPlateMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.44 });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xc2865e,
    emissive: 0x3b2618,
    emissiveIntensity: 0.16,
    roughness: 0.66,
  });
  const pantMat = new THREE.MeshStandardMaterial({
    color: 0x223040,
    emissive: 0x101824,
    emissiveIntensity: 0.16,
    roughness: 0.86,
  });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x181512, roughness: 0.76 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x171311, roughness: 0.82 });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.38 });
  const eyeDarkMat = new THREE.MeshStandardMaterial({ color: 0x11100e, roughness: 0.25 });
  const mouthMat = new THREE.MeshStandardMaterial({ color: 0x612720, roughness: 0.7 });

  // Helper: map 2D side ExtrudeGeometry UVs cleanly to [0..1] for non-mirrored Hanif livery
  const mapSideUVs = (geo: THREE.BufferGeometry, minS: number, maxS: number, minY: number, maxY: number, isRight: boolean) => {
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    const spanS = maxS - minS;
    const spanY = maxY - minY;
    for (let i = 0; i < pos.count; i++) {
      const s = pos.getX(i);
      const y = pos.getY(i);
      const uRaw = (s - minS) / spanS;
      uv.setXY(i, isRight ? uRaw : 1 - uRaw, (y - minY) / spanY);
    }
    uv.needsUpdate = true;
  };

  // ---------------------------------------------------------------------------
  // 1. SCULPTED LOWER BODY SIDES with rounded wheel-arch cutouts & smooth bevels
  //    (In shape coords: s = -z, so front is +4.08, rear is -4.08; after rotateY(PI/2),
  //     worldZ = -s and worldX = extruded depth.)
  // ---------------------------------------------------------------------------
  const skirtShape = new THREE.Shape();
  skirtShape.moveTo(-3.98, 0.56);
  // Smooth curved rear lower diffuser corner
  skirtShape.quadraticCurveTo(-4.12, 0.62, -4.1, 0.92);
  skirtShape.quadraticCurveTo(-4.08, 1.36, -3.9, 1.38);
  // Straight beltline edge running forward to front nose
  skirtShape.lineTo(3.92, 1.38);
  // Rounded aerodynamic front cheek sweeping down to bumper
  skirtShape.quadraticCurveTo(4.12, 1.34, 4.14, 0.92);
  skirtShape.quadraticCurveTo(4.12, 0.52, 3.92, 0.46);
  // Lower chin to front wheel arch (front axle z = -2.35 => s = +2.35)
  skirtShape.lineTo(2.96, 0.46);
  skirtShape.absarc(2.35, 0.5, 0.6, 0.04, Math.PI - 0.04, false);
  // Mid luggage skirt between wheel arches
  skirtShape.lineTo(-1.44, 0.46);
  // Rear wheel arch (rear axle z = +2.05 => s = -2.05)
  skirtShape.absarc(-2.05, 0.5, 0.6, 0.04, Math.PI - 0.04, false);
  skirtShape.lineTo(-3.98, 0.56);

  const skirtGeoL = new THREE.ExtrudeGeometry(skirtShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.035,
    bevelSegments: 3,
    curveSegments: 16,
  });
  mapSideUVs(skirtGeoL, -4.12, 4.14, 0.46, 1.38, false);
  const leftSkirt = new THREE.Mesh(skirtGeoL, sideLeftMat);
  leftSkirt.rotation.y = Math.PI / 2;
  leftSkirt.position.set(-1.25, 0, 0);
  leftSkirt.castShadow = true;
  leftSkirt.receiveShadow = true;
  g.add(leftSkirt);

  const skirtGeoR = new THREE.ExtrudeGeometry(skirtShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.035,
    bevelSegments: 3,
    curveSegments: 16,
  });
  mapSideUVs(skirtGeoR, -4.12, 4.14, 0.46, 1.38, true);
  const rightSkirt = new THREE.Mesh(skirtGeoR, sideRightMat);
  rightSkirt.rotation.y = Math.PI / 2;
  rightSkirt.position.set(1.11, 0, 0);
  rightSkirt.castShadow = true;
  rightSkirt.receiveShadow = true;
  g.add(rightSkirt);

  // Dark inner chassis underbody & wheel-well arch liners (blocks see-through gaps!)
  const chassisCore = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.58, 7.6), underbodyMat);
  chassisCore.position.set(0, 0.74, 0);
  g.add(chassisCore);

  // Interior raised cabin floor deck
  const cabinFloor = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.1, 7.86), floorMat);
  cabinFloor.position.set(0, 1.05, 0);
  g.add(cabinFloor);

  // Molded rounded wheel-arch fender flares around all 4 coach tires
  const archFlareGeo = new THREE.TorusGeometry(0.61, 0.048, 8, 18, Math.PI);
  for (const sx of [-1.24, 1.24]) {
    for (const wz of [-2.35, 2.05]) {
      const flare = new THREE.Mesh(archFlareGeo, charcoalMat);
      flare.rotation.y = Math.PI / 2;
      flare.position.set(sx, 0.5, wz);
      g.add(flare);

      const liner = new THREE.Mesh(
        new THREE.CylinderGeometry(0.58, 0.58, 0.42, 14, 1, true, 0, Math.PI),
        underbodyMat
      );
      liner.rotation.z = Math.PI / 2;
      liner.position.set(sx * 0.84, 0.5, wz);
      g.add(liner);
    }
  }

  // Sculpted side luggage hatch seams between the wheels (matches Hyper3D normal relief!)
  for (const sx of [-1.298, 1.298]) {
    for (const hz of [-0.95, 0.05, 0.95]) {
      const seam = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.62, 0.02), darkTrimMat);
      seam.position.set(sx, 0.88, hz);
      g.add(seam);
    }
    const skirtTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 7.8, 6), charcoalMat);
    skirtTrim.rotation.x = Math.PI / 2;
    skirtTrim.position.set(sx * 0.995, 1.38, 0);
    g.add(skirtTrim);
  }

  // ---------------------------------------------------------------------------
  // 2. SMOOTH ROUNDED AERODYNAMIC ROOF CANOPY (zero flat slabs!)
  // ---------------------------------------------------------------------------
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-4.04, 2.86);
  roofShape.quadraticCurveTo(-4.1, 3.06, -3.72, 3.12);
  roofShape.lineTo(3.38, 3.14);
  roofShape.quadraticCurveTo(3.86, 3.12, 3.98, 2.88);
  roofShape.lineTo(3.74, 2.82);
  roofShape.lineTo(-3.84, 2.8);
  roofShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: 2.34,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.12,
    bevelSegments: 4,
    curveSegments: 14,
  });
  const roof = new THREE.Mesh(roofGeo, silverMat);
  roof.rotation.y = Math.PI / 2;
  roof.position.set(-1.17, 0, 0);
  roof.castShadow = true;
  roof.receiveShadow = true;
  g.add(roof);

  // Subtle curved white roof crown cap
  const crownShape = new THREE.Shape();
  crownShape.moveTo(-3.6, 3.24);
  crownShape.lineTo(3.3, 3.26);
  crownShape.quadraticCurveTo(3.55, 3.25, 3.6, 3.16);
  crownShape.lineTo(-3.68, 3.14);
  crownShape.closePath();
  const crownGeo = new THREE.ExtrudeGeometry(crownShape, {
    depth: 1.94,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.05,
    bevelSegments: 3,
  });
  const roofCrown = new THREE.Mesh(crownGeo, whiteTrimMat);
  roofCrown.rotation.y = Math.PI / 2;
  roofCrown.position.set(-0.97, 0, 0);
  g.add(roofCrown);

  // Contoured aerodynamic white AC condenser pod (teardrop bevel + 3 dark fan rings!)
  const acShape = new THREE.Shape();
  acShape.moveTo(-1.15, 3.28);
  acShape.lineTo(0.95, 3.28);
  acShape.quadraticCurveTo(1.22, 3.3, 1.24, 3.44);
  acShape.quadraticCurveTo(1.06, 3.55, 0.72, 3.56);
  acShape.lineTo(-0.96, 3.54);
  acShape.quadraticCurveTo(-1.24, 3.5, -1.15, 3.28);
  const acGeo = new THREE.ExtrudeGeometry(acShape, {
    depth: 1.24,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.06,
    bevelSegments: 3,
    curveSegments: 10,
  });
  const acPod = new THREE.Mesh(acGeo, whiteTrimMat);
  acPod.rotation.y = Math.PI / 2;
  acPod.position.set(-0.62, 0, -0.15);
  acPod.castShadow = true;
  g.add(acPod);

  for (const fz of [-0.72, -0.15, 0.42]) {
    const fanRim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 7, 16), darkTrimMat);
    fanRim.rotation.x = Math.PI / 2;
    fanRim.position.set(0, 3.62, fz);
    g.add(fanRim);
    const fanPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.04, 12), underbodyMat);
    fanPlate.position.set(0, 3.6, fz);
    g.add(fanPlate);
    const fanHub = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.06, 8), silverMat);
    fanHub.position.set(0, 3.61, fz);
    g.add(fanHub);
  }

  // Front & rear beveled emergency roof hatches
  const hatchGeo = new THREE.BoxGeometry(0.68, 0.07, 0.68);
  for (const hz of [-2.55, 2.55]) {
    const hatch = new THREE.Mesh(hatchGeo, silverMat);
    hatch.position.set(0, 3.31, hz);
    g.add(hatch);
  }

  // Tubular roof luggage rack rails on rear half (prominent in Hyper3D reference!)
  for (const sx of [-1.02, 1.02]) {
    const rackCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx, 3.24, 1.15),
      new THREE.Vector3(sx, 3.46, 1.32),
      new THREE.Vector3(sx, 3.46, 3.62),
      new THREE.Vector3(sx, 3.22, 3.82),
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(rackCurve, 14, 0.028, 6, false), poleMat));
    for (const pz of [1.85, 2.55, 3.22]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.24, 5), poleMat);
      post.position.set(sx, 3.34, pz);
      g.add(post);
    }
  }
  for (const cz of [1.5, 2.2, 2.9, 3.56]) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.04, 5), poleMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 3.38, cz);
    g.add(bar);
  }

  // Exterior rear-left boarding ladder climbing cleanly to roof rack (exact Hyper3D detail!)
  const ladderX = -1.32;
  for (const lz of [2.98, 3.44]) {
    const railCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(ladderX + 0.06, 0.96, lz),
      new THREE.Vector3(ladderX - 0.04, 1.1, lz),
      new THREE.Vector3(ladderX - 0.04, 2.95, lz),
      new THREE.Vector3(ladderX + 0.08, 3.26, lz),
      new THREE.Vector3(ladderX + 0.3, 3.44, lz),
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(railCurve, 14, 0.022, 6, false), poleMat));
  }
  for (let ry = 1.2; ry <= 2.96; ry += 0.29) {
    const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.46, 5), poleMat);
    rung.rotation.x = Math.PI / 2;
    rung.position.set(ladderX - 0.04, ry, 3.21);
    g.add(rung);
  }

  // Interior ceiling liner + warm dome strip lights
  const ceilLiner = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 7.6), interiorCeilMat);
  ceilLiner.rotation.x = Math.PI / 2;
  ceilLiner.position.set(0, 2.86, 0);
  g.add(ceilLiner);

  for (const lz of [-2.4, -0.8, 0.8, 2.4]) {
    const dome = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.045, 0.72), cabinLightMat);
    dome.position.set(0, 2.84, lz);
    g.add(dome);
  }

  // Center aisle handrails
  for (const sx of [-0.28, 0.28]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 5.4, 5), poleMat);
    rail.rotation.x = Math.PI / 2;
    rail.position.set(sx, 2.62, 0.45);
    g.add(rail);
  }

  // ---------------------------------------------------------------------------
  // 3. CURVED SCULPTED FRONT NOSE, GRILLE, BUMPER & PANORAMIC WINDSHIELD
  // ---------------------------------------------------------------------------
  // Rounded horizontal front bumper & nose fascia curving around coach cheeks
  const noseShape = new THREE.Shape();
  noseShape.moveTo(-1.24, 0);
  noseShape.quadraticCurveTo(-1.28, 0.28, -1.04, 0.36);
  noseShape.quadraticCurveTo(0, 0.56, 1.04, 0.36);
  noseShape.quadraticCurveTo(1.28, 0.28, 1.24, 0);
  noseShape.lineTo(-1.24, 0);
  const frontNoseGeo = new THREE.ExtrudeGeometry(noseShape, {
    depth: 0.82,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.06,
    bevelSegments: 3,
    curveSegments: 16,
  });
  const frontNose = new THREE.Mesh(frontNoseGeo, silverMat);
  frontNose.rotation.x = -Math.PI / 2;
  frontNose.position.set(0, 0.48, -3.58);
  frontNose.castShadow = true;
  frontNose.receiveShadow = true;
  g.add(frontNose);

  // Curved dark front intake apron + orange-red Hino smile strip + chrome grille slats
  const grilleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.62, 1.15, -4.16),
    new THREE.Vector3(0, 1.2, -4.24),
    new THREE.Vector3(0.62, 1.15, -4.16),
  ]);
  const grilleBack = new THREE.Mesh(
    new THREE.CylinderGeometry(1.16, 1.16, 0.34, 16, 1, true, Math.PI * 0.78, Math.PI * 0.44),
    darkTrimMat
  );
  grilleBack.position.set(0, 1.14, -3.05);
  g.add(grilleBack);
  for (const gy of [1.05, 1.15, 1.24]) {
    const slatCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.56, gy, -4.17),
      new THREE.Vector3(0, gy, -4.26),
      new THREE.Vector3(0.56, gy, -4.17),
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(slatCurve, 10, 0.022, 5, false), metalMat));
  }
  const hinoEmblem = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.02, 6, 16), metalMat);
  hinoEmblem.scale.set(1.42, 0.85, 1);
  hinoEmblem.position.set(0, 1.16, -4.28);
  g.add(hinoEmblem);
  // Subtle curved top grille brow bar
  g.add(new THREE.Mesh(new THREE.TubeGeometry(grilleCurve, 10, 0.02, 5, false), orangeRedMat));

  // Orange-red curved bumper smile accent
  const smileCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.88, 0.86, -4.14),
    new THREE.Vector3(-0.4, 0.82, -4.24),
    new THREE.Vector3(0, 0.81, -4.27),
    new THREE.Vector3(0.4, 0.82, -4.24),
    new THREE.Vector3(0.88, 0.86, -4.14),
  ]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(smileCurve, 14, 0.052, 6, false), orangeRedMat));

  // Curved lower front chin bumper lip
  const chinCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.22, 0.52, -3.76),
    new THREE.Vector3(-0.75, 0.5, -4.16),
    new THREE.Vector3(0, 0.49, -4.24),
    new THREE.Vector3(0.75, 0.5, -4.16),
    new THREE.Vector3(1.22, 0.52, -3.76),
  ]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(chinCurve, 16, 0.095, 7, false), silverMat));

  // Sculpted swept twin headlights + recessed fog pockets + amber corner indicators
  for (const sx of [-1, 1]) {
    const hlPod = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.34, 5, 8), headMat);
    hlPod.rotation.z = Math.PI / 2;
    hlPod.rotation.y = sx * 0.3;
    hlPod.position.set(sx * 0.9, 0.9, -4.08);
    g.add(hlPod);

    const fogPocket = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.08, 10), darkTrimMat);
    fogPocket.rotation.x = Math.PI / 2;
    fogPocket.position.set(sx * 0.86, 0.65, -4.1);
    g.add(fogPocket);
    const fogBulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 7, 6), headMat);
    fogBulb.position.set(sx * 0.86, 0.65, -4.14);
    g.add(fogBulb);

    const ind = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.12, 4, 6), amberMat);
    ind.rotation.z = Math.PI / 2;
    ind.rotation.y = sx * 0.65;
    ind.position.set(sx * 1.18, 0.92, -3.86);
    g.add(ind);
  }
  const fWhitePlate = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.04), whiteTrimMat);
  fWhitePlate.position.set(0, 0.65, -4.25);
  g.add(fWhitePlate);

  // Curved panoramic wrap-around front windshield (swept smoothly backward!)
  const frontGlassGeo = new THREE.CylinderGeometry(1.52, 1.56, 1.52, 20, 1, true, Math.PI * 0.72, Math.PI * 0.56);
  const frontGlass = new THREE.Mesh(frontGlassGeo, glassMat);
  frontGlass.scale.set(1.06, 1.0, 0.42);
  frontGlass.rotation.x = -0.11;
  frontGlass.position.set(0, 2.13, -3.52);
  frontGlass.renderOrder = 3;
  g.add(frontGlass);

  // Curved yellow "HANIF" top windshield banner wrapped right across top brow
  const bannerGeo = new THREE.CylinderGeometry(1.53, 1.53, 0.34, 18, 1, true, Math.PI * 0.76, Math.PI * 0.48);
  const banner = new THREE.Mesh(bannerGeo, bannerMat);
  banner.scale.set(1.05, 1.0, 0.42);
  banner.position.set(0, 2.66, -3.49);
  banner.renderOrder = 4;
  g.add(banner);

  // Sculpted curved A-pillars framing the wrap-around windshield seamlessly into roof!
  for (const sx of [-1, 1]) {
    const aPillarCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 1.24, 1.38, -3.82),
      new THREE.Vector3(sx * 1.25, 2.08, -3.74),
      new THREE.Vector3(sx * 1.22, 2.74, -3.58),
      new THREE.Vector3(sx * 1.15, 2.94, -3.46),
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(aPillarCurve, 10, 0.085, 7, false), silverMat));
  }

  // Twin curved V-swept windshield wipers hugging the panoramic glass
  for (const [wx, rot] of [
    [-0.44, -0.34],
    [0.44, 0.34],
  ] as [number, number][]) {
    const wiperCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(wx * 0.7, 1.44, -4.17),
      new THREE.Vector3(wx, 1.82, -4.15),
      new THREE.Vector3(wx + rot * 0.42, 2.18, -4.08),
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(wiperCurve, 8, 0.018, 5, false), darkTrimMat));
  }

  // Signature tall curved white-to-orange-red SWAN-NECK LONG-ARM SIDE MIRRORS
  for (const sx of [-1, 1]) {
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 1.18, 2.78, -3.58),
      new THREE.Vector3(sx * 1.46, 2.8, -3.86),
      new THREE.Vector3(sx * 1.56, 2.66, -3.96),
      new THREE.Vector3(sx * 1.56, 2.4, -3.98),
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(armCurve, 12, 0.036, 6, false), whiteTrimMat));

    const mirrorHousing = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.32, 6, 10), orangeRedMat);
    mirrorHousing.scale.set(0.84, 1.0, 0.68);
    mirrorHousing.position.set(sx * 1.56, 2.22, -3.98);
    mirrorHousing.castShadow = true;
    g.add(mirrorHousing);

    const spotMirror = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 6), whiteTrimMat);
    spotMirror.scale.set(0.85, 1.0, 0.65);
    spotMirror.position.set(sx * 1.56, 1.98, -3.96);
    g.add(spotMirror);
  }

  // ---------------------------------------------------------------------------
  // 4. SCULPTED CURVED REAR FASCIA, SPOILER, TAILLIGHTS & ENGINE VENTS
  // ---------------------------------------------------------------------------
  const rearShellGeo = new THREE.ExtrudeGeometry(noseShape, {
    depth: 1.0,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.07,
    bevelSegments: 3,
    curveSegments: 16,
  });
  const rearShell = new THREE.Mesh(rearShellGeo, silverMat);
  rearShell.rotation.x = -Math.PI / 2;
  rearShell.rotation.z = Math.PI;
  rearShell.position.set(0, 0.5, 3.54);
  rearShell.castShadow = true;
  rearShell.receiveShadow = true;
  g.add(rearShell);

  // Curved rear bumper lip
  const rBumperCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.22, 0.55, 3.74),
    new THREE.Vector3(-0.75, 0.53, 4.14),
    new THREE.Vector3(0, 0.52, 4.21),
    new THREE.Vector3(0.75, 0.53, 4.14),
    new THREE.Vector3(1.22, 0.55, 3.74),
  ]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(rBumperCurve, 14, 0.09, 7, false), silverMat));

  // Curved rear C-pillars seamlessly joining roof spoiler to rear quarters
  for (const sx of [-1, 1]) {
    const cPillarCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 1.24, 1.38, 3.84),
      new THREE.Vector3(sx * 1.24, 2.15, 3.88),
      new THREE.Vector3(sx * 1.21, 2.86, 3.86),
      new THREE.Vector3(sx * 1.15, 3.0, 3.76),
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(cPillarCurve, 10, 0.09, 7, false), silverMat));
  }

  // Molded rear upper roof spoiler brow
  const spoilerCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.16, 2.94, 3.94),
    new THREE.Vector3(0, 2.99, 4.06),
    new THREE.Vector3(1.16, 2.94, 3.94),
  ]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(spoilerCurve, 14, 0.085, 7, false), silverMat));

  // Curved rear panoramic window pane
  const rearGlassGeo = new THREE.CylinderGeometry(1.48, 1.48, 0.92, 16, 1, true, -Math.PI * 0.25, Math.PI * 0.5);
  const rearGlass = new THREE.Mesh(rearGlassGeo, glassMat);
  rearGlass.scale.set(1.06, 1.0, 0.36);
  rearGlass.position.set(0, 2.38, 3.6);
  rearGlass.renderOrder = 3;
  g.add(rearGlass);

  // Rear logo plaque, louvered vents, teardrop vertical taillights & green plate
  const rearLogo = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.38, 0.05), rearLogoMat);
  rearLogo.position.set(0, 1.72, 4.08);
  g.add(rearLogo);

  for (let vy = 0.86; vy <= 1.26; vy += 0.1) {
    const ventCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.6, vy, 4.14),
      new THREE.Vector3(0, vy, 4.21),
      new THREE.Vector3(0.6, vy, 4.14),
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(ventCurve, 8, 0.018, 4, false), darkTrimMat));
  }
  for (const sx of [-1.0, 1.0]) {
    const tl = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.44, 5, 9), tailMat);
    tl.scale.set(0.88, 1.0, 0.52);
    tl.position.set(sx, 1.08, 4.04);
    tl.rotation.y = sx * -0.34;
    g.add(tl);
    const tAmber = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.08, 4, 6), amberMat);
    tAmber.position.set(sx * 0.99, 1.32, 4.04);
    g.add(tAmber);
  }
  const rGreenPlate = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.15, 0.04), greenPlateMat);
  rGreenPlate.position.set(0, 0.68, 4.21);
  g.add(rGreenPlate);

  // ---------------------------------------------------------------------------
  // 5. SIDE FRIEZE, PINWHEEL EMBLEM, ANGLED WINDOW PILLARS & CLEAR SIDE GLASS
  // ---------------------------------------------------------------------------
  const friezeGeo = new THREE.PlaneGeometry(7.2, 0.16);
  const fLeft = new THREE.Mesh(friezeGeo, friezeMat);
  fLeft.rotation.y = -Math.PI / 2;
  fLeft.position.set(-1.288, 2.74, 0.18);
  g.add(fLeft);
  const fRight = new THREE.Mesh(friezeGeo, friezeMat);
  fRight.rotation.y = Math.PI / 2;
  fRight.position.set(1.288, 2.74, 0.18);
  g.add(fRight);

  // Red 3-blade pinwheel emblem behind front boarding door (both sides!)
  const pinGeo = new THREE.PlaneGeometry(0.68, 0.68);
  const pinL = new THREE.Mesh(pinGeo, pinwheelMat);
  pinL.rotation.y = -Math.PI / 2;
  pinL.position.set(-1.296, 2.34, -2.96);
  g.add(pinL);
  const pinR = new THREE.Mesh(pinGeo, pinwheelMat);
  pinR.rotation.y = Math.PI / 2;
  pinR.position.set(1.296, 2.34, -2.96);
  g.add(pinR);

  // Sleek slim window mullions set cleanly inward (±1.195 vs glass ±1.275 -> ZERO Z-fighting!)
  const pillarZs = [-2.65, -1.65, -0.65, 0.35, 1.35, 2.35, 3.25];
  for (const pz of pillarZs) {
    for (const sx of [-1.195, 1.195]) {
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.065, 1.44, 0.085), darkTrimMat);
      mullion.position.set(sx, 2.12, pz);
      g.add(mullion);
    }
  }
  // Curved boarding door frame on front-left side
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.045, 2.26, 0.045), darkTrimMat);
  doorFrame.position.set(-1.285, 1.66, -3.26);
  g.add(doorFrame);
  const doorStep = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.72), darkTrimMat);
  doorStep.position.set(-1.22, 0.56, -3.38);
  g.add(doorStep);

  // Clean continuous side glass panes (slightly curved look & offset outside pillars!)
  for (const sx of [-1.275, 1.275]) {
    const sideGlass = new THREE.Mesh(new THREE.PlaneGeometry(7.52, 1.34), glassMat);
    sideGlass.rotation.y = Math.PI / 2;
    sideGlass.position.set(sx, 2.06, 0.04);
    sideGlass.renderOrder = 3;
    g.add(sideGlass);
  }

  // Front dashboard + steering column + wheel (right-hand drive!)
  const dash = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.28, 0.48), dashMat);
  dash.position.set(0, 1.54, -3.66);
  g.add(dash);

  const steerCol = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.4, 5), darkTrimMat);
  steerCol.position.set(0.62, 1.72, -3.44);
  steerCol.rotation.x = 0.52;
  g.add(steerCol);

  const steerWheel = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.024, 5, 12), darkTrimMat);
  steerWheel.position.set(0.62, 1.88, -3.26);
  steerWheel.rotation.x = 0.52;
  g.add(steerWheel);

  // ---------------------------------------------------------------------------
  // 6. FULL SCULPTED DRIVER + 10 PASSENGERS (legs, shoes, arms & clear faces!)
  // ---------------------------------------------------------------------------
  const seatBaseGeo = new THREE.BoxGeometry(0.48, 0.12, 0.44);
  const seatBackGeo = new THREE.BoxGeometry(0.46, 0.54, 0.09);
  const torsoGeo = new THREE.CapsuleGeometry(0.145, 0.25, 4, 7);
  const headGeo = new THREE.SphereGeometry(0.14, 9, 8);
  const hairGeo = new THREE.SphereGeometry(0.147, 9, 6, 0, Math.PI * 2, 0, Math.PI * 0.52);
  const earGeo = new THREE.SphereGeometry(0.032, 5, 5);
  const scleraGeo = new THREE.SphereGeometry(0.021, 5, 5);
  const pupilGeo = new THREE.SphereGeometry(0.012, 5, 4);
  const browGeo = new THREE.BoxGeometry(0.044, 0.012, 0.015);
  const noseGeo = new THREE.SphereGeometry(0.021, 5, 4);
  const mouthGeo = new THREE.BoxGeometry(0.056, 0.014, 0.015);
  const thighGeo = new THREE.CapsuleGeometry(0.068, 0.22, 4, 6);
  const calfGeo = new THREE.CapsuleGeometry(0.056, 0.26, 4, 6);
  const shoeGeo = new THREE.CapsuleGeometry(0.05, 0.1, 4, 6);
  const armGeo = new THREE.CapsuleGeometry(0.044, 0.28, 4, 6);

  const addRider = (x: number, z: number, shirtColor: number, isDriver = false) => {
    const rg = new THREE.Group();
    rg.position.set(x, 1.12, z);

    const seatBase = new THREE.Mesh(seatBaseGeo, seatMat);
    seatBase.position.set(0, 0.34, 0);
    rg.add(seatBase);

    const seatBack = new THREE.Mesh(seatBackGeo, seatMat);
    seatBack.position.set(0, 0.68, 0.21);
    rg.add(seatBack);

    const shirtMat = new THREE.MeshStandardMaterial({
      color: shirtColor,
      emissive: shirtColor,
      emissiveIntensity: 0.14,
      roughness: 0.78,
    });

    for (const side of [-1, 1]) {
      const thigh = new THREE.Mesh(thighGeo, pantMat);
      thigh.rotation.x = Math.PI / 2;
      thigh.position.set(side * 0.088, 0.44, -0.14);
      rg.add(thigh);

      const calf = new THREE.Mesh(calfGeo, pantMat);
      calf.position.set(side * 0.088, 0.24, -0.28);
      rg.add(calf);

      const shoe = new THREE.Mesh(shoeGeo, shoeMat);
      shoe.rotation.x = Math.PI / 2;
      shoe.position.set(side * 0.088, 0.05, -0.32);
      rg.add(shoe);
    }

    const torso = new THREE.Mesh(torsoGeo, shirtMat);
    torso.position.set(0, 0.72, -0.02);
    rg.add(torso);

    const head = new THREE.Mesh(headGeo, skinMat);
    head.position.set(0, 1.07, -0.03);
    rg.add(head);

    const hair = new THREE.Mesh(hairGeo, hairMat);
    hair.position.set(0, 1.1, -0.01);
    hair.rotation.x = -0.26;
    rg.add(hair);

    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(earGeo, skinMat);
      ear.position.set(side * 0.135, 1.07, -0.02);
      rg.add(ear);

      const sclera = new THREE.Mesh(scleraGeo, eyeWhiteMat);
      sclera.position.set(side * 0.048, 1.085, -0.15);
      rg.add(sclera);

      const pupil = new THREE.Mesh(pupilGeo, eyeDarkMat);
      pupil.position.set(side * 0.048, 1.085, -0.166);
      rg.add(pupil);

      const brow = new THREE.Mesh(browGeo, hairMat);
      brow.position.set(side * 0.048, 1.122, -0.155);
      rg.add(brow);
    }
    const nose = new THREE.Mesh(noseGeo, skinMat);
    nose.position.set(0, 1.055, -0.172);
    rg.add(nose);
    const mouth = new THREE.Mesh(mouthGeo, mouthMat);
    mouth.position.set(0, 1.01, -0.156);
    rg.add(mouth);

    if (isDriver) {
      for (const side of [-1, 1]) {
        const arm = new THREE.Mesh(armGeo, skinMat);
        arm.position.set(side * 0.17, 0.76, -0.2);
        arm.rotation.x = 1.24;
        rg.add(arm);
      }
    } else {
      for (const side of [-1, 1]) {
        const arm = new THREE.Mesh(armGeo, shirtMat);
        arm.position.set(side * 0.185, 0.68, -0.05);
        arm.rotation.x = 0.45;
        rg.add(arm);
      }
    }
    g.add(rg);
    return rg;
  };

  const busDriverGroup = addRider(0.62, -3.02, 0x1d4ed8, true);

  const passengerSpecs: [number, number, number][] = [
    [-0.78, -1.7, 0xe11d48],
    [0.78, -1.7, 0xf59e0b],
    [-0.78, -0.5, 0x10b981],
    [0.78, -0.5, 0xf8fafc],
    [-0.78, 0.7, 0x3b82f6],
    [0.78, 0.7, 0xa855f7],
    [-0.78, 1.9, 0xec4899],
    [0.78, 1.9, 0xeab308],
    [-0.78, 3.05, 0x14b8a6],
    [0.78, 3.05, 0xf97316],
  ];
  for (const [px, pz, col] of passengerSpecs) {
    addRider(px, pz, col, false);
  }

  // ---------------------------------------------------------------------------
  // 7. SCULPTED ROUNDED COACH TIRES & CONCAVE ALLOY RIMS (no flat cylinders!)
  // ---------------------------------------------------------------------------
  const tireTorusGeo = new THREE.TorusGeometry(0.355, 0.145, 10, 20);
  const rimRingGeo = new THREE.CylinderGeometry(0.28, 0.25, 0.28, 14);
  const hubGeo = new THREE.CylinderGeometry(0.115, 0.13, 0.34, 10);
  const lugGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.31, 6);

  const makeBusWheel = () => {
    const wg = new THREE.Group();
    const tire = new THREE.Mesh(tireTorusGeo, tireMat);
    tire.rotation.y = Math.PI / 2;
    tire.castShadow = true;
    wg.add(tire);
    const rim = new THREE.Mesh(rimRingGeo, metalMat);
    rim.rotation.z = Math.PI / 2;
    wg.add(rim);
    const hub = new THREE.Mesh(hubGeo, darkTrimMat);
    hub.rotation.z = Math.PI / 2;
    wg.add(hub);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI * 2) / 6;
      const lug = new THREE.Mesh(lugGeo, silverMat);
      lug.rotation.z = Math.PI / 2;
      lug.position.set(0, Math.sin(a) * 0.19, Math.cos(a) * 0.19);
      wg.add(lug);
    }
    return wg;
  };

  const frontSteer: THREE.Group[] = [];
  const spinWheels: THREE.Object3D[] = [];

  for (const wx of [-1.14, 1.14]) {
    const steer = new THREE.Group();
    steer.position.set(wx, 0.5, -2.35);
    const fw = makeBusWheel();
    steer.add(fw);
    g.add(steer);
    frontSteer.push(steer);
    spinWheels.push(fw);

    const rw = makeBusWheel();
    rw.position.set(wx, 0.5, 2.05);
    g.add(rw);
    spinWheels.push(rw);
  }

  return {
    group: g,
    driverGroup: busDriverGroup,
    frontSteer,
    spinWheels,
    wheelRadius: 0.5,
  };
}

/**
 * Sporty Yamaha YZF-R15 (R15 V3/V4 style) Racing Bike:
 * Iconic Racing Blue full fairing + matte graphite-black deltabox frame & engine,
 * golden USD front forks, twin LED projector headlights & swept smoked windscreen,
 * muscular fuel tank, stepped split seat & sharp racing tail cowl, upswept exhaust
 * muffler, disc-brake alloy sport wheels, clip-on handlebars, pivoting front fork,
 * and FULL sculpted leaning sportbike rider wearing helmet & visor!
 */
export function createYamahaR15(shadowTex: THREE.CanvasTexture): VehicleRig {
  const g = new THREE.Group();
  g.add(createContactShadow(0.95, 2.35, shadowTex, 0.65));

  const racingBlueMat = new THREE.MeshStandardMaterial({ color: 0x1644c7, metalness: 0.58, roughness: 0.24 });
  const deepBlueMat = new THREE.MeshStandardMaterial({ color: 0x0f2d8a, metalness: 0.45, roughness: 0.3 });
  const matteBlackMat = new THREE.MeshStandardMaterial({ color: 0x1a1e24, metalness: 0.35, roughness: 0.65 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x16191e, roughness: 0.92 });
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xc8d1db, metalness: 0.85, roughness: 0.26 });
  const goldForkMat = new THREE.MeshStandardMaterial({ color: 0xd9a424, metalness: 0.85, roughness: 0.24 });
  const rimBlueMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, metalness: 0.62, roughness: 0.32 });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.12,
    metalness: 0.65,
    transparent: true,
    opacity: 0.72,
  });
  const drlMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.25,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe0f2fe,
    emissiveIntensity: 1.4,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 1.15,
  });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x1c1f24, roughness: 0.88 });
  const jacketMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.62 });
  const pantMat = new THREE.MeshStandardMaterial({ color: 0x171b22, roughness: 0.82 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.55 });
  const helmetMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.5, roughness: 0.2 });

  const makeSportWheel = (r: number, width: number) => {
    const wg = new THREE.Group();
    const tireGeo = new THREE.TorusGeometry(r - 0.055, width * 0.5, 8, 18);
    tireGeo.rotateY(Math.PI / 2);
    wg.add(new THREE.Mesh(tireGeo, tireMat));
    const rimGeo = new THREE.TorusGeometry(r - 0.115, 0.022, 6, 16);
    rimGeo.rotateY(Math.PI / 2);
    wg.add(new THREE.Mesh(rimGeo, rimBlueMat));
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.015, 14), silverMat);
    disc.rotation.z = Math.PI / 2;
    disc.position.x = 0.06;
    wg.add(disc);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, width + 0.02, 8), matteBlackMat);
    hub.rotation.z = Math.PI / 2;
    wg.add(hub);
    for (let i = 0; i < 5; i++) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.028, (r - 0.12) * 1.9, 0.028), matteBlackMat);
      sp.rotation.x = (i * Math.PI) / 5;
      wg.add(sp);
    }
    return wg;
  };

  // Wide Rear Sport Wheel + Swingarm + Rear Disc
  const wRear = makeSportWheel(0.32, 0.155);
  wRear.position.set(0, 0.32, 0.68);
  g.add(wRear);

  for (const sx of [-0.12, 0.12]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.075, 0.58), silverMat);
    arm.position.set(sx, 0.34, 0.42);
    arm.rotation.x = 0.12;
    g.add(arm);
  }

  // Pivoting Front Steering Assembly: USD Gold Forks + Front Wheel + Aggressive Twin-Eye Fairing + Clip-ons!
  const fSteer = new THREE.Group();
  fSteer.position.set(0, 0.72, -0.58);
  g.add(fSteer);

  const wFront = makeSportWheel(0.31, 0.115);
  wFront.position.set(0, -0.41, -0.18);
  fSteer.add(wFront);

  // Blue sport front mudguard hugging front tire
  const fFender = new THREE.Mesh(
    new THREE.CylinderGeometry(0.345, 0.345, 0.14, 12, 1, true, 0, Math.PI * 0.75),
    racingBlueMat
  );
  fFender.rotation.z = Math.PI / 2;
  fFender.position.set(0, -0.41, -0.18);
  fSteer.add(fFender);

  // Iconic Golden USD Inverted Front Forks!
  for (const sx of [-0.1, 0.1]) {
    const upperFork = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.024, 0.44, 7), goldForkMat);
    upperFork.position.set(sx, -0.12, -0.09);
    upperFork.rotation.x = -0.34;
    fSteer.add(upperFork);
    const lowerFork = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.24, 6), silverMat);
    lowerFork.position.set(sx, -0.34, -0.16);
    lowerFork.rotation.x = -0.34;
    fSteer.add(lowerFork);
  }

  // Clip-on racing handlebars + dark rubber grips + side wing mirrors!
  for (const sx of [-1, 1]) {
    const clip = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.24, 6), matteBlackMat);
    clip.rotation.z = Math.PI / 2;
    clip.rotation.y = sx * -0.26;
    clip.position.set(sx * 0.18, 0.14, 0.03);
    fSteer.add(clip);

    const mirrorStalk = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.2, 5), matteBlackMat);
    mirrorStalk.rotation.z = sx * -0.68;
    mirrorStalk.position.set(sx * 0.22, 0.26, -0.15);
    fSteer.add(mirrorStalk);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.055, 0.03), matteBlackMat);
    mirror.position.set(sx * 0.3, 0.31, -0.15);
    fSteer.add(mirror);
  }

  // Digital LCD dash cluster behind windscreen
  const dash = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.08), matteBlackMat);
  dash.position.set(0, 0.18, -0.09);
  dash.rotation.x = 0.5;
  fSteer.add(dash);

  // Aggressive R15 Shark-Nose Front Fairing + Twin LED Eyes + Cyan DRL Eyebrows + Smoked Windscreen!
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.34), racingBlueMat);
  nose.position.set(0, 0.11, -0.18);
  nose.rotation.x = 0.32;
  fSteer.add(nose);

  const windscreen = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.035), visorMat);
  windscreen.position.set(0, 0.27, -0.15);
  windscreen.rotation.x = -0.62;
  fSteer.add(windscreen);

  for (const sx of [-0.11, 0.11]) {
    const drl = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.025, 0.03), drlMat);
    drl.position.set(sx, 0.145, -0.35);
    drl.rotation.z = sx > 0 ? 0.22 : -0.22;
    fSteer.add(drl);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.036, 10), headMat);
    lens.rotation.y = Math.PI;
    lens.position.set(sx, 0.09, -0.356);
    fSteer.add(lens);
  }

  // ---------- Main Deltabox Chassis, Muscular Fuel Tank, Full Side Fairings & Sharp Tail ----------
  const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.34, 0.48), matteBlackMat);
  engineBlock.position.set(0, 0.42, 0.0);
  engineBlock.castShadow = true;
  g.add(engineBlock);

  const bellyPan = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.68), deepBlueMat);
  bellyPan.position.set(0, 0.24, -0.02);
  g.add(bellyPan);

  // Full sculpted aerodynamic Racing Blue side fairings sweeping forward!
  for (const sx of [-1, 1]) {
    const sideFair = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.38, 0.62), racingBlueMat);
    sideFair.position.set(sx * 0.2, 0.56, -0.24);
    sideFair.rotation.x = 0.24;
    sideFair.castShadow = true;
    g.add(sideFair);

    const accentStripe = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.06, 0.48), silverMat);
    accentStripe.position.set(sx * 0.205, 0.54, -0.22);
    accentStripe.rotation.x = 0.38;
    g.add(accentStripe);
  }

  // Muscular R15 Fuel Tank
  const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.175, 0.28, 6, 10), racingBlueMat);
  tank.rotation.x = Math.PI / 2 + 0.18;
  tank.scale.set(1.12, 1.0, 0.85);
  tank.position.set(0, 0.81, -0.18);
  tank.castShadow = true;
  g.add(tank);

  // Low Rider Saddle + Raised Stepped Pillion Seat + Razor-Sharp R15 Tail Cowl!
  const riderSeat = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.38), seatMat);
  riderSeat.position.set(0, 0.72, 0.22);
  g.add(riderSeat);

  const tailCowl = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.54), racingBlueMat);
  tailCowl.position.set(0, 0.86, 0.62);
  tailCowl.rotation.x = -0.26;
  tailCowl.castShadow = true;
  g.add(tailCowl);

  const pillionSeat = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.3), seatMat);
  pillionSeat.position.set(0, 0.94, 0.56);
  pillionSeat.rotation.x = -0.26;
  g.add(pillionSeat);

  // Glowing sharp rear LED taillight & mud-flap plate fender
  const tailLight = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.065, 0.04), tailMat);
  tailLight.position.set(0, 0.9, 0.89);
  g.add(tailLight);
  const plateBracket = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.04), matteBlackMat);
  plateBracket.position.set(0, 0.74, 0.84);
  plateBracket.rotation.x = 0.45;
  g.add(plateBracket);

  // Upswept sport side exhaust muffler canister on right side!
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.045, 0.56, 8), matteBlackMat);
  exhaust.rotation.x = Math.PI / 2 - 0.32;
  exhaust.position.set(0.22, 0.38, 0.56);
  g.add(exhaust);
  const exShield = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.08, 0.38), silverMat);
  exShield.rotation.x = -0.32;
  exShield.position.set(0.265, 0.39, 0.56);
  g.add(exShield);

  // ---------- Full Sculpted Leaning Sportbike Rider (Blue Jacket + Full-Face Helmet + Visor!) ----------
  const driverGroup = new THREE.Group();
  const rHips = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.16, 5, 8), pantMat);
  rHips.rotation.x = 0.25;
  rHips.rotation.z = Math.PI / 2;
  rHips.position.set(0, 0.84, 0.22);
  driverGroup.add(rHips);

  const rTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.3, 5, 8), jacketMat);
  rTorso.position.set(0, 1.07, 0.05);
  rTorso.rotation.x = 0.68; // aggressive sporty tuck!
  rTorso.castShadow = true;
  driverGroup.add(rTorso);

  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.155, 10, 10), helmetMat);
  helmet.position.set(0, 1.32, -0.14);
  helmet.castShadow = true;
  driverGroup.add(helmet);

  const hVisor = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 10, 6, Math.PI * 0.65, Math.PI * 0.7, Math.PI * 0.34, Math.PI * 0.26),
    drlMat
  );
  hVisor.rotation.y = Math.PI / 2;
  hVisor.position.set(0, 1.32, -0.14);
  driverGroup.add(hVisor);

  // Rider Legs tucked against tank & planted cleanly on rear-set sport footpegs
  for (const side of [-1, 1]) {
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.28, 4, 7), pantMat);
    thigh.rotation.x = 1.05;
    thigh.position.set(side * 0.18, 0.75, 0.08);
    driverGroup.add(thigh);
    const calf = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.26, 4, 7), pantMat);
    calf.rotation.x = -0.68;
    calf.position.set(side * 0.21, 0.56, 0.08);
    driverGroup.add(calf);
    const shoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.12, 4, 6), shoeMat);
    shoe.rotation.x = Math.PI / 2;
    shoe.position.set(side * 0.22, 0.42, 0.18);
    driverGroup.add(shoe);
  }

  // Arms reaching forward onto clip-on handlebars
  const makeRiderArm = (side: number) => {
    const p = new THREE.Group();
    p.position.set(side * 0.18, 1.18, -0.02);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.42, 4, 7), jacketMat);
    arm.rotation.x = 1.12;
    arm.rotation.z = side * -0.1;
    arm.position.set(side * 0.03, -0.12, -0.2);
    p.add(arm);
    return p;
  };
  const leftArm = makeRiderArm(-1);
  const rightArm = makeRiderArm(1);
  driverGroup.add(leftArm, rightArm);
  g.add(driverGroup);

  return {
    group: g,
    driverGroup,
    frontSteer: [fSteer],
    spinWheels: [wFront, wRear],
    wheelRadius: 0.31,
    leftArm,
    rightArm,
  };
}

/**
 * Realistic traditional curved wooden Bangladeshi boat (ছইওয়ালা দেশি নৌকা)
 * with lofted double-ended hull, teak planks PBR, woven bamboo arched canopy (ছই),
 * structural ribs, wooden deck, brass bow lantern, and rowing boatman (মাঝি).
 */
export function createRiverBoat(boatAssets: BoatMaterialAssets): { group: THREE.Group; oar: THREE.Group } {
  const g = new THREE.Group();
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x3b2414, roughness: 0.86 });
  const rimTrimMat = new THREE.MeshStandardMaterial({ color: 0x26170c, roughness: 0.78 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xb0754f, roughness: 0.7 });
  const lungiMat = new THREE.MeshStandardMaterial({ color: 0x1e5c55, roughness: 0.85 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0xe6e0d4, roughness: 0.82 });
  const gamchaMat = new THREE.MeshStandardMaterial({ color: 0xb8332a, roughness: 0.82 });
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xffebb8,
    emissive: 0xffa030,
    emissiveIntensity: 2.2,
    roughness: 0.25,
  });

  // Lofted curved double-ended Bangladeshi hull (length ~7.6m, beam ~1.95m)
  const segZ = 18;
  const segU = 12; // cross-section from port gunwale -> keel -> starboard gunwale
  const halfLen = 3.85;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iz = 0; iz <= segZ; iz++) {
    const t = iz / segZ; // 0 (bow -Z) -> 1 (stern +Z)
    const zn = t * 2 - 1; // -1 .. +1
    const z = zn * halfLen;

    // Graceful pointed bow & stern taper
    const beamFactor = Math.max(0.03, Math.pow(Math.cos(zn * Math.PI * 0.5), 0.72));
    const halfBeam = 0.98 * beamFactor;

    // Swept-up curved bow & stern rocker (গলুই!)
    const rockerY = Math.pow(Math.abs(zn), 2.5) * 0.68;
    const depth = 0.58 * (0.35 + 0.65 * beamFactor);

    for (let iu = 0; iu <= segU; iu++) {
      const s = iu / segU; // 0..1 across hull
      const sn = s * 2 - 1; // -1 (port) .. 0 (keel) .. +1 (starboard)
      const x = sn * halfBeam;
      // U-shaped rounded bilge curving gently up to flared gunwales
      const y = rockerY - depth * (1 - Math.pow(Math.abs(sn), 2.1)) + 0.42;

      positions.push(x, y, z);
      uvs.push(t * 2.5, s * 1.4);
    }
  }

  const stride = segU + 1;
  for (let iz = 0; iz < segZ; iz++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iz * stride + iu;
      const b = (iz + 1) * stride + iu;
      const c = (iz + 1) * stride + (iu + 1);
      const d = iz * stride + (iu + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const hullGeo = new THREE.BufferGeometry();
  hullGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  hullGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  hullGeo.setAttribute('uv1', new THREE.Float32BufferAttribute(uvs, 2));
  hullGeo.setIndex(indices);
  hullGeo.computeVertexNormals();

  const hullMat = boatAssets.woodMat.clone();
  hullMat.side = THREE.DoubleSide;
  const hull = new THREE.Mesh(hullGeo, hullMat);
  hull.castShadow = true;
  hull.receiveShadow = true;
  g.add(hull);

  // Port & Starboard curved gunwale trim rails
  for (const side of [-1, 1]) {
    const pts: THREE.Vector3[] = [];
    for (let iz = 0; iz <= segZ; iz++) {
      const zn = (iz / segZ) * 2 - 1;
      const beamFactor = Math.max(0.03, Math.pow(Math.cos(zn * Math.PI * 0.5), 0.72));
      pts.push(new THREE.Vector3(side * 0.98 * beamFactor, Math.pow(Math.abs(zn), 2.5) * 0.68 + 0.44, zn * halfLen));
    }
    const railCurve = new THREE.CatmullRomCurve3(pts);
    const rail = new THREE.Mesh(new THREE.TubeGeometry(railCurve, 22, 0.055, 7, false), rimTrimMat);
    g.add(rail);
  }

  // Wooden interior floor deck (পাটাতন) & cross ribs
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.08, 4.3), darkWoodMat);
  deck.position.set(0, 0.14, 0);
  g.add(deck);

  for (const rz of [-1.7, -0.8, 0, 0.8, 1.7]) {
    const w = rz === 0 ? 1.88 : Math.abs(rz) < 1 ? 1.78 : 1.48;
    const thwart = new THREE.Mesh(new THREE.BoxGeometry(w, 0.07, 0.18), darkWoodMat);
    thwart.position.set(0, 0.36, rz);
    g.add(thwart);
  }

  // Iconic arched woven bamboo canopy (ছই) with bamboo rib hoops!
  const canopyGeo = new THREE.CylinderGeometry(0.95, 0.95, 3.15, 20, 1, true, 0, Math.PI);
  canopyGeo.rotateZ(Math.PI / 2);
  canopyGeo.rotateY(Math.PI / 2);
  canopyGeo.setAttribute('uv1', canopyGeo.attributes.uv);
  const canopyMat = boatAssets.bambooMat.clone();
  canopyMat.side = THREE.DoubleSide;
  const canopy = new THREE.Mesh(canopyGeo, canopyMat);
  canopy.position.set(0, 0.46, 0.12);
  canopy.scale.set(1.0, 0.94, 1.0);
  canopy.castShadow = true;
  canopy.receiveShadow = true;
  g.add(canopy);

  for (const hz of [-1.42, -0.45, 0.65, 1.65]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.94, 0.04, 7, 18, Math.PI), rimTrimMat);
    hoop.position.set(0, 0.46, hz);
    hoop.scale.set(1, 0.95, 1);
    g.add(hoop);
  }

  // Curved bow hook + glowing brass lantern (হারিকেন)
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.62, 6), rimTrimMat);
  post.position.set(0, 1.12, -3.28);
  post.rotation.x = -0.35;
  g.add(post);

  const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.12, 8), rimTrimMat);
  lanternCap.position.set(0, 1.38, -3.4);
  g.add(lanternCap);

  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.2, 8), lanternMat);
  lantern.position.set(0, 1.24, -3.4);
  g.add(lantern);

  // Seated rounded Boatman (মাঝি) at stern wearing lungi & gamcha
  const boatman = new THREE.Group();
  boatman.position.set(0, 0.56, 2.38);
  const bmHips = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.2, 6, 10), lungiMat);
  bmHips.rotation.z = Math.PI / 2;
  bmHips.position.set(0, 0.05, 0);
  boatman.add(bmHips);

  const bmTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.3, 6, 10), shirtMat);
  bmTorso.position.set(0, 0.36, 0.04);
  bmTorso.rotation.x = 0.18;
  bmTorso.castShadow = true;
  boatman.add(bmTorso);

  const bmHead = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), skinMat);
  bmHead.position.set(0, 0.72, -0.02);
  boatman.add(bmHead);

  const bmGamcha = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.036, 6, 12), gamchaMat);
  bmGamcha.rotation.x = Math.PI / 2 + 0.15;
  bmGamcha.position.set(0, 0.76, -0.01);
  boatman.add(bmGamcha);
  g.add(boatman);

  // Animated wooden rowing oar (বৈঠা) held on starboard side
  const oar = new THREE.Group();
  oar.position.set(0.75, 0.62, 2.15);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 2.45, 6), darkWoodMat);
  shaft.rotation.z = -0.78;
  shaft.position.set(0.68, -0.58, 0);
  oar.add(shaft);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.62, 0.04), darkWoodMat);
  blade.rotation.z = -0.78;
  blade.position.set(1.48, -1.28, 0);
  oar.add(blade);
  g.add(oar);

  return { group: g, oar };
}

/**
 * Authentic Bangladeshi Roadside Tea Stall (চায়ের টং).
 */
export function createTeaStall(
  signTex: THREE.CanvasTexture,
  shadowTex: THREE.CanvasTexture
): { group: THREE.Group; bulbMat: THREE.MeshStandardMaterial } {
  const g = new THREE.Group();
  g.add(createContactShadow(4.6, 3.6, shadowTex, 0.72));

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b472a, roughness: 0.86 });
  const tinMat = new THREE.MeshStandardMaterial({ color: 0x4b5c66, metalness: 0.62, roughness: 0.45 });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xffe7ad,
    emissive: 0xffa733,
    emissiveIntensity: 2.0,
  });

  const counter = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.05, 1.6), woodMat);
  counter.position.y = 0.52;
  counter.castShadow = true;
  counter.receiveShadow = true;
  g.add(counter);

  for (const [px, pz] of [
    [-1.6, -0.75],
    [1.6, -0.75],
    [-1.6, 0.75],
    [1.6, 0.75],
  ]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 6), woodMat);
    post.position.set(px, 1.3, pz);
    g.add(post);
  }

  const roof = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.14, 2.7), tinMat);
  roof.position.set(0, 2.66, 0);
  roof.rotation.x = 0.14;
  roof.castShadow = true;
  g.add(roof);

  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 0.68, 0.12),
    new THREE.MeshStandardMaterial({
      map: signTex,
      emissive: 0xffd27a,
      emissiveMap: signTex,
      emissiveIntensity: 0.25,
    })
  );
  sign.position.set(0, 2.95, 1.08);
  g.add(sign);

  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), bulbMat);
  bulb.position.set(0, 2.38, 0.7);
  g.add(bulb);

  return { group: g, bulbMat };
}

/**
 * Colorful Market Umbrella featuring Subsurface Scattering wrap-lighting.
 */
export function createMarketUmbrella(
  colorHex: number,
  sunDir: THREE.Vector3,
  shadowTex: THREE.CanvasTexture
): THREE.Group {
  const g = new THREE.Group();
  g.add(createContactShadow(3.6, 3.6, shadowTex, 0.58));

  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.07, 2.8, 8),
    new THREE.MeshStandardMaterial({ color: 0x424a52, metalness: 0.7 })
  );
  pole.position.y = 1.4;
  g.add(pole);

  const canopyMat = applySubsurfaceScattering(
    new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.62, side: THREE.DoubleSide }),
    sunDir,
    0xffc978,
    0.58
  );
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(2.2, 0.78, 10, 1, true), canopyMat);
  canopy.position.y = 2.95;
  canopy.castShadow = true;
  g.add(canopy);
  return g;
}

// Shared lightweight geometries for trees & street lamps (massive mobile draw-call savings!)
const _treeTrunkGeo = new THREE.CylinderGeometry(0.24, 0.46, 3.6, 8);
const _treeRootGeo = new THREE.CylinderGeometry(0.08, 0.19, 0.95, 5);
const _treeBranchGeo = new THREE.CylinderGeometry(0.09, 0.19, 2.0, 6);
const _treeClusterGeo = new THREE.IcosahedronGeometry(1.0, 1);
const _treeCardGeo = new THREE.PlaneGeometry(2.85, 2.85);
const _lampPoleMat = new THREE.MeshStandardMaterial({ color: 0x3f4854, metalness: 0.72, roughness: 0.38 });
const _lampPoleGeo = new THREE.CylinderGeometry(0.11, 0.16, 7.6, 6);
const _lampBarGeo = new THREE.BoxGeometry(2.6, 0.14, 0.14);
const _lampHeadGeo = new THREE.BoxGeometry(0.55, 0.18, 0.32);

/**
 * Lush Banyan / Neem City Tree using PBR furrowed bark, textured dense foliage core,
 * diverging branches, AND alpha-cutout botanical leaf-cluster cards with warm SSS!
 * Optimized for smooth mobile frame rates (shared geometries, 12 meshes vs 28).
 */
export function createCityTree(
  seed: number,
  treeAssets: TreeMaterialAssets,
  shadowTex: THREE.CanvasTexture,
  scale = 1.0
): THREE.Group {
  const g = new THREE.Group();
  g.add(createContactShadow(4.6, 4.6, shadowTex, 0.62));

  // Tapered furrowed trunk with flared root base
  const trunk = new THREE.Mesh(_treeTrunkGeo, treeAssets.barkMat);
  trunk.position.y = 1.8;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  // Subtle root flare buttresses (no shadow cast on tiny roots!)
  for (let i = 0; i < 2; i++) {
    const ra = i * Math.PI + seed * 0.4;
    const root = new THREE.Mesh(_treeRootGeo, treeAssets.barkMat);
    root.position.set(Math.cos(ra) * 0.34, 0.34, Math.sin(ra) * 0.34);
    root.rotation.z = -Math.cos(ra) * 0.55;
    root.rotation.x = Math.sin(ra) * 0.55;
    g.add(root);
  }

  // Diverging upper branches
  const branchDirs: [number, number, number][] = [
    [0.9, 3.4, 0.5],
    [-0.95, 3.3, -0.45],
  ];
  branchDirs.forEach(([bx, by, bz], idx) => {
    const b = new THREE.Mesh(_treeBranchGeo, treeAssets.barkMat);
    b.position.set(bx * 0.55, by, bz * 0.55);
    b.rotation.z = idx === 0 ? -0.55 : 0.58;
    b.rotation.x = 0.22;
    g.add(b);
  });

  // Textured organic foliage core volumes
  const clusters: [number, number, number, number, number, number][] = [
    [0, 4.95, 0, 1.9, 1.42, 1.9],
    [1.3, 4.45, 0.55, 1.32, 1.08, 1.25],
    [-1.25, 4.5, -0.5, 1.36, 1.1, 1.28],
  ];
  for (let ci = 0; ci < clusters.length; ci++) {
    const [cx, cy, cz, sx, sy, sz] = clusters[ci];
    const core = new THREE.Mesh(_treeClusterGeo, treeAssets.foliageMat);
    core.position.set(cx, cy, cz);
    core.scale.set(sx, sy, sz);
    core.rotation.set(seed * 0.3 + cx, seed * 0.5 + cz, 0.2);
    core.castShadow = ci === 0;
    core.receiveShadow = true;
    g.add(core);
  }

  // Outer botanical alpha-cutout leaf cluster cards for feathery silhouette (6 larger cards!)
  const cardCount = 6;
  for (let i = 0; i < cardCount; i++) {
    const phi = Math.acos(1 - (2 * (i + 0.5)) / cardCount) * 0.7 + 0.16;
    const theta = i * 2.39996 + seed;
    const rad = 1.7 + (i % 2) * 0.32;
    const cx = Math.sin(phi) * Math.cos(theta) * rad * 1.12;
    const cy = 4.65 + Math.cos(phi) * rad * 0.76;
    const cz = Math.sin(phi) * Math.sin(theta) * rad * 1.12;
    const card = new THREE.Mesh(_treeCardGeo, treeAssets.leafCardMat);
    card.position.set(cx, cy, cz);
    card.lookAt(cx * 2.2, cy + 0.4, cz * 2.2);
    card.rotation.z += (i * 0.9) % Math.PI;
    g.add(card);
  }

  g.scale.setScalar(scale);
  return g;
}

export function createStreetLamp(): { group: THREE.Group; bulbMat: THREE.MeshStandardMaterial } {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(_lampPoleGeo, _lampPoleMat);
  pole.position.y = 3.8;
  g.add(pole);

  const bar = new THREE.Mesh(_lampBarGeo, _lampPoleMat);
  bar.position.y = 7.55;
  g.add(bar);

  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xffe6ad,
    emissive: 0xffa838,
    emissiveIntensity: 0.6,
    roughness: 0.2,
  });
  for (const bx of [-1.15, 1.15]) {
    const lamp = new THREE.Mesh(_lampHeadGeo, bulbMat);
    lamp.position.set(bx, 7.4, 0);
    g.add(lamp);
  }

  return { group: g, bulbMat };
}
