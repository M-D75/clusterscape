import {CanvasTexture,SRGBColorSpace} from 'three';

// Shared hatch and question mark for an installed resource with missing telemetry.
let unknownTexture:CanvasTexture|undefined;
export function unknownPlaque(){
 if(unknownTexture)return unknownTexture;
 const canvas=document.createElement('canvas');
 canvas.width=256;canvas.height=80;
 const ctx=canvas.getContext('2d')!;
 ctx.fillStyle='#19232c';ctx.fillRect(0,0,256,80);
 ctx.strokeStyle='#677883';ctx.lineWidth=7;
 for(let x=-80;x<256;x+=24){
   ctx.beginPath();ctx.moveTo(x,80);ctx.lineTo(x+65,0);ctx.stroke();
 }
 ctx.fillStyle='#19232c';ctx.fillRect(97,3,62,74);
 ctx.fillStyle='#fff3d8';ctx.textAlign='center';ctx.font='bold 70px sans-serif';ctx.fillText('?',128,65);
 unknownTexture=new CanvasTexture(canvas);
 unknownTexture.colorSpace=SRGBColorSpace;
 return unknownTexture;
}
