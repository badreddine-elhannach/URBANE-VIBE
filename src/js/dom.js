import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ALL_SIZES,
  COLLECTIONS,
  COLOR_FILTERS,
  FREE_SHIPPING_THRESHOLD,
  HERO_IMAGE,
  PRODUCT_CATEGORIES,
  PRODUCTS,
  STANDARD_SHIPPING_FEE,
  formatPrice,
} from './catalog.js';
import { initAmbientBackground } from './background.js';
import { ICONS } from './icons.js';
import { renderAccessorySvg } from './svg-art.js';
import {
  signInWithEmail,
  signInWithGooglePopup,
  signUpWithEmail,
} from './firebase-auth.js';
import {
  addToCart,
  clearCart,
  closeAuthModal,
  closeDrawer,
  closeQuickView,
  dismissToast,
  getCartCount,
  getCartSubtotal,
  getCartTotals,
  getTranslation,
  handleSignOut,
  initStoreLifecycle,
  isWishlisted,
  navigate,
  notifyStore,
  openAuthModal,
  openDrawer,
  openQuickView,
  recordOrderInCloud,
  removeFromCart,
  setLanguage,
  showToast,
  storeState,
  subscribeStore,
  toggleWishlist,
  updateCartQuantity,
} from './store.js';

gsap.registerPlugin(ScrollTrigger);

// Ephemeral view state
const cardSelectedColors = {};
const pdpState = {
  productId: null,
  size: 'L',
  colorIdx: 0,
  quantity: 1,
  showSizeGuide: false,
};
const quickViewState = {
  productId: null,
  size: 'L',
  colorIdx: 0,
};
const cartFormState = {
  promoInput: '',
  promoError: '',
};
const contactFormState = {
  name: '',
  email: '',
  topic: 'Order & Sizing Inquiry',
  message: '',
  submitted: false,
};
const checkoutFormState = {
  fullName: '',
  email: '',
  phone: '',
  address: '',
  city: '',
  postalCode: '',
  paymentMethod: 'card',
  cardNumber: '',
  cardExpiry: '',
  cardCvc: '',
  submitting: false,
};
const authFormState = {
  name: '',
  email: '',
  password: '',
  loading: false,
  errorMsg: '',
  infoMsg: '',
};

let heroTrigger = null;
let cardTriggers = [];

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getActiveColor(product, colorIdx = 0) {
  return product.colors[colorIdx] || product.colors[0];
}

function renderProductVisualHtml(product, colorObj, extraClass = '') {
  if (product.svgVariant) {
    return renderAccessorySvg(product.svgVariant, colorObj?.hex || '#141416');
  }
  const styleParts = [];
  if (colorObj?.filterCss) styleParts.push(`filter:${escapeHtml(colorObj.filterCss)}`);
  if (product.imageObjectPos) styleParts.push(`object-position:${escapeHtml(product.imageObjectPos)}`);
  const styleAttr = styleParts.length ? ` style="${styleParts.join(';')}"` : '';
  return `<img src="${escapeHtml(product.image)}" alt="${escapeHtml(product.name)} — ${escapeHtml(colorObj?.name || '')}" loading="lazy" referrerpolicy="no-referrer" class="product-visual-img ${extraClass}"${styleAttr} />`;
}

function getCardColorIdx(product) {
  if (cardSelectedColors[product.id] !== undefined) {
    return cardSelectedColors[product.id];
  }
  if (storeState.route === 'shop' && storeState.shopColorFilter !== 'All') {
    const matchIdx = product.colors.findIndex((c) => c.family === storeState.shopColorFilter);
    if (matchIdx >= 0) return matchIdx;
  }
  return 0;
}

function renderProductCardHtml(product) {
  const t = getTranslation();
  const colorIdx = getCardColorIdx(product);
  const activeColor = getActiveColor(product, colorIdx);
  const saved = isWishlisted(product.id);

  const swatchesHtml = product.colors
    .map((col, idx) => {
      const isActive = idx === colorIdx ? ' is-active' : '';
      return `<button type="button" class="swatch-btn${isActive}" data-action="card-swatch" data-product-id="${escapeHtml(product.id)}" data-color-idx="${idx}" style="background-color:${escapeHtml(col.hex)}" aria-label="Select color ${escapeHtml(col.name)}" title="${escapeHtml(col.name)}"></button>`;
    })
    .join('');

  return `
    <article class="product-card" data-product-card="${escapeHtml(product.id)}">
      <div class="product-media" data-cursor="view">
        <button type="button" class="product-media-btn" data-action="open-product" data-product-id="${escapeHtml(product.id)}" aria-label="Inspect ${escapeHtml(product.name)}">
          ${renderProductVisualHtml(product, activeColor)}
        </button>

        <div class="card-floating-actions">
          <button type="button" class="icon-square-btn${saved ? ' is-saved' : ''}" data-action="toggle-wishlist" data-product-id="${escapeHtml(product.id)}" aria-label="${saved ? 'Remove from wishlist' : 'Save to wishlist'}">
            ${saved ? ICONS.heartFilled : ICONS.heart}
          </button>
          <button type="button" class="icon-square-btn" data-action="open-quickview" data-product-id="${escapeHtml(product.id)}" aria-label="Quick view ${escapeHtml(product.name)}">
            ${ICONS.eye}
          </button>
        </div>

        <div class="card-quick-add-wrap">
          <button type="button" class="card-quick-add-btn" data-action="card-quick-add" data-product-id="${escapeHtml(product.id)}">
            ${ICONS.plus}
            <span>${escapeHtml(t.product.quickAdd)}</span>
          </button>
        </div>
      </div>

      <div class="product-card-body">
        <div>
          <div class="product-meta">
            <span>${escapeHtml(t.categories[product.category] || product.category)}</span>
            ${product.tag ? `<span class="text-acid" style="font-weight:600">${escapeHtml(product.tag)}</span>` : ''}
          </div>
          <button type="button" class="product-name-btn" data-action="open-product" data-product-id="${escapeHtml(product.id)}">
            ${escapeHtml(product.name)}
          </button>
          <p class="card-color-label" data-card-color-label="${escapeHtml(product.id)}">${escapeHtml(activeColor.name)}</p>
        </div>

        <div class="product-card-footer">
          <span class="price-mono tabular-nums">${formatPrice(product.price)}</span>
          <div class="swatch-row">${swatchesHtml}</div>
        </div>
      </div>
    </article>
  `;
}

function renderHeader() {
  const headerEl = document.getElementById('site-header');
  const mobilePanel = document.getElementById('mobile-menu-panel');
  if (!headerEl || !mobilePanel) return;

  const t = getTranslation();
  const count = getCartCount();
  const navItems = [
    { id: 'home', label: t.nav.home },
    { id: 'shop', label: t.nav.shop },
    { id: 'collections', label: t.nav.collections },
    { id: 'about', label: t.nav.about },
    { id: 'contact', label: t.nav.contact },
  ];

  const desktopLinks = navItems
    .map((item) => {
      const active =
        storeState.route === item.id ||
        (item.id === 'shop' && storeState.route === 'product');
      return `<button type="button" class="nav-link${active ? ' is-active' : ''}" data-action="nav" data-route="${item.id}">${escapeHtml(item.label)}</button>`;
    })
    .join('');

  const userLabel = storeState.user
    ? (storeState.user.displayName || storeState.user.email?.split('@')[0] || t.nav.account).slice(0, 14)
    : t.nav.signIn;

  headerEl.innerHTML = `
    <div class="container header-inner">
      <button type="button" class="brand-wordmark" data-action="nav" data-route="home">URBAN VIBE</button>

      <nav class="desktop-nav" aria-label="Main navigation">
        ${desktopLinks}
      </nav>

      <div class="header-actions">
        <div class="lang-box">
          ${ICONS.globe}
          <label for="header-lang-select" class="sr-only">${escapeHtml(t.footer.language)}</label>
          <select id="header-lang-select" class="lang-select" data-action="change-lang">
            <option value="en"${storeState.language === 'en' ? ' selected' : ''}>EN</option>
            <option value="fr"${storeState.language === 'fr' ? ' selected' : ''}>FR</option>
            <option value="es"${storeState.language === 'es' ? ' selected' : ''}>ES</option>
          </select>
        </div>

        <button type="button" class="btn-account" data-action="open-auth">
          ${ICONS.user}
          <span>${escapeHtml(userLabel)}</span>
        </button>

        <button type="button" class="btn-account btn-wishlist-quick" data-action="open-wishlist" aria-label="${escapeHtml(t.nav.savedWishlist)}">
          ${ICONS.heart}
          ${storeState.wishlist.length > 0 ? `<span class="tabular-nums">${storeState.wishlist.length}</span>` : ''}
        </button>

        <button type="button" class="btn-bag" data-action="open-cart">
          ${ICONS.bag}
          <span>${escapeHtml(t.nav.bag)}</span>
          <span class="tabular-nums">(${count})</span>
        </button>

        <button type="button" class="btn-mobile-menu" data-action="toggle-mobile-menu" aria-label="Toggle menu" aria-expanded="${storeState.mobileMenuOpen ? 'true' : 'false'}">
          ${storeState.mobileMenuOpen ? ICONS.close : ICONS.menu}
        </button>
      </div>
    </div>
  `;

  if (storeState.mobileMenuOpen) {
    mobilePanel.hidden = false;
    mobilePanel.innerHTML = `
      <nav class="mobile-nav-list" aria-label="Mobile navigation">
        ${navItems
          .map((item) => {
            const active = storeState.route === item.id;
            return `<button type="button" class="mobile-nav-link${active ? ' is-active' : ''}" data-action="nav" data-route="${item.id}">${escapeHtml(item.label)}</button>`;
          })
          .join('')}
        <button type="button" class="mobile-nav-link" data-action="open-auth">${escapeHtml(userLabel)}</button>
        <button type="button" class="mobile-nav-link" data-action="open-wishlist">${escapeHtml(t.nav.savedWishlist)} (${storeState.wishlist.length})</button>
      </nav>
      <div class="mobile-menu-controls">
        <span style="font-size:0.75rem;text-transform:uppercase;letter-spacing:0.1em;color:var(--ink-secondary)">${escapeHtml(t.footer.language)}</span>
        <div class="swatch-row">
          ${['en', 'fr', 'es']
            .map(
              (code) => `<button type="button" class="size-chip-btn${storeState.language === code ? ' is-active' : ''}" data-action="set-lang" data-lang="${code}">${code.toUpperCase()}</button>`
            )
            .join('')}
        </div>
      </div>
    `;
  } else {
    mobilePanel.hidden = true;
    mobilePanel.innerHTML = '';
  }
}

function renderFooter() {
  const footerEl = document.getElementById('site-footer');
  if (!footerEl) return;
  const t = getTranslation();

  footerEl.innerHTML = `
    <div class="container">
      <div class="footer-grid">
        <div>
          <span class="brand-wordmark">URBAN VIBE</span>
          <p style="margin-top:1rem;max-width:22rem;font-size:0.875rem;color:var(--ink-secondary);line-height:1.65;">
            ${escapeHtml(t.footer.tagline)}
          </p>
        </div>

        <div>
          <h3 class="footer-heading">${escapeHtml(t.footer.categories)}</h3>
          <ul class="footer-list">
            ${PRODUCT_CATEGORIES.map(
              (cat) => `<li><button type="button" class="footer-link" data-action="nav-cat" data-category="${escapeHtml(cat)}">${escapeHtml(t.categories[cat] || cat)}</button></li>`
            ).join('')}
          </ul>
        </div>

        <div>
          <h3 class="footer-heading">${escapeHtml(t.footer.house)}</h3>
          <ul class="footer-list">
            <li><button type="button" class="footer-link" data-action="nav" data-route="collections">${escapeHtml(t.footer.collections)}</button></li>
            <li><button type="button" class="footer-link" data-action="nav" data-route="about">${escapeHtml(t.footer.aboutUs)}</button></li>
            <li><button type="button" class="footer-link" data-action="nav" data-route="contact">${escapeHtml(t.footer.contact)}</button></li>
            <li><button type="button" class="footer-link" data-action="nav" data-route="cart">${escapeHtml(t.footer.shoppingBag)}</button></li>
            <li><button type="button" class="footer-link" data-action="open-wishlist">${escapeHtml(t.footer.savedWishlist)}</button></li>
          </ul>
        </div>

        <div>
          <h3 class="footer-heading">${escapeHtml(t.footer.newsletterTitle)}</h3>
          <p style="margin-top:0.85rem;font-size:0.875rem;color:var(--ink-secondary);">
            ${escapeHtml(t.footer.newsletterDesc)}
          </p>
          <form id="footer-newsletter-form" style="margin-top:1rem;display:flex;gap:0.5rem;">
            <label for="footer-newsletter-email" class="sr-only">${escapeHtml(t.auth.email)}</label>
            <input id="footer-newsletter-email" type="email" required class="input-field" placeholder="${escapeHtml(t.footer.newsletterPlaceholder)}" style="flex:1;" />
            <button type="submit" class="btn-white">${escapeHtml(t.footer.join)}</button>
          </form>
          <p id="footer-newsletter-status" style="margin-top:0.6rem;font-size:0.75rem;color:var(--accent-acid);" hidden>${escapeHtml(t.footer.joinedMsg)}</p>

          <div style="margin-top:1.5rem;display:flex;align-items:center;gap:0.75rem;">
            <span style="font-size:0.75rem;text-transform:uppercase;color:var(--ink-muted);">${escapeHtml(t.footer.language)}</span>
            <div class="swatch-row">
              ${['en', 'fr', 'es']
                .map(
                  (code) => `<button type="button" class="size-chip-btn${storeState.language === code ? ' is-active' : ''}" data-action="set-lang" data-lang="${code}">${code.toUpperCase()}</button>`
                )
                .join('')}
            </div>
          </div>
        </div>
      </div>

      <div class="footer-bottom">
        <p>© 2026 URBAN VIBE ATELIER. ALL RIGHTS RESERVED.</p>
        <p>CASABLANCA · PARIS · TOKYO</p>
      </div>
    </div>
  `;
}

