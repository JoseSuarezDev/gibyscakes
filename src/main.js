import './styles/main.css';
import {
  BASES,
  BRAND,
  CATALOG_CATEGORIES,
  CREAMS,
  CUCHARABLES_PRESETS,
  CUP_STYLES,
  DIFFERENTIALS,
  ORDER_GUIDE,
  REAL_FEED_GALLERY,
  TOPPINGS,
  VALUES,
} from './data/catalog.js';
import { DessertCupScene } from './three/DessertCupScene.js';

// ==================== APPLICATION STATE ====================
const appState = {
  mode: 'preset', // 'preset' | 'custom'
  activePresetId: 'matilda',
  cup: '10oz',
  base: 'chocolate-matilda',
  cream: 'trufa-sedosa',
  topping: 'trufa-cacao',
  exploded: false,
  activeCatalogId: 'cucharables',
  orderType: 'B2C',
  orderItems: [],
};

// ==================== HELPERS ====================
function computeFormulaGrams() {
  const baseG = BASES[appState.base].grams * 2; // 2 sponge/base layers
  const creamG = CREAMS[appState.cream].grams * 2; // 2 piped cream layers
  const topG = TOPPINGS[appState.topping].grams;
  const cupScale = appState.cup === '9oz' ? 0.78 : appState.cup === '10oz' ? 0.9 : 1.0;
  return Math.round((baseG + creamG + topG) * cupScale);
}

