'use strict';
// E-COMMERCE DIAMOND SCENTS: Catálogo 200 productos con carrito, filtros y WhatsApp

// Elementos del DOM
function $(id) { return document.getElementById(id); }
function esc(s) { 
  s = s ?? ''; 
  return s.replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
}
function norm(s) { 
  return String(s).normalize('NFD').replace(/[\u0300-\u032f]/g,'').toLowerCase(); 
}

// Configuración
const PER_PAGE = 12;  // Productos por página

// Estado global
let products = [];
let cart = {};

// Cargar productos desde JSON y inicializar todo
function initApp() {
  fetch('./data/productos.json')
    .then(r => r.ok ? r.json() : Promise.reject())
    .then(data => {
      products = data;
      renderProducts(0);  // Empezar desde el producto 0
      buildFilters();
      setupEventListeners();
    })
    .catch(e => {
      $('result-count').textContent = 'Error al cargar';
      $('products').innerHTML = '<p class="empty">No se pudo cargar el catálogo.</p>';
    });
}

// Construir los menús de filtros
function buildFilters() {
  const brands = [...new Set(products.map(p => p.marca))].sort();
  const genders = ['Todos','Femenino','Masculino','Unisex'];
  const disp = ['Todos','Disponible','No disponible','Sin precio'];
  
  const bf = $('brand-filter'); if(bf) {
    brands.forEach(b => {
      const o = document.createElement('option'); o.value=b; o.textContent=b; bf.append(o);
    });
  }
  const gf = $('gender-filter'); if(gf) {
    genders.forEach(g => {
      const o = document.createElement('option'); o.value=g; o.textContent=g; gf.append(o);
    });
  }
  const df = $('disponibility-filter'); if(df) {
    disp.forEach(g => {
      const o = document.createElement('option'); o.value=g; o.textContent=g; df.append(o);
    });
  }
}

// Renderizar productos con paginación
let shownIndex = 0;  // Índice de dónde empezar a mostrar

function renderProducts(startIndex) {
  shownIndex = startIndex;
  
  const q = $('search') ? norm($$('search').value.trim()) : '';
  const brand = $('brand-filter') ? $('brand-filter').value : '';
  const gender = $('gender-filter') ? $('gender-filter').value : '';
  const dispFilter = $('disponibility-filter') ? $('disponibility-filter').value : '';
  
  // Filtrar productos
  let filtered = products.filter(p => {
    if (brand && brand !== '' && p.marca !== brand) return false;
    if (gender && gender !== 'Todos' && p.genero !== gender) return false;
    if (q && !norm([p.marca, p.nombre, ...(p.notas||[])].join(' ')).includes(q)) return false;
    if (dispFilter && dispFilter !== 'Todos') {
      if (dispFilter === 'available' && (p.disponible === false || p.disponible === null)) return false;
      if (dispFilter === 'unavailable' && (p.disponible !== false && p.disponible !== null)) return false;
    }
    return true;
  });
  
  const grid = $('products'); if (!grid) return;
  const moreBtn = $('more');
  
  // Mostrar contador total
  const countDiv = $('result-count'); if (countDiv) countDiv.textContent = filtered.length + ' perfumes';
  
  // Calcular el rango a mostrar
  const totalShown = shownIndex + PER_PAGE;
  const pageProducts = filtered.slice(shownIndex, totalShown);
  
  // Renderizar tarjetas
  if (pageProducts.length === 0) {
    grid.innerHTML = '<p class="empty">No encontramos perfumes con estos filtros.</p>';
    if (moreBtn) moreBtn.hidden = true;
    return;
  }
  
  grid.innerHTML = pageProducts.map(p => {
    const avail = p.disponible !== false;
    const priceDisp = price(p.precio);
    const img = p.imagen ? './' + p.imagen : './assets/img/placeholder.webp';
    const btnClass = avail ? 'add' : 'add-disabled';
    const btnAria = avail ? 'Añadir al carrito' : 'Sin disponibilidad';
    
    return `
      <article class="card" data-id="${p.id}" data-available="${avail}">
        <button class="picture" data-detail="${p.id}" aria-label="Ver ${esc(p.nombre)}">
          <img loading="lazy" src="${img}" alt="${esc(p.marca + ' ' + p.nombre)}" 
               style="width:100%;height:100%;object-fit:contain;background:#25282e;">
        </button>
        <div class="card-info">
          <div class="tag">${esc(p.marca)}</div>
          <h3>${esc(p.nombre)}</h3>
          <div class="meta">${esc(p.concentracion)} · ${esc(p.genero)}</div>
          <div class="notes">${esc(p.notas ? p.notas.join(' · ') : '')}</div>
          <div class="meta">${priceDisp}</div>
          <div class="card-actions">
            <button class="subtle" data-detail="${p.id}">Ver ficha</button>
            <button class="${btnClass}" data-add="${p.id}" ${avail ? '' : 'disabled'} aria-label="${btnAria}">
              ${avail ? '+ Carrito' : 'Sin disponibilidad'}
            </button>
          </div>
        </div>
      </article>
    `;
  }).join('') || '<p class="empty">No encontramos perfumes con estos filtros.</p>';
  
  // Mostrar u ocultar botón "Ver más"
  if (moreBtn) {
    const hasMore = shownIndex + PER_PAGE < filtered.length;
    moreBtn.hidden = !hasMore;
    moreBtn.onclick = () => {
      renderProducts(shownIndex + PER_PAGE);
    };
  }
}

