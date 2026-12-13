import { ArrowDownRight, BookOpen, Clock, Layers3, Users } from 'lucide-react';
import { editions, type EditionId } from '../lib/editions';
import { RealCrew } from './RealCrew';

export function WorkshopIntro({edition, language, onStart, onRules}: {edition:EditionId;language:'en'|'sk';onStart:()=>void;onRules:()=>void}) {
  const sk=language==='sk';
  const crew=edition==='tacustav-2026';
  const config=editions[edition];
  return <section className="workshop-intro" aria-label={config.name}>
    <div className="workshop-hero">
      <div className="workshop-copy">
        {crew?<><div className="workshop-wordmark">WONGO<span>× TAČUSTAV</span></div>
        <h1>{sk?'Robíme bordel.':'We make a mess.'}<br/><span>{sk?'Aby to zapadlo!':'Then make it fit!'}</span></h1></>:<>
          <div className="workshop-kicker">Wongo 3D · {sk?'Rodinná edícia':'Family edition'}</div>
          <h1>{config.label}</h1>
          <p className="workshop-motto">{sk?'Dvakrát meraj, raz skladaj!':'Measure twice, build once!'}</p>
        </>}
        <p className="workshop-lead">{sk
          ? 'Všetci skladáte naraz. Zakryte každé políčko presne do výšky dvoch kociek a zvolajte „Wongo!“'
          : 'Everyone plays at once. Cover every square exactly two cubes high, then call “Wongo!”'}</p>
        <div className="workshop-actions">
          <button className="primary-button" onClick={onStart}>{sk?'Otvoriť hlavolamy':'Explore puzzles'}<ArrowDownRight size={18}/></button>
          <button className="site-rules-link" onClick={onRules}><BookOpen size={16}/>{sk?'Pravidlá hry':'Game rules'}</button>
        </div>
        <div className="crew-specs">
          <span><Users size={16}/>{sk?'2–8 hráčov':'2–8 players'}</span>
          <span><Clock size={16}/>{sk?'30+ minút':'30+ minutes'}</span>
          <span><Layers3 size={16}/>{sk?'9 kôl':'9 rounds'}</span><span>{sk?'10+':'Ages 10+'}</span>
        </div>
      </div>
      {crew?<RealCrew language={language}/>:<figure className="workshop-portrait">
        <img src={config.artwork} width="2480" height="2704"
          alt={sk?'Pat a Mat pri krivej vtáčej búdke. Na stole sú tri karty, štyri dieliky, vrecúško s drahokamami, presýpacie hodiny a kocka.'
            :'Pat and Mat beside a crooked birdhouse. The workbench holds three cards, four puzzle pieces, a pouch of gems, a sand timer and a die.'}/>
      </figure>}
    </div>
  </section>;
}
