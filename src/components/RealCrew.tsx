import { editions } from '../lib/editions';

// Match the manual. The four painters face the wall, with Axel at the bench.
export function RealCrew({language}:{language:'en'|'sk'}) {
  const sk=language==='sk';
  return <figure className="workshop-portrait">
        <img src={editions['tacustav-2026'].artwork} width="2480" height="2704"
          alt={sk?'Axel v prilbe s nápisom STAVBYVEDÚCI za stolom s dielikmi. Maliari sú otočení chrbtom.'
          :'Axel in his site foreman’s hard hat behind the puzzle pieces on the workbench. The painters face the wall.'}/>
      </figure>;
}
