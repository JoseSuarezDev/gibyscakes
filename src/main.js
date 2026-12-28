import './styles/main.css';
import {
  ALFAJOR_PRESETS,
  BASES,
  BRAND,
  CATALOG_CATEGORIES,
  CREAMS,
  CUCHARABLES_PRESETS,
  CUP_STYLES,
  DIFFERENTIALS,
  GALLETA_PRESETS,
  HERO_SHOWCASE_LINES,
  ORDER_GUIDE,
  POUND_CAKE_PRESETS,
  POUND_CAKE_TOPPING_LABELS,
  POUND_CAKE_TOPPING_MAP,
  REAL_FEED_GALLERY,
  TOPPINGS,
  VALUES,
} from './data/catalog.js';
import { DessertCupScene } from './three/DessertCupScene.js';

// ==================== APPLICATION STATE ====================
const appState = {
  productType: 'alfajor', // Starts on the first alphabetical line: Alfajores -> Cucharables -> Galletas NY -> Pound Cakes
  cucharableMode: 'preset', // 'preset' | 'custom'
  activePresetId: 'matilda',
  cup: '10oz',
  base: 'chocolate-matilda',
  cream: 'trufa-sedosa',
  topping: 'trufa-cacao',
  galletaId: 'ny-clasica',
  alfajorId: 'alfajor-clasico',
  poundCakeId: 'pound-marmolado',
  poundCakeMold: 'round',
  poundCakeTopping: 'dulce-de-leche',
  exploded: false,
  activeCatalogId: 'galletas', // Catalog opens directly on Galletas y Alfajores, with all 4 lines visible!
  orderType: 'B2C',
  orderItems: [],
};

// ==================== HELPERS ====================
function computeCucharableGrams() {
  return 250;
}

function getActiveProductMeta() {
  if (appState.productType === 'galleta') {
    const p = GALLETA_PRESETS.find((g) => g.id === appState.galletaId) || GALLETA_PRESETS[0];
    const wLabel = p.weightLabel || `${p.grams} g`;
    const isBites = p.style === 'bites';
    return {
      lineLabel: 'Galletas & Bocados',
      title: p.name,
      tag: p.tag,
      grams: p.grams,
      weightLabel: wLabel,
      description: p.description,
      packaging: p.packaging,
      detail: isBites ? p.packaging : `${p.packaging}`,
      summaryHtml: isBites
        ? `
          <span><strong>Línea:</strong> Galletas Mini Chips</span>
          <span><strong>Bowl Personal:</strong> 15 uds + 1 dip o salsa</span>
          <span><strong>Bowl Grande:</strong> 30 uds + 2 dips o salsas</span>
        `
        : `
          <span><strong>Línea:</strong> Galletas Estilo NY</span>
          <span><strong>Presentación:</strong> ${p.packaging}</span>
          <span><strong>Peso unitario:</strong> ${p.grams} g al gramo</span>
        `,
    };
  }

  if (appState.productType === 'alfajor') {
    const p = ALFAJOR_PRESETS.find((a) => a.id === appState.alfajorId) || ALFAJOR_PRESETS[0];
    const wLabel = p.weightLabel || `${p.grams} g aprox. c/u`;
    return {
      lineLabel: 'Alfajores de Maicena',
      title: p.name,
      tag: p.tag,
      grams: p.grams,
      weightLabel: wLabel,
      description: p.description,
      packaging: p.packaging,
      detail: p.packaging,
      summaryHtml: `
        <span><strong>Línea:</strong> Alfajores de Maicena (Relleno de dulce de leche)</span>
        <span><strong>Estándar (4 cm):</strong> Set 4, 7 o 15 uds</span>
        <span><strong>Mini (2 cm):</strong> Set 10 o 15 uds</span>
      `,
    };
  }

  if (appState.productType === 'pound-cake') {
    const p = POUND_CAKE_PRESETS.find((m) => m.id === appState.poundCakeId) || POUND_CAKE_PRESETS[0];
    const moldShort = appState.poundCakeMold === 'rectangular' ? 'Molde Rectangular' : 'Molde Redondo';
    const moldLabel = `${moldShort} 23 cm`;
    const toppingLabel = POUND_CAKE_TOPPING_LABELS[appState.poundCakeTopping] || 'Dulce de Leche';
    return {
      lineLabel: 'Pound Cakes',
      title: p.name,
      tag: `${moldShort} • ${toppingLabel}`,
      grams: p.grams,
      weightLabel: '23 cm',
      description: p.description,
      packaging: `${moldLabel} • Topping: ${toppingLabel}`,
      detail: `${moldLabel} • Topping: ${toppingLabel}`,
      summaryHtml: `
        <span><strong>Línea:</strong> Pound Cakes (23 cm)</span>
        <span><strong>Molde:</strong> ${moldLabel}</span>
        <span><strong>Topping:</strong> ${toppingLabel}</span>
      `,
    };
  }

  // Cucharable
  const cupCfg = CUP_STYLES[appState.cup];
  const preset = CUCHARABLES_PRESETS.find((p) => p.id === appState.activePresetId);
  const grams = computeCucharableGrams();
  const title = appState.cucharableMode === 'preset' && preset ? preset.name : 'Cucharable Personalizado';
  return {
    lineLabel: appState.cucharableMode === 'preset' ? 'Cucharable Oficial' : 'Cucharable Personalizado',
    title,
    tag: preset ? preset.tag : cupCfg.shortLabel,
    grams,
    description: preset
      ? preset.description
      : 'Fórmula personalizada capa por capa con productos frescos y de calidad.',
    packaging: cupCfg.label,
    detail:
      appState.cucharableMode === 'preset'
        ? `Cucharable • Vaso PET 10 oz • ${grams} g`
        : `Vaso PET 10 oz • ${grams} g • ${BASES[appState.base].name} + ${CREAMS[appState.cream].name} + ${TOPPINGS[appState.topping].name}`,
    summaryHtml: `
      <span><strong>Envase:</strong> ${cupCfg.label}</span>
      <span><strong>Base:</strong> ${BASES[appState.base].name}</span>
      <span><strong>Crema:</strong> ${CREAMS[appState.cream].name}</span>
      <span><strong>Topping:</strong> ${TOPPINGS[appState.topping].name}</span>
    `,
  };
}

function scrollToBuilder3D() {
  const anchor = document.getElementById('builder-3d-anchor');
  if (!anchor) return;
  const headerH = document.getElementById('site-header')?.offsetHeight || 78;
  const targetTop = anchor.getBoundingClientRect().top + window.scrollY - headerH - 16;
  window.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
}

let toastTimer;
function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 2800);
}

