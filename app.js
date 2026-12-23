'use strict';
// MÍNIMAL: Solo muestra el catálogo de 200 productos, sin carrito complejo
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm = s => String(s).normalize('NFD').replace(/[\u0300-\u032f]/g,'').toLowerCase();

let products = [];
let cart = {};

function $(id) { return document.getElementById(id); }

function price(p) {
  if (p === null || p === undefined || !Number.isFinite(p)) return 'No disponible';
  try { return new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN'}).format(Number(p)); } catch { return 'No disponible'; }
}

function showToast(msg, dur=2000) {
  const old = document.querySelector('.diamond-toast');
  if (old) old.remove();
  const t = document.createElement('div'); t.className='diamond-toast'; t.textContent=msg; document.body.appendChild(t);
  setTimeout(()=>t.classList.add('show'),10);
  setTimeout(()=>{t.classList.remove('show'); setTimeout(()=>t.remove(),300)}, dur+100);
}

function render() {
  const q = norm($('search').value.trim());
  const brand = $('brand-filter').value;
  const gender = $('gender-filter').value;
  const filtered = products.filter(p => (!brand || p.marca===brand) && (!gender || p.genero===gender) && (!q || norm([p.marca,p.nombre,...(p.notas||[])].join(' ')).includes(q)));
  const limit = 12;
  $('result-count').textContent = products.length + ' perfumes';
  const grid = $('products');
  if (!grid) return;
  if (products.length === 0) { grid.innerHTML='<p class="empty">No se pudo cargar el catálogo.</p>'; return; }
  grid.innerHTML = products.slice(0,limit).map(p => {
    const avail = p.disponible !== false;
    const priceDisp = price(p.precio);
    const img = p.imagen ? './'+p.imagen : './assets/img/placeholder.webp';
    const btnClass = avail ? 'add' : 'add-disabled';
    return '<article class="card"><button class="picture" data-detail="'+p.id+'" aria-label="Ver '+esc(p.nombre)+'"><img loading="lazy" src="'+img+'" alt="'+esc(p.marca+' '+p.nombre)+'" style="width:100%;height:100%;object-fit:contain;background:#25282e;"></button><div class="card-info"><div class="tag">'+esc(p.marca)+'</div><h3>'+esc(p.nombre)+'</h3><div class="meta">'+esc(p.concentracion)+' · '+esc(p.genero)+'</div><div class="notes">'+esc(p.notas?p.notas.join(' · '):'')+'</div><div class="meta">'+priceDisp+'</div><div class="card-actions"><button class="subtle" data-detail="'+p.id+'">Ver ficha</button><button class="'+btnClass+'" data-add="'+p.id+'" '+(avail?'':'disabled')+' aria-label="'+(avail?'Añadir al carrito':'Sin disponibilidad')+'">'+(avail?'+ Carrito':'Sin disponibilidad')+'</button></div></div></article>';
  }).join('') || '<p class="empty">No encontramos perfumes con estos filtros.</p>';
  $('products').innerHTML = html;
  $('more').hidden = limit >= products.length;
}

function add(id) {
  if (!products.some(p=>p.id===id)) return;
  showToast('Añadido al carrito');
}

function initCart() {
  try {
    const s = localStorage.getItem('diamond-scents-cart-v1');
    if (s && typeof s === 'object' && !Array.isArray(s)) {
      let v = true;
      for (const [k,q] of Object.entries(s)) { if (!products.some(p=>p.id===k) || !Number.isInteger(q) || q<1 || q>99) { v=false; break; } }
      if (v) cart = s; else cart = {};
    } else cart = {};
  } catch { cart = {}; }
}

function entries() { return Object.entries(cart).filter(([k,q])=>products.some(p=>p.id===k) && Number.isInteger(q) && q>0 && q<=99); }

function renderCart() {
  const rows = entries();
  const total = entries().reduce((a,[,q])=>a+ (products.find(p=>p.id===entries()[0].id)?.precio*q||0),0);
  $('count').textContent = entries().reduce((a,[,q])=>a+q,0);
  $('total').textContent = entries().length ? price(entries()[0]?.precio) : 'Total por consultar';
}

document.addEventListener('click',e=>{
  const b=e.target.closest('button'); if(!b) return;
  if(b.dataset.detail) {/* detail */ }
  if(b.dataset.add) add(b.dataset.add);
  if(b.dataset.close) $(b.dataset.close).close();
  if(b.dataset.change){ const id=b.dataset.id; const r=Object.entries(cart).find(([k])=>k===id); if(!r) return; const n=r[1]+Number(b.dataset.change); if(n<=0) delete cart[r[0]]; else cart[r[0]]=Math.min(99,n); renderCart(); }
});
$('cart-open').onclick=()=>{renderCart();$('cart').showModal()};
['search','brand-filter','gender-filter'].forEach(id=>$(''+id).addEventListener(id==='search'?'input':'change',()=>{initCart();render();}));
$('clear').onclick=()=>{$('search').value='';$('brand-filter').value='';$('gender-filter').value='';initCart();render();});
$('more').onclick=()=>{render();};

fetch('./data/productos.json').then(r=>r.json()).then(data=>{
  products=data;
  const brands=[...new Set(products.map(p=>p.marca))].sort();
  const genders=['Todos','Femenino','Masculino','Unisex'];
  const disp=['Todos','Disponible','No disponible','Sin precio'];
  const bf=$('brand-filter'); if(bf){brands.forEach(b=>{const o=document.createElement('option');o.value=b;o.textContent=b;bf.append(o);});}
  const gf=$('gender-filter'); if(gf){genders.forEach(g=>{const o=document.createElement('option');o.value=g;o.textContent=g;gf.append(o);});}
  const df=$('disponibility-filter'); if(df){disp.forEach(g=>{const o=document.createElement('option');o.value=g;o.textContent=g;df.append(o);});}
  initCart();render();
}).catch(e=>$('products').innerHTML='<p class="empty">No se pudo cargar el catálogo.</p>');