function getCurrentCreationTitle() {
  if (appState.mode === 'preset') {
    const p = CUCHARABLES_PRESETS.find((x) => x.id === appState.activePresetId);
    return p ? p.name : 'Cucharable Personalizado';
  }
  return 'Cucharable Personalizado';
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

// Sync Scroll Precision Story Beats + Craft Scale HUD
const BEAT_INFO = [
  {
    grams: 48,
    pct: 25,
    title: '01 · Base & Bizcocho',
    sub: '48 g de miga húmeda o base crocante con mantequilla 100% real',
  },
  {
    grams: 196,
    pct: 64,
    title: '02 · Cremas Artesanales',
    sub: '148 g en doble capa mangueada al gramo',
  },
  {
    grams: 230,
    pct: 86,
    title: '03 · Ganache & Toppings',
    sub: '34 g de ganache brillante y acabados frescos',
  },
  {
    grams: 250,
    pct: 100,
    title: '04 · Empaque Boutique PET',
    sub: 'Sellado hermético 9 oz, 10 oz diamante o 12 oz domo',
  },
];

scene3D.onScrollBeatChange = (beatIndex) => {
  const cards = document.querySelectorAll('.beat-card');
  cards.forEach((card, i) => {
    card.classList.toggle('is-active', i === beatIndex);
  });

  const info = BEAT_INFO[beatIndex] || BEAT_INFO[0];
  document.getElementById('precision-gram-counter').textContent = info.grams;
  document.getElementById('precision-scale-bar').style.width = `${info.pct}%`;
  document.getElementById('callout-title').textContent = info.title;
  document.getElementById('callout-sub').textContent = info.sub;
};

// ==================== SYNC 3D & UI READOUTS ====================
function syncUIWithState(animate3D = true) {
  const cupCfg = CUP_STYLES[appState.cup];
  const baseCfg = BASES[appState.base];
  const creamCfg = CREAMS[appState.cream];
  const toppingCfg = TOPPINGS[appState.topping];
  const totalGrams = computeFormulaGrams();
  const title = getCurrentCreationTitle();

  // Push config to Three.js scene
  scene3D.applyConfig(
    {
      cup: appState.cup,
      base: appState.base,
      cream: appState.cream,
      topping: appState.topping,
    },
    animate3D
  );

  // Hero stage pills
  document.getElementById('hero-flavor-pill').textContent = `${title} • ${cupCfg.shortLabel}`;
  document.getElementById('hero-weight-pill').textContent = `${totalGrams} g`;

  // Builder live header
  document.getElementById('builder-mode-badge').textContent =
    appState.mode === 'preset' ? 'Sabor Oficial Cucharable' : 'Fórmula Personalizada';
  document.getElementById('builder-live-name').textContent = title;
  document.getElementById('builder-total-grams').textContent = `${totalGrams} g`;

  // Customizer active labels
  document.getElementById('selected-cup-label').textContent = cupCfg.label;
  document.getElementById('selected-base-label').textContent = `${baseCfg.name} (${baseCfg.grams * 2} g)`;
  document.getElementById('selected-cream-label').textContent = `${creamCfg.name} (${creamCfg.grams * 2} g)`;
  document.getElementById('selected-topping-label').textContent = `${toppingCfg.name} (${toppingCfg.grams} g)`;

  // Formula receipt
  document.getElementById('builder-formula-summary').innerHTML = `
    <span><strong>Envase:</strong> ${cupCfg.label}</span>
    <span><strong>Base:</strong> ${baseCfg.name}</span>
    <span><strong>Crema:</strong> ${creamCfg.name}</span>
    <span><strong>Topping:</strong> ${toppingCfg.name}</span>
  `;

  // Active highlights
  document.querySelectorAll('.quick-flavor-chip').forEach((btn) => {
    btn.classList.toggle('is-active', appState.mode === 'preset' && btn.dataset.preset === appState.activePresetId);
  });

  document.querySelectorAll('.preset-card').forEach((btn) => {
    btn.classList.toggle('is-active', appState.mode === 'preset' && btn.dataset.preset === appState.activePresetId);
  });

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

function selectPreset(presetId, animate3D = true) {
  const preset = CUCHARABLES_PRESETS.find((p) => p.id === presetId);
  if (!preset) return;
  appState.mode = 'preset';
  appState.activePresetId = preset.id;
  appState.cup = preset.cup;
  appState.base = preset.base;
  appState.cream = preset.cream;
  appState.topping = preset.topping;
  syncUIWithState(animate3D);
}

// ==================== RENDER HERO QUICK FLAVORS ====================
function renderHeroQuickFlavors() {
  const container = document.getElementById('hero-quick-flavors');
  const featured = CUCHARABLES_PRESETS.slice(0, 5);
  container.innerHTML = featured
    .map((p) => {
      const dotColor = CREAMS[p.cream].color;
      return `
        <button type="button" class="quick-flavor-chip" data-preset="${p.id}">
          <span class="flavor-dot" style="background:${dotColor}"></span>
          <span>${p.name}</span>
        </button>
      `;
    })
    .join('');

  container.addEventListener('click', (e) => {
    const btn = e.target.closest('.quick-flavor-chip');
    if (!btn) return;
    selectPreset(btn.dataset.preset, true);
  });
}

// ==================== RENDER 3D BUILDER CONTROLS ====================
function renderBuilderControls() {
  // 7 Official Presets
  const presetGrid = document.getElementById('preset-grid');
  presetGrid.innerHTML = CUCHARABLES_PRESETS.map(
    (p) => `
      <button type="button" class="preset-card" data-preset="${p.id}">
        <div class="preset-card-top">
          <strong>${p.name}</strong>
          <span class="preset-tag" data-accent="${p.accent}">${p.tag}</span>
        </div>
        <p>${p.description}</p>
      </button>
    `
  ).join('');

  presetGrid.addEventListener('click', (e) => {
    const card = e.target.closest('.preset-card');
    if (!card) return;
    selectPreset(card.dataset.preset, true);
  });

  // Cup Styles
  const cupContainer = document.getElementById('cup-options');
  cupContainer.innerHTML = Object.values(CUP_STYLES)
    .map(
      (c) => `
        <button type="button" class="opt-pill" data-opt-cup="${c.id}">
          ${c.label}
        </button>
      `
    )
    .join('');
  cupContainer.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-opt-cup]');
    if (!btn) return;
    appState.cup = btn.dataset.optCup;
    syncUIWithState(true);
  });

  // Bases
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
    appState.mode = 'custom';
    appState.base = btn.dataset.optBase;
    syncUIWithState(true);
  });

  // Creams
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
    appState.mode = 'custom';
    appState.cream = btn.dataset.optCream;
    syncUIWithState(true);
  });

  // Toppings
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
    appState.mode = 'custom';
    appState.topping = btn.dataset.optTopping;
    syncUIWithState(true);
  });

  // Tabs (Official Presets vs Custom)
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

  // Explode toggle button
  const explodeBtn = document.getElementById('toggle-explode-btn');
  explodeBtn.addEventListener('click', () => {
    appState.exploded = !appState.exploded;
    scene3D.setManualExplode(appState.exploded);
    explodeBtn.setAttribute('aria-pressed', String(appState.exploded));
    document.getElementById('explode-btn-label').textContent = appState.exploded
      ? 'Armar postre'
      : 'Separar capas';
  });

  // Randomize button
  document.getElementById('randomize-cup-btn').addEventListener('click', () => {
    const pick = (obj) => {
      const keys = Object.keys(obj);
      return keys[Math.floor(Math.random() * keys.length)];
    };
    appState.mode = 'custom';
    appState.cup = pick(CUP_STYLES);
    appState.base = pick(BASES);
    appState.cream = pick(CREAMS);
    appState.topping = pick(TOPPINGS);
    syncUIWithState(true);
    showToast('Nueva combinación artesanal lista en 3D');
  });

  // Add 3D creation to Order Drawer
  document.getElementById('add-3d-to-order').addEventListener('click', () => {
    const cupCfg = CUP_STYLES[appState.cup];
    const title = getCurrentCreationTitle();
    const detail =
      appState.mode === 'preset'
        ? `Cucharable • ${cupCfg.label} (${computeFormulaGrams()} g)`
        : `${cupCfg.label} • ${BASES[appState.base].name} + ${CREAMS[appState.cream].name} + ${TOPPINGS[appState.topping].name}`;

    addItemToOrder({
      id: `3d-${appState.mode}-${appState.activePresetId}-${appState.cup}-${appState.base}-${appState.cream}-${appState.topping}`,
      name: `Cucharable ${title}`,
      detail,
    });
  });

  // Direct WhatsApp from 3D builder
  document.getElementById('whatsapp-3d-btn').addEventListener('click', () => {
    const cupCfg = CUP_STYLES[appState.cup];
    const title = getCurrentCreationTitle();
    const msg =
      appState.mode === 'preset'
        ? `¡Hola Giby's Cakes! Me gustaría pedir el Cucharable *${title}* en presentación *${cupCfg.label}* (${computeFormulaGrams()} g). ¿Cuál es su disponibilidad en Caracas?`
        : `¡Hola Giby's Cakes! Armé mi Cucharable personalizado en la web:\n• Envase: ${cupCfg.label}\n• Base: ${BASES[appState.base].name}\n• Crema: ${CREAMS[appState.cream].name}\n• Topping: ${TOPPINGS[appState.topping].name}\n¿Podemos coordinar este pedido?`;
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
  const tabsEl = document.getElementById('catalog-tabs');
  tabsEl.innerHTML = CATALOG_CATEGORIES.map(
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
    CATALOG_CATEGORIES.findIndex((c) => c.id === appState.activeCatalogId)
  );
  const activeCat = CATALOG_CATEGORIES[activeIdx];
  const otherCats = CATALOG_CATEGORIES.filter((c) => c.id !== activeCat.id);
  const showcaseEl = document.getElementById('catalog-showcase');

  showcaseEl.innerHTML = `
    <div class="catalog-layout">
      <div class="catalog-feature-media">
        <img src="${activeCat.image}" alt="${activeCat.name} artesanales de Giby's Cakes" loading="lazy" />
        <div class="catalog-media-caption">
          <span class="section-kicker">${activeCat.subtitle}</span>
          <h3>${activeCat.name}</h3>
          <p>${activeCat.intro}</p>
          <span class="packaging-pill">${activeCat.packaging}</span>
        </div>
      </div>

      <div>
        <div class="catalog-items-grid">
          ${activeCat.items
            .map(
              (item) => `
              <article class="product-card">
                <div>
                  <div class="product-card-head">
                    <h4>${item.name}</h4>
                    <span class="preset-tag" data-accent="${item.accent}">${item.badge}</span>
                  </div>
                  <p>${item.description}</p>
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
                      ? `<button type="button" class="card-action-btn is-accent" data-preview-3d="${item.presetId}">Ver en 3D</button>`
                      : ''
                  }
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
    const switchBtn = e.target.closest('[data-switch-cat]');
    if (switchBtn) {
      switchCatalogCategory(switchBtn.dataset.switchCat, true);
      return;
    }

    const previewBtn = e.target.closest('[data-preview-3d]');
    if (previewBtn) {
      openDessertPreview3D(previewBtn.dataset.preview3d);
      return;
    }

    const addBtn = e.target.closest('[data-add-catalog]');
    if (addBtn) {
      addItemToOrder({
        id: `cat-${addBtn.dataset.addCatalog}`,
        name: addBtn.dataset.itemName,
        detail: addBtn.dataset.catName,
      });
    }
  };
}

