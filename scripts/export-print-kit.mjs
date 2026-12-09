// Deterministic print assets: 20 mm Bambu plates and eight-up A6 duplex puzzle cards.
// Geometry data derives from ps78/Ubongo; see LICENSE and docs/PIECES.md.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { cardPolygons } from './lib/card-view.mjs';
import path from 'node:path';
import { stock, duplexPages, cardWidth, cardHeight, cardsPerPage, marksSvg, sheetGeometry } from './lib/press-sheet.mjs';
import { centeredLayout, projectionGap } from './lib/plate-layout.mjs';
import { fileURLToPath } from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const printConfig=JSON.parse(await readFile(path.join(root,'src/data/print.json'),'utf8'));
const dice=JSON.parse(await readFile(path.join(root,'src/data/dice-cards.json'),'utf8'));
const unit=printConfig.unitMm;
if(unit!==20)throw Error('Update the physical layout and revalidate before changing the 20 mm print format.');
const pieces=JSON.parse(await readFile(path.join(root,'src/data/pieces.json'),'utf8'));
const puzzles=JSON.parse(await readFile(path.join(root,'src/data/puzzles.json'),'utf8'));
const manifest=JSON.parse(await readFile(path.join(root,'public/downloads/pieces/manifest.json'),'utf8'));
if(manifest.unitMm!==unit)throw Error('Regenerate piece meshes first.');
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const get=id=>pieces.find(p=>p.id===id);
function utf8(s){const out=[];for(const ch of s){const c=ch.codePointAt(0);if(c<128)out.push(c);else if(c<2048)out.push(192|(c>>6),128|(c&63));else if(c<65536)out.push(224|(c>>12),128|((c>>6)&63),128|(c&63));else out.push(240|(c>>18),128|((c>>12)&63),128|((c>>6)&63),128|(c&63));}return new Uint8Array(out);}
function zip(input){const parts=[],central=[];let offset=0;const put=(a,n,v,size)=>{for(let k=0;k<size;k++)a[n+k]=(v>>>(k*8))&255;};function crc(data){let x=0xffffffff;for(const b of data){x^=b;for(let k=0;k<8;k++)x=(x>>>1)^((x&1)?0xedb88320:0);}return (x^0xffffffff)>>>0;}for(const [n,s] of input){const name=utf8(n),data=typeof s==="string"?utf8(s):s,c=crc(data),a=new Uint8Array(30),b=new Uint8Array(46);put(a,0,0x04034b50,4);put(a,4,20,2);put(a,12,33,2);put(a,14,c,4);put(a,18,data.length,4);put(a,22,data.length,4);put(a,26,name.length,2);parts.push(a,name,data);put(b,0,0x02014b50,4);put(b,4,20,2);put(b,6,20,2);put(b,14,33,2);put(b,16,c,4);put(b,20,data.length,4);put(b,24,data.length,4);put(b,28,name.length,2);put(b,42,offset,4);central.push(b,name);offset+=30+name.length+data.length;}const len=central.reduce((n,a)=>n+a.length,0),end=new Uint8Array(22);put(end,0,0x06054b50,4);put(end,8,input.length,2);put(end,10,input.length,2);put(end,12,len,4);put(end,16,offset,4);const all=[...parts,...central,end],out=new Uint8Array(offset+len+22);let p=0;for(const a of all){out.set(a,p);p+=a.length;}return out;}
const write=async(relative,data)=>{await mkdir(path.dirname(path.join(root,relative)),{recursive:true});await writeFile(path.join(root,relative),data);};
const profilesRoot=path.join(root,'scripts/bambu-profiles');
async function resolve(kind,name){const d=JSON.parse(await readFile(path.join(profilesRoot,kind,name+'.json'),'utf8'));let out=d.inherits?await resolve(kind,d.inherits):{};for(const n of d.include??[])Object.assign(out,await resolve(kind,n));return {...out,...d};}
const machine=await resolve('machine','Bambu Lab P1S 0.4 nozzle'),process=await resolve('process','0.12mm Fine @BBL X1C'),filament=await resolve('filament','Generic PLA');
Object.assign(process,{layer_height:'0.1',initial_layer_print_height:'0.1',wall_loops:'3',sparse_infill_density:printConfig.infillPercent+'%',sparse_infill_pattern:printConfig.infillPattern,top_shell_layers:'8',bottom_shell_layers:'8',top_shell_thickness:'0.8',bottom_shell_thickness:'0.8',enable_support:'0',brim_type:'no_brim',brim_width:'0',enable_prime_tower:'0',print_sequence:'by layer',outer_wall_speed:['80'],inner_wall_speed:['150'],sparse_infill_speed:['180'],internal_solid_infill_speed:['150'],top_surface_speed:['80'],initial_layer_speed:['30'],initial_layer_infill_speed:['40'],support_top_z_distance:'0.1',support_bottom_z_distance:'0.1',print_settings_id:'Wongo 20mm - 0.10mm - 3 walls - '+printConfig.infillPercent+'% '+printConfig.infillPattern});
Object.assign(filament,{filament_max_volumetric_speed:['8'],additional_cooling_fan_speed:['0'],filament_vendor:['Flashforge'],filament_type:['PLA'],filament_density:['1.24'],nozzle_temperature:['220'],nozzle_temperature_initial_layer:['220'],textured_plate_temp:['55'],textured_plate_temp_initial_layer:['55']});
const excluded=new Set(['type','name','inherits','from','setting_id','instantiation','description','include','compatible_printers','compatible_printers_condition','filament_id']);
const colours=['yellow','blue','red','green'],plateList=[],kitEntries=[];
for(let ci=0;ci<colours.length;ci++){
 const color=colours[ci],group=manifest.pieces.filter(p=>p.color===color),instances=group.flatMap(p=>Array.from({length:p.quantity4},(_,i)=>({p,copy:i+1}))),records=[],resources=[],build=[],objects=[],models=[];
 const layout=centeredLayout(instances.map(({p},id)=>({id,width:p.dimensionsMm[0],depth:p.dimensionsMm[1],cells:p.printCubes,unit})),{gap:printConfig.plateGapMm,maxSpan:printConfig.plateMaxSpanMm});
 for(let i=0;i<instances.length;i++){
  const {p,copy}=instances[i],stl=await readFile(path.join(root,'public/downloads/pieces',p.filename),'utf8');
  let vertices=[...stl.matchAll(/vertex\s+([\d.e+-]+)\s+([\d.e+-]+)\s+([\d.e+-]+)/g)].map(m=>m.slice(1).map(Number));
  let [w,d,h]=p.dimensionsMm;const placement=layout[i];for(let turn=0;turn<placement.rotation;turn++){vertices=vertices.map(([x,y,z])=>[Number((d-y).toFixed(8)),x,z]);[w,d]=[d,w];}
  const {x,y}=placement;
  if(x<28-1e-6||y<28-1e-6||x+w>228+1e-6||y+d>228+1e-6)throw Error('Piece does not fit safe bed layout');
  const unique=[],indices=new Map(),tri=[];
  for(let j=0;j<vertices.length;j+=3){const ids=vertices.slice(j,j+3).map(v=>{const k=v.join(',');if(!indices.has(k)){indices.set(k,unique.length);unique.push(v);}return indices.get(k);});tri.push(ids);}
  const mid=2*i+1,oid=mid+1,name='Wongo '+String(p.id).padStart(2,'0')+' - '+p.name+' - copy '+copy;
  resources.push('<object id="'+mid+'" type="model" name="'+esc(name)+'"><mesh><vertices>'+unique.map(([a,b,c])=>'<vertex x="'+a+'" y="'+b+'" z="'+c+'"/>').join('')+'</vertices><triangles>'+tri.map(([a,b,c])=>'<triangle v1="'+a+'" v2="'+b+'" v3="'+c+'"/>').join('')+'</triangles></mesh></object><object id="'+oid+'" type="model" name="'+esc(name)+'"><components><component objectid="'+mid+'"/></components></object>');
  build.push('<item objectid="'+oid+'" transform="1 0 0 0 1 0 0 0 1 '+x+' '+y+' 0" printable="1"/>');
  objects.push('<object id="'+oid+'"><metadata key="name" value="'+esc(name)+'"/><metadata key="extruder" value="1"/><part id="'+mid+'" subtype="normal_part"><metadata key="name" value="'+esc(name)+'"/><metadata key="matrix" value="1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1"/></part></object>');
  models.push('<model_instance><metadata key="object_id" value="'+oid+'"/><metadata key="instance_id" value="0"/><metadata key="identify_id" value="'+(i+1)+'"/></model_instance>');
  records.push({pieceId:p.id,copy,x,y,width:w,depth:d,height:h,rotation:placement.rotation,projection:placement.cells});
 }
 for(let i=0;i<records.length;i++)for(let j=i+1;j<records.length;j++){const a=records[i],b=records[j],sep=projectionGap({...a,cells:a.projection},{...b,cells:b.projection});if(sep<printConfig.plateGapMm-1e-5)throw Error('Plate gap too small');}
 const cfg={};for(const d of [machine,process,filament])for(const [k,v] of Object.entries(d))if(!excluded.has(k))cfg[k]=v;
 Object.assign(cfg,{printer_settings_id:'Bambu Lab P1S 0.4 nozzle',printer_model:'Bambu Lab P1S',printer_variant:'0.4',filament_settings_id:['Wongo Flashforge Matte '+group[0].filament+' - starting profile'],filament_colour:[group[0].hex.toUpperCase()],filament_ids:['GFL99'],curr_bed_type:'Textured PEI Plate',filament_is_support:['0']});
 const data=zip([
 ['[Content_Types].xml','<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/><Default Extension="config" ContentType="application/octet-stream"/></Types>'],
 ['_rels/.rels','<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>'],
 ['3D/3dmodel.model','<?xml version="1.0" encoding="UTF-8"?><model xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" unit="millimeter" xml:lang="en-US"><metadata name="Application">BambuStudio-02.08.02.61</metadata><metadata name="BambuStudio:3mfVersion">1</metadata><metadata name="Title">Wongo 20mm - '+esc(group[0].filament)+'</metadata><resources>'+resources.join('')+'</resources><build>'+build.join('')+'</build></model>'],
 ['Metadata/model_settings.config','<?xml version="1.0"?><config>'+objects.join('')+'<plate><metadata key="plater_id" value="1"/><metadata key="plater_name" value="'+esc(group[0].filament)+'"/><metadata key="locked" value="false"/><metadata key="bed_type" value="Textured PEI Plate"/><metadata key="print_sequence" value="by layer"/>'+models.join('')+'</plate></config>'],
 ['Metadata/project_settings.config',JSON.stringify(cfg,null,2)]
 ]);
 const filename=String(ci+1).padStart(2,'0')+'-'+color+'-20mm-P1S.3mf';
 await write('public/downloads/bambu/'+filename,data);kitEntries.push(['Plates/'+filename,data]);plateList.push({file:filename,color:group[0].filament,count:instances.length,objects:records});
}
const estimates=JSON.parse(await readFile(path.join(root,'docs/print-estimates.json'),'utf8'));
const readme='WONGO / BAMBU P1S / 20 mm\n\nOpen each Plates/*.3mf as a PROJECT in Bambu Studio, not as geometry only.\nConfirm P1S, 0.4 mm nozzle, build plate and matching Flashforge PLA Matte spool.\nSlice and preview before printing. Projects are editable and contain no G-code.\nPrint each colour once for 40 pieces (2-4 players); twice for 80 (5-8 players).\n\n0.10 mm layers including first layer; 3 walls; '+printConfig.infillPercent+'% gyroid; 0.8 mm top/bottom.\nNo supports, brim or prime tower; by-layer printing; at least 6 mm between actual projected shapes, including upper layers. Four XY rotations let pieces nest into unused footprint space. All objects form one compact centered group, inside the central 200 x 200 mm region.\nTextured PEI starting profile: nozzle 220 C, bed 55 C, volumetric cap 8 mm3/s.\nThe filament settings derive from Generic PLA and are not physically calibrated.\nUse your calibrated filament profile if available. Print a small sample first.\nEach 20 mm voxel has a 0.5 mm 45-degree chamfer, with shallow visible seam grooves. Lattice pitch and shape IDs are unchanged. Only yellow Gate #04 has 0.15 mm relief per inner slot wall (20.30 mm opening). All exterior dimensions and all other models are unchanged; compatible with previously printed pieces. Do not uniformly scale these models. Print a yellow Gate #04 fit sample before a full run. No embossed IDs. Previous slicer estimates describe the v1 geometry; re-slice these v2 plates for current time and filament.\n\nUse ONLY matching 20 mm puzzle grids at 100% / actual size.\nCards: downloads/puzzles/wongo-d6-20mm.pdf or the companion HTML.\nPortrait 320 x 450 mm (250 gsm). Eight A6 cards (148 x 105 mm) per side. Duplex: flip on LONG edge.\nPrint at 100%. Check the 40 mm guide in the waste and cut to the exterior ticks. Easy fronts and hard backs use the same physical slot.\nD6 set: '+(dice.pressSheets*2)+' pages = '+(dice.pressSheets)+' sheets = '+dice.doubleSidedCards+' double-sided A6 cards in '+dice.packCount+' packs. Six choices share each footprint. Use one common die and one common difficulty; keep printed packs and four-player blocks together. The original single-puzzle catalogue remains available separately.\n\nSource/provenance: https://github.com/durasj/wongo.duras.me\nGeometry adapted from ps78/Ubongo, GPL-3.0. See LICENSE and Source/.\nBundled Bambu profile inputs: BambuStudio v02.08.02.61, AGPL-3.0.\n';
await write('public/downloads/bambu/README.txt',readme);
await write('public/downloads/bambu/plate-manifest.json',JSON.stringify({unitMm:unit,chamferMm:printConfig.chamferMm,slotReliefMm:printConfig.slotReliefMm,slotReliefPieceId:printConfig.slotReliefPieceId,layoutVersion:'nested-center-v3',gapMm:printConfig.plateGapMm,maxSpanMm:printConfig.plateMaxSpanMm,layerHeightMm:0.1,nozzleMm:0.4,infillPercent:printConfig.infillPercent,infillPattern:printConfig.infillPattern,plates:plateList},null,2)+'\n');
await write('public/downloads/bambu/slicer-estimates.json',JSON.stringify(estimates,null,2)+'\n');
kitEntries.push(['START-HERE.txt',readme],['slicer-estimates.json',JSON.stringify(estimates,null,2)],['plate-manifest.json',JSON.stringify(plateList,null,2)]);
for(const p of manifest.pieces)kitEntries.push(['STL-20mm/'+p.filename,await readFile(path.join(root,'public/downloads/pieces',p.filename),'utf8')]);
kitEntries.push(['LICENSE.txt',await readFile(path.join(root,'LICENSE'),'utf8')],['Source/pieces.json',JSON.stringify(pieces,null,2)],['Source/print.json',JSON.stringify(printConfig)],['Source/export-pieces.mjs',await readFile(path.join(root,'scripts/export-pieces.mjs'),'utf8')],['Source/export-print-kit.mjs',await readFile(path.join(root,'scripts/export-print-kit.mjs'),'utf8')],['Source/lib/chamfered-voxel.mjs',await readFile(path.join(root,'scripts/lib/chamfered-voxel.mjs'),'utf8')],['Source/lib/fit-clearance.mjs',await readFile(path.join(root,'scripts/lib/fit-clearance.mjs'),'utf8')],['Source/lib/plate-layout.mjs',await readFile(path.join(root,'scripts/lib/plate-layout.mjs'),'utf8')],['Source/lib/press-sheet.mjs',await readFile(path.join(root,'scripts/lib/press-sheet.mjs'),'utf8')],['Source/lib/card-view.mjs',await readFile(path.join(root,'scripts/lib/card-view.mjs'),'utf8')],['Source/lib/piece-preview.mjs',await readFile(path.join(root,'scripts/lib/piece-preview.mjs'),'utf8')]);
const profiles=JSON.parse(await readFile(path.join(root,'scripts/bambu-profiles/index.json'),'utf8'));
for(const [kind,name] of profiles)kitEntries.push(['Source/bambu-profiles/'+kind+'/'+name+'.json',await readFile(path.join(profilesRoot,kind,name+'.json'),'utf8')]);
kitEntries.push(['Source/bambu-profiles/index.json',JSON.stringify(profiles)],['Source/bambu-profiles/LICENSE-AGPL-3.0.txt',await readFile(path.join(profilesRoot,'LICENSE-AGPL-3.0.txt'),'utf8')]);
await write('public/downloads/bambu/wongo-20mm-P1S-print-kit.zip',zip(kitEntries));

