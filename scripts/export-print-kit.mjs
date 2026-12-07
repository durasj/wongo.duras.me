// Deterministic print assets: 20 mm Bambu plates and A4 duplex puzzle cards.
// Geometry data derives from ps78/Ubongo; see LICENSE and docs/PIECES.md.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { cardPolygons } from './lib/card-view.mjs';
import path from 'node:path';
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
const readme='WONGO / BAMBU P1S / 20 mm\n\nOpen each Plates/*.3mf as a PROJECT in Bambu Studio, not as geometry only.\nConfirm P1S, 0.4 mm nozzle, build plate and matching Flashforge PLA Matte spool.\nSlice and preview before printing. Projects are editable and contain no G-code.\nPrint each colour once for 40 pieces (2-4 players); twice for 80 (5-8 players).\n\n0.10 mm layers including first layer; 3 walls; '+printConfig.infillPercent+'% gyroid; 0.8 mm top/bottom.\nNo supports, brim or prime tower; by-layer printing; at least 6 mm between actual projected shapes, including upper layers. Four XY rotations let pieces nest into unused footprint space. All objects form one compact centered group, inside the central 200 x 200 mm region.\nTextured PEI starting profile: nozzle 220 C, bed 55 C, volumetric cap 8 mm3/s.\nThe filament settings derive from Generic PLA and are not physically calibrated.\nUse your calibrated filament profile if available. Print a small sample first.\nEach 20 mm voxel has a 0.5 mm 45-degree chamfer, with shallow visible seam grooves. Lattice pitch and shape IDs are unchanged. Only yellow Gate #04 has 0.15 mm relief per inner slot wall (20.30 mm opening). All exterior dimensions and all other models are unchanged; compatible with previously printed pieces. Do not uniformly scale these models. Print a yellow Gate #04 fit sample before a full run. No embossed IDs. Previous slicer estimates describe the v1 geometry; re-slice these v2 plates for current time and filament.\n\nUse ONLY matching 20 mm puzzle grids at 100% / actual size.\nCards: downloads/puzzles/wongo-d6-20mm.pdf or the companion HTML.\nA4 landscape, two A5 cards per side. Duplex: flip on SHORT edge.\nEasy puzzles on fronts, hard on backs; backs deliberately reverse the two slots.\nCut along the centre line after checking one test sheet. No solutions on backs.\nD6 set: '+(dice.a4Sheets*2)+' pages = '+dice.a4Sheets+' A4 sheets = '+dice.doubleSidedCards+' double-sided A5 cards in '+dice.packCount+' packs. Six choices share each footprint. Use one common die and one common difficulty; keep printed packs and four-player blocks together. The original single-puzzle catalogue remains available separately.\n\nSource/provenance: https://github.com/durasj/wongo.duras.me\nGeometry adapted from ps78/Ubongo, GPL-3.0. See LICENSE and Source/.\nBundled Bambu profile inputs: BambuStudio v02.08.02.61, AGPL-3.0.\n';
await write('public/downloads/bambu/README.txt',readme);
await write('public/downloads/bambu/plate-manifest.json',JSON.stringify({unitMm:unit,chamferMm:printConfig.chamferMm,slotReliefMm:printConfig.slotReliefMm,slotReliefPieceId:printConfig.slotReliefPieceId,layoutVersion:'nested-center-v3',gapMm:printConfig.plateGapMm,maxSpanMm:printConfig.plateMaxSpanMm,layerHeightMm:0.1,nozzleMm:0.4,infillPercent:printConfig.infillPercent,infillPattern:printConfig.infillPattern,plates:plateList},null,2)+'\n');
await write('public/downloads/bambu/slicer-estimates.json',JSON.stringify(estimates,null,2)+'\n');
kitEntries.push(['START-HERE.txt',readme],['slicer-estimates.json',JSON.stringify(estimates,null,2)],['plate-manifest.json',JSON.stringify(plateList,null,2)]);
for(const p of manifest.pieces)kitEntries.push(['STL-20mm/'+p.filename,await readFile(path.join(root,'public/downloads/pieces',p.filename),'utf8')]);
kitEntries.push(['LICENSE.txt',await readFile(path.join(root,'LICENSE'),'utf8')],['Source/pieces.json',JSON.stringify(pieces,null,2)],['Source/print.json',JSON.stringify(printConfig)],['Source/export-pieces.mjs',await readFile(path.join(root,'scripts/export-pieces.mjs'),'utf8')],['Source/export-print-kit.mjs',await readFile(path.join(root,'scripts/export-print-kit.mjs'),'utf8')],['Source/lib/chamfered-voxel.mjs',await readFile(path.join(root,'scripts/lib/chamfered-voxel.mjs'),'utf8')],['Source/lib/fit-clearance.mjs',await readFile(path.join(root,'scripts/lib/fit-clearance.mjs'),'utf8')],['Source/lib/plate-layout.mjs',await readFile(path.join(root,'scripts/lib/plate-layout.mjs'),'utf8')],['Source/lib/card-view.mjs',await readFile(path.join(root,'scripts/lib/card-view.mjs'),'utf8')],['Source/lib/piece-preview.mjs',await readFile(path.join(root,'scripts/lib/piece-preview.mjs'),'utf8')]);
const profiles=JSON.parse(await readFile(path.join(root,'scripts/bambu-profiles/index.json'),'utf8'));
for(const [kind,name] of profiles)kitEntries.push(['Source/bambu-profiles/'+kind+'/'+name+'.json',await readFile(path.join(profilesRoot,kind,name+'.json'),'utf8')]);
kitEntries.push(['Source/bambu-profiles/index.json',JSON.stringify(profiles)],['Source/bambu-profiles/LICENSE-AGPL-3.0.txt',await readFile(path.join(profilesRoot,'LICENSE-AGPL-3.0.txt'),'utf8')]);
await write('public/downloads/bambu/wongo-20mm-P1S-print-kit.zip',zip(kitEntries));

