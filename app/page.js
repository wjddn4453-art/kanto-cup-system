'use client';

import { useEffect, useMemo, useState, useRef } from 'react';
import { supabase } from '@/lib/supabase/client';
import { Shield, Trees, WandSparkles, Crosshair, HeartHandshake, Users, Gavel, Dices, Settings, Trophy, UserRoundCog, RotateCcw, Save, History, Sparkles, Plus, Trash2, Maximize2, Wifi, WifiOff, KeyRound, List, Volume2, VolumeX, Copy, LogOut, X, Link2 } from 'lucide-react';

const KEY = 'gochubat-v404';
const UNDO_KEY = 'gochubat-v404-undo';
const PLAYER_SLOT_KEY = 'gochubat-v404-player-slots';
const PLAYER_LIBRARY_KEY_STORAGE = 'gochubat-player-library-key';
const TOURNAMENT_SLOT_KEY = 'gochubat-v404-tournament-slots';
const ROOM_SESSION_KEY = 'gochubat-temporary-room-v2';
const lane=value=>({TOP:'탑',JUG:'정글',JG:'정글',MID:'미드',ADC:'원딜',AD:'원딜',SUP:'서폿',ALL:'전체'}[value]??value);
const ROLES = ['TOP','JUG','MID','ADC','SUP','올라이너'];
const TIERS = ['챌린저','그랜드마스터','마스터+','마스터-','다이아몬드','에메랄드','플래티넘','골드','실버','브론즈','아이언'];
const DEFAULT_TITLE = '요들랜드 경매';
const DEFAULT_SETTINGS = {
  title: DEFAULT_TITLE, teamCount: 4,
  auctionMode: 'regular',autoClock:true,clockSeconds:10,clockSound:true,autoPass:true,
  density:'normal',ids:true,showCost:true,mutedTick:false,volume: 48, voice:'velvet', backdrop:'polar', light:65, sound: true, animation: true, rouletteSeconds: 4.5,
  bidSteps: [10,20,50,100],
  teamNames: ['1팀','2팀','3팀','4팀'],
  teamPoints: [1000,1000,1000,1000]
};

const TIER_SCORE = {'챌린저':1000,'그랜드마스터':900,'마스터+':825,'마스터-':775,'다이아몬드':700,'에메랄드':600,'플래티넘':500,'골드':400,'실버':300,'브론즈':200,'아이언':100};
function normalizeTier(tier){
  const lp=String(tier).replace(/\s/g,'').match(/^(?:M|마스터)(\d+)(?:LP|점)?$/i);
  if(lp)return Number(lp[1])>=300?'마스터+':'마스터-';
  if(tier==='M+')return '마스터+';
  if(tier==='마스터') return '마스터-';
  return TIERS.includes(tier)?tier:'마스터-';
}
function secureRandomIndex(length){
  if(length<=1) return 0;
  try{const a=new Uint32Array(1);crypto.getRandomValues(a);return a[0]%length;}catch{return Math.floor(Math.random()*length)}
}
function shuffled(list){
  const a=[...list];
  for(let i=a.length-1;i>0;i--){const j=secureRandomIndex(i+1);[a[i],a[j]]=[a[j],a[i]]}
  return a;
}
function averageTier(roster=[]){
  if(!roster.length)return '미정';
  const avg=roster.reduce((sum,p)=>sum+(TIER_SCORE[p.tier]||0),0)/roster.length;
  return Object.entries(TIER_SCORE).sort((a,b)=>Math.abs(a[1]-avg)-Math.abs(b[1]-avg))[0]?.[0]||'미정';
}

const DEFAULT_PLAYERS = [];

function normalizeSettings(settings) {
  const merged={...DEFAULT_SETTINGS,...settings};
  if(!merged.title||merged.title==='고추밭 내전')merged.title=DEFAULT_TITLE;
  return merged;
}

function makeTeams(settings, old = []) {
  return Array.from({length: settings.teamCount}, (_, i) => ({
    id: old[i]?.id ?? i + 1,
    name: settings.teamNames[i] || `${i+1}팀`,
    points: Number(old[i]?.points ?? settings.teamPoints[i] ?? 1000),
    roster: Array.isArray(old[i]?.roster) ? old[i].roster : [],
    colorIndex: Number(old[i]?.colorIndex ?? i)
  }));
}


function TournamentTitle({title=DEFAULT_TITLE}) {
  const match = String(title).match(/^(제)(\d+)(회)(.*)$/);
  if (!match) return <span className="tournament-title-text">{title}</span>;
  return <span className="tournament-title-text" aria-label={title}>
    <span className="title-prefix">{match[1]}</span>
    <span className="title-number">{match[2]}</span>
    <span className="title-suffix">{match[3]}</span>
    <span className="title-name">{match[4]}</span>
  </span>;
}

function AppShell({active,setActive,settings,children,roomStatus,onOpenRoom,onOpenLobby,onDisconnect,onCopyAdmin,onDeleteRoom,onBroadcast}) {
  const menu = [
    ['auction','경매 화면'],
    ['list','전체목록'],
    ['teams','팀 목록'],
    ['players','선수 관리'],
    ['settings','설정']
  ];
  return <main {...skin(settings)} className="single-shell">
    <header className="single-topbar">
      <div className="single-brand">
        <div className="single-ball">🍄</div>
        <div><small>YORDLELAND　 /　 DRAFT</small><h1><TournamentTitle title={settings.title}/></h1></div>
      </div>
      <nav className="single-nav" aria-label="경매 메뉴">
        {menu.map(([id,label])=><button key={id} className={active===id?'active':''} onClick={()=>setActive(id)}>{label}</button>)}
      </nav>
    </header>
    <div className={`room-toolbar ${roomStatus?.connected?'connected':''}`}>
      <div className="room-toolbar-state">
        {roomStatus?.connected?<Wifi size={16}/>:<WifiOff size={16}/>} 
        <b>{roomStatus?.connected?`임시 작업방 ${roomStatus.roomCode}`:'작업방 미연결'}</b>
        <span>{roomStatus?.connected?'같은 비밀번호로 접속한 사용자와 실시간 동기화 중':'새 작업방을 만들거나 기존 작업방에 접속하세요.'}</span>
      </div>
      <div className="room-toolbar-actions">
        <button onClick={onBroadcast}><Maximize2 size={15}/> 방송 화면</button>
        <button onClick={onOpenLobby}><List size={15}/> 방 목록</button>
        {roomStatus?.connected?<>
          <button onClick={onCopyAdmin}><Copy size={15}/> 접속 링크 복사</button>
          <button className="danger-lite" onClick={onDeleteRoom}><Trash2 size={15}/> 방 삭제</button>
          <button className="danger-lite" onClick={onDisconnect}><LogOut size={15}/> 연결 해제</button>
        </>:<button className="primary-room-btn" onClick={onOpenRoom}><Link2 size={15}/> 작업방 시작</button>}
      </div>
    </div>
    <section className="single-content">{children}</section>
  </main>;
}

function RoomDialog({open,onClose,onCreate,onJoin,loading,error,defaultCode=''}){
  const [roomCode,setRoomCode]=useState(defaultCode||'GOCHU1');
  const [adminKey,setAdminKey]=useState('');
  useEffect(()=>{if(open&&defaultCode)setRoomCode(defaultCode)},[open,defaultCode]);
  if(!open)return null;
  return <div className="room-modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}>
    <section className="room-modal">
      <button className="room-modal-close" aria-label="닫기" onClick={onClose}><X size={20}/></button>
      <div className="room-modal-icon"><KeyRound size={28}/></div>
      <span>일회성 경매 작업방</span>
      <h2>경매 작업방 시작</h2>
      <p>방 코드와 비밀번호로 임시 작업방을 만들면 다른 날이나 다른 PC에서도 그대로 이어서 사용할 수 있습니다.</p>
      <label><b>방 코드</b><input value={roomCode} maxLength={20} onChange={e=>setRoomCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g,''))} placeholder="예: KANTO3"/></label>
      <label><b>비밀번호</b><input type="password" value={adminKey} onChange={e=>setAdminKey(e.target.value)} placeholder="작업방 비밀번호"/></label>
      {error&&<div className="room-error">{error}</div>}
      <div className="room-modal-actions">
        <button disabled={loading||!roomCode||adminKey.length<4} onClick={()=>onJoin(roomCode,adminKey)}><Wifi size={16}/> 기존 방 접속</button>
        <button className="primary-btn" disabled={loading||!roomCode||adminKey.length<4} onClick={()=>onCreate(roomCode,adminKey)}><Plus size={16}/> 새 방 만들기</button>
      </div>
      <small>비밀번호는 최소 4자입니다. 각 작업방의 설정·선수·팀·경매 기록은 완전히 분리되며, 마지막 사용 후 30일이 지나면 자동 정리됩니다.</small>
    </section>
  </div>;
}


function RoomLobby({open,onClose,rooms,loading,error,onRefresh,onCreate,onJoin,onDelete,onClone}){
  const [search,setSearch]=useState('');
  if(!open)return null;
  const q=search.trim().toLowerCase();
  const filtered=rooms.filter(r=>!q||r.room_code.toLowerCase().includes(q)||(r.title||'').toLowerCase().includes(q));
  const statusOf=(r)=>{
    const ps=Array.isArray(r.state?.players)?r.state.players.filter(p=>p.inAuction!==false):[];
    if(ps.length&&ps.every(p=>p.status!=='waiting'))return ['종료','done'];
    if(r.state?.currentPlayerId||ps.some(p=>p.status!=='waiting'))return ['경매중','live'];
    return ['대기중','wait'];
  };
  return <div className="room-modal-backdrop room-lobby-backdrop">
    <section className="room-lobby">
      <header><div><span>임시 작업방 목록</span><h2>경매 작업방</h2><p>필요할 때 만들고, 다른 날 다시 접속해 이어서 사용할 수 있습니다.</p></div><button className="room-modal-close" aria-label="닫기" onClick={onClose}><X size={20}/></button></header>
      <div className="room-lobby-tools"><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="방 코드 또는 대회 이름 검색"/><button className="room-refresh-btn" onClick={onRefresh} disabled={loading}>새로고침</button><button className="primary-btn" onClick={onCreate}><Plus size={16}/> 새 방 만들기</button></div>
      {error&&<div className="room-error">{error}</div>}
      <div className="room-directory">
        {filtered.map(r=>{const [label,cls]=statusOf(r);const st=r.state||{};const playerCount=(st.players||[]).filter(p=>p.inAuction!==false).length;const teamCount=(st.teams||[]).length||st.settings?.teamCount||0;return <article className="room-directory-card" key={r.room_code}>
          <div className="room-code-badge">{r.room_code.slice(0,3)}</div>
          <div className="room-directory-info"><div><b>{r.room_code}</b><span className={`room-state ${cls}`}>{label}</span></div><h3>{r.title||'이름 없는 경매방'}</h3><p>{teamCount}팀 · 선수 {playerCount}명 · 최근 저장 {new Date(r.updated_at).toLocaleString('ko-KR')}</p></div>
          <div className="room-directory-actions"><button className="primary-btn" onClick={()=>onJoin(r.room_code)}>접속</button><button className="room-clone-btn" onClick={()=>onClone(r)}>복제</button><button className="room-delete-btn" onClick={()=>onDelete(r.room_code)}>삭제</button></div>
        </article>})}
        {!loading&&!filtered.length&&<div className="room-directory-empty">표시할 방이 없습니다. 새 방을 만들어주세요.</div>}
        {loading&&<div className="room-directory-empty">방 목록을 불러오는 중...</div>}
      </div>
      <footer><small>접속·삭제에는 해당 작업방의 비밀번호가 필요합니다. 마지막 사용 후 30일이 지나면 자동 삭제됩니다.</small></footer>
    </section>
  </div>;
}

function WatchConnection({roomCode,status,error}){
  return <div className="watch-connection-badge">
    {status==='connected'?<Wifi size={15}/>:<WifiOff size={15}/>} 
    <b>{status==='connected'?`${roomCode} 실시간 관전`:'관전자 연결 중'}</b>
    {error&&<span>{error}</span>}
  </div>;
}

function skin(s){
  return {'data-density':s.density,'data-scene':s.backdrop,'data-motion':s.animation?'on':'off',style:{'--veil':1-Math.min(100,Math.max(0,s.light??65))*.009}}
}

function DraftFace({p,team,active}){

  const sold=p.status==='sold'
  return <>
    
    <strong className="alias" title={p.name} style={{'--scale':Math.min(20,88/Math.max(1,Array.from(p.name).length))+'cqw'}}>{p.name}</strong>
    <span className="tierline">{p.tier}</span>
    <b className="lanes">{lane(p.main)}{lane(p.sub)&&lane(p.sub)!=='없음'?'  /  '+lane(p.sub):''}</b>
    <span className="outcome">
      <b>{sold?'낙찰 완료':active?'선택 중':p.status==='unsold'?((p.retryExcluded??(p.unsoldCount>=2))?'추첨 제외':'유찰'):'대기 중'}</b>
      {sold&&<span>{team?.name||'팀'} · <strong>{Number(p.soldPrice||0).toLocaleString()}P</strong></span>}
    </span>
  </>
}

function playUiSound(kind, s) {
 if(!s.sound||!Number(s.volume??48)||(s.voice==='quiet'||s.mutedTick)&&kind==='tick')return
 try {
 const ctx=window.__gochubatAudioContext ||= new (window.AudioContext||window.webkitAudioContext)()
 if(ctx.state==='suspended')ctx.resume()
 const velvet=s.voice==='velvet',bell=s.voice==='bell',pulse=s.voice==='pulse'
 const tones=velvet?{tick:[330],select:[220,330],result:[293,440,554],bid:[330,494],sold:[196,294,392,494,587],unsold:[247,196,147]}:bell?{tick:[1318],select:[784,988],result:[659,988,1318],bid:[988,1480],sold:[523,784,1047,1318],unsold:[784,587]}:pulse?{tick:[160],select:[110,220],result:[165,220,330],bid:[220,440],sold:[110,165,220,330,440],unsold:[146,98]}:{tick:[990],select:[587,880],result:[440,659,988],bid:[784,1175],sold:[392,494,587,784,1175],unsold:[370,277,185]}
 const synth=s.voice==='synth',tick=kind==='tick'
 const length=tick?.046:pulse?.17:bell?.85:kind==='sold'?.65:kind==='bid'?.14:.37
 tones[kind].forEach((f,i)=>{
  const t=ctx.currentTime+i*(kind==='sold'?.084:.067)
  for(const h of (bell?[1,2.71]:[1,2])){
   const osc=ctx.createOscillator(),amp=ctx.createGain()
   osc.type=synth||pulse?'triangle':'sine'
   osc.frequency.setValueAtTime(f*h*(synth?.75:1),t)
   osc.frequency.exponentialRampToValueAtTime(f*h*(synth?.65:1)*(kind==='unsold'?.87:1),t+length)
   amp.gain.setValueAtTime(.00001,t)
   amp.gain.exponentialRampToValueAtTime((tick?.035:.12)*Math.min(1,(s.volume??48)/100)/(h*h),t+.007)
   amp.gain.exponentialRampToValueAtTime(.00001,t+length/h)
   osc.connect(amp).connect(ctx.destination);osc.start(t);osc.stop(t+length+.02)
  }
 })
 }catch{}
}

function BidIncrements({steps,onAdd,disabled}) {
  return <div className="bid-increments">
    {steps.map(step=><button type="button" key={step} disabled={disabled} onClick={()=>onAdd(step)}>+{step}P</button>)}
  </div>;
}