const easy = puzzles.filter(p => p.difficulty === 'easy');
const hard = puzzles.filter(p => p.difficulty === 'hard');
const pages = duplexPages(easy, hard);
const bounds=p=>({w:Math.max(...p.footprint.map(v=>v[0]))+1,h:Math.max(...p.footprint.map(v=>v[1]))+1});
for(const p of puzzles){const {w,h}=bounds(p);if(w>5||h>5)throw Error('Puzzle exceeds A6 board layout: '+p.code);}
const illustrations = new Map(manifest.pieces.map(p => [p.id, cardPolygons(p.printCubes)]));
const polygons = piece => illustrations.get(piece.id);
const rgb=(hex,shade=1)=>[1,3,5].map(i=>Math.min(255,parseInt(hex.slice(i,i+2),16)*shade)/255);
const iconSymbols='<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>'+pieces.map(piece=>{const s=polygons(piece);return '<symbol id="piece-'+piece.id+'" viewBox="'+[s.minX,s.minY,s.w,s.h].join(' ')+'">'+s.shapes.map(a=>'<polygon points="'+a.points.map(p=>p.join(',')).join(' ')+'" fill="rgb('+rgb(piece.hex,a.shade).map(n=>Math.round(n*255)).join(',')+')" stroke="'+(['blue','red'].includes(piece.color)?'#ffffff':'#25332c')+'" stroke-width="'+(['blue','red'].includes(piece.color)?'1.4':'1')+'"/>').join('')+'</symbol>';}).join('')+'</defs></svg>';
const icon=piece=>'<svg aria-hidden="true"><use href="#piece-'+piece.id+'" width="100%" height="100%"/></svg>';
const footprint=p=>{const {w,h}=bounds(p),maxY=h-1;return '<svg class="board" width="'+w*unit+'mm" height="'+h*unit+'mm" viewBox="0 0 '+w+' '+h+'">'+p.footprint.map(([x,y])=>'<rect x="'+x+'" y="'+(maxY-y)+'" width="1" height="1" fill="white" stroke="#444" stroke-width=".015"/>').join('')+'</svg>';};
const difficultyLabel = difficulty => difficulty === 'easy' ? 'Ľahká · 3 dieliky' : 'Ťažká · 4 dieliky';
const card=p=>'<article class="card" data-code="'+p.code+'"><header><b>WONGO</b><strong>'+p.code+'</strong></header><p class="level">'+difficultyLabel(p.difficulty)+' · 2 vrstvy</p><div class="board-area">'+footprint(p)+'</div><p class="required">DIELIKY</p><div class="pieces">'+p.pieceIds.map(id=>'<div>'+icon(get(id))+'<b>#'+String(id).padStart(2,'0')+'</b></div>').join('')+'</div><footer><p>Vyplň celý plánik do výšky dvoch kociek.</p></footer></article>';
const css = `
@page{size:320mm 450mm;margin:0}
*{box-sizing:border-box}
html,body{margin:0;background:#eee;font:10pt Arial,sans-serif;color:#25332c}
.sheet{width:320mm;height:450mm;display:grid;grid-template:repeat(4,105mm)/repeat(2,148mm);place-content:center;margin:8mm auto;background:white;position:relative;break-after:page}
.press-marks{position:absolute;inset:0;pointer-events:none}
.sheet:last-child{break-after:auto}
.card,.dice-card{width:148mm;height:105mm;position:relative;break-inside:avoid;print-color-adjust:exact;-webkit-print-color-adjust:exact}
.board-area,.dice-board-area{position:absolute;inset:0 auto 0 0;width:105mm;display:grid;place-items:center}
.board{display:block;overflow:visible}
.card header,.card .level,.card .required,.card .pieces,.card footer{position:absolute;left:106mm;right:3.5mm;margin:0}
.card header{top:6mm;display:grid;gap:2mm}
.card header b{font-size:15pt}.card header strong{font-size:12pt}
.level{top:23mm;font-size:8pt}
.required{top:34mm;font-size:8pt;font-weight:bold}
.pieces{top:40mm;display:grid;grid-template-columns:repeat(2,1fr);row-gap:2mm}
.pieces>div,.dice-pieces>div{display:grid;justify-items:center;align-content:center}
.pieces svg{width:15mm;height:15mm}.pieces b{font-size:8pt}
.card footer{bottom:6mm;font-size:8pt}.card footer p{margin:0}
.toolbar{max-width:1000px;margin:20px auto;padding:20px;background:white;line-height:1.6}.toolbar button{padding:12px;font-size:16px}
@media print{html,body{background:white}.toolbar{display:none}.sheet{margin:0}}
`;
function sheetHtml(page, index, renderer) {
  return '<section class="sheet" data-side="'+(index%2?'back':'front')+'">'+marksSvg(stock)+page.map(renderer).join('')+'</section>';
}
const printInstructions = 'Osem kariet A6 (148 × 105 mm) na hárok. Papier 250 g/m², 320 × 450 mm. Tlačte na výšku pri 100 %, obojstranne s otáčaním po dlhej hrane. Na prvom hárku zmerajte 40 mm mierku a skontrolujte líce s rubom. Režte podľa značiek v okrajoch.';
const html='<!doctype html>\n<html lang="sk"><head><meta charset="utf-8"><title>Wongo — obojstranné karty</title><style>'+css+'</style></head><body><nav class="toolbar"><h1>Wongo · 1 000 hlavolamov</h1><p>'+printInstructions+' 126 strán, 63 hárkov.</p><button onclick="window.print()">Vytlačiť</button> <a href="wongo-20mm-duplex.pdf">PDF na tlač</a></nav>'+iconSymbols+pages.map((page,i)=>sheetHtml(page,i,card)).join('')+'</body></html>\n';
await write('public/downloads/puzzles/wongo-20mm-duplex.html',html);

