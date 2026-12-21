const fs = require('fs');
const assert = require('assert');
const p = JSON.parse(fs.readFileSync('data/productos.json','utf8'));
assert.equal(p.length,80);
const brands = [...new Set(p.map(x=>x.marca))];
assert.equal(brands.length,16);
for(const b of brands) assert.equal(p.filter(x=>x.marca===b).length,5,b);
assert.equal(new Set(p.map(x=>x.id)).size,80);
for(const x of p) {
  for(const k of ['id','marca','nombre','genero','concentracion','notas','descripcion','imagen','fuente']) assert.ok(x[k],x.id+' '+k);
  assert.ok(['Femenino','Masculino','Unisex'].includes(x.genero));
  assert.ok(x.precio===null || Number.isFinite(x.precio));
  assert.match(x.fuente,/^https:\/\//);
  const img=fs.readFileSync(x.imagen);
  assert.equal(img.toString('ascii',0,4),'RIFF',x.imagen);
  assert.equal(img.toString('ascii',8,12),'WEBP',x.imagen);
}
for(const f of ['index.html','styles.css','app.js','CREDITOS.md','PENDIENTES.md',...['investigador','imagenes','frontend','revisor'].map(n=>'.opencode/agents/'+n+'.md')]) assert.ok(fs.existsSync(f),f);
console.log('Correcto: 80 productos, 16 marcas y 80 imágenes WebP.');