function renderHomePage() {
  const t = getTranslation();
  const featured = PRODUCTS.filter((p) => p.featured);
  const items =
    storeState.homeCategoryFilter === 'All'
      ? featured
      : PRODUCTS.filter((p) => p.category === storeState.homeCategoryFilter).slice(0, 6);

  return `
    <section class="hero-section">
      <div class="hero-media">
        <img src="${escapeHtml(HERO_IMAGE)}" alt="URBAN VIBE streetwear editorial campaign" referrerpolicy="no-referrer" class="hero-bg-img" id="hero-parallax-img" />
        <div class="hero-scrim-bottom"></div>
        <div class="hero-scrim-side"></div>
      </div>

      <div class="container hero-content">
        <p class="hero-kicker hero-stagger">
          <span>${escapeHtml(t.hero.kickerLeft)}</span>
          <span class="text-acid" aria-hidden="true">·</span>
          <span>${escapeHtml(t.hero.kickerRight)}</span>
        </p>

        <h1 class="hero-title hero-stagger">${escapeHtml(t.hero.title)}</h1>

        <p class="hero-subtitle hero-stagger">${escapeHtml(t.hero.subtitle)}</p>

        <div class="hero-actions hero-stagger">
          <button type="button" class="btn-primary" data-action="nav" data-route="shop">
            <span>${escapeHtml(t.hero.shopNow)}</span>
            ${ICONS.arrowRight}
          </button>
          <button type="button" class="btn-outline" data-action="nav" data-route="collections">
            <span>${escapeHtml(t.hero.exploreDrops)}</span>
          </button>
        </div>

        <button type="button" class="scroll-cue" data-action="scroll-to-featured">
          ${ICONS.arrowDown}
          <span>${escapeHtml(t.hero.scrollCue)}</span>
        </button>
      </div>
    </section>

    <section id="featured-drops" class="container section-block">
      <div class="section-header">
        <div>
          <p class="kicker">${escapeHtml(t.home.archiveKicker)}</p>
          <h2 class="section-title">${escapeHtml(t.home.featuredHeading)}</h2>
        </div>

        <button type="button" class="text-link-cta" data-action="nav" data-route="shop">
          <span>${escapeHtml(t.home.viewCatalog)}</span>
          ${ICONS.arrowRight}
        </button>
      </div>

      <div class="filter-tabs" role="tablist" aria-label="Featured categories">
        <button type="button" class="filter-tab${storeState.homeCategoryFilter === 'All' ? ' is-active' : ''}" data-action="home-filter" data-category="All">${escapeHtml(t.home.allFeatured)}</button>
        ${PRODUCT_CATEGORIES.map(
          (cat) => `<button type="button" class="filter-tab${storeState.homeCategoryFilter === cat ? ' is-active' : ''}" data-action="home-filter" data-category="${escapeHtml(cat)}">${escapeHtml(t.categories[cat] || cat)}</button>`
        ).join('')}
      </div>

      <div class="product-grid stagger-grid" id="home-product-grid">
        ${items.map(renderProductCardHtml).join('')}
      </div>
    </section>

    <section class="editorial-section">
      <div class="container">
        <div class="split-grid">
          <div class="col-6 editorial-copy">
            <div>
              <p class="kicker">${escapeHtml(t.home.materialKicker)}</p>
              <h2 class="section-title">${escapeHtml(t.home.materialHeading)}</h2>
              <p style="margin-top:1.25rem;max-width:34rem;font-size:0.95rem;color:var(--ink-secondary);line-height:1.7;">
                ${escapeHtml(t.home.materialBody)}
              </p>
              <div style="margin-top:2rem;">
                <button type="button" class="btn-outline" data-action="nav" data-route="about">
                  <span>${escapeHtml(t.home.craftCta)}</span>
                  ${ICONS.arrowRight}
                </button>
              </div>
            </div>

            <div class="metrics-grid">
              <div>
                <p class="metric-val tabular-nums">520 GSM</p>
                <p class="metric-label">${escapeHtml(t.home.metricFleece)}</p>
              </div>
              <div>
                <p class="metric-val tabular-nums">20,000 MM</p>
                <p class="metric-label">${escapeHtml(t.home.metricWaterproof)}</p>
              </div>
              <div>
                <p class="metric-val text-acid tabular-nums">500</p>
                <p class="metric-label">${escapeHtml(t.home.metricNumbered)}</p>
              </div>
            </div>
          </div>

          <div class="col-6 editorial-media">
            <img src="/src/assets/images/prod_technical_jacket_1797090637164.jpg" alt="Storm-Shell Cropped Bomber editorial silhouette" loading="lazy" referrerpolicy="no-referrer" />
            <div class="editorial-media-overlay"></div>
            <div class="editorial-media-caption">
              <div>
                <p class="kicker">${escapeHtml(t.home.featuredOuterwear)}</p>
                <p style="margin-top:0.25rem;font-family:var(--font-display);font-size:1.75rem;font-weight:700;color:#fff;text-transform:uppercase;">
                  Storm-Shell Cropped Bomber
                </p>
              </div>
              <button type="button" class="btn-white" data-action="open-product" data-product-id="uv-jacket-01">
                ${escapeHtml(t.home.inspectPiece)}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  `;
}

function getFilteredShopProducts() {
  let list = [...PRODUCTS];
  if (storeState.shopCategoryFilter !== 'All') {
    list = list.filter((p) => p.category === storeState.shopCategoryFilter);
  }
  if (storeState.shopCollectionFilter !== 'All') {
    list = list.filter((p) => p.collection === storeState.shopCollectionFilter);
  }
  if (storeState.shopSizeFilter !== 'All') {
    list = list.filter((p) => p.sizes.includes(storeState.shopSizeFilter));
  }
  if (storeState.shopColorFilter !== 'All') {
    list = list.filter((p) => p.colors.some((c) => c.family === storeState.shopColorFilter));
  }
  const q = storeState.shopSearchQuery.trim().toLowerCase();
  if (q) {
    list = list.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.collection.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.colors.some((c) => c.name.toLowerCase().includes(q))
    );
  }
  if (storeState.shopSortBy === 'price-asc') {
    list.sort((a, b) => a.price - b.price);
  } else if (storeState.shopSortBy === 'price-desc') {
    list.sort((a, b) => b.price - a.price);
  }
  return list;
}

function renderShopGridContents() {
  const t = getTranslation();
  const filtered = getFilteredShopProducts();
  const countEl = document.getElementById('shop-results-count');
  const gridContainer = document.getElementById('shop-results-wrap');
  if (countEl) {
    countEl.textContent = `${t.shop.showing} ${filtered.length} ${t.shop.of} ${PRODUCTS.length} ${t.shop.pieces}`;
  }
  if (!gridContainer) return;

  if (filtered.length === 0) {
    gridContainer.innerHTML = `
      <div class="empty-state-box">
        <p style="font-family:var(--font-display);font-size:1.85rem;font-weight:700;color:#fff;text-transform:uppercase;">${escapeHtml(t.shop.emptyTitle)}</p>
        <p style="margin-top:0.5rem;max-width:26rem;font-size:0.875rem;color:var(--ink-secondary);">${escapeHtml(t.shop.emptyDesc)}</p>
        <button type="button" class="btn-primary" style="margin-top:1.5rem;" data-action="reset-shop-filters">${escapeHtml(t.shop.resetFilters)}</button>
      </div>
    `;
  } else {
    gridContainer.innerHTML = `<div class="product-grid stagger-grid">${filtered.map(renderProductCardHtml).join('')}</div>`;
  }
  attachStaggerAnimations();
}

function renderShopPage() {
  const t = getTranslation();
  const filtered = getFilteredShopProducts();

  return `
    <div class="container section-block">
      <div class="section-header">
        <div>
          <p class="kicker">${escapeHtml(t.shop.kicker)}</p>
          <h1 class="section-title">${escapeHtml(t.shop.title)}</h1>
        </div>
        <p id="shop-results-count" class="tabular-nums" style="font-family:var(--font-mono);font-size:0.75rem;color:var(--ink-secondary);">
          ${escapeHtml(t.shop.showing)} ${filtered.length} ${escapeHtml(t.shop.of)} ${PRODUCTS.length} ${escapeHtml(t.shop.pieces)}
        </p>
      </div>

      <div class="filter-tabs" role="tablist" aria-label="Product categories">
        <button type="button" class="filter-tab${storeState.shopCategoryFilter === 'All' ? ' is-active' : ''}" data-action="shop-cat" data-category="All">${escapeHtml(t.shop.allCategories)}</button>
        ${PRODUCT_CATEGORIES.map(
          (cat) => `<button type="button" class="filter-tab${storeState.shopCategoryFilter === cat ? ' is-active' : ''}" data-action="shop-cat" data-category="${escapeHtml(cat)}">${escapeHtml(t.categories[cat] || cat)}</button>`
        ).join('')}
      </div>

      <div class="shop-toolbar">
        <div class="search-wrap">
          <span class="search-icon">${ICONS.search}</span>
          <label for="shop-search-input" class="sr-only">Search catalog</label>
          <input id="shop-search-input" type="search" class="input-field" value="${escapeHtml(storeState.shopSearchQuery)}" placeholder="${escapeHtml(t.shop.searchPlaceholder)}" />
        </div>

        <div>
          <label for="shop-collection-select" class="sr-only">Filter by collection</label>
          <select id="shop-collection-select" class="select-field">
            <option value="All"${storeState.shopCollectionFilter === 'All' ? ' selected' : ''}>${escapeHtml(t.shop.allCollections)}</option>
            ${COLLECTIONS.map(
              (c) => `<option value="${escapeHtml(c.id)}"${storeState.shopCollectionFilter === c.id ? ' selected' : ''}>${escapeHtml(c.id)}</option>`
            ).join('')}
          </select>
        </div>

        <div class="size-filter-row">
          <span style="font-size:0.75rem;color:var(--ink-muted);margin-right:0.25rem;">${escapeHtml(t.shop.sizeLabel)}:</span>
          <button type="button" class="size-chip-btn${storeState.shopSizeFilter === 'All' ? ' is-active' : ''}" data-action="shop-size" data-size="All">${escapeHtml(t.shop.allSizes)}</button>
          ${ALL_SIZES.map(
            (sz) => `<button type="button" class="size-chip-btn${storeState.shopSizeFilter === sz ? ' is-active' : ''}" data-action="shop-size" data-size="${sz}">${sz}</button>`
          ).join('')}
        </div>

        <div>
          <label for="shop-sort-select" class="sr-only">Sort products</label>
          <select id="shop-sort-select" class="select-field">
            <option value="featured"${storeState.shopSortBy === 'featured' ? ' selected' : ''}>${escapeHtml(t.shop.sortFeatured)}</option>
            <option value="price-asc"${storeState.shopSortBy === 'price-asc' ? ' selected' : ''}>${escapeHtml(t.shop.sortLowHigh)}</option>
            <option value="price-desc"${storeState.shopSortBy === 'price-desc' ? ' selected' : ''}>${escapeHtml(t.shop.sortHighLow)}</option>
          </select>
        </div>
      </div>

      <div class="color-filter-bar" role="group" aria-label="${escapeHtml(t.shop.colorLabel)}">
        <span style="font-size:0.75rem;color:var(--ink-muted);margin-right:0.25rem;text-transform:uppercase;letter-spacing:0.08em;">${escapeHtml(t.shop.colorLabel)}:</span>
        ${COLOR_FILTERS.map((cf) => {
          const active = storeState.shopColorFilter === cf.id ? ' is-active' : '';
          const dot = cf.id !== 'All' ? `<span class="color-chip-dot" style="background-color:${escapeHtml(cf.hex)}"></span>` : '';
          return `<button type="button" class="color-filter-chip${active}" data-action="shop-color" data-color="${escapeHtml(cf.id)}">${dot}<span>${escapeHtml(t.shop[cf.labelKey] || cf.id)}</span></button>`;
        }).join('')}
      </div>

      <div id="shop-results-wrap">
        ${
          filtered.length === 0
            ? `<div class="empty-state-box">
                <p style="font-family:var(--font-display);font-size:1.85rem;font-weight:700;color:#fff;text-transform:uppercase;">${escapeHtml(t.shop.emptyTitle)}</p>
                <p style="margin-top:0.5rem;max-width:26rem;font-size:0.875rem;color:var(--ink-secondary);">${escapeHtml(t.shop.emptyDesc)}</p>
                <button type="button" class="btn-primary" style="margin-top:1.5rem;" data-action="reset-shop-filters">${escapeHtml(t.shop.resetFilters)}</button>
              </div>`
            : `<div class="product-grid stagger-grid">${filtered.map(renderProductCardHtml).join('')}</div>`
        }
      </div>
    </div>
  `;
}