// Vector PDF: millimetre-exact boards, vector piece illustrations, standard fonts.
// Coordinates below are in millimetres from the top-left; conversion is centralized.
// The PDF uses single-byte font codes. Map Slovak characters explicitly
// so viewers, printers and text extraction all receive the correct glyphs.
const accents = {
  'Ľ':'Lcaron','Ť':'Tcaron','á':'aacute','č':'ccaron','ď':'dcaron',
  'é':'eacute','í':'iacute','ĺ':'lacute','ľ':'lcaron','ň':'ncaron',
  'ó':'oacute','ô':'ocircumflex','š':'scaron','ť':'tcaron','ú':'uacute',
  'ý':'yacute','ž':'zcaron','·':'periodcentered'
};
const glyphCodes = new Map(Object.keys(accents).map((c,i) => [c,160+i]));
const encoding = '/Encoding << /BaseEncoding /WinAnsiEncoding /Differences [160 /'+Object.values(accents).join(' /')+'] >>';
const font = name => '<< /Type /Font /Subtype /Type1 /BaseFont /'+name+' '+encoding+' >>';
const MM=72/25.4,H=210*MM,objects=[null,'','',font('Helvetica'),font('Helvetica-Bold')];
const fmt=n=>Number(n.toFixed(4)).toString();
function pdfs(value) {
  return [...String(value)].map(c => {
    if (glyphCodes.has(c)) return '\\'+glyphCodes.get(c).toString(8);
    if (c.charCodeAt(0)>126) throw new Error('Unmapped PDF character: '+c);
    return /[()\\]/.test(c) ? '\\'+c : c;
  }).join('');
}
function text(s,x,y,size=9,bold=false){return 'BT /'+(bold?'B':'F')+' '+size+' Tf '+fmt(x*MM)+' '+fmt(H-y*MM)+' Td ('+pdfs(s)+') Tj ET\n';}
function line(x,y,a,b){return fmt(x*MM)+' '+fmt(H-y*MM)+' m '+fmt(a*MM)+' '+fmt(H-b*MM)+' l S\n';}
const xobjRefs=pieces.map(piece=>{const shape=polygons(piece),scale=Math.min(23/shape.w,23/shape.h),lx=(23-shape.w*scale)/2,ty=(23-shape.h*scale)/2;let stream='';
 for(const a of shape.shapes){stream+=rgb(piece.hex,a.shade).map(fmt).join(' ')+' rg '+(['blue','red'].includes(piece.color)?'1 1 1 RG 0.3 w\n':'0.15 0.2 0.17 RG 0.22 w\n');const pts=a.points.map(([x,y])=>[(lx+(x-shape.minX)*scale)*MM,(23-ty-(y-shape.minY)*scale)*MM]);stream+=pts.map(([x,y],j)=>fmt(x)+' '+fmt(y)+(j?' l':' m')).join(' ')+' h B\n';}
 const id=objects.length;objects.push('<< /Type /XObject /Subtype /Form /BBox [0 0 '+fmt(23*MM)+' '+fmt(23*MM)+'] /Resources << >> /Length '+utf8(stream).length+' >>\nstream\n'+stream+'endstream');return '/P'+piece.id+' '+id+' 0 R';}).join(' ');
