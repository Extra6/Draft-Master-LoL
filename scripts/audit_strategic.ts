import { DraftState, Role } from '../src/types';
import { recommendDecision, compareCandidates } from '../src/engines/decision';
const roles: Role[] = ['TOP','JUNGLE','MID','ADC','SUPPORT'];
const empty = () => roles.map(role => ({ championId: null, role, isAssigned: false })) as any[];
export function mk(blue:[string,Role][], red:[string,Role][], bb:string[], rb:string[], turn:number, redConfirmed=true): DraftState {
  const b=empty(), r=empty();
  blue.forEach(([id,role],i)=>{const s=b.find(x=>x.role===role);s.championId=id;s.isAssigned=true;s.pickNumber=i+1;});
  red.forEach(([id,role],i)=>{const s=r.find(x=>x.role===role);s.championId=id;s.isAssigned=redConfirmed;s.pickNumber=i+1;});
  return { bluePicks:b, redPicks:r, blueBans:bb, redBans:rb, turnIndex:turn, playerSide:'BLUE' } as DraftState;
}
export function show(title:string, d:DraftState, n=6){
  const r = recommendDecision(d, undefined, { preset:'EQUILIBRADO' });
  console.log(`\n=== ${title} | turno ${r.turn?.type}/${r.turn?.side} | conf ${r.confidence.value} ${r.confidence.label} | uninformed=${r.uninformedBoard} noSig=${r.differencesNotSignificant}`);
  for (const o of r.all.slice(0,n)) console.log(`  ${o.rank}. ${o.championName}${o.action.role?'/'+o.action.role:''} ${o.classification} S=${o.searchValue.toFixed(1)} E=${o.expectedValue.toFixed(1)} I=${o.immediateValue.toFixed(1)} L=${o.laneValue.toFixed(1)} C=${o.compositionValue.toFixed(1)} O=${o.overallValue.toFixed(1)} risk=${o.lossRiskIfWaiting.toFixed(2)}`);
  return r;
}
if (process.argv[1].includes('audit_strategic')) {
  show('1 vacío', mk([],[],[],[],0));
}
