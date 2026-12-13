import { editions } from '../lib/editions';

// Match the manual. The four painters face the wall, with Axel at the bench.
export function RealCrew({language}:{language:'en'|'sk'}) {
  const sk=language==='sk';
  return <figure className="workshop-portrait">
        <img src={editions['tacustav-2026'].artwork} width="2480" height="2704"
          alt={sk?'Axel v prilbe s nápisom STAVBYVEDÚCI pred maliarmi otočenými k stene. Na stole sú tri karty, štyri dieliky, vrecúško s drahokamami, presýpacie hodiny a kocka.'
          :'Axel in his site foreman’s hard hat in front of the painters facing the wall. The workbench holds three cards, four puzzle pieces, a pouch of gems, a sand timer and a die.'}/>
      </figure>;
}
