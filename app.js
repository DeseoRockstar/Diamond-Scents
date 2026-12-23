'use strict';

// Utilidades
const $ = id => document.getElementById(id);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm = s => String(s).normalize('NFD').replace(/[\u0300-\u032f]/g,'').toLowerCase();
const storageKey = 'diamond-scents-cart-v1';

// Estado global
let products = [];
let cart = {};

// Inicializar y validar carrito desde localStorage
function initCart() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || '{}');
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
      // Validar: ids deben existir en products y cantidades deben ser enteros 1..99
      let valid = true;
      for (const [id, q] of Object.entries(saved)) {
        if (!products.some(p => p.id === id) || !Number.isInteger(q) || q < 1 || q > 99) {
          valid = false; break;
        }
      }
      if (valid) cart = saved;
      else cart = {};
    } else cart = {};
  } catch { cart = {}; }
}
initCart();

// Formatear precio: número o null → "No disponible"; número → MXN formateado
function price(p) {
  if (p === null || p === undefined || !Number.isFinite(p)) return 'No disponible';
  try { return new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN'}).format(Number(p)); } catch { return 'No disponible'; }
}

// Mostrar toast temporal
function showToast(message, duration = 2000) {
  // Remover toast anterior
  const old = document.querySelector('.diamond-toast');
  if (old) old.remove();
  const toast = document.createElement('div');
  toast.className = 'diamond-toast';
  toast.textContent = message;
  document.body.appendChild(toast);
  // Trigger entrada
  setTimeout(() => toast.classList.add('show'), 10);
  // Salir y remover
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 300);
  }, duration + 100);
}

// Animación bump del contador
function bumpCounter() {
  const count = $('count');
  if (!count) return;
  count.style.transform = 'scale(1.2)';
  count.style.transition = 'transform 0.3s ease';
  setTimeout(() => { count.style.transform = ''; count.style.transition = ''; }, 300);
}

// Ver si un producto está disponible
function isAvailable(id) {
  const p = products.find(p => p.id === id);
  return p ? p.disponible !== false : false;
}

