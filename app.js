'use strict';

/* ==========================================================================
   Diamond Scents — experiencia de tienda
   Catálogo, búsqueda, filtros, favoritos, vista rápida, carrito y pedido.
   ========================================================================== */

const $ = id => document.getElementById(id);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const text = v => String(v ?? '').trim();
const later = (fn, ms) => (typeof setTimeout === 'function' ? setTimeout(fn, ms) : 0);
const cancelLater = id => { if (id && typeof clearTimeout === 'function') clearTimeout(id); };
const qa = (sel, root) => {
  const scope = root || (typeof document !== 'undefined' ? document : null);
  if (!scope || typeof scope.querySelectorAll !== 'function') return [];
  try { return Array.from(scope.querySelectorAll(sel)); } catch { return []; }
};
const safeFocus = el => {
  if (el && typeof el.focus === 'function') {
    try { el.focus(); } catch { /* sin foco disponible */ }
  }
};
const addClass = (el, cls) => { if (el && el.classList) el.classList.add(cls); };
const removeClass = (el, cls) => { if (el && el.classList) el.classList.remove(cls); };
const toggleClass = (el, cls, on) => { if (el && el.classList) el.classList.toggle(cls, !!on); };
const setAttr = (el, name, value) => { if (el && typeof el.setAttribute === 'function') el.setAttribute(name, value); };
const removeAttr = (el, name) => { if (el && typeof el.removeAttribute === 'function') el.removeAttribute(name); };

/* ---------- Constantes de negocio y textos ---------- */
const WA_NUMBER = '525566775699';
const WA_BASE = 'https://wa.me/' + WA_NUMBER;
const waLink = msg => WA_BASE + '?text=' + encodeURIComponent(msg);
const WA_GENERAL = 'Hola, me interesa un perfume de Diamond Scents. ¿Me ayudan con el precio y la disponibilidad?';
const waProductMsg = p => 'Hola, me interesa ' + text(p.nombre) + ' de ' + text(p.marca) + '. ¿Me confirman precio y disponibilidad?';

const MSG = {
  noResults: 'No encontramos perfumes con estos filtros. Prueba con otra marca, género o nota, o pregúntanos por WhatsApp.',
  noFavEmpty: 'Aún no tienes favoritos. Toca el corazón de un perfume para guardarlo aquí.',
  noFavFilter: 'No hay favoritos que coincidan con estos filtros. Prueba con otra marca, género o nota, o pregúntanos por WhatsApp.',
  loadError: 'No pudimos cargar el catálogo. Abre el sitio desde un servidor web o escríbenos por WhatsApp.',
  added: p => 'Se añadió ' + text(p.nombre) + ' a tu carrito.',
  orderEmpty: 'Tu carrito está vacío. Añade al menos un perfume para hacer tu pedido.',
  orderZone: 'Elige tu zona de entrega para continuar.',
  orderName: 'Escribe tu nombre para continuar.',
  orderNameLong: 'Tu nombre no puede superar 100 caracteres.'
};

const STORE = {
  cart: 'diamond-scents-cart-v1',
  favs: 'diamond-scents-favs-v1',
  zone: 'diamond-scents-zone-v1'
};
const PAGE_SIZE = 12;

/* Reglas de envío gratis: unidades totales del carrito según la zona. */
const SHIP = {
  cdmx: {
    label: 'CDMX',
    threshold: 2,
    freeText: '¡Tienes ENVÍO GRATIS en CDMX!',
    ruleText: 'Envío gratis por compra de 2 o más perfumes con entrega en CDMX.',
    progressRule: 'Con entrega en CDMX: envío gratis desde 2 perfumes.',
    waRule: 'por compra de 2 o más perfumes con entrega en CDMX'
  },
  resto: {
    label: 'Resto del país',
    threshold: 5,
    freeText: '¡Tienes ENVÍO GRATIS a todo el país!',
    ruleText: 'Envío gratis por compra de 5 o más perfumes con entrega a Resto del país.',
    progressRule: 'Con entrega a Resto del país: envío gratis desde 5 perfumes.',
    waRule: 'por compra de 5 o más perfumes con entrega a Resto del país'
  }
};

const mxn = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });
const money = n => mxn.format(n);

/* ---------- Estado ---------- */
let products = [];
let searchIndex = new Map();
let cart = {};
let favs = new Set();
let zone = '';
let onlyFavs = false;
let limit = PAGE_SIZE;
let loadedOnce = false;
let loading = false;
let clearArmed = false;
let toastTimer = 0;
let bumpTimer = 0;
let clearTimer = 0;

/* ---------- Almacenamiento local tolerante a errores ---------- */
function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch { return fallback; }
}
function writeJSON(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* almacenamiento no disponible */ }
}
const saveCart = () => writeJSON(STORE.cart, cart);
const saveFavs = () => writeJSON(STORE.favs, Array.from(favs));
const saveZone = () => writeJSON(STORE.zone, zone);
const isSafeKey = id => typeof id === 'string' && id !== '' && id !== '__proto__' && id !== 'constructor' && id !== 'prototype';

(function restoreFromStorage() {
  const savedCart = readJSON(STORE.cart, {});
  if (savedCart && typeof savedCart === 'object' && !Array.isArray(savedCart)) {
    Object.keys(savedCart).forEach(id => {
      const q = savedCart[id];
      if (isSafeKey(id) && Number.isInteger(q) && q >= 1 && q <= 99) cart[id] = q;
    });
  }
  const savedFavs = readJSON(STORE.favs, []);
  if (Array.isArray(savedFavs)) savedFavs.forEach(id => { if (isSafeKey(id)) favs.add(id); });
  const savedZone = readJSON(STORE.zone, '');
  if (savedZone === 'cdmx' || savedZone === 'resto') zone = savedZone;
})();

