import {WebSocketServer,WebSocket,type VerifyClientCallbackSync} from 'ws';
import type {SlurmSnapshot} from '../../packages/slurm-feed';
import {collectSlurm} from './adapter';
import {fixtureSnapshot} from './fixture';

const mode=process.argv[2];
if(mode!=='--fixture'&&mode!=='--live')throw Error('Choisir explicitement --fixture ou --live');
const fixture=mode==='--fixture';
const hosts=new Set(['127.0.0.1:8788','localhost:8788']);
const origins=new Set(['http://127.0.0.1:5173','http://localhost:5173','http://127.0.0.1:4173','http://localhost:4173']);
const verifyClient:VerifyClientCallbackSync=({origin,req})=>hosts.has(req.headers.host??'')&&(!origin||origins.has(origin));
const feed=new WebSocketServer({
  host:'127.0.0.1',port:8788,maxPayload:1024,perMessageDeflate:false,
  verifyClient,
});
const intervalMs=15000;
let latest:SlurmSnapshot|undefined,sequence=0,refreshInProgress=false;
let timer:ReturnType<typeof setTimeout>|undefined;
function emit(ws:WebSocket,json:string){
  if(ws.readyState!==WebSocket.OPEN)return;
  if(ws.bufferedAmount>4*1024*1024){ws.close(1013,'Client trop lent');return;}
  ws.send(json);
}
feed.on('connection',ws=>{
  if(latest)emit(ws,JSON.stringify(latest));
  if(!timer)void refresh();
});
async function refresh(){
  if(refreshInProgress||!feed.clients.size)return;
  refreshInProgress=true;
  try{
    latest=fixture?fixtureSnapshot(sequence):await collectSlurm(sequence);
    sequence++;
    const json=JSON.stringify(latest);
    for(const ws of feed.clients)emit(ws,json);
  }catch(error){
    // Retain original timestamp on failure; a client can flag it as stale.
    console.error(error instanceof Error?error.message:'Collecte Slurm échouée');
  }finally{
    refreshInProgress=false;
    timer=setTimeout(()=>{timer=undefined;void refresh();},intervalMs);
  }
}
feed.on('close',()=>{if(timer)clearTimeout(timer);});
console.log('Flux ClusterScape Slurm '+(fixture?'exemple synthétique':'lecture seule')+' : ws://127.0.0.1:8788');