// Renderizar productos (con límite y filtros)
function render(limitOverride) {
  const limit = limitOverride || 12;
  const q = norm($('search').value.trim());
  const brand = $('brand-filter').value;
  const gender = $('gender-filter').value;
  const disponibilidad = $('disponibility-filter') ? $('disponibility-filter').value : '';
  
  // Filtrar productos
  const filtered = products.filter(p => {
    if (brand && p.marca !== brand) return false;
    if (gender && p.genero !== gender) return false;
    if (q && !norm([p.marca, p.nombre, ...(p.notas||[])].join(' ')).includes(q)) return false;
    if (disponibilidad) {
      const disp = p.disponible;
      if (disponibilidad === 'available' && (disp === false || disp === null)) return false;
      if (disponibilidad === 'unavailable' && (disp !== false && disp !== null)) return false;
    }
    return true;
  });

  // Mostrar contador
  const resultCount = $('result-count');
  if (resultCount) resultCount.textContent = filtered.length + ' perfumes';
  
  // Mostrar mensaje si no hay productos
  const productsDiv = $('products');
  if (!productsDiv) return;
  
  // Mostrar mensaje si no hay resultados
  if (filtered.length === 0) {
    productsDiv.innerHTML = '<p class="empty">No encontramos perfumes con estos filtros.</p>';
    $('more').hidden = true;
    return;
  }
  
  // Renderizar productos con manejo de errores de imagen
  productsDiv.innerHTML = filtered.slice(0, limit).map(p => {
    // Determinar estado de disponibilidad
    const isAvailable = p.disponible !== false;
    const priceDisplay = isAvailable && Number.isFinite(p.precio) ? price(p.precio) : 'No disponible';
    
    // Construir clase de botón
    const btnClass = isAvailable ? 'add' : 'add-disabled';
    const btnAria = isAvailable ? '+ Carrito' : 'Sin disponibilidad';
    
    // Construir URL de imagen con fallback
    const imgSrc = p.imagen && p.imagen.startsWith('assets') 
      ? './' + p.imagen 
      : 'assets/img/placeholder.webp';
    const imgAlt = esc(p.marca + ' ' + p.nombre);
    const imgErrorClass = 'product-image';
    
    return `
      <article class="card" data-available="${isAvailable}">
        <button class="picture" data-detail="$(esc(p.id))" aria-label="Ver $(esc(p.nombre))">
          <img loading="lazy" class="$imgErrorClass" src="$imgSrc" alt="$imgAlt" 
                 onerror="this.style.display='none'; this.nextSibling.style.display='block'"
                 style="width:100%;height:100%;object-fit:contain;background:#25282e;">
          $(p.imagen ? '' : '<span class="placeholder" style="display:none">Sin imagen</span>')
        </button>
        <div class="card-info">
          <div class="tag">$(esc(p.marca))</div>
          <h3 title="$(esc(p.nombre))">$(esc(p.nombre))</h3>
          <div class="meta">$(esc(p.concentracion)) · $(esc(p.genero))</div>
          <div class="notes">$(esc(p.notas ? p.notas.join(' · ') : ''))</div>
          <div class="meta">$(priceDisplay)</div>
          <div class="card-actions">
            <button class="subtle" data-detail="$(esc(p.id))">Ver ficha</button>
            <button class="$btnClass" data-add="$(esc(p.id))" $(!isAvailable ? 'disabled' : '') aria-label="$btnAria">${
      isAvailable ? '+ Carrito' : 'Sin disponibilidad'
    }</button>
          </div>
        </div>
      </article>`
  }).join('') || '<p class="empty">No encontramos perfumes con estos filtros.</p>';
  $('more').hidden = limit >= filtered.length;
}
  const limit = limitOverride || 12;
  const q = norm($('search').value.trim());
  const brand = $('brand-filter').value;
  const gender = $('gender-filter').value;
  const disponibilidad = $('disponibility-filter') ? $('disponibility-filter').value : '';

  const filtered = products.filter(p => {
    // Filtro de marca
    if (brand && p.marca !== brand) return false;
    // Filtro de género
    if (gender && p.genero !== gender) return false;
    // Búsqueda en marca+nombre+notas
    if (q && !norm([p.marca, p.nombre, ...(p.notas||[])].join(' ')).includes(q)) return false;
    // Filtro de disponibilidad
    if (disponibilidad) {
      const disp = p.disponible;
      if (disponibilidad === 'available' && (disp === false || disp === null)) return false;
      if (disponibilidad === 'unavailable' && (disp !== false && disp !== null)) return false;
    }
    return true;
  });

  $('result-count').textContent = filtered.length + ' perfumes';
  $('products').innerHTML = filtered.slice(0, limit).map(p => {
    // No mostrar botón de comprar si no disponible
    const btnDisabled = p.disponible === false ? 'disabled' : '';
    const addClass = p.disponible === false ? 'add-disabled' : 'add';
    const addAria = p.disponible === false ? ' (no disponible)' : '';
    return `
      <article class="card">
        <button class="picture" data-detail="$(esc(p.id))" aria-label="Ver $(esc(p.nombre))">
          $(p.imagen ? '<img loading="lazy" src="./'+esc(p.imagen)+'" alt="'+esc(p.marca+' '+p.nombre)+'">' : '<span class="placeholder">Sin imagen</span>')
        </button>
        <div class="card-info">
          <div class="tag">$(esc(p.marca))</div>
          <h3>$(esc(p.nombre))</h3>
          <div class="meta">$(esc(p.concentracion)) · $(esc(p.genero))</div>
          <div class="notes">$(esc(p.notas ? p.notas.join(' · ') : ''))</div>
          <div class="meta">$${price(p.precio)}</div>
          <div class="card-actions">
            <button class="subtle" data-detail="$(esc(p.id))">Ver ficha$addAria</button>
            <button class="$(esc(addClass))" data-add="$(esc(p.id))"$btnDisabled aria-label="$addAria '$(esc(addClass === 'add' ? 'Añadir al carrito' : 'Producto no disponible')}'">${
      addClass === 'add' ? '+ Carrito' : 'Sin disponibilidad'
    }</button>
          </div>
        </div>
      </article>`
  }).join('') || '<p class="empty">No encontramos perfumes con estos filtros.</p>';
  $('more').hidden = limit >= filtered.length;
}