/* ---------- Ayudas de producto ---------- */
function product(id) { return products.find(p => p.id === id) || null; }
const notesOf = p => (p && Array.isArray(p.notas) ? p.notas.map(text).filter(Boolean) : []);
const tagsOf = p => (p && Array.isArray(p.etiquetas) ? p.etiquetas.map(t => norm(t).replace(/[^a-z0-9]+/g, '')) : []);
const isBest = p => tagsOf(p).includes('masvendido');
const isNew = p => tagsOf(p).includes('nuevo');
const isAvailable = p => !!p && p.disponible !== false;
const hasPrice = p => !!p && typeof p.precio === 'number' && Number.isFinite(p.precio) && p.precio >= 0;
const canBuy = p => isAvailable(p) && hasPrice(p);
const priceLabel = p => (canBuy(p) ? money(p.precio) : 'No disponible');

function sizeLabel(p) {
  const t = text(p && p.tamano);
  if (t) return t;
  if (p && typeof p.tamanoMl === 'number' && Number.isFinite(p.tamanoMl) && p.tamanoMl > 0) return p.tamanoMl + ' ml';
  return '';
}
function cardMeta(p) {
  return [text(p.concentracion), text(p.genero), sizeLabel(p)].filter(Boolean).join(' · ');
}
function fullMeta(p) {
  return [text(p.concentracion), text(p.genero), sizeLabel(p) || 'Presentación por confirmar'].filter(Boolean).join(' · ');
}
function heartSVG(on) {
  return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 7.9 3.4 4.5 6.9 4.5c2 0 3.7 1.1 5.1 3 1.4-1.9 3.1-3 5.1-3 3.5 0 5.5 3.4 4.2 6.8-1.8 4.6-9.3 9.2-9.3 9.2Z" fill="' + (on ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>';
}

/* ---------- Imágenes ---------- */
function imageSrc(imagen) {
  const v = text(imagen);
  if (!v) return '';
  if (/^(https?:)?\/\//i.test(v) || v.startsWith('data:')) return v;
  return v.startsWith('./') ? v : './' + v.replace(/^\/+/, '');
}
function imageHTML(p, opts) {
  const options = opts || {};
  const label = (text(p.marca) + ' ' + text(p.nombre)).trim() || 'Perfume';
  const src = imageSrc(p.imagen);
  const cls = options.cls ? ' class="' + esc(options.cls) + '"' : '';
  if (!src) return '<span class="img-fallback" role="img" aria-label="' + esc('Imagen pendiente de ' + label) + '">Imagen pendiente</span>';
  return '<img' + cls + ' src="' + esc(src) + '" alt="' + esc(label) + '" loading="' + (options.eager ? 'eager' : 'lazy') + '" decoding="async">';
}
function handleImageError(e) {
  const img = e && e.target;
  if (!img || img.tagName !== 'IMG' || typeof document.createElement !== 'function') return;
  const ph = document.createElement('span');
  ph.className = 'img-fallback';
  ph.textContent = 'Imagen pendiente';
  setAttr(ph, 'role', 'img');
  setAttr(ph, 'aria-label', 'Imagen pendiente');
  if (img.parentNode && typeof img.parentNode.replaceChild === 'function') img.parentNode.replaceChild(ph, img);
}

/* ---------- Tarjeta de producto ---------- */
function cardHTML(p) {
  const id = esc(p.id);
  const buyable = canBuy(p);
  const fav = favs.has(p.id);
  const nombre = text(p.nombre) || 'Perfume';
  const marca = text(p.marca) || 'Diamond Scents';
  const notes = notesOf(p);
  const badges = [];
  if (isNew(p)) badges.push('<span class="badge badge-new">Nuevo</span>');
  if (isBest(p)) badges.push('<span class="badge badge-best">Más vendido</span>');
  if (!buyable) badges.push('<span class="badge badge-off">No disponible</span>');
  const favLabel = (fav ? 'Quitar ' : 'Añadir ') + nombre + (fav ? ' de favoritos' : ' a favoritos');
  return (
    '<article class="card' + (buyable ? '' : ' is-unavailable') + '" data-id="' + id + '">' +
      '<div class="card-media">' +
        '<button class="picture" type="button" data-quick="' + id + '" aria-label="' + esc('Vista rápida de ' + nombre) + '">' + imageHTML(p) + '</button>' +
        '<button class="fav-btn" type="button" data-fav="' + id + '" aria-pressed="' + fav + '" aria-label="' + esc(favLabel) + '">' + heartSVG(fav) + '</button>' +
        (badges.length ? '<div class="badges">' + badges.join('') + '</div>' : '') +
      '</div>' +
      '<div class="card-info">' +
        '<p class="card-brand">' + esc(marca) + '</p>' +
        '<h3 class="card-name">' + esc(nombre) + '</h3>' +
        (cardMeta(p) ? '<p class="card-meta">' + esc(cardMeta(p)) + '</p>' : '') +
        (notes.length ? '<p class="card-notes">' + esc(notes.slice(0, 3).join(' · ')) + '</p>' : '') +
        '<div class="card-foot">' +
          '<p class="price' + (buyable ? '' : ' price-off') + '">' + esc(priceLabel(p)) + '</p>' +
          (buyable ? '<button class="add" type="button" data-add="' + id + '">Añadir al carrito</button>' : '') +
        '</div>' +
      '</div>' +
    '</article>'
  );
}

/* ---------- Marcas ---------- */
function sortedBrands() {
  return Array.from(new Set(products.map(p => text(p.marca)).filter(Boolean)))
    .sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));
}
function buildBrandSelect() {
  const sel = $('brand-filter');
  if (!sel) return;
  const current = sel.value;
  const brands = sortedBrands();
  sel.innerHTML = '<option value="">Todas las marcas</option>' + brands.map(b => '<option value="' + esc(b) + '">' + esc(b) + '</option>').join('');
  if (brands.includes(current)) sel.value = current;
}
function renderBrands() {
  const section = $('marcas'), track = $('brands-track');
  if (!section || !track) return;
  const brands = sortedBrands();
  if (!brands.length) { section.hidden = true; track.innerHTML = ''; return; }
  const buildSet = hidden => '<ul class="brands-set"' + (hidden ? ' aria-hidden="true"' : '') + '>' +
    brands.map(b => '<li><button type="button" class="brand-chip" data-brand-chip="' + esc(b) + '"' + (hidden ? ' tabindex="-1"' : '') + '>' + esc(b) + '</button></li>').join('') +
    '</ul>';
  track.innerHTML = buildSet(false) + buildSet(true);
  section.hidden = false;
}
function pickBrand(brand) {
  const sel = $('brand-filter');
  if (!sel) return;
  sel.value = brand;
  if (sel.value !== brand) return;
  ['search', 'price-min', 'price-max'].forEach(id => { if ($(id)) $(id).value = ''; });
  if ($('gender-filter')) $('gender-filter').value = '';
  if ($('avail-filter')) $('avail-filter').value = '';
  if ($('sort-filter')) $('sort-filter').value = 'relevancia';
  onlyFavs = false;
  limit = PAGE_SIZE;
  updateFavUI();
  renderCatalog();
  gotoCatalog();
}