// ==================== THREE.JS SCENE INIT ====================
const canvas = document.getElementById('scene-canvas');
const scene3D = new DessertCupScene(canvas, {
  hero: document.getElementById('hero-3d-anchor'),
  precisionSection: document.getElementById('precision'),
  precision: document.getElementById('precision-3d-anchor'),
  builder: document.getElementById('builder-3d-anchor'),
  modal: document.getElementById('modal-3d-anchor'),
});

// Dynamic Precision Beats matching active 3D product!
const BEAT_COPY_BY_TYPE = {
  galleta: [
    { pct: 25, title: '01 · Masa Artesanal Dorada', sub: 'Base dorada gruesa con bordes crujientes' },
    { pct: 55, title: '02 · Centro Tierno Fundido', sub: 'Corazón suave de chocolate o pistacho al gramo' },
    { pct: 85, title: '03 · Trozos Selectos & Sal', sub: 'Chunks de chocolate amargo y escamas de sal marina' },
    { pct: 100, title: '04 · Empaque Craft & Yute', sub: 'Horneadas bajo pedido listas para disfrutar' },
  ],
  alfajor: [
    { pct: 25, title: '01 · Tapa Inferior de Maicena', sub: 'Masa delicada que se deshace al paladar' },
    { pct: 60, title: '02 · Dulce de Leche al Gramo', sub: 'Relleno generoso y sedoso en proporción exacta' },
    { pct: 85, title: '03 · Coco Rallado Fresco', sub: 'Borde artesanal de coco rallado sobre dulce de leche' },
    { pct: 100, title: '04 · Estándar 4 cm & Mini 2 cm', sub: 'Sets de 4, 7, 10 y 15 unidades para detal y B2B' },
  ],
  'pound-cake': [
    { pct: 25, title: '01 · Base & Molde 23 cm', sub: 'Disponible en molde redondo o rectangular de 23 cm' },
    { pct: 60, title: '02 · Bizcocho Artesanal', sub: 'Marmolado, Limón, Chocolate o Zanahoria horneado al gramo' },
    { pct: 85, title: '03 · Cobertura & Toppings', sub: 'Glaseado de Limón, Dulce de Leche o Brigadeiros' },
    { pct: 100, title: '04 · Listo para Compartir', sub: 'Presentación boutique ideal para mesa, café o regalo' },
  ],
  cucharable: [
    { pct: 25, title: '01 · Base & Bizcocho', sub: 'Miga húmeda o base crocante horneada al gramo' },
    { pct: 60, title: '02 · Cremas Artesanales', sub: 'Doble capa mangueada con precisión al gramo' },
    { pct: 85, title: '03 · Ganache & Toppings', sub: 'Chantilly, crocante, pistachos, Oreo o fruta' },
    { pct: 100, title: '04 · Empaque PET Cristalino', sub: 'Envase único de 10 oz (250 g) con tapa segura' },
  ],
};

let currentBeatIndex = 0;
function updatePrecisionHUD(beatIndex = currentBeatIndex) {
  currentBeatIndex = beatIndex;
  const meta = getActiveProductMeta();
  const list = BEAT_COPY_BY_TYPE[appState.productType] || BEAT_COPY_BY_TYPE.galleta;
  const info = list[beatIndex] || list[0];

  document.querySelectorAll('.beat-card').forEach((card, i) => {
    card.classList.toggle('is-active', i === beatIndex);
  });

  const scaledGrams = Math.round((meta.grams * info.pct) / 100);
  document.getElementById('precision-gram-counter').textContent = scaledGrams;
  document.getElementById('precision-scale-bar').style.width = `${info.pct}%`;
  document.getElementById('callout-title').textContent = info.title;
  document.getElementById('callout-sub').textContent = info.sub;
}

scene3D.onScrollBeatChange = (beatIndex) => updatePrecisionHUD(beatIndex);

// ==================== SYNC 3D & UI ====================
function syncUIWithState(animate3D = true) {
  const meta = getActiveProductMeta();

  scene3D.applyConfig(
    {
      productType: appState.productType,
      cup: appState.cup,
      base: appState.base,
      cream: appState.cream,
      topping: appState.topping,
      galletaId: appState.galletaId,
      alfajorId: appState.alfajorId,
      poundCakeId: appState.poundCakeId,
      poundCakeMold: appState.poundCakeMold,
      poundCakeTopping: appState.poundCakeTopping,
    },
    animate3D
  );

  // Hero pills
  const weightText = meta.weightLabel || `${meta.grams} g`;
  document.getElementById('hero-flavor-pill').textContent = meta.title;
  document.getElementById('hero-weight-pill').textContent = weightText;

  // Builder header
  document.getElementById('builder-mode-badge').textContent = meta.lineLabel;
  document.getElementById('builder-live-name').textContent = meta.title;
  document.getElementById('builder-total-grams').textContent = weightText;
  document.getElementById('builder-formula-summary').innerHTML = meta.summaryHtml;

  // Toggle Cucharable customizer subtabs
  const isCucharable = appState.productType === 'cucharable';
  const subtabsEl = document.getElementById('cucharable-subtabs');
  subtabsEl.hidden = !isCucharable;

  if (!isCucharable) {
    document.getElementById('pane-presets').classList.add('is-active');
    document.getElementById('pane-custom').classList.remove('is-active');
  } else {
    const cupCfg = CUP_STYLES[appState.cup];
    document.getElementById('selected-cup-label').textContent = cupCfg.label;
    document.getElementById('selected-base-label').textContent = `${BASES[appState.base].name} (${BASES[appState.base].grams * 2} g)`;
    document.getElementById('selected-cream-label').textContent = `${CREAMS[appState.cream].name} (${CREAMS[appState.cream].grams * 2} g)`;
    document.getElementById('selected-topping-label').textContent = `${TOPPINGS[appState.topping].name} (${TOPPINGS[appState.topping].grams} g)`;
  }

  // Active highlights across Hero chips & Studio line tabs
  document.querySelectorAll('.quick-flavor-chip').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.line === appState.productType);
  });
  document.querySelectorAll('.studio-line-btn').forEach((btn) => {
    const active = btn.dataset.line === appState.productType;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  });

  renderActivePresetGrid();
  updatePrecisionHUD(currentBeatIndex);

  // Sync Cucharable customizer swatches
  document.querySelectorAll('[data-opt-cup]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.optCup === appState.cup);
  });
  document.querySelectorAll('[data-opt-base]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.optBase === appState.base);
  });
  document.querySelectorAll('[data-opt-cream]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.optCream === appState.cream);
  });
  document.querySelectorAll('[data-opt-topping]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.optTopping === appState.topping);
  });
}