function renderCollectionsPage() {
  return `
    <div class="container section-block">
      <div class="section-header">
        <div>
          <p class="kicker">Seasonal Capsules</p>
          <h1 class="section-title">Collections</h1>
          <p style="margin-top:0.75rem;max-width:40rem;font-size:0.95rem;color:var(--ink-secondary);">
            Three distinct architectural capsules spanning heavyweight studio fleece, weather-sealed ripstop utility, and monochrome footwear.
          </p>
        </div>
      </div>

      <div class="collections-stack">
        ${COLLECTIONS.map((col, index) => {
          const items = PRODUCTS.filter((p) => p.collection === col.id).slice(0, 3);
          return `
            <section class="collection-block">
              <div class="collection-banner">
                <div class="collection-banner-media" style="${index % 2 === 1 ? 'order:2;' : ''}">
                  <img src="${escapeHtml(col.heroImage)}" alt="${escapeHtml(col.id)} streetwear capsule" loading="lazy" referrerpolicy="no-referrer" />
                </div>
                <div class="collection-banner-info">
                  <div>
                    <div style="display:flex;align-items:center;gap:0.65rem;font-size:0.75rem;color:var(--ink-secondary);">
                      <span class="text-acid">${escapeHtml(col.season)}</span>
                      <span aria-hidden="true">·</span>
                      <span class="tabular-nums">${col.pieceCount} Pieces</span>
                    </div>
                    <h2 style="margin-top:0.75rem;font-family:var(--font-display);font-size:clamp(2.2rem,4vw,3.2rem);font-weight:800;color:#fff;text-transform:uppercase;">${escapeHtml(col.id)}</h2>
                    <p style="margin-top:0.35rem;font-size:0.9rem;font-weight:600;color:#d4d4d8;">${escapeHtml(col.subtitle)}</p>
                    <p style="margin-top:1rem;max-width:32rem;font-size:0.875rem;color:var(--ink-secondary);line-height:1.65;">${escapeHtml(col.description)}</p>
                  </div>
                  <div>
                    <button type="button" class="btn-white" data-action="shop-collection" data-collection="${escapeHtml(col.id)}">
                      <span>Shop ${escapeHtml(col.id)}</span>
                      ${ICONS.arrowRight}
                    </button>
                  </div>
                </div>
              </div>

              <div class="product-grid stagger-grid">
                ${items.map(renderProductCardHtml).join('')}
              </div>
            </section>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

function renderProductDetailPage() {
  const t = getTranslation();
  const product = PRODUCTS.find((p) => p.id === storeState.selectedProductId) || PRODUCTS[0];

  if (pdpState.productId !== product.id) {
    pdpState.productId = product.id;
    pdpState.size = 'L';
    pdpState.colorIdx = cardSelectedColors[product.id] || 0;
    pdpState.quantity = 1;
    pdpState.showSizeGuide = false;
  }

  const activeColor = getActiveColor(product, pdpState.colorIdx);
  const saved = isWishlisted(product.id);
  const related = PRODUCTS.filter(
    (p) => p.id !== product.id && (p.category === product.category || p.collection === product.collection)
  ).slice(0, 3);

  return `
    <div class="container section-block" style="padding-top:2.5rem;padding-bottom:6rem;">
      <button type="button" class="text-link-cta" data-action="nav" data-route="shop">
        ${ICONS.arrowLeft}
        <span>${escapeHtml(t.product.backToCatalog)}</span>
      </button>

      <div class="pdp-grid">
        <div>
          <div class="pdp-main-media">
            ${renderProductVisualHtml(product, activeColor)}
          </div>

          <div class="pdp-specs-box">
            <div>
              <p style="font-size:0.75rem;text-transform:uppercase;color:var(--ink-muted);">${escapeHtml(t.product.textileComp)}</p>
              <p style="margin-top:0.25rem;font-size:0.875rem;font-weight:500;color:#fff;">${escapeHtml(product.fabric)}</p>
            </div>
            <div>
              <p style="font-size:0.75rem;text-transform:uppercase;color:var(--ink-muted);">${escapeHtml(t.product.silhouetteFit)}</p>
              <p style="margin-top:0.25rem;font-size:0.875rem;font-weight:500;color:#fff;">${escapeHtml(product.fit)}</p>
            </div>
            <div class="span-2" style="padding-top:1rem;border-top:1px solid var(--border-subtle);">
              <p style="font-size:0.75rem;text-transform:uppercase;color:var(--ink-muted);">${escapeHtml(t.product.constructionNotes)}</p>
              <ul class="spec-list">
                ${product.specs
                  .map(
                    (spec) => `<li class="spec-item"><span class="text-acid">${ICONS.check}</span><span>${escapeHtml(spec)}</span></li>`
                  )
                  .join('')}
              </ul>
            </div>
          </div>
        </div>

        <div class="pdp-purchase-panel">
          <div style="display:flex;align-items:center;gap:0.5rem;font-size:0.75rem;color:var(--ink-secondary);flex-wrap:wrap;">
            <span>${escapeHtml(t.categories[product.category] || product.category)}</span>
            <span aria-hidden="true">·</span>
            <span>${escapeHtml(product.collection)}</span>
            ${product.tag ? `<span aria-hidden="true">·</span><span class="text-acid">${escapeHtml(product.tag)}</span>` : ''}
          </div>

          <h1 style="margin-top:0.65rem;font-family:var(--font-display);font-size:clamp(2.2rem,4vw,3rem);font-weight:800;line-height:0.96;text-transform:uppercase;color:#fff;">
            ${escapeHtml(product.name)}
          </h1>

          <div style="margin-top:0.85rem;padding-bottom:1.1rem;border-bottom:1px solid var(--border-subtle);display:flex;align-items:baseline;justify-content:space-between;gap:1rem;">
            <span class="price-mono tabular-nums" style="font-size:1.5rem;">${formatPrice(product.price)}</span>
            <span class="text-acid" style="font-size:0.75rem;font-weight:600;">${escapeHtml(t.product.inStock)}</span>
          </div>

          <p style="margin-top:1.15rem;font-size:0.875rem;color:#d4d4d8;line-height:1.65;">
            ${escapeHtml(product.description)}
          </p>

          <div style="margin-top:1.4rem;">
            <div style="display:flex;align-items:center;justify-content:space-between;font-size:0.75rem;color:var(--ink-secondary);">
              <span style="text-transform:uppercase;letter-spacing:0.08em;">${escapeHtml(t.product.colorway)}</span>
              <span style="font-weight:600;color:#fff;">${escapeHtml(activeColor.name)}</span>
            </div>
            <div class="swatch-row" style="margin-top:0.6rem;gap:0.65rem;">
              ${product.colors
                .map(
                  (col, idx) => `<button type="button" class="swatch-btn${idx === pdpState.colorIdx ? ' is-active' : ''}" data-action="pdp-color" data-color-idx="${idx}" style="width:1.9rem;height:1.9rem;background-color:${escapeHtml(col.hex)}" aria-label="Select color ${escapeHtml(col.name)}"></button>`
                )
                .join('')}
            </div>
          </div>

          <div style="margin-top:1.4rem;">
            <div style="display:flex;align-items:center;justify-content:space-between;font-size:0.75rem;color:var(--ink-secondary);">
              <span style="text-transform:uppercase;letter-spacing:0.08em;">${escapeHtml(t.product.selectSize)}</span>
              <button type="button" data-action="pdp-toggle-guide" style="display:inline-flex;align-items:center;gap:0.35rem;color:#d4d4d8;text-decoration:underline;text-underline-offset:4px;">
                ${ICONS.ruler}
                <span>${escapeHtml(pdpState.showSizeGuide ? t.product.hideSizeGuide : t.product.sizeGuide)}</span>
              </button>
            </div>

            <div class="size-grid-5">
              ${product.sizes
                .map(
                  (sz) => `<button type="button" class="size-select-btn${pdpState.size === sz ? ' is-active' : ''}" data-action="pdp-size" data-size="${sz}">${sz}</button>`
                )
                .join('')}
            </div>

            ${
              pdpState.showSizeGuide
                ? `<div class="size-guide-box">
                    <table class="size-guide-table">
                      <thead><tr><th>${escapeHtml(t.shop.sizeLabel)}</th><th>Chest (cm)</th><th>Length (cm)</th></tr></thead>
                      <tbody>
                        <tr><td>S</td><td>118</td><td>68</td></tr>
                        <tr><td>M</td><td>124</td><td>71</td></tr>
                        <tr><td>L</td><td>130</td><td>73</td></tr>
                        <tr><td>XL</td><td>136</td><td>76</td></tr>
                        <tr><td>XXL</td><td>142</td><td>78</td></tr>
                      </tbody>
                    </table>
                  </div>`
                : ''
            }
          </div>

          <div style="margin-top:1.75rem;display:flex;align-items:center;gap:0.75rem;">
            <div class="qty-stepper">
              <button type="button" class="qty-btn" data-action="pdp-qty" data-delta="-1" aria-label="Decrease quantity">${ICONS.minus}</button>
              <span class="qty-val tabular-nums">${pdpState.quantity}</span>
              <button type="button" class="qty-btn" data-action="pdp-qty" data-delta="1" aria-label="Increase quantity">${ICONS.plus}</button>
            </div>

            <button type="button" class="btn-primary" style="flex:1;" data-action="pdp-add">
              <span>${escapeHtml(t.product.addToBag)} — ${formatPrice(product.price * pdpState.quantity)}</span>
            </button>

            <button type="button" class="icon-square-btn${saved ? ' is-saved' : ''}" style="width:3rem;height:3rem;" data-action="toggle-wishlist" data-product-id="${escapeHtml(product.id)}" aria-label="Toggle wishlist">
              ${saved ? ICONS.heartFilled : ICONS.heart}
            </button>
          </div>

          <div style="margin-top:1.5rem;padding-top:1.25rem;border-top:1px solid var(--border-subtle);display:flex;flex-direction:column;gap:0.6rem;font-size:0.75rem;color:var(--ink-secondary);">
            <div style="display:flex;align-items:center;gap:0.6rem;">${ICONS.truck}<span>${escapeHtml(t.product.freeShippingNote)}</span></div>
            <div style="display:flex;align-items:center;gap:0.6rem;">${ICONS.shield}<span>${escapeHtml(t.product.returnsNote)}</span></div>
          </div>
        </div>
      </div>

      ${
        related.length > 0
          ? `<section style="margin-top:4.5rem;padding-top:3rem;border-top:1px solid var(--border-subtle);">
              <div style="display:flex;align-items:flex-end;justify-content:space-between;">
                <h2 class="section-title" style="font-size:2.2rem;">${escapeHtml(t.product.completeFit)}</h2>
                <button type="button" class="text-link-cta" data-action="nav" data-route="shop">${escapeHtml(t.product.viewAll)}</button>
              </div>
              <div class="product-grid stagger-grid">
                ${related.map(renderProductCardHtml).join('')}
              </div>
            </section>`
          : ''
      }
    </div>

    <div class="mobile-pdp-bar">
      <div style="min-width:0;">
        <p style="font-size:0.75rem;font-weight:600;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(product.name)}</p>
        <p class="text-acid tabular-nums" style="font-family:var(--font-mono);font-size:0.75rem;">
          ${formatPrice(product.price)} · ${escapeHtml(t.shop.sizeLabel)} ${pdpState.size}
        </p>
      </div>
      <button type="button" class="btn-primary" style="min-height:40px;padding:0.5rem 1.1rem;" data-action="pdp-add">
        ${escapeHtml(t.product.addToBag)}
      </button>
    </div>
  `;
}

function renderAboutPage() {
  const t = getTranslation();
  return `
    <div class="container section-block">
      <div class="section-header">
        <div>
          <p class="kicker">${escapeHtml(t.about.kicker)}</p>
          <h1 class="section-title">${escapeHtml(t.about.title)}</h1>
        </div>
      </div>

      <div class="collection-banner" style="margin-top:2.5rem;">
        <div class="collection-banner-info">
          <div>
            <h2 style="font-family:var(--font-display);font-size:clamp(1.9rem,3vw,2.6rem);font-weight:700;color:#fff;text-transform:uppercase;">
              ${escapeHtml(t.about.heading)}
            </h2>
            <p style="margin-top:1.25rem;font-size:0.95rem;color:#d4d4d8;line-height:1.7;">${escapeHtml(t.about.p1)}</p>
            <p style="margin-top:1rem;font-size:0.875rem;color:var(--ink-secondary);line-height:1.7;">${escapeHtml(t.about.p2)}</p>
          </div>
          <div class="metrics-grid">
            <div><p class="metric-val">3</p><p class="metric-label">Flagship studios</p></div>
            <div><p class="metric-val">520 GSM</p><p class="metric-label">Signature fleece weight</p></div>
            <div><p class="metric-val text-acid">100%</p><p class="metric-label">Organic milled cotton</p></div>
          </div>
        </div>
        <div class="collection-banner-media">
          <img src="${escapeHtml(HERO_IMAGE)}" alt="URBAN VIBE architectural streetwear studio" referrerpolicy="no-referrer" />
        </div>
      </div>

      <div class="pillars-grid">
        <div class="pillar-card">
          <p class="kicker">01. Proportion</p>
          <h3 style="margin-top:0.75rem;font-family:var(--font-display);font-size:1.6rem;font-weight:700;color:#fff;text-transform:uppercase;">Boxy Drop-Shoulder Cuts</h3>
          <p style="margin-top:0.75rem;font-size:0.875rem;color:var(--ink-secondary);line-height:1.65;">Patterned for effortless layering over heavyweight tees and under cropped technical outerwear without restricting mobility.</p>
        </div>
        <div class="pillar-card">
          <p class="kicker">02. Utility</p>
          <h3 style="margin-top:0.75rem;font-family:var(--font-display);font-size:1.6rem;font-weight:700;color:#fff;text-transform:uppercase;">Weather-Sealed Construction</h3>
          <p style="margin-top:0.75rem;font-size:0.875rem;color:var(--ink-secondary);line-height:1.65;">Japanese cotton-nylon ripstop, YKK Excella hardware, and DWR coatings tested against sudden urban downpours.</p>
        </div>
        <div class="pillar-card">
          <p class="kicker">03. Restraint</p>
          <h3 style="margin-top:0.75rem;font-family:var(--font-display);font-size:1.6rem;font-weight:700;color:#fff;text-transform:uppercase;">Numbered Small Runs</h3>
          <p style="margin-top:0.75rem;font-size:0.875rem;color:var(--ink-secondary);line-height:1.65;">Each seasonal drop is capped at 500 numbered units per colorway to eliminate overproduction and preserve silhouette integrity.</p>
        </div>
      </div>

      <div style="margin-top:2.5rem;">
        <button type="button" class="btn-primary" data-action="nav" data-route="shop">
          <span>${escapeHtml(t.about.cta)}</span>
          ${ICONS.arrowRight}
        </button>
      </div>
    </div>
  `;
}

function renderContactPage() {
  const t = getTranslation();
  return `
    <div class="container section-block">
      <div class="section-header">
        <div>
          <p class="kicker">${escapeHtml(t.contact.kicker)}</p>
          <h1 class="section-title">${escapeHtml(t.contact.title)}</h1>
        </div>
      </div>

      <div class="contact-grid">
        <div style="display:flex;flex-direction:column;gap:1.5rem;">
          <div>
            <h2 style="font-family:var(--font-display);font-size:2rem;font-weight:700;color:#fff;text-transform:uppercase;">${escapeHtml(t.contact.studiosHeading)}</h2>
            <p style="margin-top:0.5rem;font-size:0.875rem;color:var(--ink-secondary);line-height:1.65;">${escapeHtml(t.contact.studiosDesc)}</p>
          </div>

          <div style="padding-top:1.25rem;border-top:1px solid var(--border-subtle);display:flex;flex-direction:column;gap:1.15rem;font-size:0.875rem;">
            <div style="display:flex;gap:0.85rem;align-items:flex-start;">
              <span class="text-acid">${ICONS.mapPin}</span>
              <div><p style="font-weight:600;color:#fff;">Casablanca Maarif Studio</p><p style="color:var(--ink-secondary);">28 Boulevard Al Massira Al Khadra, Casablanca 20100</p></div>
            </div>
            <div style="display:flex;gap:0.85rem;align-items:flex-start;">
              <span class="text-acid">${ICONS.mapPin}</span>
              <div><p style="font-weight:600;color:#fff;">Paris Marais Showroom</p><p style="color:var(--ink-secondary);">42 Rue des Francs-Bourgeois, 75003 Paris</p></div>
            </div>
            <div style="display:flex;gap:0.85rem;align-items:flex-start;">
              <span class="text-acid">${ICONS.mail}</span>
              <div><p style="font-weight:600;color:#fff;">Direct Concierge</p><p style="color:var(--ink-secondary);">concierge@urbanvibe-atelier.com</p></div>
            </div>
            <div style="display:flex;gap:0.85rem;align-items:flex-start;">
              <span class="text-acid">${ICONS.phone}</span>
              <div><p style="font-weight:600;color:#fff;">Client Line (Mon–Sat, 10:00–19:00)</p><p class="tabular-nums" style="font-family:var(--font-mono);color:var(--ink-secondary);">+212 5 22 48 90 14</p></div>
            </div>
          </div>
        </div>

        <div class="surface-card">
          ${
            contactFormState.submitted
              ? `<div style="padding:2rem 0;">
                  <div style="width:2.75rem;height:2.75rem;display:flex;align-items:center;justify-content:center;background:var(--accent-acid);color:#09090b;border-radius:2px;">${ICONS.check}</div>
                  <h2 style="margin-top:1.25rem;font-family:var(--font-display);font-size:2rem;font-weight:700;color:#fff;text-transform:uppercase;">${escapeHtml(t.contact.receivedTitle)}</h2>
                  <p style="margin-top:0.6rem;font-size:0.875rem;color:#d4d4d8;max-width:28rem;">
                    Thank you, ${escapeHtml(contactFormState.name)}. Our client concierge has logged your ${escapeHtml(contactFormState.topic.toLowerCase())} message and will reply to ${escapeHtml(contactFormState.email)} within one business day.
                  </p>
                  <button type="button" class="btn-outline" style="margin-top:1.5rem;" data-action="contact-reset">Send Another Message</button>
                </div>`
              : `<form id="contact-form" class="form-grid-2">
                  <div>
                    <label for="contact-name" class="form-label">${escapeHtml(t.auth.fullName)}</label>
                    <input id="contact-name" type="text" required class="input-field" value="${escapeHtml(contactFormState.name)}" placeholder="Youssef Amrani" />
                  </div>
                  <div>
                    <label for="contact-email" class="form-label">${escapeHtml(t.auth.email)}</label>
                    <input id="contact-email" type="email" required class="input-field" value="${escapeHtml(contactFormState.email)}" placeholder="youssef@example.com" />
                  </div>
                  <div class="span-2">
                    <label for="contact-topic" class="form-label">Topic</label>
                    <select id="contact-topic" class="select-field">
                      <option${contactFormState.topic === 'Order & Sizing Inquiry' ? ' selected' : ''}>Order &amp; Sizing Inquiry</option>
                      <option${contactFormState.topic === 'Showroom Appointment' ? ' selected' : ''}>Showroom Appointment</option>
                      <option${contactFormState.topic === 'Press & Editorial Pull' ? ' selected' : ''}>Press &amp; Editorial Pull</option>
                      <option${contactFormState.topic === 'Wholesale & Stockists' ? ' selected' : ''}>Wholesale &amp; Stockists</option>
                    </select>
                  </div>
                  <div class="span-2">
                    <label for="contact-message" class="form-label">Message</label>
                    <textarea id="contact-message" rows="5" required class="textarea-field" placeholder="How can our studio assist you?">${escapeHtml(contactFormState.message)}</textarea>
                  </div>
                  <div class="span-2">
                    <button type="submit" class="btn-primary">${escapeHtml(t.contact.sendInquiry)}</button>
                  </div>
                </form>`
          }
        </div>
      </div>
    </div>
  `;
}

function renderCartPage() {
  const t = getTranslation();
  const { subtotal, discount, shipping, total } = getCartTotals();

  return `
    <div class="container section-block">
      <div class="section-header">
        <div>
          <p class="kicker">Review Selection</p>
          <h1 class="section-title">${escapeHtml(t.footer.shoppingBag)}</h1>
        </div>
      </div>

      ${
        storeState.cart.length === 0
          ? `<div class="empty-state-box">
              <span style="color:var(--ink-muted);">${ICONS.bag}</span>
              <h2 style="margin-top:1rem;font-family:var(--font-display);font-size:2rem;font-weight:700;color:#fff;text-transform:uppercase;">${escapeHtml(t.drawer.emptyBagTitle)}</h2>
              <p style="margin-top:0.5rem;max-width:26rem;font-size:0.875rem;color:var(--ink-secondary);">${escapeHtml(t.drawer.emptyBagDesc)}</p>
              <button type="button" class="btn-primary" style="margin-top:1.5rem;" data-action="nav" data-route="shop">${escapeHtml(t.drawer.browseCatalog)}</button>
            </div>`
          : `<div class="cart-page-grid">
              <div class="cart-list-box">
                ${storeState.cart
                  .map((item) => {
                    const product = PRODUCTS.find((p) => p.id === item.productId);
                    if (!product) return '';
                    const colorObj = product.colors.find((c) => c.name === item.colorName) || product.colors[0];
                    return `
                      <div class="cart-row">
                        <div style="display:flex;gap:1.15rem;align-items:center;min-width:0;">
                          <button type="button" class="drawer-thumb" style="width:7.5rem;height:6rem;" data-action="open-product" data-product-id="${escapeHtml(product.id)}">
                            ${renderProductVisualHtml(product, colorObj)}
                          </button>
                          <div style="min-width:0;">
                            <p style="font-size:0.75rem;color:var(--ink-secondary);">${escapeHtml(t.categories[product.category] || product.category)}</p>
                            <button type="button" class="product-name-btn" style="margin-top:0.2rem;" data-action="open-product" data-product-id="${escapeHtml(product.id)}">${escapeHtml(product.name)}</button>
                            <p style="margin-top:0.2rem;font-size:0.75rem;color:var(--ink-secondary);">${escapeHtml(item.colorName)} · ${escapeHtml(t.shop.sizeLabel)} ${escapeHtml(item.size)}</p>
                          </div>
                        </div>

                        <div style="display:flex;align-items:center;gap:1.25rem;justify-content:space-between;">
                          <div class="qty-stepper" style="height:38px;">
                            <button type="button" class="qty-btn" style="width:2.1rem;" data-action="cart-qty" data-product-id="${escapeHtml(item.productId)}" data-size="${escapeHtml(item.size)}" data-color="${escapeHtml(item.colorName)}" data-delta="-1" aria-label="Decrease quantity">${ICONS.minus}</button>
                            <span class="qty-val tabular-nums" style="font-size:0.78rem;">${item.quantity}</span>
                            <button type="button" class="qty-btn" style="width:2.1rem;" data-action="cart-qty" data-product-id="${escapeHtml(item.productId)}" data-size="${escapeHtml(item.size)}" data-color="${escapeHtml(item.colorName)}" data-delta="1" aria-label="Increase quantity">${ICONS.plus}</button>
                          </div>

                          <span class="price-mono tabular-nums" style="min-width:5.5rem;text-align:right;">${formatPrice(product.price * item.quantity)}</span>

                          <button type="button" style="color:var(--ink-muted);" data-action="cart-remove" data-product-id="${escapeHtml(item.productId)}" data-size="${escapeHtml(item.size)}" data-color="${escapeHtml(item.colorName)}" aria-label="Remove item">
                            ${ICONS.trash}
                          </button>
                        </div>
                      </div>
                    `;
                  })
                  .join('')}
              </div>

              <div class="surface-card">
                <h2 style="font-family:var(--font-display);font-size:1.75rem;font-weight:700;color:#fff;text-transform:uppercase;">Order Summary</h2>

                <form id="promo-form" style="margin-top:1.1rem;">
                  <label for="promo-code-input" class="form-label">Promo Code</label>
                  <div style="display:flex;gap:0.5rem;">
                    <input id="promo-code-input" type="text" class="input-field" value="${escapeHtml(cartFormState.promoInput)}" placeholder="VIBE10" style="text-transform:uppercase;" />
                    <button type="submit" class="btn-outline" style="min-height:40px;padding:0.45rem 1rem;">Apply</button>
                  </div>
                  ${cartFormState.promoError ? `<p style="margin-top:0.4rem;font-size:0.75rem;color:#fb7185;">${escapeHtml(cartFormState.promoError)}</p>` : ''}
                  ${storeState.promoApplied ? `<p class="text-acid" style="margin-top:0.4rem;font-size:0.75rem;">Code VIBE10 applied (10% off)</p>` : ''}
                </form>

                <div class="summary-lines">
                  <div class="summary-line"><span>${escapeHtml(t.drawer.subtotal)}</span><span class="price-mono tabular-nums">${formatPrice(subtotal)}</span></div>
                  ${storeState.promoApplied ? `<div class="summary-line text-acid"><span>Discount (10%)</span><span class="tabular-nums" style="font-family:var(--font-mono);">-${formatPrice(discount)}</span></div>` : ''}
                  <div class="summary-line"><span>Express Shipping</span><span class="price-mono tabular-nums">${shipping === 0 ? 'Complimentary' : formatPrice(shipping)}</span></div>
                  <div class="summary-total"><span>Total</span><span class="text-acid tabular-nums" style="font-family:var(--font-mono);font-size:1.2rem;">${formatPrice(total)}</span></div>
                </div>

                <button type="button" class="btn-primary" style="width:100%;margin-top:1.5rem;" data-action="nav" data-route="checkout">
                  <span>${escapeHtml(t.drawer.checkout)}</span>
                  ${ICONS.arrowRight}
                </button>
              </div>
            </div>`
      }
    </div>
  `;
}

function renderCheckoutPage() {
  const t = getTranslation();

  if (storeState.user) {
    if (!checkoutFormState.fullName && storeState.user.displayName) {
      checkoutFormState.fullName = storeState.user.displayName;
    }
    if (!checkoutFormState.email && storeState.user.email) {
      checkoutFormState.email = storeState.user.email;
    }
  }

  if (storeState.lastOrder && storeState.cart.length === 0) {
    const ord = storeState.lastOrder;
    return `
      <div class="container section-block" style="max-width:52rem;">
        <div class="surface-card">
          <div style="display:flex;align-items:center;gap:0.65rem;" class="text-acid">
            ${ICONS.check}
            <span style="font-size:0.75rem;font-weight:800;letter-spacing:0.16em;text-transform:uppercase;">Dispatch Confirmed</span>
          </div>

          <h1 style="margin-top:1rem;font-family:var(--font-display);font-size:clamp(2.2rem,4vw,3.1rem);font-weight:800;color:#fff;text-transform:uppercase;line-height:0.96;">
            Order #${escapeHtml(ord.orderNumber)} Confirmed — Preparing Shipment
          </h1>
          <p style="margin-top:0.75rem;font-size:0.875rem;color:var(--ink-secondary);">
            Receipt dispatched to <span style="color:#fff;">${escapeHtml(ord.email)}</span> on ${escapeHtml(ord.date)}.
          </p>

          <div style="margin-top:1.75rem;padding:1.25rem 0;border-top:1px solid var(--border-subtle);border-bottom:1px solid var(--border-subtle);display:grid;gap:1rem;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));font-size:0.875rem;">
            <div>
              <p style="font-size:0.72rem;text-transform:uppercase;color:var(--ink-muted);">Recipient &amp; Destination</p>
              <p style="margin-top:0.3rem;font-weight:600;color:#fff;">${escapeHtml(ord.customerName)}</p>
              <p style="color:var(--ink-secondary);">${escapeHtml(ord.shippingAddress)}</p>
            </div>
            <div>
              <p style="font-size:0.72rem;text-transform:uppercase;color:var(--ink-muted);">Settlement Method</p>
              <p style="margin-top:0.3rem;font-weight:600;color:#fff;">${escapeHtml(ord.paymentMethod)}</p>
              <p class="text-acid" style="font-size:0.75rem;margin-top:0.2rem;">Priority Atelier Fulfillment</p>
            </div>
          </div>

          <div style="margin-top:1.5rem;display:flex;flex-direction:column;gap:0.75rem;">
            ${ord.items
              .map(
                (it) => `<div style="display:flex;justify-content:space-between;font-size:0.875rem;">
                  <div><span style="color:#fff;font-weight:500;">${escapeHtml(it.name)}</span> <span style="font-size:0.75rem;color:var(--ink-muted);">(${escapeHtml(it.colorName)} · ${escapeHtml(it.size)} × ${it.quantity})</span></div>
                  <span class="price-mono tabular-nums">${formatPrice(it.price * it.quantity)}</span>
                </div>`
              )
              .join('')}
          </div>

          <div class="summary-total" style="margin-top:1.5rem;">
            <span>Total Paid</span>
            <span class="text-acid tabular-nums" style="font-family:var(--font-mono);font-size:1.3rem;">${formatPrice(ord.total)}</span>
          </div>

          <div style="margin-top:1.75rem;">
            <button type="button" class="btn-white" data-action="clear-order-and-shop">Return to Shop</button>
          </div>
        </div>
      </div>
    `;
  }

  const { subtotal, discount, shipping, total } = getCartTotals();

  return `
    <div class="container section-block">
      <button type="button" class="text-link-cta" data-action="nav" data-route="cart">
        ${ICONS.arrowLeft}
        <span>Back to Shopping Bag</span>
      </button>

      <div class="section-header" style="margin-top:1.25rem;">
        <div>
          <p class="kicker">Secure Dispatch</p>
          <h1 class="section-title">${escapeHtml(t.drawer.checkout)}</h1>
        </div>
        ${
          !storeState.user
            ? `<button type="button" class="btn-outline" data-action="open-auth">${ICONS.user}<span>${escapeHtml(t.auth.signIn)} to Save Order</span></button>`
            : ''
        }
      </div>

      ${
        storeState.cart.length === 0
          ? `<div class="empty-state-box">
              <span style="color:var(--ink-muted);">${ICONS.package}</span>
              <p style="margin-top:1rem;font-family:var(--font-display);font-size:1.75rem;font-weight:700;color:#fff;text-transform:uppercase;">No items in checkout</p>
              <button type="button" class="btn-primary" style="margin-top:1.25rem;" data-action="nav" data-route="shop">${escapeHtml(t.drawer.browseCatalog)}</button>
            </div>`
          : `<form id="checkout-form" class="cart-page-grid">
              <div class="surface-card" style="display:flex;flex-direction:column;gap:2rem;">
                <div>
                  <h2 style="font-family:var(--font-display);font-size:1.75rem;font-weight:700;color:#fff;text-transform:uppercase;">1. Shipping Destination</h2>
                  <div class="form-grid-2" style="margin-top:1rem;">
                    <div class="span-2">
                      <label for="chk-name" class="form-label">${escapeHtml(t.auth.fullName)}</label>
                      <input id="chk-name" type="text" required class="input-field" value="${escapeHtml(checkoutFormState.fullName)}" placeholder="Karim Benali" />
                    </div>
                    <div>
                      <label for="chk-email" class="form-label">${escapeHtml(t.auth.email)}</label>
                      <input id="chk-email" type="email" required class="input-field" value="${escapeHtml(checkoutFormState.email)}" placeholder="karim@example.com" />
                    </div>
                    <div>
                      <label for="chk-phone" class="form-label">Phone Number</label>
                      <input id="chk-phone" type="tel" required class="input-field" value="${escapeHtml(checkoutFormState.phone)}" placeholder="+212 6 12 34 56 78" />
                    </div>
                    <div class="span-2">
                      <label for="chk-address" class="form-label">Street Address</label>
                      <input id="chk-address" type="text" required class="input-field" value="${escapeHtml(checkoutFormState.address)}" placeholder="14 Rue d'Alger, Gautier" />
                    </div>
                    <div>
                      <label for="chk-city" class="form-label">City</label>
                      <input id="chk-city" type="text" required class="input-field" value="${escapeHtml(checkoutFormState.city)}" placeholder="Casablanca" />
                    </div>
                    <div>
                      <label for="chk-zip" class="form-label">Postal Code</label>
                      <input id="chk-zip" type="text" required class="input-field" value="${escapeHtml(checkoutFormState.postalCode)}" placeholder="20250" />
                    </div>
                  </div>
                </div>

                <div style="padding-top:1.5rem;border-top:1px solid var(--border-subtle);">
                  <h2 style="font-family:var(--font-display);font-size:1.75rem;font-weight:700;color:#fff;text-transform:uppercase;">2. Payment Terms</h2>
                  <div class="payment-grid">
                    <button type="button" class="payment-option${checkoutFormState.paymentMethod === 'card' ? ' is-active' : ''}" data-action="checkout-pay-method" data-method="card">
                      <p style="font-size:0.75rem;font-weight:700;text-transform:uppercase;">Credit / Debit Card</p>
                      <p style="margin-top:0.25rem;font-size:0.75rem;color:var(--ink-secondary);">Instant encrypted authorization</p>
                    </button>
                    <button type="button" class="payment-option${checkoutFormState.paymentMethod === 'cod' ? ' is-active' : ''}" data-action="checkout-pay-method" data-method="cod">
                      <p style="font-size:0.75rem;font-weight:700;text-transform:uppercase;">Cash on Delivery</p>
                      <p style="margin-top:0.25rem;font-size:0.75rem;color:var(--ink-secondary);">Pay courier upon verified arrival</p>
                    </button>
                  </div>

                  ${
                    checkoutFormState.paymentMethod === 'card'
                      ? `<div class="form-grid-2" style="margin-top:1.25rem;">
                          <div class="span-2">
                            <label for="card-num" class="form-label">Card Number</label>
                            <input id="card-num" type="text" required class="input-field" style="font-family:var(--font-mono);" value="${escapeHtml(checkoutFormState.cardNumber)}" placeholder="4242 4242 4242 4242" />
                          </div>
                          <div>
                            <label for="card-exp" class="form-label">Expiry</label>
                            <input id="card-exp" type="text" required class="input-field" style="font-family:var(--font-mono);" value="${escapeHtml(checkoutFormState.cardExpiry)}" placeholder="09/28" />
                          </div>
                          <div>
                            <label for="card-cvc" class="form-label">CVC</label>
                            <input id="card-cvc" type="text" required class="input-field" style="font-family:var(--font-mono);" value="${escapeHtml(checkoutFormState.cardCvc)}" placeholder="842" />
                          </div>
                        </div>`
                      : ''
                  }
                </div>
              </div>

              <div class="surface-card">
                <h2 style="font-family:var(--font-display);font-size:1.75rem;font-weight:700;color:#fff;text-transform:uppercase;">Dispatch Summary</h2>
                <ul style="list-style:none;margin-top:1rem;">
                  ${storeState.cart
                    .map((item) => {
                      const prod = PRODUCTS.find((p) => p.id === item.productId);
                      if (!prod) return '';
                      return `<li style="display:flex;justify-content:space-between;gap:0.75rem;padding:0.65rem 0;border-bottom:1px solid rgba(255,255,255,0.06);font-size:0.875rem;">
                        <div>
                          <p style="font-weight:500;color:#fff;">${escapeHtml(prod.name)}</p>
                          <p style="font-size:0.75rem;color:var(--ink-secondary);">${escapeHtml(item.colorName)} · ${escapeHtml(t.shop.sizeLabel)} ${escapeHtml(item.size)} × ${item.quantity}</p>
                        </div>
                        <span class="price-mono tabular-nums">${formatPrice(prod.price * item.quantity)}</span>
                      </li>`;
                    })
                    .join('')}
                </ul>

                <div class="summary-lines">
                  <div class="summary-line"><span>${escapeHtml(t.drawer.subtotal)}</span><span class="price-mono tabular-nums">${formatPrice(subtotal)}</span></div>
                  ${storeState.promoApplied ? `<div class="summary-line text-acid"><span>Discount (10%)</span><span class="tabular-nums" style="font-family:var(--font-mono);">-${formatPrice(discount)}</span></div>` : ''}
                  <div class="summary-line"><span>Express Shipping (Free over ${FREE_SHIPPING_THRESHOLD} MAD)</span><span class="price-mono tabular-nums">${shipping === 0 ? 'Free' : formatPrice(shipping)}</span></div>
                  <div class="summary-total"><span>Total Due</span><span class="text-acid tabular-nums" style="font-family:var(--font-mono);font-size:1.25rem;">${formatPrice(total)}</span></div>
                </div>

                <button type="submit" class="btn-primary" style="width:100%;margin-top:1.5rem;"${checkoutFormState.submitting ? ' disabled' : ''}>
                  ${ICONS.lock}
                  <span>Place Order — ${formatPrice(total)}</span>
                </button>
              </div>
            </form>`
      }
    </div>
  `;
}

function renderCartDrawer() {
  const drawerRoot = document.getElementById('cart-drawer');
  if (!drawerRoot) return;
  if (!storeState.drawerOpen) {
    drawerRoot.hidden = true;
    drawerRoot.innerHTML = '';
    return;
  }

  const t = getTranslation();
  const count = getCartCount();
  const subtotal = getCartSubtotal();
  const progress = Math.min(100, (subtotal / FREE_SHIPPING_THRESHOLD) * 100);
  const remaining = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);
  const wishlistProducts = PRODUCTS.filter((p) => storeState.wishlist.includes(p.id));

  drawerRoot.hidden = false;
  drawerRoot.innerHTML = `
    <div class="backdrop-blur" data-action="close-drawer"></div>
    <aside class="drawer-panel drawer-enter" role="dialog" aria-modal="true" aria-label="${escapeHtml(t.footer.shoppingBag)}">
      <div class="drawer-header">
        <div class="segmented-switch" style="flex:1;margin-right:0.75rem;">
          <button type="button" class="segmented-btn${storeState.drawerTab === 'cart' ? ' is-active' : ''}" data-action="drawer-tab" data-tab="cart">
            ${ICONS.bag}<span>${escapeHtml(t.drawer.bag)} (${count})</span>
          </button>
          <button type="button" class="segmented-btn${storeState.drawerTab === 'wishlist' ? ' is-active' : ''}" data-action="drawer-tab" data-tab="wishlist">
            ${ICONS.heart}<span>${escapeHtml(t.drawer.saved)} (${wishlistProducts.length})</span>
          </button>
        </div>
        <button type="button" class="icon-square-btn" data-action="close-drawer" aria-label="Close drawer">${ICONS.close}</button>
      </div>

      ${
        storeState.drawerTab === 'cart'
          ? `
            <div class="drawer-shipping-bar">
              <p>${
                subtotal >= FREE_SHIPPING_THRESHOLD
                  ? escapeHtml(t.drawer.freeShippingUnlocked)
                  : escapeHtml(t.drawer.addMoreShipping.replace('$AMOUNT', String(Math.round(remaining))))
              }</p>
              <div class="drawer-shipping-track"><div class="drawer-shipping-fill" style="width:${progress}%"></div></div>
            </div>

            <div class="drawer-body">
              ${
                storeState.cart.length === 0
                  ? `<div style="text-align:center;padding:4rem 1rem;">
                      <span style="color:var(--ink-muted);">${ICONS.bag}</span>
                      <p style="margin-top:0.85rem;font-family:var(--font-display);font-size:1.5rem;font-weight:700;color:#fff;text-transform:uppercase;">${escapeHtml(t.drawer.emptyBagTitle)}</p>
                      <p style="margin-top:0.4rem;font-size:0.75rem;color:var(--ink-secondary);">${escapeHtml(t.drawer.emptyBagDesc)}</p>
                      <button type="button" class="btn-primary" style="margin-top:1.25rem;" data-action="drawer-browse">${escapeHtml(t.drawer.browseCatalog)}</button>
                    </div>`
                  : storeState.cart
                      .map((item) => {
                        const prod = PRODUCTS.find((p) => p.id === item.productId);
                        if (!prod) return '';
                        const colorObj = prod.colors.find((c) => c.name === item.colorName) || prod.colors[0];
                        return `
                          <div class="drawer-item">
                            <button type="button" class="drawer-thumb" data-action="open-product" data-product-id="${escapeHtml(prod.id)}">
                              ${renderProductVisualHtml(prod, colorObj)}
                            </button>
                            <div style="flex:1;min-width:0;">
                              <div style="display:flex;justify-content:space-between;gap:0.5rem;">
                                <button type="button" style="text-align:left;font-size:0.875rem;font-weight:600;color:#fff;" data-action="open-product" data-product-id="${escapeHtml(prod.id)}">${escapeHtml(prod.name)}</button>
                                <button type="button" style="color:var(--ink-muted);" data-action="cart-remove" data-product-id="${escapeHtml(item.productId)}" data-size="${escapeHtml(item.size)}" data-color="${escapeHtml(item.colorName)}" aria-label="Remove item">${ICONS.trash}</button>
                              </div>
                              <p style="margin-top:0.2rem;font-size:0.75rem;color:var(--ink-secondary);">${escapeHtml(item.colorName)} · ${escapeHtml(t.shop.sizeLabel)} ${escapeHtml(item.size)}</p>
                              <div style="margin-top:0.65rem;display:flex;align-items:center;justify-content:space-between;">
                                <div class="qty-stepper" style="height:30px;">
                                  <button type="button" class="qty-btn" style="width:1.75rem;" data-action="cart-qty" data-product-id="${escapeHtml(item.productId)}" data-size="${escapeHtml(item.size)}" data-color="${escapeHtml(item.colorName)}" data-delta="-1" aria-label="Decrease quantity">${ICONS.minus}</button>
                                  <span class="qty-val tabular-nums" style="width:1.5rem;font-size:0.75rem;">${item.quantity}</span>
                                  <button type="button" class="qty-btn" style="width:1.75rem;" data-action="cart-qty" data-product-id="${escapeHtml(item.productId)}" data-size="${escapeHtml(item.size)}" data-color="${escapeHtml(item.colorName)}" data-delta="1" aria-label="Increase quantity">${ICONS.plus}</button>
                                </div>
                                <span class="price-mono tabular-nums">${formatPrice(prod.price * item.quantity)}</span>
                              </div>
                            </div>
                          </div>
                        `;
                      })
                      .join('')
              }
            </div>

            ${
              storeState.cart.length > 0
                ? `<div class="drawer-footer">
                    <div style="display:flex;justify-content:space-between;font-size:0.875rem;font-weight:600;color:#fff;">
                      <span>${escapeHtml(t.drawer.subtotal)}</span>
                      <span class="price-mono tabular-nums" style="font-size:1rem;">${formatPrice(subtotal)}</span>
                    </div>
                    <p style="margin-top:0.25rem;font-size:0.75rem;color:var(--ink-muted);">${escapeHtml(t.drawer.taxesNote)}</p>
                    <div style="margin-top:1rem;display:grid;grid-template-columns:1fr 1fr;gap:0.65rem;">
                      <button type="button" class="btn-outline" data-action="nav" data-route="cart">${escapeHtml(t.drawer.viewBag)}</button>
                      <button type="button" class="btn-primary" data-action="nav" data-route="checkout">${escapeHtml(t.drawer.checkout)}</button>
                    </div>
                  </div>`
                : ''
            }
          `
          : `
            <div class="drawer-body">
              ${
                wishlistProducts.length === 0
                  ? `<div style="text-align:center;padding:4rem 1rem;">
                      <span style="color:var(--ink-muted);">${ICONS.heart}</span>
                      <p style="margin-top:0.85rem;font-family:var(--font-display);font-size:1.5rem;font-weight:700;color:#fff;text-transform:uppercase;">${escapeHtml(t.drawer.emptySavedTitle)}</p>
                      <p style="margin-top:0.4rem;font-size:0.75rem;color:var(--ink-secondary);">${escapeHtml(t.drawer.emptySavedDesc)}</p>
                      <button type="button" class="btn-outline" style="margin-top:1.25rem;" data-action="drawer-browse">${escapeHtml(t.drawer.exploreStore)}</button>
                    </div>`
                  : wishlistProducts
                      .map(
                        (prod) => `
                          <div class="drawer-item">
                            <button type="button" class="drawer-thumb" data-action="open-product" data-product-id="${escapeHtml(prod.id)}">
                              ${renderProductVisualHtml(prod, prod.colors[0])}
                            </button>
                            <div style="flex:1;min-width:0;">
                              <div style="display:flex;justify-content:space-between;gap:0.5rem;">
                                <button type="button" style="text-align:left;font-size:0.875rem;font-weight:600;color:#fff;" data-action="open-product" data-product-id="${escapeHtml(prod.id)}">${escapeHtml(prod.name)}</button>
                                <button type="button" style="color:var(--ink-muted);" data-action="toggle-wishlist" data-product-id="${escapeHtml(prod.id)}" aria-label="Remove from saved">${ICONS.close}</button>
                              </div>
                              <p class="price-mono tabular-nums" style="margin-top:0.2rem;font-size:0.75rem;color:var(--ink-secondary);">${formatPrice(prod.price)}</p>
                              <button type="button" class="btn-white" style="min-height:32px;padding:0.35rem 0.75rem;margin-top:0.65rem;font-size:0.7rem;" data-action="wishlist-move-bag" data-product-id="${escapeHtml(prod.id)}">
                                ${escapeHtml(t.drawer.moveToBag)}
                              </button>
                            </div>
                          </div>
                        `
                      )
                      .join('')
              }
            </div>
          `
      }
    </aside>
  `;
}

