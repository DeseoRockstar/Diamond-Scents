const vm=require('vm'),fs=require('fs'),assert=require('assert');
const els=new Map(),listeners={},opened=[];
function el(id){if(!els.has(id))els.set(id,{value:'',innerHTML:'',textContent:'',hidden:false,open:false,disabled:false,handlers:{},append(){},querySelectorAll(){return []},querySelector(){return this.button||(this.button={})},addEventListener(t,f){this.handlers[t]=f},showModal(){this.open=true},close(){this.open=false}});return els.get(id)}
const data=JSON.parse(fs.readFileSync('data/productos.json'));
const ctx={document:{getElementById:el,createElement(){return {}},addEventListener(t,f){listeners[t]=f}},localStorage:{getItem(){return null},setItem(){}},fetch:()=>Promise.resolve({ok:true,json:()=>Promise.resolve(data)}),window:{open(...args){opened.push(args)}},console,Intl};
vm.createContext(ctx);vm.runInContext(fs.readFileSync('app.js','utf8'),ctx);
setImmediate(()=>{
 assert.equal(el('result-count').textContent,'80 perfumes');
 el('brand-filter').value='Lattafa';el('brand-filter').handlers.change();assert.equal(el('result-count').textContent,'5 perfumes');
 el('gender-filter').value='Unisex';el('gender-filter').handlers.change();assert.equal(el('result-count').textContent,'3 perfumes');
 el('search').value='Khamrah';el('search').handlers.input();assert.equal(el('result-count').textContent,'2 perfumes');
 vm.runInContext('detail(products[0].id)',ctx);assert.ok(el('detail').open);el('detail').close();
 vm.runInContext('add(products[0].id); add(products[0].id)',ctx);assert.equal(el('count').textContent,2);
 el('customer').value='María López';el('order-form').handlers.submit({preventDefault(){}});
 const url=new URL(opened[0][0]);assert.equal(url.hostname,'wa.me');assert.equal(url.pathname,'/525566775699');
 const msg=url.searchParams.get('text');assert.ok(msg.includes('María López')&&msg.includes('2 × Dior Sauvage')&&msg.includes('Consultar precio'));
 console.log('Correcto: búsqueda, filtros, ficha, carrito y mensaje de WhatsApp.');
});
