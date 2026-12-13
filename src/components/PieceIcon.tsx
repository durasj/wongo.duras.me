import { cardPolygons } from '../../scripts/lib/card-view.mjs';
import { pieces, type Piece, type Voxel } from '../lib/pieces';
import manifest from '../../public/downloads/pieces/manifest.json?raw';

// Match the card and manual orientation for all static thumbnails. During
// practice, render exactly the rotation selected by the player.
const printed = JSON.parse(manifest).pieces as {id:number; printCubes:Voxel[]}[];
const icons = new Map(printed.map(p=>[p.id,cardPolygons(p.printCubes)]));
const highContrast = new Set(pieces.filter(p=>p.color==='red'||p.color==='blue').map(p=>p.id));

export function PieceIcon({piece,orientation}:{piece:Piece;orientation?:Voxel[]}) {
  const {minX,minY,w,h,shapes} = orientation?cardPolygons(orientation,false):icons.get(piece.id)!;
  const dark = highContrast.has(piece.id);
  return <svg className="piece-icon" data-piece={piece.id} viewBox={[minX,minY,w,h].join(' ')}
    aria-hidden="true" stroke={dark?'#fff':'#29312f'} strokeLinejoin="round" strokeWidth={dark?1.5:1.1}>
    {shapes.map(({points,shade},index)=>{
      const rgb = [1,3,5].map(i=>Math.min(255,Math.round(parseInt(piece.hex.slice(i,i+2),16)*shade)));
      return <polygon key={index} points={points.map(p=>p.join(',')).join(' ')} fill={'rgb('+rgb.join(',')+')'}/>;
    })}
  </svg>;
}
