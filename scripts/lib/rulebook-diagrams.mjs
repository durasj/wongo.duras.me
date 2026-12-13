// The same projection and support-free orientations as the printed cards.
import { readFileSync } from 'node:fs';
import { cardPolygons } from './card-view.mjs';
import assert from 'node:assert/strict';
const read = path => JSON.parse(readFileSync(new URL('../../'+path,import.meta.url),'utf8'));
const catalogue = read('src/data/pieces.json');
const {pieces} = read('public/downloads/pieces/manifest.json');
const deck = read('src/data/dice-cards.json');
const card = deck.packs[0].cards.find(c => c.slot === 1 && c.difficulty === 'hard');
const challenge = read('src/data/puzzles.json').find(p => p.code === card.codes[5]);
assert.equal(challenge.code,'W3-H-033');
assert.deepEqual(challenge.pieceIds,[4,6,10,15]);
const icons = {};
for (const p of pieces) {
  const part = catalogue.find(i=>i.id===p.id);
  assert.deepEqual(p.cubes,part.cubes);
  const {minX,minY,w,h,shapes} = cardPolygons(p.printCubes);
  const dark = ['blue','red'].includes(part.color);
  const polygons = shapes.map(({points,shade})=>{
    const colour = [1,3,5].map(i=>Math.min(255, Math.round(parseInt(part.hex.slice(i,i+2),16)*shade)));
    const vertices = points.map(p=>p.join(',')).join(' ');
    return '<polygon points="'+vertices+'" fill="rgb('+colour.join(',')+')"/>';
  }).join('');
  icons[p.id] = '<svg aria-hidden="true" viewBox="'+[minX,minY,w,h].join(' ')+'" stroke="'+
    (dark?'#fff':'#29312f')+'" stroke-linejoin="round" stroke-width="'+(dark?1.5:1.1)+'">'+polygons+'</svg>';
}
// The printed footprint of W3-H-033 is a half turn from its database view.
// Rotate both layers as a unit. The table and card have +y pointing up.
const w=1+Math.max(...card.footprint.map(c=>c[0])), h=1+Math.max(...card.footprint.map(c=>c[1]));
const layers=[{},{}];
for(const {pieceId,cubes} of challenge.solution) for(const [x,y,z] of cubes) {
  const key = [w-1-x,h-1-y].join(',');
  assert.equal(layers[z][key],undefined);
  layers[z][key]=pieceId;
}
for(const layer of layers) assert.deepEqual(Object.keys(layer).sort(),card.footprint.map(c=>c.join(',')).sort());
console.log(JSON.stringify({icons,layers,w,h,code:challenge.code,ids:challenge.pieceIds,card:card.id}));