// Formatear precio
function price(p) {
  if (p === null || p === undefined || !Number.isFinite(p)) return 'No disponible';
  try { return new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN'}).format(Number(p)); } 
  catch { return 'No disponible'; }
}

// Renderizar carrito
function renderCart() {
  const rows = Object.entries(cart).filter(([k]) => products.some(p => p.id === k));
  const countEl = $('count'); const totalEl = $('total');
  
  if (countEl) countEl.textContent = rows.reduce((a, [,q]) => a + q, 0);
  if (totalEl) {
    const total = rows.reduce((a, [id, q]) => a + (products.find(p => p.id === id)?.precio * q || 0), 0);
    totalEl.textContent = total > 0 ? '$' + new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN'}).format(total) : 'Total por consultar';
  }
  
  // Habilitar botón de order si hay items
  const orderBtn = $('order-form') ? $('order-form').querySelector('button') : null;
  if (orderBtn) orderBtn.disabled = rows.length === 0;
}

// Añadir producto al carrito
function addToCart(id) {
  if (!products.some(p => p.id === id)) return;
  
  if (!cart[id]) cart[id] = 0;
  cart[id] = Math.min(99, cart[id] + 1);
  
  // Guardar en localStorage
  try {
    localStorage.setItem('diamond-scents-cart', JSON.stringify(cart));
  } catch (e) { /* Ignorar error de storage */ }
  
  renderCart();
  showToast('Añadido al carrito');
}

// Eliminar del carrito
function removeFromCart(id) {
  if (cart[id]) {
    delete cart[id];
    try { localStorage.setItem('diamond-scents-cart', JSON.stringify(cart)); } catch (e) {}
    renderCart();
  }
}

// Mostrar toast
function showToast(msg, dur=2000) {
  const old = document.querySelector('.diamond-toast'); if (old) old.remove();
  const t = document.createElement('div'); t.className='diamond-toast'; t.textContent=msg; document.body.appendChild(t);
  setTimeout(()=>t.classList.add('show'), 10);
  setTimeout(()=>{t.classList.remove('show'); setTimeout(()=>t.remove(),300)}, dur+100);
}

// Cargar carrito desde localStorage al iniciar
function loadCart() {
  try {
    const saved = localStorage.getItem('diamond-scents-cart');
    if (saved) {
      cart = JSON.parse(saved);
      // Validar que los IDs aún existen en products
      const valid = {};
      for (const [id, q] of Object.entries(cart)) {
        if (products.some(p => p.id === id)) valid[id] = q;
      }
      cart = valid;
    }
  } catch (e) { cart = {}; }
}

// Configurar event listeners
function setupEventListeners() {
  // Filtros
  ['search','brand-filter','gender-filter'].forEach(id => {
    const el = $(id); if (el) el.addEventListener(id === 'search' ? 'input' : 'change', () => {
      shownIndex = 0; renderProducts(0);
    });
  });
  
  // Botón "Ver más"
  const moreBtn = $('more'); if (moreBtn) {
    moreBtn.hidden = true;  // Oculto inicialmente, se muestra cuando hay más productos
    moreBtn.onclick = () => {
      const q = $('search') ? norm($$('search').value.trim()) : '';
      const brand = $('brand-filter') ? $('brand-filter').value : '';
      const gender = $('gender-filter') ? $('gender-filter').value : '';
      const dispFilter = $('disponibility-filter') ? $('disponibility-filter').value : '';
      
      let filtered = products.filter(p => {
        if (brand && brand !== '' && p.marca !== brand) return false;
        if (gender && gender !== 'Todos' && p.genero !== gender) return false;
        if (q && !norm([p.marca, p.nombre, ...(p.notas||[])].join(' ')).includes(q)) return false;
        if (dispFilter && dispFilter !== 'Todos') {
          if (dispFilter === 'available' && (p.disponible === false || p.disponible === null)) return false;
          if (dispFilter === 'unavailable' && (p.disponible !== false && p.disponible !== null)) return false;
        }
        return true;
      });
      
      const totalShown = shownIndex + PER_PAGE;
      if (totalShown < filtered.length) {
        renderProducts(shownIndex + PER_PAGE);
      }
    };
  }
  
  // Click en botones del documento (delegación)
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    
    // Ver ficha
    if (b.dataset.detail) {
      //placeholder - could show detail view
    }
    
    // Añadir al carrito
    if (b.dataset.add && products.some(p => p.id === b.dataset.add)) {
      addToCart(b.dataset.add);
    }
    
    // Cambiar cantidad
    if (b.dataset.change) {
      const id = b.dataset.id;
      const row = Object.entries(cart).find(([k]) => k === id);
      if (!row) return;
      const n = row[1] + Number(b.dataset.change);
      if (n <= 0) { delete cart[id]; }
      else { cart[id] = Math.min(99, n); }
      try { localStorage.setItem('diamond-scents-cart', JSON.stringify(cart)); } catch (e) {}
      renderCart();
    }
    
    // Cerrar modales
    if (b.dataset.close) {
      const el = $(b.dataset.close); if (el) el.close();
    }
  });
}

// Inicializar la aplicación
loadCart(); initApp();
