import { PRODUCTS, FREE_SHIPPING_THRESHOLD, STANDARD_SHIPPING_FEE } from './catalog.js';
import { TRANSLATIONS } from './i18n.js';
import {
  createFirestoreOrder,
  fetchUserOrders,
  onAuthChanged,
  saveLanguageToFirestore,
  saveWishlistToFirestore,
  signOutUser,
  syncUserProfile,
} from './firebase-auth.js';

const CART_STORAGE_KEY = 'urban_vibe_cart_v1';
const WISHLIST_STORAGE_KEY = 'urban_vibe_wishlist_v1';
const LANG_STORAGE_KEY = 'urban_vibe_lang_v1';

const VALID_ROUTES = ['home', 'shop', 'collections', 'product', 'about', 'contact', 'cart', 'checkout'];

function readJson(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function readLang() {
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'fr' || saved === 'es') return saved;
  } catch {
    // ignore storage failures
  }
  return 'en';
}

function parseHashRoute() {
  const hash = window.location.hash.replace(/^#/, '');
  if (!hash) return { route: 'home', productId: PRODUCTS[0].id };
  const [routePart, paramPart] = hash.split('/');
  if (routePart === 'product' && paramPart) {
    return { route: 'product', productId: paramPart };
  }
  if (VALID_ROUTES.includes(routePart)) {
    return { route: routePart, productId: PRODUCTS[0].id };
  }
  return { route: 'home', productId: PRODUCTS[0].id };
}

const initialHash = parseHashRoute();

export const storeState = {
  route: initialHash.route,
  selectedProductId: initialHash.productId,
  shopCategoryFilter: 'All',
  shopCollectionFilter: 'All',
  shopSizeFilter: 'All',
  shopColorFilter: 'All',
  shopSearchQuery: '',
  shopSortBy: 'featured',
  homeCategoryFilter: 'All',
  cart: readJson(CART_STORAGE_KEY, []),
  wishlist: readJson(WISHLIST_STORAGE_KEY, []),
  language: readLang(),
  promoApplied: false,
  drawerOpen: false,
  drawerTab: 'cart',
  quickViewProductId: null,
  authModalMode: null,
  authModalTab: 'signin',
  accountTab: 'profile',
  mobileMenuOpen: false,
  user: null,
  userOrders: [],
  lastOrder: null,
  toast: null,
};

const listeners = new Set();
let toastTimer = null;

export function subscribeStore(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function notifyStore(reason = 'update') {
  listeners.forEach((fn) => fn(storeState, reason));
}

export function getTranslation() {
  return TRANSLATIONS[storeState.language] || TRANSLATIONS.en;
}

export function persistCart() {
  try {
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(storeState.cart));
  } catch {
    // ignore storage errors
  }
}

export function persistWishlist() {
  try {
    window.localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(storeState.wishlist));
  } catch {
    // ignore storage errors
  }
}

export function setLanguage(lang) {
  if (lang !== 'en' && lang !== 'fr' && lang !== 'es') return;
  storeState.language = lang;
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // ignore
  }
  if (storeState.user && storeState.user.emailVerified) {
    saveLanguageToFirestore(storeState.user, lang).catch(() => {});
  }
  notifyStore('language');
}

export function navigate(route, options = {}) {
  if (!VALID_ROUTES.includes(route)) return;
  storeState.route = route;
  storeState.mobileMenuOpen = false;
  storeState.drawerOpen = false;

  if (options.productId) {
    storeState.selectedProductId = options.productId;
  }
  if (options.category !== undefined) {
    storeState.shopCategoryFilter = options.category;
  }
  if (options.collection !== undefined) {
    storeState.shopCollectionFilter = options.collection;
  }

  const nextHash =
    route === 'product' && storeState.selectedProductId
      ? `#product/${storeState.selectedProductId}`
      : `#${route}`;
  if (window.location.hash !== nextHash) {
    window.history.pushState(null, '', nextHash);
  }

  window.scrollTo({ top: 0, behavior: 'smooth' });
  notifyStore('route');
}

export function getCartCount() {
  return storeState.cart.reduce((sum, item) => sum + item.quantity, 0);
}

export function getCartSubtotal() {
  return storeState.cart.reduce((sum, item) => {
    const prod = PRODUCTS.find((p) => p.id === item.productId);
    return sum + (prod ? prod.price * item.quantity : 0);
  }, 0);
}

export function getCartTotals() {
  const subtotal = getCartSubtotal();
  const discount = storeState.promoApplied ? Math.round(subtotal * 0.1) : 0;
  const discountedSubtotal = Math.max(0, subtotal - discount);
  const shipping =
    subtotal === 0 || subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_SHIPPING_FEE;
  const total = Math.max(0, discountedSubtotal + shipping);
  return { subtotal, discount, shipping, total };
}

export function showToast(message, actionLabel = '', actionHandler = null) {
  storeState.toast = { message, actionLabel, actionHandler };
  if (toastTimer) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    storeState.toast = null;
    notifyStore('toast');
  }, 3400);
  notifyStore('toast');
}

export function dismissToast() {
  if (toastTimer) window.clearTimeout(toastTimer);
  storeState.toast = null;
  notifyStore('toast');
}

