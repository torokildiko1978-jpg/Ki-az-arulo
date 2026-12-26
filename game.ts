import {CATS} from './words.ts'
export type Settings={traitors:number;cat:number;level:number;time:number}
export type Player={id:string;name:string}
export type Phase='reveal'|'talk'|'vote'|'guess'|'end'
export type State={players:Player[];s:Settings;phase:Phase;traitors:string[];out:string[];cat:number;word:number;seen:string[];votes:Record<string,string>;cands:string[];accused:string;options:number[];endsAt:number;winner:''|'innocent'|'traitor';tally:Record<string,number>;tie:boolean}
export type Action={type:'seen'|'startVote'|'skip'}|{type:'vote';target:string}|{type:'guess';word:number}
export const maxTraitors=(n:number)=>Math.max(1,Math.min(3,Math.floor((n-1)/2)))
const rnd=(n:number)=>{const a=new Uint32Array(1);crypto.getRandomValues(a);return a[0]%n}
const shuffle=<T,>(a:T[])=>{const r=[...a];for(let i=r.length-1;i>0;i--){const j=rnd(i+1);[r[i],r[j]]=[r[j],r[i]]}return r}
export function newGame(players:Player[],s:Settings,used:Set<string>):State{
  const cat=s.cat>=0&&s.cat<CATS.length?s.cat:rnd(CATS.length),half=CATS[cat].length/2
  const pool=[...Array(half).keys()].map(i=>i+(s.level?half:0))
  let free=pool.filter(i=>!used.has(cat+':'+i))
  if(!free.length){pool.forEach(i=>used.delete(cat+':'+i));free=pool}
  const word=free[rnd(free.length)];used.add(cat+':'+word)
  const n=Math.max(1,Math.min(s.traitors|0,maxTraitors(players.length)))
  return{players,s,phase:'reveal',traitors:shuffle(players).slice(0,n).map(p=>p.id),out:[],cat,word,seen:[],votes:{},cands:[],accused:'',options:[],endsAt:0,winner:'',tally:{},tie:false}
}
export const alive=(g:State)=>g.players.filter(p=>!g.out.includes(p.id))
const talk=(g:State)=>{g.phase='talk';g.endsAt=g.s.time?Date.now()+g.s.time*1000:0;g.votes={};g.cands=[];g.accused=''}
const end=(g:State,w:'innocent'|'traitor')=>{g.phase='end';g.winner=w}
function count(g:State){
  const t:Record<string,number>={};Object.values(g.votes).forEach(v=>t[v]=(t[v]||0)+1)
  g.tally=t;g.votes={}
  const max=Math.max(0,...Object.values(t)),top=Object.keys(t).filter(k=>t[k]===max)
  g.tie=top.length!==1
  if(g.tie){g.cands=top;return}
  g.accused=top[0]
  if(!g.traitors.includes(g.accused))return end(g,'traitor')
  g.phase='guess'
  g.options=shuffle([g.word,...shuffle([...CATS[g.cat].keys()].filter(i=>i!==g.word)).slice(0,5)])
}
function caught(g:State){
  g.out.push(g.accused)
  if(g.traitors.every(x=>g.out.includes(x)))end(g,'innocent');else talk(g)
}
export function act(g:State,who:string,a:Action,host:boolean){
  const me=alive(g).some(p=>p.id===who)
  if(a.type==='seen'&&g.phase==='reveal'&&me&&!g.seen.includes(who)){g.seen.push(who);if(g.seen.length===g.players.length)talk(g)}
  else if(a.type==='startVote'&&g.phase==='talk'&&host){g.phase='vote';g.tally={};g.tie=false}
  else if(a.type==='vote'&&g.phase==='vote'&&me&&!g.votes[who]&&a.target!==who&&alive(g).some(p=>p.id===a.target)&&(!g.cands.length||g.cands.includes(a.target))){
    g.votes[who]=a.target
    if(alive(g).every(p=>g.votes[p.id]))count(g)
  }
  else if(a.type==='guess'&&g.phase==='guess'&&who===g.accused&&g.options.includes(a.word)){if(a.word===g.word)end(g,'traitor');else caught(g)}
  else if(a.type==='skip'&&host){
    if(g.phase==='reveal')talk(g);else if(g.phase==='vote')count(g);else if(g.phase==='guess')caught(g)
  }
}
export function view(g:State,me:string){
  const over=g.phase==='end',tr=g.traitors.includes(me)
  return{players:g.players,out:g.out,phase:g.phase,cat:g.cat,seen:g.seen,voted:Object.keys(g.votes),cands:g.cands,accused:g.accused,tally:over?g.tally:{},tie:g.tie,winner:g.winner,
    traitor:tr,word:over||!tr?g.word:-1,traitors:over?g.traitors:[],options:g.phase==='guess'&&me===g.accused?g.options:[],
    left:g.endsAt?Math.max(0,Math.ceil((g.endsAt-Date.now())/1000)):-1}
}
export type View=ReturnType<typeof view>
