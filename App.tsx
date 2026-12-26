import {useState,useEffect,useRef} from 'react'
import {io,Socket} from 'socket.io-client'
import {Volume2,VolumeX,Users,Wifi,BookOpen,ArrowLeft,Eye,EyeOff,Vote,RotateCcw,Trophy} from 'lucide-react'
import {Lang,Key,tr} from './i18n.ts'
import {CATS} from './words.ts'
import {State,Settings,Action,View,newGame,act,view,alive,maxTraitors} from './game.ts'

const get=(k:string)=>{try{return localStorage.getItem(k)??''}catch{return ''}}
const put=(k:string,v:string)=>{try{localStorage.setItem(k,v)}catch{}}
let audio:AudioContext|undefined,muted=get('mute')==='1'
function beep(f=440){if(muted)return;audio??=new AudioContext();const o=audio.createOscillator(),g=audio.createGain();o.frequency.value=f;g.gain.setValueAtTime(.08,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.2);o.connect(g).connect(audio.destination);o.start();o.stop(audio.currentTime+.2)}
type T=(k:Key)=>string
const word=(c:number,w:number,l:Lang)=>CATS[c][w].split('|')[['hu','de','it'].indexOf(l)]
const Btn=({children,alt,...p}:React.ButtonHTMLAttributes<HTMLButtonElement>&{alt?:boolean})=><button {...p} className={'btn '+(alt?'alt':'')} onClick={e=>{beep();p.onClick?.(e)}}>{children}</button>

function Config({t,n,s,set}:{t:T;n:number;s:Settings;set:(s:Settings)=>void}){
  const sel=(label:Key,k:keyof Settings,opts:[number,string][])=><label className="block text-sm">{t(label)}
    <select className="field mt-1" value={s[k]} onChange={e=>set({...s,[k]:+e.target.value})}>{opts.map(([v,x])=><option key={v} value={v}>{x}</option>)}</select></label>
  return<div className="space-y-3">
    {sel('traitors','traitors',[1,2,3].slice(0,maxTraitors(n)).map(i=>[i,String(i)]))}
    {sel('cat','cat',t('cats').split(',').map((c,i)=>[i<8?i:-1,c]))}
    {sel('level','level',[[0,t('easy')],[1,t('hard')]])}
    {sel('time','time',[[30,'30 s'],[60,'60 s'],[90,'90 s'],[0,t('unlim')]])}
  </div>
}

function Timer({left,t}:{left:number;t:T}){
  const[end]=useState(()=>Date.now()+left*1000),[now,setNow]=useState(Date.now())
  useEffect(()=>{const i=setInterval(()=>setNow(Date.now()),250);return()=>clearInterval(i)},[])
  const s=Math.max(0,Math.ceil((end-now)/1000))
  useEffect(()=>{if(!s)beep(880)},[s])
  return<p className="neon text-center text-4xl font-black">{s||t('timeup')}</p>
}

function Role({v,t,lang,name,done}:{v:View;t:T;lang:Lang;name:string;done:()=>void}){
  const[open,setOpen]=useState(false)
  return<div className="card space-y-5"><h2 className="text-2xl font-black break-words">{name}</h2>
    {open?<><p className="text-lg">{v.traitor?t('youT'):t('youI')}</p>{!v.traitor&&<p className="neon text-3xl font-black break-words">{word(v.cat,v.word,lang)}</p>}
      <Btn onClick={done}><EyeOff/>{t('hide')}</Btn></>:<Btn onClick={()=>setOpen(true)}><Eye/>{t('show')}</Btn>}</div>
}