// Bind de event listeners de imágenes
function bindImages(root) {
  root.querySelectorAll('img').forEach(img => img.addEventListener('error', () => {
    const ph = document.createElement('span'); ph.className='placeholder'; ph.textContent='Imagen pendiente'; img.replaceWith(ph);
  }, {once:true}));
}

// Añadir al carrito
function add(id) {
  // Verificar disponibilidad
  if (!isAvailable(id)) {
    showToast('No disponible');
    return;
  }
  // Incrementar cantidad
  cart[id] = Math.min(99, (cart[id] || 0) + 1);
  save();
  renderCart();
  // Toast de éxito
  showToast('Añadido al carrito');
  // Bump contador
  bumpCounter();
  if ($('detail').open) $('detail').close();
  if (!$('cart').open) $('cart').showModal();
}

// Renderizar carrito
function renderCart() {
  // Filtrar productos no disponibles del carrito (quitarlos silenciosamente)
  const validIds = products.map(p => p.id);
  for (const id of Object.keys(cart)) {
    if (!validIds.includes(id)) {
      delete cart[id];
    }
  }

  const rows = Object.entries(cart).filter(([id, q]) => {
    const p = products.find(p => p.id === id);
    return p && Number.isInteger(q) && q > 0 && q <= 99;
  });

  // Contador total de unidades
  const totalUnits = rows.reduce((a, [,q]) => a + q, 0);
  $('count').textContent = totalUnits;
  bumpCounter(); // animación al actualizar contador

  // Zona de entrega seleccionada (radios/selector)
  const deliveryZone = $('delivery-zone') ? $('delivery-zone').value : null;

  // Calcular subtotales y total
  // Primero, determinar si aplica envío gratis
  let freeShipping = false;
  let zoneForFree = '';
  if (deliveryZone === 'cdmx') {
    freeShipping = totalUnits >= 2;
    zoneForFree = 'CDMX';
  } else if (deliveryZone === 'resto') {
    freeShipping = totalUnits >= 5;
    zoneForFree = 'Resto del país';
  }

  // Subtotales por producto (solo precios numéricos)
  const knownRows = rows.filter(([id, q]) => {
    const p = products.find(p => p.id === id);
    return p && Number.isFinite(p.precio);
  });
  const sum = knownRows.reduce((a, [id, q]) => {
    const p = products.find(p => p.id === id);
    return a + (p ? p.precio * q : 0);
  }, 0);

  // Mostrar total
  const totalDisplay = knownRows.length > 0
    ? '$' + new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN'}).format(sum)
    : 'Total por consultar';

  $('total').textContent = totalDisplay;

  // Barra de progreso de envío gratis
  const progressText = document.getElementById('shipping-progress');
  if (progressText) {
    if (deliveryZone) {
      const needed = deliveryZone === 'cdmx' ? 2 - totalUnits : 5 - totalUnits;
      if (needed <= 0) {
        // Ya aplica envío gratis
        progressText.textContent = 'ENVÍO GRATIS';
        progressText.style.display = 'block';
        // Resaltar badge
        const badge = document.querySelector('.shipping-badge');
        if (badge) badge.style.display = 'inline-block';
      } else {
        // Faltan N
        progressText.textContent = `Te faltan ${needed > 1 ? needed : '1'} perfume${needed > 1 ? 's' : ''} para envío gratis en ${deliveryZone === 'cdmx' ? 'CDMX' : 'Resto del país'}`;
        progressText.style.display = 'block';
        const badge = document.querySelector('.shipping-badge');
        if (badge) badge.style.display = 'none';
      }
    } else {
      progressText.style.display = 'none';
      const badge = document.querySelector('.shipping-badge');
      if (badge) badge.style.display = 'none';
    }
  }

  // Líneas del carrito
  const cartItems = $('cart-items');
  if (rows.length === 0) {
    cartItems.innerHTML = '<p class="meta">Tu carrito está vacío.</p>';
  } else {
    cartItems.innerHTML = rows.map(([id, q]) => {
      const p = products.find(p => p.id === id);
      if (!p) return '';
      const unitPriceDisplay = price(p.precio);
      const subtotal = p.precio * q;
      return `
        <div class="cart-row">
          <div>
            <img src="./${esc(p.imagen)}" alt="$(esc(p.marca) + ' ' + esc(p.nombre))" style="width:56px;height:56px;object-fit:contain;margin-right:8px;">
            $(esc(p.marca) + ' ' + esc(p.nombre))
          </div>
          <div class="qty">
            <button data-change="-1" data-id="$(esc(id))" $(q <= 1 ? 'disabled' : '') aria-label="Reducir cantidad">−</button>
            <span>$(q)</span>
            <button data-change="1" data-id="$(esc(id))" aria-label="Aumentar cantidad">+</button>
          </div>
          <small>$(unitPriceDisplay)</small>
          <span>Subtotal: $${subtotal}</span>
          <button data-remove="$(esc(id))" style="margin-left:8px; font-size:10px; color:#ff5f57;" aria-label="Eliminar">×</button>
        </div>`;
    }).join('');
  }

  // Botón finalizar pedido disabled
  const orderBtn = $('order-form').querySelector('button');
  if (orderBtn) {
    const canSubmit = totalUnits > 0 && $('customer') && !!( $('customer').value.trim() || deliveryZone );
    orderBtn.disabled = !canSubmit;
  }

  // Aviso de precios tentativos
  const tentativeNote = $('tentative-note');
  if (tentativeNote) {
    if (knownRows.length > 0 || totalUnits > 0) {
      tentativeNote.style.display = 'block';
    } else {
      tentativeNote.style.display = 'none';
    }
  }
}