function pdfBoard(board, centerX) {
  const {w,h} = bounds(board);
  const left = centerX - w*unit/2, top = (cardHeight-h*unit)/2;
  let stream = '0.25 0.25 0.25 RG 0.45 w\n';
  for (const [x,y] of board.footprint) {
    stream += fmt((left+x*unit)*MM)+' '+fmt(H-(top+(h-y)*unit)*MM)+' '+fmt(unit*MM)+' '+fmt(unit*MM)+' re S\n';
  }
  return stream;
}
function pdfPiece(id, center, top, size, labelSize) {
  const scale = fmt(size/23), label = '#'+String(id).padStart(2,'0');
  return 'q '+scale+' 0 0 '+scale+' '+fmt((center-size/2)*MM)+' '+fmt(H-(top+size)*MM)+' cm /P'+id+' Do Q\n'
    +text(label,center-labelSize*.30,top+size+2.6,labelSize,true);
}
function pdfcard(p) {
  let stream = pdfBoard(p,52.5)+'0.15 0.2 0.17 rg\n';
  stream += text('WONGO',106,11,15,true)+text(p.code,106,19,12,true);
  stream += text(difficultyLabel(p.difficulty)+' · 2 vrstvy',106,26,8)+text('DIELIKY',106,37,8,true);
  for (const [i,id] of p.pieceIds.entries()) {
    stream += pdfPiece(id,115+(i%2)*18.5,40+Math.floor(i/2)*21,15,8);
  }
  return stream+text('Vyplň plánik do výšky',106,95,8)+text('dvoch kociek.',106,99,8);
}
function manifestFields(pageList) {
  return { pages: pageList.length, sheets: pageList.length/2, duplex: 'long-edge', paper: '320 x 450 mm portrait', stock, cardMm: [cardWidth, cardHeight], cardsPerPage, cardsPerSheet: cardsPerPage, backSlotsReversed: true };
}
await write('public/downloads/puzzles/manifest.json',JSON.stringify({unitMm:unit,puzzles:puzzles.length,...manifestFields(pages),front:'easy',back:'hard',layout:pages.map((p,i)=>({page:i+1,side:i%2?'back':'front',codes:p.map(a=>a.code)}))},null,2)+'\n');

