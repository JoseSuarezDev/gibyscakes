import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ALFAJOR_PRESETS,
  BASES,
  CREAMS,
  CUP_STYLES,
  GALLETA_PRESETS,
  MARQUESA_PRESETS,
  TOPPINGS,
} from '../data/catalog.js';
import {
  createContactShadowTexture,
  createLogoStickerTexture,
  createSoftParticleTexture,
  getPastryTextures,
} from './textures.js';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function cupRadiusAtY(y) {
  const clampedY = clamp(y, -0.82, 0.82);
  if (clampedY < -0.62) {
    const t = (clampedY + 0.82) / 0.2;
    return lerp(0.5, 0.67, Math.pow(t, 0.55));
  }
  const t = (clampedY + 0.62) / 1.44;
  return lerp(0.67, 0.94, t);
}

function seamWave(theta, amp, phase) {
  if (amp === 0) return 0;
  return (
    amp *
    (0.55 * Math.sin(theta * 3 + phase) +
      0.3 * Math.cos(theta * 5 - phase * 1.4) +
      0.15 * Math.sin(theta * 8 + phase * 0.7))
  );
}

function createFlushLayerGeometry({
  yBot,
  yTop,
  waveBotAmp = 0,
  waveBotPhase = 0,
  waveTopAmp = 0,
  waveTopPhase = 0,
  inset = 0.028,
}) {
  const radialSegs = 72;
  const heightSegs = 12;
  const geo = new THREE.CylinderGeometry(1, 1, 1, radialSegs, heightSegs, false);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const rawY = pos.getY(i);
    const z = pos.getZ(i);

    const radialFrac = Math.sqrt(x * x + z * z);
    const theta = Math.atan2(z, x);
    const v = rawY + 0.5;

    const edgeWeight = Math.min(1, radialFrac * 1.15);
    const localBot = yBot + seamWave(theta, waveBotAmp, waveBotPhase) * edgeWeight;
    const localTop = yTop + seamWave(theta, waveTopAmp, waveTopPhase) * edgeWeight;
    const y = lerp(localBot, localTop, v);

    const targetR = Math.max(0.01, cupRadiusAtY(y) - inset);
    if (radialFrac > 0.0001) {
      pos.setX(i, x * targetR);
      pos.setZ(i, z * targetR);
    }
    pos.setY(i, y);
  }

  geo.computeVertexNormals();
  return geo;
}

function createWhippedCloudGroup(material, sideBiasX = 0, scale = 1.0) {
  const group = new THREE.Group();
  const puffs = [
    { pos: [0.0, 0.14, 0.0], sc: [0.34, 0.22, 0.32] },
    { pos: [-0.2, 0.1, 0.14], sc: [0.27, 0.18, 0.26] },
    { pos: [0.16, 0.11, 0.16], sc: [0.24, 0.16, 0.24] },
    { pos: [-0.14, 0.13, -0.17], sc: [0.26, 0.19, 0.25] },
    { pos: [0.14, 0.12, -0.14], sc: [0.23, 0.17, 0.23] },
    { pos: [-0.04, 0.25, 0.02], sc: [0.21, 0.15, 0.2] },
    { pos: [-0.18, 0.21, 0.05], sc: [0.16, 0.13, 0.16] },
    { pos: [0.06, 0.3, -0.04], sc: [0.12, 0.11, 0.12] },
  ];

  const baseGeo = new THREE.SphereGeometry(1, 20, 16);
  puffs.forEach((p, idx) => {
    const mesh = new THREE.Mesh(baseGeo, material);
    mesh.position.set(p.pos[0] * scale + sideBiasX, p.pos[1] * scale, p.pos[2] * scale);
    mesh.scale.set(p.sc[0] * scale, p.sc[1] * scale, p.sc[2] * scale);
    mesh.rotation.set(idx * 0.4, idx * 0.8, idx * 0.3);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  });

  return group;
}

function createSoftSwirlGeometry() {
  const pts = [];
  const steps = 32;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const baseR = 0.56 * Math.pow(1 - t, 0.66);
    const tierWave = 1 + 0.13 * Math.sin(t * Math.PI * 5);
    const r = Math.max(0.008, baseR * tierWave);
    const y = t * 0.44;
    pts.push(new THREE.Vector2(r, y));
  }
  const geo = new THREE.LatheGeometry(pts, 44);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const angle = Math.atan2(z, x);
    const radius = Math.sqrt(x * x + z * z);
    const spiral = 1 + 0.09 * Math.sin(angle * 7 + y * 15);
    pos.setX(i, Math.cos(angle) * radius * spiral);
    pos.setZ(i, Math.sin(angle) * radius * spiral);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Evaluates deterministic organic bakery mound noise for realistic NY cookies.
 */
function evalCookieCrag(x, z, radius) {
  const rNorm = Math.min(1.2, Math.sqrt(x * x + z * z) / radius);
  const a = Math.atan2(z, x);
  const lowFreq =
    0.055 * Math.sin(a * 3 + 0.7) * rNorm +
    0.042 * Math.cos(a * 5 - 1.1) * rNorm +
    0.028 * Math.sin(x * 3.8 + z * 3.2);
  const midCrag =
    0.045 * Math.sin(x * 6.4 - z * 5.2 + 0.4) * Math.cos(z * 5.8 + x * 2.1) +
    0.032 * Math.cos(x * 9.5 + z * 8.4);
  const fineCrevice = 0.016 * Math.sin(x * 15.2 + z * 13.7) * Math.cos(x * 11.4 - z * 14.1);
  return { radial: lowFreq, height: midCrag + fineCrevice };
}

/**
 * Computes exact surface height on the thick New York cookie dome at (x, z)
 * so chocolate chunks, chips, hazelnuts, and Oreo wedges nestle realistically INTO the dough.
 */
function sampleNYCookieTopY(x, z, radius = 1.06, domeHeight = 0.78, baseY = -0.32) {
  const r = Math.sqrt(x * x + z * z);
  const u = clamp(r / radius, 0, 1);
  // Thick plump NYC bakery profile: steep rounded shoulder + lofty domed crown
  const profile = Math.pow(Math.max(0, 1 - Math.pow(u, 2.35)), 0.58);
  const crag = evalCookieCrag(x, z, radius);
  return baseY + 0.14 + domeHeight * profile + crag.height * (0.4 + 0.6 * profile);
}

/**
 * Builds a single thick, chubby, craggy New York Style cookie mesh with baked vertex shading
 * (flat toasted bottom, rounded caramelized edge, high rustic cracked crown — zero equator seam!).
 */
