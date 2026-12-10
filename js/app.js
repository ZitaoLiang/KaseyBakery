/**
 * KaseyBakery 主交互逻辑
 * - 三语实时切换（中 / EN / NL）并持久化到 localStorage
 * - 公告轮播 & Hero 轮播
 * - 8 大品类筛选、实时搜索、仅看有货、价格排序
 * - 商品详情弹窗（含过敏原 / 营养表 / 保存 / 复烤 4 大折叠栏）
 * - 作品集 Lightbox 大图浏览
 * - 持久化购物车抽屉 + 满 €69 包邮进度条
 * - 方案一 0 元结账：海牙自提 / PostNL 邮寄 + 一键复制发微信 / WhatsApp / 邮件 + Tikkie 付款指引
 */

import { SITE_CONFIG } from './config.js';
import { I18N } from './i18n.js';
import { CATEGORIES, GALLERY_ITEMS } from './products.js';
import { loadProducts } from './sheets.js';

const STORAGE_KEYS = {
  lang: 'kaseybakery_lang_v1',
  cart: 'kaseybakery_cart_v1',
  alerts: 'kaseybakery_alerts_v1',
};

const state = {
  lang: localStorage.getItem(STORAGE_KEYS.lang) || SITE_CONFIG.defaultLang || 'zh',
  products: [],
  syncedFromSheet: false,
  selectedCategory: 'all',
  searchQuery: '',
  inStockOnly: false,
  sortBy: 'featured',
  cart: loadCart(),
  annIndex: 0,
  heroIndex: 0,
  activeModalProductId: null,
  modalQty: 1,
  lastReceiptText: '',
};

if (!I18N[state.lang]) state.lang = 'zh';

function loadCart() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.cart);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCart() {
  localStorage.setItem(STORAGE_KEYS.cart, JSON.stringify(state.cart));
}

function t(path, vars = {}) {
  const dict = I18N[state.lang] || I18N.zh;
  const val = path.split('.').reduce((acc, k) => (acc ? acc[k] : undefined), dict);
  if (typeof val !== 'string') return val;
  return Object.entries(vars).reduce(
    (str, [k, v]) => str.replaceAll(`{${k}}`, String(v)),
    val
  );
}

function formatPrice(amount) {
  const num = Number(amount || 0);
  if (state.lang === 'nl') {
    return `€${num.toFixed(2).replace('.', ',')}`;
  }
  return `€${num.toFixed(2)}`;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  }
}

/* ================= Static / Language Rendering ================= */