function selectProductVariant(productType, presetId, animate3D = true, options = {}) {
  appState.productType = productType;

  if (productType === 'cucharable') {
    const preset = CUCHARABLES_PRESETS.find((p) => p.id === presetId) || CUCHARABLES_PRESETS[0];
    appState.cucharableMode = 'preset';
    appState.activePresetId = preset.id;
    appState.cup = preset.cup;
    appState.base = preset.base;
    appState.cream = preset.cream;
    appState.topping = preset.topping;
  } else if (productType === 'galleta') {
    appState.galletaId = presetId || GALLETA_PRESETS[0].id;
  } else if (productType === 'alfajor') {
    appState.alfajorId = presetId || ALFAJOR_PRESETS[0].id;
  } else if (productType === 'pound-cake') {
    const preset = POUND_CAKE_PRESETS.find((p) => p.id === presetId) || POUND_CAKE_PRESETS[0];
    appState.poundCakeId = preset.id;
    appState.poundCakeMold = options.mold || preset.mold || 'round';
    appState.poundCakeTopping = options.topping || preset.toppingStyle || 'dulce-de-leche';
  }

  syncUIWithState(animate3D);
}

// ==================== RENDER HERO 4-LINE SWITCHER ====================
function renderHeroShowcaseBar() {
  const orderedLines = [...HERO_SHOWCASE_LINES].sort((a, b) =>
    a.label.localeCompare(b.label, 'es')
  );

  const heroContainer = document.getElementById('hero-quick-flavors');
  heroContainer.innerHTML = orderedLines
    .map(
      (line) => `
      <button type="button" class="quick-flavor-chip" data-line="${line.id}">
        <span class="flavor-dot" style="background:${line.color}"></span>
        <span>${line.label}</span>
      </button>
    `
    )
    .join('');

  heroContainer.addEventListener('click', (e) => {
    const btn = e.target.closest('.quick-flavor-chip');
    if (!btn) return;
    appState.productType = btn.dataset.line;
    syncUIWithState(true);
  });

  // Also populate Studio 4-Line Bar
  const studioBar = document.getElementById('studio-line-bar');
  studioBar.innerHTML = orderedLines
    .map(
      (line) => `
      <button type="button" class="studio-line-btn" data-line="${line.id}" role="tab" aria-selected="false">
        <span class="flavor-dot" style="background:${line.color}"></span>
        <span>${line.label}</span>
      </button>
    `
    )
    .join('');

  studioBar.addEventListener('click', (e) => {
    const btn = e.target.closest('.studio-line-btn');
    if (!btn) return;
    appState.productType = btn.dataset.line;
    syncUIWithState(true);
  });
}

// ==================== RENDER DYNAMIC BUILDER PRESETS & CONTROLS ====================
function renderActivePresetGrid() {
  const presetGrid = document.getElementById('preset-grid');
  let list = [];
  let activeId = '';

  if (appState.productType === 'galleta') {
    list = GALLETA_PRESETS;
    activeId = appState.galletaId;
  } else if (appState.productType === 'alfajor') {
    list = ALFAJOR_PRESETS;
    activeId = appState.alfajorId;
  } else if (appState.productType === 'pound-cake') {
    list = POUND_CAKE_PRESETS;
    activeId = appState.poundCakeId;
  } else {
    list = CUCHARABLES_PRESETS;
    activeId = appState.cucharableMode === 'preset' ? appState.activePresetId : '';
  }

  presetGrid.innerHTML = list
    .map(
      (p) => `
      <button type="button" class="preset-card ${p.id === activeId ? 'is-active' : ''}" data-preset="${p.id}">
        <div class="preset-card-top">
          <strong>${p.name}</strong>
          <span class="preset-tag" data-accent="${p.accent}">${p.tag}</span>
        </div>
        <p>${p.description}</p>
      </button>
    `
    )
    .join('');
}