// ==================== RENDER VALUES, ORDER GUIDE & REAL FEED ====================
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
              ? `<button type="button" class="card-action-btn is-accent" data-feed-3d="${item.presetId}">Ver 3D</button>`
              : `<button type="button" class="card-action-btn" data-feed-add="${item.id}" data-name="${item.orderName}" data-detail="${item.orderDetail}">+ Pedir</button>`
          }
        </div>
      </article>
    `
  ).join('');

  grid.addEventListener('click', (e) => {
    const btn3d = e.target.closest('[data-feed-3d]');
    if (btn3d) {
      openDessertPreview3D(btn3d.dataset.feed3d);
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

// ==================== MOBILE 3D QUICK-VIEW MODAL ====================
const modal3dBackdrop = document.getElementById('modal-3d-backdrop');
const modal3dDialog = document.getElementById('modal-3d-dialog');
let modalExploded = false;

function syncModal3DUI() {
  const preset = CUCHARABLES_PRESETS.find((p) => p.id === appState.activePresetId);
  const cupCfg = CUP_STYLES[appState.cup];
  document.getElementById('modal-3d-tag').textContent = preset ? `${preset.tag} • ${cupCfg.shortLabel}` : 'Cucharable 3D';
  document.getElementById('modal-3d-title').textContent = getCurrentCreationTitle();
  document.getElementById('modal-3d-weight').textContent = `${computeFormulaGrams()} g`;
  document.getElementById('modal-3d-desc').textContent = preset
    ? preset.description
    : 'Fórmula artesanal pesada al gramo con mantequilla 100% real.';

  const cupSwitch = document.getElementById('modal-cup-switch');
  cupSwitch.innerHTML = Object.values(CUP_STYLES)
    .map(
      (c) => `
        <button type="button" class="modal-cup-btn ${c.id === appState.cup ? 'is-active' : ''}" data-modal-cup="${c.id}">
          ${c.id}
        </button>
      `
    )
    .join('');
}

function openModal3D(presetId) {
  selectPreset(presetId, true);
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

function openDessertPreview3D(presetId) {
  if (window.matchMedia('(max-width: 1040px)').matches) {
    openModal3D(presetId);
  } else {
    selectPreset(presetId, true);
    scrollToBuilder3D();
    showToast('Postre cargado en el Taller 3D');
  }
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
    const btn = e.target.closest('[data-modal-cup]');
    if (!btn) return;
    appState.cup = btn.dataset.modalCup;
    syncUIWithState(true);
    syncModal3DUI();
  });

  document.getElementById('modal-add-order').addEventListener('click', () => {
    const cupCfg = CUP_STYLES[appState.cup];
    const title = getCurrentCreationTitle();
    addItemToOrder({
      id: `modal-${appState.activePresetId}-${appState.cup}`,
      name: `Cucharable ${title}`,
      detail: `Cucharable • ${cupCfg.label} (${computeFormulaGrams()} g)`,
    });
    closeModal3D();
  });

  document.getElementById('modal-whatsapp-btn').addEventListener('click', () => {
    const cupCfg = CUP_STYLES[appState.cup];
    const title = getCurrentCreationTitle();
    const msg = `¡Hola Giby's Cakes! Me gustaría pedir el Cucharable *${title}* en presentación *${cupCfg.label}* (${computeFormulaGrams()} g). ¿Cuál es su disponibilidad en Caracas?`;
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
        Aún no has agregado postres. Explora el Taller 3D o el Catálogo Oficial para armar tu pedido a la medida.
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
  // Header scroll state & Floating Back-to-Top button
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

  // Mobile nav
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

  // Order drawer triggers
  document.getElementById('open-order-drawer').addEventListener('click', () => openDrawer());
  document.getElementById('open-order-from-cta').addEventListener('click', () => openDrawer());
  document.getElementById('b2b-inquiry-btn').addEventListener('click', () => openDrawer('B2B'));
  document.getElementById('close-order-drawer').addEventListener('click', closeDrawer);
  backdrop.addEventListener('click', closeDrawer);

  document.querySelectorAll('.type-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      appState.orderType = btn.dataset.orderType;
      document.querySelectorAll('.type-pill').forEach((b) => b.classList.toggle('is-active', b === btn));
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
}

// ==================== BOOTSTRAP ====================
renderHeroQuickFlavors();
renderBuilderControls();
renderCatalog();
renderRealFeedGallery();
renderBrandBlocks();
bindGlobalInteractions();
bindModal3DEvents();
syncUIWithState(false);