function BidDial({round,settings,audible=true,onEnd}){
 const [now,setNow]=useState(Date.now);
 const cb=useRef(onEnd);cb.current=onEnd;
 const prev=useRef('');
 useEffect(()=>{
   if(round.paused)return;
   const update=()=>{
     const ts=Date.now(); setNow(ts);
     if(ts>=round.end)cb.current?.(round);
   };
   update();const id=setInterval(update,60);return()=>clearInterval(id);
 },[round]);
 const ms=Math.max(0,Math.min(round.limit,round.paused?round.remaining:round.end-now));
 const sec=Math.ceil(ms/1000);
 useEffect(()=>{
   const key=round.end+'-'+sec;
   if(prev.current===key||round.paused||!sec)return;
   prev.current=key;
   if(audible&&settings.clockSound!==false&&sec*1000<round.limit)
     playUiSound('tick',{...settings,voice:sec<=3?'bell':'pulse',mutedTick:false});
 },[sec,round,audible,settings]);
 return <div className={'liveDial '+(sec<=3?'hot':'')} style={{'--portion':ms/round.limit*100+'%'}}>
   <div><b>{sec}</b><small>{round.paused?'일시 정지':sec?'남은 시간 · 초':'입찰 마감'}</small></div>
 </div>;
}
function BidWindow({round,settings,teams,current,onEnd,change,release}){
 const dialog=useRef(null);
 const [custom,setCustom]=useState('');
 const [absolute,setAbsolute]=useState(false);
 const [history,setHistory]=useState([]);
 useEffect(()=>{const d=dialog.current;d.showModal();return()=>d.close()},[]);
 const steps=settings.bidSteps;
 const bid=(team,price)=>{
   if(round.paused||Date.now()>=round.end||!Number.isSafeInteger(price)||price<=round.price||team.points<price)return;
   setHistory(x=>[round,...x]);setCustom('');
   change({...round,teamId:team.id,team:team.name,price,end:Date.now()+round.limit});
   playUiSound('bid',settings);
 };
 return <dialog id="bidWindow" ref={dialog} aria-label="실시간 입찰" onCancel={e=>e.preventDefault()}>
  <header><strong>실시간 경매</strong><span>입찰 시 {round.limit/1000}초로 초기화</span>
   <button onClick={()=>{const ts=Date.now();if(round.paused)change({...round,paused:false,end:ts+round.remaining});else if(ts<round.end)change({...round,paused:true,remaining:round.end-ts})}}>{round.paused?'계속하기':'일시 정지'}</button></header>
  <div className="bidStage">
   <div><small>경매 선수</small><strong>{current.name}</strong><span>{current.tier} · {[current.main,current.sub].filter(x=>x&&x!=='없음').map(lane).join(' / ')}</span></div>
   <BidDial round={round} settings={settings} onEnd={onEnd}/>
   <div><small>{round.team?'최고 입찰팀':'첫 입찰 대기'}</small><strong>{round.team||'—'}</strong><em>{round.price.toLocaleString()} P</em></div>
  </div>
  <div className="bidTools"><button aria-pressed={!absolute} onClick={()=>setAbsolute(false)}>추가 금액</button><button aria-pressed={absolute} onClick={()=>setAbsolute(true)}>총액 입찰</button>
    <input aria-label="직접 입찰 총액" type="number" min={round.price+1} placeholder="직접 입력 · 총액 P" value={custom} onChange={e=>setCustom(e.target.value)}/></div>
  <div className="bidList">{teams.map(team=><div className={'bidRow '+(team.id===round.teamId?'leading':'')} key={team.id}>
   <div><b>{team.name}</b><small>잔액 {team.points.toLocaleString()}P</small></div>
   <div>{[...steps,null].map((step,i)=>{
     const price=step==null?Number(custom):absolute?step:step+round.price;
     return <button key={i} disabled={round.paused||!Number.isSafeInteger(price)||price<=round.price||price>team.points} onClick={()=>bid(team,price)}>
      {step==null?'직접 입찰':(absolute?'':'+')+step+'P'}<small>{step==null&&!custom?'총액 입력':price.toLocaleString()+'P'}</small>
     </button>
   })}</div>
  </div>)}</div>
  <footer><span>{round.team?'마감 시 최고 입찰팀에 낙찰':settings.autoPass?'무입찰 시 자동 유찰':'무입찰 시 수동 확인'}</span>
   <button disabled={!history.length} onClick={()=>{if(!round.paused&&Date.now()>=round.end)return;change({...history[0],paused:false,end:Date.now()+round.limit});setHistory(history.slice(1))}}>입찰 취소</button>
   <button onClick={()=>{if(round.paused||Date.now()<round.end)release()}}>수동 전환</button></footer>
 </dialog>;
}