// Event listeners globales
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if(!b)return;

  if(b.dataset.detail) detail(b.dataset.detail);
  if(b.dataset.add) add(b.dataset.add);
  if(b.dataset.close) $(b.dataset.close).close();
  if(b.dataset.change) {
    const id=b.dataset.id, row=Object.entries(cart).find(([k])=>k===id); if(!row)return;
    const n=row[1]+Number(b.dataset.change); if(n<=0)delete cart[id]; else cart[id]=Math.min(99,n);
    save();renderCart();
  }
  if(b.dataset.remove) {
    delete cart[b.dataset.remove];
    save();renderCart();
  }
});

$('cart-open').addEventListener('click',() => {renderCart();$('cart').showModal();});

// Filtros: search, brand, gender, disponibilidad
['search','brand-filter','gender-filter'].forEach(id=>$(id).addEventListener(id==='search'?'input':'change',()=>{initCart();render();}));

// Disponibilidad filter change
if ($('disponibility-filter')) {
  $('disponibility-filter').addEventListener('change',()=>{initCart();render();});
}

// Limpiar filtros
if ($('clear')) {
  $('clear').addEventListener('click',()=>{$('search').value='';$('brand-filter').value='';$('gender-filter').value='';const availFilter = $('disponibility-filter'); if(availFilter) availFilter.value='';initCart();render();});
}

// Cargar productos
fetch('./data/productos.json').then(r=>{if(!r.ok)throw Error();return r.json();}).then(data=>{
  products=data;
  // Generar opciones de marca
  const brands = [...new Set(products.map(p=>p.marca))].sort((a,b)=>a.localeCompare(b,'es'));
  const brandFilter = $('brand-filter');
  if (brandFilter) {
    brands.forEach(b=>{
      const o=document.createElement('option'); o.value=b; o.textContent=b; brandFilter.append(o);
    });
  }
  // Generar opciones de género
  const genderFilter = $('gender-filter');
  if (genderFilter) {
    ['Todos','Femenino','Masculino','Unisex'].forEach(g=>{
      const o=document.createElement('option'); o.value=g; o.textContent=g; genderFilter.append(o);
    });
  }
  // Generar opciones de disponibilidad
  const dispFilter = $('disponibility-filter');
  if (dispFilter) {
    ['Todos','Disponible','No disponible','Sin precio'].forEach(g=>{
      const o=document.createElement('option'); o.value=g; o.textContent=g; dispFilter.append(o);
    });
  }
  initCart();
  render();
}).catch(()=>{$('products').innerHTML="<p class='empty'>No se pudo cargar el catálogo. Abre el sitio desde un servidor web.</p>"});

