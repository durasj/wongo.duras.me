import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const catalogue = [
 ...JSON.parse(await readFile(new URL('../src/data/puzzles.json', import.meta.url),'utf8')),
 ...JSON.parse(await readFile(new URL('../src/data/dice-puzzles.json', import.meta.url),'utf8')),
];
const editions = JSON.parse(await readFile(new URL('../src/data/editions.json', import.meta.url),'utf8'));
const pieces = JSON.parse(await readFile(new URL('../src/data/pieces.json', import.meta.url),'utf8'));
const assertWorkshopTips = async page => {
  const guides = page.locator('.duo-guide');
  assert.deepEqual(await guides.evaluateAll(tips => tips.map(tip => [
    tip.querySelector('strong').textContent,
    ...Array.from(tip.querySelectorAll('img'), img => img.getAttribute('src'))
  ])), [['Pat','/art/pat.jpg'], ['Mat','/art/mat.jpg'], ['Pat','/art/pat.jpg']]);
  await guides.locator('img').evaluateAll(images=>Promise.all(images.map(image=>image.decode())));
};
const assertCrew = async page => {
  const photo = page.locator('.workshop-portrait img');
  assert.equal(await photo.count(), 1);
  assert.equal(await photo.getAttribute('src'), editions['tacustav-2026'].artwork);
  await photo.evaluate(image => image.decode());
  assert.match(await page.locator('.crew-specs').innerText(),/30\+/);
};
const normalized = cubes => {
  const mins = [0,1,2].map(axis=>Math.min(...cubes.map(v=>v[axis])));
  return cubes.map(v=>v.map((n,axis)=>n-mins[axis])).sort((a,b)=>a[2]-b[2]||a[1]-b[1]||a[0]-b[0]);
};
const geometryKey = cubes => JSON.stringify(normalized(cubes));
function rotationPath(from, to) {
  const pending = [{cubes:normalized(from),path:[]}], seen = new Set();
  for (let i=0;i<pending.length;i++) {
    const item=pending[i], signature=geometryKey(item.cubes);
    if(signature===geometryKey(to))return item.path;
    if(seen.has(signature))continue;
    seen.add(signature);
    for (const axis of ['x','y','z']) pending.push({cubes:normalized(item.cubes.map(([x,y,z])=>axis==='x'?[x,-z,y]:axis==='y'?[z,y,-x]:[-y,x,z])),path:[...item.path,axis]});
  }
  throw new Error('Saved witness is not reachable with physical piece rotations');
}

async function solveInBrowser(page, puzzle) {
  await page.getByRole('button', { name: 'Try this puzzle', exact: true }).click();
  await page.locator('.practice-board').waitFor();
  // An oversized proposal must never be placeable.
  const outsideCell = page.locator('.practice-cell[data-z="1"]').last();
  await outsideCell.click();
  assert.ok(await page.locator('.practice-place').isDisabled());
  for (const placement of puzzle.solution) {
    await page.locator(`[data-practice-piece-id="${placement.pieceId}"]`).click();
    const piece=pieces.find(p=>p.id===placement.pieceId);
    for (const axis of rotationPath(piece.cubes,placement.cubes)) await page.locator(`[data-practice-rotate="${axis}"]`).click();
    const anchor=[0,1,2].map(axis=>Math.min(...placement.cubes.map(v=>v[axis])));
    await page.locator(`.practice-cell[data-x="${anchor[0]}"][data-y="${anchor[1]}"][data-z="${anchor[2]}"]`).click();
    assert.ok(await page.locator('.practice-place').isEnabled(),`Legal witness blocked for ${puzzle.code} piece ${placement.pieceId}`);
    await page.locator('.practice-place').click();
  }
  await page.locator('.practice-complete').filter({hasText:'Solved! Every cell in both layers is filled exactly once.'}).waitFor();
  assert.equal(await page.locator('.practice-filled').count(),puzzle.footprint.length*2);
  assert.equal(await page.locator('.solution-layers').count(),0,'Practice leaked stored solution diagrams');
  await page.locator('.practice-board').screenshot({path:`test-results/practice-${puzzle.code}.png`});
  await page.getByRole('button',{name:'Undo',exact:true}).click();
  assert.equal(await page.locator('.practice-complete').count(),0);
  await page.getByRole('button',{name:'Reset puzzle',exact:true}).click();
  assert.equal(await page.locator('.practice-filled').count(),0);
}