function renderBuilderControls() {
  document.getElementById('preset-grid').addEventListener('click', (e) => {
    const card = e.target.closest('.preset-card');
    if (!card) return;
    selectProductVariant(appState.productType, card.dataset.preset, true);
  });

  // Cucharable customizer controls
  const cupContainer = document.getElementById('cup-options');
  cupContainer.innerHTML = Object.values(CUP_STYLES)
    .map((c) => `<button type="button" class="opt-pill" data-opt-cup="${c.id}">${c.label}</button>`)
    .join('');
  cupContainer.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-opt-cup]');
    if (!btn) return;
    appState.cup = btn.dataset.optCup;
    syncUIWithState(true);
  });

  const baseContainer = document.getElementById('base-options');
  baseContainer.innerHTML = Object.values(BASES)
    .map(
      (b) => `
      <button type="button" class="swatch-btn" data-opt-base="${b.id}">
        <span class="swatch-dot" style="background:${b.color}"></span>
        <span>${b.name}</span>
      </button>
    `
    )
    .join('');
  baseContainer.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-opt-base]');
    if (!btn) return;
    appState.cucharableMode = 'custom';
    appState.base = btn.dataset.optBase;
    syncUIWithState(true);
  });

  const creamContainer = document.getElementById('cream-options');
  creamContainer.innerHTML = Object.values(CREAMS)
    .map(
      (c) => `
      <button type="button" class="swatch-btn" data-opt-cream="${c.id}">
        <span class="swatch-dot" style="background:${c.color}"></span>
        <span>${c.name}</span>
      </button>
    `
    )
    .join('');
  creamContainer.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-opt-cream]');
    if (!btn) return;
    appState.cucharableMode = 'custom';
    appState.cream = btn.dataset.optCream;
    syncUIWithState(true);
  });

  const topContainer = document.getElementById('topping-options');
  topContainer.innerHTML = Object.values(TOPPINGS)
    .map(
      (t) => `
      <button type="button" class="swatch-btn" data-opt-topping="${t.id}">
        <span class="swatch-dot" style="background:${t.ganacheColor}"></span>
        <span>${t.name}</span>
      </button>
    `
    )
    .join('');
  topContainer.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-opt-topping]');
    if (!btn) return;
    appState.cucharableMode = 'custom';
    appState.topping = btn.dataset.optTopping;
    syncUIWithState(true);
  });

  // Cucharable sub-tabs
  document.querySelectorAll('.builder-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      const target = tab.dataset.builderTab;
      document.querySelectorAll('.builder-tab').forEach((t) => {
        const active = t === tab;
        t.classList.toggle('is-active', active);
        t.setAttribute('aria-selected', String(active));
      });
      document.getElementById('pane-presets').classList.toggle('is-active', target === 'presets');
      document.getElementById('pane-custom').classList.toggle('is-active', target === 'custom');
    });
  });

  // Explode toggle
  const explodeBtn = document.getElementById('toggle-explode-btn');
  explodeBtn.addEventListener('click', () => {
    appState.exploded = !appState.exploded;
    scene3D.setManualExplode(appState.exploded);
    explodeBtn.setAttribute('aria-pressed', String(appState.exploded));
    document.getElementById('explode-btn-label').textContent = appState.exploded ? 'Armar postre' : 'Separar capas';
  });

  // Randomize across all 4 product lines!
  document.getElementById('randomize-cup-btn').addEventListener('click', () => {
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    const types = ['galleta', 'alfajor', 'pound-cake', 'cucharable'];
    const chosenType = pick(types);
    if (chosenType === 'galleta') {
      selectProductVariant('galleta', pick(GALLETA_PRESETS).id, true);
    } else if (chosenType === 'alfajor') {
      selectProductVariant('alfajor', pick(ALFAJOR_PRESETS).id, true);
    } else if (chosenType === 'pound-cake') {
      selectProductVariant('pound-cake', pick(POUND_CAKE_PRESETS).id, true);
    } else {
      selectProductVariant('cucharable', pick(CUCHARABLES_PRESETS).id, true);
    }
    showToast('Antojo aleatorio listo en 3D');
  });

  // Add active 3D item to Order Drawer
  document.getElementById('add-3d-to-order').addEventListener('click', () => {
    const meta = getActiveProductMeta();
    addItemToOrder({
      id: `3d-${appState.productType}-${meta.title}-${appState.cup}`,
      name: meta.title,
      detail: meta.detail,
    });
  });

  // Direct WhatsApp from 3D studio
  document.getElementById('whatsapp-3d-btn').addEventListener('click', () => {
    const meta = getActiveProductMeta();
    const msg = `¡Hola Giby's Cakes! Vi en el Taller 3D *${meta.title}* (${meta.detail}) y me gustaría pedirlo. ¿Cuál es su disponibilidad en Caracas?`;
    window.open(`${BRAND.whatsappBaseUrl}${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  });
}

// ==================== RENDER OFFICIAL CATALOG ====================
function switchCatalogCategory(catId, shouldScrollIntoView = false) {
  appState.activeCatalogId = catId;
  renderCatalog();

  const activeBtn = document.querySelector(`#catalog-tabs .catalog-tab-btn[data-cat="${catId}"]`);
  if (activeBtn) {
    activeBtn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }

  if (shouldScrollIntoView) {
    const showcase = document.getElementById('catalog-showcase');
    const tabsEl = document.getElementById('catalog-tabs');
    const headerH = document.getElementById('site-header')?.offsetHeight || 78;
    const tabsH = tabsEl?.offsetHeight || 62;
    const offsetTop = showcase.getBoundingClientRect().top + window.scrollY - headerH - tabsH - 12;
    if (window.scrollY > offsetTop + 20) {
      window.scrollTo({ top: Math.max(0, offsetTop), behavior: 'smooth' });
    }
  }
}

function renderCatalog() {
  const orderedCatalog = [...CATALOG_CATEGORIES].sort((a, b) =>
    a.name.localeCompare(b.name, 'es')
  );
  const tabsEl = document.getElementById('catalog-tabs');
  tabsEl.innerHTML = orderedCatalog.map(
    (cat) => `
      <button
        type="button"
        class="catalog-tab-btn ${cat.id === appState.activeCatalogId ? 'is-active' : ''}"
        data-cat="${cat.id}"
        role="tab"
        aria-selected="${cat.id === appState.activeCatalogId}"
      >
        <span>${cat.name}</span>
        <span class="tab-count">${cat.items.length}</span>
      </button>
    `
  ).join('');

  tabsEl.onclick = (e) => {
    const btn = e.target.closest('.catalog-tab-btn');
    if (!btn) return;
    switchCatalogCategory(btn.dataset.cat, true);
  };

  const activeIdx = Math.max(
    0,
    orderedCatalog.findIndex((c) => c.id === appState.activeCatalogId)
  );
  const activeCat = orderedCatalog[activeIdx];
  const otherCats = orderedCatalog.filter((c) => c.id !== activeCat.id);
  const showcaseEl = document.getElementById('catalog-showcase');

  showcaseEl.innerHTML = `
    <div class="catalog-layout">
      <div class="catalog-feature-media">
        <img
          src="${activeCat.image}"
          alt="${activeCat.name} artesanales de Giby's Cakes"
          loading="lazy"
          style="object-position: ${activeCat.imagePosition || 'center center'};${activeCat.imageAspect ? ` aspect-ratio: ${activeCat.imageAspect};` : ''}"
        />
        <div class="catalog-media-caption">
          <span class="section-kicker">${activeCat.subtitle}</span>
          <h3>${activeCat.name}</h3>
          <p>${activeCat.intro}</p>
          <span class="packaging-pill">${activeCat.packaging}</span>
        </div>
      </div>

      <div>
        ${
          activeCat.highlightsBar
            ? `
            <div class="catalog-highlights-bar">
              <div class="highlights-row">
                <span class="highlights-label">Formatos disponibles:</span>
                <strong>${activeCat.highlightsBar.formats}</strong>
              </div>
              <div class="highlights-row">
                <span class="highlights-label">Toppings a elegir:</span>
                <div class="highlights-chips">
                  ${activeCat.highlightsBar.toppings
                    .map((t) => `<span class="highlight-chip">${t}</span>`)
                    .join('')}
                </div>
              </div>
            </div>
          `
            : ''
        }
        <div class="catalog-items-grid">
          ${activeCat.items
            .map(
              (item) => `
              <article class="product-card ${item.image ? 'has-media' : ''} ${item.portrait ? 'is-portrait-media' : ''} ${item.wide ? 'is-wide' : ''} ${item.wideBanner ? 'is-wide-banner' : ''}" data-card-id="${item.id}">
                ${
                  item.image
                    ? `
                    <div class="product-card-media">
                      <img
                        src="${item.image}"
                        alt="${item.name} — Giby's Cakes"
                        loading="lazy"
                        style="object-position: ${item.imagePosition || 'center center'};"
                      />
                    </div>
                  `
                    : ''
                }
                <div class="product-card-content">
                  <div>
                    <div class="product-card-head">
                      <h4>${item.name}</h4>
                      <span class="preset-tag" data-accent="${item.accent}">${item.badge}</span>
                    </div>
                    <p>${item.description}</p>
                    ${
                      item.gallery && item.gallery.length > 1
                        ? `
                        <div class="product-variant-pills" role="group" aria-label="Ver fotos de ${item.name}">
                          ${item.gallery
                            .map(
                              (v, idx) => `
                              <button
                                type="button"
                                class="variant-pill ${idx === 0 ? 'is-active' : ''}"
                                data-variant-img="${v.image}"
                                data-variant-pos="${v.position || 'center center'}"
                                data-variant-label="${v.label}"
                                ${v.presetId ? `data-variant-preset="${v.presetId}"` : ''}
                              >
                                ${v.label}
                              </button>
                            `
                            )
                            .join('')}
                        </div>
                      `
                        : item.options && item.options.length > 0
                          ? `
                          <div class="product-options-block">
                            ${item.optionsLabel ? `<span class="product-options-label">${item.optionsLabel}</span>` : ''}
                            <div class="product-variant-pills" role="group" aria-label="Elegir topping para ${item.name}">
                              ${item.options
                                .map(
                                  (opt, idx) => `
                                  <button
                                    type="button"
                                    class="variant-pill ${idx === 0 ? 'is-active' : ''}"
                                    data-variant-label="${opt.label}"
                                  >
                                    ${opt.label}
                                  </button>
                                `
                                )
                                .join('')}
                            </div>
                          </div>
                        `
                          : ''
                    }
                  </div>
                  <div class="product-card-actions">
                    <button
                      type="button"
                      class="card-action-btn"
                      data-add-catalog="${item.id}"
                      data-item-name="${item.name}"
                      data-cat-name="${activeCat.name}"
                    >
                      + Agregar al pedido
                    </button>
                    ${
                      item.has3D
                        ? `<button type="button" class="card-action-btn is-accent" data-preview-3d="${item.presetId}" data-product-type="${item.productType}">Ver en 3D</button>`
                        : ''
                    }
                  </div>
                </div>
              </article>
            `
            )
            .join('')}
        </div>

        <div class="catalog-next-bar">
          <span>Explora nuestras otras líneas del catálogo:</span>
          <div class="catalog-next-pills">
            ${otherCats
              .map(
                (c) => `
                <button type="button" class="card-action-btn" data-switch-cat="${c.id}">
                  ${c.name} (${c.items.length}) →
                </button>
              `
              )
              .join('')}
          </div>
        </div>
      </div>
    </div>
  `;

  showcaseEl.onclick = (e) => {
    const variantBtn = e.target.closest('.variant-pill');
    if (variantBtn) {
      const card = variantBtn.closest('.product-card');
      const imgEl = card?.querySelector('.product-card-media img');
      if (imgEl && variantBtn.dataset.variantImg) {
        imgEl.src = variantBtn.dataset.variantImg;
        imgEl.style.objectPosition = variantBtn.dataset.variantPos || 'center center';
      }
      card?.querySelectorAll('.variant-pill').forEach((b) => b.classList.toggle('is-active', b === variantBtn));
      return;
    }

    const switchBtn = e.target.closest('[data-switch-cat]');
    if (switchBtn) {
      switchCatalogCategory(switchBtn.dataset.switchCat, true);
      return;
    }

    const previewBtn = e.target.closest('[data-preview-3d]');
    if (previewBtn) {
      const card = previewBtn.closest('.product-card');
      const activePill = card?.querySelector('.variant-pill.is-active');
      const activePreset = activePill?.dataset.variantPreset;
      const activeLabel = activePill?.dataset.variantLabel;
      const prodType = previewBtn.dataset.productType || 'cucharable';
      const opts = {};
      if (prodType === 'pound-cake' && activeLabel && POUND_CAKE_TOPPING_MAP[activeLabel]) {
        opts.topping = POUND_CAKE_TOPPING_MAP[activeLabel];
      }
      openDessertPreview3D(prodType, activePreset || previewBtn.getAttribute('data-preview-3d'), opts);
      return;
    }

    const addBtn = e.target.closest('[data-add-catalog]');
    if (addBtn) {
      const card = addBtn.closest('.product-card');
      const activeVariant = card?.querySelector('.variant-pill.is-active')?.dataset.variantLabel;
      const variantSuffix = activeVariant && activeVariant !== 'Todas' ? ` (${activeVariant})` : '';
      addItemToOrder({
        id: `cat-${addBtn.dataset.addCatalog}${variantSuffix ? `-${activeVariant}` : ''}`,
        name: `${addBtn.dataset.itemName}${variantSuffix}`,
        detail: addBtn.dataset.catName,
      });
    }
  };
}

// ==================== RENDER REAL FEED, VALUES & ORDER GUIDE ====================
function renderRealFeedGallery() {
  const grid = document.getElementById('real-feed-grid');
  grid.innerHTML = REAL_FEED_GALLERY.map(
    (item) => `
      <article class="feed-card">
        <div class="feed-photo-wrap">
          <img src="${item.image}" alt="${item.title} — Giby's Cakes" loading="lazy" />
          <span class="feed-tag">${item.tag}</span>
        </div>
        <div class="feed-card-body">
          <h4>${item.title}</h4>
          ${
            item.presetId
              ? `<button type="button" class="card-action-btn is-accent" data-feed-3d="${item.presetId}" data-product-type="${item.productType || 'cucharable'}">Ver 3D</button>`
              : `<button type="button" class="card-action-btn" data-feed-add="${item.id}" data-name="${item.orderName}" data-detail="${item.orderDetail}">+ Pedir</button>`
          }
        </div>
      </article>
    `
  ).join('');

  grid.addEventListener('click', (e) => {
    const btn3d = e.target.closest('[data-feed-3d]');
    if (btn3d) {
      openDessertPreview3D(btn3d.dataset.productType || 'cucharable', btn3d.getAttribute('data-feed-3d'));
      return;
    }

    const addBtn = e.target.closest('[data-feed-add]');
    if (addBtn) {
      addItemToOrder({
        id: addBtn.dataset.feedAdd,
        name: addBtn.dataset.name,
        detail: addBtn.dataset.detail,
      });
    }
  });
}

function renderBrandBlocks() {
  document.getElementById('values-grid').innerHTML = VALUES.map(
    (v) => `
      <article class="value-card">
        <div class="value-num">${v.number}</div>
        <h4>${v.title}</h4>
        <p>${v.description}</p>
      </article>
    `
  ).join('');

  document.getElementById('order-guide-grid').innerHTML = ORDER_GUIDE.map(
    (g) => `
      <article class="guide-card">
        <span class="diff-badge">${g.badge}</span>
        <h4>${g.title}</h4>
        <p>${g.text}</p>
      </article>
    `
  ).join('');

  document.getElementById('differentials-grid').innerHTML = DIFFERENTIALS.map(
    (d) => `
      <article class="diff-card">
        <span class="diff-badge">${d.badge}</span>
        <h4>${d.title}</h4>
        <p>${d.text}</p>
      </article>
    `
  ).join('');
}

// ==================== MOBILE 3D QUICK-VIEW MODAL (ALL 4 PRODUCTS) ====================
const modal3dBackdrop = document.getElementById('modal-3d-backdrop');
const modal3dDialog = document.getElementById('modal-3d-dialog');
let modalExploded = false;

function syncModal3DUI() {
  const meta = getActiveProductMeta();
  document.getElementById('modal-3d-tag').textContent = `${meta.lineLabel} • ${meta.tag}`;
  document.getElementById('modal-3d-title').textContent = meta.title;
  document.getElementById('modal-3d-weight').textContent = meta.weightLabel || `${meta.grams} g`;
  document.getElementById('modal-3d-desc').textContent = meta.description;

  const cupSwitch = document.getElementById('modal-cup-switch');
  if (appState.productType === 'cucharable') {
    cupSwitch.hidden = false;
    cupSwitch.innerHTML = `<span class="modal-cup-btn is-active" aria-label="Envase disponible">Envase 10 oz</span>`;
  } else if (appState.productType === 'pound-cake') {
    cupSwitch.hidden = false;
    cupSwitch.innerHTML = `
      <button type="button" class="modal-cup-btn ${appState.poundCakeMold === 'round' ? 'is-active' : ''}" data-modal-mold="round">Redondo</button>
      <button type="button" class="modal-cup-btn ${appState.poundCakeMold === 'rectangular' ? 'is-active' : ''}" data-modal-mold="rectangular">Rectangular</button>
      <span class="modal-switch-sep" aria-hidden="true">•</span>
      <button type="button" class="modal-cup-btn ${appState.poundCakeTopping === 'lemon-glaze' ? 'is-active' : ''}" data-modal-topping="lemon-glaze">Limón</button>
      <button type="button" class="modal-cup-btn ${appState.poundCakeTopping === 'dulce-de-leche' ? 'is-active' : ''}" data-modal-topping="dulce-de-leche">Dulce de Leche</button>
      <button type="button" class="modal-cup-btn ${appState.poundCakeTopping === 'brigadeiros' ? 'is-active' : ''}" data-modal-topping="brigadeiros">Brigadeiros</button>
    `;
  } else {
    cupSwitch.hidden = true;
    cupSwitch.innerHTML = '';
  }
}

function openModal3D(productType, presetId, options = {}) {
  selectProductVariant(productType, presetId, true, options);
  modalExploded = false;
  const expBtn = document.getElementById('modal-explode-btn');
  expBtn.setAttribute('aria-pressed', 'false');
  document.getElementById('modal-explode-label').textContent = 'Separar capas';

  syncModal3DUI();
  modal3dBackdrop.hidden = false;
  modal3dDialog.hidden = false;
  document.body.classList.add('has-3d-modal');
  scene3D.setModalOpen(true);
}

function closeModal3D() {
  if (modal3dDialog.hidden) return;
  modal3dBackdrop.hidden = true;
  modal3dDialog.hidden = true;
  document.body.classList.remove('has-3d-modal');
  scene3D.setModalOpen(false);
}

function openDessertPreview3D(productType, presetId, options = {}) {
  openModal3D(productType, presetId, options);
}

function bindModal3DEvents() {
  document.getElementById('close-modal-3d').addEventListener('click', closeModal3D);
  modal3dBackdrop.addEventListener('click', closeModal3D);

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modal3dDialog.hidden) {
      closeModal3D();
    }
  });

  document.getElementById('modal-explode-btn').addEventListener('click', () => {
    modalExploded = !modalExploded;
    scene3D.setModalExplode(modalExploded);
    const expBtn = document.getElementById('modal-explode-btn');
    expBtn.setAttribute('aria-pressed', String(modalExploded));
    document.getElementById('modal-explode-label').textContent = modalExploded ? 'Armar postre' : 'Separar capas';
  });

  document.getElementById('modal-cup-switch').addEventListener('click', (e) => {
    const cupBtn = e.target.closest('[data-modal-cup]');
    if (cupBtn) {
      appState.cup = cupBtn.dataset.modalCup;
      syncUIWithState(true);
      syncModal3DUI();
      return;
    }

    const moldBtn = e.target.closest('[data-modal-mold]');
    if (moldBtn) {
      appState.poundCakeMold = moldBtn.dataset.modalMold;
      syncUIWithState(true);
      syncModal3DUI();
      return;
    }

    const topBtn = e.target.closest('[data-modal-topping]');
    if (topBtn) {
      appState.poundCakeTopping = topBtn.dataset.modalTopping;
      syncUIWithState(true);
      syncModal3DUI();
    }
  });

  document.getElementById('modal-add-order').addEventListener('click', () => {
    const meta = getActiveProductMeta();
    addItemToOrder({
      id: `modal-${appState.productType}-${meta.title}-${appState.cup}`,
      name: meta.title,
      detail: meta.detail,
    });
    closeModal3D();
  });

  document.getElementById('modal-whatsapp-btn').addEventListener('click', () => {
    const meta = getActiveProductMeta();
    const msg = `¡Hola Giby's Cakes! Vi en 3D *${meta.title}* (${meta.detail}) y me gustaría pedirlo. ¿Cuál es su disponibilidad en Caracas?`;
    window.open(`${BRAND.whatsappBaseUrl}${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  });
}

// ==================== ORDER DRAWER (B2C & B2B) ====================
const drawer = document.getElementById('order-drawer');
const backdrop = document.getElementById('drawer-backdrop');

function openDrawer(type) {
  if (type) {
    appState.orderType = type;
    document.querySelectorAll('.type-pill').forEach((p) => {
      p.classList.toggle('is-active', p.dataset.orderType === type);
    });
  }
  renderOrderDrawer();
  backdrop.hidden = false;
  drawer.classList.add('is-open');
  drawer.setAttribute('aria-hidden', 'false');
}

function closeDrawer() {
  drawer.classList.remove('is-open');
  drawer.setAttribute('aria-hidden', 'true');
  backdrop.hidden = true;
}

function addItemToOrder(item) {
  const existing = appState.orderItems.find((x) => x.id === item.id);
  if (existing) {
    existing.qty += 1;
  } else {
    appState.orderItems.push({ ...item, qty: 1 });
  }
  updateOrderCount();
  showToast(`"${item.name}" agregado a tu pedido`);
}

function updateOrderCount() {
  const total = appState.orderItems.reduce((sum, i) => sum + i.qty, 0);
  document.getElementById('order-count').textContent = total;
}

function renderOrderDrawer() {
  const container = document.getElementById('drawer-items');
  if (appState.orderItems.length === 0) {
    container.innerHTML = `
      <div class="drawer-empty">
        Aún no has agregado postres. Explora el Catálogo Oficial o el Taller 3D para armar tu pedido a la medida.
      </div>
    `;
    return;
  }

  container.innerHTML = appState.orderItems
    .map(
      (item, idx) => `
      <div class="drawer-item">
        <div>
          <strong>${item.name}</strong>
          <small>${item.detail}</small>
        </div>
        <div class="qty-controls">
          <button type="button" class="qty-btn" data-qty-delta="-1" data-idx="${idx}" aria-label="Restar">−</button>
          <span>${item.qty}</span>
          <button type="button" class="qty-btn" data-qty-delta="1" data-idx="${idx}" aria-label="Sumar">+</button>
        </div>
      </div>
    `
    )
    .join('');
}

function buildOrderMessage() {
  const notes = document.getElementById('order-notes').value.trim();
  const intro =
    appState.orderType === 'B2B'
      ? "¡Hola Giby's Cakes! Represento a un comercio/cafetería en Caracas y me interesa información de pedidos al mayor (B2B)."
      : "¡Hola Giby's Cakes! Me gustaría coordinar un pedido artesanal en Caracas:";

  const lines = [intro];
  if (appState.orderItems.length > 0) {
    lines.push('');
    lines.push('*Selección:*');
    appState.orderItems.forEach((item) => {
      lines.push(`• ${item.qty}x ${item.name} (${item.detail})`);
    });
  }
  if (notes) {
    lines.push('');
    lines.push(`*Notas:* ${notes}`);
  }
  return lines.join('\n');
}

function bindGlobalInteractions() {
  const header = document.getElementById('site-header');
  const backToTopBtn = document.getElementById('back-to-top');
  const onScrollUI = () => {
    header.classList.toggle('is-scrolled', window.scrollY > 24);
    backToTopBtn.classList.toggle('is-visible', window.scrollY > 360);
  };
  window.addEventListener('scroll', onScrollUI, { passive: true });
  onScrollUI();

  backToTopBtn.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  const menuBtn = document.getElementById('mobile-menu-toggle');
  const mobileNav = document.getElementById('mobile-nav');
  menuBtn.addEventListener('click', () => {
    const open = mobileNav.classList.toggle('is-open');
    menuBtn.setAttribute('aria-expanded', String(open));
  });
  mobileNav.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => {
      mobileNav.classList.remove('is-open');
      menuBtn.setAttribute('aria-expanded', 'false');
    });
  });

  document.getElementById('open-order-drawer').addEventListener('click', () => openDrawer());
  document.getElementById('close-order-drawer').addEventListener('click', closeDrawer);
  backdrop.addEventListener('click', closeDrawer);

  // ==================== CUSTOM ORDER & B2B LIST MODAL (WHATSAPP) ====================
  const customBackdrop = document.getElementById('custom-order-backdrop');
  const customDialog = document.getElementById('custom-order-dialog');
  const customForm = document.getElementById('custom-order-form');
  const customKicker = document.getElementById('custom-order-kicker');
  const customTitle = document.getElementById('custom-order-title');
  const customIntro = document.getElementById('custom-order-intro');
  const customTypeSwitch = document.getElementById('custom-order-type-switch');
  const customNameLabel = document.getElementById('custom-order-name-label');
  const customNameInput = document.getElementById('custom-order-name');
  const customZoneLabel = document.getElementById('custom-order-zone-label');
  const customZoneInput = document.getElementById('custom-order-zone');
  const customMsgLabel = document.getElementById('custom-order-message-label');
  const customMsgInput = document.getElementById('custom-order-message');
  const customSubmitBtn = document.getElementById('custom-order-submit-btn');
  const includeCartWrap = document.getElementById('custom-include-cart-wrap');
  const includeCartCheck = document.getElementById('custom-include-cart');
  const includeCartLabel = document.getElementById('custom-include-cart-label');
  let customOrderType = 'B2C';
  let customModalMode = 'ORDER'; // 'ORDER' | 'B2B_LIST'

  const setCustomTypeUI = (type) => {
    customOrderType = type;
    document
      .querySelectorAll('[data-custom-type]')
      .forEach((b) => b.classList.toggle('is-active', b.dataset.customType === type));
  };

  const openCustomOrderModal = (mode = 'ORDER') => {
    customModalMode = mode;
    const isB2BList = mode === 'B2B_LIST';

    if (isB2BList) {
      setCustomTypeUI('B2B');
      customTypeSwitch.hidden = true;
      customKicker.textContent = 'Alianzas Comerciales (B2B) • WhatsApp';
      customTitle.textContent = 'Solicitar lista para aliados B2B';
      customIntro.textContent =
        'Indícanos de parte de quién o de qué comercio solicitas el listado y te enviamos nuestras opciones al mayor directo por WhatsApp.';
      customNameLabel.textContent = 'Nombre del comercio';
      customNameInput.placeholder = 'Ej: Café Ávila';
      customNameInput.required = true;
      customZoneLabel.textContent = 'Zona en Caracas (opcional)';
      customZoneInput.placeholder = 'Ej: Chacao, Las Mercedes, Altamira';
      customMsgLabel.textContent = 'Mensaje o productos de interés (opcional)';
      customMsgInput.required = false;
      customMsgInput.placeholder =
        'Ej: Nos interesan sets de alfajores, cucharables 10 oz y galletas NY para nuestra vitrina...';
      if (!customMsgInput.value.trim()) {
        customMsgInput.value =
          'Me gustaría recibir la lista de precios y condiciones para aliados comerciales (B2B).';
      }
      customSubmitBtn.textContent = 'Solicitar lista B2B por WhatsApp';
      includeCartWrap.hidden = true;
      includeCartCheck.checked = false;
    } else {
      setCustomTypeUI('B2C');
      customTypeSwitch.hidden = false;
      customKicker.textContent = 'Asesoría Personalizada • WhatsApp';
      customTitle.textContent = 'Arma tu mensaje de pedido';
      customIntro.textContent =
        'Escríbenos los detalles de tu antojo, celebración o pedido para tu negocio y continuamos la asesoría directo por WhatsApp.';
      customNameLabel.textContent = 'Tu nombre (opcional)';
      customNameInput.placeholder = 'Ej: María';
      customNameInput.required = false;
      customZoneLabel.textContent = 'Zona / Fecha en Caracas (opcional)';
      customZoneInput.placeholder = 'Ej: Chacao, este sábado';
      customMsgLabel.textContent = 'Escribe tu pedido o consulta *';
      customMsgInput.required = true;
      customMsgInput.placeholder =
        'Ej: Hola, quisiera cotizar un Pound Cake Marmolado con Dulce de Leche, un set de 7 alfajores y 2 cucharables...';
      if (
        customMsgInput.value.trim() ===
        'Me gustaría recibir la lista de precios y condiciones para aliados comerciales (B2B).'
      ) {
        customMsgInput.value = '';
      }
      customSubmitBtn.textContent = 'Enviar por WhatsApp y continuar asesoría';

      const cartCount = appState.orderItems.reduce((sum, i) => sum + i.qty, 0);
      if (cartCount > 0) {
        includeCartWrap.hidden = false;
        includeCartCheck.checked = true;
        includeCartLabel.textContent = `Incluir también los ${cartCount} producto${cartCount === 1 ? '' : 's'} de Mi Pedido`;
      } else {
        includeCartWrap.hidden = true;
        includeCartCheck.checked = false;
      }
    }

    customBackdrop.hidden = false;
    customDialog.hidden = false;
    document.body.style.overflow = 'hidden';
    setTimeout(() => (isB2BList ? customNameInput : customMsgInput)?.focus(), 60);
  };

  const closeCustomOrderModal = () => {
    if (customDialog.hidden) return;
    customBackdrop.hidden = true;
    customDialog.hidden = true;
    document.body.style.overflow = '';
  };

  const buildCustomOrderMessage = () => {
    const name = customNameInput.value.trim();
    const zone = customZoneInput.value.trim();
    const message = customMsgInput.value.trim();

    if (customModalMode === 'B2B_LIST') {
      const lines = [
        name
          ? `¡Hola Giby's Cakes! Te escribo de parte de *${name}*.`
          : "¡Hola Giby's Cakes!",
        'Quisiera solicitar la *lista para aliados comerciales (B2B)* en Caracas.',
      ];
      if (message) {
        lines.push('', `*Detalle:*\n${message}`);
      }
      if (zone) {
        lines.push('', `*Zona:* ${zone}`);
      }
      return lines.join('\n');
    }

    const greeting = name
      ? `¡Hola Giby's Cakes! Soy *${name}*.`
      : "¡Hola Giby's Cakes!";
    const modeLine =
      customOrderType === 'B2B'
        ? 'Te escribo para asesoría sobre un pedido al mayor / aliado comercial en Caracas:'
        : 'Te escribo para continuar con la asesoría de mi pedido artesanal en Caracas:';

    const lines = [greeting, modeLine];
    if (message) {
      lines.push('', `*Mi pedido / consulta:*\n${message}`);
    }
    if (includeCartCheck.checked && appState.orderItems.length > 0) {
      lines.push('', '*Productos agregados desde el catálogo:*');
      appState.orderItems.forEach((item) => {
        lines.push(`• ${item.qty}x ${item.name} (${item.detail})`);
      });
    }
    if (zone) {
      lines.push('', `*Zona / Fecha:* ${zone}`);
    }
    return lines.join('\n');
  };

  document.getElementById('open-order-from-cta').addEventListener('click', () => openCustomOrderModal('ORDER'));
  document.getElementById('b2b-inquiry-btn').addEventListener('click', () => openCustomOrderModal('B2B_LIST'));
  document.getElementById('open-order-from-mobile')?.addEventListener('click', () => {
    mobileNav.classList.remove('is-open');
    menuBtn.setAttribute('aria-expanded', 'false');
    openCustomOrderModal('ORDER');
  });
  document.getElementById('close-custom-order').addEventListener('click', closeCustomOrderModal);
  customBackdrop.addEventListener('click', closeCustomOrderModal);
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !customDialog.hidden) {
      closeCustomOrderModal();
    }
  });

  document.querySelectorAll('[data-custom-type]').forEach((btn) => {
    btn.addEventListener('click', () => setCustomTypeUI(btn.dataset.customType));
  });

  customForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (customModalMode === 'B2B_LIST') {
      if (!customNameInput.value.trim()) {
        customNameInput.focus();
        showToast('Indícanos el nombre del comercio antes de enviar');
        return;
      }
    } else if (!customMsgInput.value.trim() && !(includeCartCheck.checked && appState.orderItems.length > 0)) {
      customMsgInput.focus();
      showToast('Escribe tu pedido o consulta antes de enviar');
      return;
    }
    const msg = buildCustomOrderMessage();
    window.open(`${BRAND.whatsappBaseUrl}${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
    closeCustomOrderModal();
  });

  document.getElementById('copy-custom-order-btn').addEventListener('click', async () => {
    const msg = buildCustomOrderMessage();
    try {
      await navigator.clipboard.writeText(msg);
      showToast('Mensaje copiado — listo para pegar en WhatsApp o Instagram');
    } catch {
      showToast('No se pudo copiar automáticamente; usa el botón de WhatsApp');
    }
  });

  document.querySelectorAll('#order-drawer .type-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      appState.orderType = btn.dataset.orderType;
      document
        .querySelectorAll('#order-drawer .type-pill')
        .forEach((b) => b.classList.toggle('is-active', b === btn));
    });
  });

  document.getElementById('drawer-items').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-qty-delta]');
    if (!btn) return;
    const idx = Number(btn.dataset.idx);
    const delta = Number(btn.dataset.qtyDelta);
    appState.orderItems[idx].qty += delta;
    if (appState.orderItems[idx].qty <= 0) {
      appState.orderItems.splice(idx, 1);
    }
    updateOrderCount();
    renderOrderDrawer();
  });

  document.getElementById('clear-order-btn').addEventListener('click', () => {
    appState.orderItems = [];
    updateOrderCount();
    renderOrderDrawer();
  });

  document.getElementById('send-whatsapp-order').addEventListener('click', () => {
    const msg = buildOrderMessage();
    window.open(`${BRAND.whatsappBaseUrl}${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  });

  document.getElementById('copy-order-btn').addEventListener('click', async () => {
    const msg = buildOrderMessage();
    try {
      await navigator.clipboard.writeText(msg);
      showToast('Mensaje copiado — listo para pegar en @gibyscakes');
    } catch {
      showToast('No se pudo copiar automáticamente; usa WhatsApp');
    }
  });

  document.getElementById('year').textContent = new Date().getFullYear();

  // Live Caracas store hours indicator (9:00 am – 6:00 pm, America/Caracas)
  const updateStoreStatus = () => {
    const dot = document.getElementById('store-status-dot');
    const text = document.getElementById('store-status-text');
    const pill = document.getElementById('store-status-pill');
    if (!dot || !text || !pill) return;

    let caracasHour;
    try {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/Caracas',
        hour: '2-digit',
        hour12: false,
      }).formatToParts(new Date());
      caracasHour = Number(parts.find((p) => p.type === 'hour')?.value ?? new Date().getHours());
    } catch {
      caracasHour = new Date().getHours();
    }
    if (caracasHour === 24) caracasHour = 0;

    const isOpen = caracasHour >= 9 && caracasHour < 18;
    dot.classList.toggle('is-open', isOpen);
    dot.classList.toggle('is-closed', !isOpen);
    text.textContent = 'Caracas, Venezuela';
    pill.setAttribute(
      'title',
      isOpen
        ? 'Tienda abierta ahora • Horario: 9:00 am – 6:00 pm (hora de Caracas)'
        : 'Fuera de horario • Atención de 9:00 am a 6:00 pm (hora de Caracas)'
    );
  };
  updateStoreStatus();
  setInterval(updateStoreStatus, 60000);
}

// ==================== BOOTSTRAP ====================
renderHeroShowcaseBar();
renderBuilderControls();
renderCatalog();
renderRealFeedGallery();
renderBrandBlocks();
bindGlobalInteractions();
bindModal3DEvents();
syncUIWithState(false);