function applyStaticTranslations() {
  document.documentElement.lang =
    state.lang === 'zh' ? 'zh-CN' : state.lang === 'nl' ? 'nl-NL' : 'en';
  document.title = t('metaTitle');

  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    const text = t(key);
    if (typeof text === 'string') el.textContent = text;
  });

  // Language switcher buttons
  document.querySelectorAll('.lang-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.lang === state.lang);
  });

  // Search placeholders
  const searchPh = t('searchPlaceholder');
  document.getElementById('globalSearchInput').placeholder = searchPh;
  document.getElementById('menuSearchInput').placeholder = searchPh;

  // Status strip
  const statusBadge = document.getElementById('statusBadge');
  const statusNotice = document.getElementById('statusNotice');
  if (SITE_CONFIG.shopStatus.open) {
    statusBadge.classList.remove('closed');
    statusBadge.textContent = SITE_CONFIG.shopStatus.badge[state.lang];
    statusNotice.textContent = SITE_CONFIG.shopStatus.notice[state.lang];
  } else {
    statusBadge.classList.add('closed');
    statusBadge.textContent =
      state.lang === 'zh' ? '暂停接单' : state.lang === 'nl' ? 'Tijdelijk gesloten' : 'On Break';
    statusNotice.textContent = SITE_CONFIG.shopStatus.closedNotice[state.lang];
  }

  // Hero slides
  const slides = t('heroSlides');
  slides.forEach((s, i) => {
    const eyebrow = document.getElementById(`heroEyebrow${i}`);
    const title = document.getElementById(`heroTitle${i}`);
    const sub = document.getElementById(`heroSubtitle${i}`);
    const cta1 = document.getElementById(`heroCtaPrimary${i}`);
    const cta2 = document.getElementById(`heroCtaSecondary${i}`);
    if (eyebrow) eyebrow.textContent = s.eyebrow;
    if (title) title.textContent = s.title;
    if (sub) sub.textContent = s.subtitle;
    if (cta1) cta1.textContent = s.ctaPrimary;
    if (cta2) cta2.textContent = s.ctaSecondary;
  });

  // Sheet sync pill
  const sheetBadge = document.getElementById('sheetSyncBadge');
  if (state.syncedFromSheet) {
    sheetBadge.hidden = false;
    sheetBadge.textContent = `● ${t('menuSection.syncedSheet')}`;
  } else {
    sheetBadge.hidden = true;
  }

  // Process cards
  const processCards = t('processSection.cards');
  document.getElementById('processGrid').innerHTML = processCards
    .map(
      (c) => `
      <article class="process-card">
        <div class="process-icon">${c.icon}</div>
        <h3>${escapeHtml(c.title)}</h3>
        <p>${escapeHtml(c.text)}</p>
      </article>
    `
    )
    .join('');

  // Policy steps
  const steps = t('policySection.steps');
  document.getElementById('policySteps').innerHTML = steps
    .map(
      (s) => `
      <article class="policy-step">
        <span class="step-num">${escapeHtml(s.num)}</span>
        <h3>${escapeHtml(s.title)}</h3>
        <p>${escapeHtml(s.desc)}</p>
      </article>
    `
    )
    .join('');

  // About badges
  const badges = t('aboutSection.badges');
  document.getElementById('aboutBadges').innerHTML = badges
    .map((b) => `<span class="about-badge">${escapeHtml(b)}</span>`)
    .join('');

  // Contact info
  document.getElementById('contactWechatId').textContent = SITE_CONFIG.contact.wechatId;
  const waMsg = encodeURIComponent(
    state.lang === 'zh'
      ? '你好 Kasey！我想咨询本周海牙烘焙菜单 🥐'
      : state.lang === 'nl'
      ? 'Hoi Kasey! Ik heb een vraag over het weekmenu 🥐'
      : 'Hi Kasey! I have a question about this week’s bakery menu 🥐'
  );
  document.getElementById(
    'contactWhatsappLink'
  ).href = `https://wa.me/${SITE_CONFIG.contact.whatsappNumber}?text=${waMsg}`;

  const emailLink = document.getElementById('contactEmailLink');
  emailLink.textContent = SITE_CONFIG.contact.email;
  emailLink.href = `mailto:${SITE_CONFIG.contact.email}`;

  document.getElementById(
    'contactSocialText'
  ).textContent = `${SITE_CONFIG.contact.xiaohongshuName} · IG ${SITE_CONFIG.contact.instagramHandle}`;

  document.getElementById('dropAlertInput').placeholder = t('contactSection.dropAlertPlaceholder');

  // Checkout placeholders & pickup slots
  document.getElementById('custName').placeholder = t('checkout.namePlaceholder');
  document.getElementById('custContact').placeholder = t('checkout.contactPlaceholder');
  document.getElementById('custEmail').placeholder = t('checkout.emailPlaceholder');
  document.getElementById('custAddress').placeholder = t('checkout.addressPlaceholder');
  document.getElementById('custPostcode').placeholder = t('checkout.postcodePlaceholder');
  document.getElementById('custCity').placeholder = t('checkout.cityPlaceholder');
  document.getElementById('custNotes').placeholder = t('checkout.notesPlaceholder');
  document.getElementById('pickupAreaHint').textContent = SITE_CONFIG.contact.pickupArea[state.lang];

  const slotSelect = document.getElementById('pickupSlotSelect');
  const prevSlot = slotSelect.value;
  slotSelect.innerHTML = SITE_CONFIG.pickupSlots
    .map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s[state.lang])}</option>`)
    .join('');
  if (prevSlot) slotSelect.value = prevSlot;

  // Footer
  document.getElementById('footerRights').textContent = t('footer.rights', {
    year: new Date().getFullYear(),
  });

  renderAnnouncement();
  renderCategories();
  renderCategoryPills();
  renderProducts();
  renderGallery();
  renderCart();

  if (state.activeModalProductId) {
    renderProductModal(state.activeModalProductId);
  }
}

/* ================= Announcements & Hero ================= */

function renderAnnouncement() {
  const list = t('announcements');
  const el = document.getElementById('annText');
  el.textContent = list[state.annIndex % list.length];
}

function setHeroSlide(index) {
  const slides = document.querySelectorAll('.hero-slide');
  const dots = document.querySelectorAll('.hero-dot');
  state.heroIndex = (index + slides.length) % slides.length;
  slides.forEach((s, i) => s.classList.toggle('active', i === state.heroIndex));
  dots.forEach((d, i) => d.classList.toggle('active', i === state.heroIndex));
}

/* ================= Categories & Menu ================= */

function getCategoryName(catId) {
  const cat = CATEGORIES.find((c) => c.id === catId);
  return cat ? cat.name[state.lang] : catId;
}

function renderCategories() {
  const grid = document.getElementById('categoryGrid');
  grid.innerHTML = CATEGORIES.map(
    (cat) => `
    <button type="button" class="category-card" data-cat-jump="${escapeHtml(cat.id)}">
      <div class="category-img-wrap">
        <img src="${escapeHtml(cat.image)}" alt="${escapeHtml(cat.name[state.lang])}" loading="lazy" />
      </div>
      <div class="category-info">
        <h3 class="category-name">${cat.icon} ${escapeHtml(cat.name[state.lang])}</h3>
        <p class="category-desc">${escapeHtml(cat.desc[state.lang])}</p>
      </div>
    </button>
  `
  ).join('');
}

function renderCategoryPills() {
  const container = document.getElementById('categoryPills');
  const allBtn = `
    <button type="button" class="filter-pill ${state.selectedCategory === 'all' ? 'active' : ''}" data-cat-filter="all">
      ${escapeHtml(t('menuSection.allCategories'))}
    </button>
  `;
  const catBtns = CATEGORIES.map(
    (cat) => `
    <button type="button" class="filter-pill ${state.selectedCategory === cat.id ? 'active' : ''}" data-cat-filter="${escapeHtml(cat.id)}">
      ${cat.icon} ${escapeHtml(cat.name[state.lang])}
    </button>
  `
  ).join('');
  container.innerHTML = allBtn + catBtns;
}

function getFilteredProducts() {
  const q = state.searchQuery.trim().toLowerCase();
  let list = state.products.filter((p) => {
    if (state.selectedCategory !== 'all' && p.category !== state.selectedCategory) {
      return false;
    }
    if (state.inStockOnly && (p.soldOut || !SITE_CONFIG.shopStatus.open)) {
      return false;
    }
    if (q) {
      const haystack = [
        p.name.zh,
        p.name.en,
        p.name.nl,
        p.shortDesc.zh,
        p.shortDesc.en,
        p.shortDesc.nl,
        getCategoryName(p.category),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  if (state.sortBy === 'price-asc') {
    list = [...list].sort((a, b) => a.price - b.price);
  } else if (state.sortBy === 'price-desc') {
    list = [...list].sort((a, b) => b.price - a.price);
  }
  return list;
}

function renderProducts() {
  const grid = document.getElementById('productGrid');
  const emptyEl = document.getElementById('emptyMenuState');
  const countEl = document.getElementById('itemsCount');
  const list = getFilteredProducts();

  countEl.textContent = t('menuSection.itemsCount', { n: list.length });

  if (list.length === 0) {
    grid.innerHTML = '';
    emptyEl.hidden = false;
    return;
  }

  emptyEl.hidden = true;
  const shopOpen = SITE_CONFIG.shopStatus.open;

  grid.innerHTML = list
    .map((p) => {
      const isUnavailable = p.soldOut || !shopOpen;
      const badges = [];
      if (isUnavailable) {
        badges.push(`<span class="badge badge-soldout">${escapeHtml(t('menuSection.soldOut'))}</span>`);
      } else {
        if (p.isNew) badges.push(`<span class="badge badge-new">${escapeHtml(t('menuSection.newBadge'))}</span>`);
        if (p.isPopular) badges.push(`<span class="badge badge-popular">${escapeHtml(t('menuSection.popularBadge'))}</span>`);
        if (p.stock > 0 && p.stock <= 5) {
          badges.push(
            `<span class="badge badge-low">${escapeHtml(t('menuSection.lowStockBadge', { n: p.stock }))}</span>`
          );
        }
      }

      return `
      <article class="product-card ${isUnavailable ? 'is-soldout' : ''}">
        <div class="product-img-wrap" data-open-product="${escapeHtml(p.id)}">
          <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name[state.lang])}" loading="lazy" />
          <div class="product-badges">${badges.join('')}</div>
        </div>
        <div class="product-body">
          <span class="product-cat-label">${escapeHtml(getCategoryName(p.category))} · ${escapeHtml(p.weight)}</span>
          <h3 class="product-name" data-open-product="${escapeHtml(p.id)}">${escapeHtml(p.name[state.lang])}</h3>
          <p class="product-desc">${escapeHtml(p.shortDesc[state.lang])}</p>
          <div class="product-footer">
            <span class="product-price">${formatPrice(p.price)}</span>
            <button
              type="button"
              class="btn btn-primary product-add-btn"
              data-quick-add="${escapeHtml(p.id)}"
              ${isUnavailable ? 'disabled' : ''}
            >
              ${isUnavailable ? escapeHtml(t('menuSection.soldOut')) : `+ ${escapeHtml(t('menuSection.addToCart'))}`}
            </button>
          </div>
        </div>
      </article>
    `;
    })
    .join('');
}

/* ================= Product Detail Modal ================= */

function renderProductModal(productId) {
  const p = state.products.find((item) => item.id === productId);
  if (!p) return;

  state.activeModalProductId = productId;
  const isUnavailable = p.soldOut || !SITE_CONFIG.shopStatus.open;

  document.getElementById('pmImage').src = p.image;
  document.getElementById('pmImage').alt = p.name[state.lang];
  document.getElementById('pmCategory').textContent = getCategoryName(p.category);
  document.getElementById('pmWeight').textContent = `${t('modal.weight')}: ${p.weight}`;
  document.getElementById('pmTitle').textContent = p.name[state.lang];
  document.getElementById('pmPrice').textContent = formatPrice(p.price);
  document.getElementById('pmDesc').textContent = p.shortDesc[state.lang];
  document.getElementById('pmQtyValue').textContent = String(state.modalQty);

  const addBtn = document.getElementById('pmAddBtn');
  const qtyCtrl = document.getElementById('pmQtyControl');
  addBtn.disabled = isUnavailable;
  qtyCtrl.style.opacity = isUnavailable ? '0.45' : '1';
  addBtn.textContent = isUnavailable
    ? t('modal.soldOutBtn')
    : `${t('modal.addToCart')} · ${formatPrice(p.price * state.modalQty)}`;

  const nLabels = t('modal.nutritionLabels');
  const nut = p.nutrition;
  const accordionsHtml = `
    <details class="acc-item" open>
      <summary>${escapeHtml(t('modal.allergensTitle'))}</summary>
      <div class="acc-content">${escapeHtml(p.allergens[state.lang])}</div>
    </details>
    <details class="acc-item">
      <summary>${escapeHtml(t('modal.nutritionTitle'))}</summary>
      <div class="acc-content">
        <div class="nutrition-grid">
          <div class="nut-cell"><span>${escapeHtml(nLabels.energy)}</span><strong>${escapeHtml(nut.energy)}</strong></div>
          <div class="nut-cell"><span>${escapeHtml(nLabels.protein)}</span><strong>${escapeHtml(nut.protein)}</strong></div>
          <div class="nut-cell"><span>${escapeHtml(nLabels.carbs)}</span><strong>${escapeHtml(nut.carbs)}</strong></div>
          <div class="nut-cell"><span>${escapeHtml(nLabels.sugar)}</span><strong>${escapeHtml(nut.sugar)}</strong></div>
          <div class="nut-cell"><span>${escapeHtml(nLabels.fat)}</span><strong>${escapeHtml(nut.fat)}</strong></div>
          <div class="nut-cell"><span>${escapeHtml(nLabels.salt)}</span><strong>${escapeHtml(nut.salt)}</strong></div>
        </div>
      </div>
    </details>
    <details class="acc-item">
      <summary>${escapeHtml(t('modal.storageTitle'))}</summary>
      <div class="acc-content">${escapeHtml(p.storage[state.lang])}</div>
    </details>
    <details class="acc-item">
      <summary>${escapeHtml(t('modal.reheatTitle'))}</summary>
      <div class="acc-content">${escapeHtml(p.reheat[state.lang])}</div>
    </details>
  `;
  document.getElementById('pmAccordions').innerHTML = accordionsHtml;
  document.getElementById('productModalBackdrop').hidden = false;
  document.body.style.overflow = 'hidden';
}

function closeProductModal() {
  state.activeModalProductId = null;
  document.getElementById('productModalBackdrop').hidden = true;
  document.body.style.overflow = '';
}

/* ================= Gallery & Lightbox ================= */

function renderGallery() {
  const grid = document.getElementById('galleryGrid');
  grid.innerHTML = GALLERY_ITEMS.map(
    (item, idx) => `
    <button type="button" class="gallery-card" data-gallery-idx="${idx}">
      <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.caption[state.lang])}" loading="lazy" />
      <div class="gallery-caption">
        <span class="gallery-tag">${escapeHtml(item.tag[state.lang])}</span>
        <p>${escapeHtml(item.caption[state.lang])}</p>
      </div>
    </button>
  `
  ).join('');
}

function openLightbox(idx) {
  const item = GALLERY_ITEMS[idx];
  if (!item) return;
  document.getElementById('lightboxImg').src = item.image;
  document.getElementById('lightboxImg').alt = item.caption[state.lang];
  document.getElementById('lightboxCaption').textContent = item.caption[state.lang];
  document.getElementById('lightboxBackdrop').hidden = false;
  document.body.style.overflow = 'hidden';
}

function closeLightbox() {
  document.getElementById('lightboxBackdrop').hidden = true;
  document.body.style.overflow = '';
}

/* ================= Cart Logic ================= */

function getCartSubtotal() {
  return state.cart.reduce((sum, entry) => {
    const p = state.products.find((item) => item.id === entry.id);
    return p ? sum + p.price * entry.qty : sum;
  }, 0);
}

function getCartCount() {
  return state.cart.reduce((sum, entry) => sum + entry.qty, 0);
}

function addToCart(productId, qty = 1) {
  const p = state.products.find((item) => item.id === productId);
  if (!p || p.soldOut || !SITE_CONFIG.shopStatus.open) return;

  const existing = state.cart.find((c) => c.id === productId);
  if (existing) {
    existing.qty += qty;
  } else {
    state.cart.push({ id: productId, qty });
  }
  saveCart();
  renderCart();
  showToast(t('toast.added', { name: p.name[state.lang] }));
}

function updateCartQty(productId, delta) {
  const idx = state.cart.findIndex((c) => c.id === productId);
  if (idx === -1) return;
  state.cart[idx].qty += delta;
  if (state.cart[idx].qty <= 0) {
    state.cart.splice(idx, 1);
  }
  saveCart();
  renderCart();
}

function removeFromCart(productId) {
  state.cart = state.cart.filter((c) => c.id !== productId);
  saveCart();
  renderCart();
}

function clearCart() {
  state.cart = [];
  saveCart();
  renderCart();
}

function renderCart() {
  const count = getCartCount();
  const subtotal = getCartSubtotal();
  document.getElementById('cartBadge').textContent = String(count);

  const itemsEl = document.getElementById('cartItems');
  const footerEl = document.getElementById('cartFooter');
  const shipBanner = document.getElementById('freeShipBanner');
  const clearBtn = document.getElementById('cartClearBtn');

  if (state.cart.length === 0) {
    shipBanner.hidden = true;
    footerEl.hidden = true;
    clearBtn.hidden = true;
    itemsEl.innerHTML = `
      <div class="cart-empty">
        <p>${escapeHtml(t('cart.empty'))}</p>
        <button type="button" class="btn btn-outline btn-sm" id="cartBrowseBtn">${escapeHtml(t('cart.browseBtn'))}</button>
      </div>
    `;
    const browseBtn = document.getElementById('cartBrowseBtn');
    if (browseBtn) {
      browseBtn.addEventListener('click', () => {
        closeCart();
        document.getElementById('menu').scrollIntoView({ behavior: 'smooth' });
      });
    }
    return;
  }

  shipBanner.hidden = false;
  footerEl.hidden = false;
  clearBtn.hidden = false;

  const freeThreshold = SITE_CONFIG.shipping.postnlFreeOver;
  const remaining = Math.max(0, freeThreshold - subtotal);
  const progress = Math.min(100, (subtotal / freeThreshold) * 100);
  document.getElementById('freeShipFill').style.width = `${progress}%`;
  document.getElementById('freeShipText').textContent =
    remaining > 0
      ? t('cart.freeShipRemaining', { amount: formatPrice(remaining) })
      : t('cart.freeShipUnlocked');

  itemsEl.innerHTML = state.cart
    .map((entry) => {
      const p = state.products.find((item) => item.id === entry.id);
      if (!p) return '';
      return `
      <div class="cart-item">
        <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name[state.lang])}" />
        <div>
          <div class="cart-item-top">
            <span class="cart-item-name">${escapeHtml(p.name[state.lang])}</span>
            <span class="cart-item-price">${formatPrice(p.price * entry.qty)}</span>
          </div>
          <div class="cart-item-bottom">
            <div class="cart-mini-qty">
              <button type="button" data-cart-dec="${escapeHtml(p.id)}">−</button>
              <span>${entry.qty}</span>
              <button type="button" data-cart-inc="${escapeHtml(p.id)}">+</button>
            </div>
            <button type="button" class="text-btn" data-cart-remove="${escapeHtml(p.id)}">${escapeHtml(t('cart.remove'))}</button>
          </div>
        </div>
      </div>
    `;
    })
    .join('');

  document.getElementById('cartSubtotal').textContent = formatPrice(subtotal);
}

function openCart() {
  document.getElementById('cartBackdrop').hidden = false;
  const drawer = document.getElementById('cartDrawer');
  drawer.classList.add('open');
  drawer.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
}

function closeCart() {
  document.getElementById('cartBackdrop').hidden = true;
  const drawer = document.getElementById('cartDrawer');
  drawer.classList.remove('open');
  drawer.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
}

/* ================= Plan 1 Zero-Cost Checkout ================= */

function getSelectedDeliveryMethod() {
  const checked = document.querySelector('input[name="deliveryMethod"]:checked');
  return checked ? checked.value : 'pickup';
}

function updateCheckoutTotals() {
  const method = getSelectedDeliveryMethod();
  const subtotal = getCartSubtotal();
  let shipping = 0;

  if (method === 'pickup') {
    shipping = SITE_CONFIG.shipping.pickupFee;
  } else {
    shipping =
      subtotal >= SITE_CONFIG.shipping.postnlFreeOver ? 0 : SITE_CONFIG.shipping.postnlFee;
  }

  document.getElementById('coSubtotal').textContent = formatPrice(subtotal);
  document.getElementById('coShipping').textContent =
    shipping === 0 ? t('checkout.summaryFree') : formatPrice(shipping);
  document.getElementById('coTotal').textContent = formatPrice(subtotal + shipping);

  document.getElementById('pickupSlotGroup').hidden = method !== 'pickup';
  document.getElementById('shippingAddressFields').hidden = method !== 'postnl';

  document.querySelectorAll('.delivery-option').forEach((label) => {
    label.classList.toggle('active', label.dataset.method === method);
  });
}

function openCheckout() {
  if (state.cart.length === 0) return;
  closeCart();
  document.getElementById('checkoutFormView').hidden = false;
  document.getElementById('checkoutSuccessView').hidden = true;
  document.getElementById('checkoutError').hidden = true;
  updateCheckoutTotals();
  document.getElementById('checkoutBackdrop').hidden = false;
  document.body.style.overflow = 'hidden';
}

function closeCheckout() {
  document.getElementById('checkoutBackdrop').hidden = true;
  document.body.style.overflow = '';
}

function generateOrderRef() {
  const now = new Date();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `KB-${mm}${dd}-${rand}`;
}

function buildOrderReceipt(orderNo, payload) {
  const lines = [];
  if (state.lang === 'zh') {
    lines.push(`🥐 【KaseyBakery 预订单】`);
    lines.push(`订单号：${orderNo}`);
    lines.push(`------------------`);
    payload.items.forEach((it) => {
      lines.push(`• ${it.name} × ${it.qty} = ${formatPrice(it.lineTotal)}`);
    });
    lines.push(`------------------`);
    lines.push(`商品小计：${formatPrice(payload.subtotal)}`);
    lines.push(
      `配送方式：${payload.method === 'pickup' ? '海牙本地自提' : 'PostNL 荷兰邮寄'} (${
        payload.shipping === 0 ? '免运费' : formatPrice(payload.shipping)
      })`
    );
    lines.push(`预计总计：${formatPrice(payload.total)}`);
    lines.push(`------------------`);
    lines.push(`称呼：${payload.name}`);
    lines.push(`联系：${payload.contact}${payload.email ? ` / ${payload.email}` : ''}`);
    if (payload.method === 'pickup') {
      lines.push(`预计自提时段：${payload.pickupSlotLabel}`);
    } else {
      lines.push(`收件地址：${payload.address}, ${payload.postcode} ${payload.city}`);
    }
    if (payload.notes) lines.push(`备注：${payload.notes}`);
  } else if (state.lang === 'nl') {
    lines.push(`🥐 [KaseyBakery Pre-order]`);
    lines.push(`Bestelnummer: ${orderNo}`);
    lines.push(`------------------`);
    payload.items.forEach((it) => {
      lines.push(`• ${it.name} × ${it.qty} = ${formatPrice(it.lineTotal)}`);
    });
    lines.push(`------------------`);
    lines.push(`Subtotaal: ${formatPrice(payload.subtotal)}`);
    lines.push(
      `Levering: ${payload.method === 'pickup' ? 'Afhalen in Den Haag' : 'PostNL Verzending'} (${
        payload.shipping === 0 ? 'GRATIS' : formatPrice(payload.shipping)
      })`
    );
    lines.push(`Totaal: ${formatPrice(payload.total)}`);
    lines.push(`------------------`);
    lines.push(`Naam: ${payload.name}`);
    lines.push(`Contact: ${payload.contact}${payload.email ? ` / ${payload.email}` : ''}`);
    if (payload.method === 'pickup') {
      lines.push(`Afhaalmoment: ${payload.pickupSlotLabel}`);
    } else {
      lines.push(`Adres: ${payload.address}, ${payload.postcode} ${payload.city}`);
    }
    if (payload.notes) lines.push(`Opmerking: ${payload.notes}`);
  } else {
    lines.push(`🥐 [KaseyBakery Pre-Order]`);
    lines.push(`Order Ref: ${orderNo}`);
    lines.push(`------------------`);
    payload.items.forEach((it) => {
      lines.push(`• ${it.name} × ${it.qty} = ${formatPrice(it.lineTotal)}`);
    });
    lines.push(`------------------`);
    lines.push(`Subtotal: ${formatPrice(payload.subtotal)}`);
    lines.push(
      `Delivery: ${payload.method === 'pickup' ? 'Den Haag Pickup' : 'PostNL Shipping'} (${
        payload.shipping === 0 ? 'FREE' : formatPrice(payload.shipping)
      })`
    );
    lines.push(`Estimated Total: ${formatPrice(payload.total)}`);
    lines.push(`------------------`);
    lines.push(`Name: ${payload.name}`);
    lines.push(`Contact: ${payload.contact}${payload.email ? ` / ${payload.email}` : ''}`);
    if (payload.method === 'pickup') {
      lines.push(`Pickup Window: ${payload.pickupSlotLabel}`);
    } else {
      lines.push(`Address: ${payload.address}, ${payload.postcode} ${payload.city}`);
    }
    if (payload.notes) lines.push(`Notes: ${payload.notes}`);
  }
  return lines.join('\n');
}

async function handleCheckoutSubmit(e) {
  e.preventDefault();
  const errorEl = document.getElementById('checkoutError');
  errorEl.hidden = true;

  const method = getSelectedDeliveryMethod();
  const subtotal = getCartSubtotal();

  if (method === 'postnl' && subtotal < SITE_CONFIG.shipping.postnlMinOrder) {
    const diff = SITE_CONFIG.shipping.postnlMinOrder - subtotal;
    errorEl.textContent = t('checkout.minOrderError', {
      min: SITE_CONFIG.shipping.postnlMinOrder,
      diff: formatPrice(diff),
    });
    errorEl.hidden = false;
    return;
  }

  const name = document.getElementById('custName').value.trim();
  const contact = document.getElementById('custContact').value.trim();
  const email = document.getElementById('custEmail').value.trim();
  const address = document.getElementById('custAddress').value.trim();
  const postcode = document.getElementById('custPostcode').value.trim();
  const city = document.getElementById('custCity').value.trim();
  const notes = document.getElementById('custNotes').value.trim();

  if (!name || !contact || (method === 'postnl' && (!address || !postcode || !city))) {
    errorEl.textContent = t('checkout.requiredError');
    errorEl.hidden = false;
    return;
  }

  const shipping =
    method === 'pickup'
      ? SITE_CONFIG.shipping.pickupFee
      : subtotal >= SITE_CONFIG.shipping.postnlFreeOver
      ? 0
      : SITE_CONFIG.shipping.postnlFee;

  const slotId = document.getElementById('pickupSlotSelect').value;
  const slotObj = SITE_CONFIG.pickupSlots.find((s) => s.id === slotId) || SITE_CONFIG.pickupSlots[0];

  const items = state.cart
    .map((entry) => {
      const p = state.products.find((item) => item.id === entry.id);
      if (!p) return null;
      return {
        id: p.id,
        name: p.name[state.lang],
        qty: entry.qty,
        price: p.price,
        lineTotal: p.price * entry.qty,
      };
    })
    .filter(Boolean);

  const orderNo = generateOrderRef();
  const payload = {
    orderNo,
    method,
    subtotal,
    shipping,
    total: subtotal + shipping,
    name,
    contact,
    email,
    address,
    postcode,
    city,
    notes,
    pickupSlotLabel: slotObj ? slotObj[state.lang] : '',
    items,
  };

  const receiptText = buildOrderReceipt(orderNo, payload);
  state.lastReceiptText = receiptText;

  // Optional webhook logging if owner configured Formspree / Google Apps Script
  if (SITE_CONFIG.orderWebhookUrl) {
    fetch(SITE_CONFIG.orderWebhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, receiptText }),
    }).catch(() => {});
  }

  document.getElementById('generatedOrderNo').textContent = orderNo;
  document.getElementById('orderReceiptText').textContent = receiptText;
  document.getElementById('paymentNoteBox').textContent = SITE_CONFIG.payment.ibanNote[state.lang];

  const copyBtn = document.getElementById('copyOrderBtn');
  copyBtn.textContent = t('checkout.copyWechatBtn');

  const waBtn = document.getElementById('sendWhatsappOrderBtn');
  waBtn.textContent = t('checkout.sendWhatsappBtn');
  waBtn.href = `https://wa.me/${SITE_CONFIG.contact.whatsappNumber}?text=${encodeURIComponent(receiptText)}`;

  const emailBtn = document.getElementById('sendEmailOrderBtn');
  emailBtn.textContent = t('checkout.sendEmailBtn');
  emailBtn.href = `mailto:${SITE_CONFIG.contact.email}?subject=${encodeURIComponent(
    `KaseyBakery Order ${orderNo}`
  )}&body=${encodeURIComponent(receiptText)}`;

  const tikkieBtn = document.getElementById('openTikkieBtn');
  if (SITE_CONFIG.payment.tikkieUrl) {
    tikkieBtn.hidden = false;
    tikkieBtn.textContent = t('checkout.tikkieBtn');
    tikkieBtn.href = SITE_CONFIG.payment.tikkieUrl;
  } else {
    tikkieBtn.hidden = true;
  }

  document.getElementById('checkoutFormView').hidden = true;
  document.getElementById('checkoutSuccessView').hidden = false;
  clearCart();
}

