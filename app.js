'use strict';
// MÍNIMAL: Catálogo 200 productos, sin conflictos de comillas ni $
// Solo carga productos y muestra el catálogo

// Elementos del DOM
function $(id) { return document.getElementById(id); }
function esc(s) { 
  s = s ?? ''; 
  return s.replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
}
function norm(s) { 
  return String(s).normalize('NFD').replace(/[\u0300-\u032f]/g,'').toLowerCase(); 
}

// Estado
let products = [];
let cart = {};

// Formatear precio
function price(p) {
  if (p === null || p === undefined || !Number.isFinite(p)) return 'No disponible';
  try { return new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN'}).format(Number(p)); } 
  catch { return 'No disponible'; }
}

// Cargar productos desde JSON
function loadProducts() {
  fetch('./data/productos.json')
    .then(r => r.ok ? r.json() : Promise.reject())
    .then(data => {
      products = data;
      // Generar filtros
      const brands = [...new Set(data.map(p => p.marca))].sort();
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
      render();
    })
    .catch(e => {
      $('result-count').textContent = 'Error al cargar';
      $('products').innerHTML = '<p class="empty">No se pudo cargar el catálogo. <a href="https://deseorockstar.github.io/Diamond-Scents/" target="_blank">Ver sitio</a></p>';
    });
}

// Renderizar productos
function render() {
  const q = norm($('search').value.trim());
  const brand = $('brand-filter').value;
  const gender = $('gender-filter').value;
  const dispFilter = $('disponibility-filter') ? $('disponibility-filter').value : '';
  
  // Filtrar productos
  let filtered = products.filter(p => {
    if (brand && p.marca !== brand) return false;
    if (gender && p.genero !== gender) return false;
    if (q && !norm([p.marca, p.nombre, ...(p.notas||[])].join(' ')).includes(q)) return false;
    if (dispFilter) {
      if (dispFilter === 'available' && (p.disponible === false || p.disponible === null)) return false;
      if (dispFilter === 'unavailable' && (p.disponible !== false && p.disponible !== null)) return false;
    }
    return true;
  });
  
  // Mostrar contador
  const countDiv = $('result-count');
  if (countDiv) countDiv.textContent = filtered.length + ' perfumes';
  
  // Renderizar tarjetas
  const grid = $('products');
  if (!grid) return;
  
  if (filtered.length === 0) {
    grid.innerHTML = '<p class="empty">No encontramos perfumes con estos filtros.</p>';
    $('more').hidden = true;
    return;
  }
  
  grid.innerHTML = filtered.slice(0, 12).map(p => {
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
  
  $('more').hidden = 12 >= filtered.length;
}

// Eventos
document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  
  if (b.dataset.detail) {
    // Ver ficha - placeholder
    // detail(b.dataset.detail);
  }
  
  if (b.dataset.add && products.some(p => p.id === b.dataset.add)) {
    // Añadir al carrito
    const id = b.dataset.add;
    if (!cart[id]) cart[id] = 0;
    cart[id] = Math.min(99, cart[id] + 1);
    renderCart();
  }
  
  if (b.dataset.close) {
    const el = $(b.dataset.close);
    if (el) el.close();
  }
  
  if (b.dataset.change) {
    const id = b.dataset.id;
    const row = Object.entries(cart).find(([k]) => k === id);
    if (!row) return;
    const n = row[1] + Number(b.dataset.change);
    if (n <= 0) { delete cart[id]; }
    else { cart[id] = Math.min(99, n); }
    renderCart();
  }
});

// Filtros
['search','brand-filter','gender-filter'].forEach(id => {
  const el = $(id);
  if (el) el.addEventListener(id === 'search' ? 'input' : 'change', () => { render(); });
});

// Más productos
$('more').onclick = () => { render(); };

// Carrito
function renderCart() {
  const rows = Object.entries(cart).filter(([k]) => products.some(p => p.id === k));
  const countEl = $('count');
  const totalEl = $('total');
  
  if (countEl) countEl.textContent = rows.reduce((a, [,q]) => a + q, 0);
  if (totalEl) {
    const total = rows.reduce((a, [id, q]) => a + (products.find(p => p.id === id)?.precio * q || 0), 0);
    totalEl.textContent = total > 0 ? '$' + new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN'}).format(total) : 'Total por consultar';
  }
}

// Inicializar
loadProducts();
