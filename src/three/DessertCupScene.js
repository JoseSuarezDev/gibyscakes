import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { BASES, CREAMS, CUP_STYLES, TOPPINGS } from '../data/catalog.js';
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

/**
 * Exact outer radius of the Giby's Cakes stout PET dessert cup at height y in [-0.82, 0.82].
 * Matches the real cup proportions: wide generous mouth, gentle taper, rounded U-bottom.
 */
function cupRadiusAtY(y) {
  const clampedY = clamp(y, -0.82, 0.82);
  if (clampedY < -0.62) {
    // Rounded U-bottom curve
    const t = (clampedY + 0.82) / 0.20; // 0 at very bottom, 1 at -0.62
    return lerp(0.50, 0.67, Math.pow(t, 0.55));
  }
  const t = (clampedY + 0.62) / 1.44;
  return lerp(0.67, 0.94, t);
}

/**
 * Organic artisan wave offset along the cup perimeter so adjacent cake & cream layers
 * interlock naturally (like real spooned/piped dessert pressed against clear PET).
 */
function seamWave(theta, amp, phase) {
  if (amp === 0) return 0;
  return (
    amp *
    (0.55 * Math.sin(theta * 3 + phase) +
      0.30 * Math.cos(theta * 5 - phase * 1.4) +
      0.15 * Math.sin(theta * 8 + phase * 0.7))
  );
}

/**
 * Builds a single flush internal dessert layer that strictly conforms to `cupRadiusAtY(y) - inset`
 * so ZERO cream or cake can ever protrude outside the PET cup or clip the Giby's sticker.
 */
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
    const rawY = pos.getY(i); // [-0.5, +0.5]
    const z = pos.getZ(i);

    const radialFrac = Math.sqrt(x * x + z * z); // 0 at cap center, 1 on side wall
    const theta = Math.atan2(z, x);
    const v = rawY + 0.5; // 0 at bottom, 1 at top

    // Smooth wavy seam at perimeter, gently flattening toward the interior center
    const edgeWeight = Math.min(1, radialFrac * 1.15);
    const localBot = yBot + seamWave(theta, waveBotAmp, waveBotPhase) * edgeWeight;
    const localTop = yTop + seamWave(theta, waveTopAmp, waveTopPhase) * edgeWeight;
    const y = lerp(localBot, localTop, v);

    const targetR = Math.max(0.01, cupRadiusAtY(y) - inset);
    if (radialFrac > 0.0001) {
      const scale = (radialFrac * targetR) / radialFrac;
      pos.setX(i, (x / radialFrac) * radialFrac * scale);
      pos.setZ(i, (z / radialFrac) * radialFrac * scale);
    }
    pos.setY(i, y);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a soft, billowing whipped-cream cloud (used for lush artisan chantilly peaks,
 * NOT spiky sharp cones).
 */