function Auction({
  players,setPlayers,teams,setTeams,settings,recent,setRecent,
  currentPlayerId,setCurrentPlayerId,
  spectatorEvent,setSpectatorEvent,unsoldList,setUnsoldList,onStateChanged,
  undoStack,setUndoStack,auctionLog,setAuctionLog,livePrice,setLivePrice,readOnly=false
}) {
  const [filter,setFilter]=useState('ALL');
  const [view,setView]=useState('board');
  const [selectedTeam,setSelectedTeam]=useState(null);
  const [priceInput,setDraftPrice]=useState(String(livePrice||0));
  useEffect(()=>{
    setDraftPrice(value=>Number(value)===livePrice?value:String(livePrice||0));
  },[livePrice]);
  const setPriceInput=value=>{
    setDraftPrice(value);
    setLivePrice(Number.isSafeInteger(Number(value))&&Number(value)>=0?Number(value):0);
  };
  const [assignModal,setAssignModal]=useState(false);
  const [spinning,setSpinning]=useState(false);
  const [rouletteName,setRouletteName]=useState('룰렛 대기');
  const [rouletteMode,setRouletteMode]=useState('normal');
  const [rouletteItems,setRouletteItems]=useState([]);
  const [rouletteStep,setRouletteStep]=useState(0);
  const [overlay,setOverlay]=useState(null);
  const [roulettePreviewId,setRoulettePreviewId]=useState(null);
  const spectatorRunRef=useRef(0);
  const spinTimer=useRef(null);
  useEffect(()=>()=>clearTimeout(spinTimer.current),[]);


  const auctionPlayers=players.filter(p=>p.inAuction!==false);
  const waiting=auctionPlayers.filter(p=>p.status==='waiting');
  const current=auctionPlayers.find(p=>p.id===currentPlayerId);
  const normalPool=auctionPlayers.filter(p=>p.status==='waiting'&&!p.excluded);
  const retryDialog=useRef(null);
  const unsoldPlayers=auctionPlayers.filter(p=>p.status==='unsold');
  const unsoldPool=unsoldPlayers.filter(p=>!(p.retryExcluded??(p.unsoldCount>=2)));
  const toggleRetry=(id,excluded)=>{
    if(spinning)return;
    setPlayers(ps=>ps.map(p=>p.id===id&&p.status==='unsold'?{...p,retryExcluded:excluded}:p));
  };
  const roulettePool=rouletteMode==='unsold'?unsoldPool:normalPool;
  const [statusFilter,setStatusFilter]=useState('all');
  const byLane=auctionPlayers.filter(p=>filter==='ALL'||p.main===filter||p.main==='올라이너');
  const seasonMode=settings.auctionMode==='season';
  const filteredPlayers=byLane.filter(p=>!seasonMode||statusFilter==='all'||p.status===statusFilter);

  useEffect(()=>{
    if(spinning)return;
    if(current)setRouletteName(current.name);
    else if(rouletteName!=='룰렛 대기')setRouletteName('룰렛 대기');
  },[currentPlayerId,current?.name,spinning]);

  useEffect(()=>{
    if(!readOnly||!spectatorEvent)return;
    const e=spectatorEvent;
    if(e.type==='roulette-start'){
      const runId=++spectatorRunRef.current;
      const timeline=Array.isArray(e.timeline)?e.timeline:[];
      setView('board');
      setSpinning(true);
      setRouletteMode(e.mode||'normal');
      setRouletteItems(timeline.map(x=>({id:x.id,name:x.name})));
      setRouletteStep(0);
      let i=0;
      const step=()=>{
        if(runId!==spectatorRunRef.current)return;
        if(i>=timeline.length){
          const picked=e.picked;
          if(picked){setRouletteName(picked.name);setRoulettePreviewId(picked.id);}
          setSpinning(false);
          setTimeout(()=>{if(runId===spectatorRunRef.current)setView('focus')},450);
          return;
        }
        const item=timeline[i];
        setRouletteName(item.name);
        setRoulettePreviewId(item.id);
        setRouletteStep(i);
        const delay=Math.max(45,Number(item.delay)||90);
        i+=1;
        setTimeout(step,delay);
      };
      step();
      return;
    }
    if(e.type==='roulette-result'){
      ++spectatorRunRef.current;
      setSpinning(false);
      setRouletteName(e.player?.name||'결과');
      setRoulettePreviewId(e.player?.id||null);
      setView('focus');
      return;
    }
    if(e.type==='player-selected'){
      setRouletteName(e.player?.name||'선수 선택');
      setRoulettePreviewId(e.player?.id||null);
      setView('focus');
      return;
    }
    if(e.type==='sold'){
      ++spectatorRunRef.current;
      setSpinning(false);
      setOverlay({type:'sold',player:e.sale?.player||'',team:e.sale?.team||'',price:Number(e.sale?.price||0)});
      setTimeout(()=>setOverlay(null),2500);
      return;
    }
    if(e.type==='unsold'){
      ++spectatorRunRef.current;
      setSpinning(false);
      setOverlay({type:'unsold',player:e.player||''});
      setTimeout(()=>setOverlay(null),2100);
    }
  },[readOnly,spectatorEvent]);

  const pushEvent=(event)=>{
    const next={...event,id:Date.now()};
    setSpectatorEvent(next);
    try{
      localStorage.setItem('gochubat-spectator-event',JSON.stringify(next));
      const channel=new BroadcastChannel('gochubat-auction-live');
      channel.postMessage({type:'spectator-event',payload:next});
      channel.close();
    }catch{}
  };

  const snapshot=(label='작업')=>{
    const snap={label,at:Date.now(),players,teams,recent,unsoldList,currentPlayerId,auctionLog};
    setUndoStack(s=>[...s.slice(-39),snap]);
  };

  const [round,setRound]=useState(null);
  const live=useRef(null);
  const startRound=player=>{
    if(readOnly||!settings.autoClock)return null;
    const limit=Math.max(3,Math.min(120,Math.round(+settings.clockSeconds||10)))*1000;
    const next={playerId:player.id,price:0,teamId:null,team:'',limit,end:Date.now()+limit};
    live.current=next;setRound(next);return next;
  };
  const changeRound=next=>{
    if(live.current!==round)return;
    live.current=next;setRound(next);setPriceInput(String(next.price));pushEvent({type:'bid-clock',clock:next});
  };
  const release=()=>{live.current=null;setRound(null);pushEvent({type:'manual'})};
  const finish=expired=>{
    if(live.current!==expired||expired.paused||expired.end>Date.now()||current?.id!==expired.playerId)return;
    live.current=null;setRound(null);
    if(expired.teamId!==null){
      const team=teams.find(x=>x.id===expired.teamId);
      if(team&&team.points>=expired.price)confirmAssign(expired);
      else release();
    }else if(settings.autoPass)markUnsold();
    else release();
  };
  const choosePlayer=(player,openFocus=true,draw=false)=>{
    if(spinning||assignModal||!player||!['waiting','unsold'].includes(player.status))return;
    setCurrentPlayerId(player.id);
    setRoulettePreviewId(player.id);
    setRouletteName(player.name);
    setSelectedTeam(null);
    setPriceInput('');
    playUiSound('select', settings);
    if(openFocus)setView('focus');
    pushEvent({
      type:'player-selected',clock:draw?startRound(player):null,
      player:{id:player.id,name:player.name,tier:player.tier,main:player.main,sub:player.sub}
    });
  };

  const spinRoulette=(mode='normal')=>{
    if(spinning||assignModal)return;
    const pool=mode==='unsold'?unsoldPool:normalPool;
    if(!pool.length)return alert(mode==='unsold'?'유찰 매물이 없습니다.':'룰렛에 남은 선수가 없습니다.');

    const picked=pool[secureRandomIndex(pool.length)];
    if(!settings.animation){choosePlayer(picked,true,true);return;}
    setCurrentPlayerId(null);
    setPriceInput('0');
    setSelectedTeam(null);
    const previewOrder=shuffled(pool);
    setRouletteMode(mode);
    setView('board');
    setSpinning(true);
    // 설정한 시간에 맞춰 선수 수와 관계없이 동일한 길이로 진행됩니다.
    const total=32;
    const targetMs=Math.max(2000,Math.min(15000,Number(settings.rouletteSeconds||4.5)*1000));
    const weights=Array.from({length:total},(_,i)=>0.55+2.45*Math.pow(i/Math.max(1,total-1),2));
    const weightSum=weights.reduce((sum,value)=>sum+value,0);
    const timeline=[];
    for(let i=0;i<total;i++){
      const preview=i===total-1?picked:previewOrder[secureRandomIndex(previewOrder.length)];
      timeline.push({id:preview.id,name:preview.name,delay:Math.round(targetMs*weights[i]/weightSum)});
    }
    setRouletteItems(previewOrder);
    setRouletteStep(0);
    setRoulettePreviewId(null);
    playUiSound('select', settings);
    pushEvent({type:'roulette-start',mode,timeline,picked:{id:picked.id,name:picked.name,tier:picked.tier,main:picked.main,sub:picked.sub}});

    let tick=0;
    const run=()=>{
      if(tick===timeline.length){
        setRouletteName(picked.name);
        setRoulettePreviewId(picked.id);
        setCurrentPlayerId(picked.id);
        pushEvent({type:'roulette-result',player:picked,mode,clock:startRound(picked)});
        playUiSound('result',settings);
        setSpinning(false);
        setView('focus');
        return;
      }
      const preview=timeline[tick];
      setRouletteStep(tick%Math.max(1,previewOrder.length));
      setRouletteName(preview.name);
      setRoulettePreviewId(preview.id);
      if(tick%2===0)playUiSound('tick',settings);
      tick+=1;
      spinTimer.current=setTimeout(run,preview.delay);
    };
    run();
  };
  const openAssign=(team)=>{
    if(spinning||!team)return;
    if(!current)return alert('먼저 선수를 선택하세요.');
    if(!['waiting','unsold'].includes(current.status))return;
    setSelectedTeam(team.id);
    if(priceInput === '') setPriceInput('0');
    playUiSound('bid', settings);
    setAssignModal(true);
  };

  const confirmAssign=(winner=null)=>{
    const auto=winner?.teamId!=null&&winner?.playerId===current?.id;
    const team=teams.find(t=>t.id===(auto?winner.teamId:selectedTeam));
    const price=auto?winner.price:Number(priceInput);
    if(!current||!team||spinning||(!auto&&!assignModal)||!['waiting','unsold'].includes(current.status))return;
    if((!auto&&!priceInput.trim())||!Number.isSafeInteger(price)||price<0)return alert('0 이상의 정수 포인트를 입력하세요.');
    if(price>team.points)return alert('팀 보유 포인트보다 낙찰가가 큽니다.');

    snapshot(`${current.name} 낙찰`);

    const member={
      id:current.id,
      name:current.name,
      tier:current.tier,
      main:current.main,
      sub:current.sub,
      imageUrl:current.imageUrl||'',
      price
    };

    setTeams(ts=>ts.map(t=>t.id===team.id?{
      ...t,
      points:t.points-price,
      roster:[...t.roster,member]
    }:t));

    setPlayers(ps=>ps.map(p=>p.id===current.id?{
      ...p,
      status:'sold',
      excluded:true,
      soldTeamId:team.id,
      soldPrice:price
    }:p));

    const sale={
      id:Date.now(),
      player:current.name,
      playerId:current.id,
      team:team.name,
      teamId:team.id,
      price,
      time:new Date().toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'})
    };

    setRecent(r=>[sale,...r].slice(0,30));
    setAuctionLog(l=>[{id:Date.now()+1,type:'sold',text:`${current.name} → ${team.name} ${price.toLocaleString()}P 낙찰`,time:sale.time},...l].slice(0,100));
    setUnsoldList?.(u=>u.filter(x=>x.playerId?x.playerId!==current.id:x.player!==current.name));
    setOverlay({type:'sold',player:current.name,team:team.name,price});
    playUiSound('sold', settings);
    pushEvent({type:'sold',sale});
    // 전체 상태는 상위 실시간 동기화 효과에서 최신 React 상태로 전송됩니다.

    setAssignModal(false);
    setPriceInput('0');
    setCurrentPlayerId(null);
    setRoulettePreviewId(null);
    setRouletteName('룰렛 대기');
    setSelectedTeam(null);
    setView('board');
    setTimeout(()=>setOverlay(null),2100);
  };

  const markUnsold=()=>{
    if(spinning||!current||!['waiting','unsold'].includes(current.status))return;
    const unsoldCount=current.status==='unsold'?Number(current.unsoldCount||1)+1:1;
    const result=unsoldCount+'차 유찰'+(unsoldCount>=2?' · 룰렛 제외':'');
    snapshot(`${current.name} ${result}`);
    const entry={
      id:Date.now(),
      playerId:current.id,
      player:current.name,
      tier:current.tier,
      main:current.main,
      sub:current.sub,
      time:new Date().toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'})
    };
    setPlayers(ps=>ps.map(p=>p.id===current.id?{...p,status:'unsold',unsoldCount,retryExcluded:unsoldCount>=2,excluded:true}:p));
    setUnsoldList?.(u=>[entry,...u.filter(x=>x.playerId?x.playerId!==current.id:x.player!==current.name)].slice(0,30));
    setAuctionLog(l=>[{id:Date.now()+2,type:'unsold',text:`${current.name} ${result}`,time:entry.time},...l].slice(0,100));
    setOverlay({type:'unsold',player:current.name});
    playUiSound('unsold', settings);
    pushEvent({type:'unsold',player:current.name,entry});
    setPriceInput('0');
    setCurrentPlayerId(null);
    setRoulettePreviewId(null);
    setRouletteName('룰렛 대기');
    setView('board');
    setTimeout(()=>setOverlay(null),1500);
  };

  const undo=()=>{
    if(spinning||assignModal)return;
    const x=undoStack.at(-1);
    if(!x)return alert('되돌릴 작업이 없습니다.');
    setPlayers(x.players);
    setTeams(x.teams.map(team=>({...team,name:teams.find(t=>t.id===team.id)?.name??team.name})));
    setRecent(x.recent);
    setUnsoldList?.(x.unsoldList||[]);
    setCurrentPlayerId(x.currentPlayerId);
    setAuctionLog(x.auctionLog||[]);
    setUndoStack(s=>s.slice(0,-1));
    setAuctionLog(l=>[{id:Date.now(),type:'undo',text:`되돌리기 · ${x.label||'마지막 작업'}`,time:new Date().toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'})},...l].slice(0,100));
    pushEvent({type:'reset'});
    setPriceInput('0');
    setSelectedTeam(null);
    setView('board');
  };

  const resetAuction=()=>{
    if(spinning||assignModal)return;
    if(!confirm('경매 진행 상태를 초기화할까요? 선수 명단은 유지되고 팀 배정, 포인트, 유찰, 낙찰 기록과 로그가 초기화됩니다.'))return;
    setPlayers(ps=>ps.map(p=>({...p,status:'waiting',unsoldCount:0,retryExcluded:false,excluded:false,soldTeamId:null,soldPrice:null})));
    setTeams(makeTeams(settings));
    setRecent([]);
    setUnsoldList?.([]);
    setCurrentPlayerId(null);
    setAuctionLog([]);
    setUndoStack([]);
    setSelectedTeam(null);
    setPriceInput('0');
    setRouletteName('룰렛 대기');
    setView('board');
    pushEvent({type:'reset'});
  };

  const clearAuctionLog=()=>{
    if(!auctionLog.length)return;
    if(!confirm('경매 로그를 모두 삭제할까요? 낙찰 결과와 팀 배정은 그대로 유지됩니다.'))return;
    setAuctionLog([]);
  };

  const teamHalves=[
    teams.filter((_,i)=>i%2===0),
    teams.filter((_,i)=>i%2===1)
  ];

  const PlayerPortrait=({player,small=false})=>{
    const initials=(player?.name||'?').slice(0,2);
    return player?.imageUrl
      ? <img src={player.imageUrl} alt="" />
      : <div className={small?'portrait-placeholder small':'portrait-placeholder'}>
          <span>{initials}</span>
          {!small&&<i>{lane(player?.main)||'?'}</i>}
        </div>;
  };

  const PlayerCard=({player})=>{
    const active=(player.id===(spinning?roulettePreviewId:currentPlayerId))&&['waiting','unsold'].includes(player.status);
    const roleText=`${lane(player.main)}${lane(player.sub)&&lane(player.sub)!=='없음'?` / ${lane(player.sub)}`:''}`;
    const team=teams.find(t=>t.id===player.soldTeamId);

    return <button
      className={[
        'draft-face',
        active?'picked':'',
        player.status==='sold'?'completed':'',
        player.status==='unsold'?'unsold':'',
        spinning&&active?'roulette-flash':''
      ].join(' ')}
      onClick={()=>['waiting','unsold'].includes(player.status)&&choosePlayer(player,true)}
    >
      <DraftFace p={player} team={team} active={active}/>
    </button>;
  };

  const TeamPanel=({team,side})=><section
    title={`${team.name} · 평균 ${averageTier(team.roster)} · ${team.roster.length}명 · ${team.points.toLocaleString()}P`}
    className={`arena-team-panel palette-${Number(team.colorIndex||0)%8} side-${side} ${selectedTeam===team.id?'team-selected':''}`}
    onClick={()=>view==='focus'&&openAssign(team)}
  >
    <div className="team-panel-copy">
      <span>TEAM</span>
      <h3>{team.name}</h3>
      <strong>{team.points.toLocaleString()}P</strong>
    </div>
    <div className="team-slot-row">
      {Array.from({length:Math.max(5,team.roster.length)},(_,i)=>{
        const member=team.roster[i];
        return <div className={member?'team-mini-card filled':'team-mini-card'} key={i}>
          {member?<>
            <PlayerPortrait player={member} small/>
            <div className="mini-card-copy">
              <b>{member.name}</b>
              <small>{lane(member.main)}{lane(member.sub)&&lane(member.sub)!=='없음'?`/${lane(member.sub)}`:''}</small>
              <span>{member.price}P</span>
            </div>
          </>:<i/>}
        </div>;
      })}
    </div>
  </section>;

  const SeasonPlayerRow=({player})=>{
    const team=teams.find(t=>t.id===player.soldTeamId);
    const active=player.status!=='sold'&&player.id===(spinning?roulettePreviewId:currentPlayerId);
    return <button
      className={`season-player-row ${active?'active':''} ${player.status}`}
      onClick={()=>['waiting','unsold'].includes(player.status)&&choosePlayer(player,false)}
      disabled={player.status==='sold'}
      title={`${player.name} · ${player.tier} · ${lane(player.main)}${lane(player.sub)&&lane(player.sub)!=='없음'?`/${lane(player.sub)}`:''}`}
    >
      <div className="season-player-main">
        <b>{player.name}</b>
        {player.status==='sold'?<small title={team?.name}>{team?.name||'팀'}</small>:settings.ids&&<small>{player.riotId||`${lane(player.main)}${lane(player.sub)&&lane(player.sub)!=='없음'?` / ${lane(player.sub)}`:''}`}</small>}
      </div>
      <span className="tierCell">{player.tier}</span>
      <em className="positionCell"><b>{lane(player.main)}</b>{player.sub&&player.sub!=='없음'&&player.sub!==player.main&&<span>{lane(player.sub)}</span>}</em>
      <i>{active?'선택 중':player.status==='sold'?'낙찰':player.status==='unsold'?((player.retryExcluded??(player.unsoldCount>=2))?'추첨 제외':'유찰'):'대기'}
        {player.status==='sold'&&settings.showCost&&<strong className="wonCost">{Number(player.soldPrice||0).toLocaleString()}P</strong>}
      </i>
    </button>;
  };

  const SeasonTeamCard=({team,index})=><button
    className={`season-team-card palette-${Number(team.colorIndex??index)%8} ${current&&['waiting','unsold'].includes(current.status)?'clickable':''}`}
    onClick={()=>current&&['waiting','unsold'].includes(current.status)&&openAssign(team)}
    title={current?'클릭해서 현재 선수를 이 팀에 낙찰':'선수를 먼저 선택하세요'}
  >
    <header><div><small>TEAM {String(index+1).padStart(2,'0')}</small><b>{team.name}</b></div><strong>{team.points.toLocaleString()}P</strong></header>
    <div className="season-team-roster">
      {team.roster.slice(0,6).map(m=><span key={`${team.id}-${m.id}`}>{m.name}<i>{lane(m.main)}</i></span>)}
      {!team.roster.length&&<small>영입 선수 없음</small>}
      {team.roster.length>6&&<small>+{team.roster.length-6}명</small>}
    </div>
  </button>;


  return <>
    {settings.animation&&overlay&&<div className={`result-overlay arena-result ${overlay.type}`}>
      <div className="arena-result-lines left"/><div className="arena-result-lines right"/>
      <div className="result-card"><div className="pulse-ring"/>
        <Sparkles size={35}/>
        <span>{overlay.type==='sold'?'낙찰 완료':'유찰'}</span>
        <h2>{overlay.player}</h2>
        <p>{overlay.type==='sold'?`${overlay.team} · ${overlay.price.toLocaleString()}P`:'유찰 처리'}</p>
      </div>
    </div>}

    {assignModal&&<div className="assign-modal-backdrop">
      <div className="assign-modal">
        <span>TEAM ASSIGNMENT</span>
        <h2>{teams.find(t=>t.id===selectedTeam)?.name} 낙찰 확인</h2>
        <p><b>{current?.name}</b> 선수의 낙찰가를 입력해 주세요.</p>
        <div className="assign-price-box">
          <input
            type="number"
            min="0"
            autoFocus
            value={priceInput}
            onChange={e=>setPriceInput(e.target.value)}
            onKeyDown={e=>e.key==='Enter'&&confirmAssign()}
          />
          <em>P</em>
        </div>
        <div className="assign-modal-actions">
          <button onClick={()=>setAssignModal(false)}>취소</button>
          <button className="primary-btn" onClick={confirmAssign}>낙찰가 확정 »</button>
        </div>
      </div>
    </div>}

    <div className={`draft-arena-shell command-deck ${seasonMode?'winter-season':'winter-card'} ${settings.animation?'':'motion-off'}`}>
      {round&&current?.id===round.playerId&&<BidWindow round={round} settings={settings} teams={teams} current={current} change={changeRound} release={release} onEnd={finish}/>}
      <dialog ref={retryDialog} id="retry-picker" aria-label="재경매 명단">
        <div><b>재경매 명단</b><button onClick={()=>retryDialog.current.close()}>닫기</button></div>
        <p>두 번 이상 유찰되면 자동으로 빠집니다. 이름을 눌러 다시 넣거나 제외하세요. 변경은 바로 저장됩니다.</p>
        <section>{unsoldPlayers.map(p=>{
          const included=unsoldPool.includes(p);
          return <button key={p.id} aria-pressed={included} onClick={()=>toggleRetry(p.id,included)}>
            <span>{p.name}<small>{lane(p.main)} · {p.unsoldCount||1}회 유찰</small></span>
            <b>{included?'✓ 포함':'제외'}</b>
          </button>
        })}</section>
        <div>전체 {unsoldPlayers.length}명 · 제외 {unsoldPlayers.length-unsoldPool.length}명
          <button disabled={!unsoldPool.length||spinning} onClick={()=>{retryDialog.current.close();spinRoulette('unsold')}}>{unsoldPool.length}명 룰렛 시작</button>
        </div>
      </dialog>
      <header className="arena-toolbar premium-toolbar">
        <div className="draft-progress"><small>낙찰 현황</small><strong>{auctionPlayers.filter(p=>p.status==='sold').length} / {auctionPlayers.length}명</strong><progress value={auctionPlayers.filter(p=>p.status==='sold').length} max={auctionPlayers.length||1}/></div>
        <div className="arena-title">
          <small>YORDLELAND　 /　 DRAFT</small>
          <h2><TournamentTitle title={settings.title}/></h2>
        </div>
        <div className="arena-roulette-control dual inline-control">
          <div className={`toolbar-reel ${spinning?'is-spinning':'is-idle'}`}>
            <span className="toolbar-reel-kicker">{spinning?'NOW DRAWING':'NEXT PLAYER'}</span>
            <strong className="toolbar-reel-result">{rouletteName}</strong>
          </div>
          <div>
            <button onClick={()=>spinRoulette('normal')} disabled={spinning||!normalPool.length}>{spinning&&rouletteMode==='normal'?'추첨 중':'일반 룰렛'}</button>
            <button className="unsold-spin" onClick={()=>retryDialog.current.showModal()} disabled={spinning||!unsoldPlayers.length}>{spinning&&rouletteMode==='unsold'?'추첨 중':`재경매 ${unsoldPool.length}/${unsoldPlayers.length} ▾`}</button>
          </div>
        </div>
      </header>

      <div className="arena-filter-bar">
        {['ALL',...ROLES].map(role=><button
          key={role}
          className={filter===role?'active':''}
          onClick={()=>{setFilter(role);setView('board')}}
        >
          <span>{lane(role)}</span>
        </button>)}
        <div className="arena-toolbar-actions">
          {!seasonMode&&view==='focus'&&<button onClick={()=>setView('board')}>돌아가기</button>}
          {!seasonMode&&<><button onClick={undo}>되돌리기</button><button className="danger-soft" onClick={resetAuction}>초기화</button></>}
          {seasonMode&&<span className="season-filter-hint">목록 필터와 무관하게 룰렛은 전체 후보에서 추첨</span>}
        </div>
      </div>

      {seasonMode?<div className="season-compact-layout">
        <section className="season-pool-panel">
          <header className="season-panel-head">
            <div><span>PLAYER POOL</span><h3>선수 풀</h3></div>
            <strong>{filteredPlayers.length}명</strong>
          </header>
          <div className="phase">{Object.entries({all:'전체',waiting:'대기',sold:'낙찰',unsold:'유찰'}).map(([k,v])=><button key={k} data-k={k} aria-pressed={statusFilter===k} onClick={()=>setStatusFilter(k)}>{v} <b>{byLane.filter(p=>k==='all'||p.status===k).length}</b></button>)}</div>
          <div className="season-player-columns">
            {filteredPlayers.map(p=><SeasonPlayerRow key={p.id} player={p}/>)}
            {!filteredPlayers.length&&<div className="arena-empty">조건에 맞는 선수가 없습니다.</div>}
          </div>
        </section>

        <section className="season-center-stage">
          <div className="season-live-label"><span className={spinning?'live-dot pulse':'live-dot'}/>{spinning?'ROULETTE LIVE':'CURRENT AUCTION'}</div>
          <div className={`season-current-player ${current?'has-player':''}`}>
            <small>{current?.tier||'선수 대기'}</small>
            <h2>{current?.name||rouletteName||'룰렛 대기'}</h2>
            <p>{current?`${lane(current.main)}${lane(current.sub)&&lane(current.sub)!=='없음'?` / ${lane(current.sub)}`:''}`:'룰렛 또는 선수 목록에서 선수를 선택하세요.'}</p>
          </div>

          <div className="season-roulette-box season-roulette-buttons-only">
            <div className="season-roulette-actions">
              <button className="primary-btn" onClick={()=>spinRoulette('normal')} disabled={spinning||!normalPool.length}>{spinning&&rouletteMode==='normal'?'추첨 중':'일반 룰렛'}</button>
              <button onClick={()=>retryDialog.current.showModal()} disabled={spinning||!unsoldPlayers.length}>{spinning&&rouletteMode==='unsold'?'추첨 중':`재경매 ${unsoldPool.length}/${unsoldPlayers.length} ▾`}</button>
            </div>
          </div>

          <label className="season-price-box">
            <span>낙찰가 입력</span>
            <div><input type="number" min="0" value={priceInput} onChange={e=>setPriceInput(e.target.value)}/><em>P</em></div>
          </label>
          <BidIncrements steps={settings.bidSteps} onAdd={step=>setPriceInput(String((Number(priceInput)||0)+step))} disabled={!current||spinning}/>
          <p className="season-center-guide">{current?'오른쪽 팀 카드를 클릭하면 낙찰가 확인 창이 열립니다.':'현재 선수를 선택하면 팀 배정이 활성화됩니다.'}</p>
          <div className="season-center-actions">
            <button disabled={!current} onClick={markUnsold}>유찰 처리</button>
            <button onClick={undo}>되돌리기</button>
            <button className="danger-soft" onClick={resetAuction}>초기화</button>
          </div>

          <div className="season-mini-log">
            <header><span>LIVE LOG</span><b>{auctionLog.length}건</b></header>
            <div>{auctionLog.slice(0,6).map(x=><p key={x.id}><span>{x.time}</span><b>{x.text}</b></p>)}{!auctionLog.length&&<small>경매 기록 대기 중</small>}</div>
          </div>
        </section>

        <section className="season-team-panel">
          <header className="season-panel-head">
            <div><span>TEAM BOARD</span><h3>팀 현황</h3></div>
            <strong>{teams.length}팀</strong>
          </header>
          <div className="season-team-grid">
            {teams.map((team,index)=><SeasonTeamCard key={team.id} team={team} index={index}/>)}
          </div>
        </section>
      </div>:view==='board'?<div className="draft-layout">
        <aside className="arena-team-column left">
          {teamHalves[0].map(t=><TeamPanel key={t.id} team={t} side="left"/>)}
        </aside>

        <section className="draft-cards">
          {filteredPlayers.map(p=><PlayerCard key={p.id} player={p}/>)}
          {!filteredPlayers.length&&<div className="arena-empty">조건에 맞는 선수가 없습니다.</div>}
        </section>

        <aside className="arena-team-column right">
          {teamHalves[1].map(t=><TeamPanel key={t.id} team={t} side="right"/>)}
        </aside>
      </div>:<div className="arena-focus-layout">
        <aside className="arena-team-column left">
          {teamHalves[0].map(t=><TeamPanel key={t.id} team={t} side="left"/>)}
        </aside>

        <section className="focus-player-stage">
          <div className="focus-beam"/>
          <div className="focus-player-card premium-focus-card">
            <div className="premium-card-content">
              <span className="premium-tier">{current?.tier}</span>
              <b className="premium-role">{lane(current?.main)}{lane(current?.sub)&&lane(current.sub)!=='없음'?` / ${lane(current.sub)}`:''}</b>
              <strong className="premium-name">{current?.name}</strong>
            </div>
          </div>
          <label className="live-bid-entry">
            <span>현재 입찰가</span>
            <div>
              <input type="number" min="0" value={priceInput} onChange={e=>setPriceInput(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&selectedTeam)openAssign(teams.find(t=>t.id===selectedTeam))}} />
              <em>P</em>
            </div>
          </label>
          <BidIncrements steps={settings.bidSteps} onAdd={step=>setPriceInput(String((Number(priceInput)||0)+step))}/>
          <small>입찰가를 적고 선수를 영입할 팀을 클릭하세요.</small>
          <button className="focus-unsold-btn" onClick={markUnsold}>유찰 처리</button>
        </section>

        <aside className="arena-team-column right">
          {teamHalves[1].map(t=><TeamPanel key={t.id} team={t} side="right"/>)}
        </aside>
      </div>}

      {!seasonMode&&<section className="auction-log-panel">
        <header><div><span>AUCTION LOG</span><h3>경매 로그</h3></div><div className="auction-log-head-actions"><b>{auctionLog.length}건</b><button type="button" onClick={clearAuctionLog} disabled={!auctionLog.length}>로그 삭제</button></div></header>
        <div>{auctionLog.slice(0,8).map(x=><p key={x.id}><span>{x.time}</span><b>{x.text}</b></p>)}{!auctionLog.length&&<small>아직 기록이 없습니다.</small>}</div>
      </section>}

      <footer className="arena-status-footer">
        <span>경매 명단 {auctionPlayers.length}명</span>
        <span>대기 {waiting.length}명</span>
        <span>낙찰 {auctionPlayers.filter(p=>p.status==='sold').length}명</span>
        <span>유찰 {unsoldPool.length}명</span><span>추첨 제외 {unsoldPlayers.length-unsoldPool.length}명</span>
      </footer>
    </div>
  </>;
}

const TIER_CODES={C:'챌린저',GM:'그랜드마스터',M:'마스터-',D:'다이아몬드',E:'에메랄드',P:'플래티넘',G:'골드',S:'실버',B:'브론즈',I:'아이언'};
const ROLE_CODES={ALL:'올라이너',FILL:'올라이너',올:'올라이너',올라인:'올라이너',올라이너:'올라이너',전라인:'올라이너',TOP:'TOP',탑:'TOP',JG:'JUG',JUG:'JUG',정글:'JUG',MID:'MID',미드:'MID',AD:'ADC',ADC:'ADC',원딜:'ADC',SUP:'SUP',서폿:'SUP',서포터:'SUP'};
function parsePlayerLines(raw, strict=false){
  const errors=[];const entries=[];
  raw.split(/\r?\n/).forEach((line,index)=>{
    if(!line.trim())return;
    const bits=line.split('/').map(x=>x.trim());
    if(bits.length<3||!bits[0]){errors.push(`${index+1}행: 이름/롤닉#태그/티어/라인 형식이 아닙니다.`);return;}
    const tierInput=(bits[2]||'').toUpperCase().replace(/\s/g,'');
    const prefix=tierInput.match(/^(GM|M|C|D|E|P|G|S|B|I)/)?.[0];
    const namedTier=TIERS.find(t=>tierInput===t||(!t.endsWith('+')&&!t.endsWith('-')&&new RegExp('^'+t+'[0-9]+(?:LP|점)?$').test(tierInput)));
    const masterPoints=tierInput.match(/^(?:M|마스터)([0-9]+)(?:LP|점)?$/);
    const code=strict?tierInput.match(/^(GM|M|C|D|E|P|G|S|B|I)(?:[0-9]+(?:LP|점)?)?$/)?.[1]:prefix;
    const tier=tierInput==='M-'||tierInput==='마스터'?'마스터-':tierInput==='M+'?'마스터+':masterPoints?normalizeTier(tierInput):namedTier||TIER_CODES[code];
    if(strict&&!tier){errors.push(`${index+1}행: 티어를 확인해 주세요.`);return;}
    const roleInputs=bits.slice(3).join(' ').split(/[\s,·]+/).filter(Boolean);
    const roles=roleInputs.map(x=>ROLE_CODES[x.toUpperCase()]).filter(Boolean);
    if(strict&&(roleInputs.length>2||roleInputs.some((x,i)=>!ROLE_CODES[x.toUpperCase()]&&!(i===1&&x==='없음')))){errors.push(`${index+1}행: 주라인과 부라인을 확인해 주세요.`);return;}
    if(!roles.length){errors.push(`${index+1}행: 주라인을 확인해 주세요.`);return;}
    entries.push({name:bits[0],riotId:bits[1],tier:tier||normalizeTier(bits[2]),main:roles[0],sub:roles[0]==='올라이너'?'없음':roles[1]||'없음'});
  });
  return {entries,errors};
}

function normalizeLibraryPlayer(player={}){
  return {
    libraryId: player.libraryId||player.id||crypto.randomUUID(),
    name:String(player.name||'').trim(),
    riotId:String(player.riotId||'').trim(),
    tier:normalizeTier(player.tier),
    main:ROLE_CODES[String(player.main).toUpperCase()]||'TOP',
    sub:player.sub==='없음'||ROLES.includes(player.sub)?(player.sub||'없음'):'없음',
    imageUrl:String(player.imageUrl||'')
  };
}
function playerIdentity(player={}){
  const riot=String(player.riotId||'').trim().toLowerCase();
  const name=String(player.name||'').trim().toLowerCase();
  return riot?`riot:${riot}`:`name:${name}`;
}

function RoomBulkImport({players,setPlayers}){
  const [raw,setRaw]=useState('');
  const [notice,setNotice]=useState('');
  const {entries,errors}=useMemo(()=>parsePlayerLines(raw,true),[raw]);

  function newEntries(existing){
    const seen=new Set(existing.map(playerIdentity));
    return entries.filter(entry=>{
      const key=playerIdentity(entry);
      if(seen.has(key))return false;
      seen.add(key);
      return true;
    });
  }

  const preview=newEntries(players);
  const add=()=>{
    if(errors.length||!preview.length)return;
    const candidates=preview.map(entry=>({
      ...entry,id:crypto.randomUUID(),libraryId:null,status:'waiting',unsoldCount:0,retryExcluded:false,excluded:false,
      inAuction:true,imageUrl:'',soldTeamId:null,soldPrice:null
    }));
    setPlayers(existing=>{
      const seen=new Set(existing.map(playerIdentity));
      return [...existing,...candidates.filter(player=>!seen.has(playerIdentity(player)))];
    });
    setNotice(`${candidates.length}명을 현재 방에 추가했습니다.`);
    setRaw('');
  };

  return <section className="winter-import">
    <div>
      <h3>선수 명단 붙여넣기</h3>
      <p>한 줄에 한 명씩 · 이름 / 롤닉#태그 / 티어 / 주라인 / 부라인(선택) · 올라이너 입력 가능 · M0~299는 마스터−, M300부터 마스터+</p>
    </div>
    <textarea aria-label="붙여넣을 선수 명단" rows={4} value={raw} onChange={e=>{setRaw(e.target.value);setNotice('');}}
      placeholder={'정우 / 김정우#1007 / M99 / 탑 / 서폿\n채운 / 모 루#카파 주스 / E4 / 정글 / 탑'}/>
    {preview.length>0&&<div className="signoff">{preview.map((p,i)=><span key={i}>{p.name}　{p.tier} · {lane(p.main)}</span>)}</div>}
    <div className="winter-import-footer">
      <span aria-live="polite">{notice||`추가 예정 ${preview.length}명 · 중복 제외 ${entries.length-preview.length}명`}</span>
      <button className="primary-btn" disabled={!!errors.length||!preview.length} onClick={add}>현재 방에 일괄 추가</button>
    </div>
    {!!errors.length&&<ul className="winter-import-errors">{errors.map(error=><li key={error}>{error}</li>)}</ul>}
  </section>;
}

function Players({players,setPlayers,savePlayerSlot,loadPlayerSlot,playerSlots,onApplyAuctionSelection,onRecoverPlayer,libraryPlayers,libraryKey,onLibraryKeyChange,libraryLoaded,libraryBusy,libraryMessage,onLoadLibrary,onPersistLibrary}) {
  const [f,setF]=useState({name:'',riotId:'',tier:'마스터-',main:'TOP',sub:'없음'});
  const [slotName,setSlotName]=useState('요들랜드 내전 명단');
  const [editId,setEditId]=useState(null);
  const [search,setSearch]=useState('');
  const [libraryForm,setLibraryForm]=useState({name:'',riotId:'',tier:'마스터-',main:'TOP',sub:'없음'});
  const [libraryBulk,setLibraryBulk]=useState('');
  const [librarySearch,setLibrarySearch]=useState('');
  const [libraryEditId,setLibraryEditId]=useState(null);
  const [libraryEditDraft,setLibraryEditDraft]=useState(null);
  const importRef=useRef(null);

  useEffect(()=>{
    if(players.some(p=>p.inAuction===false))setPlayers(ps=>ps.map(p=>({...p,inAuction:true})));
  },[]);

  const exportPlayers=()=>{
    const blob=new Blob([JSON.stringify({version:2,exportedAt:new Date().toISOString(),players},null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`gochubat-players-${Date.now()}.json`;a.click();URL.revokeObjectURL(url);
  };
  const importPlayers=async(file)=>{
    try{
      const raw=JSON.parse(await file.text());
      const list=Array.isArray(raw)?raw:raw.players;
      if(!Array.isArray(list))throw new Error();
      if(!confirm(`${list.length}명의 선수 명단을 불러와 현재 방 목록을 교체할까요?`))return;
      setPlayers(list.map((p,i)=>({
        id:p.id||crypto.randomUUID(),
        libraryId:p.libraryId||null,
        name:String(p.name||'선수'),
        riotId:String(p.riotId||''),
        tier:normalizeTier(p.tier),
        main:ROLE_CODES[String(p.main).toUpperCase()]||'TOP',
        sub:p.sub==='없음'||ROLES.includes(p.sub)?(p.sub||'없음'):'없음',
        status:'waiting',unsoldCount:0,retryExcluded:false,excluded:false,inAuction:true,
        imageUrl:p.imageUrl||'',soldTeamId:null,soldPrice:null
      })));
    }catch{
      alert('올바른 선수 명단 JSON 파일이 아닙니다.');
    }finally{
      if(importRef.current)importRef.current.value='';
    }
  };

  const add=()=>{
    if(!f.name.trim())return;
    setPlayers(p=>[...p,{id:crypto.randomUUID(),libraryId:null,...f,name:f.name.trim(),riotId:f.riotId.trim(),status:'waiting',unsoldCount:0,retryExcluded:false,excluded:false,inAuction:true,imageUrl:'',soldTeamId:null,soldPrice:null}]);
    setF({name:'',riotId:'',tier:'마스터-',main:'TOP',sub:'없음'});
  };

  const addPermanent=async()=>{
    if(!libraryLoaded)return alert('먼저 선수 보관함을 열어 주세요.');
    if(!libraryForm.name.trim())return alert('선수 이름을 입력해 주세요.');
    const player=normalizeLibraryPlayer({...libraryForm,libraryId:crypto.randomUUID()});
    const duplicate=libraryPlayers.find(p=>playerIdentity(p)===playerIdentity(player));
    let next;
    if(duplicate){
      if(!confirm(`${duplicate.name} 선수와 같은 롤 닉네임/이름이 이미 있습니다. 기존 정보를 새 내용으로 수정할까요?`))return;
      next=libraryPlayers.map(p=>p.libraryId===duplicate.libraryId?{...player,libraryId:duplicate.libraryId}:p);
    }else{
      next=[...libraryPlayers,player];
    }
    const ok=await onPersistLibrary(next,duplicate?'기존 선수 정보를 수정해 영구 저장했습니다.':'새 선수를 영구 등록했습니다.');
    if(ok)setLibraryForm({name:'',riotId:'',tier:'마스터-',main:'TOP',sub:'없음'});
  };

  const importPermanentBulk=async()=>{
    if(!libraryLoaded)return alert('먼저 선수 보관함을 열어 주세요.');
    const {entries,errors}=parsePlayerLines(libraryBulk);
    if(errors.length){alert(errors.join('\n'));return;}
    if(!entries.length)return;
    const next=[...libraryPlayers];
    for(const entry of entries){
      const normalized=normalizeLibraryPlayer({...entry,libraryId:crypto.randomUUID()});
      const index=next.findIndex(p=>playerIdentity(p)===playerIdentity(normalized));
      if(index>=0)next[index]={...next[index],...normalized,libraryId:next[index].libraryId};
      else next.push(normalized);
    }
    const ok=await onPersistLibrary(next,`${entries.length}명의 정보를 선수 보관함에 등록·업데이트했습니다.`);
    if(ok)setLibraryBulk('');
  };

  const mergeCurrentRoomIntoLibrary=async()=>{
    if(!libraryLoaded)return alert('먼저 선수 보관함을 열어 주세요.');
    const next=[...libraryPlayers];
    for(const roomPlayer of players){
      const normalized=normalizeLibraryPlayer({
        ...roomPlayer,
        libraryId:roomPlayer.libraryId||crypto.randomUUID()
      });
      const index=next.findIndex(p=>
        (roomPlayer.libraryId&&p.libraryId===roomPlayer.libraryId)||
        playerIdentity(p)===playerIdentity(normalized)
      );
      if(index>=0)next[index]={...next[index],...normalized,libraryId:next[index].libraryId};
      else next.push(normalized);
    }
    await onPersistLibrary(next,`현재 방 선수 ${players.length}명의 정보를 선수 보관함에 합쳤습니다.`);
  };

  const addLibraryPlayerToRoom=(player)=>{
    const already=players.some(p=>(player.libraryId&&p.libraryId===player.libraryId)||playerIdentity(p)===playerIdentity(player));
    if(already)return;
    setPlayers(ps=>[...ps,{
      ...player,
      id:crypto.randomUUID(),
      libraryId:player.libraryId,
      status:'waiting',unsoldCount:0,retryExcluded:false,excluded:false,inAuction:true,
      soldTeamId:null,soldPrice:null
    }]);
  };

  const addVisibleLibraryToRoom=()=>{
    const existingIds=new Set(players.filter(p=>p.libraryId).map(p=>p.libraryId));
    const existingIdentity=new Set(players.map(playerIdentity));
    const addList=libraryVisible.filter(p=>!existingIds.has(p.libraryId)&&!existingIdentity.has(playerIdentity(p)));
    if(!addList.length)return alert('현재 검색 결과의 선수는 이미 모두 현재 방에 들어가 있습니다.');
    setPlayers(ps=>[...ps,...addList.map(player=>({
      ...player,id:crypto.randomUUID(),libraryId:player.libraryId,
      status:'waiting',unsoldCount:0,retryExcluded:false,excluded:false,inAuction:true,soldTeamId:null,soldPrice:null
    }))]);
  };

  const saveLibraryEdit=async()=>{
    if(!libraryEditDraft)return;
    if(!libraryEditDraft.name.trim())return alert('선수 이름을 입력해 주세요.');
    const next=libraryPlayers.map(p=>p.libraryId===libraryEditDraft.libraryId?normalizeLibraryPlayer(libraryEditDraft):p);
    const ok=await onPersistLibrary(next,`${libraryEditDraft.name} 선수 정보를 수정했습니다.`);
    if(ok){setLibraryEditId(null);setLibraryEditDraft(null);}
  };

  const deleteLibraryPlayer=async(player)=>{
    if(!confirm(`${player.name} 선수를 선수 보관함에서 삭제할까요?\n현재 작업방에 이미 추가된 선수는 그대로 유지됩니다.`))return;
    const next=libraryPlayers.filter(p=>p.libraryId!==player.libraryId);
    const ok=await onPersistLibrary(next,`${player.name} 선수를 선수 보관함에서 삭제했습니다.`);
    if(ok)return;
  };

  const saveRoomPlayerToLibrary=async(player)=>{
    if(!libraryLoaded)return alert('먼저 선수 보관함을 열어 주세요.');
    const normalized=normalizeLibraryPlayer({...player,libraryId:player.libraryId||crypto.randomUUID()});
    const index=libraryPlayers.findIndex(p=>
      (player.libraryId&&p.libraryId===player.libraryId)||
      playerIdentity(p)===playerIdentity(normalized)
    );
    const next=[...libraryPlayers];
    let finalId=normalized.libraryId;
    if(index>=0){finalId=next[index].libraryId;next[index]={...next[index],...normalized,libraryId:finalId};}
    else next.push(normalized);
    const ok=await onPersistLibrary(next,index>=0?`${player.name} 선수의 영구 정보를 업데이트했습니다.`:`${player.name} 선수를 선수 보관함에 등록했습니다.`);
    if(ok)setPlayers(ps=>ps.map(x=>x.id===player.id?{...x,libraryId:finalId}:x));
  };

  const normalized=search.trim().toLowerCase();
  const visible=players.filter(p=>!normalized||p.name.toLowerCase().includes(normalized)||(p.riotId||'').toLowerCase().includes(normalized)||p.tier.toLowerCase().includes(normalized)||lane(p.main).includes(normalized)||lane(p.sub||"").includes(normalized)||p.main.toLowerCase().includes(normalized)||(p.sub||'').toLowerCase().includes(normalized));

  const lq=librarySearch.trim().toLowerCase();
  const libraryVisible=libraryPlayers.filter(p=>
    !lq||p.name.toLowerCase().includes(lq)||(p.riotId||'').toLowerCase().includes(lq)||p.tier.toLowerCase().includes(lq)||lane(p.main).includes(lq)||lane(p.sub||"").includes(lq)||p.main.toLowerCase().includes(lq)||(p.sub||'').toLowerCase().includes(lq)
  );
  return <section className="panel full-panel">
    <div className="panel-title"><div><span>PLAYER DATABASE</span><h2>선수 관리</h2></div><b>현재 방 {players.length}명</b></div>

    <div className="library-hero">
      <div><span>PLAYER VAULT</span><h3>저장된 선수에서 필요한 사람만 바로 추가하세요.</h3><p>한 번 등록한 선수는 계속 남아 있고, <b>추가</b>를 누르면 바로 현재 경매 참가자로 들어갑니다.</p></div>
      <div className="library-stats"><strong>{libraryLoaded?libraryPlayers.length:'—'}</strong><small>{libraryLoaded?'영구 등록 선수':'DB 미연결'}</small></div>
    </div>

    <div className={`library-toolbar ${libraryLoaded?'vault-connected':''}`}>
      {libraryLoaded?<>
        <div className="vault-connected-status"><b>선수 보관함 연결됨</b><span>{libraryPlayers.length}명 저장 · 다음 접속부터 이 PC에서는 자동 연결됩니다.</span></div>
        <button onClick={mergeCurrentRoomIntoLibrary} disabled={libraryBusy}>현재 방 선수 저장</button>
        <button className="danger-lite" onClick={()=>onLibraryKeyChange('')}>연결키 변경</button>
      </>:<>
        <input type="password" value={libraryKey} onChange={e=>onLibraryKeyChange(e.target.value)} placeholder="처음 한 번만 사용할 연결키 입력 · 8자 이상" autoComplete="off"/>
        <button disabled={libraryBusy||libraryKey.length<8} onClick={onLoadLibrary}>선수 보관함 열기</button>
        <small>{libraryMessage||'처음 한 번만 연결키를 정하면 이 PC에서는 다음부터 자동으로 열립니다. 다른 PC에서 사용할 때만 같은 키를 입력하면 됩니다.'}</small>
      </>}
    </div>

    {libraryLoaded&&<>
      <section className="permanent-db-shell">
        <header className="permanent-db-head">
          <div><span>SAVED PLAYERS</span><h3>저장 선수</h3><p>오른쪽 <b>추가</b> 버튼을 누르면 바로 현재 경매 참가자로 들어갑니다.</p></div>
          <div className="permanent-db-actions"><strong>{libraryPlayers.length}명 저장</strong></div>
        </header>

        <div className="permanent-register-grid">
          <input value={libraryForm.name} onChange={e=>setLibraryForm({...libraryForm,name:e.target.value})} placeholder="이름"/>
          <input value={libraryForm.riotId} onChange={e=>setLibraryForm({...libraryForm,riotId:e.target.value})} placeholder="롤닉네임#태그"/>
          <select value={libraryForm.tier} onChange={e=>setLibraryForm({...libraryForm,tier:e.target.value})}>{TIERS.map(t=><option key={t}>{t}</option>)}</select>
          <select value={libraryForm.main} onChange={e=>setLibraryForm({...libraryForm,main:e.target.value})}>{ROLES.map(r=><option key={r} value={r}>{lane(r)}</option>)}</select>
          <select value={libraryForm.sub} onChange={e=>setLibraryForm({...libraryForm,sub:e.target.value})}><option>없음</option>{ROLES.map(r=><option key={r} value={r}>{lane(r)}</option>)}</select>
          <button className="primary-btn" disabled={libraryBusy} onClick={addPermanent}>영구 등록</button>
        </div>

        <details className="permanent-bulk-details">
          <summary>여러 명 한 번에 등록</summary>
          <div className="bulk-entry permanent-bulk">
            <div><span>QUICK IMPORT</span><h3>여러 명 한 번에 등록</h3><small>예: 유노/퀸카조미연#KR1/M991/원딜 · 정우/김정우#1007/D1/정글 탑</small></div>
            <textarea value={libraryBulk} onChange={e=>setLibraryBulk(e.target.value)} placeholder={'유노/퀸카조미연#KR1/M991/원딜\n정우/김정우#1007/D1/정글 탑'} rows={4}/>
            <button disabled={libraryBusy} onClick={importPermanentBulk}>등록 / 기존 선수 업데이트</button>
          </div>
        </details>

        <div className="permanent-db-toolbar simple">
          <input value={librarySearch} onChange={e=>setLibrarySearch(e.target.value)} placeholder="선수 검색 · 이름 / 롤닉 / 티어 / 라인"/>
          <span>{libraryVisible.length}명</span>
          <button className="primary-btn" onClick={addVisibleLibraryToRoom}>검색 결과 전체 추가</button>
        </div>

        <div className="permanent-player-list">
          {libraryVisible.map(p=>{
            const inRoom=players.some(x=>(p.libraryId&&x.libraryId===p.libraryId)||playerIdentity(x)===playerIdentity(p));
            return <div className={`permanent-player-row simple ${inRoom?'in-room':''}`} key={p.libraryId}>
              <div className="permanent-player-name"><b>{p.name}</b><small>{p.riotId||'롤 닉네임 미등록'}</small></div>
              <span className="permanent-tier">{p.tier}</span>
              <span>{lane(p.main)}{lane(p.sub)&&lane(p.sub)!=='없음'?` / ${lane(p.sub)}`:''}</span>
              <div className="row-actions">
                <button className={inRoom?'added-player-btn':'add-player-btn'} disabled={inRoom} onClick={()=>addLibraryPlayerToRoom(p)}>{inRoom?'추가됨':'추가'}</button>
                <button onClick={()=>{setLibraryEditId(p.libraryId);setLibraryEditDraft({...p})}}>수정</button>
                <button className="danger-lite" onClick={()=>deleteLibraryPlayer(p)}>삭제</button>
              </div>
            </div>
          })}
          {!libraryVisible.length&&<div className="selection-empty">등록된 선수가 없거나 검색 결과가 없습니다.</div>}
        </div>
      </section>
    </>}

    <div className="current-room-divider">
      <div><span>CURRENT AUCTION</span><h3>현재 경매 참가 선수</h3><p>여기에 들어온 선수는 바로 경매에 참가합니다. 빼고 싶으면 오른쪽에서 방에서 삭제만 누르면 됩니다.</p></div>
      <strong>{players.length}명 참가</strong>
    </div>

    <div className="slot-toolbar">
      <input value={slotName} onChange={e=>setSlotName(e.target.value)} placeholder="명단 슬롯 이름"/>
      <button onClick={()=>savePlayerSlot(slotName)}>공용 저장 명단에 저장</button>
      <select onChange={e=>e.target.value&&loadPlayerSlot(e.target.value)} defaultValue=""><option value="">공용 저장 명단 불러오기</option>{playerSlots.map(x=><option key={x.name} value={x.name}>{x.name} · {x.players.length}명</option>)}</select>
      <button onClick={exportPlayers}>JSON 내보내기</button><button onClick={()=>importRef.current?.click()}>JSON 불러오기</button>
      <input ref={importRef} type="file" accept="application/json,.json" hidden onChange={e=>e.target.files?.[0]&&importPlayers(e.target.files[0])}/>
    </div>
    <div className="slot-help-row">
      <span>저장 명단은 <b>이 PC의 모든 새 작업방</b>에서 그대로 다시 불러올 수 있습니다.</span>
      <span>다른 PC에서도 같은 선수들을 쓰려면 위의 <b>선수 보관함</b>을 같은 연결키로 열면 됩니다.</span>
    </div>

    <RoomBulkImport players={players} setPlayers={setPlayers}/>

    <div className="player-form current-room-add">
      <input value={f.name} onChange={e=>setF({...f,name:e.target.value})} onKeyDown={e=>e.key==='Enter'&&add()} placeholder="임시 선수 이름"/>
      <input value={f.riotId} onChange={e=>setF({...f,riotId:e.target.value})} placeholder="롤닉네임#태그"/>
      <select value={f.tier} onChange={e=>setF({...f,tier:e.target.value})}>{TIERS.map(t=><option key={t}>{t}</option>)}</select>
      <select value={f.main} onChange={e=>setF({...f,main:e.target.value})}>{ROLES.map(r=><option key={r} value={r}>{lane(r)}</option>)}</select>
      <select value={f.sub} onChange={e=>setF({...f,sub:e.target.value})}><option>없음</option>{ROLES.map(r=><option key={r} value={r}>{lane(r)}</option>)}</select>
      <button onClick={add}>현재 방에만 추가</button>
    </div>


    <div className="simple-room-search"><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="현재 경매 선수 검색 · 이름 / 롤닉 / 티어 / 라인"/></div>

    <div className="player-table selectable-player-table simple-room-list">
      <div className="table-head"><span>선수</span><span>티어</span><span>주라인</span><span>부라인</span><span>상태</span><span/></div>
      {visible.map(p=><div className="table-row" key={p.id}>
        <b>{p.name}{p.riotId&&<small className="player-riot-id">{p.riotId}</small>}</b><span>{p.tier}</span><span>{lane(p.main)}</span><span>{lane(p.sub)||'없음'}</span>
        <span className={`wait-tag ${p.status}`}>{p.status==='waiting'?'대기':p.status==='sold'?'낙찰':'유찰 매물'}</span>
        <div className="row-actions">
          {p.status!=='waiting'&&<button onClick={()=>onRecoverPlayer?.(p)}>복구</button>}
          <button onClick={()=>setEditId(p.id)}>수정</button>
          <button onClick={()=>{if(confirm(`${p.name} 선수를 현재 방에서 삭제할까요?\n선수 보관함에는 영향을 주지 않습니다.`))setPlayers(ps=>ps.filter(x=>x.id!==p.id))}}>방에서 삭제</button>
        </div>
      </div>)}
      {!visible.length&&<div className="selection-empty">조건에 맞는 선수가 없습니다.</div>}
    </div>

    {libraryEditId&&libraryEditDraft&&<div className="room-modal-backdrop">
      <section className="room-modal player-edit-modal">
        <button className="room-modal-close" onClick={()=>{setLibraryEditId(null);setLibraryEditDraft(null)}}><X size={20}/></button>
        <span>PERMANENT PROFILE</span><h2>영구 선수 정보 수정</h2>
        <label>이름<input value={libraryEditDraft.name} onChange={e=>setLibraryEditDraft({...libraryEditDraft,name:e.target.value})}/></label>
        <label>롤 닉네임#태그<input value={libraryEditDraft.riotId||''} onChange={e=>setLibraryEditDraft({...libraryEditDraft,riotId:e.target.value})}/></label>
        <label>티어<select value={libraryEditDraft.tier} onChange={e=>setLibraryEditDraft({...libraryEditDraft,tier:e.target.value})}>{TIERS.map(t=><option key={t}>{t}</option>)}</select></label>
        <div className="edit-roles">
          <label>주라인<select value={libraryEditDraft.main} onChange={e=>setLibraryEditDraft({...libraryEditDraft,main:e.target.value})}>{ROLES.map(r=><option key={r} value={r}>{lane(r)}</option>)}</select></label>
          <label>부라인<select value={libraryEditDraft.sub||'없음'} onChange={e=>setLibraryEditDraft({...libraryEditDraft,sub:e.target.value})}><option>없음</option>{ROLES.map(r=><option key={r} value={r}>{lane(r)}</option>)}</select></label>
        </div>
        <button className="primary-btn" disabled={libraryBusy} onClick={saveLibraryEdit}>선수 보관함에 저장</button>
      </section>
    </div>}

    {editId&&(()=>{const p=players.find(x=>x.id===editId);if(!p)return null;return <div className="room-modal-backdrop"><section className="room-modal player-edit-modal">
      <button className="room-modal-close" onClick={()=>setEditId(null)}><X size={20}/></button><span>CURRENT ROOM PROFILE</span><h2>현재 방 선수 수정</h2>
      <label>이름<input value={p.name} onChange={e=>setPlayers(ps=>ps.map(x=>x.id===p.id?{...x,name:e.target.value}:x))}/></label>
      <label>롤 닉네임#태그<input value={p.riotId||''} onChange={e=>setPlayers(ps=>ps.map(x=>x.id===p.id?{...x,riotId:e.target.value}:x))}/></label>
      <label>티어<select value={p.tier} onChange={e=>setPlayers(ps=>ps.map(x=>x.id===p.id?{...x,tier:e.target.value}:x))}>{TIERS.map(t=><option key={t}>{t}</option>)}</select></label>
      <div className="edit-roles"><label>주라인<select value={p.main} onChange={e=>setPlayers(ps=>ps.map(x=>x.id===p.id?{...x,main:e.target.value}:x))}>{ROLES.map(r=><option key={r} value={r}>{lane(r)}</option>)}</select></label><label>부라인<select value={p.sub||'없음'} onChange={e=>setPlayers(ps=>ps.map(x=>x.id===p.id?{...x,sub:e.target.value}:x))}><option>없음</option>{ROLES.map(r=><option key={r} value={r}>{lane(r)}</option>)}</select></label></div>
      <div className="edit-save-row"><button className="room-save" onClick={()=>setEditId(null)}>현재 방만 저장</button><button className="primary-btn" disabled={!libraryLoaded||libraryBusy} onClick={()=>saveRoomPlayerToLibrary(p)}>{p.libraryId?'선수 보관함에도 반영':'선수 보관함에 등록'}</button></div>
      {!libraryLoaded&&<small>선수 보관함에도 저장하려면 위에서 먼저 보관함을 연결해 주세요.</small>}
    </section></div>})()}
  </section>;
}
function FullPlayerList({players,teams,setActive,setCurrentPlayerId}){
  const [filter,setFilter]=useState('ALL');
  const auctionPlayers=players.filter(p=>p.inAuction!==false);
  const shown=auctionPlayers.filter(p=>filter==='ALL'||p.main===filter||p.main==='올라이너');
  const choose=(p)=>{setCurrentPlayerId(p.id);setActive('auction')};
  return <section className="team-list-screen full-list-page">
    <div className="panel-title page-switch-title">
      <div><span>PLAYER DATABASE</span><h2>전체목록</h2></div>
      <div className="page-switch-buttons">
        <button className="active">전체목록</button>
        <button onClick={()=>setActive('teams')}>팀 목록</button>
      </div>
    </div>
    <div className="list-filter-large">{['ALL',...ROLES].map(r=><button key={r} className={filter===r?'active':''} onClick={()=>setFilter(r)}>{lane(r)}</button>)}</div>
    <div className="standalone-player-grid">
      {shown.map(p=>{
        const team=teams.find(t=>t.id===p.soldTeamId);
        const roles=`${lane(p.main)}${lane(p.sub)&&lane(p.sub)!=='없음'?` / ${lane(p.sub)}`:''}`;
        return <button key={p.id} className={`draft-face standalone ${p.status==='sold'?'completed':''} ${p.status==='unsold'?'unsold':''}`} onClick={()=>['waiting','unsold'].includes(p.status)&&choose(p)}>
          <DraftFace p={p} team={team} />
    </button>
      })}
    </div>
  </section>;
}

function TeamList({teams,setActive}){
  return <section className="team-list-screen">
    <div className="panel-title page-switch-title"><div><span>TEAM DATABASE</span><h2>팀 목록</h2></div><div className="page-switch-buttons"><button onClick={()=>setActive('list')}>전체목록</button><button className="active">팀 목록</button></div></div>
    <div className="team-list-grid">
      {teams.map((team,index)=><article className={`team-list-card palette-${Number(team.colorIndex??index)%8}`} key={team.id}>
        <header><div><small>TEAM {String(index+1).padStart(2,'0')} · 평균 {averageTier(team.roster)}</small><h3>{team.name}</h3></div><strong>{team.points.toLocaleString()}P</strong></header>
        <div className="team-list-members">
          {team.roster.length?team.roster.map(m=><div className="team-list-member" key={`${team.id}-${m.id}`}>
            <div className="mini-avatar">{(m.name||'?').slice(0,2)}</div>
            <div><b>{m.name}</b><small>{m.tier} · {lane(m.main)}{lane(m.sub)&&lane(m.sub)!=='없음'?`/${lane(m.sub)}`:''}</small></div>
            <strong>{Number(m.price||0).toLocaleString()}P</strong>
          </div>):<div className="team-list-empty">아직 영입한 선수가 없습니다.</div>}
        </div>
      </article>)}
    </div>
  </section>;
}

function Roulette({players,setPlayers,setActive,setCurrentPlayerId}) {
  const [picked,setPicked]=useState(null);
  const [spinning,setSpinning]=useState(false);
  const eligible=useMemo(()=>players.filter(p=>p.status==='waiting'&&!p.excluded),[players]);

  const spin=()=>{
    if(!eligible.length||spinning)return;
    setSpinning(true);
    setPicked(null);
    setTimeout(()=>{
      const selected=eligible[Math.floor(Math.random()*eligible.length)];
      setPicked(selected);
      setCurrentPlayerId(selected.id);
      setSpinning(false);
    },2000);
  };

  return <div className="roulette-layout">
    <section className="panel wheel-panel">
      <div className="panel-title"><div><span>RANDOM PICK</span><h2>랜덤 룰렛</h2></div></div>
      <div className={spinning?'wheel spinning':'wheel'}><div className="wheel-center"><Dices size={34}/></div></div>
      <div className="picked-name">{spinning?'추첨 중...':picked?.name??'대기 중'}</div>
      <div className="roulette-buttons">
        <button className="primary-btn large" onClick={spin}>룰렛 돌리기</button>
        <button disabled={!picked} onClick={()=>setActive('auction')}>경매 화면으로 이동</button>
      </div>
    </section>

    <section className="panel">
      <div className="panel-title compact">
        <div><span>ENTRY LIST</span><h2>룰렛 명단</h2></div><b>{eligible.length}명 참가</b>
      </div>
      <div className="roulette-list">
        {players.map(p=>{
          const off=p.excluded||p.status!=='waiting';
          return <button
            key={p.id}
            className={off?'roulette-entry excluded':'roulette-entry'}
            onClick={()=>p.status==='waiting'&&setPlayers(ps=>ps.map(x=>x.id===p.id?{...x,excluded:!x.excluded}:x))}
          >
            <div><b>{p.name}</b><small>{p.tier} · {lane(p.main)}</small></div>
            <span>{p.status!=='waiting'?'경매 완료':p.excluded?'제외됨':'참가'}</span>
          </button>
        })}
      </div>
    </section>
  </div>;
}

function SettingsView({settings,setSettings,teams,setTeams,onResetAll,hasProgress,onClearUndo}) {
  const [d,setD]=useState(settings);
  const [steps,setSteps]=useState(settings.bidSteps.join(','));
  const [notice,setNotice]=useState('');

  useEffect(()=>{
    setD(settings);
    setSteps(settings.bidSteps.join(','));
  },[settings]);

  const applyPreset=count=>{
    setD(previous=>({
      ...previous,
      teamCount:count,
      teamNames:Array.from({length:count},(_,i)=>previous.teamNames[i]||((i+1)+'팀')),
      teamPoints:Array.from({length:count},(_,i)=>previous.teamPoints[i]??1000)
    }));
  };

  const addTeam=()=>{
    const nextIndex=d.teamNames.length;
    setD(x=>({
      ...x,
      teamCount:x.teamCount+1,
      teamNames:[...x.teamNames,`${nextIndex+1}팀`],
      teamPoints:[...x.teamPoints,1000]
    }));
  };

  const removeTeam=(index)=>{
    if(d.teamCount<=2){
      alert('팀은 최소 2팀이 필요합니다.');
      return;
    }

    const teamName=d.teamNames[index]||`${index+1}팀`;
    if(!confirm(`${teamName}을(를) 설정에서 삭제할까요?\n설정 저장 후 해당 위치의 팀 데이터도 제거됩니다.`)) return;

    const names=d.teamNames.filter((_,i)=>i!==index);
    const points=d.teamPoints.filter((_,i)=>i!==index);

    setD(x=>({
      ...x,
      teamCount:x.teamCount-1,
      teamNames:names,
      teamPoints:points
    }));
  };

  const save=()=>{
    const bids=steps
      .split(',')
      .map(x=>Number(x.trim()))
      .filter(x=>Number.isSafeInteger(x)&&x>0);

    if(!bids.length) return alert('입찰 단위를 입력하세요.');
    if(d.teamNames.length<2) return alert('팀은 최소 2팀이 필요합니다.');

    const next={
      ...d,
      title:d.title.trim()||DEFAULT_TITLE,
      teamCount:d.teamNames.length,
      teamNames:d.teamNames.map((name,i)=>name.trim()||`${i+1}팀`),
      teamPoints:d.teamPoints.map(point=>Math.max(0,Math.trunc(Number(point)||0))),
      bidSteps:[...new Set(bids)].sort((a,b)=>a-b),
      clockSeconds:Math.max(3,Math.min(120,Math.round(Number(d.clockSeconds)||10))),
      rouletteSeconds:Math.max(2,Math.min(15,Number(d.rouletteSeconds)||4.5))
    };

    const teamConfigChanged=next.teamCount!==settings.teamCount
      || next.teamPoints.some((points,i)=>points!==settings.teamPoints[i]);
    if(hasProgress&&teamConfigChanged)return setNotice('경매 진행 중에는 팀 수와 시작 포인트를 변경할 수 없습니다.');
    setSettings(next);
    setTeams(previous=>makeTeams(next,teamConfigChanged?[]:previous));
    if(teamConfigChanged)onClearUndo();
    setNotice('설정을 저장했습니다.');

  };

  return <section className="panel full-panel">
    <div className="panel-title">
      <div><span>AUCTION CONFIG</span><h2>경매 상세 설정</h2></div>
      <b>현재 {d.teamNames.length}팀</b>
    </div>

    <section className="studio">
    <div className="studio-preview" {...skin(d)}><small>STUDIO　 /　 PREVIEW</small><strong>{d.title}</strong><span>화르륵 파이리　·　낙찰 완료　750P</span></div>
    <div><h3>방송 연출</h3>
    <label>무대<select value={d.backdrop||'eclipse'} onChange={e=>setD({...d,backdrop:e.target.value})}><option value="polar">오로라 베일</option><option value="onyx">블랙 오닉스</option><option value="ember">앰버 라운지</option><option value="eclipse">일월의 계곡</option><option value="winter">설원 마을</option><option value="forest">버섯 숲</option><option value="plain">단색 스튜디오</option></select></label>
    <label>배경 밝기　{d.light??65}%<input type="range" min="0" max="100" value={d.light??65} onChange={e=>setD({...d,light:+e.target.value})}/></label>
    <label>사운드<select value={d.voice||'glass'} onChange={e=>setD({...d,voice:e.target.value})}><option value="velvet">벨벳 · 저음 화음</option><option value="bell">벨 · 긴 잔향</option><option value="pulse">펄스 · 짧은 전자음</option><option value="glass">크리스털</option><option value="synth">신스</option><option value="quiet">크리스털 · 룰렛 틱 제외</option></select></label>
    <label>음량　{d.volume??48}%<input type="range" min="0" max="100" value={d.volume??48} onChange={e=>setD({...d,volume:+e.target.value})}/></label>
    <label>명단 간격<select value={d.density||'normal'} onChange={e=>setD({...d,density:e.target.value})}><option value="normal">표준</option><option value="dense">간결하게</option><option value="large">크게 보기</option></select></label>
    {Object.entries({ids:'명단에 롤 ID 표시',showCost:'명단에 낙찰가 표시',mutedTick:'룰렛 진행음만 끄기'}).map(([k,label])=><label className="optin" key={k}><input type="checkbox" checked={!!d[k]} onChange={e=>setD({...d,[k]:e.target.checked})}/>{label}</label>)}
    <div className="listen">{[['result','추첨'],['bid','입찰'],['sold','낙찰'],['unsold','유찰']].map(([k,v])=><button type="button" key={k} disabled={!d.sound} onClick={()=>playUiSound(k,d)}>{v} 듣기</button>)}</div>
    </div></section>
    <div className="settings-grid settings-grid-no-count">
      <label>
        <span>경매 화면 제목</span>
        <input maxLength={80} value={d.title} onChange={e=>setD({...d,title:e.target.value})}/>
      </label>
      <label>
        <span>경매 화면 유형</span>
        <select value={d.auctionMode||'regular'} onChange={e=>setD({...d,auctionMode:e.target.value})}>
          <option value="regular">일반내전 · 카드형 방송 화면</option>
          <option value="season">정기내전 · 20~40명+ 압축 화면</option>
        </select>
        <small>기능과 데이터는 같고 경매 화면 레이아웃만 달라집니다.</small>
      </label>
      <label>
        <span>입찰 단위</span>
        <input value={steps} onChange={e=>setSteps(e.target.value)} placeholder="10,20,50,100"/>
      </label>
      <label>
        <span>자동 입찰 제한 시간 (초)</span>
        <input type="number" min="3" max="120" step="1" value={d.clockSeconds??10} onChange={e=>setD({...d,clockSeconds:e.target.value})}/>
        <small>3~120초 · 입찰할 때마다 처음부터 다시 시작</small>
      </label>
      <label>
        <span>룰렛 시간 (초)</span>
        <input type="number" min="2" max="15" step="0.5" value={d.rouletteSeconds??4.5} onChange={e=>setD({...d,rouletteSeconds:e.target.value})}/>
        <small>2초~15초 · 선수 수와 관계없이 설정한 시간으로 진행</small>
      </label>
    </div>

    <div className="option-grid">
      {Object.entries({autoClock:'룰렛 후 자동 입찰',clockSound:'카운트 효과음',autoPass:'무입찰 자동 유찰'}).map(([key,label])=><button key={key} className={'option-card '+(d[key]?'active':'')} onClick={()=>setD({...d,[key]:!d[key]})}><div><b>{label}</b><small>{d[key]?'ON':'OFF'}</small></div></button>)}
      <button className={d.sound?'option-card active':'option-card'} onClick={()=>setD({...d,sound:!d.sound})}>
        <div><b>효과음</b><small>{d.sound?'ON':'OFF'}</small></div>
      </button>
      <button className={d.animation?'option-card active':'option-card'} onClick={()=>setD({...d,animation:!d.animation})}>
        <Sparkles size={20}/>
        <div><b>애니메이션</b><small>{d.animation?'ON':'OFF'}</small></div>
      </button>
    </div>

    <div className="team-section-header">
      <div>
        <h3>팀별 설정</h3>
        <p>팀 수 제한 없이 필요한 만큼 추가할 수 있습니다. 최소 2팀.</p>
      </div>
      <button className="add-team-btn" onClick={addTeam} disabled={hasProgress}>
        <Plus size={16}/> 팀 추가
      </button>
    </div>

    <div className="bid-increments team-presets" aria-label="팀 수 빠른 설정">
      {[2,4,8].map(count=><button key={count} type="button" disabled={hasProgress} aria-pressed={d.teamCount===count}
        onClick={()=>applyPreset(count)}>{count*5}인 · {count}팀</button>)}
    </div>
    <div className="team-config-list">
      {d.teamNames.map((name,i)=>
        <div className="team-config-row unlimited" key={`team-${i}`}>
          <span className="team-order">{String(i+1).padStart(2,'0')}</span>
          <label>
            <span>팀 이름</span>
            <input value={name} onChange={e=>{
              const a=[...d.teamNames];
              a[i]=e.target.value;
              setD({...d,teamNames:a});
            }}/>
          </label>
          <label>
            <span>시작 포인트</span>
            <input type="number" min="0" step="1" disabled={hasProgress} value={d.teamPoints[i]} onChange={e=>{
              const a=[...d.teamPoints];
              a[i]=Math.max(0,Number(e.target.value)||0);
              setD({...d,teamPoints:a});
            }}/>
          </label>
          <button
            className="delete-team-btn"
            onClick={()=>removeTeam(i)}
            disabled={hasProgress||d.teamCount<=2}
            title={d.teamCount<=2?'최소 2팀은 유지해야 합니다.':'팀 삭제'}
          >
            <Trash2 size={15}/> 삭제
          </button>
        </div>
      )}
    </div>

    <div className="settings-actions">
      <span role="status">{notice}</span><button className="danger-btn" onClick={onResetAll}><Trash2 size={16}/> 전체 초기화</button>
      <button className="primary-btn" onClick={save}><Save size={16}/> 설정 저장</button>
    </div>
  </section>;
}

function HistoryView({recent}) {return <section className="panel full-panel"><div className="panel-title"><div><span>AUCTION HISTORY</span><h2>최근 낙찰</h2></div><b>{recent.length}건</b></div><div className="history-list">{recent.length?recent.map((x,i)=><div className="history-row" key={x.id}><span>{String(i+1).padStart(2,'0')}</span><div><b>{x.player}</b><small>{x.time}</small></div><span>{x.team}</span><strong>{x.price}P</strong></div>):<div className="empty-state large">낙찰 기록 없음</div>}</div></section>}
function Watch({
  settings,teams,players,recent,currentPlayerId,
  livePrice,liveTeamName,spectatorEvent,unsoldList
}) {
  const current=players.find(p=>p.id===currentPlayerId);
  const activePlayers=players.filter(p=>p.inAuction!==false);
  const completed=activePlayers.filter(p=>p.status!=='waiting').length;
  const total=activePlayers.length;
  const waiting=activePlayers.filter(p=>p.status==='waiting').length;

  const [rouletteActive,setRouletteActive]=useState(false);
  const [rouletteDisplay,setRouletteDisplay]=useState('대기 중');
  const [resultOverlay,setResultOverlay]=useState(null);

  useEffect(()=>{
    if(!spectatorEvent) return;

    if(spectatorEvent.type==='roulette-start'){
      setRouletteActive(true);
      setRouletteDisplay('추첨 시작');
    }
    if(spectatorEvent.type==='roulette-preview'){
      setRouletteActive(true);
      setRouletteDisplay(spectatorEvent.name);
    }
    if(spectatorEvent.type==='roulette-result'){
      setRouletteActive(false);
      setRouletteDisplay(spectatorEvent.player?.name||'결과');
    }
    if(spectatorEvent.type==='sold'){
      setResultOverlay({
        type:'sold',
        player:spectatorEvent.sale.player,
        team:spectatorEvent.sale.team,
        price:spectatorEvent.sale.price
      });
      setTimeout(()=>setResultOverlay(null),2200);
    }
    if(spectatorEvent.type==='unsold'){
      setResultOverlay({type:'unsold',player:spectatorEvent.player});
      setTimeout(()=>setResultOverlay(null),1700);
    }
  },[spectatorEvent]);

  return <section className="panel spectator-page">
    {resultOverlay&&
      <div className={`spectator-result-overlay ${resultOverlay.type}`}>
        <div className="spectator-result-card">
          <Sparkles size={42}/>
          <span>{resultOverlay.type==='sold'?'AUCTION COMPLETE':'UNSOLD'}</span>
          <h2>{resultOverlay.player}</h2>
          <p>
            {resultOverlay.type==='sold'
              ?`${resultOverlay.team} · ${Number(resultOverlay.price).toLocaleString()}P 낙찰`
              :'유찰 처리되었습니다.'}
          </p>
        </div>
      </div>
    }

    <header className="spectator-header">
      <div>
        <div className="watch-brand">🍄 요들랜드 경매</div>
        <h2><TournamentTitle title={settings.title}/></h2>
      </div>
      <div className="spectator-status">
        <span className="status-live-dot"/>
        <b>{rouletteActive?'룰렛 진행 중':current?'입찰 진행 중':'경매 준비'}</b>
      </div>
      <div className="spectator-progress">
        <span>진행률</span>
        <b>{completed} / {total}</b>
        <small>남은 선수 {waiting}명</small>
      </div>
    </header>

    <div className="spectator-main-grid">
      <section className="spectator-current-card">
        <span className="spectator-label">CURRENT PLAYER</span>
        <div className="spectator-player-row">
          <div className="spectator-role-orb">{lane(current?.main)??'?'}</div>
          <div>
            <small>{current?.tier??'선수 없음'}</small>
            <h3>{current?.name??'룰렛을 기다리는 중'}</h3>
            <p>{current?`${lane(current.main)} / ${lane(current.sub)}`:'다음 선수를 추첨해주세요.'}</p>
          </div>
        </div>

        <div className="spectator-price-grid">
          <div>
            <span>현재 입찰가</span>
            <strong>{Number(livePrice||0).toLocaleString()}P</strong>
          </div>
          <div>
            <span>최고 입찰팀</span>
            <strong>{liveTeamName||'없음'}</strong>
          </div>
        </div>
      </section>

      <section className="spectator-roulette-card">
        <span className="spectator-label">RANDOM ROULETTE</span>
        <div className={rouletteActive?'spectator-wheel active':'spectator-wheel'}>
          <Dices size={38}/>
        </div>
        <div className={rouletteActive?'spectator-roulette-name active':'spectator-roulette-name'}>
          {rouletteDisplay}
        </div>
        <p>{rouletteActive?'선수를 추첨하고 있습니다...':'다음 룰렛을 기다리는 중'}</p>
      </section>
    </div>

    <section className="spectator-recent-section">
      <div className="spectator-section-title">
        <div><span>RECENT SALES</span><h3>최근 낙찰</h3></div>
      </div>
      <div className="spectator-recent-list">
        {recent.length?recent.slice(0,5).map(x=>
          <div className="spectator-recent-row" key={x.id}>
            <div><b>{x.player}</b><small>{x.team}</small></div>
            <strong>{Number(x.price).toLocaleString()}P</strong>
          </div>
        ):<div className="watch-empty">아직 낙찰 기록이 없습니다.</div>}
      </div>
    </section>

    <section className="spectator-unsold-section">
      <div className="spectator-section-title"><div><span>UNSOLD PLAYERS</span><h3>유찰 선수</h3></div><b>{unsoldList.length}명</b></div>
      <div className="spectator-unsold-list">
        {unsoldList.length?unsoldList.slice(0,12).map(x=><div className="spectator-unsold-row" key={x.id}><div><b>{x.player}</b><small>{x.tier||''}{lane(x.main)?` · ${lane(x.main)}/${lane(x.sub)}`:''}</small></div><span>{x.time}</span></div>):<div className="watch-empty">현재 유찰된 선수가 없습니다.</div>}
      </div>
    </section>

    <section className="spectator-rosters-section">
      <div className="spectator-section-title">
        <div><span>TEAM ROSTERS</span><h3>팀별 영입 현황</h3></div>
      </div>
      <div className="watch-rosters">
        {teams.map(team=>
          <article className="watch-team-card" key={team.id}>
            <header>
              <div>
                <b>{team.name}</b>
                <small>{team.roster.length}명 영입</small>
              </div>
              <strong>{team.points.toLocaleString()}P</strong>
            </header>

            <div className="watch-team-members">
              {team.roster.length?team.roster.map(member=>
                <div className="watch-member-row" key={`${team.id}-${member.id}`}>
                  <div>
                    <b>{member.name}</b>
                    <small>
                      {member.tier||''}
                      {lane(member.main)?` · ${lane(member.main)}/${lane(member.sub)}`:''}
                    </small>
                  </div>
                  <strong>{Number(member.price||0).toLocaleString()}P</strong>
                </div>
              ):<div className="watch-empty">영입한 선수가 없습니다.</div>}
            </div>
          </article>
        )}
      </div>
    </section>

    <p className="watch-note">
      관전자 화면 · 입찰 및 운영 버튼은 표시되지 않습니다.
    </p>
  </section>;
}

function Presentation({settings,teams,players,recent,currentPlayerId,livePrice,liveTeamName,spectatorEvent,unsoldList}){
 const current=players.find(p=>p.id===currentPlayerId);
 const [rName,setRName]=useState('대기 중'); const [rActive,setRActive]=useState(false);
 useEffect(()=>{const e=spectatorEvent;if(!e)return;if(e.type==='roulette-start'){setRActive(true);setRName('추첨 시작')}if(e.type==='roulette-preview'){setRActive(true);setRName(e.name)}if(e.type==='roulette-result'){setRActive(false);setRName(e.player?.name||'결과')}},[spectatorEvent]);
 return <div className="presentation-screen"><header><div><span>GOCHUBAT AUCTION</span><h1>{settings.title}</h1></div></header><main><section className="presentation-player"><div className="presentation-role">{lane(current?.main)??'?'}</div><div><small>{current?.tier??'선수 없음'}</small><h2>{current?.name??'다음 룰렛 대기'}</h2><p>{current?`${lane(current.main)} / ${lane(current.sub)}`:'룰렛을 기다리는 중'}</p></div></section><section className="presentation-bid"><span>현재 입찰가</span><strong>{Number(livePrice||0).toLocaleString()}P</strong><p>{liveTeamName||'입찰 팀 없음'}</p></section><section className="presentation-roulette"><div className={rActive?'presentation-wheel active':'presentation-wheel'}><Dices size={40}/></div><strong>{rName}</strong><small>{rActive?'룰렛 진행 중':'다음 추첨 대기'}</small></section></main><footer><div className="presentation-teams">{teams.map(t=><article key={t.id}><header><b>{t.name}</b><strong>{t.points.toLocaleString()}P</strong></header><div>{t.roster.map(m=><span key={`${t.id}-${m.id}`}>{m.name}<i>{m.price}P</i></span>)}</div></article>)}</div><div className="presentation-side"><section><h3>최근 낙찰</h3>{recent.slice(0,5).map(x=><p key={x.id}>{x.player}<b>{x.team} · {x.price}P</b></p>)}</section><section><h3>유찰</h3>{unsoldList.slice(0,5).map(x=><p key={x.id}>{x.player}</p>)}</section></div></footer></div>;
}


function AuctionOperator(){
  const [active,setActive]=useState('auction');
  const [roomDialog,setRoomDialog]=useState(false);
  const [roomLobby,setRoomLobby]=useState(false);
  const [roomList,setRoomList]=useState([]);
  const [roomListBusy,setRoomListBusy]=useState(false);
  const [roomListError,setRoomListError]=useState('');
  const [requestedRoomCode,setRequestedRoomCode]=useState('');
  const [roomBusy,setRoomBusy]=useState(false);
  const [roomError,setRoomError]=useState('');
  const [syncError,setSyncError]=useState('');
  const applyingRemoteRef=useRef(false);
  const syncReadyRef=useRef(false);
  const clientIdRef=useRef(`client-${Date.now()}-${Math.random().toString(36).slice(2)}`);
  const syncSeqRef=useRef(0);
  const latestSharedStateRef=useRef(null);
  const pendingSyncRef=useRef(null);
  const syncWritingRef=useRef(false);
  const roomLoadTokenRef=useRef(0);
  const storedLibraryAutoRef=useRef(false);
  useEffect(()=>{const fn=()=>setActive('teams');window.addEventListener('go-team-list',fn);return()=>window.removeEventListener('go-team-list',fn)},[]);
  const [settings,setSettings]=useState(DEFAULT_SETTINGS);
  const [players,setPlayers]=useState(DEFAULT_PLAYERS);
  const [teams,setTeams]=useState(makeTeams(DEFAULT_SETTINGS));
  const [recent,setRecent]=useState([]);
  const [auctionLog,setAuctionLog]=useState([]);
  const [undoStack,setUndoStack]=useState([]);
  const [playerSlots,setPlayerSlots]=useState([]);
  const [libraryPlayers,setLibraryPlayers]=useState([]);
  const [libraryKey,setLibraryKey]=useState('');
  const [libraryLoaded,setLibraryLoaded]=useState(false);
  const [libraryBusy,setLibraryBusy]=useState(false);
  const [libraryMessage,setLibraryMessage]=useState('');
  const [currentPlayerId,setCurrentPlayerId]=useState(null);
  const [spectatorEvent,setSpectatorEvent]=useState(null);
  const [unsoldList,setUnsoldList]=useState([]);
  const [roomStatus,setRoomStatus]=useState({connected:false,roomCode:'',adminKey:'',role:'local'});
  const [livePrice,setLivePrice]=useState(0);
  const [liveTeamName,setLiveTeamName]=useState('');
  const [ready,setReady]=useState(false);

  useEffect(()=>{
    const params=new URLSearchParams(window.location.search);
    const roomFromUrl=(params.get('room')||'').toUpperCase();
    try{
      const saved=JSON.parse(sessionStorage.getItem(ROOM_SESSION_KEY)||'null');
      if(saved?.roomCode&&saved?.adminKey&&(!roomFromUrl||saved.roomCode===roomFromUrl))setRoomStatus({connected:true,roomCode:saved.roomCode,adminKey:saved.adminKey,role:'admin'});
      else if(roomFromUrl){setRequestedRoomCode(roomFromUrl);setRoomDialog(true);}
      else setRoomLobby(true);
    }catch{}
    try{const raw=localStorage.getItem(KEY);if(raw){const x=JSON.parse(raw);const st=normalizeSettings(x.settings);setSettings(st);setPlayers((x.players||DEFAULT_PLAYERS).map(p=>({...p,tier:normalizeTier(p.tier),inAuction:p.inAuction!==false})));setTeams(makeTeams(st,x.teams||[]));setRecent(x.recent||[]);setAuctionLog(x.auctionLog||[]);setCurrentPlayerId(x.currentPlayerId??null);setUnsoldList(x.unsoldList||[]);setUndoStack(x.undoStack||JSON.parse(localStorage.getItem(UNDO_KEY)||'[]'));setLivePrice(x.livePrice||0);setLiveTeamName(x.liveTeamName||'');setSpectatorEvent(x.spectatorEvent||null);}}catch{}
    try{const ps=localStorage.getItem(PLAYER_SLOT_KEY);if(ps)setPlayerSlots(JSON.parse(ps));}catch{}
    try{const lk=localStorage.getItem(PLAYER_LIBRARY_KEY_STORAGE);if(lk&&lk.length>=8){setLibraryKey(lk);storedLibraryAutoRef.current=true;}}catch{}
    setReady(true)
  },[]);
  const localModeState=()=>({settings,players,teams,recent,auctionLog,currentPlayerId,unsoldList,undoStack,livePrice,liveTeamName,spectatorEvent});
  const persistLocalModeState=()=>{
    try{
      const snapshot=localModeState();
      localStorage.setItem(KEY,JSON.stringify(snapshot));
      localStorage.setItem(UNDO_KEY,JSON.stringify(snapshot.undoStack||[]));
    }catch{}
  };
  const restoreLocalModeState=()=>{
    try{
      const raw=localStorage.getItem(KEY);
      if(!raw){
        setSettings(DEFAULT_SETTINGS);setPlayers(DEFAULT_PLAYERS);setTeams(makeTeams(DEFAULT_SETTINGS));
        setRecent([]);setAuctionLog([]);setCurrentPlayerId(null);setUnsoldList([]);setUndoStack([]);
        setLivePrice(0);setLiveTeamName('');setSpectatorEvent(null);
        return;
      }
      const x=JSON.parse(raw);const st=normalizeSettings(x.settings);
      applyingRemoteRef.current=true;
      setSettings(st);
      setPlayers((x.players||DEFAULT_PLAYERS).map(p=>({...p,tier:normalizeTier(p.tier),inAuction:p.inAuction!==false})));
      setTeams(makeTeams(st,x.teams||[]));setRecent(x.recent||[]);setAuctionLog(x.auctionLog||[]);
      setCurrentPlayerId(x.currentPlayerId??null);setUnsoldList(x.unsoldList||[]);
      setUndoStack(x.undoStack||JSON.parse(localStorage.getItem(UNDO_KEY)||'[]'));
      setLivePrice(x.livePrice||0);setLiveTeamName(x.liveTeamName||'');setSpectatorEvent(x.spectatorEvent||null);
      setTimeout(()=>{applyingRemoteRef.current=false},120);
    }catch{}
  };
  useEffect(()=>{
    if(ready&&!roomStatus.connected&&!applyingRemoteRef.current)persistLocalModeState();
    if(ready)localStorage.setItem(PLAYER_SLOT_KEY,JSON.stringify(playerSlots));
  },[ready,roomStatus.connected,settings,players,teams,recent,auctionLog,currentPlayerId,unsoldList,undoStack,livePrice,liveTeamName,spectatorEvent,playerSlots]);

  const changeLibraryKey=(value)=>{
    setLibraryKey(value);
    setLibraryLoaded(false);
    setLibraryPlayers([]);
    if(!value){try{localStorage.removeItem(PLAYER_LIBRARY_KEY_STORAGE)}catch{}}
    setLibraryMessage(value.length>=8?'선수 보관함 연결을 눌러 주세요.':'선수 보관함 연결키는 8자 이상입니다.');
  };
  const loadLibrary=async()=>{
    if(!supabase)return setLibraryMessage('Supabase 연결을 확인해 주세요.');
    if(libraryKey.length<8)return setLibraryMessage('선수 보관함 키는 8자 이상이어야 합니다.');
    setLibraryBusy(true);setLibraryMessage('선수 보관함 불러오는 중...');
    const {data,error}=await supabase.rpc('read_auction_player_library',{p_key:libraryKey});
    setLibraryBusy(false);
    if(error){
      setLibraryLoaded(false);
      return setLibraryMessage(`불러오기 실패: ${error.message} · player-library.sql 적용 여부를 확인해 주세요.`);
    }
    const normalized=(Array.isArray(data)?data:[]).map(normalizeLibraryPlayer).filter(p=>p.name);
    setLibraryPlayers(normalized);
    setLibraryLoaded(true);
    try{localStorage.setItem(PLAYER_LIBRARY_KEY_STORAGE,libraryKey)}catch{}
    setLibraryMessage(`${normalized.length}명의 선수를 보관함에서 불러왔습니다.`);
  };
  useEffect(()=>{
    if(!ready||!storedLibraryAutoRef.current||libraryLoaded||libraryBusy||libraryKey.length<8)return;
    storedLibraryAutoRef.current=false;
    loadLibrary();
  },[ready,libraryKey,libraryLoaded,libraryBusy]);
  const persistLibrary=async(nextPlayers,successMessage='선수 보관함 저장 완료')=>{
    if(!supabase){setLibraryMessage('Supabase 연결을 확인해 주세요.');return false;}
    if(!libraryLoaded){setLibraryMessage('먼저 선수 보관함을 열어 주세요.');return false;}
    const clean=nextPlayers.map(normalizeLibraryPlayer).filter(p=>p.name).map(({libraryId,name,riotId,tier,main,sub,imageUrl})=>({libraryId,name,riotId,tier,main,sub,imageUrl}));
    setLibraryBusy(true);setLibraryMessage('선수 보관함 저장 중...');
    const {error}=await supabase.rpc('write_auction_player_library',{p_key:libraryKey,p_players:clean});
    setLibraryBusy(false);
    if(error){setLibraryMessage(`저장 실패: ${error.message} · player-library.sql 적용 여부를 확인해 주세요.`);return false;}
    setLibraryPlayers(clean);
    setLibraryMessage(successMessage);
    return true;
  };

  const savePlayerSlot=(name)=>{const n=(name||'새 명단').trim();const next=[{name:n,players:players.map(({soldTeamId,soldPrice,...p})=>({...p,status:'waiting',unsoldCount:0,retryExcluded:false,excluded:false})) ,savedAt:Date.now()},...playerSlots.filter(x=>x.name!==n)].slice(0,20);setPlayerSlots(next);alert(`명단 저장 완료: ${n}`)};
  const loadPlayerSlot=(name)=>{const slot=playerSlots.find(x=>x.name===name);if(!slot)return;if(!confirm(`${name} 명단을 불러오면 현재 선수 목록이 교체됩니다. 계속할까요?`))return;setPlayers(slot.players.map(p=>({...p,tier:normalizeTier(p.tier),inAuction:true,status:'waiting',unsoldCount:0,retryExcluded:false,excluded:false,soldTeamId:null,soldPrice:null})));setTeams(makeTeams(settings));setRecent([]);setAuctionLog([]);setUnsoldList([]);setCurrentPlayerId(null)};
  const resetAll=()=>{if(!confirm('정말 전체 초기화할까요? 선수 명단, 팀 배정, 포인트, 유찰, 로그가 모두 초기화됩니다.'))return;setPlayers([]);setTeams(makeTeams(settings));setRecent([]);setAuctionLog([]);setUnsoldList([]);setCurrentPlayerId(null);setUndoStack([]);setLivePrice(0);setSpectatorEvent(null)};

  const recoverPlayer=(player)=>{
    if(!player||player.status==='waiting')return;
    const wasSold=player.status==='sold';
    const message=wasSold
      ? `${player.name} 선수의 낙찰을 복구할까요?\n팀 명단에서 제거되고 사용한 포인트도 반환됩니다.`
      : `${player.name} 선수의 유찰 상태를 복구할까요?`;
    if(!confirm(message))return;

    setTeams(ts=>ts.map(team=>{
      const removed=team.roster.filter(member=>member.id===player.id);
      if(!removed.length)return team;
      const refund=removed.reduce((sum,member)=>sum+Math.max(0,Number(member.price)||0),0);
      return {...team,points:team.points+refund,roster:team.roster.filter(member=>member.id!==player.id)};
    }));
    setPlayers(ps=>ps.map(p=>p.id===player.id?{
      ...p,status:'waiting',unsoldCount:0,retryExcluded:false,excluded:false,soldTeamId:null,soldPrice:null
    }:p));
    setRecent(rs=>rs.filter(item=>item.playerId?item.playerId!==player.id:item.player!==player.name));
    setUnsoldList(us=>us.filter(item=>item.playerId?item.playerId!==player.id:item.player!==player.name));
    if(currentPlayerId===player.id){setCurrentPlayerId(null);setLivePrice(0);}
    setSpectatorEvent(null);
    setUndoStack([]);
    setAuctionLog(log=>[{
      id:Date.now(),type:'restore',
      text:`선수 관리 복구 · ${player.name}${wasSold?' 낙찰 취소 및 포인트 반환':' 유찰 취소'}`,
      time:new Date().toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'})
    },...log].slice(0,100));
  };

  const applyAuctionSelection=(selectedIds=[])=>{
    const selected=new Set(selectedIds);
    const changedPlayers=players.filter(p=>selected.has(p.id)!==(p.inAuction!==false));
    if(!changedPlayers.length)return;
    const hasProgress=players.some(p=>p.status!=='waiting')||teams.some(t=>t.roster.length)||recent.length||unsoldList.length;
    if(hasProgress){const ok=confirm('경매가 진행된 상태에서 참가 명단을 바꾸면 현재 낙찰·유찰·팀 배정·포인트·로그가 초기화됩니다. 계속할까요?');if(!ok)return;}
    setPlayers(ps=>ps.map(p=>({...p,inAuction:selected.has(p.id),status:'waiting',unsoldCount:0,retryExcluded:false,excluded:false,soldTeamId:null,soldPrice:null})));
    if(hasProgress){setTeams(makeTeams(settings));setRecent([]);setAuctionLog([]);setUnsoldList([]);setCurrentPlayerId(null);setUndoStack([]);setLivePrice(0);setSpectatorEvent(null)}
    alert(`경매 명단 적용 완료: ${selected.size}명`);
  };

  const sharedState=()=>({settings,players,teams,recent,auctionLog,unsoldList,currentPlayerId,livePrice,liveTeamName,spectatorEvent});
  const freshRoomState=()=>{
    const baseSettings={...DEFAULT_SETTINGS,teamNames:[...DEFAULT_SETTINGS.teamNames],teamPoints:[...DEFAULT_SETTINGS.teamPoints],bidSteps:[...DEFAULT_SETTINGS.bidSteps]};
    return {settings:baseSettings,players:[],teams:makeTeams(baseSettings),recent:[],auctionLog:[],unsoldList:[],currentPlayerId:null,livePrice:0,liveTeamName:'',spectatorEvent:null};
  };
  latestSharedStateRef.current=sharedState();

  const applyRemoteState=(x={},options={})=>{
    // 실시간 구독으로 되돌아온 내 저장 응답만 무시합니다.
    // 방에 처음 접속해 DB 상태를 읽을 때는 같은 브라우저가 예전에 저장한 방이어도 반드시 적용해야 합니다.
    if(!options.force&&roomStatus.role==='admin'&&x?._syncClient===clientIdRef.current)return;
    applyingRemoteRef.current=true;
    if(x.settings)setSettings(normalizeSettings(x.settings));if(x.players)setPlayers(x.players.map(p=>({...p,tier:normalizeTier(p.tier)})));if(x.teams)setTeams(x.teams);if(x.recent)setRecent(x.recent);if(x.auctionLog)setAuctionLog(x.auctionLog);if(x.unsoldList)setUnsoldList(x.unsoldList);if('currentPlayerId'in x)setCurrentPlayerId(x.currentPlayerId);if('spectatorEvent'in x)setSpectatorEvent(x.spectatorEvent);if('livePrice'in x)setLivePrice(x.livePrice||0);if('liveTeamName'in x)setLiveTeamName(x.liveTeamName||'');
    setTimeout(()=>{applyingRemoteRef.current=false},120);
  };

  const flushSyncQueue=async()=>{
    if(syncWritingRef.current)return;
    syncWritingRef.current=true;
    try{
      while(pendingSyncRef.current){
        const job=pendingSyncRef.current;
        pendingSyncRef.current=null;
        const {error}=await supabase.rpc('update_auction_room',{
          p_room_code:job.roomCode,
          p_admin_key:job.adminKey,
          p_state:job.payload,
          p_event:job.payload.spectatorEvent||null
        });
        if(error){setSyncError(error.message||'동기화 실패');break;}
        setSyncError('');
      }
    } finally {
      syncWritingRef.current=false;
      if(pendingSyncRef.current)flushSyncQueue();
    }
  };

  const onStateChanged=(extra={})=>{
    if(!supabase||!roomStatus.connected||roomStatus.role!=='admin'||!roomStatus.adminKey)return;
    const seq=++syncSeqRef.current;
    pendingSyncRef.current={
      roomCode:roomStatus.roomCode,
      adminKey:roomStatus.adminKey,
      payload:{
        ...(latestSharedStateRef.current||sharedState()),
        ...extra,
        _syncClient:clientIdRef.current,
        _syncSeq:seq,
        _syncAt:Date.now()
      }
    };
    flushSyncQueue();
  };

  useEffect(()=>{
    if(!supabase||!roomStatus.connected)return;
    let ch;let alive=true;
    const loadToken=++roomLoadTokenRef.current;
    syncReadyRef.current=false;
    pendingSyncRef.current=null;
    applyingRemoteRef.current=true;
    setSyncError('');
    (async()=>{
      const activeRoomCode=roomStatus.roomCode;
      const {data,error}=await supabase.from('auction_rooms').select('state').eq('room_code',activeRoomCode).maybeSingle();
      if(!alive||loadToken!==roomLoadTokenRef.current)return;
      if(error||!data){applyingRemoteRef.current=false;setSyncError('온라인 방을 불러오지 못했습니다.');return;}
      setUndoStack([]);
      applyRemoteState(data.state||{},{force:true});
      setTimeout(()=>{
        if(alive&&loadToken===roomLoadTokenRef.current){
          applyingRemoteRef.current=false;
          syncReadyRef.current=true;
        }
      },160);
      ch=supabase.channel(`room-${activeRoomCode}-${Math.random()}`).on('postgres_changes',{event:'UPDATE',schema:'public',table:'auction_rooms',filter:`room_code=eq.${activeRoomCode}`},({new:n})=>{
        if(alive&&loadToken===roomLoadTokenRef.current)applyRemoteState(n.state||{});
      }).subscribe(status=>{if(status==='CHANNEL_ERROR')setSyncError('실시간 연결이 끊겼습니다.')});
    })();
    return()=>{alive=false;roomLoadTokenRef.current++;syncReadyRef.current=false;pendingSyncRef.current=null;applyingRemoteRef.current=false;if(ch)supabase.removeChannel(ch)};
  },[roomStatus.connected,roomStatus.roomCode]);

  useEffect(()=>{
    if(!ready||!supabase||!roomStatus.connected||roomStatus.role!=='admin'||!roomStatus.adminKey||!syncReadyRef.current||applyingRemoteRef.current)return;
    const timer=setTimeout(()=>onStateChanged(),80);
    return()=>clearTimeout(timer);
  },[ready,roomStatus.connected,roomStatus.role,roomStatus.roomCode,roomStatus.adminKey,settings,players,teams,recent,auctionLog,unsoldList,currentPlayerId,livePrice,liveTeamName,spectatorEvent]);

  const fetchRooms=async()=>{
    if(!supabase){setRoomListError('Supabase 환경 변수가 설정되지 않았습니다.');return;}
    setRoomListBusy(true);setRoomListError('');
    await supabase.rpc('cleanup_expired_auction_rooms');
    const {data,error}=await supabase.from('auction_rooms').select('room_code,state,updated_at').order('updated_at',{ascending:false});
    setRoomListBusy(false);
    if(error){setRoomListError(error.message||'방 목록을 불러오지 못했습니다.');return;}
    setRoomList((data||[]).map(r=>({...r,title:r.state?.settings?.title||r.room_code})));
  };
  useEffect(()=>{if(roomLobby)fetchRooms()},[roomLobby]);
  const lobbyJoin=async(code)=>{const key=prompt(`${code} 방 비밀번호를 입력하세요.`,'');if(!key)return;await joinRoom(code,key);};
  const lobbyDelete=async(code)=>{const key=prompt(`${code} 방을 삭제하려면 비밀번호를 재확인하세요.`,'');if(!key)return;if(!confirm(`${code} 방과 저장된 경매 데이터를 완전히 삭제할까요?`))return;const {error}=await supabase.rpc('delete_auction_room',{p_room_code:code,p_admin_key:key});if(error)return alert(error.message||'방 삭제에 실패했습니다.');if(roomStatus.roomCode===code){sessionStorage.removeItem(ROOM_SESSION_KEY);roomLoadTokenRef.current++;syncReadyRef.current=false;pendingSyncRef.current=null;setRoomStatus({connected:false,roomCode:'',adminKey:'',role:'local'});restoreLocalModeState();}await fetchRooms();};
  const lobbyClone=async(room)=>{const code=(prompt('복제할 새 방 코드를 입력하세요.','')||'').trim().toUpperCase().replace(/[^A-Z0-9_-]/g,'');if(!code)return;const key=prompt('새 방에서 사용할 비밀번호를 입력하세요.','');if(!key||key.length<4)return alert('비밀번호는 최소 4자입니다.');const src=room.state||{};const clone={...src,settings:{...(src.settings||DEFAULT_SETTINGS),title:`${src.settings?.title||room.room_code} 복사본`},players:(src.players||[]).map(p=>({...p,status:'waiting',unsoldCount:0,retryExcluded:false,excluded:false,soldTeamId:null,soldPrice:null})),teams:makeTeams(src.settings||DEFAULT_SETTINGS),recent:[],auctionLog:[],unsoldList:[],currentPlayerId:null,livePrice:0,liveTeamName:'',spectatorEvent:null};const {error}=await supabase.rpc('create_auction_room',{p_room_code:code,p_admin_key:key,p_state:clone});if(error)return alert(error.message?.includes('duplicate')?'이미 존재하는 방 코드입니다.':error.message);alert(`${code} 방으로 템플릿을 복제했습니다.`);await fetchRooms();};

  const createRoom=async(code,key)=>{
    if(!supabase)return setRoomError('Supabase 환경 변수가 설정되지 않았습니다.');
    setRoomBusy(true);setRoomError('');
    const roomCode=code.trim().toUpperCase();
    const {error}=await supabase.rpc('create_auction_room',{p_room_code:roomCode,p_admin_key:key,p_state:freshRoomState()});
    setRoomBusy(false);
    if(error){setRoomError(error.message?.includes('duplicate')?'이미 존재하는 방 코드입니다. 기존 방 접속을 눌러주세요.':error.message);return;}
    if(!roomStatus.connected)persistLocalModeState();
    syncReadyRef.current=false;pendingSyncRef.current=null;applyingRemoteRef.current=true;
    const next={connected:true,roomCode,adminKey:key,role:'admin'};setRoomStatus(next);sessionStorage.setItem(ROOM_SESSION_KEY,JSON.stringify({roomCode,adminKey:key}));setRoomDialog(false);setRoomLobby(false);
  };
  const joinRoom=async(code,key)=>{
    if(!supabase)return setRoomError('Supabase 환경 변수가 설정되지 않았습니다.');
    setRoomBusy(true);setRoomError('');const roomCode=code.trim().toUpperCase();
    const {data,error}=await supabase.rpc('verify_auction_room',{p_room_code:roomCode,p_admin_key:key});
    setRoomBusy(false);
    if(error){setRoomError(error.message);return;}if(!data){setRoomError('방 코드 또는 비밀번호가 올바르지 않습니다.');return;}
    if(!roomStatus.connected)persistLocalModeState();
    syncReadyRef.current=false;pendingSyncRef.current=null;applyingRemoteRef.current=true;
    const next={connected:true,roomCode,adminKey:key,role:'admin'};setRoomStatus(next);sessionStorage.setItem(ROOM_SESSION_KEY,JSON.stringify({roomCode,adminKey:key}));setRoomDialog(false);setRoomLobby(false);
  };
  const disconnectRoom=()=>{if(!confirm('현재 작업방에서 나갈까요? 저장된 방 데이터는 삭제되지 않습니다.'))return;sessionStorage.removeItem(ROOM_SESSION_KEY);roomLoadTokenRef.current++;syncReadyRef.current=false;pendingSyncRef.current=null;applyingRemoteRef.current=true;setRoomStatus({connected:false,roomCode:'',adminKey:'',role:'local'});restoreLocalModeState();setRoomLobby(true);};
  const deleteRoom=async()=>{
    if(!roomStatus.connected)return;
    const key=prompt(`방 ${roomStatus.roomCode}을 삭제하려면 비밀번호를 재확인하세요.`,'');
    if(!key)return;
    if(!confirm(`${roomStatus.roomCode} 방과 저장된 경매 데이터를 완전히 삭제할까요?`))return;
    const {error}=await supabase.rpc('delete_auction_room',{p_room_code:roomStatus.roomCode,p_admin_key:key});
    if(error)return alert(error.message||'비밀번호가 올바르지 않거나 방 삭제에 실패했습니다.');
    sessionStorage.removeItem(ROOM_SESSION_KEY);
    roomLoadTokenRef.current++;syncReadyRef.current=false;pendingSyncRef.current=null;
    setRoomStatus({connected:false,roomCode:'',adminKey:'',role:'local'});
    restoreLocalModeState();
    setRoomLobby(true);
    alert('작업방이 삭제되었습니다.');
  };
  const copyText=async(text,msg)=>{try{await navigator.clipboard.writeText(text);alert(msg)}catch{prompt('아래 주소를 복사하세요.',text)}};
  const adminUrl=()=>`${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(roomStatus.roomCode)}`;

  let view=<Auction players={players} setPlayers={setPlayers} teams={teams} setTeams={setTeams} settings={settings} recent={recent} setRecent={setRecent} currentPlayerId={currentPlayerId} setCurrentPlayerId={setCurrentPlayerId}
      spectatorEvent={spectatorEvent} setSpectatorEvent={setSpectatorEvent} unsoldList={unsoldList} setUnsoldList={setUnsoldList} onStateChanged={onStateChanged} undoStack={undoStack} setUndoStack={setUndoStack} auctionLog={auctionLog} setAuctionLog={setAuctionLog} livePrice={livePrice} setLivePrice={setLivePrice}/>;
  if(active==='list')view=<FullPlayerList players={players} teams={teams} setActive={setActive} setCurrentPlayerId={setCurrentPlayerId}/>;
  if(active==='teams')view=<TeamList teams={teams} setActive={setActive}/>;
  if(active==='players')view=<Players players={players} setPlayers={setPlayers} savePlayerSlot={savePlayerSlot} loadPlayerSlot={loadPlayerSlot} playerSlots={playerSlots} onApplyAuctionSelection={applyAuctionSelection} onRecoverPlayer={recoverPlayer} libraryPlayers={libraryPlayers} libraryKey={libraryKey} onLibraryKeyChange={changeLibraryKey} libraryLoaded={libraryLoaded} libraryBusy={libraryBusy} libraryMessage={libraryMessage} onLoadLibrary={loadLibrary} onPersistLibrary={persistLibrary}/>;
  if(active==='settings')view=<SettingsView settings={settings} setSettings={setSettings} teams={teams} setTeams={setTeams} onResetAll={resetAll} hasProgress={teams.some(team=>team.roster.length)||recent.length>0||unsoldList.length>0||currentPlayerId!==null} onClearUndo={()=>setUndoStack([])}/>;
  return <>
    <AppShell active={active} setActive={setActive} settings={settings} roomStatus={roomStatus} onOpenRoom={()=>{setRoomError('');setRoomDialog(true)}} onOpenLobby={()=>setRoomLobby(true)} onDisconnect={disconnectRoom} onDeleteRoom={deleteRoom} onBroadcast={()=>{
      if(!roomStatus.connected)persistLocalModeState();
      const url=new URL(window.location.pathname,window.location.origin);
      url.searchParams.set('broadcast','1');
      if(roomStatus.connected)url.searchParams.set('room',roomStatus.roomCode);
      window.open(url.href,'_blank','noopener,noreferrer');
    }} onCopyAdmin={()=>copyText(adminUrl(),'작업방 접속 주소를 복사했습니다. 비밀번호는 따로 전달하세요.')}>{view}</AppShell>
    <RoomLobby open={roomLobby} onClose={()=>setRoomLobby(false)} rooms={roomList} loading={roomListBusy} error={roomListError} onRefresh={fetchRooms} onCreate={()=>{setRoomLobby(false);setRoomError('');setRoomDialog(true)}} onJoin={lobbyJoin} onDelete={lobbyDelete} onClone={lobbyClone}/>
    <RoomDialog open={roomDialog} onClose={()=>setRoomDialog(false)} onCreate={createRoom} onJoin={joinRoom} loading={roomBusy} error={roomError} defaultCode={requestedRoomCode}/>
    {syncError&&roomStatus.connected&&<div className="sync-error-toast">{syncError}</div>}
  </>;
}


function BroadcastView({roomCode}) {
  const [state,setState]=useState(null);
  const [status,setStatus]=useState('불러오는 중');
  useEffect(()=>{
    let active=true;
    if(!roomCode){
      const read=(event)=>{
        if(event&&event.key!==KEY)return;
        try{
          setState(JSON.parse(localStorage.getItem(KEY)||'{}'));
          setStatus('이 브라우저에서 방송 중');
        }catch{setStatus('저장된 경매 데이터를 읽을 수 없습니다.');}
      };
      read();
      window.addEventListener('storage',read);
      return()=>window.removeEventListener('storage',read);
    }
    if(!supabase){setStatus('온라인 방 연결 설정이 필요합니다.');return;}
    let request=0;
    const read=async()=>{
      const version=++request;
      const {data,error}=await supabase.from('auction_rooms').select('state').eq('room_code',roomCode).maybeSingle();
      if(!active||version!==request)return;
      if(error){setStatus('연결 오류 · 다시 연결 중');return;}
      setState(data?.state??null);
      setStatus(data?'실시간 동기화':'작업방을 찾을 수 없습니다.');
    };
    read();
    const channel=supabase.channel(`broadcast-${roomCode}-${Math.random()}`)
      .on('postgres_changes',{event:'UPDATE',schema:'public',table:'auction_rooms',filter:`room_code=eq.${roomCode}`},read)
      .subscribe();
    const poll=setInterval(read,2500);
    return()=>{active=false;clearInterval(poll);supabase.removeChannel(channel);};
  },[roomCode]);

  const settings=normalizeSettings(state?.settings);
  const teams=state?.teams??[];
  const players=(state?.players??[]).filter(player=>player.inAuction!==false);
  const current=players.find(player=>player.id===state?.currentPlayerId);
  const event=state?.spectatorEvent;
  const drawing=event?.type==='roulette-start';
  const last=state?.recent?.[0];
  const sold=players.filter(player=>player.status==='sold').length;
  const [reel,setReel]=useState('');
  const eventId=event?.id;
  const [audible,setAudible]=useState(false);
  const lastEvent=useRef(null);
  useEffect(()=>{
    if(!eventId||lastEvent.current===eventId)return;
    lastEvent.current=eventId;
    const soundKey={sold:'sold',unsold:'unsold','roulette-result':'result','roulette-start':'select'}[event.type];
    if(audible&&soundKey)playUiSound(soundKey,settings);
  },[eventId,audible]);
  useEffect(()=>{
    setReel('');
    if(!drawing||!Array.isArray(event.timeline))return;
    let timer;
    const run=index=>{
      const frame=event.timeline[index];
      if(!frame)return;
      setReel(frame.name);
      timer=setTimeout(()=>run(index+1),frame.delay);
    };
    run(0);
    return()=>clearTimeout(timer);
  },[eventId,drawing]);

  return <main {...skin(settings)} className="cast-screen">
    <header className="cast-header">
      <div><span className="cast-brand">🍄 요들랜드 경매</span><h1>{settings.title}</h1></div>
      <div className="cast-status"><button className="monitor" disabled={!settings.sound} onClick={()=>{if(!audible)playUiSound('select',settings);setAudible(!audible)}}>{audible&&settings.sound?'방송 소리 켜짐':'방송 소리 꺼짐'}</button><span>{status}</span><strong>{sold} / {players.length}명 낙찰</strong></div>
    </header>
    <section className={'cast-stage '+(current&&event?.clock?'timedCast':'')} aria-label="현재 경매">
      <div className="cast-player" key={eventId}>
        <small>{drawing?'선수 추첨 중':current?'현재 선수':event?.type==='sold'?'낙찰 완료':event?.type==='unsold'?'유찰':'다음 선수 대기'}</small>
        <h2>{drawing?(reel||'추첨 시작'):current?.name??(event?.type==='sold'?event.sale?.player:event?.type==='unsold'?event.player:'다음 추첨을 기다리는 중')}</h2>
        {current&&<p>{[current.tier,lane(current.main),lane(current.sub)==='없음'?null:lane(current.sub)].filter(Boolean).join(' · ')}</p>}
      </div>
      {current&&event?.clock&&<aside><BidDial round={event.clock} settings={settings} audible={audible}/></aside>}
      <div className="cast-price">{current&&event?.clock?.team&&<b style={{fontSize:'2rem',color:'#70ffe1'}}>{event.clock.team}</b>}<small>{!current&&last?'최근 낙찰가':'현재 입찰가'}</small><strong>{current||last?Number(current?state.livePrice||0:last.price).toLocaleString():'—'}<em> P</em></strong>{!current&&last&&<p>{last.player} · {last.team}</p>}</div>
    </section>
    <section className="cast-teams" aria-label="팀별 명단">
      {teams.map(team=><article key={team.id}>
        <header><h3>{team.name}</h3><strong>{Number(team.points).toLocaleString()}P</strong></header>
        <ul>{team.roster.length?team.roster.map(member=><li key={member.id}><span>{member.name}</span><small>{lane(member.main)} · {Number(member.price).toLocaleString()}P</small></li>):<li>영입 선수 없음</li>}</ul>
      </article>)}
    </section>
  </main>;
}

export default function Home(){
  const [route,setRoute]=useState(null);
  useEffect(()=>{
    const params=new URLSearchParams(window.location.search);
    setRoute({broadcast:params.get('broadcast')==='1',roomCode:(params.get('room')||'').trim().toUpperCase()});
  },[]);
  if(!route)return null;
  return route.broadcast?<BroadcastView roomCode={route.roomCode}/>:<AuctionOperator/>;
}