// Physical D6 edition: inventory-safe packs, eight double-sided A6 cards each.
const dicePuzzles=JSON.parse(await readFile(path.join(root,'src/data/dice-puzzles.json'),'utf8'));
const lookup=new Map([...puzzles,...dicePuzzles].map(p=>[p.code,p]));
const dicePages = dice.packs.flatMap(pack => {
  const faces = level => pack.cards.filter(c => c.difficulty === level).sort((a,b) => a.slot-b.slot);
  return duplexPages(faces('easy'),faces('hard'));
});
function dieSvg(value){const dots=[[[3,3]],[[1.5,1.5],[4.5,4.5]],[[1.5,1.5],[3,3],[4.5,4.5]],[[1.5,1.5],[4.5,1.5],[1.5,4.5],[4.5,4.5]],[[1.5,1.5],[4.5,1.5],[3,3],[1.5,4.5],[4.5,4.5]],[[1.5,1.3],[4.5,1.3],[1.5,3],[4.5,3],[1.5,4.7],[4.5,4.7]]][value-1];return '<svg class="die" viewBox="0 0 6 6" aria-label="'+value+'"><rect x=".2" y=".2" width="5.6" height="5.6" rx=".5" fill="white" stroke="#25332c" stroke-width=".3"/>'+dots.map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r=".45" fill="#25332c"/>').join('')+'</svg>';}
const packNumber=card=>card.id.split('-')[1];
function diceBoard(card) {
  const {w,h} = bounds(card);
  // A quarter-turn preserves handedness and all six solutions.
  const board = w <= 4 ? card : {footprint:card.footprint.map(([x,y])=>[h-1-y,x])};
  const extents = bounds(board);
  if (extents.w > 4 || extents.h > 5) throw Error('Board exceeds D6 panel: '+card.id);
  return board;
}
function diceCard(card) {
  const choices = card.codes.map((code,i) => {
    const pieces = lookup.get(code).pieceIds.map(id=>'<div>'+icon(get(id))+'<b>#'+String(id).padStart(2,'0')+'</b></div>').join('');
    return '<section class="dice-choice"><div class="dice-choice-label">'+dieSvg(i+1)+'<strong>'+code+'</strong></div><div class="dice-pieces">'+pieces+'</div></section>';
  }).join('');
  return '<article class="dice-card" data-id="'+card.id+'" data-pack="'+packNumber(card)+'"><div class="dice-board-area">'+footprint(diceBoard(card))+'</div><header><b>WONGO</b><strong class="pack-badge">SADA '+packNumber(card)+'</strong></header><p class="dice-meta"><span>'+difficultyLabel(card.difficulty)+'</span><span>Blok '+card.block+' · Karta '+card.slot+'</span></p><div class="dice-choices">'+choices+'</div><footer><span>'+card.id+'</span><span>2 vrstvy</span></footer></article>';
}
const diceCss = css+`
.dice-board-area{width:88mm}
.dice-card header,.dice-meta,.dice-choices,.dice-card footer{position:absolute;left:88mm;right:3mm;margin:0}
.dice-card header,.dice-meta,.dice-card footer{display:flex;align-items:center;justify-content:space-between}
.dice-card header{top:3mm;height:7mm;font-size:13pt}.pack-badge{background:#25332c;color:white;padding:.7mm 2mm;line-height:1.15}
.dice-meta{top:11.5mm;font-size:8pt}
.dice-choices{top:17mm}.dice-choice{height:13.6mm;border-top:.15mm solid #aeb5af;display:grid;grid-template-columns:16mm 1fr}
.dice-choice-label{display:flex;flex-direction:column;justify-content:center;gap:1mm;font-size:6.5pt;white-space:nowrap}.die{width:4mm;height:4mm}
.dice-pieces{display:flex;align-items:center}.dice-pieces>div{flex:1;min-width:0;font-size:7.2pt;line-height:1}
.dice-pieces svg{height:9mm;width:9mm}.dice-card footer{bottom:2.5mm;font-size:7pt}
`;
const diceHtml='<!doctype html>\n<html lang="sk"><head><meta charset="utf-8"><title>Wongo D6 - fyzické A6 plániky</title><style>'+diceCss+'</style></head><body><nav class="toolbar"><h1>Wongo D6 - '+dice.doubleSidedCards+' obojstranných A6 plánikov</h1><p>'+dice.packCount+' sád po 8 kartách. '+printInstructions+' Spolu '+(dicePages.length/2)+' hárkov. Po rozstrihaní zoskupte karty podľa čísla sady na oboch stranách. Každá sada má 8 kariet. Všetci v kole používajú rovnaké číslo sady, každý skladá vlastný pôdorys. Ľahká strana vpredu, ťažká vzadu.</p><p>Pri 2–4 hráčoch používajte iba karty 1–4 (blok A) alebo iba 5–8 (blok B) z jednej sady. Pri 5–8 hráčoch použite prvé karty z jednej sady podľa počtu hráčov a 80 dielikov. Všetci zvoľte rovnakú náročnosť a raz spoločne hoďte kockou. Nemiešajte sady ani bloky pri zásobe 40 dielikov.</p><button onclick="window.print()">Vytlačiť</button> <a href="wongo-d6-20mm.pdf">PDF na tlač</a></nav>'+iconSymbols+dicePages.map((page,i)=>sheetHtml(page,i,diceCard)).join('')+'</body></html>\n';
await write('public/downloads/puzzles/wongo-d6-20mm.html',diceHtml);
function pdfDie(value,x,y){let s='0.15 0.2 0.17 RG 0.4 w 1 1 1 rg '+fmt(x*MM)+' '+fmt(H-(y+4)*MM)+' '+fmt(4*MM)+' '+fmt(4*MM)+' re B\n0.15 0.2 0.17 rg\n';const d=[[[2,2]],[[1,1],[3,3]],[[1,1],[2,2],[3,3]],[[1,1],[3,1],[1,3],[3,3]],[[1,1],[3,1],[2,2],[1,3],[3,3]],[[1,1],[3,1],[1,2],[3,2],[1,3],[3,3]]][value-1];for(const [a,b] of d)s+=fmt((x+a-.25)*MM)+' '+fmt(H-(y+b+.25)*MM)+' '+fmt(.5*MM)+' '+fmt(.5*MM)+' re f\n';return s;}
function dicePdfCard(card) {
  let stream = pdfBoard(diceBoard(card),44)+'0.15 0.2 0.17 rg\n'+text('WONGO',88,8.5,13,true);
  stream += fmt(119*MM)+' '+fmt(H-10*MM)+' '+fmt(26*MM)+' '+fmt(7*MM)+' re f\n1 g\n';
  stream += text('SADA '+packNumber(card),121,8.4,13,true)+'0.15 0.2 0.17 rg\n';
  stream += text(difficultyLabel(card.difficulty),88,14.7,8)+text('Blok '+card.block+' · Karta '+card.slot,121,14.7,8);
  for (const [i,code] of card.codes.entries()) {
    const y = 17 + i*13.6, ids = lookup.get(code).pieceIds;
    stream += '0.67 G 0.35 w\n'+line(88,y,145,y)+pdfDie(i+1,88.3,y+1.6)+text(code,88,y+9.7,6.5,true);
    for (const [j,id] of ids.entries()) stream += pdfPiece(id,104+(j+.5)*41/ids.length,y+.65,9,7.2);
  }
  return stream+text(card.id,88,102,7)+text('2 vrstvy',136,102,7);
}

function drawSheet(stock, cards, render) {
  const {left, top, cuts, ruler, label} = sheetGeometry(stock);
  // Card and guide primitives use the existing 210 mm top-down coordinate space.
  const translate = (x,y) => 'q 1 0 0 1 '+fmt(x*MM)+' '+fmt(y*MM)+' cm\n';
  const marks = [...cuts,...ruler].map(segment=>line(...segment)).join('');
  let stream = translate(0,stock.height-H/MM)+'0.13 G 0.13 g 0.4252 w\n'+marks+text('40 mm',...label,8)+'Q\n';
  for (const [i,card] of cards.entries()) {
    const x = left + (i%2)*cardWidth;
    const y = top + Math.floor(i/2)*cardHeight;
    stream += translate(x,stock.height-y-H/MM)+render(card)+'Q\n';
  }
  return stream;
}

function makePdf(pageList, width, height, drawPage, duplex=false) {
  const entries = objects.slice(), kids = [];
  for (const page of pageList) {
    const stream = drawPage(page), id = entries.length;
    kids.push(id+' 0 R');
    entries.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+fmt(width*MM)+' '+fmt(height*MM)+'] /Resources << /Font << /F 3 0 R /B 4 0 R >> /XObject << '+xobjRefs+' >> >> /Contents '+(id+1)+' 0 R >>');
    entries.push('<< /Length '+Buffer.byteLength(stream)+' >>\nstream\n'+stream+'endstream');
  }
  entries[1]='<< /Type /Catalog /Pages 2 0 R'+(duplex?' /ViewerPreferences << /PrintScaling /None /Duplex /DuplexFlipLongEdge >>':'')+' >>';
  entries[2]='<< /Type /Pages /Count '+kids.length+' /Kids ['+kids.join(' ')+'] >>';
  let output=duplex?'%PDF-1.7\n':'%PDF-1.4\n',length=output.length;
  const offsets=[];
  for(let id=1;id<entries.length;id++) {
    offsets.push(String(length).padStart(10,'0')+' 00000 n \n');
    const obj=id+' 0 obj\n'+entries[id]+'\nendobj\n';
    output+=obj; length+=Buffer.byteLength(obj);
  }
  return Buffer.from(output+'xref\n0 '+entries.length+'\n0000000000 65535 f \n'+offsets.join('')+'trailer\n<< /Size '+entries.length+' /Root 1 0 R >>\nstartxref\n'+length+'\n%%EOF\n');
}