function createWhippedCloudGroup(material, sideBiasX = 0, scale = 1.0) {
  const group = new THREE.Group();
  const puffs = [
    { pos: [0.0, 0.14, 0.0], sc: [0.34, 0.22, 0.32] },
    { pos: [-0.20, 0.10, 0.14], sc: [0.27, 0.18, 0.26] },
    { pos: [0.16, 0.11, 0.16], sc: [0.24, 0.16, 0.24] },
    { pos: [-0.14, 0.13, -0.17], sc: [0.26, 0.19, 0.25] },
    { pos: [0.14, 0.12, -0.14], sc: [0.23, 0.17, 0.23] },
    { pos: [-0.04, 0.25, 0.02], sc: [0.21, 0.15, 0.20] },
    { pos: [-0.18, 0.21, 0.05], sc: [0.16, 0.13, 0.16] },
    { pos: [0.06, 0.30, -0.04], sc: [0.12, 0.11, 0.12] },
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

/**
 * Creates a smooth sculpted ganache / chocolate frosting swirl crown (like the real Matilda dome cup).
 */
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

export class DessertCupScene {
  constructor(canvas, anchors) {
    this.canvas = canvas;
    this.anchors = anchors;

    this.state = {
      cup: '10oz',
      base: 'chocolate-matilda',
      cream: 'trufa-sedosa',
      topping: 'trufa-cacao',
      manualExplode: false,
    };

    // Interactive orbit & spring physics
    this.userRotY = 0;
    this.targetUserRotY = 0;
    this.userRotX = 0;
    this.targetUserRotX = 0;
    this.isDragging = false;
    this.lastPointerX = 0;
    this.lastPointerY = 0;
    this.pointerNormX = 0;
    this.pointerNormY = 0;

    // Layer drop-in bounce springs
    this.layerBounce = {
      cup: 0,
      base: 0,
      cream1: 0,
      sponge2: 0,
      cream2: 0,
      ganache: 0,
      toppings: 0,
      lid: 0,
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
    // Rich photographic studio lighting (keeps dark chocolate deep and glossy, not washed out)
    const hemi = new THREE.HemisphereLight(0xfff6eb, 0x6b4730, 0.48);
    this.scene.add(hemi);

    // Warm golden window key light from upper right-front
    const keyLight = new THREE.DirectionalLight(0xfff5e8, 2.35);
    keyLight.position.set(4.2, 6.8, 5.8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 18;
    keyLight.shadow.bias = -0.0005;
    this.scene.add(keyLight);

    // Soft warm bounce fill from left
    const fillLight = new THREE.DirectionalLight(0xf6dfC4, 0.72);
    fillLight.position.set(-5.2, 2.5, 4.0);
    this.scene.add(fillLight);

    // Crisp specular back-rim light to illuminate the transparent PET cup edges & dome facets
    const rimLight = new THREE.DirectionalLight(0xffffff, 1.55);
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

    this.cupAssembly = new THREE.Group();
    this.root.add(this.cupAssembly);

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

    Object.values(this.groups).forEach((g) => this.cupAssembly.add(g));

    // Crystal-clear PET plastic material with crisp specular reflections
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

  buildCupShell() {
    this.clearGroup(this.groups.cup);

    // Smooth stout PET cup wall matching cupRadiusAtY(y)
    const profile = [];
    profile.push(new THREE.Vector2(0.0, -0.82));
    const steps = 28;
    for (let i = 0; i <= steps; i++) {
      const y = lerp(-0.82, 0.82, i / steps);
      profile.push(new THREE.Vector2(cupRadiusAtY(y), y));
    }
    // Crisp rolled lip flange at top of cup
    profile.push(new THREE.Vector2(1.01, 0.83));
    profile.push(new THREE.Vector2(1.02, 0.86));
    profile.push(new THREE.Vector2(0.95, 0.87));

    const cupGeo = new THREE.LatheGeometry(profile, 64);
    const cupMesh = new THREE.Mesh(cupGeo, this.petMaterial);
    cupMesh.renderOrder = 10;
    this.groups.cup.add(cupMesh);

    // Subtle crisp rolled lip highlight ring
    const rimMesh = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.02, 14, 64), this.petRimMaterial);
    rimMesh.rotation.x = Math.PI / 2;
    rimMesh.position.y = 0.85;
    rimMesh.renderOrder = 11;
    this.groups.cup.add(rimMesh);

    // Bottom curved crystal thickness highlight
    const baseRing = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.015, 10, 48), this.petRimMaterial);
    baseRing.rotation.x = Math.PI / 2;
    baseRing.position.y = -0.78;
    baseRing.renderOrder = 11;
    this.groups.cup.add(baseRing);

    // 1:1 Perfect Circular Giby's Cakes Sticker strictly OUTSIDE the PET wall (ZERO clipping!)
    const stickerCenterY = -0.04;
    const stickerH = 0.78;
    const yTop = stickerCenterY + stickerH * 0.5;
    const yBot = stickerCenterY - stickerH * 0.5;
    const rTop = cupRadiusAtY(yTop) + 0.014;
    const rBot = cupRadiusAtY(yBot) + 0.014;
    const rMid = (rTop + rBot) * 0.5;
    const thetaLength = stickerH / rMid; // Guarantees exact 1:1 circular aspect ratio!

    const stickerGeo = new THREE.CylinderGeometry(
      rTop,
      rBot,
      stickerH,
      40,
      1,
      true,
      -thetaLength * 0.5,
      thetaLength
    );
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

    // Molded crystal snap collar sitting flush on the cup rim
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.995, 0.026, 14, 64), this.petRimMaterial);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.87;
    collar.renderOrder = 15;
    this.groups.lid.add(collar);

    const flange = new THREE.Mesh(
      new THREE.CylinderGeometry(1.03, 1.03, 0.04, 64, 1, true),
      this.petRimMaterial
    );
    flange.position.y = 0.855;
    flange.renderOrder = 15;
    this.groups.lid.add(flange);

    if (lidType === 'dome') {
      // Rounded bakery dome lid (12 oz Domo — like real Matilda dome photo)
      const domeGeo = new THREE.SphereGeometry(0.96, 52, 24, 0, Math.PI * 2, 0, Math.PI * 0.46);
      const dome = new THREE.Mesh(domeGeo, this.petMaterial);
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
      // Tapered crystalline flat-top bakery lid (10 oz Tapa Diamante — exact match to the right cup in real photo!)
      const pts = [
        new THREE.Vector2(0.99, 0.87),
        new THREE.Vector2(0.95, 0.94),
        new THREE.Vector2(0.75, 1.32),
        new THREE.Vector2(0.68, 1.37),
        new THREE.Vector2(0.0, 1.37),
      ];
      const diamondGeo = new THREE.LatheGeometry(pts, 16);
      const diamondMat = this.petMaterial.clone();
      diamondMat.flatShading = true;
      diamondMat.opacity = 0.22;
      const diamond = new THREE.Mesh(diamondGeo, diamondMat);
      diamond.renderOrder = 15;
      this.groups.lid.add(diamond);

      const topBevelRing = new THREE.Mesh(new THREE.TorusGeometry(0.69, 0.011, 10, 16), this.petRimMaterial);
      topBevelRing.rotation.x = Math.PI / 2;
      topBevelRing.position.y = 1.365;
      topBevelRing.renderOrder = 16;
      this.groups.lid.add(topBevelRing);
    } else {
      // Clean flat snap lid (9 oz Clásico)
      const flatPts = [
        new THREE.Vector2(0.0, 0.91),
        new THREE.Vector2(0.86, 0.91),
        new THREE.Vector2(0.89, 0.95),
        new THREE.Vector2(0.97, 0.95),
        new THREE.Vector2(1.00, 0.87),
      ];
      const flatGeo = new THREE.LatheGeometry(flatPts, 56);
      const flatMesh = new THREE.Mesh(flatGeo, this.petMaterial);
      flatMesh.renderOrder = 15;
      this.groups.lid.add(flatMesh);
    }
  }

  buildInternalLayers(baseCfg, creamCfg, toppingCfg) {
    // Organic seam heights inside [-0.79, +0.76] — all interlocking cleanly inside the PET cup!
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

    // 1. Base / Bizcocho inferior (organic crumbly top seam)
    this.clearGroup(this.groups.base);
    const baseMesh = new THREE.Mesh(
      createFlushLayerGeometry({
        yBot: y0,
        yTop: y1,
        waveBotAmp: 0,
        waveTopAmp: 0.055,
        waveTopPhase: 0.6,
        inset: 0.028,
      }),
      baseMat
    );
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;
    this.groups.base.add(baseMesh);

    // 2. Generous velvety cream layer (matches bottom seam of base, wavy top seam)
    this.clearGroup(this.groups.cream1);
    const cream1Mesh = new THREE.Mesh(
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
    );
    cream1Mesh.castShadow = true;
    cream1Mesh.receiveShadow = true;
    this.groups.cream1.add(cream1Mesh);

    // 3. Second moist sponge / crumble ribbon layer (just like the wavy dark crumb band in the real photo!)
    this.clearGroup(this.groups.sponge2);
    const sponge2Mesh = new THREE.Mesh(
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
    );
    sponge2Mesh.castShadow = true;
    sponge2Mesh.receiveShadow = true;
    this.groups.sponge2.add(sponge2Mesh);

    // 4. Second velvety cream layer
    this.clearGroup(this.groups.cream2);
    const cream2Mesh = new THREE.Mesh(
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
    );
    cream2Mesh.castShadow = true;
    cream2Mesh.receiveShadow = true;
    this.groups.cream2.add(cream2Mesh);

    // 5. Mirror-gloss dark ganache / fruit reduction top pour
    this.clearGroup(this.groups.ganache);
    const ganacheMesh = new THREE.Mesh(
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
    );
    ganacheMesh.castShadow = true;
    ganacheMesh.receiveShadow = true;
    this.groups.ganache.add(ganacheMesh);

    // 6. Lush, realistic artisan toppings (staying cleanly inside rim radius 0.86)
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
      // Exact visual signature of the real photo:
      // Pillowy white chantilly cloud on the left + rich mound of crunchy dark chocolate crispies/curls on the right!
      const cloud = createWhippedCloudGroup(chantillyMat, -0.24, 1.05);
      cloud.position.y = topY - 0.02;
      this.groups.toppings.add(cloud);

      // Rich pile of crunchy dark chocolate crispies & curls on the right half
      const crunchColors = [0x3d1e10, 0x522a17, 0x2a1309, 0x6b3b22];
      const crispGeo = new THREE.CapsuleGeometry(0.024, 0.065, 5, 8);
      for (let i = 0; i < 68; i++) {
        const angle = (i * 2.39996) % (Math.PI * 2);
        const radius = Math.sqrt((i % 34) / 34) * 0.42;
        const cx = 0.24 + Math.cos(angle) * radius * 0.92;
        const cz = Math.sin(angle) * radius * 1.05;
        if (cx * cx + cz * cz > 0.72 * 0.72) continue;

        const moundH = Math.max(0, 0.24 - radius * 0.42) + (i % 4) * 0.02;
        const mat = new THREE.MeshStandardMaterial({
          color: crunchColors[i % crunchColors.length],
          roughness: 0.42,
        });
        const piece = new THREE.Mesh(crispGeo, mat);
        piece.position.set(cx, topY + 0.03 + moundH, cz);
        piece.rotation.set(i * 0.7, i * 1.3, i * 0.5);
        piece.castShadow = true;
        this.groups.toppings.add(piece);
      }
    } else if (toppingCfg.style === 'pistachio') {
      // Lush pistachio cream cloud + glossy dark ganache swirl + generous roasted pistachio mound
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
        const mat = new THREE.MeshStandardMaterial({
          color: pColors[i % pColors.length],
          roughness: 0.56,
        });
        const nut = new THREE.Mesh(nutGeo, mat);
        const hBump = dist < 0.32 ? 0.24 : 0.14;
        nut.position.set(Math.cos(a) * dist, topY + 0.04 + hBump * (1 - dist * 0.75), Math.sin(a) * dist);
        nut.scale.set(1.25, 0.62, 0.88);
        nut.rotation.set(i * 0.7, i * 1.1, i * 0.4);
        nut.castShadow = true;
        this.groups.toppings.add(nut);
      }
    } else if (toppingCfg.style === 'oreo') {
      // Fluffy chantilly cloud + upright Oreo cookies + dark cookie crumbs (matches real Trio!)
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
      c1.position.set(-0.08, topY + 0.30, 0.08);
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
      // Soft pillowy meringue cloud + golden biscuit crumble + candied lemon wedge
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
    } else if (toppingCfg.style === 'passionfruit') {
      const cloud = createWhippedCloudGroup(chantillyMat, -0.22, 0.98);
      cloud.position.y = topY - 0.02;
      this.groups.toppings.add(cloud);

      const seedMat = new THREE.MeshPhysicalMaterial({
        color: 0x241307,
        roughness: 0.1,
        clearcoat: 1.0,
      });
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
        p.castShadow = true;
        this.groups.toppings.add(p);
      }
    } else if (toppingCfg.style === 'cherry') {
      const cloud = createWhippedCloudGroup(chantillyMat, 0, 1.12);
      cloud.position.y = topY - 0.02;
      this.groups.toppings.add(cloud);

      const cherryMat = new THREE.MeshPhysicalMaterial({
        color: 0x8e1224,
        roughness: 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
      });
      const cherry = new THREE.Mesh(new THREE.SphereGeometry(0.13, 24, 20), cherryMat);
      cherry.position.set(0, topY + 0.34, 0.02);
      cherry.scale.set(1.06, 0.94, 1.06);
      cherry.castShadow = true;
      this.groups.toppings.add(cherry);

      const stemCurve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(0, topY + 0.43, 0.02),
        new THREE.Vector3(0.05, topY + 0.56, 0.04),
        new THREE.Vector3(0.16, topY + 0.60, 0.0)
      );
      const stem = new THREE.Mesh(
        new THREE.TubeGeometry(stemCurve, 12, 0.01, 8, false),
        new THREE.MeshStandardMaterial({ color: 0x4b5e2e, roughness: 0.6 })
      );
      this.groups.toppings.add(stem);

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

  initParticles() {
    const count = 26;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const palette = [
      new THREE.Color('#D9B44A'),
      new THREE.Color('#9B6A43'),
      new THREE.Color('#C7A47E'),
    ];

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
      opacity: 0.36,
      alphaTest: 0.02,
      sizeAttenuation: true,
      depthWrite: false,
    });

    this.particles = new THREE.Points(geo, mat);
    this.root.add(this.particles);
  }

  clearGroup(group) {
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      if (child.geometry && child.geometry !== this.swirlGeo) {
        child.geometry.dispose();
      }
    }
  }

  applyConfig(partialState, animateBounce = true) {
    const prev = { ...this.state };
    this.state = { ...this.state, ...partialState };

    const cupCfg = CUP_STYLES[this.state.cup] || CUP_STYLES['10oz'];
    const baseCfg = BASES[this.state.base] || BASES['chocolate-matilda'];
    const creamCfg = CREAMS[this.state.cream] || CREAMS['trufa-sedosa'];
    const toppingCfg = TOPPINGS[this.state.topping] || TOPPINGS['trufa-cacao'];

    if (!animateBounce || prev.cup !== this.state.cup) {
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
      prev.topping !== this.state.topping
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
      this.layerBounce.lid = 0.35;
      this.layerBounce.toppings = 0.25;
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

  updateScrollChoreography() {
    // When the mobile 3D quick-view modal is open, anchor the cup squarely inside #modal-3d-anchor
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
          tiltX: this.modalExplode ? 0.2 : 0.14,
          opacity: 1,
        };
      }
    }

    const vh = window.innerHeight;
    const heroRect = this.anchors.hero?.getBoundingClientRect();
    const precisionSection = this.anchors.precisionSection;
    const precisionRect = this.anchors.precision?.getBoundingClientRect();
    const builderRect = this.anchors.builder?.getBoundingClientRect();

    if (!heroRect || !precisionSection || !precisionRect || !builderRect) {
      return { x: 1.5, y: 0, scale: 1, explode: 0, rotY: 0, tiltX: 0.14, opacity: 1 };
    }

    const heroTarget = this.domRectToWorld(heroRect);
    const precisionTarget = this.domRectToWorld(precisionRect);
    const builderTarget = this.domRectToWorld(builderRect);

    const pSecRect = precisionSection.getBoundingClientRect();
    const totalScrollable = Math.max(1, pSecRect.height - vh);
    const precisionProgress = clamp(-pSecRect.top / totalScrollable, 0, 1);

    const toPrecision = smoothstep(vh * 0.85, vh * 0.08, pSecRect.top);
    // Lock 100% into #builder-3d-anchor as soon as Precision exits or Builder enters viewport,
    // preventing the 3D cup from ever hovering over the section title text on mobile or desktop.
    const toBuilderByRect = smoothstep(vh * 1.05, vh * 0.62, builderRect.top);
    const toBuilderByPrecisionEnd = smoothstep(vh * 0.65, vh * 0.12, pSecRect.bottom);
    const toBuilder = Math.max(toBuilderByRect, toBuilderByPrecisionEnd);

    let x = lerp(heroTarget.x, precisionTarget.x, toPrecision);
    let y = lerp(heroTarget.y, precisionTarget.y, toPrecision);
    let scale = lerp(heroTarget.scale, precisionTarget.scale, toPrecision);

    x = lerp(x, builderTarget.x, toBuilder);
    y = lerp(y, builderTarget.y, toBuilder);
    scale = lerp(scale, builderTarget.scale, toBuilder);

    let explode = 0;
    if (toPrecision > 0.05 && toBuilder < 0.85) {
      const openPhase = smoothstep(0.04, 0.28, precisionProgress);
      const closePhase = 1 - smoothstep(0.80, 0.97, precisionProgress);
      explode = openPhase * closePhase * (1 - toBuilder);
    }

    if (this.onScrollBeatChange) {
      const beatIndex =
        precisionProgress < 0.25 ? 0 : precisionProgress < 0.52 ? 1 : precisionProgress < 0.78 ? 2 : 3;
      if (beatIndex !== this.lastBeatIndex) {
        this.lastBeatIndex = beatIndex;
        this.onScrollBeatChange(beatIndex, precisionProgress);
      }
    }

    if (this.state.manualExplode && toBuilder > 0.35) {
      explode = Math.max(explode, 0.92);
    }

    // Keep sticker facing front in Hero & Builder with subtle showcase rotation while scrolling
    const scrollRotY = precisionProgress * Math.PI * 1.15 * (1 - toBuilder);
    const tiltX = lerp(0.14, 0.22, explode);

    const fadeOut = 1 - smoothstep(vh * 0.28, -vh * 0.22, builderRect.bottom);
    const opacity = clamp(fadeOut, 0, 1);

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

    if (this.snapNextFrame) {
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

    const floatY = Math.sin(elapsed * 1.55) * 0.048;
    const explodeZoom = 1 - this.currentExplode * 0.22;
    const finalScale = this.currentScale * explodeZoom;
    this.root.position.set(this.currentPos.x, this.currentPos.y + floatY - this.currentExplode * 0.10, 0);

    const hScale = this.targetHeightScale || 1.0;
    this.root.scale.set(finalScale, finalScale * hScale, finalScale);

    if (!this.isDragging) {
      this.targetUserRotX = lerp(this.targetUserRotX, 0, dt * 2.4);
    }
    this.userRotY = lerp(this.userRotY, this.targetUserRotY, 1 - Math.exp(-10 * dt));
    this.userRotX = lerp(this.userRotX, this.targetUserRotX, 1 - Math.exp(-10 * dt));

    // Gentle front-facing showcase sway so the Giby's Cakes sticker stays proudly visible unless user drags 360°
    const gentleSway = Math.sin(elapsed * 0.65) * 0.22;
    this.cupAssembly.rotation.y = target.rotY + gentleSway + this.userRotY + this.pointerNormX * 0.16;
    this.cupAssembly.rotation.x = target.tiltX + this.userRotX + this.pointerNormY * 0.06;

    Object.keys(this.layerBounce).forEach((key) => {
      if (this.layerBounce[key] > 0.001) {
        this.layerBounce[key] *= Math.exp(-9.5 * dt);
      } else {
        this.layerBounce[key] = 0;
      }
    });

    const ex = this.currentExplode;
    this.groups.cup.position.y = -0.52 * ex + this.layerBounce.cup;
    this.groups.base.position.y = -0.32 * ex + this.layerBounce.base;
    this.groups.cream1.position.y = -0.06 * ex + this.layerBounce.cream1;
    this.groups.sponge2.position.y = 0.20 * ex + this.layerBounce.sponge2;
    this.groups.cream2.position.y = 0.44 * ex + this.layerBounce.cream2;
    this.groups.ganache.position.y = 0.66 * ex + this.layerBounce.ganache;
    this.groups.toppings.position.y = 0.88 * ex + this.layerBounce.toppings;

    // Lid sits snug on the cup at rest (zero gap!) and lifts smoothly when exploded
    this.groups.lid.position.y = 1.18 * ex + this.layerBounce.lid;
    this.groups.lid.rotation.z = Math.sin(elapsed * 1.1) * 0.02 * ex;

    this.shadowPlane.position.y = -0.96 - 0.32 * ex;
    this.shadowPlane.material.opacity = clamp(0.9 - ex * 0.35, 0.25, 0.92);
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