// Run against a production build, so asset paths and static downloads are tested too.
const remoteOrigin = process.env.WONGO_BASE_URL;
const server = remoteOrigin ? null : spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', '5182', '--strictPort'], { stdio: ['ignore', 'pipe', 'pipe'] });
let browser;
let page;
const failures = [];
try {
  if (server) {
    // CI may suppress or colour the terminal banner. Readiness is an HTTP response,
    // not a particular log line from Vite.
    let output='';
    server.stdout.on('data',data=>{output+=data;});
    server.stderr.on('data',data=>{output+=data;});
    const deadline=Date.now()+30_000;
    let ready=false;
    while(Date.now()<deadline){
      if(server.exitCode!==null)throw new Error(`Preview server exited (${server.exitCode}): ${output}`);
      try {
        const response=await fetch('http://127.0.0.1:5182/',{signal:AbortSignal.timeout(1000)});
        if(response.ok){ready=true;break;}
      } catch { /* The child may not have bound its port yet. */ }
      await new Promise(resolve=>setTimeout(resolve,100));
    }
    if(!ready)throw new Error(`Preview server did not become reachable: ${output}`);
  }
  await mkdir('test-results', { recursive: true });
  browser = await chromium.launch({
    headless: true,
    ...(remoteOrigin && process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY } } : {}),
    ...(process.env.WONGO_CHROMIUM_PATH ? { executablePath: process.env.WONGO_CHROMIUM_PATH,
      args: ['--no-sandbox', '--no-zygote', '--single-process', '--use-gl=angle', '--use-angle=swiftshader'] } : {}),
  });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, ignoreHTTPSErrors: process.env.WONGO_IGNORE_HTTPS_ERRORS === '1' });
  page = await context.newPage();
  page.on('pageerror', error => failures.push(error.message));
  page.on('requestfailed', request => failures.push(`${request.url()}: ${request.failure()?.errorText}`));
  const origin = remoteOrigin ? new URL(remoteOrigin).origin : 'http://127.0.0.1:5182';
  await page.goto(origin);
  await page.getByRole('heading', { name: 'Pat a Mat', exact:true }).waitFor();
  await page.locator('canvas').waitFor();
  // Decorative swatches must match the physical filament groups, too.
  const expectedPalette = [1,5,9,13].map(id => pieces.find(piece => piece.id === id).hex);
  for (const selector of ['.tiny-pieces i', '.stat-dots i']) {
    const actual = await page.locator(selector).evaluateAll(nodes => nodes.map(node => getComputedStyle(node).backgroundColor));
    const expected = expectedPalette.map(hex => `rgb(${[1,3,5].map(index => parseInt(hex.slice(index,index+2),16)).join(', ')})`);
    assert.deepEqual(actual, expected, `${selector} differs from the purchased filament palette`);
  }

  assert.deepEqual(await page.locator('.edition-switch option').allTextContents(),['Pat a Mat','Tačustav 2026']);
  const workshop=page.locator('.workshop-portrait img');
  assert.equal(await workshop.getAttribute('src'),editions['pat-a-mat'].artwork);
  await workshop.evaluate(img=>img.decode());
  await page.screenshot({path:'test-results/pat-a-mat-intro-desktop.png'});
  await page.locator('.workshop-actions .primary-button').click();
  assert.equal(await page.locator('.workshop-intro').count(),0,'Start building must take the player to the puzzle');
  if(catalogue.length>24){
    const firstCode=await page.locator('.puzzle-card .card-header').first().innerText();
    await page.getByRole('button',{name:'Next',exact:true}).click();
    assert.notEqual(await page.locator('.puzzle-card .card-header').first().innerText(),firstCode);
    await page.getByRole('button',{name:'Previous',exact:true}).click();
    assert.equal(await page.locator('.puzzle-card .card-header').first().innerText(),firstCode);
    await page.getByRole('spinbutton',{name:'Library page',exact:true}).fill(String(Math.ceil(catalogue.length/24)));
    assert.equal(await page.locator('.puzzle-card').count(),catalogue.length%24||24);
    await page.getByRole('spinbutton',{name:'Library page',exact:true}).fill('1');
  }

  // Printing through the browser menu works before the application's print button is used.
  await page.evaluate(()=>window.dispatchEvent(new Event('beforeprint')));
  assert.equal(await page.locator('.print-card').count(),1);
  await page.evaluate(()=>window.dispatchEvent(new Event('afterprint')));
  await solveInBrowser(page,catalogue[0]);
  await page.getByRole('button',{name:'Close practice',exact:true}).click();
  await page.getByRole('button', { name: 'Reveal solution', exact: true }).click();
  await page.getByRole('button', { name: 'Top layer', exact: true }).click();
  await page.getByRole('button', { name: 'Bottom layer', exact: true }).click();
  await page.getByRole('button', { name: 'Both layers', exact: true }).click();
  await page.getByRole('slider', { name: 'Pieces shown' }).fill('2');
  await page.getByRole('checkbox', { name: 'Separate pieces' }).check();
  await page.getByRole('button',{name:'Rotate left',exact:true}).click();
  await page.getByRole('button',{name:'Zoom in',exact:true}).click();
  assert.equal(await page.locator('.solution-layers svg').count(),2);
  await page.screenshot({ path: 'test-results/solution-desktop.png' });
  await page.getByRole('button', { name: 'Hide solution', exact: true }).click();
  await page.getByRole('textbox', { name: /Find a puzzle/ }).fill('w3-h-048');
  assert.equal(await page.locator('.puzzle-card').count(), 1);
  await page.locator('.puzzle-card').click();
  assert.equal(new URL(page.url()).searchParams.get('p'), 'W3-H-048');
  assert.match(await page.locator('.viewer-heading').innerText(), /W3-H-048/);
  await solveInBrowser(page,catalogue.find(p=>p.code==='W3-H-048'));
  await page.getByRole('button',{name:'Reveal solution',exact:true}).click();
  assert.equal(await page.locator('.practice-board').count(),0);
  await page.locator('.puzzle-card').click();
  assert.ok(await page.getByRole('button',{name:'Reveal solution',exact:true}).isVisible(),'Reselecting a puzzle must hide its solution');
  await page.reload();
  await page.getByRole('button', { name: 'Reveal solution', exact: true }).waitFor();
  assert.match(await page.locator('.viewer-heading').innerText(), /W3-H-048/);
  await page.getByRole('textbox', { name: /Find a puzzle/ }).fill('not-a-code');
  await page.getByText('No puzzles found. Try a different code.').waitFor();

  await page.evaluate(() => { window.print = () => {}; });
  await page.getByRole('button', { name: 'Print puzzle', exact: true }).click();
  await page.emulateMedia({ media: 'print' });
  await page.locator('.print-card').waitFor({ state: 'visible' });
  const marks = page.locator('.print-sheet > .press-marks');
  assert.equal(await marks.count(),1);
  assert.ok(await marks.evaluate(img => img.complete && img.naturalWidth > 0),'Load the external sheet guides');
  const cell = await page.locator('.print-board .footprint rect').first().evaluate(el => el.getBoundingClientRect().width);
  assert.ok(Math.abs(cell - 20 * 96 / 25.4) < 0.1, 'Printed puzzle cell is not 20 mm');
  assert.equal(await page.locator('.print-solution').count(), 0);
  await page.pdf({ path: 'test-results/puzzle-card.pdf', preferCSSPageSize: true, printBackground: true });
  await page.emulateMedia({ media: 'screen' });

  await page.getByRole('button', { name: 'The pieces', exact: true }).click();
  assert.equal(new URL(page.url()).searchParams.get('tab'),'pieces');
  await page.goBack();
  assert.match(await page.locator('.viewer-heading').innerText(),/W3-H-048/);
  await page.goForward();
  await page.getByRole('heading',{name:'16 shapes in four colours',exact:true}).waitFor();
  assert.equal(await page.locator('.piece-tile').count(), 16);
  const tileViews = await page.locator('.piece-tile svg.piece-icon').evaluateAll(nodes=>nodes.map(svg=>
    Array.from(svg.querySelectorAll('polygon'),polygon=>polygon.getAttribute('points'))));
  assert.equal(tileViews.length,16);
  assert.ok(tileViews.every(view=>view.length>0));
  const stlLink = page.getByRole('link', { name: 'Download STL', exact: true });
  const stl = await page.request.get(origin + await stlLink.getAttribute('href'));
  assert.equal(stl.status(), 200);
  assert.match(await stl.text(), /^solid wongo-piece-/);
  const zip = await page.request.get(origin + '/downloads/pieces/all-pieces.zip');
  assert.equal(zip.status(), 200);
  assert.equal((await zip.body()).readUInt32LE(0), 0x04034b50);

  await page.getByRole('button', { name: 'Family table', exact: true }).click();
  await page.locator('.round-toolbar select').first().selectOption('2');
  assert.equal(await page.locator('.assignment').count(),2);
  await page.locator('.round-toolbar select').first().selectOption('3');
  assert.equal(await page.locator('.assignment').count(),3);
  await page.locator('.round-toolbar select').first().selectOption('8');
  await page.locator('.round-toolbar select').nth(1).selectOption('hard');
  assert.equal(await page.locator('.assignment').count(), 8);
  const codes = await page.locator('.assignment .code-label').allTextContents();
  assert.equal(new Set(codes).size, 8);
  await page.getByRole('button', { name: 'Deal a new round', exact: true }).click();
  assert.notDeepEqual(await page.locator('.assignment .code-label').allTextContents(), codes);
  await page.getByRole('button', { name: 'Print this round', exact: true }).click();
  assert.equal(await page.locator('.print-card').count(), 8);
  assert.equal(await page.locator('.print-sheet').count(), 1);
  await page.emulateMedia({ media: 'print' });
  await page.pdf({ path: 'test-results/eight-player-round.pdf', preferCSSPageSize: true, printBackground: true });
  await page.emulateMedia({ media: 'screen' });

  await page.getByRole('button', { name: 'SK', exact: true }).click();
  assert.equal(await page.locator('html').getAttribute('lang'), 'sk');
  await page.getByRole('heading', { name: 'Miesto pre každého.' }).waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Mobile layout overflows horizontally');
  await page.getByRole('button', { name: 'Open menu', exact: true }).click();
  await page.getByRole('button', { name: 'Knižnica hlavolamov', exact: true }).click();
  await page.screenshot({ path: 'test-results/puzzle-mobile.png', fullPage: true });

  await page.getByRole('button',{name:'EN',exact:true}).click();
  await page.waitForFunction(()=>localStorage.getItem('wongo-language')==='en');
  await page.goto(`${origin}/?p=NOT-A-REAL-CODE`);
  await page.getByRole('heading',{name:'Unknown puzzle code',exact:true}).waitFor();
  assert.equal(await page.locator('.workbench').count(),0);
  await page.getByRole('button',{name:'Open first puzzle',exact:true}).click();
  assert.match(await page.locator('.viewer-heading').innerText(),/W3-E-001/);
  await page.goBack();
  await page.getByRole('heading',{name:'Unknown puzzle code',exact:true}).waitFor();
  await page.goForward();
  assert.match(await page.locator('.viewer-heading').innerText(),/W3-E-001/);

  // Both reading a solution and completing a puzzle still work without GPU/WebGL support.
  const fallbackPage = await page.context().newPage();
  await fallbackPage.setViewportSize({width:390,height:844});
  await fallbackPage.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){return String(type).includes('webgl')?null:original.call(this,type,...args);};
  });
  await fallbackPage.goto(origin);
  await fallbackPage.getByRole('button',{name:'Reveal solution',exact:true}).click();
  assert.equal(await fallbackPage.locator('.solution-layers svg').count(),2);
  await fallbackPage.getByRole('button',{name:'Hide solution',exact:true}).click();
  await solveInBrowser(fallbackPage,catalogue[0]);
  assert.ok(await fallbackPage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Mobile practice layout overflows horizontally');
  await fallbackPage.close();

  await page.setViewportSize({width:390,height:844});
  await page.goto(origin+'/?edition=pat-a-mat');
  await page.locator('.language button').last().click();
  await page.getByText('Dvakrát meraj, raz skladaj!',{exact:true}).waitFor();
  await workshop.evaluate(img=>img.decode());
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Edition intro overflows mobile width');
  await page.screenshot({path:'test-results/pat-a-mat-intro-mobile.png'});
  await page.locator('.site-rules-link').click();
  await page.locator('.manual-open').first().waitFor();
  assert.equal(await page.locator('.manual-art').getAttribute('src'),editions['pat-a-mat'].artwork);
  assert.equal(await page.locator('.manual-links a[download]').first().getAttribute('href'),'/downloads/rulebook-sk.pdf');
  assert.equal(await page.locator('.axel-guide').count(),0);
  await assertWorkshopTips(page);
  await page.getByRole('button',{name:'Open menu',exact:true}).click();
  await page.locator('.brand-home').click();
  await page.locator('.workshop-intro').waitFor();
  await page.locator('.language button').first().click();

  // The printed QR chooses the edition, and a later plain visit remembers it.
  await page.setViewportSize({width:1440,height:1000});
  await page.goto(`${origin}/?edition=tacustav-2026`);
  await page.locator('[data-edition="tacustav-2026"] .workshop-intro').waitFor();
  await page.waitForFunction(()=>localStorage.getItem('wongo-edition')==='tacustav-2026');
  await assertCrew(page);
  await page.screenshot({path:'test-results/tacustav-intro-desktop.png'});
  await page.goto(origin);
  await page.locator('.workshop-intro').waitFor();
  await page.setViewportSize({width:390,height:844});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Remembered edition overflows mobile width');
  await page.screenshot({path:'test-results/tacustav-intro-mobile.png',fullPage:true});
  await page.locator('.site-rules-link').click();
  await page.locator('.manual-open').first().waitFor();
  assert.ok((await page.locator('.manual-open').first().getAttribute('href')).includes('/tacustav/'));
  assert.equal(await page.locator('.axel-guide').count(),3);
  assert.match(await page.locator('.axel-guide').first().innerText(),/Axel, site foreman/);
  assert.equal(await page.locator('.axel-guide img').first().getAttribute('src'),'/art/tacustav/axel-stavbyveduci.jpg');
  await page.screenshot({path:'test-results/tacustav-rules-mobile.png',fullPage:true});
  await page.locator('.language button').last().click();
  await page.getByText('Obsah balenia',{exact:true}).waitFor();
  assert.match(await page.locator('.web-rules .specs').innerText(),/30\+ minút/);
  assert.equal(await page.locator('.manual-links a[download]').first().getAttribute('href'),'/downloads/tacustav/rulebook-sk.pdf');
  assert.equal(await page.locator('.axel-guide strong').first().innerText(),'Axel, stavbyvedúci');
  for(const fold of await page.locator('.web-rules summary').all()) await fold.click();
  assert.equal(await page.locator('.inventory tbody tr').count(),16);
  assert.equal(await page.locator('.web-rules .gems figure').count(),4);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Expanded rules overflow mobile');
  await page.locator('.language button').first().click();
  await page.goto(`${origin}/?edition=classic`);
  await page.locator('.app-shell[data-edition="pat-a-mat"]').waitFor();
  await page.waitForFunction(()=>localStorage.getItem('wongo-edition')==='pat-a-mat');
  assert.equal(await workshop.getAttribute('src'),editions['pat-a-mat'].artwork);
  await page.goto(origin);
  await page.locator('.app-shell[data-edition="pat-a-mat"]').waitFor();
  await page.setViewportSize({width:1440,height:1000});
  await page.locator('.edition-switch select').selectOption('tacustav-2026');
  await page.locator('.workshop-intro').waitFor();
  await page.locator('.workshop-actions .primary-button').click();
  assert.equal(await page.locator('.workshop-intro').count(),0);
  await page.locator('.edition-switch select').selectOption('pat-a-mat');
  await page.goBack();
  await page.locator('.app-shell[data-edition="tacustav-2026"]').waitFor();
  await page.goForward();
  await page.locator('.app-shell[data-edition="pat-a-mat"]').waitFor();

  const noStorage=await context.newPage();
  await noStorage.addInitScript(()=>{
    Storage.prototype.getItem=()=>{throw new Error('Storage disabled');};
    Storage.prototype.setItem=()=>{throw new Error('Storage disabled');};
  });
  await noStorage.goto(`${origin}/?edition=tacustav-2026`);
  await noStorage.locator('[data-edition="tacustav-2026"] .workshop-intro').waitFor();
  await noStorage.goto(origin+'/?edition=pat-a-mat');
  await noStorage.locator('[data-edition="pat-a-mat"] .workshop-intro').waitFor();
  await noStorage.close();

  for (const [editionId, edition] of Object.entries(editions)) for (const lang of ['en', 'sk']) {
    await page.setViewportSize({ width: 1200, height: 1000 });
    await page.goto(`${origin}${edition.rulesPath}/rulebook-${lang}.html`);
    {
      assert.equal(await page.locator('.rulebook-cover').count(),1,'Bilingual rulebook needs its illustrated cover');
      await page.locator('.cover-art').evaluate(image=>image.decode());
      await page.screenshot({path:`test-results/${editionId}-cover-${lang}.png`});
    }
    assert.equal(await page.locator('.cover-access').getAttribute('href'),edition.url,'QR cover link points at wrong edition');
    await page.locator('.cover-qr').evaluate(image=>image.decode());
    assert.equal(await page.locator('.cover-art').getAttribute('src'),edition.artwork);
    assert.equal(await page.locator('.artwork img').count(),1,'The workbench and pieces share one photograph');
    assert.ok(await page.locator('.cover-art').evaluate(img=>Math.abs(img.naturalWidth/img.naturalHeight-210/229)<.001),'The workbench scene fits the cover without cropping');
    assert.ok((await page.locator('.cover-heading').textContent()).includes(edition.label));
    if(editionId==='tacustav-2026'){
      assert.equal(await page.locator('.sheet .axel-guide').count(),3,'Axel explains every rules page');
      await page.locator('.crew-photo-crop img').evaluateAll(images=>Promise.all(images.map(image=>image.decode())));
    } else {
      await assertWorkshopTips(page);
    }
    const specs=await page.locator('.cover-specs').innerText();
    assert.ok(specs.includes('2–8') && specs.includes('30+'));
    assert.equal(await page.locator('.sheet').count(),3);
    const quantities=await page.locator('.inventory tbody tr').evaluateAll(rows=>rows.map(row=>
      [Number(row.dataset.piece), ...[...row.querySelectorAll('td')].map(td=>Number(td.textContent))]));
    assert.deepEqual(quantities,pieces.map(p=>[p.id,p.quantity4,p.quantity8]));
    const manualViews=await page.locator('.inventory tbody tr svg').evaluateAll(nodes=>nodes.map(svg=>
      Array.from(svg.querySelectorAll('polygon'),polygon=>polygon.getAttribute('points'))));
    assert.deepEqual(tileViews,manualViews,'Piece geometry and orientation must agree with the manual');
    assert.equal(await page.locator('.example').getAttribute('data-card'),'D6-01-1-H');
    assert.equal(await page.locator('.layers text').count(),18);
    const printablePdf=await page.request.get(`${origin}${edition.rulesPath}/rulebook-${lang}.pdf`);
    assert.equal(printablePdf.status(),200);
    const contents=await printablePdf.body();
    assert.equal(contents.subarray(0,4).toString(),'%PDF');
    assert.equal(contents.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length,4);
    await page.emulateMedia({ media: 'print' });
    const overflow = await page.locator('.sheet').evaluateAll(sheets => sheets.map(sheet => {
      const folio = sheet.querySelector('.folio').getBoundingClientRect();
      const content = [...sheet.children].filter(el => !el.classList.contains('folio'));
      return Math.max(...content.map(el => el.getBoundingClientRect().bottom)) - folio.top;
    }));
    assert.ok(overflow.every(value => value < -8), `Rulebook ${lang} overlaps page footer: ${overflow}`);
    await page.pdf({ path: `test-results/${editionId}-rulebook-${lang}.pdf`, preferCSSPageSize: true, printBackground: true });
    await page.screenshot({ path: `test-results/${editionId}-rulebook-${lang}.png`, fullPage: true });
    await page.emulateMedia({ media: 'screen' });
  }
  assert.deepEqual(failures, [], 'Browser reported runtime errors or failed requests');
  const supplemental=JSON.parse(await readFile(new URL('../src/data/dice-puzzles.json',import.meta.url),'utf8'));
  await page.goto(`${origin}/?edition=classic&p=${supplemental[0].code}`);
  await page.locator('.viewer-heading').filter({hasText:supplemental[0].code}).waitFor();
  const deckSummary=await page.getByTestId('physical-deck-counts').innerText();
  assert.match(deckSummary,/210 × 100 mm · 48/);
  assert.equal(await page.getByTestId('physical-deck-counts').locator('a').first().getAttribute('href'),
    '/downloads/puzzles/Wongo-210x100-48-harkov.pdf');
  assert.match(deckSummary,/288/);assert.match(deckSummary,/902/);
  assert.equal(await page.locator('a[href="/downloads/puzzles/wongo-d6-expansion-13-36.pdf"]').count(),1);
  console.log(`Browser checks passed${remoteOrigin?' on '+origin:''}: manual solving, no-WebGL fallback, code errors, history, lookup, solution controls, downloads, eight-player rounds, mobile, rulebooks and physical print scale.`);
} catch (error) {
  if (page && !page.isClosed()) {
    await page.screenshot({path:'test-results/browser-failure.png',fullPage:true}).catch(()=>{});
    console.error('At:',page.url(),'Headings:',await page.getByRole('heading').allTextContents().catch(()=>[]),'Errors:',failures);
  }
  throw error;
} finally {
  await browser?.close();
  server?.kill();
}