/* ---------- Destacados ---------- */
function setSectionCopy(prefix, eyebrow, title, sub) {
  const e = $(prefix + '-eyebrow'), t = $(prefix + '-title'), s = $(prefix + '-sub');
  if (e) e.textContent = eyebrow;
  if (t) t.textContent = title;
  if (s) s.textContent = sub;
}
function renderFeatured() {
  const bestSection = $('mas-vendidos'), newSection = $('nuevos');
  const bestGrid = $('best-grid'), newGrid = $('new-grid');
  if (!bestGrid || !newGrid) return;

  const available = products.filter(isAvailable);
  const pool = available.length ? available : products;
  const bestTagged = products.filter(isBest);
  const newTagged = products.filter(isNew);
  const hasBestTag = bestTagged.length > 0;
  const hasNewTag = newTagged.length > 0;

  const bestList = (hasBestTag ? bestTagged : pool).slice(0, 8);
  const newList = (hasNewTag ? newTagged : pool.slice(-8)).slice(0, 8);

  if (hasBestTag) setSectionCopy('best', 'LOS MÁS PEDIDOS', 'Más vendidos', 'Los perfumes más pedidos de la colección.');
  else setSectionCopy('best', 'FAVORITOS DE LA CASA', 'Selección destacada', 'Una muestra elegida de la colección.');

  if (hasNewTag) setSectionCopy('new', 'RECIÉN LLEGADOS', 'Nuevos', 'Recién llegados a la colección.');
  else setSectionCopy('new', 'MÁS OPCIONES', 'Explora la colección', 'Otras fragancias de la colección para descubrir.');

  bestGrid.innerHTML = bestList.map(cardHTML).join('');
  newGrid.innerHTML = newList.map(cardHTML).join('');
  if (bestSection) bestSection.hidden = bestList.length === 0;
  if (newSection) newSection.hidden = newList.length === 0;
}

