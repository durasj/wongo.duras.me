// Rebuild HTML first, then export the illustrated A4 cover and rules from a production build.
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
import { access, copyFile, readFile } from 'node:fs/promises';

await access(new URL('../dist/index.html',import.meta.url));
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','5183','--strictPort'],{stdio:'ignore'});
let browser;
try {
  const origin='http://127.0.0.1:5183';
  let ready=false;
  for(let i=0;i<100;i++){
    try {if((await fetch(origin)).ok){ready=true;break;}}catch{}
    await new Promise(resolve=>setTimeout(resolve,100));
  }
  if(!ready)throw Error('Production preview did not start');
  browser=await chromium.launch({headless:true,...(process.env.WONGO_CHROMIUM_PATH?{executablePath:process.env.WONGO_CHROMIUM_PATH,args:['--no-sandbox','--no-zygote','--single-process']}: {})});
  const page=await browser.newPage({deviceScaleFactor:300/96,viewport:{width:1080,height:1400}});
  await page.emulateMedia({media:"print"});
  const editions=JSON.parse(await readFile(new URL('../src/data/editions.json',import.meta.url),'utf8'));
  for(const [id,edition] of Object.entries(editions).filter(([id])=>!process.env.WONGO_RULEBOOK_EDITION||id===process.env.WONGO_RULEBOOK_EDITION)) for(const lang of ['en','sk']){
    await page.goto(`${origin}${edition.rulesPath}/rulebook-${lang}.html`);
    await page.evaluate(()=>document.fonts.ready);
    await page.locator('img').evaluateAll(images=>Promise.all(images.map(img=>img.decode())));
    // A single 300 dpi photo plate avoids thin PDF seams between the portrait
    // and the STL render. Leave the lettering, diagrams and QR as vectors.
    const art=page.locator('.artwork');
    const plate=await art.screenshot({type:'jpeg',quality:94,scale:'device'});
    await art.evaluate(async (box,data)=>{
      const img = new Image();
      img.src='data:image/jpeg;base64,'+data;
      img.alt=Array.from(box.querySelectorAll('img'), el=>el.alt).join(' ');
      await img.decode();
      box.replaceChildren(img);
      img.style.cssText='position:static;width:100%;height:100%;object-fit:fill';
    },plate.toString('base64'));
    const gaps=await page.locator('.sheet').evaluateAll(sheets=>sheets.map(sheet=>{
      const top=sheet.querySelector('.folio').getBoundingClientRect().top;
      return top-Math.max(...Array.from(sheet.children).filter(el=>!el.matches('.folio')).map(el=>el.getBoundingClientRect().bottom));
    }));
    if(gaps.length!==3||gaps.some(gap=>gap<8))throw Error('Rulebook overflow: '+id+' '+lang+' '+gaps);
    const target=`public${edition.rulesPath}/rulebook-${lang}.pdf`;
    // Preserve Chromium's embedded fonts and colour profiles for print.
    const pdf=await page.pdf({path:target,preferCSSPageSize:true,printBackground:true});
    if(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length!==4)throw Error('Expected 4 A4 pages in '+target);
    await copyFile(target,`dist${edition.rulesPath}/rulebook-${lang}.pdf`);
    console.log(`Exported ${target}`);
  }
} finally {
  await browser?.close();
  server.kill('SIGTERM');
}
