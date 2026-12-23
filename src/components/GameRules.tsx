import { useMemo } from 'react';
import { ArrowDownToLine, ArrowUpRight, Printer } from 'lucide-react';
import { editions, type EditionId } from '../lib/editions';
import { printDeck } from '../lib/printDeck';
import deck from '../data/dice-cards.json';

type Language = 'sk'|'en';

// Use the exact pages bundled for printing, including the inventory projections,
// example and scoring. Only the local, build-time templates are inserted.
const manuals = import.meta.glob<string>('/public/downloads/**/rulebook-*.html',
  {eager:true,query:'?raw',import:'default'});

function readManual(edition:EditionId,language:Language) {
  const {rulesPath} = editions[edition];
  const html = manuals['/public'+rulesPath+'/rulebook-'+language+'.html'];
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const cover = doc.querySelector('.cover-art')!;
  const specs = doc.querySelector('.cover-specs')!.textContent;
  const title = doc.querySelector('.cover-heading b')!.textContent;
  const goal = doc.querySelector('.goal')!;
  const intro = goal.innerHTML;
  goal.remove();
  doc.querySelectorAll('.brand,.folio').forEach(node=>node.remove());
  // Keep the solution closed until someone explicitly asks for it.
  for(const [selector,label] of [
    ['.inventory',language==='sk'?'Počty podľa tvaru':'Quantities by shape'],
    ['.example',language==='sk'?'Ukázať príklad riešenia':'Show an example solution']
  ]) {
    const section = doc.querySelector(selector)!;
    const fold = doc.createElement('details');
    const summary = doc.createElement('summary');
    summary.textContent=label;
    section.replaceWith(fold);
    fold.append(summary,section);
    if(selector==='.example')fold.append(doc.querySelector('.page-3 .guide')!);
  }
  return {title,specs,intro,alt:cover.getAttribute('alt')!,
    body:Array.from(doc.querySelectorAll('.sheet'), sheet=>sheet.outerHTML).join('')};
}

export function GameRules({edition,language}:{edition:EditionId;language:Language}) {
  const sk = language==='sk';
  const config = editions[edition];
  const guide = useMemo(()=>readManual(edition,language),[edition,language]);
  const languages:Language[] = sk?['sk','en']:['en','sk'];
  return <article className="web-rules">
    <header className="manual-head">
      <div>
        <h1>{guide.title}</h1>
        <p className="specs">{guide.specs}</p>
        <div className="manual-goal" dangerouslySetInnerHTML={{__html:guide.intro}}/>
        <div className="manual-links">
          {languages.map(lang=><div key={lang}>
            <a className="manual-open" href={config.rulesPath+'/rulebook-'+lang+'.html'} lang={lang} target="_blank" rel="noreferrer">
              {lang==='sk'?'Slovenské pravidlá':'English rulebook'}<ArrowUpRight size={16}/>
            </a>
            <a href={config.rulesPath+'/rulebook-'+lang+'.pdf'} download aria-label={(sk?'Stiahnuť PDF ':'Download PDF ')+lang.toUpperCase()}>
              <ArrowDownToLine size={16}/>PDF · {lang.toUpperCase()}
            </a>
          </div>)}
        </div>
        <a className="card-download" href={printDeck.href} download>
          <Printer size={16}/>{sk?'Karty D6 na tlač':'Printable D6 cards'} · {deck.doubleSidedCards} {sk?'kariet':'cards'} · {printDeck.size} · {printDeck.sheets} {sk?'hárkov':'sheets'}
        </a>
      </div>
      <img className="manual-art" src={config.artwork} alt={guide.alt}/>
    </header>
    <div className="manual-body" key={edition+language} dangerouslySetInnerHTML={{__html:guide.body}}/>
  </article>;
}