/* ---------- Filtros, orden y catálogo ---------- */
function parseBound(value) {
  const raw = text(value);
  if (raw === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : null;
}
function filteredList() {
  const q = $('search') ? $('search').value : '';
  const brand = $('brand-filter') ? $('brand-filter').value : '';
  const gender = $('gender-filter') ? $('gender-filter').value : '';
  const avail = $('avail-filter') ? $('avail-filter').value : '';
  const min = $('price-min') ? parseBound($('price-min').value) : null;
  const max = $('price-max') ? parseBound($('price-max').value) : null;
  const tokens = norm(q).split(/\s+/).filter(Boolean);
  const hasRange = min !== null || max !== null;

  return products.filter(p => {
    if (onlyFavs && !favs.has(p.id)) return false;
    if (brand && text(p.marca) !== brand) return false;
    if (gender && text(p.genero) !== gender) return false;
    if (avail === 'disponibles' && !isAvailable(p)) return false;
    if (avail === 'agotados' && isAvailable(p)) return false;
    if (hasRange) {
      if (!hasPrice(p)) return false;
      if (min !== null && p.precio < min) return false;
      if (max !== null && p.precio > max) return false;
    }
    if (tokens.length) {
      const hay = searchIndex.get(p.id) || norm([text(p.marca), text(p.nombre), notesOf(p).join(' ')].join(' '));
      if (!tokens.every(token => hay.includes(token))) return false;
    }
    return true;
  });
}
function sortProducts(list, mode) {
  const copy = list.slice();
  if (mode === 'nombre') {
    return copy.sort((a, b) => text(a.nombre).localeCompare(text(b.nombre), 'es', { sensitivity: 'base' }) || text(a.marca).localeCompare(text(b.marca), 'es', { sensitivity: 'base' }));
  }
  if (mode === 'precio-asc' || mode === 'precio-desc') {
    const dir = mode === 'precio-asc' ? 1 : -1;
    return copy.map((p, i) => ({ p, i })).sort((a, b) => {
      const ha = hasPrice(a.p), hb = hasPrice(b.p);
      if (ha && hb) return ((a.p.precio - b.p.precio) * dir) || (a.i - b.i);
      if (ha) return -1;
      if (hb) return 1;
      return a.i - b.i;
    }).map(x => x.p);
  }
  return copy;
}
function emptyCatalogHTML() {
  let msg = MSG.noResults;
  if (onlyFavs) msg = favs.size ? MSG.noFavFilter : MSG.noFavEmpty;
  const showWa = !(onlyFavs && !favs.size);
  return '<div class="empty"><p>' + esc(msg) + '</p>' +
    (showWa ? '<a class="btn-outline" href="' + esc(waLink(WA_GENERAL)) + '" target="_blank" rel="noopener">Preguntar por WhatsApp</a>' : '') +
    '</div>';
}
function renderCatalog() {
  const grid = $('products');
  if (!grid) return;
  const mode = $('sort-filter') ? ($('sort-filter').value || 'relevancia') : 'relevancia';
  const list = sortProducts(filteredList(), mode);
  const total = list.length;
  const shown = list.slice(0, limit);
  grid.innerHTML = shown.length ? shown.map(cardHTML).join('') : emptyCatalogHTML();
  const counter = $('result-count');
  if (counter) counter.textContent = total + (total === 1 ? ' perfume' : ' perfumes');
  const more = $('more');
  if (more) {
    more.textContent = 'Ver más perfumes';
    more.hidden = shown.length >= total || total === 0;
  }
}
function clearFilters() {
  ['search', 'price-min', 'price-max'].forEach(id => { if ($(id)) $(id).value = ''; });
  if ($('brand-filter')) $('brand-filter').value = '';
  if ($('gender-filter')) $('gender-filter').value = '';
  if ($('avail-filter')) $('avail-filter').value = '';
  if ($('sort-filter')) $('sort-filter').value = 'relevancia';
  onlyFavs = false;
  limit = PAGE_SIZE;
  updateFavUI();
  renderCatalog();
}

/* ---------- Favoritos ---------- */
function updateFavUI() {
  const count = products.reduce((acc, p) => acc + (favs.has(p.id) ? 1 : 0), 0);
  const pill = $('fav-count');
  if (pill) pill.textContent = String(count);
  const btn = $('fav-filter');
  if (btn) setAttr(btn, 'aria-pressed', String(onlyFavs));
}
function updateFavButtons(id) {
  const p = product(id);
  if (!p) return;
  const on = favs.has(id);
  const nombre = text(p.nombre) || 'Perfume';
  const label = (on ? 'Quitar ' : 'Añadir ') + nombre + (on ? ' de favoritos' : ' a favoritos');
  qa('[data-fav]').forEach(btn => {
    if (!btn.dataset || btn.dataset.fav !== id) return;
    setAttr(btn, 'aria-pressed', String(on));
    setAttr(btn, 'aria-label', label);
    btn.innerHTML = heartSVG(on);
  });
}
function toggleFav(id) {
  const p = product(id);
  if (!p) return;
  const nombre = text(p.nombre) || 'el perfume';
  if (favs.has(id)) { favs.delete(id); showToast('Se quitó ' + nombre + ' de tus favoritos.'); }
  else { favs.add(id); showToast('Se añadió ' + nombre + ' a tus favoritos.'); }
  saveFavs();
  updateFavButtons(id);
  updateFavUI();
  if (onlyFavs) renderCatalog();
}
function sanitizeFavs() {
  let changed = false;
  Array.from(favs).forEach(id => { if (!product(id)) { favs.delete(id); changed = true; } });
  if (changed) saveFavs();
}

/* ---------- Carrito: estado y validación ---------- */
function entries() {
  return Object.keys(cart)
    .filter(id => {
      const p = product(id);
      const q = cart[id];
      return !!p && canBuy(p) && Number.isInteger(q) && q >= 1 && q <= 99;
    })
    .map(id => [id, cart[id]]);
}
function sanitizeCart() {
  let changed = false;
  Object.keys(cart).forEach(id => {
    const p = product(id);
    const q = cart[id];
    if (!p || !canBuy(p) || !Number.isInteger(q) || q < 1 || q > 99) { delete cart[id]; changed = true; }
  });
  if (changed) saveCart();
}

/* ---------- Toasts y contador ---------- */
function showToast(message) {
  const toast = $('toast');
  if (!toast) return;
  const host = ['quick', 'cart'].map(id => $(id)).find(d => d && d.open) || document.body;
  if (host && typeof host.appendChild === 'function' && toast.parentNode !== host) {
    try { host.appendChild(toast); } catch { /* sin contenedor alternativo */ }
  }
  toast.textContent = message;
  removeClass(toast, 'show');
  void toast.offsetWidth;
  addClass(toast, 'show');
  cancelLater(toastTimer);
  toastTimer = later(() => removeClass(toast, 'show'), 3400);
}
function returnToastHome() {
  const toast = $('toast');
  if (toast && document.body && toast.parentNode !== document.body && typeof document.body.appendChild === 'function') {
    try { document.body.appendChild(toast); } catch { /* sin cambio */ }
  }
}
function bumpCounter() {
  const count = $('count');
  if (!count) return;
  removeClass(count, 'bump');
  void count.offsetWidth;
  addClass(count, 'bump');
  cancelLater(bumpTimer);
  bumpTimer = later(() => removeClass(count, 'bump'), 330);
}

/* ---------- Carrito: añadir y modificar ---------- */
function add(id) {
  const p = product(id);
  if (!p) return false;
  if (!canBuy(p)) { showToast('No disponible por el momento.'); return false; }
  const cur = Number.isInteger(cart[id]) ? cart[id] : 0;
  if (cur >= 99) { showToast('Máximo 99 unidades por producto.'); return false; }
  cart[id] = cur + 1;
  saveCart();
  renderCart();
  bumpCounter();
  const msg = MSG.added(p);
  const status = $('quick-status');
  if (status && $('quick') && $('quick').open) status.textContent = msg;
  showToast(msg);
  return true;
}

function changeQty(id, delta) {
  const p = product(id);
  if (!p || !canBuy(p)) { sanitizeCart(); renderCart(); return; }
  const cur = Number.isInteger(cart[id]) ? cart[id] : 0;
  const next = Math.min(99, Math.max(1, cur + delta));
  if (next === cur) return;
  cart[id] = next;
  saveCart();
  renderCart();
  const btn = qa('[data-qty]').find(b => b.dataset && b.dataset.id === id && Number(b.dataset.qty) === delta);
  if (btn && !btn.disabled) safeFocus(btn);
  else focusQtyInput(id);
}
function focusQtyInput(id) {
  const input = qa('[data-qty-input]').find(el => el.dataset && el.dataset.qtyInput === id);
  if (input) {
    safeFocus(input);
    if (typeof input.select === 'function') { try { input.select(); } catch { /* sin selección */ } }
  }
}
function setQty(id, value) {
  const p = product(id);
  if (!p || !canBuy(p)) { sanitizeCart(); renderCart(); return; }
  let n = Math.floor(Number(value));
  if (!Number.isFinite(n) || n < 1) n = 1;
  if (n > 99) n = 99;
  cart[id] = n;
  saveCart();
  renderCart();
  focusQtyInput(id);
}
function removeItem(id) {
  const before = entries().map(([key]) => key);
  const idx = before.indexOf(id);
  if (idx === -1) return;
  delete cart[id];
  saveCart();
  renderCart();
  const after = entries();
  if (!after.length) { safeFocus(qa('[data-goto-catalog]')[0]); return; }
  const nextId = after[Math.min(idx, after.length - 1)][0];
  const btn = qa('[data-remove]').find(b => b.dataset && b.dataset.remove === nextId);
  safeFocus(btn || qa('[data-close="cart"]')[0]);
}

/* ---------- Carrito: render ---------- */
function cartLineHTML(id, q) {
  const p = product(id);
  if (!p) return '';
  const nombre = text(p.nombre) || 'Perfume';
  const marca = text(p.marca) || 'Diamond Scents';
  const meta = [text(p.concentracion), sizeLabel(p) || 'Presentación por confirmar'].filter(Boolean).join(' · ');
  return (
    '<li class="cart-line" data-line="' + esc(id) + '">' +
      '<div class="cart-thumb">' + imageHTML(p) + '</div>' +
      '<div class="cart-line-main">' +
        '<p class="cart-line-brand">' + esc(marca) + '</p>' +
        '<p class="cart-line-name">' + esc(nombre) + '</p>' +
        '<p class="cart-line-meta">' + esc(meta) + '</p>' +
        '<p class="cart-line-unit">' + esc(money(p.precio)) + ' c/u</p>' +
        '<div class="qty-row">' +
          '<div class="qty" role="group" aria-label="' + esc('Cantidad de ' + nombre) + '">' +
            '<button type="button" data-qty="-1" data-id="' + esc(id) + '" aria-label="' + esc('Quitar una unidad de ' + nombre) + '"' + (q <= 1 ? ' disabled' : '') + '>−</button>' +
            '<input class="qty-input" type="number" inputmode="numeric" min="1" max="99" step="1" value="' + q + '" data-qty-input="' + esc(id) + '" aria-label="' + esc('Cantidad de ' + nombre) + '">' +
            '<button type="button" data-qty="1" data-id="' + esc(id) + '" aria-label="' + esc('Añadir una unidad de ' + nombre) + '"' + (q >= 99 ? ' disabled' : '') + '>+</button>' +
          '</div>' +
          '<button type="button" class="remove-btn" data-remove="' + esc(id) + '" aria-label="' + esc('Quitar ' + nombre + ' del carrito') + '">Quitar</button>' +
        '</div>' +
      '</div>' +
      '<div class="cart-line-side">' +
        '<span class="line-total-label">Subtotal</span>' +
        '<strong class="line-total">' + esc(money(p.precio * q)) + '</strong>' +
      '</div>' +
    '</li>'
  );
}

function resetClearArmed() {
  clearArmed = false;
  cancelLater(clearTimer);
  const btn = $('cart-clear');
  if (btn) { btn.textContent = 'Vaciar carrito'; removeClass(btn, 'armed'); }
}
function handleClearCart() {
  const btn = $('cart-clear');
  if (!btn) return;
  if (!clearArmed) {
    clearArmed = true;
    btn.textContent = '¿Vaciar carrito? Toca de nuevo';
    addClass(btn, 'armed');
    cancelLater(clearTimer);
    clearTimer = later(() => { if (clearArmed) resetClearArmed(); }, 3500);
    safeFocus(btn);
    return;
  }
  resetClearArmed();
  cart = {};
  saveCart();
  renderCart();
  safeFocus(qa('[data-goto-catalog]')[0]);
  showToast('Tu carrito está vacío.');
}

function shippingState() {
  const units = entries().reduce((acc, [, q]) => acc + q, 0);
  if (!zone || !SHIP[zone]) return { zone: '', units, threshold: 0, eligible: false, remaining: null, percent: 0 };
  const cfg = SHIP[zone];
  return {
    zone,
    units,
    threshold: cfg.threshold,
    eligible: units >= cfg.threshold,
    remaining: Math.max(0, cfg.threshold - units),
    percent: Math.min(100, Math.round((units / cfg.threshold) * 100))
  };
}

function hideOrderError() {
  const err = $('order-error');
  if (err) { err.hidden = true; err.textContent = ''; }
  removeClass($('zone-fieldset'), 'has-error');
  removeClass($('customer'), 'invalid');
  removeAttr($('customer'), 'aria-invalid');
}

function updateCartSummary() {
  const rows = entries();
  const total = rows.reduce((acc, [id, q]) => acc + product(id).precio * q, 0);
  if ($('total-label')) $('total-label').textContent = 'Total tentativo';
  if ($('total')) $('total').textContent = money(total);

  qa('input[name="zone"]').forEach(radio => {
    radio.checked = radio.value === zone;
    const opt = radio.closest ? radio.closest('.zone-opt') : null;
    if (opt) toggleClass(opt, 'is-checked', radio.checked);
  });

  const ship = shippingState();
  const cfg = zone && SHIP[zone] ? SHIP[zone] : null;
  const textEl = $('shipping-text'), note = $('shipping-note'), badge = $('free-badge');
  const bar = $('ship-bar'), progress = $('ship-progress'), box = $('shipping-box'), hint = $('zone-hint');
  if (!textEl || !note || !badge || !bar || !box || !progress) return;

  if (!cfg) {
    textEl.textContent = 'Elige tu zona de entrega para calcular tu envío.';
    note.textContent = 'Envío gratis desde 2 perfumes en CDMX y desde 5 perfumes a Resto del país.';
    badge.hidden = true;
    badge.textContent = '';
    toggleClass(box, 'is-free', false);
    setAttr(progress, 'aria-valuemax', '2');
    setAttr(progress, 'aria-valuenow', '0');
    setAttr(progress, 'aria-valuetext', 'Elige tu zona de entrega para calcular tu envío.');
    if (bar.style) bar.style.width = '0%';
    if (hint) hint.textContent = 'Elige tu zona para calcular tu envío.';
    return;
  }

  setAttr(progress, 'aria-valuemax', String(cfg.threshold));
  setAttr(progress, 'aria-valuenow', String(Math.min(ship.units, cfg.threshold)));
  if (bar.style) bar.style.width = ship.percent + '%';
  if (hint) hint.textContent = 'Entrega en ' + cfg.label + '.';

  if (ship.eligible) {
    textEl.textContent = cfg.freeText;
    note.textContent = cfg.ruleText;
    badge.hidden = false;
    badge.textContent = 'ENVÍO GRATIS';
    toggleClass(box, 'is-free', true);
    setAttr(progress, 'aria-valuetext', cfg.freeText + ' ' + cfg.ruleText);
  } else {
    const rem = ship.remaining;
    const line = rem === 1 ? 'Te falta 1 perfume para envío gratis' : 'Te faltan ' + rem + ' perfumes para envío gratis';
    textEl.textContent = line;
    note.textContent = cfg.progressRule;
    badge.hidden = true;
    badge.textContent = '';
    toggleClass(box, 'is-free', false);
    setAttr(progress, 'aria-valuetext', line + '. ' + cfg.progressRule);
  }
}

function renderCart() {
  const rows = entries();
  const units = rows.reduce((acc, [, q]) => acc + q, 0);
  const empty = units === 0;
  const emptyBox = $('cart-empty'), filledBox = $('cart-filled'), items = $('cart-items');
  if (emptyBox) emptyBox.hidden = !empty;
  if (filledBox) filledBox.hidden = empty;
  if (items) items.innerHTML = empty ? '' : rows.map(([id, q]) => cartLineHTML(id, q)).join('');
  const cartCount = $('cart-count');
  if (cartCount) cartCount.textContent = units + (units === 1 ? ' perfume' : ' perfumes');
  const count = $('count');
  if (count) count.textContent = String(units);
  if (empty) { resetClearArmed(); hideOrderError(); }
  updateCartSummary();
}

function openCart() {
  renderCart();
  openDialog($('cart'));
}

/* ---------- Diálogos ---------- */
function openDialog(dialog) {
  if (!dialog) return;
  if (dialog.open) return;
  if (typeof dialog.showModal === 'function') {
    try { dialog.showModal(); return; } catch { /* se intenta con el atributo open */ }
  }
  setAttr(dialog, 'open', '');
  dialog.open = true;
}
function closeDialog(id) {
  const dialog = typeof id === 'string' ? $(id) : id;
  if (!dialog || !dialog.open) return;
  if (typeof dialog.close === 'function') {
    try { dialog.close(); return; } catch { /* se intenta quitar el atributo */ }
  }
  removeAttr(dialog, 'open');
  dialog.open = false;
}

/* ---------- Vista rápida ---------- */
function quickHTML(p) {
  const id = esc(p.id);
  const buyable = canBuy(p);
  const fav = favs.has(p.id);
  const nombre = text(p.nombre) || 'Perfume';
  const marca = text(p.marca) || 'Diamond Scents';
  const notes = notesOf(p);
  const badges = [];
  if (isNew(p)) badges.push('<span class="badge badge-new">Nuevo</span>');
  if (isBest(p)) badges.push('<span class="badge badge-best">Más vendido</span>');
  if (!buyable) badges.push('<span class="badge badge-off">No disponible</span>');
  const favLabel = (fav ? 'Quitar ' : 'Añadir ') + nombre + (fav ? ' de favoritos' : ' a favoritos');
  return (
    '<div class="quick-shell">' +
      '<button class="modal-close" type="button" data-close="quick" aria-label="Cerrar vista rápida">×</button>' +
      '<div class="quick-body">' +
        '<div class="quick-media' + (buyable ? '' : ' is-unavailable') + '">' +
          imageHTML(p, { eager: true }) +
          (badges.length ? '<div class="badges">' + badges.join('') + '</div>' : '') +
        '</div>' +
        '<div class="quick-info">' +
          '<p class="quick-brand">' + esc(marca) + '</p>' +
          '<h2 class="quick-title" id="quick-title">' + esc(nombre) + '</h2>' +
          '<p class="quick-meta">' + esc(fullMeta(p)) + '</p>' +
          '<div class="quick-price-row">' +
            '<p class="quick-price' + (buyable ? '' : ' price-off') + '">' + esc(priceLabel(p)) + '</p>' +
            '<button class="fav-btn quick-fav" type="button" data-fav="' + id + '" aria-pressed="' + fav + '" aria-label="' + esc(favLabel) + '">' + heartSVG(fav) + '</button>' +
          '</div>' +
          (buyable
            ? '<p class="microcopy">Precio tentativo: puede bajar según la cantidad y el producto.</p>'
            : '<p class="microcopy">Este perfume no está disponible por el momento. Escríbenos por WhatsApp para confirmar disponibilidad.</p>') +
          '<div class="quick-notes"><span>Notas</span><p>' + esc(notes.length ? notes.join(' · ') : 'Por confirmar') + '</p></div>' +
          '<p class="quick-desc">' + esc(text(p.descripcion) || 'Descripción por confirmar.') + '</p>' +
          '<div class="quick-actions">' +
            (buyable ? '<button class="primary" type="button" data-add="' + id + '">Añadir al carrito</button>' : '') +
            '<a class="btn-outline" href="' + esc(waLink(waProductMsg(p))) + '" target="_blank" rel="noopener">Preguntar por WhatsApp</a>' +
          '</div>' +
          '<p class="quick-status" id="quick-status" role="status" aria-live="polite"></p>' +
        '</div>' +
      '</div>' +
    '</div>'
  );
}
function openQuick(id) {
  const p = product(id);
  const dialog = $('quick');
  if (!p || !dialog) return false;
  returnToastHome();
  setAttr(dialog, 'aria-label', 'Vista rápida de ' + (text(p.nombre) || 'perfume'));
  dialog.innerHTML = quickHTML(p);
  openDialog(dialog);
  return true;
}
/* Alias de compatibilidad: la ficha completa es la vista rápida. */
function detail(id) { return openQuick(id); }

/* ---------- Pedido por WhatsApp ---------- */
function buildOrderMessage(name) {
  const rows = entries();
  const ship = shippingState();
  const cfg = ship.zone && SHIP[ship.zone] ? SHIP[ship.zone] : null;
  const units = rows.reduce((acc, [, q]) => acc + q, 0);
  const total = rows.reduce((acc, [id, q]) => acc + product(id).precio * q, 0);
  const lines = [
    'Hola, quiero hacer un pedido en Diamond Scents.',
    'Cliente: ' + name,
    'Zona de entrega: ' + (cfg ? cfg.label : 'Por confirmar'),
    ''
  ];
  rows.forEach(([id, q]) => {
    const p = product(id);
    const detalle = [text(p.concentracion), sizeLabel(p) || 'Presentación por confirmar'].filter(Boolean).join(', ');
    lines.push(q + ' × ' + text(p.marca) + ' ' + text(p.nombre) + ' (' + detalle + ') — ' + money(p.precio) + ' c/u — ' + money(p.precio * q));
  });
  lines.push('', 'Perfumes: ' + units, 'Total tentativo: ' + money(total));
  if (ship.eligible && cfg) lines.push('Envío gratis: sí (' + cfg.waRule + ').');
  else lines.push('Envío: por cotizar');
  lines.push('', 'Entiendo que los precios son tentativos y pueden bajar según la cantidad y el producto. ¡Pregunta por mi descuento!');
  return lines.join('\n');
}

function submitOrder(e) {
  if (e && typeof e.preventDefault === 'function') e.preventDefault();
  const rows = entries();
  const name = text($('customer') ? $('customer').value : '').replace(/\s+/g, ' ');
  const err = $('order-error');
  if (err) { err.hidden = true; err.textContent = ''; }
  removeClass($('zone-fieldset'), 'has-error');
  removeClass($('customer'), 'invalid');
  removeAttr($('customer'), 'aria-invalid');

  if (!rows.length) {
    if (err) { err.textContent = MSG.orderEmpty; err.hidden = false; }
    safeFocus(qa('[data-goto-catalog]')[0]);
    return false;
  }
  if (!zone || !SHIP[zone]) {
    addClass($('zone-fieldset'), 'has-error');
    if (err) { err.textContent = MSG.orderZone; err.hidden = false; }
    safeFocus(qa('input[name="zone"]')[0]);
    return false;
  }
  if (!name || name.length > 100) {
    addClass($('customer'), 'invalid');
    setAttr($('customer'), 'aria-invalid', 'true');
    if (err) { err.textContent = !name ? MSG.orderName : MSG.orderNameLong; err.hidden = false; }
    safeFocus($('customer'));
    return false;
  }
  const url = waLink(buildOrderMessage(name));
  try { window.open(url, '_blank', 'noopener'); } catch { /* el navegador pudo bloquear la pestaña */ }
  return true;
}

/* ---------- Navegación interna ---------- */
function gotoCatalog() {
  closeDialog('cart');
  closeDialog('quick');
  const section = $('catalogo');
  if (section && typeof section.scrollIntoView === 'function') {
    try { section.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch { try { section.scrollIntoView(); } catch { /* sin desplazamiento */ } }
  }
  try { if (typeof history !== 'undefined' && history.replaceState) history.replaceState(null, '', '#catalogo'); } catch { /* sin historial */ }
}

/* ---------- Eventos ---------- */
function onCartChange(e) {
  const t = e && e.target;
  if (!t) return;
  if (t.name === 'zone' && t.checked) {
    if (t.value !== 'cdmx' && t.value !== 'resto') return;
    zone = t.value;
    saveZone();
    removeClass($('zone-fieldset'), 'has-error');
    const err = $('order-error');
    if (err && !err.hidden) { err.hidden = true; err.textContent = ''; }
    updateCartSummary();
    return;
  }
  if (t.dataset && t.dataset.qtyInput) setQty(t.dataset.qtyInput, t.value);
}

function onDocumentClick(e) {
  const target = e && e.target;
  if (!target) return;
  if (target.tagName === 'DIALOG' && target.open) {
    if (typeof target.close === 'function') target.close(); else { removeAttr(target, 'open'); target.open = false; }
    return;
  }
  const el = typeof target.closest === 'function'
    ? target.closest('[data-add],[data-quick],[data-fav],[data-close],[data-qty],[data-remove],[data-goto-catalog],[data-clear-cart],[data-brand-chip],[data-retry]')
    : null;
  if (!el || el.disabled) return;
  const data = el.dataset || {};
  if (data.add !== undefined) { add(data.add); return; }
  if (data.quick !== undefined) { openQuick(data.quick); return; }
  if (data.fav !== undefined) { toggleFav(data.fav); return; }
  if (data.close !== undefined) { closeDialog(data.close); return; }
  if (data.qty !== undefined) { changeQty(data.id, Number(data.qty)); return; }
  if (data.remove !== undefined) { removeItem(data.remove); return; }
  if (data.gotoCatalog !== undefined) { gotoCatalog(); return; }
  if (data.clearCart !== undefined) { handleClearCart(); return; }
  if (data.brandChip !== undefined) { pickBrand(data.brandChip); return; }
  if (data.retry !== undefined) { loadCatalog(); return; }
}

function onDocumentKeydown(e) {
  if (!e || (e.key !== 'Escape' && e.key !== 'Esc')) return;
  ['quick', 'cart'].forEach(id => { const d = $(id); if (d && d.open) closeDialog(id); });
}

function onStorage(e) {
  if (!e || !e.key) return;
  if (e.key === STORE.cart) {
    const saved = readJSON(STORE.cart, {});
    cart = {};
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
      Object.keys(saved).forEach(id => {
        const q = saved[id];
        if (isSafeKey(id) && Number.isInteger(q) && q >= 1 && q <= 99) cart[id] = q;
      });
    }
    sanitizeCart();
    renderCart();
  } else if (e.key === STORE.favs) {
    let saved = [];
    try { saved = e.newValue ? JSON.parse(e.newValue) : []; } catch { saved = []; }
    favs = new Set(Array.isArray(saved) ? saved.filter(isSafeKey) : []);
    sanitizeFavs();
    updateFavUI();
    renderFeatured();
    renderCatalog();
  } else if (e.key === STORE.zone) {
    try { zone = e.newValue ? JSON.parse(e.newValue) : ''; } catch { zone = ''; }
    if (zone !== 'cdmx' && zone !== 'resto') zone = '';
    updateCartSummary();
  }
}

function buildSearchIndex() {
  searchIndex = new Map(products.map(p => [p.id, norm([text(p.marca), text(p.nombre), notesOf(p).join(' '), text(p.concentracion), text(p.genero)].join(' '))]));
}

/* ---------- Carga del catálogo ---------- */
function loadCatalog() {
  if (loading) return;
  loading = true;
  const grid = $('products');
  if (!loadedOnce && grid) grid.innerHTML = '<div class="empty"><p>Cargando catálogo…</p></div>';
  fetch('./data/productos.json', { cache: 'no-store' })
    .then(res => {
      if (!res || !res.ok) throw new Error('No se pudo leer el catálogo');
      return res.json();
    })
    .then(data => {
      if (!Array.isArray(data)) throw new Error('Formato de catálogo inesperado');
      const seen = new Set();
      products = data
        .filter(p => p && typeof p === 'object' && p.id !== undefined && p.id !== null && text(p.id) !== '')
        .map(p => Object.assign({}, p, { id: String(p.id) }))
        .filter(p => { if (seen.has(p.id)) return false; seen.add(p.id); return true; });
      loadedOnce = true;
      loading = false;
      buildSearchIndex();
      buildBrandSelect();
      renderBrands();
      sanitizeCart();
      sanitizeFavs();
      limit = PAGE_SIZE;
      onlyFavs = false;
      updateFavUI();
      renderFeatured();
      renderCatalog();
      renderCart();
      hideOrderError();
    })
    .catch(() => {
      loading = false;
      products = [];
      searchIndex = new Map();
      if (grid) grid.innerHTML = '<div class="empty"><p>' + esc(MSG.loadError) + '</p><button class="btn-outline" type="button" data-retry>Reintentar</button></div>';
      if ($('more')) $('more').hidden = true;
      if ($('result-count')) $('result-count').textContent = '0 perfumes';
      ['mas-vendidos', 'nuevos', 'marcas'].forEach(id => { if ($(id)) $(id).hidden = true; });
      renderCart();
    });
}

/* ---------- Inicio ---------- */
function init() {
  const onFilter = () => { limit = PAGE_SIZE; renderCatalog(); };
  if ($('search')) $('search').addEventListener('input', onFilter);
  ['brand-filter', 'gender-filter', 'avail-filter', 'sort-filter'].forEach(id => { if ($(id)) $(id).addEventListener('change', onFilter); });
  ['price-min', 'price-max'].forEach(id => { if ($(id)) $(id).addEventListener('input', onFilter); });
  if ($('more')) $('more').addEventListener('click', () => { limit += PAGE_SIZE; renderCatalog(); });
  if ($('clear')) $('clear').addEventListener('click', clearFilters);
  if ($('fav-filter')) $('fav-filter').addEventListener('click', () => { onlyFavs = !onlyFavs; limit = PAGE_SIZE; updateFavUI(); renderCatalog(); });
  if ($('cart-open')) $('cart-open').addEventListener('click', openCart);
  if ($('count')) $('count').addEventListener('animationend', e => {
    if (e && e.animationName === 'bump') { removeClass($('count'), 'bump'); cancelLater(bumpTimer); }
  });
  if ($('order-form')) $('order-form').addEventListener('submit', submitOrder);
  if ($('customer')) $('customer').addEventListener('input', hideOrderError);
  if ($('cart')) {
    $('cart').addEventListener('change', onCartChange);
    $('cart').addEventListener('close', () => { resetClearArmed(); returnToastHome(); });
  }
  if ($('quick')) $('quick').addEventListener('close', returnToastHome);
  document.addEventListener('click', onDocumentClick);
  document.addEventListener('keydown', onDocumentKeydown);
  document.addEventListener('error', handleImageError, true);
  if (typeof window !== 'undefined' && window && typeof window.addEventListener === 'function') window.addEventListener('storage', onStorage);
  renderCart();
  loadCatalog();
}

init();