function Board({v,me,t,lang,send,host,local}:{v:View;me:string;t:T;lang:Lang;send:(a:Action)=>void;host:boolean;local:boolean}){
  const[ready,setReady]=useState(false)
  const name=(id:string)=>v.players.find(p=>p.id===id)?.name??''
  const wait=<p className="card">{t('wait')}</p>
  const skip=host&&!local&&<Btn alt onClick={()=>send({type:'skip'})}>{t('skip')}</Btn>
  const pass=(body:React.ReactNode)=>!local||ready?body:<div className="card space-y-4"><p>{t('pass')}</p><h2 className="neon text-3xl font-black break-words">{name(me)}</h2><Btn onClick={()=>setReady(true)}>OK</Btn></div>
  if(v.phase==='reveal')return<div className="space-y-4">{v.seen.includes(me)?wait:<Role v={v} t={t} lang={lang} name={name(me)} done={()=>send({type:'seen'})}/>}{skip}</div>
  if(v.phase==='talk')return<div className="space-y-4">
    {v.out.length>0&&<p className="text-center">{t('out')}: {v.out.map(name).join(', ')}</p>}
    <p className="card text-lg">{t('talk')}</p>{v.left>=0&&<Timer left={v.left} t={t}/>}
    {host?<Btn onClick={()=>send({type:'startVote'})}><Vote/>{t('toVote')}</Btn>:<p className="text-center">{t('waitHost')}</p>}</div>
  if(v.phase==='vote')return<div className="space-y-4">{v.tie&&<p className="text-center text-rose-400 font-bold">{t('tie')}</p>}
    {v.voted.includes(me)||v.out.includes(me)?wait:pass(<div className="space-y-2"><h2 className="text-center font-bold">{name(me)}: {t('vote')}</h2>
      {v.players.filter(p=>p.id!==me&&!v.out.includes(p.id)&&(!v.cands.length||v.cands.includes(p.id))).map(p=><Btn alt key={p.id} onClick={()=>send({type:'vote',target:p.id})}>{p.name}</Btn>)}</div>)}{skip}</div>
  if(v.phase==='guess')return<div className="space-y-3">{me===v.accused?pass(<div className="space-y-3"><h2 className="neon text-center text-2xl font-black">{t('guess')}</h2>{v.options.map(w=><Btn alt key={w} onClick={()=>send({type:'guess',word:w})}>{word(v.cat,w,lang)}</Btn>)}</div>):<p className="card">{t('guessing')} <b>{name(v.accused)}</b></p>}{skip}</div>
  return<div className="card win space-y-4"><Trophy className="mx-auto text-amber-300" size={72}/><h2 className="neon text-3xl font-black">{t(v.winner==='innocent'?'wI':'wT')}</h2>
    <p>{t('who')}: <b>{v.traitors.map(name).join(', ')}</b></p><p>{t('word')}: <b>{word(v.cat,v.word,lang)}</b></p>
    <p className="text-sm">{t('votes')}: {Object.entries(v.tally).map(([id,n])=>`${name(id)} ${n}`).join(', ')}</p></div>
}

const defaults:Settings={traitors:1,cat:-1,level:0,time:60}

function Local({t,lang}:{t:T;lang:Lang}){
  const[names,setNames]=useState<string[]>(['','','']),[s,setS]=useState(defaults),[g,setG]=useState<State|null>(null),[,tick]=useState(0)
  const used=useRef(new Set<string>())
  const start=()=>setG(newGame(names.map((n,i)=>({id:String(i),name:n.trim()||`${t('player')} ${i+1}`})),s,used.current))
  if(!g)return<div className="space-y-3"><label className="block text-sm">{t('count')}
      <select className="field mt-1" value={names.length} onChange={e=>setNames(Array.from({length:+e.target.value},(_,i)=>names[i]??''))}>{Array.from({length:10},(_,i)=><option key={i}>{i+3}</option>)}</select></label>
    {names.map((n,i)=><input key={i} className="field" maxLength={20} placeholder={`${t('player')} ${i+1}`} value={n} onChange={e=>setNames(names.map((x,j)=>j===i?e.target.value:x))}/>)}
    <Config t={t} n={names.length} s={s} set={setS}/><Btn onClick={start}>{t('start')}</Btn></div>
  const me=(g.phase==='reveal'?g.players.find(p=>!g.seen.includes(p.id))?.id
    :g.phase==='vote'?alive(g).find(p=>!g.votes[p.id])?.id
    :g.phase==='guess'?g.accused:'')??g.players[0].id
  return<div className="space-y-4"><Board key={g.phase+me+g.tie+Object.keys(g.votes).length} v={view(g,me)} me={me} t={t} lang={lang} host local send={a=>{act(g,me,a,true);tick(x=>x+1)}}/>
    {g.phase==='end'&&<><Btn onClick={start}><RotateCcw/>{t('again')}</Btn><Btn alt onClick={()=>setG(null)}>{t('back')}</Btn></>}</div>
}