function renderQuickViewModal() {
  const modalRoot = document.getElementById('quick-view-modal');
  if (!modalRoot) return;
  const prodId = storeState.quickViewProductId;
  const product = prodId ? PRODUCTS.find((p) => p.id === prodId) : null;

  if (!product) {
    modalRoot.hidden = true;
    modalRoot.innerHTML = '';
    return;
  }

  if (quickViewState.productId !== product.id) {
    quickViewState.productId = product.id;
    quickViewState.size = 'L';
    quickViewState.colorIdx = cardSelectedColors[product.id] || 0;
  }

  const t = getTranslation();
  const activeColor = getActiveColor(product, quickViewState.colorIdx);
  const saved = isWishlisted(product.id);

  modalRoot.hidden = false;
  modalRoot.innerHTML = `
    <div class="backdrop-blur" data-action="close-quickview"></div>
    <div class="modal-panel modal-enter" role="dialog" aria-modal="true" aria-label="Quick view ${escapeHtml(product.name)}">
      <button type="button" class="modal-close-btn" data-action="close-quickview" aria-label="Close quick view">${ICONS.close}</button>
      <div class="quickview-grid">
        <div class="quickview-media">
          ${renderProductVisualHtml(product, activeColor)}
        </div>

        <div class="quickview-info">
          <div>
            <p class="kicker">${escapeHtml(t.categories[product.category] || product.category)} · ${escapeHtml(product.collection)}</p>
            <h2 style="margin-top:0.45rem;font-family:var(--font-display);font-size:2rem;font-weight:800;color:#fff;text-transform:uppercase;line-height:0.98;">${escapeHtml(product.name)}</h2>
            <p class="price-mono tabular-nums" style="margin-top:0.55rem;font-size:1.25rem;">${formatPrice(product.price)}</p>
            <p style="margin-top:0.85rem;font-size:0.875rem;color:var(--ink-secondary);line-height:1.6;">${escapeHtml(product.description)}</p>

            <div style="margin-top:1.25rem;">
              <p style="font-size:0.75rem;color:var(--ink-secondary);">${escapeHtml(t.product.colorway)}: <span style="color:#fff;font-weight:600;">${escapeHtml(activeColor.name)}</span></p>
              <div class="swatch-row" style="margin-top:0.5rem;gap:0.55rem;">
                ${product.colors
                  .map(
                    (col, idx) => `<button type="button" class="swatch-btn${idx === quickViewState.colorIdx ? ' is-active' : ''}" data-action="qv-color" data-color-idx="${idx}" style="width:1.5rem;height:1.5rem;background-color:${escapeHtml(col.hex)}" aria-label="Select color ${escapeHtml(col.name)}"></button>`
                  )
                  .join('')}
              </div>
            </div>

            <div style="margin-top:1.25rem;">
              <p style="font-size:0.75rem;color:var(--ink-secondary);">${escapeHtml(t.product.selectSize)}</p>
              <div class="size-grid-5">
                ${product.sizes
                  .map(
                    (sz) => `<button type="button" class="size-select-btn${quickViewState.size === sz ? ' is-active' : ''}" style="min-height:38px;" data-action="qv-size" data-size="${sz}">${sz}</button>`
                  )
                  .join('')}
              </div>
            </div>
          </div>

          <div style="display:flex;flex-direction:column;gap:0.75rem;padding-top:1rem;border-top:1px solid var(--border-subtle);">
            <div style="display:flex;gap:0.65rem;">
              <button type="button" class="btn-primary" style="flex:1;" data-action="qv-add">
                ${escapeHtml(t.product.addToBag)} — ${formatPrice(product.price)}
              </button>
              <button type="button" class="icon-square-btn${saved ? ' is-saved' : ''}" style="width:3rem;height:3rem;" data-action="toggle-wishlist" data-product-id="${escapeHtml(product.id)}" aria-label="Toggle wishlist">
                ${saved ? ICONS.heartFilled : ICONS.heart}
              </button>
            </div>
            <button type="button" class="text-link-cta" style="justify-content:center;" data-action="qv-full-details" data-product-id="${escapeHtml(product.id)}">
              <span>${escapeHtml(t.product.viewDetails)}</span>
              ${ICONS.arrowRight}
            </button>
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderAuthModal() {
  const modalRoot = document.getElementById('auth-modal');
  if (!modalRoot) return;
  if (!storeState.authModalMode) {
    modalRoot.hidden = true;
    modalRoot.innerHTML = '';
    return;
  }

  const t = getTranslation();
  const user = storeState.user;

  modalRoot.hidden = false;

  if (user) {
    const initials = (user.displayName || user.email || 'U').slice(0, 2).toUpperCase();
    modalRoot.innerHTML = `
      <div class="backdrop-blur" data-action="close-auth"></div>
      <div class="modal-panel is-narrow modal-enter" role="dialog" aria-modal="true" aria-label="Member Account">
        <button type="button" class="modal-close-btn" data-action="close-auth" aria-label="Close modal">${ICONS.close}</button>

        <div style="display:flex;align-items:center;gap:0.85rem;">
          <div style="width:2.75rem;height:2.75rem;border-radius:2px;background:var(--accent-acid);color:#09090b;display:flex;align-items:center;justify-content:center;font-family:var(--font-display);font-size:1.15rem;font-weight:800;">
            ${escapeHtml(initials)}
          </div>
          <div style="min-width:0;">
            <p style="font-family:var(--font-display);font-size:1.65rem;font-weight:700;color:#fff;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
              ${escapeHtml(user.displayName || 'Member')}
            </p>
            <p style="font-size:0.75rem;color:var(--ink-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
              ${escapeHtml(user.email || '')}
            </p>
          </div>
        </div>

        ${
          !user.emailVerified
            ? `<div class="alert-box is-warn" style="margin-top:1rem;margin-bottom:0;">${ICONS.alert}<span>${escapeHtml(t.auth.verifyBanner)}</span></div>`
            : ''
        }

        <div class="segmented-switch" style="margin-top:1.35rem;">
          <button type="button" class="segmented-btn${storeState.accountTab === 'profile' ? ' is-active' : ''}" data-action="account-tab" data-tab="profile">
            ${ICONS.user}<span>${escapeHtml(t.auth.profileTab)}</span>
          </button>
          <button type="button" class="segmented-btn${storeState.accountTab === 'orders' ? ' is-active' : ''}" data-action="account-tab" data-tab="orders">
            ${ICONS.package}<span class="tabular-nums">${escapeHtml(t.auth.ordersTab)} (${storeState.userOrders.length})</span>
          </button>
        </div>

        ${
          storeState.accountTab === 'profile'
            ? `<div style="margin-top:1.35rem;display:flex;flex-direction:column;gap:1.25rem;">
                <div>
                  <p style="display:flex;align-items:center;gap:0.4rem;font-size:0.75rem;text-transform:uppercase;color:var(--ink-secondary);">${ICONS.globe}<span>${escapeHtml(t.auth.languagePref)}</span></p>
                  <div style="margin-top:0.5rem;display:grid;grid-template-columns:repeat(3,1fr);gap:0.5rem;">
                    ${[
                      { code: 'en', label: 'English' },
                      { code: 'fr', label: 'Français' },
                      { code: 'es', label: 'Español' },
                    ]
                      .map(
                        (item) => `<button type="button" class="size-select-btn${storeState.language === item.code ? ' is-active' : ''}" style="min-height:38px;" data-action="set-lang" data-lang="${item.code}">${item.label}</button>`
                      )
                      .join('')}
                  </div>
                </div>

                <button type="button" class="btn-outline" style="width:100%;" data-action="sign-out">
                  ${ICONS.logout}
                  <span>${escapeHtml(t.auth.signOut)}</span>
                </button>
              </div>`
            : `<div style="margin-top:1.15rem;max-height:18rem;overflow-y:auto;display:flex;flex-direction:column;gap:0.65rem;">
                ${
                  storeState.userOrders.length === 0
                    ? `<p style="padding:2rem 0;text-align:center;font-size:0.875rem;color:var(--ink-secondary);">${escapeHtml(t.auth.noOrders)}</p>`
                    : storeState.userOrders
                        .map(
                          (ord) => `<div class="order-row">
                            <div style="display:flex;justify-content:space-between;">
                              <span style="font-family:var(--font-mono);font-weight:700;color:#fff;">#${escapeHtml(ord.orderNumber)}</span>
                              <span class="text-acid" style="text-transform:uppercase;">${escapeHtml(ord.status)}</span>
                            </div>
                            <p style="margin-top:0.35rem;color:var(--ink-secondary);">${escapeHtml(ord.itemsSummary)}</p>
                            <div style="margin-top:0.5rem;padding-top:0.5rem;border-top:1px solid rgba(255,255,255,0.06);display:flex;justify-content:space-between;">
                              <span style="color:var(--ink-muted);">${ord.itemCount} ${ord.itemCount === 1 ? 'item' : 'items'}</span>
                              <span class="price-mono tabular-nums">${formatPrice(ord.total)}</span>
                            </div>
                          </div>`
                        )
                        .join('')
                }
              </div>`
        }
      </div>
    `;
    return;
  }

  const isSignUp = storeState.authModalTab === 'signup';
  modalRoot.innerHTML = `
    <div class="backdrop-blur" data-action="close-auth"></div>
    <div class="modal-panel is-narrow modal-enter" role="dialog" aria-modal="true" aria-label="Member Sign In and Sign Up">
      <button type="button" class="modal-close-btn" data-action="close-auth" aria-label="Close modal">${ICONS.close}</button>

      <p class="kicker">${escapeHtml(isSignUp ? t.auth.createAccount : t.auth.welcomeBack)}</p>
      <h2 style="margin-top:0.25rem;font-family:var(--font-display);font-size:2rem;font-weight:800;color:#fff;text-transform:uppercase;">
        ${escapeHtml(isSignUp ? t.auth.signUp : t.auth.signIn)}
      </h2>
      <p style="margin-top:0.35rem;font-size:0.75rem;color:var(--ink-secondary);line-height:1.5;">${escapeHtml(t.auth.subtitle)}</p>

      <div class="segmented-switch" style="margin-top:1.15rem;">
        <button type="button" class="segmented-btn${!isSignUp ? ' is-active' : ''}" data-action="auth-tab" data-tab="signin">${escapeHtml(t.auth.signIn)}</button>
        <button type="button" class="segmented-btn${isSignUp ? ' is-active' : ''}" data-action="auth-tab" data-tab="signup">${escapeHtml(t.auth.signUp)}</button>
      </div>

      <button type="button" class="btn-google" style="margin-top:1.15rem;" data-action="google-signin"${authFormState.loading ? ' disabled' : ''}>
        <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path fill="#18181B" d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"/></svg>
        <span>${escapeHtml(t.auth.continueGoogle)}</span>
      </button>

      <div class="divider-or">${escapeHtml(t.auth.orEmail)}</div>

      ${authFormState.errorMsg ? `<div class="alert-box is-error">${ICONS.alert}<span>${escapeHtml(authFormState.errorMsg)}</span></div>` : ''}
      ${authFormState.infoMsg ? `<div class="alert-box is-acid">${ICONS.check}<span>${escapeHtml(authFormState.infoMsg)}</span></div>` : ''}

      <form id="auth-email-form" style="display:flex;flex-direction:column;gap:0.85rem;">
        ${
          isSignUp
            ? `<div>
                <label for="auth-name" class="form-label">${escapeHtml(t.auth.fullName)}</label>
                <input id="auth-name" type="text" required class="input-field" value="${escapeHtml(authFormState.name)}" placeholder="Youssef Amrani" />
              </div>`
            : ''
        }
        <div>
          <label for="auth-email" class="form-label">${escapeHtml(t.auth.email)}</label>
          <input id="auth-email" type="email" required class="input-field" value="${escapeHtml(authFormState.email)}" placeholder="member@example.com" />
        </div>
        <div>
          <label for="auth-password" class="form-label">${escapeHtml(t.auth.password)}</label>
          <input id="auth-password" type="password" required minlength="6" class="input-field" value="${escapeHtml(authFormState.password)}" placeholder="••••••••" />
        </div>
        <button type="submit" class="btn-primary" style="width:100%;margin-top:0.25rem;"${authFormState.loading ? ' disabled' : ''}>
          ${escapeHtml(isSignUp ? t.auth.submitSignUp : t.auth.submitSignIn)}
        </button>
      </form>
    </div>
  `;
}

function renderToast() {
  const toastEl = document.getElementById('toast-container');
  if (!toastEl) return;
  if (!storeState.toast) {
    toastEl.hidden = true;
    toastEl.innerHTML = '';
    return;
  }
  toastEl.hidden = false;
  toastEl.innerHTML = `
    <span>${escapeHtml(storeState.toast.message)}</span>
    ${storeState.toast.actionLabel ? `<button type="button" class="toast-action" data-action="toast-cta">${escapeHtml(storeState.toast.actionLabel)}</button>` : ''}
    <button type="button" style="color:var(--ink-muted);" data-action="toast-dismiss" aria-label="Dismiss notification">${ICONS.close}</button>
  `;
}

function attachHeroAndStaggerAnimations() {
  if (heroTrigger) {
    heroTrigger.kill();
    heroTrigger = null;
  }
  cardTriggers.forEach((tr) => tr.kill());
  cardTriggers = [];

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reducedMotion) return;

  if (storeState.route === 'home') {
    const heroImg = document.getElementById('hero-parallax-img');
    const heroSection = document.querySelector('.hero-section');
    gsap.fromTo(
      '.hero-stagger',
      { opacity: 0, y: 24 },
      { opacity: 1, y: 0, duration: 0.72, stagger: 0.1, ease: 'power3.out' }
    );
    if (heroImg && heroSection) {
      const tween = gsap.to(heroImg, {
        yPercent: 14,
        ease: 'none',
        scrollTrigger: {
          trigger: heroSection,
          start: 'top top',
          end: 'bottom top',
          scrub: true,
        },
      });
      heroTrigger = tween.scrollTrigger;
    }
  }

  attachStaggerAnimations();
}

function attachStaggerAnimations() {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reducedMotion) return;

  document.querySelectorAll('.stagger-grid').forEach((grid) => {
    const cards = grid.querySelectorAll('.product-card');
    if (cards.length === 0) return;
    const tween = gsap.fromTo(
      cards,
      { opacity: 0, y: 24 },
      {
        opacity: 1,
        y: 0,
        duration: 0.55,
        stagger: 0.06,
        ease: 'power3.out',
        clearProps: 'transform',
        scrollTrigger: {
          trigger: grid,
          start: 'top 86%',
          once: true,
        },
      }
    );
    if (tween.scrollTrigger) cardTriggers.push(tween.scrollTrigger);
  });
}

function renderMainView() {
  const mainEl = document.getElementById('app-main');
  if (!mainEl) return;

  let html = '';
  switch (storeState.route) {
    case 'shop':
      html = renderShopPage();
      break;
    case 'collections':
      html = renderCollectionsPage();
      break;
    case 'product':
      html = renderProductDetailPage();
      break;
    case 'about':
      html = renderAboutPage();
      break;
    case 'contact':
      html = renderContactPage();
      break;
    case 'cart':
      html = renderCartPage();
      break;
    case 'checkout':
      html = renderCheckoutPage();
      break;
    case 'home':
    default:
      html = renderHomePage();
      break;
  }

  mainEl.innerHTML = `<div class="page-enter">${html}</div>`;
  attachHeroAndStaggerAnimations();
}

function renderApp(reason = 'all') {
  if (reason === 'toast') {
    renderToast();
    return;
  }
  if (reason === 'drawer') {
    renderCartDrawer();
    return;
  }
  if (reason === 'quickview') {
    renderQuickViewModal();
    return;
  }
  if (reason === 'authmodal') {
    renderAuthModal();
    return;
  }

  renderHeader();
  if (reason !== 'cart' && reason !== 'wishlist') {
    if (reason === 'route' || reason === 'language' || reason === 'all') {
      renderMainView();
    } else if (storeState.route === 'cart' || storeState.route === 'checkout' || storeState.route === 'product') {
      renderMainView();
    }
  } else if (storeState.route === 'cart' || storeState.route === 'checkout' || storeState.route === 'product') {
    renderMainView();
  } else if (reason === 'wishlist') {
    // Update wishlist button states in place on current cards without re-animating page
    document.querySelectorAll('[data-action="toggle-wishlist"]').forEach((btn) => {
      const pid = btn.getAttribute('data-product-id');
      const saved = pid ? isWishlisted(pid) : false;
      btn.classList.toggle('is-saved', saved);
      btn.innerHTML = saved ? ICONS.heartFilled : ICONS.heart;
    });
  }

  renderFooter();
  renderCartDrawer();
  renderQuickViewModal();
  renderAuthModal();
  renderToast();
}

function initLoadingCurtain() {
  const curtain = document.getElementById('loading-curtain');
  const bar = document.getElementById('loading-fill');
  if (!curtain) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reducedMotion) {
    curtain.hidden = true;
    return;
  }

  const tl = gsap.timeline({
    onComplete: () => {
      curtain.hidden = true;
    },
  });

  if (bar) {
    tl.to(bar, { scaleX: 1, duration: 0.72, ease: 'power3.inOut' });
  }
  tl.to(curtain, { yPercent: -100, opacity: 0, duration: 0.55, ease: 'power3.inOut' });
}

function initCustomCursor() {
  const layer = document.getElementById('custom-cursor');
  const ring = document.getElementById('cursor-ring');
  const dot = document.getElementById('cursor-dot');
  if (!layer || !ring || !dot) return;

  const finePointer = window.matchMedia('(pointer: fine)').matches;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!finePointer || reducedMotion) {
    layer.hidden = true;
    return;
  }

  document.body.classList.add('has-custom-cursor');

  let targetX = -100;
  let targetY = -100;
  let ringX = -100;
  let ringY = -100;

  window.addEventListener(
    'pointermove',
    (e) => {
      targetX = e.clientX;
      targetY = e.clientY;
      dot.style.transform = `translate3d(${targetX}px, ${targetY}px, 0) translate(-50%, -50%)`;

      const target = e.target;
      if (target instanceof HTMLElement) {
        const isView = Boolean(target.closest('[data-cursor="view"]'));
        const isInteractive = Boolean(target.closest('a, button, input, select, textarea, [role="button"]'));
        layer.classList.toggle('is-view', isView);
        layer.classList.toggle('is-interactive', !isView && isInteractive);
      }
    },
    { passive: true }
  );

  const tick = () => {
    ringX += (targetX - ringX) * 0.16;
    ringY += (targetY - ringY) * 0.16;
    ring.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate(-50%, -50%)`;
    window.requestAnimationFrame(tick);
  };
  tick();
}

