import express from 'express'
import {createServer} from 'node:http'
import {Server,Socket} from 'socket.io'
import {randomUUID} from 'node:crypto'
import {newGame,act,view,State,Settings} from './game.ts'
type P={id:string;token:string;name:string;sid:string}
type Room={code:string;host:string;players:P[];game?:State;used:Set<string>;touched:number}
const app=express(),http=createServer(app),io=new Server(http,{maxHttpBufferSize:4096})
app.use(express.static('dist'))
const rooms=new Map<string,Room>(),where=new Map<string,{r:Room;p:P}>()
function send(r:Room){
  r.touched=Date.now()
  for(const p of r.players)if(p.sid)io.to(p.sid).emit('room',{code:r.code,me:p.id,host:r.host,
    players:r.players.map(x=>({id:x.id,name:x.name,online:!!x.sid})),game:r.game?view(r.game,p.id):null})
}
function leave(s:Socket){
  const w=where.get(s.id);if(!w)return
  where.delete(s.id);const{r,p}=w;if(p.sid!==s.id)return
  p.sid=''
  if(r.host===p.id)r.host=r.players.find(x=>x.sid)?.id??r.host
  send(r)
}
io.on('connection',s=>{
  s.on('join',(d:any)=>{
    const name=String(d?.name??'').trim().slice(0,20),token=String(d?.token??'')
    if(token.length<10)return
    let code=String(d?.code??'').toUpperCase()
    if(!code){
      if(!name)return s.emit('fail','name')
      do code=randomUUID().slice(0,5).toUpperCase();while(rooms.has(code))
      rooms.set(code,{code,host:'',players:[],used:new Set(),touched:Date.now()})
    }
    const r=rooms.get(code);if(!r)return s.emit('fail','noRoom')
    let p=r.players.find(x=>x.token===token)
    if(!p){
      if(!name)return s.emit('fail','name')
      if(r.game)return s.emit('fail','started')
      if(r.players.length>=12)return s.emit('fail','full')
      if(r.players.some(x=>x.name.toLowerCase()===name.toLowerCase()))return s.emit('fail','taken')
      p={id:randomUUID(),token,name,sid:''};r.players.push(p)
    }
    leave(s);p.sid=s.id;where.set(s.id,{r,p})
    if(!r.players.some(x=>x.id===r.host&&x.sid))r.host=p.id
    send(r)
  })
  s.on('start',(x:Settings)=>{
    const w=where.get(s.id);if(!w||w.r.host!==w.p.id||(w.r.game&&w.r.game.phase!=='end'))return
    const list=w.r.players.filter(p=>p.sid)
    if(list.length<3)return s.emit('fail','need3')
    w.r.players=list
    w.r.game=newGame(list.map(({id,name})=>({id,name})),{traitors:Number(x?.traitors)||1,cat:Number(x?.cat),level:x?.level?1:0,time:[0,30,60,90].includes(x?.time)?x.time:60},w.r.used)
    send(w.r)
  })
  s.on('lobby',()=>{const w=where.get(s.id);if(w&&w.r.host===w.p.id){w.r.game=undefined;send(w.r)}})
  s.on('act',(a:any)=>{const w=where.get(s.id);if(w?.r.game&&a){act(w.r.game,w.p.id,a,w.r.host===w.p.id);send(w.r)}})
  s.on('leave',()=>{const w=where.get(s.id);leave(s);if(w&&!w.r.game){w.r.players=w.r.players.filter(p=>p!==w.p);send(w.r)}})
  s.on('disconnect',()=>leave(s))
})
setInterval(()=>rooms.forEach((r,c)=>{if(!r.players.some(p=>p.sid)&&Date.now()-r.touched>36e5)rooms.delete(c)}),6e5)
http.listen(Number(process.env.PORT)||3000,'0.0.0.0',()=>console.log('OK'))