export function addToCart(product, size, colorName, quantity = 1) {
  const qty = Math.max(1, Number(quantity) || 1);
  const existing = storeState.cart.find(
    (entry) =>
      entry.productId === product.id &&
      entry.size === size &&
      entry.colorName === colorName
  );
  if (existing) {
    existing.quantity += qty;
  } else {
    storeState.cart.push({
      productId: product.id,
      size,
      colorName,
      quantity: qty,
    });
  }
  persistCart();
  showToast(
    `${product.name} (${size}) added to bag.`,
    getTranslation().drawer.viewBag,
    () => openDrawer('cart')
  );
  notifyStore('cart');
}

export function updateCartQuantity(productId, size, colorName, delta) {
  storeState.cart = storeState.cart
    .map((entry) =>
      entry.productId === productId &&
      entry.size === size &&
      entry.colorName === colorName
        ? { ...entry, quantity: entry.quantity + delta }
        : entry
    )
    .filter((entry) => entry.quantity > 0);
  persistCart();
  notifyStore('cart');
}

export function removeFromCart(productId, size, colorName) {
  storeState.cart = storeState.cart.filter(
    (entry) =>
      !(
        entry.productId === productId &&
        entry.size === size &&
        entry.colorName === colorName
      )
  );
  persistCart();
  notifyStore('cart');
}

export function clearCart() {
  storeState.cart = [];
  storeState.promoApplied = false;
  persistCart();
  notifyStore('cart');
}

export function isWishlisted(productId) {
  return storeState.wishlist.includes(productId);
}

export function toggleWishlist(productId) {
  const exists = storeState.wishlist.includes(productId);
  if (exists) {
    storeState.wishlist = storeState.wishlist.filter((id) => id !== productId);
  } else {
    storeState.wishlist = [...storeState.wishlist, productId];
  }
  persistWishlist();

  const prod = PRODUCTS.find((p) => p.id === productId);
  if (prod) {
    showToast(
      exists ? `${prod.name} removed from saved.` : `${prod.name} saved to wishlist.`
    );
  }

  if (storeState.user && storeState.user.emailVerified) {
    saveWishlistToFirestore(storeState.user, storeState.wishlist, storeState.language).catch(
      () => {}
    );
  }
  notifyStore('wishlist');
}

export function openDrawer(tab = 'cart') {
  storeState.drawerTab = tab;
  storeState.drawerOpen = true;
  storeState.mobileMenuOpen = false;
  notifyStore('drawer');
}

export function closeDrawer() {
  storeState.drawerOpen = false;
  notifyStore('drawer');
}

export function openQuickView(productId) {
  storeState.quickViewProductId = productId;
  notifyStore('quickview');
}

export function closeQuickView() {
  storeState.quickViewProductId = null;
  notifyStore('quickview');
}

export function openAuthModal(mode = 'signin') {
  storeState.authModalMode = mode;
  if (mode === 'signin' || mode === 'signup') {
    storeState.authModalTab = mode;
  }
  storeState.mobileMenuOpen = false;
  notifyStore('authmodal');
}

export function closeAuthModal() {
  storeState.authModalMode = null;
  notifyStore('authmodal');
}

export async function recordOrderInCloud(confirmation, paymentMethodCode) {
  if (!storeState.user || !storeState.user.emailVerified) return;
  await createFirestoreOrder(storeState.user, confirmation, paymentMethodCode);
  const updatedOrders = await fetchUserOrders(storeState.user.uid);
  storeState.userOrders = updatedOrders;
  notifyStore('orders');
}

export async function handleSignOut() {
  await signOutUser();
  storeState.userOrders = [];
  storeState.authModalMode = null;
  showToast('Signed out.');
  notifyStore('auth');
}

export function initStoreLifecycle() {
  window.addEventListener('hashchange', () => {
    const parsed = parseHashRoute();
    storeState.route = parsed.route;
    storeState.selectedProductId = parsed.productId;
    notifyStore('route');
  });

  onAuthChanged(async (firebaseUser) => {
    storeState.user = firebaseUser;
    if (firebaseUser) {
      try {
        const profile = await syncUserProfile(
          firebaseUser,
          storeState.language,
          storeState.wishlist
        );
        if (profile) {
          if (profile.wishlistIds.length > 0) {
            const merged = Array.from(
              new Set([...storeState.wishlist, ...profile.wishlistIds])
            ).slice(0, 50);
            storeState.wishlist = merged;
            persistWishlist();
            if (merged.length !== profile.wishlistIds.length) {
              await saveWishlistToFirestore(
                firebaseUser,
                merged,
                profile.preferredLanguage
              );
            }
          }
          if (
            profile.preferredLanguage === 'en' ||
            profile.preferredLanguage === 'fr' ||
            profile.preferredLanguage === 'es'
          ) {
            storeState.language = profile.preferredLanguage;
          }
        }
        const orders = await fetchUserOrders(firebaseUser.uid);
        storeState.userOrders = orders;
      } catch {
        // non-fatal sync error
      }
    } else {
      storeState.userOrders = [];
    }
    notifyStore('auth');
  });
}