function bindGlobalEvents() {
  document.addEventListener('click', async (e) => {
    const target = e.target;
    if (!(target instanceof Element)) return;
    const actionEl = target.closest('[data-action]');
    if (!actionEl) return;

    const action = actionEl.getAttribute('data-action');
    const productId = actionEl.getAttribute('data-product-id');

    switch (action) {
      case 'nav': {
        const route = actionEl.getAttribute('data-route') || 'home';
        if (route === 'shop') {
          storeState.shopColorFilter = 'All';
          navigate('shop', { category: 'All', collection: 'All' });
        } else {
          navigate(route);
        }
        break;
      }
      case 'nav-cat': {
        const category = actionEl.getAttribute('data-category') || 'All';
        storeState.shopColorFilter = 'All';
        navigate('shop', { category, collection: 'All' });
        break;
      }
      case 'shop-collection': {
        const col = actionEl.getAttribute('data-collection') || 'All';
        storeState.shopColorFilter = 'All';
        navigate('shop', { category: 'All', collection: col });
        break;
      }
      case 'scroll-to-featured': {
        document.getElementById('featured-drops')?.scrollIntoView({ behavior: 'smooth' });
        break;
      }
      case 'home-filter': {
        storeState.homeCategoryFilter = actionEl.getAttribute('data-category') || 'All';
        renderMainView();
        break;
      }
      case 'shop-cat': {
        storeState.shopCategoryFilter = actionEl.getAttribute('data-category') || 'All';
        renderMainView();
        break;
      }
      case 'shop-size': {
        storeState.shopSizeFilter = actionEl.getAttribute('data-size') || 'All';
        renderMainView();
        break;
      }
      case 'shop-color': {
        storeState.shopColorFilter = actionEl.getAttribute('data-color') || 'All';
        renderMainView();
        break;
      }
      case 'reset-shop-filters': {
        storeState.shopCategoryFilter = 'All';
        storeState.shopCollectionFilter = 'All';
        storeState.shopSizeFilter = 'All';
        storeState.shopColorFilter = 'All';
        storeState.shopSearchQuery = '';
        storeState.shopSortBy = 'featured';
        renderMainView();
        break;
      }
      case 'open-product': {
        if (productId) navigate('product', { productId });
        break;
      }
      case 'card-swatch': {
        if (!productId) break;
        const idx = Number(actionEl.getAttribute('data-color-idx') || 0);
        cardSelectedColors[productId] = idx;
        const card = actionEl.closest('.product-card');
        const product = PRODUCTS.find((p) => p.id === productId);
        if (card && product) {
          const activeColor = getActiveColor(product, idx);
          const mediaBtn = card.querySelector('.product-media-btn');
          if (mediaBtn) {
            mediaBtn.innerHTML = renderProductVisualHtml(product, activeColor);
          }
          const colorLabelEl = card.querySelector(`[data-card-color-label="${productId}"]`);
          if (colorLabelEl) {
            colorLabelEl.textContent = activeColor.name;
          }
          card.querySelectorAll('.swatch-btn').forEach((btn, bIdx) => {
            btn.classList.toggle('is-active', bIdx === idx);
          });
        }
        break;
      }
      case 'card-quick-add': {
        if (!productId) break;
        const product = PRODUCTS.find((p) => p.id === productId);
        if (!product) break;
        const idx = getCardColorIdx(product);
        const activeColor = getActiveColor(product, idx);
        addToCart(product, 'L', activeColor.name, 1);
        break;
      }
      case 'toggle-wishlist': {
        if (productId) toggleWishlist(productId);
        break;
      }
      case 'open-quickview': {
        if (productId) openQuickView(productId);
        break;
      }
      case 'close-quickview': {
        closeQuickView();
        break;
      }
      case 'qv-color': {
        quickViewState.colorIdx = Number(actionEl.getAttribute('data-color-idx') || 0);
        renderQuickViewModal();
        break;
      }
      case 'qv-size': {
        quickViewState.size = actionEl.getAttribute('data-size') || 'L';
        renderQuickViewModal();
        break;
      }
      case 'qv-add': {
        const prod = PRODUCTS.find((p) => p.id === storeState.quickViewProductId);
        if (prod) {
          const activeColor = getActiveColor(prod, quickViewState.colorIdx);
          addToCart(prod, quickViewState.size, activeColor.name, 1);
          closeQuickView();
        }
        break;
      }
      case 'qv-full-details': {
        closeQuickView();
        if (productId) navigate('product', { productId });
        break;
      }
      case 'pdp-color': {
        pdpState.colorIdx = Number(actionEl.getAttribute('data-color-idx') || 0);
        renderMainView();
        break;
      }
      case 'pdp-size': {
        pdpState.size = actionEl.getAttribute('data-size') || 'L';
        renderMainView();
        break;
      }
      case 'pdp-toggle-guide': {
        pdpState.showSizeGuide = !pdpState.showSizeGuide;
        renderMainView();
        break;
      }
      case 'pdp-qty': {
        const delta = Number(actionEl.getAttribute('data-delta') || 0);
        pdpState.quantity = Math.max(1, pdpState.quantity + delta);
        renderMainView();
        break;
      }
      case 'pdp-add': {
        const prod = PRODUCTS.find((p) => p.id === storeState.selectedProductId) || PRODUCTS[0];
        const activeColor = getActiveColor(prod, pdpState.colorIdx);
        addToCart(prod, pdpState.size, activeColor.name, pdpState.quantity);
        break;
      }
      case 'open-cart': {
        openDrawer('cart');
        break;
      }
      case 'open-wishlist': {
        openDrawer('wishlist');
        break;
      }
      case 'close-drawer': {
        closeDrawer();
        break;
      }
      case 'drawer-tab': {
        storeState.drawerTab = actionEl.getAttribute('data-tab') || 'cart';
        renderCartDrawer();
        break;
      }
      case 'drawer-browse': {
        closeDrawer();
        navigate('shop', { category: 'All', collection: 'All' });
        break;
      }
      case 'cart-qty': {
        const pid = actionEl.getAttribute('data-product-id');
        const sz = actionEl.getAttribute('data-size');
        const col = actionEl.getAttribute('data-color');
        const delta = Number(actionEl.getAttribute('data-delta') || 0);
        if (pid && sz && col) updateCartQuantity(pid, sz, col, delta);
        break;
      }
      case 'cart-remove': {
        const pid = actionEl.getAttribute('data-product-id');
        const sz = actionEl.getAttribute('data-size');
        const col = actionEl.getAttribute('data-color');
        if (pid && sz && col) removeFromCart(pid, sz, col);
        break;
      }
      case 'wishlist-move-bag': {
        const prod = PRODUCTS.find((p) => p.id === productId);
        if (prod) {
          addToCart(prod, 'L', prod.colors[0].name, 1);
          toggleWishlist(prod.id);
        }
        break;
      }
      case 'toggle-mobile-menu': {
        storeState.mobileMenuOpen = !storeState.mobileMenuOpen;
        renderHeader();
        break;
      }
      case 'set-lang': {
        const code = actionEl.getAttribute('data-lang');
        if (code) setLanguage(code);
        break;
      }
      case 'open-auth': {
        authFormState.errorMsg = '';
        authFormState.infoMsg = '';
        openAuthModal('signin');
        break;
      }
      case 'close-auth': {
        closeAuthModal();
        break;
      }
      case 'auth-tab': {
        storeState.authModalTab = actionEl.getAttribute('data-tab') === 'signup' ? 'signup' : 'signin';
        authFormState.errorMsg = '';
        authFormState.infoMsg = '';
        renderAuthModal();
        break;
      }
      case 'account-tab': {
        storeState.accountTab = actionEl.getAttribute('data-tab') === 'orders' ? 'orders' : 'profile';
        renderAuthModal();
        break;
      }
      case 'google-signin': {
        authFormState.errorMsg = '';
        authFormState.infoMsg = '';
        authFormState.loading = true;
        renderAuthModal();
        try {
          await signInWithGooglePopup();
          closeAuthModal();
          showToast('Signed in successfully.');
        } catch (err) {
          authFormState.errorMsg = err instanceof Error ? err.message : 'Google sign-in failed.';
        } finally {
          authFormState.loading = false;
          if (storeState.authModalMode) renderAuthModal();
        }
        break;
      }
      case 'sign-out': {
        await handleSignOut();
        break;
      }
      case 'checkout-pay-method': {
        checkoutFormState.paymentMethod = actionEl.getAttribute('data-method') === 'cod' ? 'cod' : 'card';
        renderMainView();
        break;
      }
      case 'clear-order-and-shop': {
        storeState.lastOrder = null;
        navigate('shop');
        break;
      }
      case 'contact-reset': {
        contactFormState.submitted = false;
        contactFormState.name = '';
        contactFormState.email = '';
        contactFormState.message = '';
        renderMainView();
        break;
      }
      case 'toast-cta': {
        const handler = storeState.toast?.actionHandler;
        dismissToast();
        if (typeof handler === 'function') handler();
        break;
      }
      case 'toast-dismiss': {
        dismissToast();
        break;
      }
      default:
        break;
    }
  });

  document.addEventListener('change', (e) => {
    const target = e.target;
    if (!(target instanceof HTMLElement)) return;
    if (target.id === 'header-lang-select' && target instanceof HTMLSelectElement) {
      setLanguage(target.value);
    } else if (target.id === 'shop-collection-select' && target instanceof HTMLSelectElement) {
      storeState.shopCollectionFilter = target.value;
      renderShopGridContents();
    } else if (target.id === 'shop-sort-select' && target instanceof HTMLSelectElement) {
      storeState.shopSortBy = target.value;
      renderShopGridContents();
    } else if (target.id === 'contact-topic' && target instanceof HTMLSelectElement) {
      contactFormState.topic = target.value;
    }
  });

  document.addEventListener('input', (e) => {
    const target = e.target;
    if (!(target instanceof HTMLInputElement) && !(target instanceof HTMLTextAreaElement)) return;

    switch (target.id) {
      case 'shop-search-input':
        storeState.shopSearchQuery = target.value;
        renderShopGridContents();
        break;
      case 'promo-code-input':
        cartFormState.promoInput = target.value;
        break;
      case 'contact-name':
        contactFormState.name = target.value;
        break;
      case 'contact-email':
        contactFormState.email = target.value;
        break;
      case 'contact-message':
        contactFormState.message = target.value;
        break;
      case 'chk-name':
        checkoutFormState.fullName = target.value;
        break;
      case 'chk-email':
        checkoutFormState.email = target.value;
        break;
      case 'chk-phone':
        checkoutFormState.phone = target.value;
        break;
      case 'chk-address':
        checkoutFormState.address = target.value;
        break;
      case 'chk-city':
        checkoutFormState.city = target.value;
        break;
      case 'chk-zip':
        checkoutFormState.postalCode = target.value;
        break;
      case 'card-num':
        checkoutFormState.cardNumber = target.value;
        break;
      case 'card-exp':
        checkoutFormState.cardExpiry = target.value;
        break;
      case 'card-cvc':
        checkoutFormState.cardCvc = target.value;
        break;
      case 'auth-name':
        authFormState.name = target.value;
        break;
      case 'auth-email':
        authFormState.email = target.value;
        break;
      case 'auth-password':
        authFormState.password = target.value;
        break;
      default:
        break;
    }
  });

  document.addEventListener('submit', async (e) => {
    const form = e.target;
    if (!(form instanceof HTMLFormElement)) return;

    if (form.id === 'footer-newsletter-form') {
      e.preventDefault();
      const emailInput = document.getElementById('footer-newsletter-email');
      const statusEl = document.getElementById('footer-newsletter-status');
      if (emailInput instanceof HTMLInputElement && emailInput.value.trim()) {
        emailInput.value = '';
        if (statusEl) statusEl.hidden = false;
      }
      return;
    }

    if (form.id === 'promo-form') {
      e.preventDefault();
      if (cartFormState.promoInput.trim().toUpperCase() === 'VIBE10') {
        storeState.promoApplied = true;
        cartFormState.promoError = '';
      } else {
        storeState.promoApplied = false;
        cartFormState.promoError = 'Invalid code. Try VIBE10 for 10% off.';
      }
      renderMainView();
      return;
    }

    if (form.id === 'contact-form') {
      e.preventDefault();
      if (!contactFormState.name.trim() || !contactFormState.email.trim() || !contactFormState.message.trim()) return;
      contactFormState.submitted = true;
      renderMainView();
      return;
    }

    if (form.id === 'checkout-form') {
      e.preventDefault();
      if (storeState.cart.length === 0 || checkoutFormState.submitting) return;
      checkoutFormState.submitting = true;

      const orderItems = storeState.cart
        .map((item) => {
          const prod = PRODUCTS.find((p) => p.id === item.productId);
          if (!prod) return null;
          return {
            name: prod.name,
            size: item.size,
            colorName: item.colorName,
            quantity: item.quantity,
            price: prod.price,
          };
        })
        .filter(Boolean);

      const { subtotal, discount, shipping, total } = getCartTotals();
      const randomCode = Math.floor(1000 + Math.random() * 9000);
      const confirmation = {
        orderNumber: `UV-${randomCode}`,
        date: new Date().toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
        }),
        customerName: checkoutFormState.fullName.trim(),
        email: checkoutFormState.email.trim(),
        shippingAddress: `${checkoutFormState.address.trim()}, ${checkoutFormState.city.trim()} ${checkoutFormState.postalCode.trim()}`,
        paymentMethod:
          checkoutFormState.paymentMethod === 'cod'
            ? 'Cash on Delivery (COD)'
            : 'Encrypted Card Payment',
        items: orderItems,
        subtotal,
        shipping,
        discount,
        total,
      };

      try {
        await recordOrderInCloud(confirmation, checkoutFormState.paymentMethod);
      } catch {
        // fallback to local confirmation for guests or unverified emails
      }

      checkoutFormState.submitting = false;
      storeState.lastOrder = confirmation;
      clearCart();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      notifyStore('route');
      return;
    }

    if (form.id === 'auth-email-form') {
      e.preventDefault();
      const t = getTranslation();
      authFormState.errorMsg = '';
      authFormState.infoMsg = '';
      authFormState.loading = true;
      renderAuthModal();

      try {
        if (storeState.authModalTab === 'signup') {
          await signUpWithEmail(authFormState.name, authFormState.email, authFormState.password);
          authFormState.infoMsg = t.auth.verifyBanner;
        } else {
          await signInWithEmail(authFormState.email, authFormState.password);
          closeAuthModal();
          showToast('Signed in successfully.');
        }
      } catch (err) {
        const raw = err instanceof Error ? err.message : String(err);
        if (raw.includes('auth/operation-not-allowed')) {
          authFormState.errorMsg =
            'Email/Password login is not enabled yet in Firebase Console (Authentication → Sign-in method). Use "Continue with Google" for instant access or enable Email/Password in Firebase Console.';
        } else if (raw.includes('auth/email-already-in-use')) {
          authFormState.errorMsg = 'An account already exists with this email. Switch to Sign In.';
        } else if (raw.includes('auth/invalid-credential') || raw.includes('auth/wrong-password')) {
          authFormState.errorMsg = 'Invalid email or password.';
        } else if (raw.includes('auth/weak-password')) {
          authFormState.errorMsg = 'Password must be at least 6 characters.';
        } else {
          authFormState.errorMsg = raw;
        }
      } finally {
        authFormState.loading = false;
        if (storeState.authModalMode) renderAuthModal();
      }
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (storeState.quickViewProductId) closeQuickView();
      if (storeState.drawerOpen) closeDrawer();
      if (storeState.authModalMode) closeAuthModal();
      if (storeState.mobileMenuOpen) {
        storeState.mobileMenuOpen = false;
        renderHeader();
      }
    }
  });
}

function bootstrap() {
  initAmbientBackground();
  initLoadingCurtain();
  initCustomCursor();
  bindGlobalEvents();
  subscribeStore((_, reason) => renderApp(reason));
  initStoreLifecycle();
  renderApp('all');
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}