function createNYCookieBodyGeometry({
  radius = 1.06,
  domeHeight = 0.78,
  baseY = -0.32,
} = {}) {
  const geo = new THREE.SphereGeometry(1, 64, 40);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  // Neutral white-relative shading multipliers (multiplied cleanly with dough albedo map without darkening it!)
  const whiteCol = new THREE.Color('#FFFFFF');
  const toastTint = new THREE.Color('#C4A586');
  const creviceTint = new THREE.Color('#A8876A');
  const tmpCol = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const ux = pos.getX(i);
    const uy = pos.getY(i);
    const uz = pos.getZ(i);

    const horizR = Math.sqrt(ux * ux + uz * uz);
    const crag = evalCookieCrag(ux * radius, uz * radius, radius);
    const rScale = radius * (1 + crag.radial * 0.9);
    const x = ux * rScale;
    const z = uz * rScale;

    let y;
    if (uy >= 0) {
      // Upper thick craggy bakery dome
      const domeCurve = Math.pow(uy, 0.74);
      const ridgeBoost = crag.height * (0.42 + 0.72 * domeCurve);
      y = baseY + 0.14 + domeHeight * domeCurve + ridgeBoost;
      // Subtle ambient-occlusion darkening in crevices & toasted outer rim
      const edgeToast = Math.pow(horizR, 2.4) * 0.55;
      const creviceAO = clamp(-crag.height * 5.2, 0, 0.5);
      tmpCol.copy(whiteCol).lerp(toastTint, edgeToast).lerp(creviceTint, creviceAO);
    } else {
      // Flat, gently rounded golden-brown baked bottom resting cleanly on the tray
      const bottomDepth = Math.pow(-uy, 0.55) * 0.14;
      y = baseY + 0.14 - bottomDepth;
      tmpCol.copy(whiteCol).lerp(toastTint, 0.58 + horizR * 0.18);
    }

    pos.setXYZ(i, x, y, z);
    colors[i * 3] = tmpCol.r;
    colors[i * 3 + 1] = tmpCol.g;
    colors[i * 3 + 2] = tmpCol.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Smooth softly-melted bakery chocolate chunk (NO jagged spiky low-poly facets).
 */
function createMeltedChunkGeometry(scale = 1) {
  const geo = new THREE.SphereGeometry(0.115 * scale, 16, 12);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    // Soft organic pillowed chocolate block
    const sx = x * 1.18 + Math.sign(x) * Math.pow(Math.abs(x), 2) * 0.6;
    const sy = y * 0.68;
    const sz = z * 0.94;
    const n = 1 + 0.08 * Math.sin(x * 26 + z * 18) * Math.cos(y * 22);
    pos.setXYZ(i, sx * n, sy * n, sz * n);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Smooth Callebaut/Hershey-style teardrop chocolate chip (white or dark).
 */
function createChipDropGeometry(scale = 1) {
  const pts = [
    new THREE.Vector2(0.0, -0.04 * scale),
    new THREE.Vector2(0.072 * scale, -0.036 * scale),
    new THREE.Vector2(0.082 * scale, -0.008 * scale),
    new THREE.Vector2(0.068 * scale, 0.032 * scale),
    new THREE.Vector2(0.036 * scale, 0.072 * scale),
    new THREE.Vector2(0.01 * scale, 0.104 * scale),
    new THREE.Vector2(0.0, 0.112 * scale),
  ];
  return new THREE.LatheGeometry(pts, 18);
}

/**
 * Delicate velvety maicena alfajor shell with plump rounded bevel and subtle hand-cut character.
 */
function createMaicenaShellGeometry(radius = 0.98, height = 0.34) {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(radius * 0.86, 0.0),
    new THREE.Vector2(radius * 0.955, height * 0.1),
    new THREE.Vector2(radius * 0.995, height * 0.32),
    new THREE.Vector2(radius * 1.0, height * 0.56),
    new THREE.Vector2(radius * 0.96, height * 0.78),
    new THREE.Vector2(radius * 0.85, height * 0.92),
    new THREE.Vector2(radius * 0.52, height * 0.985),
    new THREE.Vector2(0.0, height),
  ];
  const geo = new THREE.LatheGeometry(pts, 72);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const a = Math.atan2(z, x);
    // Ultra-subtle artisan hand-cut warmth (0.8%)
    const w = 1 + 0.008 * Math.sin(a * 3 + 0.4) + 0.005 * Math.cos(a * 5 - 0.8);
    pos.setXYZ(i, x * w, y, z * w);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Fine 3D tapered shredded coconut flake (catches light cleanly from all angles — no flat ribbon or blocky bricks).
 */
function createCoconutWispGeometry() {
  const geo = new THREE.SphereGeometry(0.055, 8, 6);
  geo.scale(1.25, 0.24, 0.42);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const bend = (x * x) * 1.4;
    pos.setXYZ(i, x, y, z + bend);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a single detailed miniature Alfajor de Maicena (used inside the PET Dome Cup stack!).
 */
function createMiniAlfajorGroup(cookieMat, fillingMat, coconutRimMat, scale = 1) {
  const g = new THREE.Group();
  const shellGeo = createMaicenaShellGeometry(0.42 * scale, 0.15 * scale);

  const bot = new THREE.Mesh(shellGeo, cookieMat);
  bot.rotation.x = Math.PI;
  bot.position.y = -0.08 * scale;
  g.add(bot);

  const top = new THREE.Mesh(shellGeo, cookieMat);
  top.position.y = 0.08 * scale;
  g.add(top);

  const fill = new THREE.Mesh(
    new THREE.CylinderGeometry(0.415 * scale, 0.415 * scale, 0.18 * scale, 32),
    coconutRimMat || fillingMat
  );
  g.add(fill);

  // Subtle bulging glossy dulce de leche peek band
  const peek = new THREE.Mesh(
    new THREE.TorusGeometry(0.405 * scale, 0.038 * scale, 10, 28),
    fillingMat
  );
  peek.rotation.x = Math.PI / 2;
  g.add(peek);

  return g;
}

/**
 * Rounded-square prism geometry for boutique artisanal Marquesa layers.
 */
function createRoundedSquareLayerGeometry(size = 1.48, height = 0.16, cornerR = 0.16) {
  const half = size / 2;
  const r = cornerR;
  const shape = new THREE.Shape();
  shape.moveTo(-half + r, -half);
  shape.lineTo(half - r, -half);
  shape.quadraticCurveTo(half, -half, half, -half + r);
  shape.lineTo(half, half - r);
  shape.quadraticCurveTo(half, half, half - r, half);
  shape.lineTo(-half + r, half);
  shape.quadraticCurveTo(-half, half, -half, half - r);
  shape.lineTo(-half, -half + r);
  shape.quadraticCurveTo(-half, -half, -half + r, -half);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelSegments: 4,
    steps: 1,
    bevelSize: 0.025,
    bevelThickness: 0.025,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -height * 0.5, 0);
  return geo;
}

export class DessertCupScene {
  constructor(canvas, anchors) {
    this.canvas = canvas;
    this.anchors = anchors;

    this.state = {
      productType: 'cucharable', // 'cucharable' | 'galleta' | 'alfajor' | 'marquesa'
      cup: '10oz',
      base: 'chocolate-matilda',
      cream: 'trufa-sedosa',
      topping: 'trufa-cacao',
      galletaId: 'ny-clasica',
      alfajorId: 'alfajor-clasico',
      marquesaId: 'chocoavellana',
      manualExplode: false,
    };

    this.userRotY = 0;
    this.targetUserRotY = 0;
    this.userRotX = 0;
    this.targetUserRotX = 0;
    this.isDragging = false;
    this.lastPointerX = 0;
    this.lastPointerY = 0;
    this.pointerNormX = 0;
    this.pointerNormY = 0;

    this.layerBounce = {
      cup: 0,
      base: 0,
      cream1: 0,
      sponge2: 0,
      cream2: 0,
      ganache: 0,
      toppings: 0,
      lid: 0,
      productPop: 0,
    };

    this.currentPos = new THREE.Vector3(1.5, 0, 0);
    this.currentScale = 1;
    this.currentExplode = 0;
    this.currentOpacity = 1;
    this.isModalOpen = false;
    this.modalExplode = false;
    this.snapNextFrame = false;
    this.onScrollBeatChange = null;
    this.lastBeatIndex = -1;

    this.clock = new THREE.Clock();
    this.swirlGeo = createSoftSwirlGeometry();

    this.initRenderer();
    this.initLighting();
    this.initDessertRig();
    this.initParticles();
    this.applyConfig(this.state, false);
    this.bindEvents();
    this.handleResize();
    this.animate();
  }

  initRenderer() {
    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(32, window.innerWidth / window.innerHeight, 0.1, 40);
    this.camera.position.set(0, 0.95, 8.2);
    this.camera.lookAt(0, 0.05, 0);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.scene.environment = pmrem.fromScene(roomEnv, 0.04).texture;
    roomEnv.dispose();
    pmrem.dispose();
  }

  initLighting() {
    const hemi = new THREE.HemisphereLight(0xfff6eb, 0x6b4730, 0.5);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff5e8, 2.35);
    keyLight.position.set(4.2, 6.8, 5.8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 18;
    keyLight.shadow.bias = -0.0005;
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xf6dfc4, 0.72);
    fillLight.position.set(-5.2, 2.5, 4.0);
    this.scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffffff, 1.5);
    rimLight.position.set(-2.4, 5.5, -5.2);
    this.scene.add(rimLight);
  }

  initDessertRig() {
    this.root = new THREE.Group();
    this.scene.add(this.root);

    const shadowMat = new THREE.MeshBasicMaterial({
      map: createContactShadowTexture(),
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    this.shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.85, 2.85), shadowMat);
    this.shadowPlane.rotation.x = -Math.PI / 2;
    this.shadowPlane.position.y = -0.96;
    this.root.add(this.shadowPlane);

    this.productPivot = new THREE.Group();
    this.root.add(this.productPivot);

    // 4 dedicated product containers
    this.cucharableRoot = new THREE.Group();
    this.galletaRoot = new THREE.Group();
    this.alfajorRoot = new THREE.Group();
    this.marquesaRoot = new THREE.Group();
    this.productPivot.add(this.cucharableRoot, this.galletaRoot, this.alfajorRoot, this.marquesaRoot);

    // Cucharable layer groups
    this.groups = {
      cup: new THREE.Group(),
      base: new THREE.Group(),
      cream1: new THREE.Group(),
      sponge2: new THREE.Group(),
      cream2: new THREE.Group(),
      ganache: new THREE.Group(),
      toppings: new THREE.Group(),
      lid: new THREE.Group(),
    };
    Object.values(this.groups).forEach((g) => this.cucharableRoot.add(g));

    // Galleta NY layer groups
    this.galletaLayers = {
      bottom: new THREE.Group(),
      core: new THREE.Group(),
      top: new THREE.Group(),
      chunks: new THREE.Group(),
    };
    Object.values(this.galletaLayers).forEach((g) => this.galletaRoot.add(g));

    // Alfajor layer groups
    this.alfajorLayers = {
      bottomCookie: new THREE.Group(),
      filling: new THREE.Group(),
      rimFlakes: new THREE.Group(),
      topCookie: new THREE.Group(),
    };
    Object.values(this.alfajorLayers).forEach((g) => this.alfajorRoot.add(g));

    // Marquesa layer groups
    this.marquesaLayers = {
      plate: new THREE.Group(),
      layers: [],
      glaze: new THREE.Group(),
      garnish: new THREE.Group(),
    };
    this.marquesaRoot.add(this.marquesaLayers.plate, this.marquesaLayers.glaze, this.marquesaLayers.garnish);

    this.petMaterial = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.16,
      roughness: 0.06,
      metalness: 0.02,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      reflectivity: 1.0,
      envMapIntensity: 1.9,
      depthWrite: false,
    });

    this.petRimMaterial = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.46,
      roughness: 0.08,
      metalness: 0.04,
      clearcoat: 1.0,
      envMapIntensity: 2.1,
      depthWrite: false,
    });

    this.stickerTexture = createLogoStickerTexture('/images/logo.jpeg');
    this.buildCupShell();
  }

  // ==================== MODEL 1: CUCHARABLE ====================
  buildCupShell() {
    this.clearGroup(this.groups.cup);

    const profile = [new THREE.Vector2(0.0, -0.82)];
    const steps = 28;
    for (let i = 0; i <= steps; i++) {
      const y = lerp(-0.82, 0.82, i / steps);
      profile.push(new THREE.Vector2(cupRadiusAtY(y), y));
    }
    profile.push(new THREE.Vector2(1.01, 0.83), new THREE.Vector2(1.02, 0.86), new THREE.Vector2(0.95, 0.87));

    const cupMesh = new THREE.Mesh(new THREE.LatheGeometry(profile, 64), this.petMaterial);
    cupMesh.renderOrder = 10;
    this.groups.cup.add(cupMesh);

    const rimMesh = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.02, 14, 64), this.petRimMaterial);
    rimMesh.rotation.x = Math.PI / 2;
    rimMesh.position.y = 0.85;
    rimMesh.renderOrder = 11;
    this.groups.cup.add(rimMesh);

    const baseRing = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.015, 10, 48), this.petRimMaterial);
    baseRing.rotation.x = Math.PI / 2;
    baseRing.position.y = -0.78;
    baseRing.renderOrder = 11;
    this.groups.cup.add(baseRing);

    const stickerCenterY = -0.04;
    const stickerH = 0.78;
    const rTop = cupRadiusAtY(stickerCenterY + stickerH * 0.5) + 0.014;
    const rBot = cupRadiusAtY(stickerCenterY - stickerH * 0.5) + 0.014;
    const rMid = (rTop + rBot) * 0.5;
    const thetaLength = stickerH / rMid;

    const stickerGeo = new THREE.CylinderGeometry(rTop, rBot, stickerH, 40, 1, true, -thetaLength * 0.5, thetaLength);
    const stickerMat = new THREE.MeshStandardMaterial({
      map: this.stickerTexture,
      transparent: true,
      alphaTest: 0.12,
      roughness: 0.42,
      metalness: 0.0,
      side: THREE.FrontSide,
    });
    const stickerMesh = new THREE.Mesh(stickerGeo, stickerMat);
    stickerMesh.position.y = stickerCenterY;
    stickerMesh.renderOrder = 14;
    this.groups.cup.add(stickerMesh);
  }

  buildLid(lidType) {
    this.clearGroup(this.groups.lid);

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.995, 0.026, 14, 64), this.petRimMaterial);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.87;
    collar.renderOrder = 15;
    this.groups.lid.add(collar);

    const flange = new THREE.Mesh(new THREE.CylinderGeometry(1.03, 1.03, 0.04, 64, 1, true), this.petRimMaterial);
    flange.position.y = 0.855;
    flange.renderOrder = 15;
    this.groups.lid.add(flange);

    if (lidType === 'dome') {
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.96, 52, 24, 0, Math.PI * 2, 0, Math.PI * 0.46),
        this.petMaterial
      );
      dome.position.y = 0.86;
      dome.scale.set(1, 0.66, 1);
      dome.renderOrder = 15;
      this.groups.lid.add(dome);

      const apexRing = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.011, 10, 40), this.petRimMaterial);
      apexRing.rotation.x = Math.PI / 2;
      apexRing.position.y = 1.46;
      apexRing.renderOrder = 16;
      this.groups.lid.add(apexRing);
    } else if (lidType === 'diamond') {
      const pts = [
        new THREE.Vector2(0.99, 0.87),
        new THREE.Vector2(0.95, 0.94),
        new THREE.Vector2(0.75, 1.32),
        new THREE.Vector2(0.68, 1.37),
        new THREE.Vector2(0.0, 1.37),
      ];
      const diamondMat = this.petMaterial.clone();
      diamondMat.flatShading = true;
      diamondMat.opacity = 0.22;
      const diamond = new THREE.Mesh(new THREE.LatheGeometry(pts, 16), diamondMat);
      diamond.renderOrder = 15;
      this.groups.lid.add(diamond);

      const topBevelRing = new THREE.Mesh(new THREE.TorusGeometry(0.69, 0.011, 10, 16), this.petRimMaterial);
      topBevelRing.rotation.x = Math.PI / 2;
      topBevelRing.position.y = 1.365;
      topBevelRing.renderOrder = 16;
      this.groups.lid.add(topBevelRing);
    } else {
      const flatPts = [
        new THREE.Vector2(0.0, 0.91),
        new THREE.Vector2(0.86, 0.91),
        new THREE.Vector2(0.89, 0.95),
        new THREE.Vector2(0.97, 0.95),
        new THREE.Vector2(1.0, 0.87),
      ];
      const flatMesh = new THREE.Mesh(new THREE.LatheGeometry(flatPts, 56), this.petMaterial);
      flatMesh.renderOrder = 15;
      this.groups.lid.add(flatMesh);
    }
  }

  buildInternalLayers(baseCfg, creamCfg, toppingCfg) {
    const y0 = -0.79;
    const y1 = -0.44;
    const y2 = -0.02;
    const y3 = 0.24;
    const y4 = 0.56;
    const y5 = 0.75;

    const baseTex = getPastryTextures(baseCfg.textureType, baseCfg.color, baseCfg.secondaryColor);
    const baseMat = new THREE.MeshStandardMaterial({
      map: baseTex.map,
      bumpMap: baseTex.bumpMap,
      bumpScale: baseCfg.textureType === 'crumble' ? 0.055 : 0.032,
      roughness: baseCfg.roughness,
      metalness: 0.0,
    });

    const creamTex = getPastryTextures(creamCfg.textureType, creamCfg.color, creamCfg.secondaryColor);
    const creamMat = new THREE.MeshPhysicalMaterial({
      map: creamTex.map,
      bumpMap: creamTex.bumpMap,
      bumpScale: 0.012,
      roughness: creamCfg.gloss,
      metalness: 0.0,
      clearcoat: 0.35,
      clearcoatRoughness: 0.22,
    });

    const ganacheMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(toppingCfg.ganacheColor),
      roughness: toppingCfg.ganacheRoughness,
      metalness: 0.02,
      clearcoat: 0.95,
      clearcoatRoughness: 0.08,
    });

    this.clearGroup(this.groups.base);
    this.groups.base.add(
      new THREE.Mesh(
        createFlushLayerGeometry({ yBot: y0, yTop: y1, waveBotAmp: 0, waveTopAmp: 0.055, waveTopPhase: 0.6, inset: 0.028 }),
        baseMat
      )
    );

    this.clearGroup(this.groups.cream1);
    this.groups.cream1.add(
      new THREE.Mesh(
        createFlushLayerGeometry({
          yBot: y1,
          yTop: y2,
          waveBotAmp: 0.055,
          waveBotPhase: 0.6,
          waveTopAmp: 0.06,
          waveTopPhase: 2.1,
          inset: 0.026,
        }),
        creamMat
      )
    );

    this.clearGroup(this.groups.sponge2);
    this.groups.sponge2.add(
      new THREE.Mesh(
        createFlushLayerGeometry({
          yBot: y2,
          yTop: y3,
          waveBotAmp: 0.06,
          waveBotPhase: 2.1,
          waveTopAmp: 0.055,
          waveTopPhase: 3.7,
          inset: 0.028,
        }),
        baseMat
      )
    );

    this.clearGroup(this.groups.cream2);
    this.groups.cream2.add(
      new THREE.Mesh(
        createFlushLayerGeometry({
          yBot: y3,
          yTop: y4,
          waveBotAmp: 0.055,
          waveBotPhase: 3.7,
          waveTopAmp: 0.045,
          waveTopPhase: 5.0,
          inset: 0.026,
        }),
        creamMat
      )
    );

    this.clearGroup(this.groups.ganache);
    this.groups.ganache.add(
      new THREE.Mesh(
        createFlushLayerGeometry({
          yBot: y4,
          yTop: y5,
          waveBotAmp: 0.045,
          waveBotPhase: 5.0,
          waveTopAmp: 0.012,
          waveTopPhase: 0.2,
          inset: 0.024,
        }),
        ganacheMat
      )
    );

    this.buildToppings(toppingCfg, creamMat, ganacheMat, y5);
  }

  buildToppings(toppingCfg, creamMat, ganacheMat, topY) {
    this.clearGroup(this.groups.toppings);

    const chantillyMat = new THREE.MeshPhysicalMaterial({
      color: 0xfffaf3,
      roughness: 0.26,
      clearcoat: 0.35,
      clearcoatRoughness: 0.2,
    });

    if (toppingCfg.style === 'truffles') {
      const cloud = createWhippedCloudGroup(chantillyMat, -0.24, 1.05);
      cloud.position.y = topY - 0.02;
      this.groups.toppings.add(cloud);

      const crunchColors = [0x3d1e10, 0x522a17, 0x2a1309, 0x6b3b22];
      const crispGeo = new THREE.CapsuleGeometry(0.024, 0.065, 5, 8);
      for (let i = 0; i < 68; i++) {
        const angle = (i * 2.39996) % (Math.PI * 2);
        const radius = Math.sqrt((i % 34) / 34) * 0.42;
        const cx = 0.24 + Math.cos(angle) * radius * 0.92;
        const cz = Math.sin(angle) * radius * 1.05;
        if (cx * cx + cz * cz > 0.72 * 0.72) continue;

        const moundH = Math.max(0, 0.24 - radius * 0.42) + (i % 4) * 0.02;
        const piece = new THREE.Mesh(
          crispGeo,
          new THREE.MeshStandardMaterial({ color: crunchColors[i % crunchColors.length], roughness: 0.42 })
        );
        piece.position.set(cx, topY + 0.03 + moundH, cz);
        piece.rotation.set(i * 0.7, i * 1.3, i * 0.5);
        this.groups.toppings.add(piece);
      }
    } else if (toppingCfg.style === 'pistachio') {
      const cloud = createWhippedCloudGroup(creamMat, -0.18, 1.0);
      cloud.position.y = topY - 0.02;
      this.groups.toppings.add(cloud);

      const swirl = new THREE.Mesh(this.swirlGeo, ganacheMat);
      swirl.position.set(0.18, topY - 0.02, -0.02);
      swirl.scale.set(0.68, 0.72, 0.68);
      this.groups.toppings.add(swirl);

      const pColors = [0x7d8f59, 0x9ab06f, 0x5d6e3f, 0xc9b47a, 0x8ea364];
      const nutGeo = new THREE.DodecahedronGeometry(0.048, 0);
      for (let i = 0; i < 52; i++) {
        const a = i * 2.39996;
        const dist = 0.06 + Math.sqrt(i / 52) * 0.62;
        const nut = new THREE.Mesh(
          nutGeo,
          new THREE.MeshStandardMaterial({ color: pColors[i % pColors.length], roughness: 0.56 })
        );
        const hBump = dist < 0.32 ? 0.24 : 0.14;
        nut.position.set(Math.cos(a) * dist, topY + 0.04 + hBump * (1 - dist * 0.75), Math.sin(a) * dist);
        nut.scale.set(1.25, 0.62, 0.88);
        nut.rotation.set(i * 0.7, i * 1.1, i * 0.4);
        this.groups.toppings.add(nut);
      }
    } else if (toppingCfg.style === 'oreo') {
      const cloud = createWhippedCloudGroup(chantillyMat, 0, 1.12);
      cloud.position.y = topY - 0.02;
      this.groups.toppings.add(cloud);

      const waferMat = new THREE.MeshStandardMaterial({ color: 0x1e1715, roughness: 0.86 });
      const fillingMat = new THREE.MeshStandardMaterial({ color: 0xfaf5ee, roughness: 0.35 });
      const buildCookie = () => {
        const g = new THREE.Group();
        const w1 = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.04, 24), waferMat);
        w1.position.y = 0.032;
        const fill = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.03, 24), fillingMat);
        const w2 = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.04, 24), waferMat);
        w2.position.y = -0.032;
        g.add(w1, fill, w2);
        return g;
      };

      const c1 = buildCookie();
      c1.position.set(-0.08, topY + 0.3, 0.08);
      c1.rotation.set(0.2, 0.35, 1.35);
      const c2 = buildCookie();
      c2.position.set(0.22, topY + 0.22, -0.08);
      c2.rotation.set(-0.32, -0.5, -1.02);
      this.groups.toppings.add(c1, c2);

      const crumbGeo = new THREE.DodecahedronGeometry(0.035, 0);
      for (let i = 0; i < 32; i++) {
        const a = i * 2.4;
        const d = 0.14 + Math.sqrt(i / 32) * 0.56;
        const crumb = new THREE.Mesh(crumbGeo, waferMat);
        crumb.position.set(Math.cos(a) * d, topY + 0.16 * (1 - d * 0.65) + 0.03, Math.sin(a) * d);
        crumb.rotation.set(i, i * 0.7, 0);
        this.groups.toppings.add(crumb);
      }
    } else if (toppingCfg.style === 'citrus') {
      const cloud = createWhippedCloudGroup(chantillyMat, -0.14, 1.05);
      cloud.position.y = topY - 0.02;
      this.groups.toppings.add(cloud);

      const crumbleMat = new THREE.MeshStandardMaterial({ color: 0xd4a45e, roughness: 0.78 });
      const crumbGeo = new THREE.DodecahedronGeometry(0.042, 0);
      for (let i = 0; i < 34; i++) {
        const a = i * 2.4;
        const d = 0.08 + Math.sqrt(i / 34) * 0.36;
        const cx = 0.24 + Math.cos(a) * d;
        const cz = Math.sin(a) * d;
        if (cx * cx + cz * cz > 0.72 * 0.72) continue;
        const crumb = new THREE.Mesh(crumbGeo, crumbleMat);
        crumb.position.set(cx, topY + 0.04 + (0.14 - d * 0.2), cz);
        crumb.rotation.set(i, i * 0.5, 0);
        this.groups.toppings.add(crumb);
      }

      const slice = new THREE.Group();
      slice.add(
        new THREE.Mesh(
          new THREE.CylinderGeometry(0.22, 0.22, 0.038, 24),
          new THREE.MeshPhysicalMaterial({ color: 0xdfba35, roughness: 0.2, clearcoat: 0.75 })
        ),
        new THREE.Mesh(
          new THREE.CylinderGeometry(0.185, 0.185, 0.042, 24),
          new THREE.MeshPhysicalMaterial({ color: 0xf7e38c, roughness: 0.16, clearcoat: 0.85 })
        )
      );
      slice.position.set(0.06, topY + 0.24, 0.04);
      slice.rotation.set(0.42, 0.25, 0.88);
      this.groups.toppings.add(slice);
    } else if (toppingCfg.style === 'choco-pasion') {
      // Chantilly cloud with passionfruit seeds on one side + rich dark chocolate crumble mound on the other
      const cloud = createWhippedCloudGroup(chantillyMat, -0.22, 1.05);
      cloud.position.y = topY - 0.02;
      this.groups.toppings.add(cloud);

      const crumbColors = [0x2a1208, 0x3f1d0e, 0x1e0b05, 0x562b16];
      const crumbGeo = new THREE.SphereGeometry(0.036, 7, 6);
      for (let i = 0; i < 64; i++) {
        const a = (i * 2.39996) % (Math.PI * 2);
        const r = Math.sqrt((i % 32) / 32) * 0.4;
        const cx = 0.24 + Math.cos(a) * r * 0.9;
        const cz = Math.sin(a) * r;
        if (cx * cx + cz * cz > 0.72 * 0.72) continue;
        const h = Math.max(0, 0.2 - r * 0.35) + (i % 4) * 0.02;
        const bit = new THREE.Mesh(
          crumbGeo,
          new THREE.MeshStandardMaterial({ color: crumbColors[i % crumbColors.length], roughness: 0.78 })
        );
        bit.position.set(cx, topY + 0.03 + h, cz);
        bit.scale.set(1.2, 0.7, 0.9);
        this.groups.toppings.add(bit);
      }

      const seedMat = new THREE.MeshPhysicalMaterial({ color: 0x241307, roughness: 0.1, clearcoat: 1.0 });
      const seedGeo = new THREE.SphereGeometry(0.024, 8, 6);
      seedGeo.scale(1.4, 0.5, 0.85);
      for (let i = 0; i < 10; i++) {
        const a = i * 1.9;
        const d = 0.04 + (i / 10) * 0.18;
        const seed = new THREE.Mesh(seedGeo, seedMat);
        seed.position.set(-0.2 + Math.cos(a) * d, topY + 0.28, Math.sin(a) * d);
        this.groups.toppings.add(seed);
      }
    } else if (toppingCfg.style === 'choco-coco') {
      // Chantilly cloud + snowy coconut flakes + dark chocolate crumble sprinkle (Prestigio Choco Coco)
      const cloud = createWhippedCloudGroup(chantillyMat, -0.16, 1.08);
      cloud.position.y = topY - 0.02;
      this.groups.toppings.add(cloud);

      const cocoMat = new THREE.MeshStandardMaterial({ color: 0xfffcf6, roughness: 0.8 });
      const cocoGeo = createCoconutWispGeometry();
      for (let i = 0; i < 42; i++) {
        const a = i * 2.39996;
        const d = 0.08 + Math.sqrt(i / 42) * 0.58;
        const f = new THREE.Mesh(cocoGeo, cocoMat);
        f.position.set(Math.cos(a) * d, topY + 0.14 * (1 - d * 0.6) + 0.03, Math.sin(a) * d);
        f.rotation.set(i * 0.5, a, i * 0.7);
        this.groups.toppings.add(f);
      }

      const cacaoMat = new THREE.MeshStandardMaterial({ color: 0x2d1409, roughness: 0.78 });
      const crumbGeo = new THREE.SphereGeometry(0.03, 7, 6);
      for (let i = 0; i < 36; i++) {
        const a = i * 2.1 + 0.5;
        const d = 0.05 + Math.sqrt(i / 36) * 0.45;
        const bit = new THREE.Mesh(crumbGeo, cacaoMat);
        bit.position.set(0.14 + Math.cos(a) * d * 0.85, topY + 0.18 * (1 - d * 0.55) + 0.04, Math.sin(a) * d * 0.85);
        this.groups.toppings.add(bit);
      }
    } else if (toppingCfg.style === 'passionfruit') {
      const cloud = createWhippedCloudGroup(chantillyMat, -0.22, 0.98);
      cloud.position.y = topY - 0.02;
      this.groups.toppings.add(cloud);

      const seedMat = new THREE.MeshPhysicalMaterial({ color: 0x241307, roughness: 0.1, clearcoat: 1.0 });
      const seedGeo = new THREE.SphereGeometry(0.028, 10, 8);
      seedGeo.scale(1.4, 0.5, 0.85);
      for (let i = 0; i < 24; i++) {
        const a = i * 2.39996;
        const d = 0.06 + Math.sqrt(i / 24) * 0.36;
        const sx = 0.22 + Math.cos(a) * d;
        const sz = Math.sin(a) * d;
        if (sx * sx + sz * sz > 0.72 * 0.72) continue;
        const seed = new THREE.Mesh(seedGeo, seedMat);
        seed.position.set(sx, topY + 0.015, sz);
        seed.rotation.y = a;
        this.groups.toppings.add(seed);
      }
    } else if (toppingCfg.style === 'peach') {
      const cloud = createWhippedCloudGroup(chantillyMat, 0, 1.08);
      cloud.position.y = topY - 0.02;
      this.groups.toppings.add(cloud);

      const peachMat = new THREE.MeshPhysicalMaterial({
        color: 0xee9638,
        roughness: 0.16,
        clearcoat: 0.9,
        clearcoatRoughness: 0.1,
      });
      const sliceGeo = new THREE.TorusGeometry(0.18, 0.056, 12, 20, Math.PI * 0.74);
      sliceGeo.scale(1, 0.62, 1);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const p = new THREE.Mesh(sliceGeo, peachMat);
        p.position.set(Math.cos(a) * 0.24, topY + 0.19, Math.sin(a) * 0.24);
        p.rotation.set(Math.PI / 2 - 0.38, 0, a);
        this.groups.toppings.add(p);
      }
    } else if (toppingCfg.style === 'cherry') {
      const cloud = createWhippedCloudGroup(chantillyMat, 0, 1.12);
      cloud.position.y = topY - 0.02;
      this.groups.toppings.add(cloud);

      const cherry = new THREE.Mesh(
        new THREE.SphereGeometry(0.13, 24, 20),
        new THREE.MeshPhysicalMaterial({ color: 0x8e1224, roughness: 0.08, clearcoat: 1.0, clearcoatRoughness: 0.05 })
      );
      cherry.position.set(0, topY + 0.34, 0.02);
      cherry.scale.set(1.06, 0.94, 1.06);
      this.groups.toppings.add(cherry);

      const stemCurve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(0, topY + 0.43, 0.02),
        new THREE.Vector3(0.05, topY + 0.56, 0.04),
        new THREE.Vector3(0.16, topY + 0.6, 0.0)
      );
      this.groups.toppings.add(
        new THREE.Mesh(
          new THREE.TubeGeometry(stemCurve, 12, 0.01, 8, false),
          new THREE.MeshStandardMaterial({ color: 0x4b5e2e, roughness: 0.6 })
        )
      );

      const curlGeo = new THREE.TorusGeometry(0.068, 0.015, 8, 12, Math.PI * 1.15);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const curl = new THREE.Mesh(curlGeo, ganacheMat);
        curl.position.set(Math.cos(a) * 0.38, topY + 0.18, Math.sin(a) * 0.38);
        curl.rotation.set(0.8, a, 0.4);
        this.groups.toppings.add(curl);
      }
    }
  }

  // ==================== MODEL 2: GALLETA ESTILO NEW YORK & BOX MINI CHIPS ====================
  buildGalletaModel(preset) {
    Object.values(this.galletaLayers).forEach((g) => this.clearGroup(g));

    const isPowdered = preset.style === 'ny-red-velvet' || preset.style === 'ny-lemon-pie';
    const doughTex = getPastryTextures(
      isPowdered ? 'cookie-dough-powdered' : 'cookie-dough',
      preset.doughColor,
      preset.doughSecondary
    );
    doughTex.map.repeat.set(2, 2);
    doughTex.bumpMap.repeat.set(2, 2);

    const doughMat = new THREE.MeshStandardMaterial({
      map: doughTex.map,
      bumpMap: doughTex.bumpMap,
      bumpScale: 0.042,
      roughness: 0.86,
      metalness: 0.0,
      vertexColors: true,
    });

    const coreMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(preset.coreColor),
      roughness: 0.14,
      clearcoat: 0.92,
      clearcoatRoughness: 0.08,
    });

    const chunkMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(preset.chunkColor),
      roughness: 0.26,
      clearcoat: 0.58,
      clearcoatRoughness: 0.18,
    });

    // -------- BOX MINI CHIPS (Kraft Round Bowl + Giby's Sticker + Clear Lid + Mini Cookies + Chocolate Dip!) --------
    if (preset.style === 'bites') {
      const kraftTex = getPastryTextures('kraft', '#C59A6B', '#9D7144');
      const kraftOuterMat = new THREE.MeshStandardMaterial({
        map: kraftTex.map,
        bumpMap: kraftTex.bumpMap,
        bumpScale: 0.012,
        roughness: 0.88,
        side: THREE.DoubleSide,
      });
      const kraftInnerMat = new THREE.MeshStandardMaterial({
        color: 0xb78b5c,
        roughness: 0.92,
        side: THREE.DoubleSide,
      });

      // Tapered Kraft paper round bowl (open top)
      const bowlWall = new THREE.Mesh(
        new THREE.CylinderGeometry(1.02, 0.84, 0.64, 56, 1, true),
        kraftOuterMat
      );
      bowlWall.position.y = -0.26;
      const bowlBase = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.84, 0.04, 48), kraftInnerMat);
      bowlBase.position.y = -0.57;
      const bowlRim = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.032, 12, 56), kraftOuterMat);
      bowlRim.rotation.x = Math.PI / 2;
      bowlRim.position.y = 0.06;

      // Official Giby's Cakes circular die-cut sticker wrapped cleanly (1:1 aspect ratio) onto the front of the kraft bowl
      const stickerArc = 0.51;
      const stickerGeo = new THREE.CylinderGeometry(
        0.955,
        0.925,
        0.48,
        28,
        1,
        true,
        -stickerArc / 2,
        stickerArc
      );
      const stickerMat = new THREE.MeshStandardMaterial({
        map: this.stickerTexture,
        transparent: true,
        alphaTest: 0.08,
        roughness: 0.42,
      });
      const bowlSticker = new THREE.Mesh(stickerGeo, stickerMat);
      bowlSticker.position.y = -0.26;
      this.galletaLayers.bottom.add(bowlWall, bowlBase, bowlRim, bowlSticker);

      // 11 Plump golden mini chocolate chip cookies nestled generously inside the kraft bowl
      const miniCookieGeo = createNYCookieBodyGeometry({
        radius: 0.27,
        domeHeight: 0.19,
        baseY: -0.08,
        primaryHex: preset.doughColor,
        secondaryHex: preset.doughSecondary,
      });
      const miniChipGeo = createChipDropGeometry(0.55);

      const bitePositions = [
        [-0.52, -0.24, 0.24],
        [0.02, -0.26, 0.56],
        [0.54, -0.24, 0.22],
        [-0.5, -0.24, -0.3],
        [0.48, -0.24, -0.32],
        [0.0, -0.25, -0.54],
        [-0.36, -0.02, 0.36],
        [0.36, -0.02, 0.38],
        [-0.42, -0.02, -0.14],
        [0.4, -0.02, -0.18],
        [-0.08, 0.04, 0.44],
      ];

      bitePositions.forEach(([x, y, z], idx) => {
        const cookieGroup = new THREE.Group();
        const mesh = new THREE.Mesh(miniCookieGeo, doughMat);
        cookieGroup.add(mesh);

        // 6 smooth chocolate chips nestled into each mini cookie
        for (let c = 0; c < 6; c++) {
          const a = c * 1.05 + idx * 0.7;
          const d = 0.06 + (c % 3) * 0.065;
          const cx = Math.cos(a) * d;
          const cz = Math.sin(a) * d;
          const cy = sampleNYCookieTopY(cx, cz, 0.27, 0.19, -0.08) - 0.015;
          const chip = new THREE.Mesh(miniChipGeo, chunkMat);
          chip.position.set(cx, cy, cz);
          chip.rotation.set((c - 2) * 0.25, a, (idx % 3) * 0.2);
          cookieGroup.add(chip);
        }

        cookieGroup.position.set(x, y, z);
        cookieGroup.rotation.set(
          Math.sin(idx * 1.7) * 0.28,
          idx * 1.15,
          Math.cos(idx * 2.1) * 0.28
        );
        this.galletaLayers.top.add(cookieGroup);
      });

      // Mini translucent PET dipping cup with glossy chocolate sauce + mini Giby's lid nestled in center!
      const dipCupGroup = new THREE.Group();
      const dipWall = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.22, 0.3, 32, 1, true),
        this.petMaterial
      );
      const dipSauce = new THREE.Mesh(
        new THREE.CylinderGeometry(0.26, 0.21, 0.22, 32),
        coreMat
      );
      dipSauce.position.y = -0.02;
      const dipLidRim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.295, 0.295, 0.04, 32),
        this.petMaterial
      );
      dipLidRim.position.y = 0.15;
      const dipLogoTop = new THREE.Mesh(
        new THREE.CircleGeometry(0.22, 32),
        new THREE.MeshStandardMaterial({ map: this.stickerTexture, transparent: true, roughness: 0.38 })
      );
      dipLogoTop.rotation.x = -Math.PI / 2;
      dipLogoTop.position.y = 0.175;
      dipCupGroup.add(dipWall, dipSauce, dipLidRim, dipLogoTop);
      dipCupGroup.position.set(0.02, 0.06, -0.04);
      dipCupGroup.rotation.set(0.12, 0.25, -0.08);
      this.galletaLayers.core.add(dipCupGroup);

      // Crystal-clear snap-on transparent PET lid over the Kraft bowl (lifts cleanly on "Separar capas"!)
      const lidRim = new THREE.Mesh(
        new THREE.TorusGeometry(1.04, 0.034, 12, 56),
        this.petMaterial
      );
      lidRim.rotation.x = Math.PI / 2;
      lidRim.position.y = 0.09;
      const lidCollar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.95, 1.03, 0.18, 56, 1, true),
        this.petMaterial
      );
      lidCollar.position.y = 0.18;
      const lidTop = new THREE.Mesh(
        new THREE.CircleGeometry(0.95, 56),
        this.petMaterial
      );
      lidTop.rotation.x = -Math.PI / 2;
      lidTop.position.y = 0.27;
      this.galletaLayers.chunks.add(lidRim, lidCollar, lidTop);
      return;
    }

    // -------- REALISTIC THICK NEW YORK STYLE COOKIE --------
    const cookieR = 1.06;
    const domeH = 0.78;
    const baseY = -0.34;

    // 1. Unified plump craggy bakery mound (zero fake gap or pinched rim!)
    const bodyGeo = createNYCookieBodyGeometry({
      radius: cookieR,
      domeHeight: domeH,
      baseY,
    });
    const bodyMesh = new THREE.Mesh(bodyGeo, doughMat);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    this.galletaLayers.top.add(bodyMesh);

    // 2. Toasted golden-brown bottom crust medallion (nested flush beneath; drops cleanly on explode!)
    const bottomCrustMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(preset.doughSecondary),
      bumpMap: doughTex.bumpMap,
      bumpScale: 0.025,
      roughness: 0.9,
    });
    const bottomDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.82, 0.09, 44), bottomCrustMat);
    bottomDisc.position.y = baseY + 0.05;
    this.galletaLayers.bottom.add(bottomDisc);

    // 3. Luscious molten core hidden inside the thick center (revealed when layers separate!)
    const coreGeo = new THREE.SphereGeometry(0.64, 32, 20);
    coreGeo.scale(1.08, 0.36, 1.04);
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    coreMesh.position.y = baseY + 0.28;
    this.galletaLayers.core.add(coreMesh);

    // 4. Smooth melted chocolate chunks / chips nestled realistically INTO the dough surface!
    const meltedChunkGeo = createMeltedChunkGeometry(1.0);
    const chipDropGeo = createChipDropGeometry(1.0);

    const whiteChipMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(preset.whiteChipColor || '#F7ECDA'),
      roughness: 0.24,
      clearcoat: 0.55,
      clearcoatRoughness: 0.2,
    });

    const chunkCount = preset.style === 'ny-oreo' ? 14 : 18;
    for (let i = 0; i < chunkCount; i++) {
      const a = i * 2.39996 + 0.45;
      const dist = 0.16 + Math.sqrt((i + 0.5) / chunkCount) * 0.78;
      const cx = Math.cos(a) * dist;
      const cz = Math.sin(a) * dist;
      const surfaceY = sampleNYCookieTopY(cx, cz, cookieR, domeH, baseY);

      const useWhiteChip =
        (preset.style === 'ny-byn' && i % 2 === 1) ||
        preset.style === 'ny-lemon-pie' ||
        preset.style === 'ny-red-velvet';

      const geo = useWhiteChip && preset.style !== 'ny-red-velvet' ? chipDropGeo : meltedChunkGeo;
      const mat = useWhiteChip ? whiteChipMat : chunkMat;
      const piece = new THREE.Mesh(geo, mat);

      // Sink 50% into the dough so it looks baked IN rather than glued on top!
      piece.position.set(cx, surfaceY - 0.032, cz);

      // Tilt naturally along the cookie dome normal
      const slope = (dist / cookieR) * 0.72;
      piece.rotation.set(Math.sin(a) * slope, a + i * 0.4, -Math.cos(a) * slope);
      const s = 0.85 + (i % 3) * 0.18;
      piece.scale.set(s, s * 0.9, s);
      this.galletaLayers.chunks.add(piece);
    }

    // 5. Flavor-specific signature bakery details from the real Giby's Cakes photos!
    if (preset.style === 'ny-oreo') {
      // Two real Oreo sandwich cookie wedges baked upright into the crown (just like GALLETA NY OREO.jpeg!)
      const waferMat = new THREE.MeshStandardMaterial({ color: 0x1e1410, roughness: 0.85 });
      const cremeMat = new THREE.MeshStandardMaterial({ color: 0xf7f2ea, roughness: 0.55 });
      const createOreoWedge = () => {
        const oreo = new THREE.Group();
        const wGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.048, 28, 1, false, 0, Math.PI * 1.15);
        const cGeo = new THREE.CylinderGeometry(0.255, 0.255, 0.045, 24, 1, false, 0, Math.PI * 1.15);
        const w1 = new THREE.Mesh(wGeo, waferMat);
        w1.position.y = 0.045;
        const creme = new THREE.Mesh(cGeo, cremeMat);
        const w2 = new THREE.Mesh(wGeo, waferMat);
        w2.position.y = -0.045;
        oreo.add(w1, creme, w2);
        return oreo;
      };

      const wedge1 = createOreoWedge();
      wedge1.position.set(-0.08, baseY + domeH + 0.08, 0.04);
      wedge1.rotation.set(1.38, 0.4, -0.25);
      const wedge2 = createOreoWedge();
      wedge2.position.set(0.22, baseY + domeH + 0.02, -0.08);
      wedge2.rotation.set(1.45, -1.1, 0.35);
      this.galletaLayers.chunks.add(wedge1, wedge2);
    } else if (preset.style === 'ny-chocoavellana') {
      // Roasted hazelnut halves + glossy hazelnut-chocolate peek nestled on the dome
      const nutKernelMat = new THREE.MeshStandardMaterial({ color: 0xe3c396, roughness: 0.52 });
      const nutSkinMat = new THREE.MeshStandardMaterial({ color: 0x6e3f20, roughness: 0.65 });
      const nutCoords = [
        [0.32, 0.24],
        [-0.38, 0.18],
        [0.08, -0.36],
        [-0.22, -0.28],
        [0.44, -0.14],
      ];
      nutCoords.forEach(([nx, nz], idx) => {
        const ny = sampleNYCookieTopY(nx, nz, cookieR, domeH, baseY) - 0.015;
        const nut = new THREE.Mesh(
          new THREE.SphereGeometry(0.085, 14, 10),
          idx % 2 === 0 ? nutSkinMat : nutKernelMat
        );
        nut.scale.set(1.1, 0.72, 0.92);
        nut.position.set(nx, ny, nz);
        nut.rotation.set(idx * 0.4, idx * 1.2, 0.2);
        this.galletaLayers.chunks.add(nut);
      });

      // Subtle glossy molten hazelnut-chocolate peek on the front crown
      const peek = new THREE.Mesh(new THREE.SphereGeometry(0.2, 18, 14), coreMat);
      peek.scale.set(1.3, 0.32, 0.9);
      peek.position.set(0.05, sampleNYCookieTopY(0.05, 0.22, cookieR, domeH, baseY) - 0.03, 0.22);
      this.galletaLayers.chunks.add(peek);
    } else if (preset.style === 'ny-doble-choco') {
      // Delicate flaky Maldon-style sea salt crystals on top of Doble Chocolate (just like GALLETA NY CHOCO DOBLE.jpeg!)
      const saltMat = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        roughness: 0.18,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.88,
      });
      const flakeGeo = new THREE.BoxGeometry(0.044, 0.01, 0.034);
      for (let i = 0; i < 16; i++) {
        const a = i * 2.1 + 0.3;
        const dist = 0.08 + (i / 16) * 0.56;
        const sx = Math.cos(a) * dist;
        const sz = Math.sin(a) * dist;
        const sy = sampleNYCookieTopY(sx, sz, cookieR, domeH, baseY) + 0.008;
        const flake = new THREE.Mesh(flakeGeo, saltMat);
        flake.position.set(sx, sy, sz);
        flake.rotation.set((i % 3) * 0.18, a, ((i + 1) % 3) * 0.15);
        this.galletaLayers.chunks.add(flake);
      }
    } else if (preset.style === 'ny-lemon-pie') {
      // Subtle glossy lemon curd center peek on the crown
      const curdPeek = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 14), coreMat);
      curdPeek.scale.set(1.2, 0.3, 1.05);
      curdPeek.position.set(0.0, sampleNYCookieTopY(0, 0, cookieR, domeH, baseY) - 0.035, 0.05);
      this.galletaLayers.chunks.add(curdPeek);
    }
  }

  // ==================== MODEL 3: ALFAJOR DE MAICENA (REALISTA & VASO DOMO) ====================
  buildAlfajorModel(preset) {
    Object.values(this.alfajorLayers).forEach((g) => this.clearGroup(g));

    // Authentic powdery pale-ivory maicena shortbread texture (NO dark cake dots!)
    const maicenaTex = getPastryTextures('maicena', preset.cookieColor, preset.cookieSecondary);
    const cookieMat = new THREE.MeshStandardMaterial({
      map: maicenaTex.map,
      bumpMap: maicenaTex.bumpMap,
      bumpScale: 0.014,
      roughness: 0.96,
      metalness: 0.0,
    });

    const fillingMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(preset.fillingColor),
      roughness: 0.22,
      clearcoat: 0.72,
      clearcoatRoughness: 0.16,
    });

    const rimColorHex =
      preset.rimType === 'pistachio'
        ? '#8CA262'
        : preset.rimType === 'cocoa'
          ? '#4D2816'
          : '#FAF4E8';
    const rimTex = getPastryTextures('coconut-rim', preset.fillingColor, rimColorHex);
    rimTex.map.repeat.set(3, 1);
    rimTex.bumpMap.repeat.set(3, 1);
    const coconutRimMat = new THREE.MeshStandardMaterial({
      map: rimTex.map,
      bumpMap: rimTex.bumpMap,
      bumpScale: 0.045,
      roughness: 0.84,
    });

    // -------- VASO DOMO DE ALFAJORES (Modeled directly on ALFAJORES TRADICIONALES 2.jpeg!) --------
    if (preset.style === 'cup-stack') {
      // Crystal-clear PET cup + Giby's Cakes die-cut circular sticker on front
      const cupPoints = [
        new THREE.Vector2(0.0, -0.82),
        new THREE.Vector2(0.56, -0.82),
        new THREE.Vector2(0.66, -0.66),
        new THREE.Vector2(0.92, 0.76),
        new THREE.Vector2(0.98, 0.81),
        new THREE.Vector2(0.95, 0.85),
        new THREE.Vector2(0.89, 0.78),
        new THREE.Vector2(0.64, -0.65),
        new THREE.Vector2(0.54, -0.78),
        new THREE.Vector2(0.0, -0.78),
      ];
      const cupMesh = new THREE.Mesh(new THREE.LatheGeometry(cupPoints, 64), this.petMaterial);
      this.alfajorLayers.bottomCookie.add(cupMesh);

      const stickerArc = 0.73;
      const stickerGeo = new THREE.CylinderGeometry(
        0.84,
        0.74,
        0.58,
        32,
        1,
        true,
        -stickerArc / 2,
        stickerArc
      );
      const cupSticker = new THREE.Mesh(
        stickerGeo,
        new THREE.MeshStandardMaterial({
          map: this.stickerTexture,
          transparent: true,
          alphaTest: 0.08,
          roughness: 0.36,
        })
      );
      cupSticker.position.y = -0.02;
      this.alfajorLayers.bottomCookie.add(cupSticker);

      // 7 plump mini alfajores stacked naturally inside the PET cup
      const stackSpecs = [
        { pos: [-0.24, -0.44, 0.14], rot: [0.35, 0.4, 0.92], sc: 0.92 },
        { pos: [0.24, -0.42, -0.1], rot: [-0.3, -0.5, -0.88], sc: 0.92 },
        { pos: [0.02, -0.42, -0.22], rot: [0.65, 0.2, 0.15], sc: 0.9 },
        { pos: [-0.28, 0.14, -0.14], rot: [0.25, 0.7, 0.78], sc: 0.98 },
        { pos: [0.28, 0.16, 0.16], rot: [-0.35, -0.4, -0.72], sc: 0.98 },
        { pos: [-0.04, 0.56, 0.06], rot: [0.18, 0.5, -0.14], sc: 1.02 },
        { pos: [0.04, 1.02, -0.04], rot: [0.06, -0.3, 0.08], sc: 1.0 },
      ];
      stackSpecs.forEach((s) => {
        const mini = createMiniAlfajorGroup(cookieMat, fillingMat, coconutRimMat, s.sc);
        mini.position.set(...s.pos);
        mini.rotation.set(...s.rot);
        this.alfajorLayers.filling.add(mini);
      });

      // Crystal-clear PET dome lid capping the stacked alfajores
      const domePts = [
        new THREE.Vector2(0.99, 0.8),
        new THREE.Vector2(0.96, 0.86),
        new THREE.Vector2(0.88, 1.1),
        new THREE.Vector2(0.68, 1.38),
        new THREE.Vector2(0.36, 1.56),
        new THREE.Vector2(0.0, 1.62),
      ];
      const domeLid = new THREE.Mesh(new THREE.LatheGeometry(domePts, 56), this.petMaterial);
      this.alfajorLayers.topCookie.add(domeLid);
      return;
    }

    // -------- HERO INDIVIDUAL ALFAJOR DE MAICENA (ULTRA-REALISTIC) --------
    const shellGeo = createMaicenaShellGeometry(1.0, 0.34);

    // Bottom delicate velvety maicena shell
    const botShell = new THREE.Mesh(shellGeo, cookieMat);
    botShell.rotation.x = Math.PI;
    botShell.position.y = -0.23;
    botShell.castShadow = true;
    botShell.receiveShadow = true;
    this.alfajorLayers.bottomCookie.add(botShell);

    // Top delicate velvety maicena shell
    const topShell = new THREE.Mesh(shellGeo, cookieMat);
    topShell.position.y = 0.23;
    topShell.castShadow = true;
    topShell.receiveShadow = true;
    this.alfajorLayers.topCookie.add(topShell);

    // Thick, pillowy bulging Dulce de Leche / Pistachio / Chocolate core
    const fillPts = [
      new THREE.Vector2(0.0, -0.25),
      new THREE.Vector2(0.92, -0.25),
      new THREE.Vector2(0.985, -0.18),
      new THREE.Vector2(1.015, -0.06),
      new THREE.Vector2(1.022, 0.0),
      new THREE.Vector2(1.015, 0.06),
      new THREE.Vector2(0.985, 0.18),
      new THREE.Vector2(0.92, 0.25),
      new THREE.Vector2(0.0, 0.25),
    ];
    const fillMesh = new THREE.Mesh(new THREE.LatheGeometry(fillPts, 64), fillingMat);
    this.alfajorLayers.filling.add(fillMesh);

    // 320 Fine 3D shredded coconut flakes (or crushed pistachio/cocoa nibs) that separate cleanly into a loose halo!
    const wispCount = 320;
    const wispGeo =
      preset.rimType === 'pistachio'
        ? new THREE.SphereGeometry(0.038, 8, 6)
        : createCoconutWispGeometry();
    const wispMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.72,
    });
    const instancedWisps = new THREE.InstancedMesh(wispGeo, wispMat, wispCount);

    const palette =
      preset.rimType === 'pistachio'
        ? [new THREE.Color('#7C9154'), new THREE.Color('#99B06B'), new THREE.Color('#5F733D'), new THREE.Color('#C4AF72')]
        : preset.rimType === 'cocoa'
          ? [new THREE.Color('#3B1B0D'), new THREE.Color('#592E18'), new THREE.Color('#2A1107'), new THREE.Color('#704026')]
          : [new THREE.Color('#FFFFFF'), new THREE.Color('#FCF8F0'), new THREE.Color('#F5ECDC'), new THREE.Color('#FFFDF8')];

    const dummy = new THREE.Object3D();
    for (let i = 0; i < wispCount; i++) {
      // Deterministic pseudo-random distribution hugging the bulging dulce de leche rim
      const h1 = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
      const r1 = h1 - Math.floor(h1);
      const h2 = Math.sin(i * 45.164 + 11.42) * 29341.213;
      const r2 = h2 - Math.floor(h2);
      const h3 = Math.sin(i * 93.719 + 4.81) * 18423.77;
      const r3 = h3 - Math.floor(h3);

      const angle = (i / wispCount) * Math.PI * 2 + (r1 - 0.5) * 0.08;
      const yOff = (r2 - 0.5) * 0.36;
      const radialBulge = 1.02 + Math.cos(yOff * 3.8) * 0.015 + r3 * 0.022;

      dummy.position.set(Math.cos(angle) * radialBulge, yOff, Math.sin(angle) * radialBulge);
      dummy.lookAt(Math.cos(angle) * 2.5, yOff + (r1 - 0.5) * 0.4, Math.sin(angle) * 2.5);
      dummy.rotateZ((r2 - 0.5) * Math.PI);
      dummy.rotateX((r3 - 0.5) * 0.55);

      if (preset.rimType === 'pistachio') {
        dummy.scale.set(0.8 + r1 * 0.9, 0.55 + r2 * 0.5, 0.7 + r3 * 0.8);
      } else {
        dummy.scale.set(0.75 + r1 * 0.75, 0.85 + r2 * 0.65, 0.9 + r3 * 0.5);
      }
      dummy.updateMatrix();
      instancedWisps.setMatrixAt(i, dummy.matrix);
      instancedWisps.setColorAt(i, palette[i % palette.length]);
    }
    instancedWisps.instanceMatrix.needsUpdate = true;
    if (instancedWisps.instanceColor) instancedWisps.instanceColor.needsUpdate = true;
    this.alfajorLayers.rimFlakes.add(instancedWisps);
  }

  // ==================== MODEL 4: MARQUESA ARTESANAL EN CAPAS ====================
  buildMarquesaModel(preset) {
    this.clearGroup(this.marquesaLayers.plate);
    this.clearGroup(this.marquesaLayers.glaze);
    this.clearGroup(this.marquesaLayers.garnish);
    this.marquesaLayers.layers.forEach((g) => this.marquesaRoot.remove(g));
    this.marquesaLayers.layers = [];

    // Warm stoneware boutique plate under the marquesa
    const plate = new THREE.Mesh(
      new THREE.CylinderGeometry(1.36, 1.15, 0.09, 48),
      new THREE.MeshStandardMaterial({ color: 0xf4ebdc, roughness: 0.38 })
    );
    plate.position.y = -0.66;
    this.marquesaLayers.plate.add(plate);

    const biscuitTex = getPastryTextures('crumble', preset.biscuitColor, '#b88547');
    const biscuitMat = new THREE.MeshStandardMaterial({
      map: biscuitTex.map,
      bumpMap: biscuitTex.bumpMap,
      bumpScale: 0.03,
      roughness: 0.82,
    });

    const creamTex = getPastryTextures('cream', preset.creamColor, preset.glazeColor);
    const creamMat = new THREE.MeshPhysicalMaterial({
      map: creamTex.map,
      bumpMap: creamTex.bumpMap,
      bumpScale: 0.015,
      roughness: 0.25,
      clearcoat: 0.45,
    });

    // 6 alternating layers of softened María biscuit + dense silky cream
    const specs = [
      { y: -0.52, h: 0.13, mat: biscuitMat, size: 1.44 },
      { y: -0.35, h: 0.17, mat: creamMat, size: 1.47 },
      { y: -0.17, h: 0.13, mat: biscuitMat, size: 1.44 },
      { y: 0.0, h: 0.17, mat: creamMat, size: 1.47 },
      { y: 0.18, h: 0.13, mat: biscuitMat, size: 1.44 },
      { y: 0.35, h: 0.16, mat: creamMat, size: 1.47 },
    ];

    specs.forEach((s) => {
      const g = new THREE.Group();
      const mesh = new THREE.Mesh(createRoundedSquareLayerGeometry(s.size, s.h, 0.14), s.mat);
      mesh.position.y = s.y;
      g.add(mesh);
      this.marquesaRoot.add(g);
      this.marquesaLayers.layers.push(g);
    });

    // Glossy top glaze cap
    const glazeMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(preset.glazeColor),
      roughness: 0.12,
      clearcoat: 0.96,
      clearcoatRoughness: 0.08,
    });
    const glazeTop = new THREE.Mesh(createRoundedSquareLayerGeometry(1.5, 0.1, 0.16), glazeMat);
    glazeTop.position.y = 0.5;
    this.marquesaLayers.glaze.add(glazeTop);

    // Flavor-specific 3D garnish on top of the Marquesa
    const topY = 0.56;
    if (preset.garnish === 'hazelnut') {
      const nutMat = new THREE.MeshStandardMaterial({ color: 0xc99254, roughness: 0.48 });
      const skinMat = new THREE.MeshStandardMaterial({ color: 0x6b3e1f, roughness: 0.65 });
      const nutPos = [
        [-0.22, 0.08, 0.16],
        [0.18, 0.08, 0.12],
        [0.02, 0.08, -0.2],
        [-0.28, 0.08, -0.18],
        [0.26, 0.08, -0.14],
      ];
      nutPos.forEach(([x, y, z], i) => {
        const nut = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), i % 2 === 0 ? nutMat : skinMat);
        nut.position.set(x, topY + y, z);
        nut.scale.set(1.1, 0.78, 0.95);
        this.marquesaLayers.garnish.add(nut);
      });
    } else if (preset.garnish === 'samba') {
      // Piped chocolate cream rosettes + pink crispy strawberry crunch bits!
      const crunchMat = new THREE.MeshStandardMaterial({ color: 0xd96678, roughness: 0.68 });
      for (let i = 0; i < 4; i++) {
        const x = (i % 2 === 0 ? -1 : 1) * 0.34;
        const z = (i < 2 ? -1 : 1) * 0.34;
        const sw = new THREE.Mesh(this.swirlGeo, creamMat);
        sw.position.set(x, topY, z);
        sw.scale.set(0.45, 0.52, 0.45);
        this.marquesaLayers.garnish.add(sw);
      }
      const crumbGeo = new THREE.DodecahedronGeometry(0.048, 0);
      for (let i = 0; i < 28; i++) {
        const a = i * 2.4;
        const d = Math.sqrt(i / 28) * 0.52;
        const bit = new THREE.Mesh(crumbGeo, crunchMat);
        bit.position.set(Math.cos(a) * d, topY + 0.04, Math.sin(a) * d);
        bit.rotation.set(i, i * 0.7, 0);
        this.marquesaLayers.garnish.add(bit);
      }
    } else if (preset.garnish === 'peanut') {
      const peanutMat = new THREE.MeshStandardMaterial({ color: 0xd9a762, roughness: 0.56 });
      const pGeo = new THREE.CapsuleGeometry(0.055, 0.07, 6, 10);
      for (let i = 0; i < 22; i++) {
        const a = i * 2.39996;
        const d = 0.06 + Math.sqrt(i / 22) * 0.56;
        const p = new THREE.Mesh(pGeo, peanutMat);
        p.position.set(Math.cos(a) * d, topY + 0.05, Math.sin(a) * d);
        p.rotation.set(Math.PI / 2, a, i * 0.4);
        this.marquesaLayers.garnish.add(p);
      }
    } else {
      // Lemon marquesa: chantilly cloud + candied lemon slice
      const chantilly = new THREE.MeshPhysicalMaterial({ color: 0xfffaf3, roughness: 0.28, clearcoat: 0.3 });
      const cloud = createWhippedCloudGroup(chantilly, 0, 0.85);
      cloud.position.y = topY;
      this.marquesaLayers.garnish.add(cloud);

      const slice = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.24, 0.04, 24),
        new THREE.MeshPhysicalMaterial({ color: 0xe6c343, roughness: 0.18, clearcoat: 0.8 })
      );
      slice.position.set(0.08, topY + 0.24, 0.04);
      slice.rotation.set(0.45, 0.2, 0.85);
      this.marquesaLayers.garnish.add(slice);
    }
  }

  initParticles() {
    const count = 26;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const palette = [new THREE.Color('#D9B44A'), new THREE.Color('#9B6A43'), new THREE.Color('#C7A47E')];

    this.particleMeta = [];
    for (let i = 0; i < count; i++) {
      const radius = 1.45 + Math.random() * 0.95;
      const angle = Math.random() * Math.PI * 2;
      const y = (Math.random() - 0.5) * 2.1;
      const speed = 0.08 + Math.random() * 0.14;
      this.particleMeta.push({ radius, angle, y, speed, phase: Math.random() * Math.PI * 2 });

      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = Math.sin(angle) * radius;

      const c = palette[i % palette.length];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.11,
      map: createSoftParticleTexture(),
      vertexColors: true,
      transparent: true,
      opacity: 0.34,
      alphaTest: 0.02,
      sizeAttenuation: true,
      depthWrite: false,
    });

    this.particles = new THREE.Points(geo, mat);
    this.root.add(this.particles);
  }

  clearGroup(group) {
    const disposed = new Set();
    const disposeTree = (obj) => {
      if (obj.children && obj.children.length > 0) {
        [...obj.children].forEach(disposeTree);
      }
      if (obj.geometry && obj.geometry !== this.swirlGeo && !disposed.has(obj.geometry)) {
        disposed.add(obj.geometry);
        obj.geometry.dispose();
      }
    };
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      disposeTree(child);
    }
  }

  applyConfig(partialState, animateBounce = true) {
    const prev = { ...this.state };
    this.state = { ...this.state, ...partialState };

    const type = this.state.productType || 'cucharable';
    this.cucharableRoot.visible = type === 'cucharable';
    this.galletaRoot.visible = type === 'galleta';
    this.alfajorRoot.visible = type === 'alfajor';
    this.marquesaRoot.visible = type === 'marquesa';

    if (animateBounce && prev.productType !== type) {
      this.layerBounce.productPop = 0.42;
      this.targetUserRotY = 0;
    }

    if (type === 'cucharable') {
      const cupCfg = CUP_STYLES[this.state.cup] || CUP_STYLES['10oz'];
      const baseCfg = BASES[this.state.base] || BASES['chocolate-matilda'];
      const creamCfg = CREAMS[this.state.cream] || CREAMS['trufa-sedosa'];
      const toppingCfg = TOPPINGS[this.state.topping] || TOPPINGS['trufa-cacao'];

      if (!animateBounce || prev.cup !== this.state.cup || this.groups.lid.children.length === 0) {
        this.buildLid(cupCfg.lidType);
        if (animateBounce) {
          this.layerBounce.lid = 0.55;
          this.layerBounce.cup = 0.18;
        }
      }

      if (
        !animateBounce ||
        prev.base !== this.state.base ||
        prev.cream !== this.state.cream ||
        prev.topping !== this.state.topping ||
        this.groups.base.children.length === 0
      ) {
        this.buildInternalLayers(baseCfg, creamCfg, toppingCfg);
        if (animateBounce) {
          if (prev.base !== this.state.base) {
            this.layerBounce.base = 0.42;
            this.layerBounce.sponge2 = 0.55;
          }
          if (prev.cream !== this.state.cream) {
            this.layerBounce.cream1 = 0.48;
            this.layerBounce.cream2 = 0.62;
          }
          if (prev.topping !== this.state.topping) {
            this.layerBounce.ganache = 0.42;
            this.layerBounce.toppings = 0.72;
            this.layerBounce.lid = 0.48;
          }
        }
      }
      this.targetHeightScale = cupCfg.heightScale;
    } else if (type === 'galleta') {
      const preset = GALLETA_PRESETS.find((g) => g.id === this.state.galletaId) || GALLETA_PRESETS[0];
      this.buildGalletaModel(preset);
      this.targetHeightScale = 1.0;
      if (animateBounce) this.layerBounce.productPop = 0.36;
    } else if (type === 'alfajor') {
      const preset = ALFAJOR_PRESETS.find((a) => a.id === this.state.alfajorId) || ALFAJOR_PRESETS[0];
      this.buildAlfajorModel(preset);
      this.targetHeightScale = 1.0;
      if (animateBounce) this.layerBounce.productPop = 0.36;
    } else if (type === 'marquesa') {
      const preset = MARQUESA_PRESETS.find((m) => m.id === this.state.marquesaId) || MARQUESA_PRESETS[0];
      this.buildMarquesaModel(preset);
      this.targetHeightScale = 1.0;
      if (animateBounce) this.layerBounce.productPop = 0.36;
    }
  }

  setManualExplode(flag) {
    this.state.manualExplode = Boolean(flag);
  }

  setModalOpen(open) {
    this.isModalOpen = Boolean(open);
    if (this.isModalOpen) {
      this.modalExplode = false;
      this.targetUserRotY = 0;
      this.userRotY = 0;
      this.targetUserRotX = 0;
      this.userRotX = 0;
      this.snapNextFrame = true;
      this.layerBounce.productPop = 0.32;
    }
  }

  setModalExplode(flag) {
    this.modalExplode = Boolean(flag);
  }

  domRectToWorld(rect) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;

    const ndcX = (cx / vw) * 2 - 1;
    const ndcY = -(cy / vh) * 2 + 1;

    const vFov = THREE.MathUtils.degToRad(this.camera.fov);
    const dist = this.camera.position.z;
    const visH = 2 * Math.tan(vFov / 2) * dist;
    const visW = visH * this.camera.aspect;

    const worldX = ndcX * (visW * 0.5);
    const worldY = ndcY * (visH * 0.5) + this.camera.position.y * 0.1;

    const boxWorldH = (rect.height / vh) * visH;
    const boxWorldW = (rect.width / vw) * visW;
    const fitDim = Math.min(boxWorldH * 0.66, boxWorldW * 0.76);
    const scale = clamp(fitDim / 2.75, 0.42, 1.15);

    return { x: worldX, y: worldY, scale };
  }

  /**
   * Clean 2-zone scroll choreography for our balanced layout:
   * Zone A: Hero (#inicio) -> fades out cleanly while browsing Catálogo Oficial (#catalogo)
   * Zone B: Taller 3D (#taller) -> glides seamlessly into Precisión al Gramo (#precision) -> fades out before Galería
   */
  updateScrollChoreography() {
    if (this.isModalOpen && this.anchors.modal) {
      const modalRect = this.anchors.modal.getBoundingClientRect();
      if (modalRect.width > 10 && modalRect.height > 10) {
        const modalTarget = this.domRectToWorld(modalRect);
        return {
          x: modalTarget.x,
          y: modalTarget.y,
          scale: modalTarget.scale,
          explode: this.modalExplode ? 0.92 : 0,
          rotY: 0,
          tiltX: this.modalExplode ? 0.24 : 0.2,
          opacity: 1,
        };
      }
    }

    const vh = window.innerHeight;
    const heroRect = this.anchors.hero?.getBoundingClientRect();
    const builderRect = this.anchors.builder?.getBoundingClientRect();
    const precisionSection = this.anchors.precisionSection;
    const precisionRect = this.anchors.precision?.getBoundingClientRect();

    if (!heroRect || !builderRect || !precisionSection || !precisionRect) {
      return { x: 1.5, y: 0, scale: 1, explode: 0, rotY: 0, tiltX: 0.16, opacity: 1 };
    }

    // Zone A: Hero is still on screen and Builder hasn't entered yet
    if (heroRect.bottom > -vh * 0.1 && builderRect.top > vh * 0.95) {
      const heroTarget = this.domRectToWorld(heroRect);
      const heroFade = smoothstep(-vh * 0.05, vh * 0.28, heroRect.bottom);
      return {
        x: heroTarget.x,
        y: heroTarget.y,
        scale: heroTarget.scale,
        explode: 0,
        rotY: 0,
        tiltX: this.state.productType === 'cucharable' ? 0.14 : 0.28,
        opacity: heroFade,
      };
    }

    // Zone B: Taller 3D -> Precisión al Gramo
    const builderTarget = this.domRectToWorld(builderRect);
    const precisionTarget = this.domRectToWorld(precisionRect);
    const pSecRect = precisionSection.getBoundingClientRect();
    const totalScrollable = Math.max(1, pSecRect.height - vh);
    const precisionProgress = clamp(-pSecRect.top / totalScrollable, 0, 1);

    const builderFadeIn = smoothstep(vh * 1.0, vh * 0.68, builderRect.top);
    const precisionFadeOut = 1 - smoothstep(vh * 0.28, -vh * 0.22, precisionRect.bottom);

    // Smooth glide from Taller (#builder) -> Precisión (#precision)
    const toPrecisionByTop = smoothstep(vh * 0.95, vh * 0.25, pSecRect.top);
    const toPrecisionByBuilderEnd = smoothstep(vh * 0.55, vh * 0.05, builderRect.bottom);
    const toPrecision = Math.max(toPrecisionByTop, toPrecisionByBuilderEnd);

    const x = lerp(builderTarget.x, precisionTarget.x, toPrecision);
    const y = lerp(builderTarget.y, precisionTarget.y, toPrecision);
    const scale = lerp(builderTarget.scale, precisionTarget.scale, toPrecision);

    let explode = 0;
    if (toPrecision > 0.25) {
      const openPhase = smoothstep(0.04, 0.28, precisionProgress);
      const closePhase = 1 - smoothstep(0.8, 0.97, precisionProgress);
      explode = openPhase * closePhase * toPrecision;
    }

    if (this.onScrollBeatChange) {
      const beatIndex =
        precisionProgress < 0.25 ? 0 : precisionProgress < 0.52 ? 1 : precisionProgress < 0.78 ? 2 : 3;
      if (beatIndex !== this.lastBeatIndex) {
        this.lastBeatIndex = beatIndex;
        this.onScrollBeatChange(beatIndex, precisionProgress);
      }
    }

    if (this.state.manualExplode && toPrecision < 0.45) {
      explode = Math.max(explode, 0.92);
    }

    const baseTilt = this.state.productType === 'cucharable' ? 0.14 : 0.28;
    const scrollRotY = precisionProgress * Math.PI * 1.15 * toPrecision;
    const tiltX = lerp(baseTilt, baseTilt + 0.1, explode);
    const opacity = clamp(builderFadeIn * precisionFadeOut, 0, 1);

    return { x, y, scale, explode, rotY: scrollRotY, tiltX, opacity };
  }

  bindEvents() {
    window.addEventListener('resize', this.handleResize);

    const interactiveEls = [
      this.anchors.hero,
      this.anchors.precision,
      this.anchors.builder,
      this.anchors.modal,
    ].filter(Boolean);

    const onPointerDown = (e) => {
      this.isDragging = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    };
    interactiveEls.forEach((el) => el.addEventListener('pointerdown', onPointerDown));

    window.addEventListener('pointermove', (e) => {
      this.pointerNormX = (e.clientX / window.innerWidth) * 2 - 1;
      this.pointerNormY = (e.clientY / window.innerHeight) * 2 - 1;

      if (!this.isDragging) return;
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;

      this.targetUserRotY += dx * 0.011;
      this.targetUserRotX = clamp(this.targetUserRotX + dy * 0.006, -0.35, 0.45);
    });

    window.addEventListener('pointerup', () => {
      this.isDragging = false;
    });
    window.addEventListener('pointercancel', () => {
      this.isDragging = false;
    });
  }

  handleResize = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  animate = () => {
    requestAnimationFrame(this.animate);

    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.getElapsedTime();

    const target = this.updateScrollChoreography();

    if (this.snapNextFrame || (this.currentOpacity < 0.02 && target.opacity > 0.02)) {
      this.currentPos.set(target.x, target.y, 0);
      this.currentScale = target.scale;
      this.currentExplode = target.explode;
      this.currentOpacity = target.opacity;
      this.snapNextFrame = false;
    } else {
      const smooth = 1 - Math.exp(-8.5 * dt);
      this.currentPos.x = lerp(this.currentPos.x, target.x, smooth);
      this.currentPos.y = lerp(this.currentPos.y, target.y, smooth);
      this.currentScale = lerp(this.currentScale, target.scale, smooth);
      this.currentExplode = lerp(this.currentExplode, target.explode, smooth);
      this.currentOpacity = lerp(this.currentOpacity, target.opacity, smooth);
    }

    this.canvas.style.opacity = this.currentOpacity.toFixed(3);
    if (this.currentOpacity < 0.01) {
      return;
    }

    Object.keys(this.layerBounce).forEach((key) => {
      if (this.layerBounce[key] > 0.001) {
        this.layerBounce[key] *= Math.exp(-9.5 * dt);
      } else {
        this.layerBounce[key] = 0;
      }
    });

    const floatY = Math.sin(elapsed * 1.55) * 0.045;
    const explodeZoom = 1 - this.currentExplode * 0.22;
    const popBoost = 1 + this.layerBounce.productPop * 0.16;
    const finalScale = this.currentScale * explodeZoom * popBoost;
    this.root.position.set(
      this.currentPos.x,
      this.currentPos.y + floatY - this.currentExplode * 0.08 + this.layerBounce.productPop * 0.2,
      0
    );

    const hScale = this.targetHeightScale || 1.0;
    this.root.scale.set(finalScale, finalScale * hScale, finalScale);

    if (!this.isDragging) {
      this.targetUserRotX = lerp(this.targetUserRotX, 0, dt * 2.4);
    }
    this.userRotY = lerp(this.userRotY, this.targetUserRotY, 1 - Math.exp(-10 * dt));
    this.userRotX = lerp(this.userRotX, this.targetUserRotX, 1 - Math.exp(-10 * dt));

    const gentleSway =
      this.state.productType === 'cucharable'
        ? Math.sin(elapsed * 0.65) * 0.22
        : elapsed * 0.32;
    this.productPivot.rotation.y = target.rotY + gentleSway + this.userRotY + this.pointerNormX * 0.16;
    this.productPivot.rotation.x = target.tiltX + this.userRotX + this.pointerNormY * 0.06;

    // Apply layer explosion physics tailored to whichever product is active!
    const ex = this.currentExplode;
    if (this.state.productType === 'cucharable') {
      this.groups.cup.position.y = -0.52 * ex + this.layerBounce.cup;
      this.groups.base.position.y = -0.32 * ex + this.layerBounce.base;
      this.groups.cream1.position.y = -0.06 * ex + this.layerBounce.cream1;
      this.groups.sponge2.position.y = 0.2 * ex + this.layerBounce.sponge2;
      this.groups.cream2.position.y = 0.44 * ex + this.layerBounce.cream2;
      this.groups.ganache.position.y = 0.66 * ex + this.layerBounce.ganache;
      this.groups.toppings.position.y = 0.88 * ex + this.layerBounce.toppings;
      this.groups.lid.position.y = 1.18 * ex + this.layerBounce.lid;
    } else if (this.state.productType === 'galleta') {
      this.galletaLayers.bottom.position.y = -0.45 * ex;
      this.galletaLayers.core.position.y = 0.02 * ex;
      this.galletaLayers.top.position.y = 0.48 * ex;
      this.galletaLayers.chunks.position.y = 0.78 * ex;
    } else if (this.state.productType === 'alfajor') {
      this.alfajorLayers.bottomCookie.position.y = -0.62 * ex;
      this.alfajorLayers.filling.position.y = 0.0 * ex;
      this.alfajorLayers.rimFlakes.position.y = 0.02 * ex;
      const rimSpread = 1 + 0.26 * ex;
      this.alfajorLayers.rimFlakes.scale.set(rimSpread, 1, rimSpread);
      this.alfajorLayers.topCookie.position.y = 0.62 * ex;
    } else if (this.state.productType === 'marquesa') {
      this.marquesaLayers.plate.position.y = -0.42 * ex;
      this.marquesaLayers.layers.forEach((layerGroup, idx) => {
        layerGroup.position.y = (idx - 2.4) * 0.2 * ex;
      });
      this.marquesaLayers.glaze.position.y = 0.78 * ex;
      this.marquesaLayers.garnish.position.y = 1.05 * ex;
    }

    this.shadowPlane.position.y = -0.96 - 0.28 * ex;
    this.shadowPlane.material.opacity = clamp(0.88 - ex * 0.35, 0.25, 0.9);
    const shScale = 1 + ex * 0.16;
    this.shadowPlane.scale.set(shScale, shScale, 1);

    const posAttr = this.particles.geometry.attributes.position;
    for (let i = 0; i < this.particleMeta.length; i++) {
      const m = this.particleMeta[i];
      const a = m.angle + elapsed * m.speed;
      const r = m.radius * (1 + ex * 0.2);
      posAttr.setXYZ(
        i,
        Math.cos(a) * r,
        m.y + Math.sin(elapsed * 0.85 + m.phase) * 0.14,
        Math.sin(a) * r
      );
    }
    posAttr.needsUpdate = true;

    this.renderer.render(this.scene, this.camera);
  };
}