for (const [basename,layout,render] of [
  ['wongo-20mm-duplex',pages,pdfcard],
  ['wongo-d6-20mm',dicePages,dicePdfCard],
  ['wongo-d6-expansion-13-36',dicePages.slice(12*2),dicePdfCard],
]) {
  await write('public/downloads/puzzles/'+basename+'.pdf',
    makePdf(layout,stock.width,stock.height,page=>drawSheet(stock,page,render),true));
}
await write('public/downloads/puzzles/press-marks.svg',marksSvg(stock));
await write('public/downloads/puzzles/d6-manifest.json',JSON.stringify({...dice,...manifestFields(dicePages),pageLayout:dicePages.map((p,i)=>({page:i+1,ids:p.map(c=>c.id)}))},null,2)+'\n');
console.log('Generated eight-up duplex sheets for 250 gsm stock.');

function pieceKey() {
  let stream = text('WONGO / DIELIKY',12,16,20,true);
  stream += text('01-16   /   Nájdi dielik podľa čísla na karte.',12,23,10);
  for (const [i,piece] of pieces.entries()) {
    const x = 17+(i%4)*70, y = 29+Math.floor(i/4)*44;
    stream += 'q 1.5 0 0 1.5 '+fmt(x*MM)+' '+fmt(H-(y+34.5)*MM)+' cm /P'+piece.id+' Do Q\n';
    stream += text('#'+String(piece.id).padStart(2,'0'),x+37,y+21,17,true);
  }
  return stream;
}
await write('public/downloads/puzzles/wongo-piece-key.pdf',makePdf([null],297,210,()=>'0.65 G 0.3 w [2 3] 0 d\n[] 0 d\n'+pieceKey()));