// Vista rápida
function detail(id) {
  const p=product(id); if(!p)return;
  // Filtrar notas y descripción si están vacías
  const notesHtml = p.notes && p.notes.length > 0 ? 'Notas · ' + esc(p.notes.join(', ')) : '';
  const disponibilidadHtml = p.disponible === false ? '<p class="unavailable">No disponible</p>' : '';
  $('detail-body').innerHTML=
    '<img loading="lazy" src="./'+esc(p.imagen)+'" alt="'+esc(p.marca+' '+p.nombre)+'" style="width:100%;height:240px;object-fit:contain;background:#25282e;border-radius:4px;">'+
    '<div class="tag">'+esc(p.marca)+'</div>'+
    '<h2>'+esc(p.nombre)+'</h2>'+
    '<p>'+esc(p.concentracion+' · '+p.genero)+' · '+(p.tamanoMl ? p.tamanoMl+' ml' : 'Tamaño por confirmar')+'</p>'+
    '<p>'+esc(p.descripcion)+'</p>'+
    '<p>'+notesHtml+'</p>'+
    '<p>'+price(p.precio)+disponibilidadHtml+'</p>'+
    (p.disponible !== false ? '<button class="primary" data-add="'+esc(id)+'">Añadir al carrito</button>' : '<span class="disabled">No disponible</span>')+
    bindImages($('detail-body')); $('detail').showModal();
}

// Función producto helper
function product(id) { return products.find(p => p.id === id); }

// Submit formulario pedido
$('order-form').addEventListener('submit',e=>{
  e.preventDefault();
  const rows = Object.entries(cart).filter(([id,q]) => products.some(p => p.id === id) && Number.isInteger(q) && q > 0 && q <= 99);
  const name=$('customer').value.trim();
  const deliveryZone = $('delivery-zone') ? $('delivery-zone').value : null;

  // Validaciones
  if(!rows.length) { showToast('Carrito vacío'); $('customer').focus(); return; }
  if(!name) { showToast('Nombre obligatorio'); $('customer').focus(); return; }
  if(!deliveryZone) { showToast('Selecciona zona de entrega'); return; }

  // Construir mensaje WhatsApp
  const lines = ['Hola', 'Cliente: ' + name, 'Zona de entrega: ' + (deliveryZone === 'cdmx' ? 'CDMX' : 'Resto del país'), ''];
  let total = 0;
  const deliveryLabel = deliveryZone === 'cdmx' ? 'CDMX' : 'Resto del país';

  rows.forEach(([id,q])=>{
    const p=product(id);
    if(!p) return;
    // Línea de producto: cantidad × marca nombre (concentración, tamaño) — precio unitario MXN — subtotal MXN
    const unitDisplay = price(p.precio);
    const subtotal = p.precio * q;
    lines.push(q + ' × ' + p.marca + ' ' + p.nombre + ' (' + p.concentracion + ', ' + (p.tamanoMl || 'Tamaño por confirmar') + ') — ' + unitDisplay + ' MXN — ' + subtotal + ' MXN');
    if(Number.isFinite(p.precio)) total += p.precio*q;
  });

  const formattedTotal = '$' + new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN'}).format(total);

  lines.push('', 'Total: ' + formattedTotal);

  // Estado de envío gratis
  let shippingStatus = '';
  if (deliveryZone === 'cdmx' && totalUnits >= 2) shippingStatus = 'Envío gratis: sí';
  else if (deliveryZone === 'resto' && totalUnits >= 5) shippingStatus = 'Envío gratis: sí';
  else shippingStatus = 'Envío: por cotizar';

  // Agregar regla de envío gratis si aplica
  if ((deliveryZone === 'cdmx' && totalUnits >= 2) || (deliveryZone === 'resto' && totalUnits >= 5)) {
    lines.push('', '2+ perfumes ' + deliveryLabel + ' = envío gratis');
  }

  // Aviso de precios tentativos
  lines.push('', 'Los precios mostrados son tentativos y pueden bajar según la cantidad y el producto. ¡Pregunta por tu descuento!');

  // Mensaje codificado
  const url = 'https://wa.me/525566775699?text=' + encodeURIComponent(lines.join('\n'));
  window.open(url, '_blank', 'noopener');
});

// Helper global para totalUnits (usado en renderCart)
let totalUnits = 0;

// Actualizar totalUnits cuando el carrito cambia (lazy)
function updateTotalUnits() {
  totalUnits = 0;
  for (const q of Object.values(cart)) { if(Number.isInteger(q) && q > 0 && q <= 99) totalUnits += q; }
}