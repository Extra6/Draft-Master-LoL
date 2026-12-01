// Auditoría: ¿el valor de línea 1v1 del motor se relaciona con los resultados reales de esos cruces en ladder?
// Correr con DM_DISABLE_LADDER=1 (para no medir el propio ajuste de ladder). Lee solo src/data/ladderMeta.json.
import { evaluateSoloLaneValue } from '../src/utils/laneValueEngine';
import raw from '../src/data/ladderMeta.json';
const lane: Record<string,[number,number]> = (raw as any).lane;
const resid:number[]=[], xr:number[]=[]; const xs:number[]=[], ys:number[]=[], ws:number[]=[]; const byRole:Record<string,{x:number[];y:number[]}>={};
for (const [k,[n,w]] of Object.entries(lane)) {
  const [role,a,b]=k.split('|'); if (role==='ADC'||role==='SUPPORT') continue; // 1v1 solo: TOP/JUNGLE/MID
  if (n<15) continue;
  let v:number; try { v=evaluateSoloLaneValue({championId:a,role:role as any},{championId:b,role:role as any}).laneValue; } catch { continue; }
  const wr=(w+20)/(n+40);
  const ca:any=(raw as any).champions[a],cb:any=(raw as any).champions[b]; const wa=(ca.roleWins[role]??0)/(ca.roles[role]||1), wb=(cb.roleWins[role]??0)/(cb.roles[role]||1);
  resid.push((w/n)-(wa+(1-wb)-0.5)); xr.push(v);
  xs.push(v); ys.push(wr); ws.push(n); (byRole[role] ||= {x:[],y:[]}).x.push(v); byRole[role].y.push(wr);
}
const corr=(x:number[],y:number[])=>{const n=x.length,mx=x.reduce((a,b)=>a+b)/n,my=y.reduce((a,b)=>a+b)/n;let sxy=0,sx=0,sy=0;for(let i=0;i<n;i++){sxy+=(x[i]-mx)*(y[i]-my);sx+=(x[i]-mx)**2;sy+=(y[i]-my)**2}return sxy/Math.sqrt(sx*sy)};
console.log('pares',xs.length,'corr global',corr(xs,ys).toFixed(3));
console.log('corr con residuo (quita fuerza general de cada campeón):',corr(xr,resid).toFixed(3));
for (const r of Object.keys(byRole)) console.log(r,byRole[r].x.length,corr(byRole[r].x,byRole[r].y).toFixed(3));
// ¿Antisimetría (a vs b) = 100 − (b vs a)?
let d=0,c=0; for (const k of Object.keys(lane)) { const [role,a,b]=k.split('|'); if(role==='ADC'||role==='SUPPORT'||a>b) continue; try{const v1=evaluateSoloLaneValue({championId:a,role:role as any},{championId:b,role:role as any}).laneValue, v2=evaluateSoloLaneValue({championId:b,role:role as any},{championId:a,role:role as any}).laneValue; d+=Math.abs(v1+v2-100); c++; if(c>400)break;}catch{} }
console.log('asimetría media |v(a,b)+v(b,a)-100|:',(d/c).toFixed(2),'en',c,'pares');

{
// ---- Nivel campeón: ¿los campeones con mayor valor de línea medio ganan más en su rol?
console.log('\nNivel campeón (valor de línea medio contra los 15 rivales más jugados del rol):');
const ch:any=(raw as any).champions;
const corr2=(x:number[],y:number[])=>{const n=x.length,mx=x.reduce((a,b)=>a+b)/n,my=y.reduce((a,b)=>a+b)/n;let sxy=0,sx=0,sy=0;for(let i=0;i<n;i++){sxy+=(x[i]-mx)*(y[i]-my);sx+=(x[i]-mx)**2;sy+=(y[i]-my)**2}return sxy/Math.sqrt(sx*sy)};
for (const role of ['TOP','JUNGLE','MID']) {
  const list=Object.keys(ch).filter(id=>(ch[id].roles[role]??0)>=60).sort((a,b)=>ch[b].roles[role]-ch[a].roles[role]);
  const field=list.slice(0,15); const xs:number[]=[], ys:number[]=[]; const rows:any[]=[];
  for (const id of list) {
    let s=0,c=0; for (const o of field) { if (o===id) continue; try { s+=evaluateSoloLaneValue({championId:id,role:role as any},{championId:o,role:role as any}).laneValue; c++; } catch {} }
    if (!c) continue; const base=s/c, n=ch[id].roles[role], wr=(ch[id].roleWins[role]+20)/(n+40);
    xs.push(base); ys.push(wr); rows.push([id,base,wr]);
  }
  console.log(role,'campeones',xs.length,'corr(valor de línea medio, winrate)',corr2(xs,ys).toFixed(3));
  rows.sort((a,b)=>b[1]-a[1]); console.log('  mayor valor de línea:',rows.slice(0,5).map(r=>`${r[0]} ${r[1].toFixed(0)}/${(r[2]*100).toFixed(1)}%`).join(', '));
  console.log('  menor valor de línea:',rows.slice(-5).map(r=>`${r[0]} ${r[1].toFixed(0)}/${(r[2]*100).toFixed(1)}%`).join(', '));
}

}
