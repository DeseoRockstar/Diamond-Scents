'use strict';
const $ = id => document.getElementById(id);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const storageKey = 'diamond-scents-cart-v1';
let products = [], cart = {}, limit = 12;
try { const saved = JSON.parse(localStorage.getItem(storageKey) || '{}'); if (saved && typeof saved === 'object' && !Array.isArray(saved)) cart = saved; } catch {}
function save() { try { localStorage.setItem(storageKey, JSON.stringify(cart)); } catch {} }
function product(id) { return products.find(p => p.id === id); }
function entries() { return Object.entries(cart).filter(([id,q]) => product(id) && Number.isInteger(q) && q > 0 && q <= 99); }
function price(p) { return Number.isFinite(p.precio) && p.precio >= 0 ? new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN'}).format(p.precio) : 'Consultar precio'; }
function picture(p) { return '<img loading="lazy" src="./'+esc(p.imagen)+'" alt="'+esc(p.marca+' '+p.nombre)+'">'; }
function render() {
  const q = norm($('search').value.trim()), brand = $('brand-filter').value, gender = $('gender-filter').value;
  const filtered = products.filter(p => (!brand || p.marca === brand) && (!gender || p.genero === gender) && (!q || norm([p.marca,p.nombre,...p.notas].join(' ')).includes(q)));
  $('result-count').textContent = filtered.length+' perfumes';
  $('products').innerHTML = filtered.slice(0,limit).map(p => '<article class="card"><button class="picture" data-detail="'+esc(p.id)+'" aria-label="Ver '+esc(p.nombre)+'">'+picture(p)+'</button><div class="card-info"><div class="tag">'+esc(p.marca)+'</div><h3>'+esc(p.nombre)+'</h3><div class="meta">'+esc(p.concentracion)+' · '+esc(p.genero)+'</div><div class="notes">'+esc(p.notas.join(' · '))+'</div><div class="meta">'+price(p)+'</div><div class="card-actions"><button class="subtle" data-detail="'+esc(p.id)+'">Ver ficha</button><button class="add" data-add="'+esc(p.id)+'">+ Carrito</button></div></div></article>').join('') || '<p class="empty">No encontramos perfumes con estos filtros.</p>';
  $('more').hidden = limit >= filtered.length;
  bindImages($('products'));
}
function bindImages(root) {
  root.querySelectorAll('img').forEach(img => img.addEventListener('error', () => {
    const ph = document.createElement('span'); ph.className='placeholder'; ph.textContent='Imagen pendiente'; img.replaceWith(ph);
  }, {once:true}));
}
function add(id) {
  if (!product(id)) return;
  cart[id] = Math.min(99,(entries().find(([key])=>key===id)?.[1] || 0)+1);
  save(); renderCart();
  if ($('detail').open) $('detail').close();
  if (!$('cart').open) $('cart').showModal();
}
function renderCart() {
  const rows = entries();
  $('count').textContent = rows.reduce((a,[,q])=>a+q,0);
  $('cart-items').innerHTML = rows.map(([id,q]) => {
    const p=product(id);
    return '<div class="cart-row"><div>'+esc(p.marca+' '+p.nombre)+'<small>'+price(p)+'</small></div><div class="qty"><button data-change="-1" data-id="'+esc(id)+'" aria-label="Reducir cantidad">−</button><span>'+q+'</span><button data-change="1" data-id="'+esc(id)+'" aria-label="Aumentar cantidad">+</button></div></div>';
  }).join('') || '<p class="meta">Tu carrito está vacío.</p>';
  const known = rows.filter(([id])=>Number.isFinite(product(id).precio));
  const sum = known.reduce((a,[id,q])=>a+product(id).precio*q,0);
  $('total').textContent = !known.length ? 'Total por consultar' : 'Subtotal '+price({precio:sum})+(known.length<rows.length?' · Hay precios por consultar':'');
  $('order-form').querySelector('button').disabled = !rows.length;
}
function detail(id) {
  const p=product(id); if(!p)return;
  $('detail-body').innerHTML=picture(p)+'<div class="tag">'+esc(p.marca)+'</div><h2>'+esc(p.nombre)+'</h2><p>'+esc(p.concentracion+' · '+p.genero)+' · '+esc(p.tamano || 'Tamaño por confirmar')+'</p><p>'+esc(p.descripcion)+'</p><p>Notas · '+esc(p.notas.join(', '))+'</p><p>'+price(p)+'</p><p><a href="'+esc(p.fuente)+'" target="_blank" rel="noopener">Consultar fuente ↗</a></p><button class="primary" data-add="'+esc(id)+'">Añadir al carrito</button>';
  bindImages($('detail-body')); $('detail').showModal();
}
document.addEventListener('click', e => {
  const b=e.target.closest('button'); if(!b)return;
  if(b.dataset.detail) detail(b.dataset.detail);
  if(b.dataset.add) add(b.dataset.add);
  if(b.dataset.close) $(b.dataset.close).close();
  if(b.dataset.change) {
    const id=b.dataset.id, row=entries().find(([k])=>k===id); if(!row)return;
    const n=row[1]+Number(b.dataset.change); if(n<=0)delete cart[id]; else cart[id]=Math.min(99,n);
    save();renderCart();
  }
});
$('cart-open').addEventListener('click',() => {renderCart();$('cart').showModal();});
['search','brand-filter','gender-filter'].forEach(id=>$(id).addEventListener(id==='search'?'input':'change',()=>{limit=12;render();}));
$('clear').addEventListener('click',()=>{$('search').value='';$('brand-filter').value='';$('gender-filter').value='';limit=12;render();});
$('more').addEventListener('click',()=>{limit+=12;render();});
$('order-form').addEventListener('submit',e=>{
  e.preventDefault();const rows=entries(), name=$('customer').value.trim();if(!rows.length || !name)return;
  const lines=['Hola, quiero hacer un pedido en Diamond Scents.','Cliente: '+name,''];
  let total=0, unknown=false;
  rows.forEach(([id,q])=>{const p=product(id);lines.push(q+' × '+p.marca+' '+p.nombre+' ('+p.concentracion+') — '+price(p));if(Number.isFinite(p.precio))total+=p.precio*q;else unknown=true;});
  lines.push('', 'Total: '+(unknown?(total?'Subtotal '+price({precio:total})+' + precios por consultar':'Consultar precio'):price({precio:total})));
  window.open('https://wa.me/525566775699?text='+encodeURIComponent(lines.join('\n')),'_blank','noopener');
});
fetch('./data/productos.json').then(r=>{if(!r.ok)throw Error();return r.json();}).then(data=>{
  products=data;
  [...new Set(products.map(p=>p.marca))].sort((a,b)=>a.localeCompare(b,'es')).forEach(b=>{const o=document.createElement('option');o.value=b;o.textContent=b;$('brand-filter').append(o);});
  render();renderCart();
}).catch(()=>{$('products').innerHTML='<p class="empty">No se pudo cargar el catálogo. Abre el sitio desde un servidor web.</p>';});