// One easy side followed by its matching hard reverse. With short-edge duplex,
// the reverse's LEFT card is behind the front's RIGHT card.
const easy=puzzles.filter(p=>p.difficulty==='easy'),hard=puzzles.filter(p=>p.difficulty==='hard');
if(easy.length!==500||hard.length!==500)throw Error('Expected 500 easy and 500 hard puzzles.');
const pages=[];
for(let i=0;i<easy.length;i+=2){pages.push([easy[i],easy[i+1]]);pages.push([hard[i+1],hard[i]]);}
const bounds=p=>({w:Math.max(...p.footprint.map(v=>v[0]))+1,h:Math.max(...p.footprint.map(v=>v[1]))+1});
for(const p of puzzles){const {w,h}=bounds(p);if(w>5||h>5)throw Error('Puzzle exceeds A5 board layout: '+p.code);}
const illustrations = new Map(manifest.pieces.map(p => [p.id, cardPolygons(p.printCubes)]));
const polygons = piece => illustrations.get(piece.id);
const rgb=(hex,shade=1)=>[1,3,5].map(i=>Math.min(255,parseInt(hex.slice(i,i+2),16)*shade)/255);
const iconSymbols='<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>'+pieces.map(piece=>{const s=polygons(piece);return '<symbol id="piece-'+piece.id+'" viewBox="'+[s.minX,s.minY,s.w,s.h].join(' ')+'">'+s.shapes.map(a=>'<polygon points="'+a.points.map(p=>p.join(',')).join(' ')+'" fill="rgb('+rgb(piece.hex,a.shade).map(n=>Math.round(n*255)).join(',')+')" stroke="'+(['blue','red'].includes(piece.color)?'#ffffff':'#25332c')+'" stroke-width="'+(['blue','red'].includes(piece.color)?'1.4':'1')+'"/>').join('')+'</symbol>';}).join('')+'</defs></svg>';
const icon=piece=>'<svg aria-hidden="true"><use href="#piece-'+piece.id+'" width="100%" height="100%"/></svg>';
const footprint=p=>{const {w,h}=bounds(p),maxY=h-1;return '<svg class="board" width="'+w*unit+'mm" height="'+h*unit+'mm" viewBox="0 0 '+w+' '+h+'">'+p.footprint.map(([x,y])=>'<rect x="'+x+'" y="'+(maxY-y)+'" width="1" height="1" fill="white" stroke="#444" stroke-width=".015"/>').join('')+'</svg>';};
const difficultyLabel = difficulty => difficulty === 'easy' ? 'Ľahká · 3 dieliky' : 'Ťažká · 4 dieliky';
const card=p=>'<article class="card" data-code="'+p.code+'"><header><b>WONGO</b><strong>'+p.code+'</strong></header><p class="level">'+difficultyLabel(p.difficulty)+' · 2 vrstvy</p><div class="board-area">'+footprint(p)+'</div><p class="required">DIELIKY</p><div class="pieces">'+p.pieceIds.map(id=>'<div>'+icon(get(id))+'<b>#'+String(id).padStart(2,'0')+'</b></div>').join('')+'</div><footer><p>Vyplň celý plánik do výšky dvoch kociek.</p><div class="calibration"><span></span> 40 mm</div><p class="scale">Políčko 20 mm · Tlač na 100 %</p></footer></article>';
const css='@page{size:A4 landscape;margin:0}*{box-sizing:border-box}html,body{margin:0;background:#eee;font-family:Arial,sans-serif;color:#25332c}.sheet{width:297mm;height:210mm;display:grid;grid-template-columns:148.5mm 148.5mm;margin:8mm auto;background:white;position:relative;break-after:page}.sheet:last-child{break-after:auto}.sheet:after{content:"";position:absolute;left:148.5mm;top:6mm;bottom:6mm;border-left:.2mm dashed #999}.card{width:148.5mm;height:210mm;padding:9mm 10mm;display:flex;flex-direction:column;align-items:stretch;break-inside:avoid}.card header{display:flex;justify-content:space-between;align-items:center;height:10mm;border-bottom:.3mm solid #bbb;font-size:12pt}.card header b{font-size:17pt}.level{font-size:9pt;margin:4mm 0}.board-area{height:104mm;display:flex;justify-content:center;align-items:center;flex-shrink:0}.board{display:block;flex-shrink:0;overflow:visible}.required{font-size:8pt;font-weight:bold;margin:3mm 0 2mm}.pieces{display:flex;justify-content:space-around;height:30mm;flex-shrink:0;gap:3mm}.pieces>div{width:25mm;display:flex;flex-direction:column;align-items:center;gap:1mm}.pieces svg{width:23mm;height:23mm}.pieces b{font-size:9pt}footer{margin-top:auto;font-size:7pt}footer p{margin:2mm 0;line-height:1.4}.calibration{display:flex;align-items:center;gap:3mm}.calibration span{width:40mm;height:2mm;display:block;border:solid #444;border-width:0 .2mm .2mm}.scale{color:#555}.toolbar{max-width:1000px;margin:20px auto;padding:20px;background:white;line-height:1.6}.toolbar button{padding:12px;font-size:16px}.card svg{print-color-adjust:exact;-webkit-print-color-adjust:exact}@media print{html,body{background:white}.toolbar{display:none}.sheet{margin:0}}';
const html='<!doctype html>\n<html lang="sk"><head><meta charset="utf-8"><title>Wongo — obojstranné karty s políčkami 20 mm</title><style>'+css+'</style></head><body><nav class="toolbar"><h1>Wongo: 1 000 hlavolamov</h1><p>A4 na šírku, mierka 100 %, bez okrajov a hlavičiek. Obojstranne: otáčať po kratšej hrane. 500 strán = 250 listov. Najprv overte jeden list, potom rozstrihnite na polovicu.</p><button onclick="window.print()">Vytlačiť</button> <a href="wongo-20mm-duplex.pdf">Stiahnuť PDF</a></nav>'+iconSymbols+pages.map((p,i)=>'<section class="sheet" data-side="'+(i%2?'back':'front')+'">'+p.map(card).join('')+'</section>').join('')+'</body></html>\n';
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
const MM=72/25.4,W=297*MM,H=210*MM,objects=[null,'','',font('Helvetica'),font('Helvetica-Bold')],kids=[];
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
function pdfcard(p,ox){const {w,h}=bounds(p);let s='0.15 0.2 0.17 rg 0.6 w\n'+text('WONGO',ox+10,17,17,true)+text(p.code,ox+82,17,12,true)+line(ox+10,21,ox+138.5,21)+text(difficultyLabel(p.difficulty)+' · 2 vrstvy',ox+10,29,9);
 const left=ox+(148.5-w*unit)/2,top=33+(104-h*unit)/2;
 s+='0.25 0.25 0.25 RG 0.35 w\n';
 for(const [x,y] of p.footprint)s+=fmt((left+x*unit)*MM)+' '+fmt(H-(top+(h-y)*unit)*MM)+' '+fmt(unit*MM)+' '+fmt(unit*MM)+' re S\n';
 s+=text('DIELIKY',ox+10,143,8,true);
 const n=p.pieceIds.length;
 for(let i=0;i<n;i++){const pce=get(p.pieceIds[i]),cx=ox+10+(128.5/n)*(i+.5);s+='q 1 0 0 1 '+fmt((cx-11.5)*MM)+' '+fmt(H-170*MM)+' cm /P'+pce.id+' Do Q\n0.15 0.2 0.17 rg\n'+text('#'+String(pce.id).padStart(2,'0'),cx-3,175,9,true);}
 s+='0.15 0.2 0.17 rg 0.4 w\n'+text('Vyplň celý plánik do výšky dvoch kociek.',ox+10,183,7)+line(ox+10,191,ox+50,191)+line(ox+10,189,ox+10,191)+line(ox+50,189,ox+50,191)+text('Kontrolná dĺžka 40 mm',ox+54,191,7)+text('Políčko 20 mm · Tlač na 100 % / wongo.duras.me',ox+10,198,7);
 return s;}
