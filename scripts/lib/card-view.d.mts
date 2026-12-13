type Cube = [number,number,number];
export function projectCubePoint(cube:Cube): [number,number];
export function cardPolygons(cubes:Cube[], chooseView?:boolean): {
  minX:number; minY:number; w:number; h:number;
  shapes:{points:[number,number][];shade:number}[];
};