/* ================= Event Wiring ================= */

function bindEvents() {
  // Announcements
  document.getElementById('annPrev').addEventListener('click', () => {
    const len = t('announcements').length;
    state.annIndex = (state.annIndex - 1 + len) % len;
    renderAnnouncement();
  });
  document.getElementById('annNext').addEventListener('click', () => {
    const len = t('announcements').length;
    state.annIndex = (state.annIndex + 1) % len;
    renderAnnouncement();
  });
  setInterval(() => {
    const len = t('announcements').length;
    state.annIndex = (state.annIndex + 1) % len;
    renderAnnouncement();
  }, 5500);

  // Hero dots & auto-rotate
  document.querySelectorAll('.hero-dot').forEach((dot) => {
    dot.addEventListener('click', () => setHeroSlide(Number(dot.dataset.slide)));
  });
  setInterval(() => setHeroSlide(state.heroIndex + 1), 7000);

  // Language switcher
  document.querySelectorAll('.lang-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const lang = btn.dataset.lang;
      if (I18N[lang]) {
        state.lang = lang;
        localStorage.setItem(STORAGE_KEYS.lang, lang);
        applyStaticTranslations();
      }
    });
  });

  // Mobile menu
  const mainNav = document.getElementById('mainNav');
  document.getElementById('mobileMenuBtn').addEventListener('click', () => {
    mainNav.classList.toggle('open');
  });
  mainNav.addEventListener('click', (e) => {
    if (e.target.matches('a')) mainNav.classList.remove('open');
  });

  // Header search
  const headerSearchBar = document.getElementById('headerSearchBar');
  const globalSearchInput = document.getElementById('globalSearchInput');
  const menuSearchInput = document.getElementById('menuSearchInput');

  document.getElementById('searchToggleBtn').addEventListener('click', () => {
    headerSearchBar.hidden = !headerSearchBar.hidden;
    if (!headerSearchBar.hidden) globalSearchInput.focus();
  });
  document.getElementById('searchCloseBtn').addEventListener('click', () => {
    headerSearchBar.hidden = true;
  });

  const syncSearch = (val, jump = false) => {
    state.searchQuery = val;
    globalSearchInput.value = val;
    menuSearchInput.value = val;
    renderProducts();
    if (jump && val.trim()) {
      document.getElementById('menu').scrollIntoView({ behavior: 'smooth' });
    }
  };
  globalSearchInput.addEventListener('input', (e) => syncSearch(e.target.value, false));
  globalSearchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      headerSearchBar.hidden = true;
      syncSearch(e.target.value, true);
    }
  });
  menuSearchInput.addEventListener('input', (e) => syncSearch(e.target.value, false));

  // Category grid jump & view all
  document.getElementById('categoryGrid').addEventListener('click', (e) => {
    const card = e.target.closest('[data-cat-jump]');
    if (!card) return;
    state.selectedCategory = card.dataset.catJump;
    renderCategoryPills();
    renderProducts();
    document.getElementById('menu').scrollIntoView({ behavior: 'smooth' });
  });

  document.getElementById('viewAllCatBtn').addEventListener('click', () => {
    state.selectedCategory = 'all';
    renderCategoryPills();
    renderProducts();
    document.getElementById('menu').scrollIntoView({ behavior: 'smooth' });
  });

  // Category filter pills
  document.getElementById('categoryPills').addEventListener('click', (e) => {
    const pill = e.target.closest('[data-cat-filter]');
    if (!pill) return;
    state.selectedCategory = pill.dataset.catFilter;
    renderCategoryPills();
    renderProducts();
  });

  // In-stock & Sort
  document.getElementById('inStockOnlyCheck').addEventListener('change', (e) => {
    state.inStockOnly = e.target.checked;
    renderProducts();
  });
  document.getElementById('sortSelect').addEventListener('change', (e) => {
    state.sortBy = e.target.value;
    renderProducts();
  });

  // Product Grid click (quick add or open modal)
  document.getElementById('productGrid').addEventListener('click', (e) => {
    const quickBtn = e.target.closest('[data-quick-add]');
    if (quickBtn) {
      addToCart(quickBtn.dataset.quickAdd, 1);
      return;
    }
    const openTrigger = e.target.closest('[data-open-product]');
    if (openTrigger) {
      state.modalQty = 1;
      renderProductModal(openTrigger.dataset.openProduct);
    }
  });

  // Product Modal controls
  document.getElementById('pmCloseBtn').addEventListener('click', closeProductModal);
  document.getElementById('productModalBackdrop').addEventListener('click', (e) => {
    if (e.target.id === 'productModalBackdrop') closeProductModal();
  });
  document.getElementById('pmQtyMinus').addEventListener('click', () => {
    if (state.modalQty > 1) {
      state.modalQty--;
      if (state.activeModalProductId) renderProductModal(state.activeModalProductId);
    }
  });
  document.getElementById('pmQtyPlus').addEventListener('click', () => {
    state.modalQty++;
    if (state.activeModalProductId) renderProductModal(state.activeModalProductId);
  });
  document.getElementById('pmAddBtn').addEventListener('click', () => {
    if (!state.activeModalProductId) return;
    addToCart(state.activeModalProductId, state.modalQty);
    closeProductModal();
    openCart();
  });

  // Gallery Lightbox
  document.getElementById('galleryGrid').addEventListener('click', (e) => {
    const card = e.target.closest('[data-gallery-idx]');
    if (card) openLightbox(Number(card.dataset.galleryIdx));
  });
  document.getElementById('lightboxCloseBtn').addEventListener('click', closeLightbox);
  document.getElementById('lightboxBackdrop').addEventListener('click', (e) => {
    if (e.target.id === 'lightboxBackdrop') closeLightbox();
  });

  // Cart Drawer
  document.getElementById('cartOpenBtn').addEventListener('click', openCart);
  document.getElementById('cartCloseBtn').addEventListener('click', closeCart);
  document.getElementById('cartBackdrop').addEventListener('click', closeCart);
  document.getElementById('cartClearBtn').addEventListener('click', clearCart);
  document.getElementById('cartCheckoutBtn').addEventListener('click', openCheckout);

  document.getElementById('cartItems').addEventListener('click', (e) => {
    const inc = e.target.closest('[data-cart-inc]');
    const dec = e.target.closest('[data-cart-dec]');
    const rem = e.target.closest('[data-cart-remove]');
    if (inc) updateCartQty(inc.dataset.cartInc, 1);
    else if (dec) updateCartQty(dec.dataset.cartDec, -1);
    else if (rem) removeFromCart(rem.dataset.cartRemove);
  });

  // Checkout Modal
  document.getElementById('checkoutCloseBtn').addEventListener('click', closeCheckout);
  document.getElementById('checkoutBackdrop').addEventListener('click', (e) => {
    if (e.target.id === 'checkoutBackdrop') closeCheckout();
  });
  document.querySelectorAll('input[name="deliveryMethod"]').forEach((radio) => {
    radio.addEventListener('change', updateCheckoutTotals);
  });
  document.getElementById('checkoutForm').addEventListener('submit', handleCheckoutSubmit);

  document.getElementById('copyOrderBtn').addEventListener('click', async () => {
    if (!state.lastReceiptText) return;
    const ok = await copyText(state.lastReceiptText);
    if (ok) {
      document.getElementById('copyOrderBtn').textContent = t('checkout.copiedWechatBtn');
      showToast(t('toast.copied'));
    }
  });
  document.getElementById('finishOrderBtn').addEventListener('click', closeCheckout);

  // Contact WeChat copy
  document.getElementById('copyWechatBtn').addEventListener('click', async () => {
    const ok = await copyText(SITE_CONFIG.contact.wechatId);
    if (ok) {
      showToast(t('toast.copied'));
      const btn = document.getElementById('copyWechatBtn');
      btn.textContent = t('contactSection.copied');
      setTimeout(() => {
        btn.textContent = t('contactSection.copyWechat');
      }, 2000);
    }
  });

  // Drop alert form
  document.getElementById('dropAlertForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = document.getElementById('dropAlertInput');
    const val = input.value.trim();
    if (!val) return;
    try {
      const existing = JSON.parse(localStorage.getItem(STORAGE_KEYS.alerts) || '[]');
      existing.push({ contact: val, time: new Date().toISOString() });
      localStorage.setItem(STORAGE_KEYS.alerts, JSON.stringify(existing));
    } catch {}
    input.value = '';
    const msgEl = document.getElementById('dropAlertMsg');
    msgEl.textContent = t('contactSection.dropAlertSuccess');
    msgEl.hidden = false;
  });

  // Escape closes modals/drawers
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeProductModal();
      closeLightbox();
      closeCheckout();
      closeCart();
    }
  });
}

/* ================= Boot ================= */

async function init() {
  bindEvents();
  const { products, synced } = await loadProducts(SITE_CONFIG.googleSheetCsvUrl);
  state.products = products;
  state.syncedFromSheet = synced;
  applyStaticTranslations();
}

init();