for(let i=0;i<pages.length;i++){const stream='0.65 G 0.3 w [2 3] 0 d\n'+line(148.5,6,148.5,204)+'[] 0 d\n'+pages[i].map((p,j)=>pdfcard(p,j*148.5)).join(''),pageId=objects.length,contentId=pageId+1;
 objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+fmt(W)+' '+fmt(H)+'] /Resources << /Font << /F 3 0 R /B 4 0 R >> /XObject << '+xobjRefs+' >> >> /Contents '+contentId+' 0 R >>');
 objects.push('<< /Length '+utf8(stream).length+' >>\nstream\n'+stream+'endstream');kids.push(pageId+' 0 R');}
objects[1]='<< /Type /Catalog /Pages 2 0 R >>';objects[2]='<< /Type /Pages /Count '+pages.length+' /Kids ['+kids.join(' ')+'] >>';
let pdf='%PDF-1.4\n',offsets=[0],len=utf8(pdf).length;
for(let i=1;i<objects.length;i++){offsets[i]=len;const s=i+' 0 obj\n'+objects[i]+'\nendobj\n';pdf+=s;len+=utf8(s).length;}
const xref=len;pdf+='xref\n0 '+objects.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+objects.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';
await write('public/downloads/puzzles/wongo-20mm-duplex.pdf',utf8(pdf));
await write('public/downloads/puzzles/manifest.json',JSON.stringify({unitMm:unit,puzzles:puzzles.length,pages:pages.length,sheets:pages.length/2,duplex:'short-edge',paper:'A4 landscape',cardsPerPage:2,cardsPerSheet:4,front:'easy',back:'hard',backSlotsReversed:true,layout:pages.map((p,i)=>({page:i+1,side:i%2?'back':'front',codes:p.map(a=>a.code)}))},null,2)+'\n');
console.log('Generated four Bambu plates, print kit and 500-page duplex catalogue (250 A4 sheets).');