type Room={code:string;me:string;host:string;players:{id:string;name:string;online:boolean}[];game:View|null}
function Online({t,lang}:{t:T;lang:Lang}){
  const[room,setRoom]=useState<Room|null>(null),[name,setName]=useState(get('name')),[code,setCode]=useState(get('code')),[err,setErr]=useState<Key|''>(''),[up,setUp]=useState(false),[s,setS]=useState(defaults)
  const sock=useRef<Socket|null>(null),joined=useRef('')
  const[token]=useState(()=>{const k=get('token')||Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');put('token',k);return k})
  useEffect(()=>{const x=io();sock.current=x
    x.on('connect',()=>{setUp(true);if(joined.current)x.emit('join',{code:joined.current,token})})
    x.on('disconnect',()=>setUp(false))
    x.on('room',(r:Room)=>{setRoom(r);setErr('');joined.current=r.code;put('code',r.code)})
    x.on('fail',(e:string)=>{setErr(e==='name'?'needName':e as Key);if(e==='noRoom'){joined.current='';setRoom(null)}})
    return()=>{x.emit('leave');x.disconnect()}},[token])
  const emit=(e:string,d?:unknown)=>sock.current?.emit(e,d)
  const join=(c:string)=>{put('name',name);emit('join',{code:c,name,token})}
  const host=room?.me===room?.host
  return<div className="space-y-3">{!up&&<p>{t('reconnect')}</p>}{err&&<p role="alert" className="text-rose-400 font-bold">{t(err)}</p>}
    {!room?<><input className="field" maxLength={20} placeholder={t('name')} value={name} onChange={e=>setName(e.target.value)}/><Btn onClick={()=>join('')}>{t('create')}</Btn>
      <input className="field uppercase" maxLength={5} placeholder={t('code')} value={code} onChange={e=>setCode(e.target.value.toUpperCase())}/><Btn alt disabled={!code} onClick={()=>join(code)}>{t('join')}</Btn></>
    :<><p className="text-center">{t('code')}: <b className="neon text-3xl tracking-widest">{room.code}</b></p>
      {room.game?<><Board key={room.game.phase+String(room.game.tie)} v={room.game} me={room.me} t={t} lang={lang} host={host} local={false} send={a=>emit('act',a)}/>
        {room.game.phase==='end'&&(host?<Btn onClick={()=>emit('lobby')}><RotateCcw/>{t('again')}</Btn>:<p className="text-center">{t('waitHost')}</p>)}</>
      :<><ul className="space-y-1">{room.players.map(p=><li key={p.id} className="field break-words">{p.name}{p.id===room.host&&` (${t('host')})`}{!p.online&&` (${t('offline')})`}</li>)}</ul>
        {host?<><Config t={t} n={room.players.length} s={s} set={setS}/><Btn disabled={room.players.length<3} onClick={()=>emit('start',s)}>{t('start')}</Btn>{room.players.length<3&&<p>{t('need3')}</p>}</>:<p>{t('waitHost')}</p>}</>}</>}
  </div>
}

export default function App(){
  const[lang,setLang]=useState<Lang>(()=>(['hu','de','it'].includes(get('lang'))?get('lang'):'hu') as Lang)
  const[page,setPage]=useState<'menu'|'rules'|'local'|'online'>('menu'),[off,setOff]=useState(muted)
  const t:T=k=>tr(lang,k)
  useEffect(()=>{put('lang',lang);document.documentElement.lang=lang;document.title=tr(lang,'title')},[lang])
  return<main className="mx-auto max-w-md p-4 space-y-4">
    <header className="flex justify-between gap-2">
      {page!=='menu'?<button aria-label={t('back')} onClick={()=>setPage('menu')}><ArrowLeft/></button>:<span/>}
      <div className="flex gap-3"><button aria-label={t('sound')} aria-pressed={!off} onClick={()=>{muted=!off;put('mute',muted?'1':'0');setOff(muted)}}>{off?<VolumeX/>:<Volume2/>}</button>
      <select aria-label={t('lang')} className="field !w-auto !p-1" value={lang} onChange={e=>setLang(e.target.value as Lang)}><option value="hu">🇭🇺 Magyar</option><option value="de">🇩🇪 Deutsch</option><option value="it">🇮🇹 Italiano</option></select></div>
    </header>
    <h1 className={'neon text-center font-black '+(page==='menu'?'text-4xl py-12':'text-2xl')}>{t('title')}</h1>
    {page==='menu'&&<nav className="space-y-4"><Btn onClick={()=>setPage('local')}><Users/>{t('local')}</Btn><Btn onClick={()=>setPage('online')}><Wifi/>{t('online')}</Btn><Btn alt onClick={()=>setPage('rules')}><BookOpen/>{t('rules')}</Btn></nav>}
    {page==='rules'&&<p className="card whitespace-pre-line !text-left leading-relaxed">{t('r')}</p>}
    {page==='local'&&<Local t={t} lang={lang}/>}
    {page==='online'&&<Online t={t} lang={lang}/>}
  </main>
}