// Physical D6 edition: inventory-safe packs, eight double-sided A5 cards each.
const dicePuzzles=JSON.parse(await readFile(path.join(root,'src/data/dice-puzzles.json'),'utf8'));
const lookup=new Map([...puzzles,...dicePuzzles].map(p=>[p.code,p]));
const dicePages=[];
for(const pack of dice.packs)for(let slot=1;slot<=8;slot+=2){
 dicePages.push([pack.cards.find(c=>c.slot===slot&&c.difficulty==='easy'),pack.cards.find(c=>c.slot===slot+1&&c.difficulty==='easy')]);
 dicePages.push([pack.cards.find(c=>c.slot===slot+1&&c.difficulty==='hard'),pack.cards.find(c=>c.slot===slot&&c.difficulty==='hard')]);
}
function dieSvg(value){const dots=[[[3,3]],[[1.5,1.5],[4.5,4.5]],[[1.5,1.5],[3,3],[4.5,4.5]],[[1.5,1.5],[4.5,1.5],[1.5,4.5],[4.5,4.5]],[[1.5,1.5],[4.5,1.5],[3,3],[1.5,4.5],[4.5,4.5]],[[1.5,1.3],[4.5,1.3],[1.5,3],[4.5,3],[1.5,4.7],[4.5,4.7]]][value-1];return '<svg class="die" viewBox="0 0 6 6" aria-label="'+value+'"><rect x=".2" y=".2" width="5.6" height="5.6" rx=".5" fill="white" stroke="#25332c" stroke-width=".3"/>'+dots.map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r=".45" fill="#25332c"/>').join('')+'</svg>';}
const packNumber=card=>card.id.split('-')[1];
function diceCard(card){return '<article class="dice-card" data-id="'+card.id+'" data-pack="'+packNumber(card)+'"><header><b>WONGO</b><strong class="pack-badge">SADA '+packNumber(card)+'</strong></header><p class="dice-meta">'+difficultyLabel(card.difficulty)+' · Blok '+card.block+' · Karta '+card.slot+'<small>'+card.id+'</small></p><div class="dice-board-area">'+footprint(card)+'</div><div class="dice-choices">'+card.codes.map((code,i)=>{const p=lookup.get(code);return '<section class="dice-choice"><div class="dice-choice-label">'+dieSvg(i+1)+'<strong>'+code+'</strong></div><div class="dice-pieces">'+p.pieceIds.map(id=>'<div>'+icon(get(id))+'<span>#'+String(id).padStart(2,'0')+'</span></div>').join('')+'</div></section>';}).join('')+'</div><footer><div class="calibration"><span></span> 40 mm</div><p>Políčko 20 mm · Tlač na 100 % · 2 vrstvy</p></footer></article>';}
const diceCss=css+' .dice-card{width:148.5mm;height:210mm;padding:8mm 10mm;display:flex;flex-direction:column;break-inside:avoid}.dice-card>header{height:9mm;display:flex;justify-content:space-between;align-items:center;border-bottom:.3mm solid #bbb;font-size:10pt}.dice-card>header>b{font-size:17pt}.pack-badge{background:#25332c;color:white;padding:1.2mm 2mm;font-size:18pt;line-height:1;print-color-adjust:exact;-webkit-print-color-adjust:exact}.dice-meta{height:5mm;margin:2mm 0 0;font-size:7pt;display:flex;justify-content:space-between;align-items:center}.dice-meta small{font-size:6pt}.dice-board-area{height:100mm;display:flex;align-items:center;justify-content:center;flex-shrink:0}.dice-choices{height:63mm;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:repeat(3,21mm);column-gap:3mm;flex-shrink:0}.dice-choice{height:21mm;border-top:.2mm solid #dedbd0;padding:1mm 0}.dice-choice-label{height:4.5mm;display:flex;gap:2mm;align-items:center;font-size:8pt}.die{height:4mm;width:4mm;flex-shrink:0}.dice-pieces{display:flex;justify-content:space-around;height:15mm}.dice-pieces>div{width:12.5mm;text-align:center;font-size:6.5pt;line-height:1.1}.dice-pieces svg{display:block;height:11.5mm;width:12.5mm}.dice-card>footer{margin-top:auto;font-size:6.5pt}.dice-card>footer p{margin:1mm 0 0}';
const diceHtml='<!doctype html>\n<html lang="sk"><head><meta charset="utf-8"><title>Wongo D6 - fyzické A5 plániky</title><style>'+diceCss+'</style></head><body><nav class="toolbar"><h1>Wongo D6 - '+dice.doubleSidedCards+' obojstranných A5 plánikov</h1><p>'+dice.packCount+' sád po 8 kartách. A4 na šírku, 100 %, bez okrajov, otáčať po kratšej hrane. Spolu '+dice.a4Sheets+' listov. Pred strihaním overte jeden list. Po rozstrihaní zoskupte karty podľa čísla sady na oboch stranách. Každá sada má 8 kariet. Všetci v kole používajú rovnaké číslo sady, každý skladá vlastný pôdorys. Ľahká strana vpredu, ťažká vzadu.</p><p>Pri 2–4 hráčoch používajte iba karty 1–4 (blok A) alebo iba 5–8 (blok B) z jednej sady. Pri 5–8 hráčoch použite prvé karty z jednej sady podľa počtu hráčov a 80 dielikov. Všetci zvoľte rovnakú náročnosť a raz spoločne hoďte kockou. Nemiešajte sady ani bloky pri zásobe 40 dielikov.</p><button onclick="window.print()">Vytlačiť</button> <a href="wongo-d6-20mm.pdf">PDF</a></nav>'+iconSymbols+dicePages.map((page,i)=>'<section class="sheet" data-side="'+(i%2?'back':'front')+'">'+page.map(diceCard).join('')+'</section>').join('')+'</body></html>\n';
await write('public/downloads/puzzles/wongo-d6-20mm.html',diceHtml);
function pdfDie(value,x,y){let s='0.15 0.2 0.17 RG 0.4 w 1 1 1 rg '+fmt(x*MM)+' '+fmt(H-(y+4)*MM)+' '+fmt(4*MM)+' '+fmt(4*MM)+' re B\n0.15 0.2 0.17 rg\n';const d=[[[2,2]],[[1,1],[3,3]],[[1,1],[2,2],[3,3]],[[1,1],[3,1],[1,3],[3,3]],[[1,1],[3,1],[2,2],[1,3],[3,3]],[[1,1],[3,1],[1,2],[3,2],[1,3],[3,3]]][value-1];for(const [a,b] of d)s+=fmt((x+a-.25)*MM)+' '+fmt(H-(y+b+.25)*MM)+' '+fmt(.5*MM)+' '+fmt(.5*MM)+' re f\n';return s;}
function dicePdfCard(card,ox){const {w,h}=bounds(card);let s='0.15 0.2 0.17 rg 0.6 w\n'+text('WONGO',ox+10,16,17,true)+'0.15 0.2 0.17 rg '+fmt((ox+68)*MM)+' '+fmt(H-18*MM)+' '+fmt(70.5*MM)+' '+fmt(9*MM)+' re f\n1 1 1 rg\n'+text('SADA '+packNumber(card),ox+71,16,18,true)+'0.15 0.2 0.17 rg\n'+line(ox+10,20,ox+138.5,20)+text(difficultyLabel(card.difficulty)+' · Blok '+card.block+' · Karta '+card.slot,ox+10,26,8)+text(card.id,ox+109,26,6);
 const left=ox+(148.5-w*unit)/2,top=30+(100-h*unit)/2;s+='0.25 0.25 0.25 RG 0.35 w\n';for(const [x,y] of card.footprint)s+=fmt((left+x*unit)*MM)+' '+fmt(H-(top+(h-y)*unit)*MM)+' '+fmt(unit*MM)+' '+fmt(unit*MM)+' re S\n';
 for(let i=0;i<6;i++){const p=lookup.get(card.codes[i]),col=i%2,row=Math.floor(i/2),x=ox+10+col*65.75,y=134+row*21;s+='0.15 0.2 0.17 rg\n'+pdfDie(i+1,x,y)+text(p.code,x+6,y+3.1,8,true);for(let j=0;j<p.pieceIds.length;j++){const id=p.pieceIds[j],cx=x+(62.25/p.pieceIds.length)*(j+.5);s+='q 0.5 0 0 0.5 '+fmt((cx-5.75)*MM)+' '+fmt(H-(y+18)*MM)+' cm /P'+id+' Do Q\n0.15 0.2 0.17 rg\n'+text('#'+String(id).padStart(2,'0'),cx-2,y+20,7.2);}}
 s+='0.15 0.2 0.17 rg 0.4 w\n'+line(ox+10,204,ox+50,204)+line(ox+10,202,ox+10,204)+line(ox+50,202,ox+50,204)+text('40 mm · Políčko 20 mm · Tlač na 100 % · 2 vrstvy',ox+53,204,6);return s;}
function makeDicePdf(pageList, drawPage = page => page.map((p,j)=>dicePdfCard(p,j*148.5)).join('')){
const diceObjects=[null,'','',objects[3],objects[4],...objects.slice(5,21)],diceKids=[];
for(const page of pageList){const stream='0.65 G 0.3 w [2 3] 0 d\n'+(page ? line(148.5,6,148.5,204) : '')+'[] 0 d\n'+drawPage(page),pid=diceObjects.length,cid=pid+1;diceObjects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+fmt(W)+' '+fmt(H)+'] /Resources << /Font << /F 3 0 R /B 4 0 R >> /XObject << '+xobjRefs+' >> >> /Contents '+cid+' 0 R >>');diceObjects.push('<< /Length '+utf8(stream).length+' >>\nstream\n'+stream+'endstream');diceKids.push(pid+' 0 R');}
diceObjects[1]='<< /Type /Catalog /Pages 2 0 R >>';diceObjects[2]='<< /Type /Pages /Count '+pageList.length+' /Kids ['+diceKids.join(' ')+'] >>';let dicePdf='%PDF-1.4\n',diceLength=utf8(dicePdf).length;const diceOffsets=[0];for(let i=1;i<diceObjects.length;i++){diceOffsets.push(diceLength);const str=i+' 0 obj\n'+diceObjects[i]+'\nendobj\n';dicePdf+=str;diceLength+=utf8(str).length;}const diceXref=diceLength;dicePdf+='xref\n0 '+diceObjects.length+'\n0000000000 65535 f \n'+diceOffsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+diceObjects.length+' /Root 1 0 R >>\nstartxref\n'+diceXref+'\n%%EOF\n';
return utf8(dicePdf);
}
await write('public/downloads/puzzles/wongo-d6-20mm.pdf',makeDicePdf(dicePages));
await write('public/downloads/puzzles/wongo-d6-expansion-13-36.pdf',makeDicePdf(dicePages.slice(96)));
await write('public/downloads/puzzles/d6-manifest.json',JSON.stringify({...dice,pages:dicePages.length,duplex:'short-edge',paper:'A4 landscape',backSlotsReversed:true,pageLayout:dicePages.map((p,i)=>({page:i+1,ids:p.map(c=>c.id)}))},null,2)+'\n');
console.log('Generated D6 physical edition: '+dice.doubleSidedCards+' double-sided cards, '+dice.a4Sheets+' A4 sheets, '+dice.uniquePuzzles+' distinct verified challenges.');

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
await write('public/downloads/puzzles/wongo-piece-key.pdf',makeDicePdf([null],pieceKey));
