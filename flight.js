'use strict';
/* Map of Objections - flight simulator. Local axes are right, up, forward.
   Every collision is resolved in world space; the camera looks down the flight axis. */
window.installMapFlight=function(launch,{tr,flightArt,ids,onFlight}){
 const {sin,cos,min,max,abs,hypot,sqrt,PI,random,exp,floor}=Math,TAU=2*PI;
 const clamp=(v,a,b)=>max(a,min(b,v)),rand=(a,b)=>a+(b-a)*random();
 const add=(a,b,t=1)=>[a[0]+t*b[0],a[1]+t*b[1],a[2]+t*b[2]];
 const sub=(a,b)=>add(a,b,-1),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const len=a=>sqrt(dot(a,a)),mul=(a,t)=>[a[0]*t,a[1]*t,a[2]*t],unit=a=>mul(a,1/(len(a)||1));
 const cyan='#89edff',red='#ff685a',gold='#ffce7f',white='#f6fcff';
 const scoreText=n=>String(n).padStart(6,'0');
 const dialog=document.createElement('dialog');
 dialog.id='cockpit';dialog.setAttribute('aria-label',tr('Полёт','Flight'));
 const svg=path=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="'+path+'"/></svg>';
 const action=(id,label,path)=>'<button type="button" class="fc-'+id+'" aria-label="'+label+'" title="'+label+'">'+svg(path)+'</button>';
 const exit=tr('На базу','Return to base'),pauseLabel=tr('Пауза','Pause'),soundLabel=tr('Звук','Sound');
 dialog.innerHTML='<canvas class="fc-sky" aria-hidden="true"></canvas><canvas tabindex="-1"></canvas><div class="fc-bar"><div class="fc-vital"><div class="fc-line">'+
 tr('Корпус','Hull')+'<b>100%</b></div><div class="fc-meter"><i></i></div></div><div class="fc-score"><small>'+tr('Очки','Score')+'</small><span>000000</span></div><div class="fc-tools">'+
 action('sound',soundLabel,'M3 9h4l5-4v14l-5-4H3Z')+action('pause',pauseLabel+' · P','M9 5v14M15 5v14')+action('exit',exit,'M6 6l12 12M18 6 6 18')+'</div></div>'+
 '<div class="fc-guide"></div><div class="fc-nav"><div class="fc-stick" aria-hidden="true"><i></i></div>'+
 action('faster',tr('Ускориться','Accelerate'),'M6 16l6-6 6 6M6 10l6-6 6 6')+
 action('slower',tr('Замедлиться','Brake'),'M6 8l6 6 6-6m-12 6 6 6 6-6')+
 action('left',tr('Рывок влево','Dodge left'),'M13 5l-7 7 7 7M19 5l-7 7 7 7')+
 action('right',tr('Рывок вправо','Dodge right'),'M11 5l7 7-7 7M5 5l7 7-7 7')+'</div>'+action('trigger',tr('Огонь','Fire'),'M12 2v6m0 8v6M2 12h6m8 0h6M12 4a8 8 0 1 1 0 16 8 8 0 1 1 0-16M11.4 12a.6.6 0 1 0 1.2 0 .6.6 0 1 0-1.2 0')+
 '<div class="fc-aux">'+action('guard',tr('Щит','Shield'),'M12 2 3.5 5v6c0 5 4 9 8.5 11 4.5-2 8.5-6 8.5-11V5Z M12 6v11')+
 action('pulse',tr('Суперпушка','Super cannon'),'M14 2 4 14h7l-1 8 10-13h-7Z')+action('jump',tr('Гиперскачок','Hyperjump'),'m4 19 8-7 8 7M4 11l8-7 8 7')+'</div>'+
 `<button class="fc-rescue" type="button" hidden><kbd>E</kbd><span>${tr('Взять под защиту','Protect ally')}</span></button>
 <div class="fc-sheet" hidden>
  <div class="fc-card">
   <div class="fc-heading">
    <small class="fc-cap">${tr('Карта возражений','Map of objections')}</small>
    <h2></h2><div class="fc-results"></div><div class="fc-best"></div><p></p>
   </div>
   <div class="fc-topics">
    <button type="button" aria-pressed="true">${tr('Управление','Controls')}</button>
    <button type="button" aria-pressed="false">${tr('Как играть','How to play')}</button>
   </div>
   <div class="fc-manual" tabindex="0">
    <div class="fc-recent"></div><details><summary></summary><ol></ol></details>
   </div>
   <div class="fc-actions"><button class="fc-next"></button><button class="fc-quit">${exit}</button></div>
  </div>
 </div>`;
 document.body.append(dialog);
 const q=s=>dialog.querySelector(s),canvas=q('canvas[tabindex]');
 let c;
 const guide=q('.fc-guide'),sheet=q('.fc-sheet'),stick=q('.fc-stick'),fire=q('.fc-trigger'),bar=q('.fc-bar');
 const touch=matchMedia('(any-pointer: coarse)').matches||navigator.maxTouchPoints>0;
 dialog.classList.toggle('fc-touch',touch);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const mint='#73ffc4';
 const pulse=q('.fc-pulse'),jump=q('.fc-jump'),aux=q('.fc-aux');
 const guard=q('.fc-guard'),nav=q('.fc-nav'),rescueButton=q('.fc-rescue');
 for(const [el,key] of [[guard,'Shift'],[pulse,tr('ПКМ','RMB')],[jump,tr('Пробел','Space')]]){
  el.insertAdjacentHTML('beforeend','<b></b><kbd>'+key+'</kbd>')
 }
 q('.fc-vital').insertAdjacentHTML('beforeend','<div class="fc-shield"></div>');
 q('.fc-exit').insertAdjacentHTML('beforeend','<span>'+tr('На базу','Base')+'</span>');
 let recent,art,worlds,ratio,w,h,F,cx,cy,shipY,shipW,shade,damageShade;
 let state='off',frame=0,last=0,time,score,kills,hp,flash,immune,recoil,bank,bob,delay,spawn,danger,raid;
 let pos,forward,right,up,eye,rocks,bolts,flashes,sparks,popups,dust,beam,drawList,land,deck;
 let joy=[0,0],joyId=null,shotId=null,mouse=null,mouseFire=false,best=0,queued=false;
 let yawRate=0,pitchRate=0,maneuverRate=0,mouseYaw=0,mousePitch=0,lastMouseMove=0;
 let mouseMode='idle',lockTimeout=0;
 const held=new Set(),pressed=new Map();
 const guardTime=3,guardRecharge=12,dodgeTime=touch?.26:.34,dodgeCooldown=.82;
 const magnetRadius=38,rewardPause=1,rapidDuration=5,maxEnergy=200;
 let rapid;
 let shield,shieldReady,shieldHit,dash,dashAxis,dashSide,dashReady,nearMiss,heatZone,armorDue;
 const ignitionTime=3.6;
 // Distances measured from the visible photosphere, in world units.
 const solarWarning=117.5,solarDanger=77.5,solarCritical=46.5;
 let ignition,penalty,penaltyRun,penaltyUntil,roundFeedbackAt,throttleDrag=null;
 let thermalAlarm,energy,armor,boost,warp,warpLength,heat,loot,lootAt,superDelay,superBeam,news,death,warning;
 let raidPhase,raidPhaseAt;
 let escort,allyBeam,departure,shownVitals,changeAt,density,bossAt,chain,boss,wins,heavyAt,sos,sosAt,saved,pace;
 let intro=0,starting=false,recorded=false,table=[];
 const recordKey='objection-flight.best.v1',runsKey='objection-flight.runs.v2';
 try{
  best=Number(localStorage.getItem(recordKey))||0;
  const data=JSON.parse(localStorage.getItem(runsKey));
  if(Array.isArray(data))table=data.filter(r=>Number.isFinite(r?.score)).slice(0,5);
 }catch{}
 function save(final){
  if(score>best){best=score;try{localStorage.setItem(recordKey,String(score))}catch{}}
  if(!final||recorded||time<.1)return;
  recorded=true;
  table.push({score,kills,wins,saved});table.sort((a,b)=>b.score-a.score);table.length=min(5,table.length);
  try{localStorage.setItem(runsKey,JSON.stringify(table))}catch{}
 }
 function listScores(){
  const list=q('ol');
  q('details').open=false;
  q('summary').textContent=tr('Лучшие полёты на этом устройстве','Top flights on this device');
  list.replaceChildren();
  if(!table.length)list.textContent=tr('Пока нет завершённых полётов','No completed flights yet');
  for(const run of table){
   const li=document.createElement('li');
   li.textContent=scoreText(run.score)+'  ·  '+tr('Цели ','Kills ')+run.kills+'  ·  '+tr('Боссы ','Bosses ')+run.wins;
   list.append(li)
  }
 }
 // Layered sound effects, nearby enemy engines and the pilot's thrusters.
 const combatEffects=new Set([
  'fire','pulse','enemy','volley','torpedo','ally','hit','injury','miss',
  'shield','block','rock','comet','ship','boss','death'
 ]);
 let audio,bus,combatBus,noise,engine,drone,pan,thrustGain,thrustFilter,sound=true;
 const soundScript=document.querySelector('script[src*="flight.js"]');
 let effectsBank=null,bankLoading=false,shotIndex=0,blastIndex=0;
 function loadEffects(){
  if(bankLoading||effectsBank||!soundScript)return;
  bankLoading=true;
  const url=new URL('assets/flight-fx.mp3',soundScript.src);
  url.search=new URL(soundScript.src).search;
  fetch(url).then(response=>{
   if(!response.ok)throw Error('Audio unavailable');
   return response.arrayBuffer()
  }).then(bytes=>audio.decodeAudioData(bytes)).then(buffer=>{
   effectsBank=buffer
  }).catch(()=>{}).finally(()=>{bankLoading=false})
 }
 const soundKey='objection-flight.sound';
 try{sound=localStorage.getItem(soundKey)!=='off'}catch{}
 function soundIcon(){
  q('.fc-sound').innerHTML=svg('M3 9h4l5-4v14l-5-4H3Z '+(sound?'M16 9q3 3 0 6m3-9q6 6 0 12':'M16 10l5 5m-5 0 5-5'));
  q('.fc-sound').setAttribute('aria-pressed',sound)
 }
 function mix(){
  if(!audio)return;
  bus.gain.setTargetAtTime(sound&&(state==='ready'||state==='run')?.64:0,audio.currentTime,.018);
  engine.gain.setTargetAtTime(0,audio.currentTime,.045);
  thrustGain.gain.setTargetAtTime(0,audio.currentTime,.045)
 }
 function unlock(){
  if(!sound)return;
  try{
   if(!audio){
    audio=new (window.AudioContext||window.webkitAudioContext)();
    // Reserve headroom when a super shot sets off several blasts on one side.
    const master=audio.createGain();master.gain.value=.71;
    bus=audio.createGain();bus.connect(audio.createDynamicsCompressor()).connect(master).connect(audio.destination);
    // Add weight before compression. Roll off subsonic energy so blasts
    // leave room for the next shot, even on a long burst.
    combatBus=audio.createBiquadFilter();
    combatBus.type='lowshelf';
    combatBus.frequency.value=205;
    combatBus.gain.value=4.5;
    const rumbleCut=audio.createBiquadFilter();
    rumbleCut.type='highpass';
    rumbleCut.frequency.value=32;
    rumbleCut.Q.value=-3;
    combatBus.connect(rumbleCut).connect(bus);
    // Independent channels spread the debris around the pressure front.
    // Start each layer at a random offset, reusing this buffer for all effects.
    noise=audio.createBuffer(2,audio.sampleRate*4,audio.sampleRate);
    for(let ch=0;ch<2;ch++){
     const samples=noise.getChannelData(ch);
     for(let i=0;i<samples.length;i++)samples[i]=rand(-1,1)
    }
    const thruster=audio.createBufferSource();
    thruster.buffer=noise;thruster.loop=true;
    thrustFilter=audio.createBiquadFilter();thrustFilter.frequency.value=165;
    thrustGain=audio.createGain();thrustGain.gain.value=0;
    thruster.connect(thrustFilter).connect(thrustGain).connect(bus);thruster.start();
    engine=audio.createGain();engine.gain.value=0;
    const filter=audio.createBiquadFilter();filter.frequency.value=230;
    drone=audio.createOscillator();drone.type='triangle';drone.connect(filter).connect(engine);
    pan=audio.createStereoPanner?.();
    if(pan)engine.connect(pan).connect(bus);else engine.connect(bus);
    drone.start()
   }
   audio.resume().catch(()=>{});mix();loadEffects()
  }catch{sound=false;soundIcon()}
 }
 function hum(){
  if(!audio||!sound||!hp)return;
  const t=audio.currentTime,throttle=warp?0:clamp(pace/(maxThrust*speed),0,1);
  // Follow actual acceleration and braking, including the coast to a stop.
  thrustGain.gain.setTargetAtTime(.15*throttle,t,.13);
  thrustFilter.frequency.setTargetAtTime(115+throttle**2*(555+31*sin(time*1.8)),t,.15);
  let d=420,nearest;
  for(const o of rocks)if(o.enemy){
   const dist=len(sub(pos,o.p));
   if(dist<d){d=dist;nearest=o}
  }
  engine.gain.setTargetAtTime((1-d/420)**2*.084,t,.12);
  if(!nearest)return;
  drone.frequency.setTargetAtTime((nearest.boss?40:72)+(290-d)*.085+sin(time*6)*3,t,.06);
  pan?.pan.setTargetAtTime(clamp(dot(sub(nearest.p,pos),right)/max(1,d),-1,1),t,.12)
 }
 const lastFx=new Map();
 function fx(id,side=0){
  if(!audio||!sound)return;
  const now=audio.currentTime;
  // A whole salvo can pass or hit the shield in one frame.
  if(id==='miss'||id==='block'||id==='rock'||id==='ship'){
   if(now-lastFx.get(id)<.055)return;
   lastFx.set(id,now)
  }
  if(id==='fire')side=shotIndex%2?.12:-.12;
  const output=combatEffects.has(id)?combatBus:bus;
  let dest=output;
  if(side&&audio.createStereoPanner){
   const end=.82*clamp(side,-1,1);
   dest=audio.createStereoPanner();dest.connect(output);
   if(id==='dodge'||id==='miss'){
    dest.pan.setValueAtTime(id==='dodge'?-end*.13:end*.24,now);
    dest.pan.linearRampToValueAtTime(end,now+.16)
   }else dest.pan.value=end
  }
  // The bank has five plasma shots, three fractures and a reactor blast.
  // Gate the tail independently of playback rate to keep rapid fire clear.
  function sample(offset,length,volume,rate=1,delay=0){
   const src=audio.createBufferSource(),level=audio.createGain();
   const start=now+delay,end=start+length/rate;
   src.buffer=effectsBank;src.playbackRate.value=rate;
   level.gain.setValueAtTime(.0001,start);
   level.gain.linearRampToValueAtTime(volume,start+.003);
   level.gain.setValueAtTime(volume,start+(end-start)*.48);
   level.gain.exponentialRampToValueAtTime(.0001,end);
   src.connect(level).connect(dest);
   src.start(start,offset);src.stop(end)
  }
  function tone(type,start,end,duration,volume,offset=0,attack=.006,q=.7){
   const at=now+offset,g=audio.createGain(),wave=type==='wave',hiss=wave||type==='noise'||type==='band';
   const src=hiss?audio.createBufferSource():audio.createOscillator();
   let out=src;
   if(hiss){
    src.buffer=noise;out=audio.createBiquadFilter();out.type=type==='band'?'bandpass':'lowpass';
    out.Q.value=q;src.connect(out)
   }else src.type=type;
   out.frequency.setValueAtTime(start,at);out.frequency.exponentialRampToValueAtTime(end,at+duration);
   g.gain.setValueAtTime(.0001,at);g.gain.linearRampToValueAtTime(volume,at+attack);
   if(wave){
    // A pressure wave sustains its weight long after the crack. A second,
    // uneven swell keeps the tail moving as the higher frequencies recede.
    g.gain.linearRampToValueAtTime(volume*.69,at+duration*.09);
    g.gain.exponentialRampToValueAtTime(volume*.34,at+duration*.21);
    g.gain.linearRampToValueAtTime(volume*rand(.39,.58),at+duration*rand(.25,.33));
    g.gain.exponentialRampToValueAtTime(volume*.07,at+duration*.68)
   }
   g.gain.exponentialRampToValueAtTime(.0001,at+duration);
   out.connect(g).connect(dest);
   if(hiss)src.start(at,rand(0,noise.duration-duration-.02));else src.start(at);
   src.stop(at+duration+.01)
  }
  // A single filtered source makes the irregular fractures and flying fragments.
  function shards(count,span,level,offset=0){
   const src=audio.createBufferSource(),filter=audio.createBiquadFilter(),g=audio.createGain();
   src.buffer=noise;filter.type='bandpass';filter.Q.value=1.05;g.gain.value=.0001;
   src.connect(filter).connect(g).connect(dest);
   for(let i=0;i<count;i++){
    // Early fragments arrive in clusters. The last few fall away slowly.
    const t=i/count,step=span*(.48+1.04*t)/count;
    const at=now+offset+span*t*(.48+.52*t)+step*rand(0,.46);
    const f=rand(740,5700),end=at+step*rand(.31,.53);
    filter.frequency.setValueAtTime(f,at);filter.frequency.exponentialRampToValueAtTime(f*.4,end);
    g.gain.setValueAtTime(.0001,at);g.gain.linearRampToValueAtTime(level*(1-t*t)*rand(.36,1),at+.001);
    g.gain.exponentialRampToValueAtTime(.0001,end)
   }
   src.start(now+offset,rand(0,noise.duration-span));src.stop(now+offset+span)
  }
  // A short bass transient under the plasma. The upper harmonics of
  // the triangle wave keep the impact audible on small speakers.
  function punch(hz,level,duration){
   tone('triangle',hz,hz*.48,duration,level,.002,.005)
  }
  switch(id){
   case 'fire':{
    const fast=rapid>0;
    const index=shotIndex++%4;
    const rate=rand(.91,1.03)*(fast?1.16:1);
    punch(126*rate,fast?.125:.165,fast?.125:.19);
    if(effectsBank)sample(.08+index*.55,fast?.15:.21,fast?.24:.34,rate);
    else tone('triangle',940*rate,280,.125,.068);
    tone('sine',330*rate,83,.14,.105,0,.003);
    tone('band',2300*rate,410,.13,.22,0,.003);
    tone('noise',920,290,.135,.34,.003);break
   }
   case 'pulse':
    punch(96,.29,.46);
    if(effectsBank)sample(2.28,.42,.78,.71,.032);
    tone('triangle',165,1420,.17,.105);
    tone('sine',212,43,.49,.21,.035,.012);
    tone('wave',3800,290,.57,.42,.037,.006);
    tone('wave',260,58,1.01,1.52,.045,.02);
    tone('triangle',1350,220,.71,.12,.09);break;
   case 'hit':
    punch(155,.077,.128);
    tone('band',rand(1450,3500),610,.16,.23,0,.002);
    shards(3,.115,.18,.012);break;
   case 'rock':{
    const size=rand(.86,1.12);
    if(effectsBank){
     const offset=[3,4.75,6.5][blastIndex++%3];
     sample(offset,1.43,.87,1.08/size);
     tone('wave',rand(750,1300),105,.74*size,.83,.004,.012);
     tone('wave',275/size,61,1.4*size,1.46,.016,.036);
     shards(18,.93*size,.27,.034);
     break
    }
    // Fracture, broad shock front, rolling low end and a cloud of debris.
    // No pitched oscillator in the impact or the detonation.
    tone('noise',rand(5800,9500),710,.31,.52,0,.003);
    tone('wave',rand(1700,2650),285,.88*size,.59,.006,.014);
    tone('wave',315/size,78,1.77*size,1.81,.019,.036);
    tone('band',2100,450,1.38,.26,.055,.11);
    shards(31,1.28*size,.46,.046);break
   }
   case 'comet':
    if(effectsBank)sample(3,1.54,.69,.69);
    tone('noise',5200,290,.44,.59,0,.003);
    tone('wave',1020,150,1.24,.86,.009,.023);
    tone('wave',260,56,2.32,2.55,.02,.048);
    tone('band',590,5400,1.84,.63,.1,.24,1.25);
    shards(37,1.64,.52,.08);break;
   case 'ship':
    if(effectsBank)sample(8.15,1.54,.71,rand(1.1,1.42));
    tone('noise',6500,160,.48,.54);
    tone('wave',510,84,1.16,1.44,.012,.026);
    tone('triangle',rand(490,710),58,.44,.052,.019);
    tone('wave',2300,145,.62,.47,rand(.11,.18),.007);
    shards(17,.91,.38,.112);break;
   case 'injury':{ // Short metallic cabin impact.
    punch(118,.155,.24);
    const f=rand(185,216);
    tone('noise',7100,440,.145,.63,0,.002);
    tone('band',380,130,.39,1.45,.005);
    tone('band',f*1.1,f,.42,1.32,.003,.002,1.7);
    tone('band',f*4.82,f*4.41,.27,.51,.004,.002,6.6);
    shards(6,.24,.32,.04);break
   }
   case 'sun':
    tone('band',600,rand(2350,3650),.57,.24,0,.11,1.4);
    tone('wave',415,130,.61,.38,.014,.054);
    tone('band',4600,990,.51,.16,.075,.063,2.4);
    shards(17,.44,.13,.035);break;
   case 'death':
    if(effectsBank)sample(8.15,2.28,.83,.90);
    engine.gain.setTargetAtTime(0,now,.025);
    thrustGain.gain.setTargetAtTime(0,now,.025);
    tone('noise',8900,160,.49,.73,0,.002);
    tone('wave',660,63,1.34,1.79,.014,.027);
    tone('triangle',155,25,1.37,.19,.022,.023);
    tone('band',1900,82,1.15,.69,.13,.048);
    shards(21,1.08,.72,.085);
    tone('wave',205,40,1.67,1.95,.33,.1);
    tone('sine',1670,1430,1.47,.022,.55,.14);break;
   case 'boss':
    if(effectsBank){
     sample(4.75,1.48,.61,.84);
     sample(8.15,2.61,.77,.72,.32)
    }
    for(const t of [0,.14,.33,.58]){
     tone('noise',rand(2100,5400),195,.58,.53,t,.004);
     tone('noise',rand(260,510),49,1.4,1.86,t+.018,.033)
    }
    tone('triangle',270,30,1.68,.11,.06,.25);
    tone('wave',880,112,1.74,.81,.46,.046);
    tone('wave',174,37,2.34,2.95,.58,.09);
    shards(38,1.77,.57,.36);break;
   case 'shield':
    tone('wave',670,155,.75,.36,0,.048);
    tone('sine',278,555,.8,.063,.11,.15);
    tone('band',230,2400,.63,.41,0,.12);
    tone('sine',135,880,.51,.15,0,.085);
    tone('sine',550,830,.65,.078,.11,.07);break;
   case 'block':
    punch(142,.105,.18);
    tone('band',4100,310,.29,.36);
    tone('sine',rand(970,1360),425,.35,.078);
    tone('sine',880,1800,.23,.055,.028);break;
   case 'dodge':
    tone('noise',1700,92,.43,.83,0,.033);
    tone('band',270,3300,.48,.49,.02,.071);
    tone('triangle',190,52,.34,.111,.012,.03);break;
   case 'miss':
    punch(137,.048,.17);
    tone('band',3700,480,.32,.47,0,.052,4.6);
    tone('sine',1480,270,.25,.042,.012,.047);break;
   case 'ally':
    punch(162,.078,.14);
    tone('triangle',660,1270,.13,.06);break;
   case 'enemy':
    punch(134,.11,.165);
    if(effectsBank)sample(1.18,.22,.23,rand(.64,.81));
    tone('triangle',rand(285,415),78,.23,.071);
    tone('band',1450,330,.18,.22);break;
   case 'volley':
    punch(146,.095,.124);
    tone('band',rand(1300,2100),390,.105,.35,0,.002);
    tone('sine',rand(410,490),135,.094,.081,0,.002);break;
   case 'torpedo':
    punch(97,.185,.35);
    tone('wave',670,230,.6,.58,.01,.04);
    tone('triangle',295,79,.38,.1);
    tone('band',480,2400,.52,.29,.07,.065);break;
   case 'warp':tone('noise',140,6000,1.25,.49);tone('triangle',56,1150,.81,.16);tone('sine',170,32,.7,.35,.57);break;
   case 'warn':tone('sine',300,245,.31,.18);tone('sine',300,245,.33,.18,.34);break;
   case 'repair':
    tone('sine',310,624,.38,.13,.01,.036);
    tone('sine',624,932,.46,.067,.103,.045);break;
   case 'armor':
    tone('triangle',184,390,.28,.14);
    tone('band',1950,470,.25,.32);
    tone('sine',865,866,.46,.059,.068);break;
   case 'get':
    tone('sine',480,rand(950,1090),.24,.12);
    tone('sine',840,1340,.3,.068,.083)
  }
 }
 soundIcon();
 q('.fc-sound').onclick=()=>{
  sound=!sound;
  try{localStorage.setItem(soundKey,sound?'on':'off')}catch{}
  if(sound)unlock();else mix();
  soundIcon();fx('get');canvas.focus({preventScroll:true})
 };
 // Sample the map sky on a celestial sphere. Only changes in orientation
 // invalidate this separate layer. The folded longitude avoids a hard seam.
 const sky=q('.fc-sky');
 let plotSky,skyDirty=true,stars;
 function sphere(){
  const gl=sky.getContext('webgl',{alpha:false,antialias:false,depth:false,stencil:false});
  if(!gl)return;
  const program=gl.createProgram();
  function attach(type,code){
   const shader=gl.createShader(type);gl.shaderSource(shader,code);gl.compileShader(shader);
   gl.attachShader(program,shader);gl.deleteShader(shader)
  }
  attach(gl.VERTEX_SHADER,'attribute vec2 p;varying vec2 uv;void main(){gl_Position=vec4(p,0.,1.);uv=p*.5+.5;}');
  attach(gl.FRAGMENT_SHADER,[
   'precision highp float;varying vec2 uv;uniform sampler2D sky;uniform vec3 f,r,u,view;',
   'void main(){vec3 ray=normalize(f+r*(uv.x-.5)*view.x+u*(uv.y-view.z)*view.y);',
   'float lon=atan(ray.x,-ray.z)*.318309886+.5;',
   'float lat=.5+asin(clamp(ray.y,-1.,1.))*.318309886;',
   'vec3 col=texture2D(sky,vec2(abs(mod(lon+1.,2.)-1.),lat)).rgb;',
   'gl_FragColor=vec4(mix(col*1.12,vec3(.014,.028,.061),smoothstep(.91,1.,abs(ray.y))),1.);}'
  ].join('\n'));
  gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))return;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const a=gl.getAttribLocation(program,'p');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
  const [f,r,u,v]=['f','r','u','view'].map(name=>gl.getUniformLocation(program,name));
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,art.sky);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  for(const wrap of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,wrap,gl.CLAMP_TO_EDGE);
  return ()=>{
   gl.viewport(0,0,sky.width,sky.height);
   gl.uniform3fv(f,forward);gl.uniform3fv(r,right);gl.uniform3fv(u,up);gl.uniform3f(v,w/F,h/F,1-cy/h);
   gl.drawArrays(gl.TRIANGLES,0,3)
  }
 }
 function initSky(){
  if(plotSky||stars)return;
  try{plotSky=sphere()}catch{}
  if(!plotSky){
   // No WebGL: project stars and a belt of nebulae in the same inertial frame.
   sky.hidden=true;
   stars=Array.from({length:2300},(_,i)=>{
    const a=rand(0,TAU),y=i<1200?rand(-1,1):clamp(.32*cos(a)+rand(-.23,.23),-1,1),r=sqrt(1-y*y);
    return {d:[r*cos(a),y,r*sin(a)],size:i>2230?rand(.16,.45):rand(.5,1.7),cloud:i>2230}
   })
  }
 }
 sky.addEventListener('webglcontextlost',e=>{e.preventDefault();plotSky=null;initSky()});
 sky.addEventListener('webglcontextrestored',()=>{stars=null;sky.hidden=false;initSky();skyDirty=true});
 function resizeSky(){
  const d=min(ratio,1.35,sqrt(1450000/(w*h)));
  sky.width=Math.round(w*d);sky.height=Math.round(h*d);skyDirty=true;initSky()
 }
 function background(){
  c.clearRect(0,0,w,h);
  if(plotSky){
   if(skyDirty){plotSky();skyDirty=false}
   return
  }
  c.fillStyle='#030914';c.fillRect(0,0,w,h);c.fillStyle='#bbd9ffb0';
  for(const s of stars){
   const z=dot(forward,s.d);if(z<.18)continue;
   const x=cx+dot(s.d,right)*F/z,y=cy-dot(s.d,up)*F/z;
   if(s.cloud)glow(x,y,F*s.size,'#3269bd',.17);
   else if(x>=0&&x<w&&y>=0&&y<h)c.fillRect(x,y,s.size,s.size)
  }
 }
 function resize(){
  if(!dialog.open)return;
  w=dialog.clientWidth;h=dialog.clientHeight;
  if(!w||!h)return;
  ratio=min(devicePixelRatio||1,touch?2.5:1.6,sqrt(2450000/(w*h)));
  canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
  c.setTransform(ratio,0,0,ratio,0,0);c.lineJoin=c.lineCap='round';
  F=min(h*.85,w*.93);cx=w*.5;cy=h*.44;shipY=h*(w<h?(h<736?.67:.72):.747);
  shipW=min(288,w*.39,h*.325);
  resizeSky();
  shade=c.createLinearGradient(0,0,0,h);
  for(const [t,v] of [[0,.83],[.2,.1],[.64,.01],[1,.65]])shade.addColorStop(t,'rgba(1,7,16,'+v+')');
  damageShade=c.createRadialGradient(cx,h/2,min(w,h)*.21,cx,h/2,hypot(w,h)*.54);
  damageShade.addColorStop(0,'#e5201200');damageShade.addColorStop(1,'#eb2215eb');
  camera();if(state!=='run')render();
 }
 const position=(z,x,y)=>add(add(add(pos,forward,z),right,x),up,y);
 function project(v){
  const a=sub(v,eye),z=dot(a,forward),k=F/max(1,z);
  return {x:cx+k*dot(a,right),y:cy-k*dot(a,up),z,k}
 }
 function camera(){
  eye=position(-14,0,14*(shipY-cy)/F)
 }
 // Repeat the spherical system in deep space. Distant copies fade before the tile boundary.
 const period=1700;
 function surroundings(){
  land=[];
  for(const body of worlds){
   const d=sub(body.pos,pos).map(v=>v-period*Math.round(v/period));
   // Include neighbours near cell seams so even long straight flights pass planets.
   const distance=len(d);
   if(distance<1170)land.push({...body,p:add(pos,d),distance});
   if(distance>530)for(let i=0;i<3;i++){
    if(abs(d[i])<530)continue;
    const v=d.slice();v[i]-=Math.sign(d[i])*period;
    const far=len(v);
    if(far<1170)land.push({...body,p:add(pos,v),distance:far})
   }
  }
 }
 function reset(){
  dialog.classList.remove('fc-dying');
  clearInput();pos=[110,105,638];forward=[0,0,-1];right=[1,0,0];up=[0,1,0];
  time=score=kills=flash=immune=recoil=bank=bob=delay=0;hp=100;
  ignition=penalty=penaltyRun=penaltyUntil=roundFeedbackAt=0;
  thermalAlarm=armor=warp=heat=superDelay=chain=wins=saved=0;
  shield=shieldReady=shieldHit=dash=dashSide=dashReady=nearMiss=heatZone=0;
  energy=100;boost=1;armorDue=32;rapid=0;
  rescueButton.hidden=true;shownVitals='';allyBeam=escort=departure=sos=boss=news=beam=superBeam=warning=null;death='';pace=speed;
  lootAt=rand(10,15);heavyAt=rand(20,35);sosAt=rand(14,20);bossAt=rand(48,78);
  density=1;changeAt=rand(10,17);spawn=.95;danger=4.6;
  raidPhase='quiet';raidPhaseAt=rand(8,11);raid=0;
  rocks=[];bolts=[];flashes=[];sparks=[];popups=[];deck=[];recent=[];loot=[];
  dust=Array.from({length:touch?175:305},()=>position(rand(1,470),rand(-400,400),rand(-420,420)));
  surroundings();
  for(const a of [[205,0,0,1,true],[130,-56,-13,2],[167,59,30,1],[310,89,-41,2],[264,-98,57,0],[330,24,93,1],[240,165,-24,0],[418,-247,27,2]])spawnTarget(...a);
  for(let i=0;i<24;i++)ambient(true);
  for(const o of rocks)o.age=1;
  drop('armor',position(124,21,5));
  for(const o of loot)o.age=1;
  state='ready';sheet.scrollTop=0;sheet.hidden=guide.hidden=true;bar.hidden=aux.hidden=false;
  recorded=starting=false;intro=reduced?0:1;
  guide.innerHTML=touch?tr('<strong>Джойстик</strong> слева · <strong>Огонь</strong> справа','<strong>Steer</strong> on the left · <strong>Fire</strong> on the right'):
   tr('<strong>Мышь</strong> поворот　 <strong>ЛКМ</strong> огонь　 <strong>A / D</strong> манёвр　 <strong>P</strong> помощь',
      '<strong>Mouse</strong> steer　 <strong>LMB</strong> fire　 <strong>A / D</strong> maneuver　 <strong>P</strong> help');
  document.documentElement.classList.add('fc-launch');
  dialog.classList.toggle('fc-intro',!!intro);hud();canvas.focus({preventScroll:true});resize();unlock();
  if(!intro){guide.hidden=false;return}
  fx('warp');
  const at=performance.now();
  function enter(ms){
   if(state!=='ready')return;
   intro=clamp(1-(ms-at)/1360,0,1);
   render();
   if(intro)frame=requestAnimationFrame(enter);
   else{
    dialog.classList.remove('fc-intro');
    if(document.hidden){menu();return}
    begin();guide.hidden=starting
   }
  }
  frame=requestAnimationFrame(enter)
 }
 function begin(){
  if(state==='run')guide.hidden=true;
  if(state!=='ready')return;
  if(intro){starting=true;return}
  state='run';guide.hidden=true;last=0;canvas.focus({preventScroll:true});mix();frame=requestAnimationFrame(loop)
 }
 function hud(){
  const shieldCounter=Math.ceil(shield||shieldReady);
  const key=[Math.ceil(hp),Math.ceil(armor),energy,boost,score,shieldCounter,shield>0,Math.ceil(shieldReady*5),dashReady>0].join();
  if(key===shownVitals)return;
  shownVitals=key;nav.classList.toggle('fc-reloading',dashReady>0);
  q('.fc-score span').textContent=scoreText(score);
  q('.fc-line b').textContent=Math.ceil(hp)+'%';
  const meter=q('.fc-meter i');meter.style.width=hp+'%';
  meter.style.background=hp<=25?red:hp<=50?gold:cyan;
  q('.fc-shield').textContent=armor?tr('Броня +','Armor +')+Math.ceil(armor):'';
  pulse.querySelector('b').textContent=floor(energy/100);jump.querySelector('b').textContent=boost;
  guard.querySelector('b').textContent=shieldCounter||'';
  guard.classList.toggle('active',shield>0);guard.classList.toggle('loaded',!shieldReady);
  const ring=shield?shield/guardTime:shieldReady?1-shieldReady/guardRecharge:0;
  guard.style.setProperty('--charge',ring*360+'deg');
  pulse.style.setProperty('--charge',(energy===maxEnergy?360:(energy%100)*3.6)+'deg');
  pulse.classList.toggle('loaded',energy>=100);jump.classList.toggle('loaded',!!boost)
 }
 // Show both sections on desktop. Phones keep the same help in two tabs.
 function setupMenu(){
  const body=q('.fc-manual'),tabs=q('.fc-topics').children;
  for(const button of tabs)button.onclick=()=>{
   for(const tab of tabs)tab.setAttribute('aria-pressed',tab===button);
   body.classList.toggle('fc-show-rules',button===tabs[1]);body.scrollTop=0
  };
  const scores=q('details');
  scores.ontoggle=()=>{if(scores.open)body.scrollTop=body.scrollHeight};
  const key=name=>'<kbd>'+name+'</kbd>';
  const icon=name=>{
   const button=q('.fc-'+name);
   return '<span class="sr">'+button.getAttribute('aria-label')+'</span><span class="fc-hint-'+name+'">'+button.querySelector('svg').outerHTML+'</span>'
  };
  const row=(keys,ru,en)=>'<div><dt>'+keys+'</dt><dd>'+tr(ru,en)+'</dd></div>';
  const stickIcon='<svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="4" fill="currentColor"/></svg>';
  const steering=touch?
   row(stickIcon,'Задавайте курс левым джойстиком. Чем дальше от центра, тем круче поворот.','Steer with the left stick. Push farther from the center to turn faster.'):
   row(key(tr('Мышь','Mouse')),'Двигайте мышь для поворота. Курс сохраняется, когда мышь стоит. Esc освобождает курсор и ставит игру на паузу. Если захват недоступен, поворачивайте курсором за пределами малого круга.','Move the mouse to turn. Stop moving to hold course. Esc releases the cursor and pauses. If pointer capture is unavailable, steer with the cursor outside the small ring.');
  const rule=(ru,en)=>'<li>'+tr(ru,en)+'</li>';
  body.insertAdjacentHTML('afterbegin','<section><h3>'+tabs[0].textContent+'</h3><dl>'+steering+
   row(touch?icon('faster')+icon('slower'):key('W')+key('S'),touch?'Удерживайте для форсажа или полной остановки. Ведите палец по экрану, чтобы одновременно рулить.':'Удерживайте для форсажа или полной остановки',touch?'Hold to boost or come to a full stop. Drag to steer at the same time.':'Hold to boost or come to a full stop')+
   row(touch?icon('left')+icon('right'):key('A')+key('D'),'Нажмите для рывка вбок, удерживайте для резкого разворота. Стрелки у прицела предупреждают об обстреле.','Tap to dodge, hold to turn sharply. Chevrons beside the sight warn of incoming fire.')+
   row(touch?icon('trigger'):key(tr('ЛКМ','LMB')),touch?'Удерживайте для огня. Пушки сами доводят прицел до ближайшей к нему цели.':'Удерживайте для огня по прицелу',touch?'Hold to fire. Guns assist near the center.':'Hold to fire at the sight')+
   row(touch?icon('pulse'):key(tr('ПКМ','RMB')),'Супервыстрел с автонаведением','Auto-targeted super shot')+
   row(key(touch?'SOS':'E'),'Взять союзника под защиту при сближении','Link up with an ally in range')+
   row(touch?icon('guard'):key('Shift'),'Щит на 3 с, перезарядка 12 с','Shield for 3 s, recharges in 12 s')+
   row(touch?icon('jump'):key(tr('Пробел','Space')),'Гиперскачок для выхода из боя','Hyperjump to escape combat')+
   row(touch?icon('pause'):key('P')+key('Esc'),'Пауза и продолжение полёта','Pause and resume')+
   '</dl></section><section><h3>'+tabs[1].textContent+'</h3><ul>'+
   rule('<b>Набирайте очки.</b> Сбивайте астероиды и вражеские корабли. За огонь по своим очки снимаются.','<b>Score points.</b> Destroy asteroids and enemy ships. Friendly fire costs points.')+
   rule('<b>Суперпушка.</b> Копите заряд за сбитые цели. Запас — два выстрела. Сначала пушка наводится на видимый флагман, затем на другие корабли и астероиды.','<b>Super cannon.</b> Kills charge up to two shots. The cannon targets a visible flagship first, then other enemy ships, then asteroids.')+
   rule('<b>Бонусы.</b> Подлетайте ближе для подбора. Добыча с врагов прилетит сама. Крест чинит корпус, голубой щит даёт 30 брони, молния — супервыстрел, шевроны — скачок. Три золотых луча ускоряют стрельбу на 5 с.','<b>Pickups.</b> Pass close to collect. Enemy loot flies to you. Crosses repair the hull, blue shields add 30 armor, lightning adds one super shot and chevrons give a jump. Three gold rays boost your fire rate for 5 s.')+
   rule(touch?'<b>SOS.</b> Подлетите и нажмите «Взять под защиту».':'<b>SOS.</b> Подлетите и нажмите E.',
    touch?'<b>SOS.</b> Approach and tap “Protect ally”.':'<b>SOS.</b> Approach and press E.')+
   rule('Союзник полетит рядом. Прикрывайте его 15 с, пока идёт ремонт. Щит защитит обоих. Потом союзник 60 с ведёт огонь, а очки идут вам.','Cover the ally flying beside you for 15 s during repairs. Your shield protects both ships. The ally then fights for 60 s and you get the points.')+
   rule('Между налётами есть передышки. Таран, торпеды и столкновения с камнями наносят урон.','There are breaks between raids. Ramming, torpedoes and impacts with rocks deal damage.')+
   rule('<b>Щит</b> блокирует выстрелы, таран и жар. У Солнца развернитесь при красном предупреждении. Внутри опасной зоны до взрыва 3,6 с. Щит останавливает отсчёт. Облетайте планеты и станцию.','<b>Shields</b> stop projectiles, ramming and heat. Turn away on the red solar warning. The inner zone ignites your ship in 3.6 s. Your shield pauses the countdown. Avoid planets and the station.')+
   '</ul></section>')
 }
 function menu(dead=false){
  if(state!=='run'&&state!=='ready'&&!(dead&&state==='dying'))return;
  cancelAnimationFrame(frame);releaseMouse();clearInput();save(dead);
  if(intro){intro=0;render()}dialog.classList.remove('fc-intro');
  state=dead?'dead':'paused';guide.hidden=bar.hidden=aux.hidden=true;mix();audio?.suspend().catch(()=>{});
  if(!q('.fc-manual section'))setupMenu();
  sheet.classList.toggle('fc-ended',dead);
  q('h2').textContent=dead?tr('Корабль потерян','Ship lost'):pauseLabel;
  q('.fc-results').textContent=scoreText(score);
  q('.fc-best').textContent=tr('Рекорд ','Best ')+scoreText(best);
  listScores();
  const info=q('.fc-heading p');info.textContent=tr('Сбито ','Kills ')+kills+'  ·  '+tr('Боссы ','Bosses ')+wins+'  ·  '+tr('Спасено ','Rescues ')+saved;
  if(penalty)info.append(document.createElement('br'),tr('Огонь по своим  −','Friendly fire  −')+penalty);
  if(dead)info.append(document.createElement('br'),death);
  const log=q('.fc-recent');
  log.replaceChildren();log.hidden=!dead||!recent.length;
  if(!log.hidden){
   const title=document.createElement('div');
   title.textContent=tr('Последние возражения на карте','Recent objections on the map');
   log.append(title);
   for(const id of recent){
    const a=document.createElement('a');
    a.href='#'+id;a.target='_blank';a.rel='noopener';a.textContent=id+' ↗';log.append(a)
   }
  }
  q('.fc-next').textContent=dead?tr('Ещё полёт','Fly again'):tr('Продолжить','Resume');
  sheet.hidden=false;q('.fc-manual').scrollTop=0;q('.fc-next').focus({preventScroll:true})
 }
 function resume(){
  if(state==='dead')reset();
  else if(state==='paused'){sheet.hidden=true;bar.hidden=aux.hidden=false;state='ready';unlock();begin()}
  else return;
  captureMouse()
 }
 function exitFlight(){
  if(state==='off')return;
  save(true);cancelAnimationFrame(frame);releaseMouse();clearInput();state='off';mix();audio?.suspend().catch(()=>{});dialog.close();
  document.documentElement.classList.remove('fc-launch');dialog.classList.remove('fc-intro','fc-dying');
  onFlight(false);launch.focus({preventScroll:true});canvas.width=canvas.height=sky.width=sky.height=1
 }
 if(!dialog.showModal)return;
 launch.hidden=false;
 launch.onclick=()=>{
  if(state!=='off')return;
  if(!art){
   c=canvas.getContext('2d');art=flightArt();
   worlds=[{pos:[0,0,0],radius:53,sun:true},...art.planets,...art.marks.map(o=>({...o,radius:6,mark:true})),{...art.station,radius:31,station:true}];
  }
  dialog.showModal();onFlight(true);reset();captureMouse()
 };
 q('.fc-exit').onclick=q('.fc-quit').onclick=exitFlight;
 q('.fc-pause').onclick=()=>menu();q('.fc-next').onclick=resume;
 dialog.oncancel=e=>{
  e.preventDefault();
  if(state==='paused'&&mouseMode!=='ignore-escape')resume();
  else if(state==='run'||state==='ready')menu();
  else if(state==='dead')exitFlight()
 };
 window.addEventListener('resize',resize);
 window.visualViewport?.addEventListener('resize',resize);
 window.addEventListener('blur',()=>{if(state==='run')menu()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&state==='run')menu()});
 window.addEventListener('pagehide',()=>{if(state==='run')menu()});
 window.addEventListener('hashchange',exitFlight);
 // Prevent Safari's double-tap and pinch actions only on the flight controls.
 for(const event of ['gesturestart','gesturechange','dblclick','contextmenu']){
  dialog.addEventListener(event,e=>e.preventDefault(),{passive:false})
 }
 dialog.addEventListener('touchend',e=>{
  if(e.cancelable&&!e.target.closest('.fc-sheet,.fc-tools'))e.preventDefault()
 },{passive:false});
 function fallbackMouse(){
  if(mouseMode!=='pending')return;
  clearTimeout(lockTimeout);
  mouseMode='fallback';
  notice(tr('Малый круг · За границей поворот','Small ring · Move outside to turn'),cyan,4)
 }
 function captureMouse(){
  if(touch||mouseMode==='locked'||mouseMode==='pending')return;
  mouseMode='pending';mouse=null;
  try{
   if(!canvas.requestPointerLock){fallbackMouse();return}
   // Older browsers return void and report the result via the document events.
   lockTimeout=setTimeout(fallbackMouse,1500);
   canvas.requestPointerLock()?.catch(fallbackMouse)
  }catch{fallbackMouse()}
 }
 function releaseMouse(){
  clearTimeout(lockTimeout);
  mouseMode='idle';
  if(document.pointerLockElement===canvas)document.exitPointerLock();
 }
 document.addEventListener('pointerlockerror',fallbackMouse);
 document.addEventListener('pointerlockchange',()=>{
  if(document.pointerLockElement===canvas){
   if(!active()||!['pending','fallback'].includes(mouseMode)){
    document.exitPointerLock();return
   }
   clearTimeout(lockTimeout);
   mouseMode='locked';mouse=null;mouseYaw=mousePitch=lastMouseMove=0;
   canvas.focus({preventScroll:true});
  }else if(mouseMode==='locked'){
   menu();
   // Some browsers can also emit a dialog cancel for the same Escape.
   mouseMode='ignore-escape';
   setTimeout(()=>{if(mouseMode==='ignore-escape')mouseMode='idle'},250)
  }
 });
 function clearInput(){
  throttleDrag=null;held.clear();pressed.clear();joyId=shotId=mouse=null;joy=[0,0];
  queued=mouseFire=false;yawRate=pitchRate=maneuverRate=mouseYaw=mousePitch=lastMouseMove=0;stick.firstChild.style.transform='';
  for(const el of nav.querySelectorAll('button'))el.classList.remove('pressed')
 }
 function active(){
  return sheet.hidden&&(state==='run'||state==='ready')
 }
 function special(button){
  if(!active()||intro||warp)return;
  begin();canvas.focus({preventScroll:true});
  if(button===rescueButton){connectRescue();return}
  if(button===pulse){
   if(energy<100){notice(tr('Заряд ','Charge ')+energy+'%',white,1);return}
   if(superDelay<=0){gather();shoot(true)}
  }else if(button===guard){
   if(shieldReady>0)return;
   shield=guardTime;shieldReady=guardTime+guardRecharge;fx('shield');hud()
  }else if(boost)hyper();
  else notice(tr('Нет заряда скачка','No jump charge'),cyan,1)
 }
 function dodge(side){
  if(!active()||intro||warp||dashReady>0)return;
  begin();dashSide=side;dashAxis=mul(right,side);dash=dodgeTime;dashReady=dodgeCooldown;
  fx('dodge',side*.7)
 }
 for(const button of [guard,pulse,jump,rescueButton]){
  button.onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();special(button)};
  button.onclick=e=>{if(!e.detail)special(button)}
 }
 const navButtons=[['left','KeyA'],['right','KeyD'],['faster','KeyW'],['slower','KeyS']];
 function maneuver(code){
  if(code==='KeyA'||code==='KeyD')dodge(code==='KeyA'?-1:1)
 }
 function down(code){
  if(held.has(code))return 1;
  for(const key of pressed.values())if(key===code)return 1;
  return 0
 }
 for(const [name,control] of navButtons){
  const button=q('.fc-'+name);
  const throttle=control==='KeyW'||control==='KeyS';
  button.onpointerdown=e=>{
   if(!active()||e.button!==0)return;
   e.preventDefault();button.setPointerCapture(e.pointerId);canvas.focus({preventScroll:true});begin();
   maneuver(control);
   pressed.set(e.pointerId,control);button.classList.add('pressed');
   if(throttle&&e.pointerType==='touch'){
    throttleDrag={id:e.pointerId,x:e.clientX,y:e.clientY,radius:stick.clientWidth*.35,axis:[0,0]}
   }
  };
  if(throttle)button.onpointermove=e=>{
   const drag=throttleDrag;
   if(!drag||drag.id!==e.pointerId)return;
   const dx=e.clientX-drag.x,dy=e.clientY-drag.y,d=hypot(dx,dy);
   const gain=clamp((d-4)/drag.radius,0,1)/max(1,d);
   drag.axis=[dx*gain,dy*gain]
  };
  button.onpointercancel=button.onlostpointercapture=button.onpointerup=e=>{
   if(throttleDrag?.id===e.pointerId)throttleDrag=null;
   pressed.delete(e.pointerId);
   if(![...pressed.values()].includes(control))button.classList.remove('pressed')
  }
 }
 const shortcuts={Space:jump,KeyE:rescueButton,KeyQ:jump,ShiftLeft:guard,ShiftRight:guard};
 const keys=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight','KeyP',...Object.keys(shortcuts)];
 dialog.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||!keys.includes(e.code))return;
  if(e.code==='Space'&&e.target.closest('button,summary'))return;
  if(e.code==='KeyP'){e.preventDefault();if(!e.repeat){if(state==='paused')resume();else menu()}return}
  if(!active())return;
  e.preventDefault();if(e.repeat)return;
  if(shortcuts[e.code]){special(shortcuts[e.code]);return}
  held.add(e.code);begin();maneuver(e.code)
 });
 dialog.addEventListener('keyup',e=>held.delete(e.code));
 function tilt(e){
  const b=stick.getBoundingClientRect(),x=e.clientX-b.left-b.width/2,y=e.clientY-b.top-b.height/2;
  const radius=b.width*.35,m=max(radius,hypot(x,y),1);
  joy=[x/m,y/m];stick.firstChild.style.transform='translate('+joy[0]*radius+'px,'+joy[1]*radius+'px)'
 }
 function aimMouse(e){
  const elapsed=e.timeStamp-lastMouseMove;
  const seconds=lastMouseMove&&elapsed<48?clamp(elapsed,.5,34)/1000:1/60;
  const speed=hypot(e.movementX,e.movementY)/seconds;
  // Fine aim near the center of the speed curve and full gain on a flick.
  const blend=clamp((speed-160)/1500,0,1);
  const sensitivity=.00155+.00125*blend*blend*(3-2*blend);
  mouseYaw+=e.movementX*sensitivity;
  mousePitch+=e.movementY*sensitivity;
  lastMouseMove=e.timeStamp
 }
 // The pointer sets the turn rate independently of the trigger. Keep touch
 // and pen events out of this path, including synthetic mouse events on taps.
 canvas.onpointermove=e=>{
  if(e.pointerType!=='mouse'||!active())return;
  if(mouseMode==='locked'){
   if(!intro&&!warp)aimMouse(e)
  }else if(mouseMode==='fallback'||touch)mouse=[e.clientX,e.clientY];
  if(!(e.buttons&1))mouseFire=false;
  if(state==='ready'&&!intro)begin()
 };
 canvas.onpointerleave=e=>{
  if(e.pointerType==='mouse'&&mouseMode!=='locked'){mouse=null;mouseFire=false}
 };
 // Mousedown also fires for a second button during a continuous burst.
 canvas.onmousedown=e=>{
  if(!active()||e.sourceCapabilities?.firesTouchEvents)return;
  e.preventDefault();
  if(e.button===2){special(pulse);return}
  if(e.button!==0)return;
  if(mouseMode==='fallback'||touch)mouse=[e.clientX,e.clientY];
  mouseFire=queued=true;begin()
 };
 window.addEventListener('mouseup',e=>{if(e.button===0)mouseFire=false});
 // Suppress compatibility mouse events from a tap on the viewing area.
 canvas.onpointerdown=e=>{if(e.pointerType!=='mouse')e.preventDefault()};
 for(const el of [stick,fire]){
  el.onpointerdown=e=>{
   if(!active()||e.button!==0)return;
   e.preventDefault();el.setPointerCapture(e.pointerId);canvas.focus({preventScroll:true});
   if(el===stick){mouse=null;mouseFire=false;joyId=e.pointerId;tilt(e)}
   else{shotId=e.pointerId;queued=true}
   begin()
  };
  el.onpointermove=e=>{if(joyId===e.pointerId)tilt(e)};
  el.onpointerup=el.onpointercancel=el.onlostpointercapture=e=>{
   if(e.pointerId===joyId){joyId=null;joy=[0,0];stick.firstChild.style.transform=''}
   if(e.pointerId===shotId)shotId=null
  };
 }
 fire.onclick=e=>{if(!e.detail&&active()){queued=true;begin()}};

 // Damage and hit tests share world units regardless of screen size.
 const sizes=[
  {r:6,life:2,damage:22,points:100,charge:3},
  {r:11,life:5,damage:40,points:220,charge:5},
  {r:17,life:8,damage:62,points:400,charge:8},
  {r:13,life:6,damage:34,points:600,charge:11,name:tr('Перехватчик','Interceptor')},
  {r:16,life:10,damage:39,points:800,charge:14,name:tr('Штурмовик','Striker')},
  {r:19,life:14,damage:52,points:1050,charge:17,name:tr('Торпедоносец','Torpedo ship')},
  {r:24,life:36,damage:96,points:1550,charge:20,heavy:true},
  {r:36,life:154,damage:72,points:6000,charge:24,name:tr('Флагман','Flagship'),boss:true}
 ];
 function nextId(){
  if(!deck.length){
   deck=ids.slice();
   for(let i=deck.length-1;i>0;i--){let j=floor(random()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]]}
  }
  return deck.pop()
 }
 const speed=38,maxThrust=2.65;
 function blocked(p,r){
  return land.some(o=>!o.mark&&len(sub(o.p,p))<o.radius+r)
 }
 function spawnTarget(z,x,y,type,incoming=false){
  const p=position(z,x,y),s=sizes[type],enemy=!!s.name;
  if(blocked(p,s.r+4))return;
  const closing=s.heavy?72:65+min(36,time*.23);
  const v=incoming?add(mul(forward,pace),sub(pos,p),closing/z):
   add(add(mul(forward,rand(-18,6)),right,rand(-10,10)),up,rand(-7,7));
  const o={...s,p,v,type,enemy,incoming,id:s.name||nextId(),health:s.life,age:0,
   spin:rand(-.55,.55),angle:rand(0,TAU),tile:floor(random()*8),cool:rand(.8,1.18),hit:0,burst:0};
  rocks.push(o);return o
 }
 function ambient(initial=false){
  const dir=unit([rand(-1,1),rand(-1,1),rand(-1,1)]),d=initial?rand(215,555):rand(465,585);
  const o=spawnTarget(dir[2]*d,dir[0]*d,dir[1]*d,floor(random()*3));
  if(o)o.v=mul(dir,rand(-9,2))
 }
 function scatter(){
  const z=rand(248,476);spawnTarget(z,z*rand(-.96,.96),z*rand(-.61,.61),floor(random()*3))
 }
 const pickups={
  part:[tr('Ремонт','Repair'),'#67ffb0'],armor:[tr('Броня','Armor'),'#61ceff'],
  rapid:[tr('Беглый огонь','Rapid fire'),gold],full:[tr('Полный ремонт','Full repair'),'#a1ffe3'],pulse:[tr('Суперзаряд','Super shot'),white],jump:[tr('Гиперскачок','Hyperjump'),'#c19fff']
 };
 // The magnet latches once. Track the final approach in screen coordinates
 // so fast turns and boosts cannot carry a reward behind the camera.
 function attract(o,reward){
  const a=project(o.p);
  let x=clamp(a.x,24,w-24),y=clamp(a.y,28,h-24);
  if(reward){
   x=clamp(x,53,w-53);y=clamp(y+32,h*.23,shipY-50);
   if(abs(x-cx)<44&&abs(y-cy)<52)x=cx+(x<cx?-56:56)
  }
  o.locked={x:x/w,y:y/h,start:o.age,hold:reward?rewardPause:0,travel:reward?.54:.27}
 }
 function drop(kind,p,reward=false){
  if(!reward&&blocked(p,4))return false;
  const o={kind,p,r:4,age:0,locked:null};
  if(reward)attract(o,true);
  loot.push(o);return true
 }
 function collect(o){
  let gain='';
  const [name,tint]=pickups[o.kind];
  if(o.kind==='pulse'){
   const added=min(100,maxEnergy-energy);energy+=added;
   if(added)gain=added===100?' +1':' +'+added+'%'
  }else if(o.kind==='jump'){
   if(boost<3){boost++;gain=' +1'}
  }else if(o.kind==='rapid'){
   rapid=rapidDuration;gain=tr(' · 5 с',' · 5 s')
  }else if(o.kind==='armor'){
   const added=min(60-armor,30);
   if(added){armor+=added;gain=' +'+Math.ceil(added);armorDue=time+32}
  }else{
   const restored=min(100-hp,o.kind==='full'?100:10);
   if(restored){hp+=restored;gain=' +'+Math.ceil(restored)+'%'}
  }
  if(!gain){score+=50;gain=' +50 '+tr('очков','pts')}
  notice(name+gain,tint,1.5);
  fx(o.kind==='armor'?'armor':o.kind==='part'||o.kind==='full'?'repair':'get');
  hud()
 }
 function salvage(dt){
  if(time>lootAt){
   const chance=random(),needed=armor<15&&time>=armorDue;
   const kind=needed||chance<.19?'armor':chance<.40?'jump':chance<.44?'pulse':chance<.73?'rapid':'part';
   const placed=drop(kind,position(rand(188,292),rand(-53,53),rand(-33,33)));
   lootAt=time+(placed?rand(10,16):1)
  }
  loot=loot.filter(o=>{
   o.age+=dt;
   if(!o.locked){
    const d=len(sub(pos,o.p));
    if(d>magnetRadius)return d<610&&o.age<28;
    attract(o,false)
   }
   const {start,hold,travel}=o.locked;
   if(o.age<start+hold+travel)return true;
   collect(o);return false
  })
 }
 function scheduleBoss(){
  boss=null;
  const repeat=chain<2&&random()<.23;
  bossAt=time+(repeat?rand(8,18):rand(63,178));
  chain=repeat?chain+1:0
 }
 function patrols(dt){
  const enemies=rocks.filter(o=>o.enemy);
  // A rescue can call in ships during a lull. Give them time to withdraw
  // before starting the next quiet interval.
  if(raidPhase==='retreat'||(raidPhase==='quiet'&&enemies.length)||(raidPhase==='attack'&&time>=raidPhaseAt)){
   raidPhase='retreat';
   for(const o of enemies){
    if(o.retreat)continue;
    const away=sub(o.p,pos);
    o.retreat=unit(add(away,right,dot(away,right)<0?-100:100))
   }
  }
  if(raidPhase==='quiet'){
   if(time<raidPhaseAt)return;
   raidPhase='attack';raidPhaseAt=time+rand(18,24);raid=0
  }
  if(raidPhase==='retreat'){
   if(enemies.length||bolts.length)return;
   raidPhase='quiet';raidPhaseAt=time+rand(10,16);
   notice(tr('Радар чист · Передышка','Radar clear · All quiet'),cyan,2.4);
   return
  }
  if(!boss&&time>=bossAt&&!sos){
   boss=spawnTarget(374,0,28,7);
   if(boss){
    raidPhaseAt=max(raidPhaseAt,time+36);
    for(const sign of [-1,1]){
     const wingman=spawnTarget(290,sign*92,-27,sign<0?3:4);
     if(wingman)wingman.wing=sign
    }
    fx('warn');notice(tr('Флагман с эскортом','Flagship and escorts'),red,3)
   }else bossAt=time+3
  }
  if(boss||(raid-=dt)>0)return;
  const nearby=enemies.filter(o=>dot(sub(o.p,pos),forward)>40&&len(sub(o.p,pos))<385);
  if(nearby.length<2&&enemies.length<3){
   const type=time<12?3:3+floor(random()*3);
   const fighter=spawnTarget(268,rand(-65,65),rand(-34,34),type);
   raid=fighter?rand(6,9)*(1-.18*min(1,time/175)):1.2
  }else raid=1
 }
 function encounters(dt){
  if(sos?.active)return;
  patrols(dt);
  const stress=min(1,time/175);
  if(time>=changeAt){
   density=density===0?1:density===2||random()<.42?0:2;
   changeAt=time+(density===0?rand(12,23):rand(9,20));
   if(!density){spawn=0;danger=2}
  }
  if(!density)return;
  if((spawn-=dt)<=0){
   if(rocks.length<58)scatter();
   spawn=rand(.66,1.4)/density
  }
  if(rocks.length<45&&random()<dt*density*1.45)ambient();
  if((danger-=dt)<=0){
   const z=rand(258,350),type=floor(random()*3);
   spawnTarget(z,z*rand(-.26,.26),z*rand(-.16,.16),type,true);
   danger=rand(3.3,5.8)*(1-.31*stress)*(density===2?.65:1)*(boss?2:1)
  }
  if(!boss&&time>heavyAt){
   spawnTarget(371,rand(-30,30),rand(-20,20),6,true);heavyAt=time+rand(30,58)
  }
 }
 function notice(text,color=gold,t=1.9){news={text,color,t}}
 function burst(p,tint,scale,blast=false){
  const id=scale>16?5+floor(random()*5):floor(random()*10);
  flashes.push({p,tint,scale,age:0,duration:blast?(scale>22?1.25:.79):.18,
   blast,id,big:id>=5,angle:rand(0,TAU),seed:rand(1,500)});
  if(flashes.length>14)flashes.shift();
  const n=blast?min(52,scale*2+10):5;
  for(let i=0;i<n&&sparks.length<175;i++){
   const v=mul(unit([rand(-1,1),rand(-1,1),rand(-1,1)]),scale*rand(1.4,5));
   sparks.push({p,v,tint:i%3?tint:white,t:rand(.19,blast?.85:.34)})
  }
 }
 function soundSide(p){
  const v=sub(p,pos);
  return clamp(dot(v,right)/max(1,len(v)),-1,1)
 }
 function hurt(n,cause,lethal=false,thermal=false,side=0,source='bolt'){
  if(!hp||warp)return;
  if(!lethal&&shield>0){
   if(!thermal&&shieldHit<=0){shieldHit=.28;fx('block',side)}
   return
  }
  if(!lethal&&!thermal&&source==='bolt'&&immune>0)return;
  const absorbed=min(armor,n);armor-=absorbed;
  hp=lethal?0:max(0,hp-(n-absorbed));
  if(!hp){
   death=cause;armor=0;fx('death')
  }else if(thermal){
   if(thermalAlarm<=time){
    thermalAlarm=time+(heatZone===3?.5:1.55);
    flash=max(flash,heatZone===3?.26:.085);fx('sun')
   }
  }else{
   // Light rounds stack damage. Limit the flash and sound to avoid strobing.
   if(source!=='rapid'||time>=roundFeedbackAt){
    flash=touch?.46:.34;fx('injury',side);
    roundFeedbackAt=time+.19
   }
   if(source!=='rapid')immune=.58;
   notice(cause,red,1.15)
  }
  hud()
 }
 function gather(){
  drawList=[];
  for(const o of [...land,...rocks,...loot,...(sos?[sos]:[])]){
   if(o.locked||warp&&o.sos)continue;
   const a=project(o.p);
   let growth=1;
   if(o.radius){
    const t=clamp((1170-o.distance)/240,0,1);
    growth=t*t*(3-2*t)
   }else if(!o.sos)growth=min(1,o.age/(o.boss?1.36:o.kind?.42:.78));
   const r=(o.radius||o.r)*a.k*growth;
   if(a.z<(o.radius?2:8)||a.x<-r*3||a.x>w+r*3||a.y<-r*3||a.y>h+r*3)continue;
   drawList.push({...a,r,o})
  }
  drawList.sort((a,b)=>b.z-a.z)
 }
 function covered(a){
  return drawList.some(b=>b.z<a.z&&b.o.radius&&!b.o.mark&&!b.o.station&&hypot(a.x-b.x,a.y-b.y)<b.r)
 }
 function friendly(a){
  return a.o.sos||a.o.radius
 }
 function touchBody(a,x,y){
  const dx=x-a.x,dy=y-a.y;
  if(a.o.station)return hypot(.963*dx-.267*dy,(.267*dx+.963*dy)*2)<a.r;
  return hypot(dx,dy)<(a.o.mark?min(46,a.r):a.r)*.97
 }
 // A mouse can aim inside the ring without steering. The gun stops at
 // its edge. Touch pilots steer the original center-mounted sight.
 const aimRadius=()=>clamp(F*.11,36,82)/3;
 function sight(){
  if(!mouse)return [cx,cy];
  const dx=mouse[0]-cx,dy=mouse[1]-cy,k=min(1,aimRadius()/(hypot(dx,dy)||1));
  return [cx+dx*k,cy+dy*k]
 }
 function pick(){
  const [x,y]=sight(),mobile=touch&&!mouse;
  let target=null,offset=Infinity;
  // Original joystick cone, narrowed by ten percent.
  const assist=mobile?min(28,min(w,h)*.053)*.9:mouse?5:min(11,F*.015);
  for(let i=drawList.length-1;i>=0;i--){
   const a=drawList[i],o=a.o;
   if(o.kind||a.z<8||o.sos&&o.active)continue;
   if(friendly(a)){
    if(touchBody(a,x,y))return target||a;
    continue
   }
   if(a.z>575||a.r<1||covered(a))continue;
   const d=hypot(a.x-x,(a.y-y)*(o.enemy?1.47:1)),extent=a.r*(o.enemy?1.05:.87);
   if(d<=extent)return a;
   if(d-extent<=assist&&d-extent<offset){target=a;offset=d-extent}
  }
  return target
 }
 function priorityTarget(){
  let target=null,bestRank=Infinity;
  for(const a of drawList){
   const o=a.o;
   if(!o.health||a.z<14||a.z>575||a.r<1||a.x<0||a.x>w||a.y<0||a.y>h||covered(a))continue;
   const rank=(o.boss?0:o.enemy?1:o.incoming?2:3)*1000+a.z;
   if(rank<bestRank){target=a;bestRank=rank}
  }
  return target
 }
 function explosionSound(o){
  fx(o.boss?'boss':o.enemy?'ship':o.heavy?'comet':'rock',soundSide(o.p))
 }
 function damage(a,power){
  const o=a.o;
  o.hit=.1;o.health-=power;
  if(o.health>0){burst(o.p,gold,o.r*.42,power>1);fx('hit');return}
  if(!o.enemy){recent.unshift(o.id);recent.length=min(recent.length,3)}
  if(o.boss){
   wins++;scheduleBoss();
   drop(['armor','jump','pulse','full'][floor(random()*4)],o.p,true);
   notice(tr('Флагман уничтожен','Flagship destroyed'))
  }else if(o.enemy||o.heavy){
   const roll=random();
   drop(roll<.22?'armor':roll<.40?'part':roll<.55?'jump':roll<.59?'pulse':'rapid',o.p,true)
  }else if(random()<.075)drop(random()<.25?'part':'rapid',o.p,true);
  score+=o.points;kills++;
  const before=floor(energy/100);
  energy=min(maxEnergy,energy+(power>1?floor(o.charge*.25):o.charge));
  if(floor(energy/100)>before&&!o.boss)notice(tr('Суперзаряд +1','Super shot +1'),white,1.2);
  burst(o.p,o.enemy?red:gold,o.r,true);explosionSound(o);
  popups.push({x:a.x,y:a.y,age:0,text:'+'+o.points});
  rocks.splice(rocks.indexOf(o),1)
 }
 function shoot(powerful=false){
  const a=powerful?priorityTarget():pick();
  if(powerful){
   if(!a){notice(tr('Нет цели в поле зрения','No target in view'),white,1);return}
   energy-=100;superBeam={x:a.x,y:a.y,t:.37};superDelay=.58;recoil=.24;fx('pulse')
  }else{
   const [x,y]=sight(),locked=a&&!friendly(a);
   beam={x:locked?a.x:x,y:locked?a.y:y,t:.091};
   recoil=.108;delay+=rapid>0?.075:.12;fx('fire')
  }
  if(a&&friendly(a)){
   const loss=min(score,50);
   if(time>=penaltyUntil)penaltyRun=0;
   score-=loss;penalty+=loss;penaltyRun+=loss;penaltyUntil=time+1.6
  }else if(powerful){
   // A direct hit takes 62 HP from a flagship. Nearby targets take splash damage.
   const impact=a.o.p;
   for(const hit of drawList)if(hit.o.health&&!covered(hit)&&len(sub(hit.o.p,impact))<=77+hit.o.r){
    damage(hit,hit===a?62:36)
   }
   burst(impact,white,34,true)
  }else if(a)damage(a,1);
  hud()
 }
 // Fade out of normal space, retain heading, and emerge clear of gravity wells.
 const warpTime=1.36;
 function hyper(){
  for(const o of loot)if(o.locked)collect(o);
  boost--;warp=warpTime;departure=null;warpLength=805;dash=0;queued=false;
  for(;warpLength<2600;warpLength+=47){
   const p=position(warpLength,0,0);
   if(worlds.every(o=>o.mark||len(sub(p,o.pos).map(v=>v-period*Math.round(v/period)))>o.radius+(o.sun?164:95)))break
  }
  if(boss)scheduleBoss();
  if(sos&&!sos.active)finishRescue(false);
  allyBeam=null;
  rocks=[];bolts=[];flashes=[];sparks=[];loot=[];heat=0;beam=superBeam=null;
  mouseYaw=mousePitch=lastMouseMove=maneuverRate=0;
  raidPhase='quiet';raidPhaseAt=time+warpTime+rand(8,11);raid=0;
  danger=4;lootAt=time+rand(5,9);density=1;changeAt=time+rand(10,19);
  hud();fx('warp');notice(tr('Гиперскачок','Hyperjump'),white,warpTime)
 }
 // Rotate orthonormal camera axes in local space. No pole or pitch clamp.
 function steer(dt){
  const dx=mouse?mouse[0]-cx:0,dy=mouse?mouse[1]-cy:0,d=hypot(dx,dy),radius=aimRadius();
  const gain=d>radius?min(1,(d-radius)/min(220,F*.28))/d:0;
  const side=down('KeyD')-down('KeyA');
  const axis=joyId===null&&throttleDrag?throttleDrag.axis:joy;
  const x=clamp(axis[0]+down('ArrowRight')-down('ArrowLeft'),-1,1);
  const y=clamp(axis[1]+down('ArrowDown')-down('ArrowUp'),-1,1);
  // Preserve the gentle center and full deflection of the original stick.
  const yaw=dx*gain*2.35+x*(.51+abs(x)*.81);
  const pitch=dy*gain*2.05+y*(.44+abs(y)*.65);
  const ease=1-exp(-dt*32);
  yawRate=warp||!yaw?0:touch&&!mouse?yaw:yawRate+(yaw-yawRate)*ease;
  pitchRate=warp||!pitch?0:touch&&!mouse?pitch:pitchRate+(pitch-pitchRate)*ease;
  const turn=side*(touch?3.35:2.85);
  maneuverRate=warp?0:touch?(turn?maneuverRate+(turn-maneuverRate)*ease:0):
   maneuverRate+(turn-maneuverRate)*(1-exp(-dt/(side?.078:.069)));
  if(abs(maneuverRate)<.001)maneuverRate=0;
  // Gradually spend the requested mouse angle, then stop on the new course.
  const drift=1-exp(-dt/.056);
  const mouseTurn=mouseYaw*drift,mouseTilt=mousePitch*drift;
  mouseYaw=abs(mouseYaw-mouseTurn)<.00008?0:mouseYaw-mouseTurn;
  mousePitch=abs(mousePitch-mouseTilt)<.00008?0:mousePitch-mouseTilt;
  const horizontal=(maneuverRate+yawRate*(side?0:1))*dt+mouseTurn;
  const vertical=-pitchRate*dt-mouseTilt;
  const f=add(mul(forward,cos(horizontal)),right,sin(horizontal));
  right=unit(add(mul(right,cos(horizontal)),forward,-sin(horizontal)));
  forward=unit(add(mul(f,cos(vertical)),up,sin(vertical)));
  up=unit(add(mul(up,cos(vertical)),f,-sin(vertical)));
  const stickFlight=touch&&!mouse&&!side&&!warp;
  const dashRoll=sin(PI*dash/dodgeTime);
  const turnRoll=clamp((maneuverRate+yawRate)/1.82,-1,1);
  const roll=touch?(dash?dashSide*dashRoll*1.4:stickFlight?x:turnRoll):
   clamp(turnRoll*.65+dashSide*dashRoll*dashRoll*.84+mouseTurn/dt*.11,-1,1);
  const rollEase=touch?(stickFlight&&!dash?8:19):9;
  bank+=(roll-bank)*(1-exp(-rollEase*dt));
  const tilt=stickFlight?y:clamp(pitchRate/1.5+mouseTilt/dt*.09,-1,1);
  bob+=(tilt-bob)*(1-exp(-(stickFlight?7:touch?16:11)*dt));
  if(horizontal||vertical)skyDirty=true;
  const thrust=down('KeyW')-down('KeyS');
  const targetSpeed=thrust<0?0:thrust>0?speed*maxThrust:speed;
  pace+=(targetSpeed-pace)*(1-exp(-(thrust<0?16:10)*dt));
  if(abs(targetSpeed-pace)<.5)pace=targetSpeed;
  if(dash>0){
   // Smooth displacement, independent of frame rate and subsequent steering.
   const next=max(0,dash-dt);
   const smooth=t=>t*t*t*(10+t*(-15+6*t));
   const distance=touch?11.5*(cos(PI*next/dodgeTime)-cos(PI*dash/dodgeTime)):
    23*(smooth(1-next/dodgeTime)-smooth(1-dash/dodgeTime));
   pos=add(pos,dashAxis,distance);
   dash=next
  }
  let distance=pace*dt;
  if(warp){
   const a=1-warp/warpTime,b=min(1,a+dt/warpTime);
   distance=warpLength*((b-a)-(sin(TAU*b)-sin(TAU*a))/TAU);
   warp=max(0,warp-dt);
   if(!warp){immune=1;for(let i=0;i<14;i++)ambient()}
  }
  pos=add(pos,forward,distance);
  surroundings();camera()
 }
 // Check the solid silhouettes, excluding atmospheres and the empty
 // corners above/below the tilted orbital station.
 function bodyDistance(body,v){
  if(!body.station)return len(v)-body.radius*(body.sun?1:.83);
  const x=dot(v,right),y=-dot(v,up),z=dot(v,forward);
  return hypot(.963*x-.267*y,(.267*x+.963*y)*2.35,z*1.6)-body.radius*.92
 }
 function hazards(dt,previous){
  heat=0;warning=null;
  let zone=0;
  if(warp){heatZone=ignition=0;return}
  for(const body of land){
   if(body.mark||body.distance-body.radius>240)continue;
   const v=sub(body.p,pos),edge=bodyDistance(body,v),ahead=dot(v,forward);
   if(body.sun){
    zone=edge<solarCritical?3:edge<solarDanger?2:edge<solarWarning?1:0;
    if(!zone)continue;
    if(heatZone!==zone)thermalAlarm=0;
    heatZone=zone;
    if(zone===3){
     // Limit only the inward component in the corona. Escape and lateral
     // movement stay at full speed even during a boosted approach.
     const previousRadius=len(sub(body.p,previous));
     const minRadius=max(body.radius+2,previousRadius-11*dt);
     if(body.distance<minRadius){
      pos=add(body.p,unit(v),-minRadius);
      surroundings();camera()
     }
     if(!shield)ignition+=dt;
     if(ignition>=ignitionTime){
      hurt(1000,tr('Возгорание у Солнца','Solar ignition'),true,true);
      return
     }
    }
    heat=zone===1?.10:zone===2?.22:.32+.46*ignition/ignitionTime;
    hurt((zone===1?.65:1.6)*dt,tr('Солнечный жар','Solar heat'),false,true)
   }else if(edge<=.75){
    hurt(1000,body.station?tr('Столкновение со станцией','Station collision'):tr('Столкновение с планетой','Planet collision'),true)
   }else if(ahead>0&&bodyDistance(body,add(v,forward,-ahead))<=.75)warning=body
  }
  if(zone<3)ignition=0;
  heatZone=zone
 }
 const linkRange=165,repairTime=15,escortTime=60;
 function inRange(){
  return sos&&!sos.active&&len(sub(sos.p,pos))<=linkRange
 }
 function connectRescue(){
  if(!inRange())return;
  sos.active=true;sos.side=dot(sub(sos.p,pos),right)>0?1:-1;
  sos.start=sub(sos.p,pos);
  rescueButton.hidden=true;fx('get');
  notice(tr('Союзник рядом · Щит на двоих','Linked · Shield covers both ships'),mint,2.4)
 }
 function finishRescue(ok){
  if(ok){
   escort=sos;escort.remaining=escortTime;escort.cool=0;saved++;
   notice(tr('Экипаж спасён · Поддержка 60 с','Crew rescued · 60 s of support'),mint,3);fx('get')
  }else if(sos.active){
   burst(sos.p,gold,18,true);fx('ship',soundSide(sos.p));notice(tr('Сигнал потерян','Signal lost'),red)
  }
  rescueButton.hidden=true;sos=null;sosAt=time+rand(95,150)
 }
 // Keep a wing slot in the pilot's local frame, including on tight turns.
 function formation(ally){
  const u=min(1,ally.progress/.85),blend=u*u*(3-2*u);
  const x=ally.side*(min(w*.30,h*.32)+sin(time*1.6)*4),y=h*.135+sin(time*2.7)*5;
  const slot=position(64,x*78/F,14*(shipY-cy)/F-y*78/F);
  ally.p=add(slot,sub(add(pos,ally.start),slot),1-blend);
  ally.r=12-6*blend;ally.roll=bank*.26+sin(time*1.7)*.07
 }
 function support(dt){
  formation(escort);
  if((escort.remaining-=dt)<=0){
   departure={p:escort.p,sos:true,r:escort.r,roll:0,t:0};
   allyBeam=escort=null;notice(tr('Союзник вернулся на базу','Ally returned to base'),mint);return
  }
  if((escort.cool-=dt)>0)return;
  gather();
  const a=priorityTarget();
  if(!a||!a.o.enemy&&!a.o.incoming){escort.cool=.16;return}
  // Use the player's normal damage path for points, charge, and salvage.
  escort.cool=.39;allyBeam={p:a.o.p,t:.14};
  fx('ally',escort.side*.55);damage(a,1);hud()
 }
 function rescue(dt){
  if(departure){
   departure.p=add(departure.p,forward,dt*(90+departure.t*195));
   departure.p=add(departure.p,up,dt*56);
   departure.roll-=dt*.31;
   if((departure.t+=dt)>2.2)departure=null
  }
  if(escort){support(dt);return}
  if(!sos&&time>=sosAt&&!boss){
   const p=position(310,rand(-58,58),rand(-26,26));
   if(blocked(p,40)){sosAt+=5;return}
   sos={p,r:12,sos:true,active:false,progress:0,integrity:65,reinforce:0,immune:0,expires:time+28};
   fx('warn')
  }
  if(!sos)return;
  if(!sos.active){
   const d=len(sub(sos.p,pos));
   if(d>520||time>sos.expires)return finishRescue(false);
   rescueButton.hidden=!inRange();
   return
  }
  sos.progress+=dt;sos.immune-=dt;formation(sos);
  if(sos.integrity<=0)return finishRescue(false);
  sos.integrity=min(100,sos.integrity+dt*35/repairTime);
  if(sos.progress>=repairTime)return finishRescue(true);
  if((sos.reinforce-=dt)<=0){
   // One raider attacks the shuttle, the rest engage the pilot.
   for(const sign of [sos.side,-sos.side]){
    if(rocks.some(o=>o.attacking===sos&&o.side===sign))continue;
    if(rocks.filter(o=>o.enemy&&!o.retreat).length>=(sign===sos.side?3:2))continue;
    const o=spawnTarget(236,sign*rand(38,76),rand(-28,38),sign===sos.side?3:4);
    if(o){o.attacking=sos;o.side=sign}
   }
   sos.reinforce=6
  }
 }
 function fireBolt(o,spread=0,torpedo=false,rapidRound=false){
  // Each round gets a fresh intercept using current position and velocity.
  // Never update a launched bolt. A turn, brake or dash breaks the prediction.
  const victim=o.attacking===sos&&sos?.active&&o.side===sos.side?sos:null;
  const center=victim?victim.p:pos,d=len(sub(o.p,center));
  const t=torpedo?max(.95,d/147):rapidRound?max(.50,d/255):max(.62,d/210);
  const point=add(center,forward,pace*t);
  const aim=add(add(point,right,spread+rand(-.65,.65)),up,rand(-.37,.37));
  bolts.push({p:o.p,v:mul(sub(aim,o.p),1/t),age:0,torpedo,victim,
   rapidRound,damage:rapidRound?3:torpedo?31:o.boss?19:o.type===3?9:13})
 }
 function fight(o,dt){
  if(o.retreat){
   const goal=mul(o.retreat,pace+170);
   o.v=add(o.v,sub(goal,o.v),1-exp(-dt*2.4));
   return
  }
  const t=o.age,defend=o.attacking===sos&&sos?.active;
  const side=sin(t*(o.boss?.66:o.type===3?1.36:.84)+o.angle);
  const x=defend?o.side*(58+side*18):o.wing&&boss?o.wing*(54+side*16):side*(o.boss?39:64);
  const y=sin(t*.88+o.tile)*(o.boss?16:29)+(o.boss?27:o.wing&&boss?-24:4);
  const z=defend?179:o.boss?294:o.type===3?137+29*side:o.type===4?178:230;
  const desired=sub(position(z,x,y),o.p);
  // Curved pursuit with a speed cap so a hard turn can break contact.
  const pursuit=o.type===3?134:98;
  const goal=add(mul(forward,pace),desired,min(1.1,pursuit/max(1,len(desired))));
  o.v=add(o.v,sub(goal,o.v),1-exp(-dt*2.1));
  o.roll=side*.17;
  if((o.cool-=dt)>0||dot(sub(o.p,pos),forward)<40||len(sub(o.p,pos))>385)return;
  const direction=soundSide(o.p);
  if(o.type===3||o.type===4){
   // Roll once per volley. Each light round takes its own fresh lead.
   if(!o.volleyLeft){
    o.rapidVolley=!defend&&random()<.32;
    o.volleyLeft=o.rapidVolley?9:o.type===3?5:1
   }
   o.volleyLeft--;
   if(o.rapidVolley){
    fx('volley',direction);fireBolt(o,0,false,true);
    o.cool=o.volleyLeft?.108:rand(1.95,2.4);
    return
   }
  }
  o.burst++;
  fx(o.type===5||o.boss&&o.burst%3===0?'torpedo':'enemy',direction);
  if(o.boss){
   const torpedo=o.burst%3===0;
   for(const a of (torpedo?[-14,0,14]:[-32,-15,0,15,32]))fireBolt(o,a,torpedo);
   o.cool=torpedo?1.95:1.23
  }else if(o.type===3){
   fireBolt(o);o.cool=o.volleyLeft?.14:rand(1.35,1.85)
  }else if(o.type===4){
   for(const a of [-7,0,7])fireBolt(o,a);o.cool=rand(1.48,1.92)
  }else{
   fireBolt(o,0,true);o.cool=rand(1.94,2.48)
  }
 }
 // Half-width of the visible ship is 2.7 world units, with a narrow
 // cockpit and swept wings. Sweep against the relative motion of both
 // bodies so fast bolts cannot tunnel between simulation steps.
 const rockRadii=[.55,.62,.58,.56,.59,.58,.60,.70];
 function contact(from,to,rx,ry,rz){
  const scale=v=>[dot(v,right)/rx,dot(v,up)/ry,dot(v,forward)/rz];
  const a=scale(from),d=sub(scale(to),a);
  const closest=add(a,d,clamp(-dot(a,d)/(dot(d,d)||1),0,1));
  return dot(closest,closest)<1
 }
 function boltContact(b,from,to){
  const r=b.torpedo?1.42:.56;
  return contact(from,to,1.78+r,.78+r,1.1+r)
 }
 const dodging=()=>dashReady>=dodgeCooldown-dodgeTime-.09;
 function opponents(dt,previous){
  rocks=rocks.filter(o=>{
   o.age+=dt;o.hit=max(0,o.hit-dt);o.angle+=o.spin*dt;
   if(o.enemy)fight(o,dt);
   const old=o.p;
   o.p=add(o.p,o.v,dt);
   const delta=sub(o.p,pos),d=len(delta);
   let gone=d>660||o.age>(o.boss?145:o.enemy?37:32);
   if(d<o.r+7){
    const r=o.r*(o.enemy?.8:rockRadii[o.tile]);
    if(contact(sub(old,previous),delta,r+1.85,r*(o.enemy?.46:1)+.8,r*.84+1)){
     hurt(o.damage,o.enemy?tr('Таран','Ship collision'):tr('Столкновение с ','Impact with ')+o.id,false,false,soundSide(o.p),'impact');
     if(hp){burst(o.p,o.enemy?red:gold,o.r,true);explosionSound(o)}
     gone=true
    }
   }
   if(!gone&&land.some(a=>!a.mark&&abs(a.distance-d)<a.radius+o.r+4&&len(sub(o.p,a.p))<a.radius+o.r*.46)){
    burst(o.p,gold,o.r,true);if(d<275)explosionSound(o);gone=true
   }
   if(gone&&o.boss)scheduleBoss();
   return !gone
  });
  bolts=bolts.filter(b=>{
   const old=b.p;
   b.age+=dt;b.p=add(b.p,b.v,dt);
   const delta=sub(b.p,pos),d=len(delta);
   if(d<10&&!dodging()&&boltContact(b,sub(old,previous),delta)){
    const cause=b.torpedo?tr('Попадание торпеды','Torpedo hit'):tr('Вражеский огонь','Enemy fire');
    hurt(b.damage,cause,false,false,soundSide(b.p),b.rapidRound?'rapid':'bolt');
    return false
   }
   if(!b.passed&&d<24&&dot(delta,forward)<0){
    b.passed=true;if(nearMiss<=0){fx('miss',soundSide(b.p));nearMiss=.4}
   }
   if(sos?.active&&b.victim===sos&&len(sub(b.p,sos.p))<sos.r){
    if(!shield&&sos.immune<=0){
     sos.integrity-=15;sos.immune=.82;burst(b.p,red,4);fx('hit');
     if(sos.integrity<=0)finishRescue(false)
    }
    return false
   }
   return b.age<5.4&&!blocked(b.p,0)
  })
 }
 function step(dt){
  time+=dt;delay=max(-.01,delay-dt);superDelay-=dt;immune-=dt;rapid=max(0,rapid-dt);
  recoil=max(0,recoil-dt);flash=max(0,flash-dt*1.45);
  if(news&&(news.t-=dt)<=0)news=null;
  if(beam&&(beam.t-=dt)<=0)beam=null;
  if(allyBeam&&(allyBeam.t-=dt)<=0)allyBeam=null;
  if(superBeam&&(superBeam.t-=dt)<=0)superBeam=null;
  const previous=pos;
  if(shieldReady>0||dashReady>0){
   shield=max(0,shield-dt);shieldReady=max(0,shieldReady-dt);
   dashReady=max(0,dashReady-dt);hud()
  }
  shieldHit=max(0,shieldHit-dt);nearMiss-=dt;
  steer(dt);hazards(dt,previous);
  if(!hp)return;
  if(!warp){rescue(dt);encounters(dt);opponents(dt,previous);if(hp)salvage(dt)}
  flashes=flashes.filter(o=>(o.age+=dt)<o.duration);
  sparks=sparks.filter(o=>{o.p=add(o.p,o.v,dt);return (o.t-=dt)>0});
  popups=popups.filter(o=>(o.age+=dt)<.85);
  for(let i=0;i<dust.length;i++){
   const d=sub(dust[i],pos);
   if(dot(d,forward)<-10||len(d)>740)dust[i]=position(rand(280,540),rand(-430,430),rand(-380,380))
  }
 }
 function loop(ms){
  if(state!=='run')return;
  const elapsed=last?(ms-last)/1000:1/60;
  if(last&&elapsed<(touch?.014:.006)){frame=requestAnimationFrame(loop);return}
  last=ms;
  let dt=min(.09,elapsed);
  while(dt>0&&hp>0){
   const substep=min(dt,1/90);step(substep);dt-=substep;
   if((queued||mouseFire||shotId!==null)&&delay<=0&&hp>0&&!warp){
    gather();shoot();queued=false
   }
  }
  if(time>4.5&&!guide.hidden)guide.hidden=true;
  if(hp<=0){lost();return}
  render();hum();
  frame=requestAnimationFrame(loop)
 }
 // Ship loss is drawn in camera space: expanding plasma, two shock fronts,
 // incandescent particles and larger spinning fragments of the hull.
 function lost(){
  releaseMouse();clearInput();state='dying';dialog.classList.add('fc-dying');
  bar.hidden=aux.hidden=guide.hidden=true;flashes=[];sparks=[];beam=superBeam=null;
  const at=performance.now(),pieces=Array.from({length:touch?89:148},(_,i)=>{
   const angle=rand(0,TAU),v=rand(.45,2.3),plate=i%7===0;
   return {x:cos(angle)*v,y:sin(angle)*v*.71,angle,spin:rand(-8,8),plate,
    size:plate?rand(.018,.059):rand(.003,.011),life:rand(.59,2.15),tint:i%4===0?cyan:i%3?gold:white}
  });
  function wreck(ms){
   if(state!=='dying')return;
   const t=max(0,(ms-at)/1000);
   if(t>=2.1){dialog.classList.remove('fc-dying');menu(true);return}
   render();c.save();c.translate(cx,shipY);
   const u=reduced?.32:t,f=clamp((2.1-t)/.75,0,1),r=shipW;
   c.globalAlpha=f;
   glow(0,0,r*2.9,'#1f5bff',.78*exp(-u*1.7));
   glow(0,0,r*(1+u),'#ff600c',.95*exp(-u*2));
   for(const p of pieces){
    const fade=f*clamp(1-u/p.life,0,1);if(!fade)continue;
    const dist=r*(.085+u*1.2),x=p.x*dist,y=p.y*dist,s=p.size*r;
    c.save();c.globalAlpha=fade;c.translate(x,y);
    if(p.plate){
     c.rotate(p.angle+u*p.spin);
     poly('#27394f',-s,-s*.29,s,-s*.7,.37*s,s*.66);
     line(-s,-s*.29,s,-s*.7,p.tint,1.45)
    }else{
     line(0,0,-p.x*s*6,-p.y*s*6,p.tint,max(.7,s*.83));
     glow(0,0,s*7,p.tint,.9)
    }
    c.restore()
   }
   if(!reduced)for(const lag of [0,.135]){
    const age=u-lag;if(age<0||age>1.27)continue;
    const radius=r*(.08+1.96*sqrt(age)),alpha=(1-age/1.27)**2;
    c.save();c.rotate(lag?.12:-.12);c.scale(1,lag?.46:.27);
    c.globalAlpha=alpha;circle(0,0,radius,'#80dfff66',10);
    circle(0,0,radius,lag?gold:'#d1f8ff',2.4);c.restore()
   }
   glow(0,0,r*2.1,'#ff9323',exp(-u*2.6));
   glow(0,0,r*3.55,'#89cdff',exp(-u*3.1),r*.055);
   glow(0,0,r*.94,white,1.5*exp(-u*4));
   c.restore();frame=requestAnimationFrame(wreck)
  }
  frame=requestAnimationFrame(wreck)
 }
 const halos=new Map();
 function glow(x,y,r,color,opacity=1,ry=r){
  if(r<=0||ry<=0||opacity<=0)return;
  if(!halos.has(color)){
   const el=document.createElement('canvas');el.width=el.height=160;
   const dc=el.getContext('2d'),g=dc.createRadialGradient(80,80,0,80,80,80);
   for(const [u,a] of [[0,'ff'],[.09,'ce'],[.28,'66'],[.6,'1a'],[1,'00']])g.addColorStop(u,color+a);
   dc.fillStyle=g;dc.fillRect(0,0,160,160);halos.set(color,el)
  }
  c.save();c.globalCompositeOperation='lighter';c.globalAlpha*=opacity;c.drawImage(halos.get(color),x-r,y-ry,r*2,ry*2);c.restore()
 }
 function line(x,y,X,Y,color,width=1){
  c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.lineWidth=width;c.strokeStyle=color;c.stroke()
 }
 function circle(x,y,r,color,width=1,a=0,b=TAU){
  c.beginPath();c.arc(x,y,r,a,b);c.lineWidth=width;c.strokeStyle=color;c.stroke()
 }
 function label(text,x,y,color,size=12){
  c.save();c.textAlign='center';c.font='600 '+size+'px ui-monospace,Consolas,monospace';
  c.fillStyle=color;c.shadowColor='#030710';c.shadowBlur=5;c.fillText(text,x,y);c.restore()
 }
 function scenery({x,y,r,o}){
  c.save();c.globalAlpha=clamp((1170-o.distance)/370,0,1);
  if(o.sun){
   glow(x,y,5*r,'#ff7021',.62);glow(x,y,2.4*r,'#ff972f',.88);
   glow(x,y,6*r,'#ffb251',.62,.055*r);
   const a=r*448/274;c.drawImage(art.sun,x-a,y-a,2*a,2*a)
  }else if(o.mark){
   const s=min(46,r);
   glow(x,y,s*3,gold,.8);circle(x,y,s,gold,1.2);
   glow(x,y,s,white,.78);
   if(s>5)label(o.name,x,y+s+15,gold,11)
  }else if(o.station){
   c.translate(x,y);c.rotate(-.27);glow(0,0,2*r,'#7b89ff',.5);let plate=o.pic;
   for(const level of o.levels||[]){if(level.width<r*2*ratio)break;plate=level}
   c.drawImage(plate,-r,-r*.567,r*2,r*1.134);
   for(const side of [-1,1])glow(side*r*.94,0,min(19,r*.27),side<0?gold:cyan,.76)
  }else{
   // Include the apparent curvature when the camera is close to the surface.
   const near=clamp(1.65-o.distance/o.radius,0,1);
   const a=r*(336/148)*(1+.36*near*near);c.drawImage(o.pic,x-a,y-a,2*a,2*a)
  }
  c.restore()
 }
 function poly(fill,...coords){
  c.beginPath();
  for(let i=0;i<coords.length;i+=2)c.lineTo(coords[i],coords[i+1]);
  c.closePath();c.fillStyle=fill;c.fill();c.strokeStyle='#080f1d';c.lineWidth=.7;c.stroke()
 }
 // The visible fuselage is mirrored about its spine. Recessed engines,
 // sloped wing panels and edge lights keep the black surfaces readable.
 function player(){
  const approach=clamp(intro*2.9,0,1),lift=approach**2*(h-shipY+shipW);
  // Coasting leaves only the pilot light. Long plumes follow actual speed
  // so they taper off smoothly when thrust is released, including on touch.
  const throttle=warp?1:min(1,pace/speed),burn=warp?1:clamp((pace/speed-1)/(maxThrust-1),0,1);
  c.save();c.translate(cx,shipY+lift+(reduced?0:sin(time*2)*1.5+recoil*(touch?29:18)));
  c.scale(shipW/200,shipW/200);c.rotate(bank*.48);
  c.transform(1,0,-bank*.18,1-bob*.2,0,0);
  glow(0,4,126,'#91b6e4',.22,47);
  if(dash&&!reduced){
   const d=sin(PI*dash/dodgeTime);
   for(const y of [-8,6,19]){
    const x=-dashSide*(y+57);
    glow(x,y,120*d,cyan,d*.76,6);line(x,y,x-dashSide*102*d,y,'#92f4ff7d',1.8)
   }
  }
  if(shield){
   c.save();c.scale(1,.63);
   const hit=shieldHit/.28,fade=min(1,shield*4);
   const skin=c.createRadialGradient(0,0,49,0,0,118);
   skin.addColorStop(0,'#38dcff07');skin.addColorStop(.83,'#4fecff32');skin.addColorStop(1,'#61edffad');
   c.globalAlpha=fade;c.fillStyle=skin;circle(0,0,118,cyan,1.45+hit*5);c.fill();
   for(let i=0;i<12;i++){
    const a=i*TAU/12+(reduced?0:time*.45);
    circle(0,0,113,'#b4faff89',1.8,a,a+.33)
   }
   glow(0,-86,134,cyan,.53+hit,58);c.restore()
  }else if(armor>0){
   glow(0,3,126,cyan,.29,48);
   c.save();c.scale(1,.48);circle(0,0,106,'#79e3ff60',1.4,.28,2.86);c.restore()
  }
  for(const side of [-1,1]){
   c.save();c.scale(side,1);
   const lit=side<0;
   poly('#05070b',3,-39,28,-22,98,11,99,18,89,23,47,18,38,25,8,21);
   poly(lit?'#242e3e':'#161e29',12,-37,94,10,70,11,18,-8);
   line(15,-35,92,9,lit?'#a0abbe':'#626e83',1.1);
   poly('#0a0e14',25,-23,89,10,74,9,46,-2);
   poly('#161c25',33,-10,95,15,86,19,42,13);
   poly('#06090e',51,-2,72,6,83,17,49,11);
   for(let j=0;j<4;j++)line(58+j*6,6+j*1.6,61+j*6,11+j*1.4,'#374150',.74);
   line(63,16,85,19,'#566073',.75);
   poly('#0b1019',83,12,92,-12,97,-10,99,14,94,19);
   poly('#344352',91,-10,94,-12,92,12,86,14);
   line(95,-10,95,-15,'#8f9fb1',1.6);
   line(96,8,95,14,'#ffd28e',1.35);glow(95,14,8,'#ff9030',.86);
   poly('#05080d',25,5,41,-32,49,-37,47,15);
   poly(lit?'#263242':'#1c222c',32,5,45,-34,48,-36,42,4);
   line(29,-1,42,-32,'#8d98a9',.98);line(44,-27,47,-29,'#c9b487',1.1);
   poly('#080b12',10,-30,29,-11,45,10,42,21,15,23,9,4);
   poly(lit?'#2c3544':'#202833',12,-30,32,-9,42,9,22,4);
   poly('#0c1017',12,-24,22,-4,18,14,8,4);
   for(let j=0;j<4;j++)line(21+j*1.8,-9+j*3,28+j*2,-8+j*3,'#090d13',1.45);
   line(22,5,40,9,'#75808d',.78);
   poly('#03050a',17,9,42,11,40,21,18,21);
   for(let j=0;j<6;j++)line(20+j*3.5,10,20+j*3.5,14,'#41444b',1);
   const ripple=reduced?0:sin(time*33+side)*throttle*(3+burn*6);
   const stream=6+36*throttle+78*burn+ripple+approach*19;
   c.save();c.globalAlpha=.16+.84*throttle;
   glow(29,20+stream*.19,18+burn*9,'#ff6513',.96,stream);
   glow(29,18,34+burn*14,'#ff9f25',.84,10+throttle*5);
   c.globalCompositeOperation='lighter';
   const plume=c.createLinearGradient(0,15,0,17+stream);
   for(const [a,s] of [[0,'#ffffff'],[.14,'#ffed99'],[.42,'#ff9015a0'],[1,'#fd460000']])plume.addColorStop(a,s);
   c.fillStyle=plume;c.beginPath();c.moveTo(19,16);c.lineTo(39,16);
   c.bezierCurveTo(36+7*burn,16+stream*.16,34,16+stream*.33,29,17+stream);
   c.bezierCurveTo(24,16+stream*.33,22-7*burn,16+stream*.16,19,16);c.fill();
   for(let j=0;j<4;j++)glow(29,19+j*stream*.15,6+burn*3-j,'#ffb45a',.72-j*.14,stream*.17);
   line(20,16,38,16,gold,5);line(21,16,37,16,white,2.4);
   glow(29,19,13,'#ffdf80',1,5+throttle*13);
   if(burn){
    glow(29,17,51,'#ffda80',burn*.91,3);
    glow(29,37,10,'#bcdcff',burn,stream*.5);
    glow(95,18,5,'#ff9b27',burn,19)
   }
   c.restore();c.restore()
  }
  poly('#080b11',0,-55,14,-22,17,13,0,27,-17,13,-14,-22);
  poly('#293343',0,-55,0,21,-16,9,-10,-24);
  poly('#151b25',0,-55,10,-24,16,9,0,21);
  poly('#07090d',0,-43,8,-23,8,-10,0,-4,-8,-10,-8,-23);
  poly('#435869',0,-41,0,-16,-7,-12,-6,-23);
  line(-7,-12,-5,-25,'#a6b9c7',.8);line(0,-4,0,5,'#8793a0',.8);
  poly('#080c13',-14,5,14,5,12,17,0,23,-12,17);
  for(let i=0;i<4;i++)line(-9+i*1.6,9+i*3,9-i*1.6,9+i*3,'#414b56',1);
  line(-3,19,3,19,'#ffca79',1.45);glow(0,19,9,'#ff8426',.85,4);
  if(superBeam)glow(0,-18,70,white,superBeam.t*3);
  c.restore()
 }
 // Front profiles. Cockpit glass, frontal intakes and muzzle lights face the camera.
 function craft(o){
  const titan=o.boss,ally=o.sos,bomber=o.type===5,striker=o.type===4;
  const tint=ally?mint:titan?'#ff3450':bomber?'#ff9e28':striker?'#ec6bff':'#ff482c';
  const charge=ally?0:clamp(1-(o.cool??1)/.62,0,1);
  const spin=reduced?0:time*.85,light=.84+.12*sin(spin*6);
  const dark='#0a0e1a',rim='#c8d4eb';
  const plate=c.createLinearGradient(0,-37,0,32);
  plate.addColorStop(0,ally?'#e3fbff':bomber?'#f8d898':striker?'#d5c7ff':'#c0cee3');
  plate.addColorStop(.46,ally?'#82aeb4':bomber?'#957854':striker?'#755da0':titan?'#796179':'#697a96');
  plate.addColorStop(.52,ally?'#425e70':bomber?'#634936':striker?'#382b55':titan?'#452736':'#303a50');
  plate.addColorStop(1,'#141827');
  function muzzle(x,y,r){
   glow(x,y,r*(2.6+charge*4),tint,light+charge*.45,r*(2+charge*2));
   line(x-r,y,x+r,y,tint,r);
   line(x-r*.62,y,x+r*.62,y,white,r*(.39+.44*charge));
   if(charge)glow(x,y,48,tint,charge,3)
  }
  function core(x,y,r){
   glow(x,y,r*(2.6+2*charge),tint,light+.25+charge);
   glow(x,y,3*r,tint,light+charge,r*.48);
   c.beginPath();c.arc(x,y,r*(.48+.34*charge),0,TAU);
   c.fillStyle=white;c.fill()
  }
  c.rotate(o.roll||0);
  for(const side of [-1,1]){
   c.save();c.scale(side,1);
   if(ally){
    // Rescue shuttle with twin ducted engines and a medical beacon.
    poly(plate,11,-12,52,-5,77,-12,94,-29,89,10,63,23,12,14);
    line(77,-12,92,-27,rim,2);
    poly(dark,38,-6,47,-23,72,-23,82,-6,79,18,67,30,49,30,37,17);
    poly(plate,37,-7,47,-24,71,-24,82,-6,69,-13,48,-13);
    circle(59,4,16,'#588a91',4);circle(59,4,13,mint,3);
    glow(59,4,20,mint,.7);line(51,4,67,4,white,2);
    line(82,-7,89,-14,mint,2.5)
   }else if(titan){
    // Stepped dreadnought. Lit hangars under a pair of tall dorsal fins.
    poly('#231a2a',0,-31,26,-22,47,-21,86,-1,96,18,85,39,55,21,21,29,0,38);
    poly(plate,19,-9,36,-25,48,-53,52,-21,72,-7,90,-4,96,17,54,2);
    poly('#4e2030',27,-5,47,-47,43,-18,44,-5);
    line(35,-21,47,-49,'#ffd49a',1.7);
    poly('#191726',35,4,69,6,91,15,85,33,52,18,32,20);
    poly(plate,12,-15,45,-15,94,3,97,14,64,3,30,-1);
    line(42,-15,92,3,rim,1.4);
    line(51,-6,90,7,'#ffb55b',1.6);
    for(let j=0;j<6;j++){
     const x=46+7*j,y=7+j*2;
     line(x,y,x+4,y+1,j%2?gold:tint,2.4);
     line(x,y+4,x+1,y+7,'#736078',1.4)
    }
    poly(plate,18,14,54,19,91,32,85,40,52,26,28,32);
    line(56,24,84,35,tint,2);
    for(const x of [37,69]){
     const y=x===37?1:12;
     circle(x,y,8,plate,3);circle(x,y,4,dark,7);muzzle(x,y,5)
    }
   }else if(bomber){
    // Reinforced launch pods, heavy vanes and recessed torpedo tubes.
    poly('#342a29',7,-7,49,-16,76,-9,92,-18,96,6,78,23,20,12);
    poly(plate,62,-4,92,-21,94,1,79,8);
    poly('#413024',36,-18,68,-45,72,-43,72,-17);
    line(49,-27,68,-44,'#ecc887',1.5);
    line(90,-15,91,-2,gold,3);
    poly(dark,25,-14,36,-28,70,-28,81,-10,81,25,69,38,36,38,25,26);
    poly(plate,23,-6,25,-22,35,-32,70,-32,82,-22,83,-6,67,-14,39,-14);
    line(36,-30,69,-30,'#ffde96',2);
    for(let i=0;i<4;i++)line(43+i*7,-26,41+i*7,-20,dark,3);
    poly(plate,28,18,44,27,65,27,79,17,77,30,69,39,37,39,28,29);
    circle(53,7,22,'#796656',3);circle(53,7,17,tint,3);
    circle(53,7,11,'#423335',5);
    for(let j=0;j<3;j++){
     const a=TAU*j/3;
     circle(53,7,19,dark,7,a,a+.3)
    }
    core(53,7,8);
    line(45,32,61,32,gold,2);
    line(74,-18,81,-14,'#ffd9a5',2);
    line(71,30,74,27,'#9a6e47',1.8)
   }else if(striker){
    // Split scissor wings. The outer two cannons flank a third under the bridge.
    for(const dir of [-1,1]){
     c.save();c.scale(1,dir);
     poly('#3c3054',15,3,53,8,88,34,96,48,52,39,19,17);
     poly(plate,27,7,57,8,94,46,56,31);
     line(58,10,92,44,rim,1.5);
     line(59,28,84,39,tint,3);
     line(44,23,53,25,'#a393c8',1.25);
     poly('#433056',48,9,78,3,66,18,54,22);
     c.restore()
    }
    poly(plate,18,-10,55,-13,83,-5,75,9,46,15,18,9);
    poly(dark,40,-2,62,-7,79,-4,71,6,56,7);
    muzzle(63,0,7)
   }else{
    // Light interceptor. Long crescent blades around a narrow, pointed nose.
    poly('#151c2c',10,4,51,-4,78,-24,94,-51,90,-8,59,16,25,19);
    poly(plate,12,3,52,-10,94,-51,79,-11,48,6,22,10);
    line(55,-12,93,-50,rim,2);
    for(let j=0;j<3;j++)line(30+j*6,-1,33+j*6,-5,dark,2);
    poly('#97312a',61,1,87,-33,80,-10);
    line(36,9,80,-7,tint,3);
    poly(plate,21,9,56,11,34,17,22,31);
    muzzle(49,4,6)
   }
   c.restore()
  }
  if(ally){
   poly(plate,-32,13,-26,-21,-14,-32,14,-32,26,-21,32,13,17,28,-17,28);
   poly(dark,-24,-10,-14,-25,14,-25,24,-10,16,-4,-16,-4);
   line(-16,-10,16,-10,mint,3);
   line(-10,11,10,11,white,7);line(0,1,0,21,white,7);glow(0,11,26,mint,light)
  }else if(titan){
   poly(plate,-35,-9,-17,-29,0,-50,17,-29,35,-9,29,19,0,42,-29,19);
   poly('#571829',-12,-23,0,-45,12,-23,0,19);
   circle(0,1,19,dark,16);circle(0,1,22,'#ac7c66',2);
   for(let i=0;i<3;i++){
    const a=spin+i*TAU/3;
    circle(0,1,18,tint,3.8,a,a+1.65);
    circle(0,1,13,gold,2,-a,1.2-a)
   }
   glow(0,1,38,tint,light+.36);core(0,1,10)
  }else if(bomber){
   poly(plate,-32,0,-30,-21,-17,-37,17,-37,30,-21,32,0,18,23,-18,23);
   poly(dark,-27,-13,-14,-27,14,-27,27,-13,12,-6,-12,-6);
   line(-18,-15,18,-15,tint,4);glow(0,-14,32,tint,.83,11);
   poly('#392e2b',-23,-6,0,1,23,-6,14,22,-14,22);
   for(let j=0;j<3;j++)line(-14+j,4+j*5,14-j,4+j*5,dark,2.8)
  }else if(striker){
   poly(plate,-42,-4,-23,-23,23,-23,42,-4,19,19,0,27,-19,19);
   poly(dark,-33,-5,-20,-17,20,-17,33,-5,0,3);
   line(-23,-7,23,-7,tint,3.2);glow(0,-7,37,tint,.8,11);
   circle(0,13,7,dark,7);muzzle(0,13,6)
  }else{
   poly(plate,-27,8,-14,-19,0,-34,14,-19,27,8,0,37);
   poly(dark,-21,0,-8,-16,8,-16,21,0,0,10);
   for(const s of [-1,1])line(17*s,-3,0,4,tint,4);
   poly('#30384a',-11,10,0,15,11,10,0,34);
   glow(0,2,26,tint,light,13)
  }
 }
 // Bake incandescent, branching fissures into the alpha of each rock tile.
 const molten=[];
 function lava(tile){
  if(molten[tile])return molten[tile];
  const el=document.createElement('canvas');el.width=el.height=256;
  const ctx=el.getContext('2d');
  ctx.drawImage(art.rocks,tile%4*256,floor(tile/4)*256,256,256,0,0,256,256);
  ctx.globalCompositeOperation='source-atop';ctx.lineCap=ctx.lineJoin='round';
  const cracks=new Path2D();
  function fault(x,y,angle,n){
   cracks.moveTo(x,y);
   for(let j=0;j<n;j++){
    const a=angle+rand(-.76,.76),r=rand(5,15);
    x+=r*cos(a);y+=r*sin(a);cracks.lineTo(x,y);
    if(n>5&&j%4===1){fault(x,y,a+(j%2?1:-1),4);cracks.moveTo(x,y)}
   }
  }
  for(let i=0;i<5;i++)fault(134,126,TAU*i/5+rand(-.36,.36),12);
  for(const [width,tint] of [[24,'#ff300044'],[10,'#ff400078'],[4,'#ff681dcc'],[1.25,'#fff393']]){
   ctx.lineWidth=width;ctx.strokeStyle=tint;ctx.stroke(cracks)
  }
  molten[tile]=el;return el
 }
 function drawRock(a){
  const {x,y,o,r}=a;
  if(r<.25)return;
  c.save();c.translate(x,y);c.globalAlpha=clamp((630-a.z)/150,.025,1);
  if(o.enemy||o.sos){c.scale(r/92,r/92);craft(o)}
  else{
   const t=o.tile;
   c.rotate(o.angle);
   if(o.heavy){
    glow(0,0,r*1.92,'#ff420c',.71);
    c.drawImage(lava(t),-r,-r,r*2,r*2);
    glow(0,0,r*.47,'#ff7218',.67+.16*sin(time*8))
   }else c.drawImage(art.rocks,t%4*256,floor(t/4)*256,256,256,-r,-r,r*2,r*2)
  }
  c.restore();if(o.hit>0)glow(x,y,r*1.6,white,o.hit*8)
 }
 function magnetTrail(o){
  const m=o.locked,t=clamp((o.age-m.start-m.hold)/m.travel,0,1);
  const u=t*t*(3-2*t),x=m.x*w*(1-u)+cx*u,y=m.y*h*(1-u)+shipY*u;
  const showing=m.hold&&t===0;
  cargo({x,y,r:15,o},showing);
  if(showing&&o.age>.15){
   const [name,tint]=pickups[o.kind];
   label(name,x,y+28,tint,11)
  }
 }
 function cargo(a,showing=false){
  const {x,y,o}=a,[name,tint]=pickups[o.kind],s=clamp(a.r*.82,7.5,touch?11:13);
  c.save();c.translate(x,y);c.globalAlpha=min(1,o.age*5);
  if(o.locked&&!showing){
   const d=hypot(cx-x,shipY-y)||1;
   line(0,0,(x-cx)/d*s*2.3,(y-shipY)/d*s*2.3,tint+'88',1.55)
  }
  glow(0,0,s*2.55,tint,.42+sin(time*5)*.08);
  c.scale(s/10,s/10);c.fillStyle='#061528ed';circle(0,0,10,tint,1.15);c.fill();
  if(o.kind==='part'||o.kind==='full'){
   line(-5,0,5,0,tint,3);line(0,-5,0,5,tint,3);
   if(o.kind==='full')circle(0,0,7,tint,1)
  }else if(o.kind==='rapid'){
   for(const dx of [-4,0,4])line(dx-1,4,dx+1,dx?-3:-6,tint,1.9)
  }else if(o.kind==='jump'){
   for(let i of [-3,2]){line(-5,i+2,0,i-2,tint,1.8);line(5,i+2,0,i-2,tint,1.8)}
  }else if(o.kind==='armor')poly(tint,-6,-5,0,-7,6,-5,5,3,0,7,-5,3);
  else poly(white,2,-8,-6,1,0,1,-2,8,6,-2,0,-2);
  c.restore();
  if(o.age>.2&&!o.locked&&a.z<215&&!covered(a)&&hypot(x-cx,y-cy)>(touch?74:60)){
   label(name,x,y-s-6,tint,11)
  }
 }
 function targetMark(a,target){
  const {x,y,r,o}=a;
  const hot=o.enemy||o.incoming,lock=a===target;
  if(r<2||(!lock&&!hot)||covered(a)||a.z<18)return;
  const color=hot?red:cyan,s=max(r*(o.enemy?1.04:.86),13),height=o.enemy?s*.61:s;
  c.save();c.globalAlpha=lock?.69:.38;
  for(let i=0;i<4;i++){
   const u=i*PI/2+PI/4;
   circle(x,y,s,color,1.36,u-.19,u+.19)
  }
  c.globalAlpha=lock?.93:.74;
  const tag=o.heavy?tr('Тяжёлый ','Heavy ')+o.id:o.id;
  const above=y-height-9,nearCenter=abs(x-cx)<59&&abs(above-cy)<30;
  const tagY=nearCenter?cy-32:above;
  const clearHUD=!(sos||boss)||tagY>max(h*.136,h<480?73:91)+45||abs(x-cx)>min(w*.37,164);
  if(clearHUD&&!o.boss&&tagY>60&&tagY<h-10&&(!touch||lock||o.heavy||o.enemy&&r>18))label(tag,x,tagY,hot?'#ffc1a6':white,11);
  if((o.enemy||o.heavy||lock)&&!o.boss){
   const l=clamp(s,17,47);
   line(x-l,y+height+8,x+l,y+height+8,'#172234',3);
   line(x-l,y+height+8,x-l+2*l*o.health/o.life,y+height+8,color,2)
  }
  c.restore()
 }
 function trails(){
  for(const b of bolts){
   const a=project(b.p),v=project(add(b.p,b.v,-.09));
   if(a.z<2||v.z<2)continue;
   const tint=b.torpedo?'#ff9639':'#ff4236';
   line(v.x,v.y,a.x,a.y,tint,clamp(a.k*.85,3,9));glow(a.x,a.y,clamp(a.k*7,12,64),tint,1);
   circle(a.x,a.y,clamp(a.k*(b.torpedo?1.8:.68),2,14),white,2)
  }
  if(beam){
   const {x,y,t}=beam;
   c.save();c.globalAlpha=t/.091;
   for(const side of [-1,1]){
    const dx=cx+side*shipW*.47*cos(bank*.48),dy=shipY+side*shipW*.47*sin(bank*.48)-shipW*.06;
    const start=1-t/.091;
    line(dx+(x-dx)*start,dy+(y-dy)*start,x,y,'#ff85208f',5);
    line(dx+(x-dx)*start,dy+(y-dy)*start,x,y,'#ffedac',1.75);
    glow(dx,dy,23,'#ff921b',.8)
   }
   glow(x,y,28,gold,1);c.restore()
  }
  if(superBeam){
   const {x,y,t}=superBeam,f=t/.37;
   c.save();c.globalAlpha=min(1,2*f);c.globalCompositeOperation='lighter';
   for(const [size,tint] of [[54,'#59adff35'],[25,'#bcfaff99'],[12,white]]){
    line(cx,shipY-.17*shipW,x,y,tint,size*f)
   }
   glow(x,y,220,white,f);glow(x,y,w*.63,white,f,12*f);
   circle(x,y,max(2,178*(1-f)),white,3*f);c.restore()
  }
  for(const o of flashes){
   const {x,y,z,k}=project(o.p);if(z<2)continue;
   const t=o.age/o.duration,r=min(410,k*o.scale*(1+2*t));
   glow(x,y,r,o.tint,(1-t)*.97);
   if(o.blast){
    o.radius=clamp(o.scale*k*3.1,45,o.scale>25?325:198);
    if(art.blast)art.blast(c,x,y,t,o);
    else circle(x,y,r*.71,o.tint,1.5)
   }
  }
  for(const s of sparks){
   const a=project(s.p),b=project(add(s.p,s.v,-.043));if(a.z<3||b.z<3)continue;
   c.globalAlpha=min(1,s.t*2);line(a.x,a.y,b.x,b.y,s.tint,clamp(a.k*.34,.8,3));c.globalAlpha=1
  }
 }
 // Warn only for bolts that are on course to hit. A successful manoeuvre
 // clears the warning as soon as the new path takes the ship out of danger.
 function incoming(){
  if(shield||dodging()||!bolts.length)return;
  let soon=Infinity;
  const velocity=mul(forward,pace);
  for(const b of bolts){
   if(b.passed||b.victim)continue;
   const delta=sub(b.p,pos),v=sub(b.v,velocity),t=-dot(delta,v)/(dot(v,v)||1);
   if(t<0||t>.94||t>=soon)continue;
   // Use the same swept volume as the damage test.
   if(boltContact(b,delta,add(delta,v,t+.05)))soon=t
  }
  if(soon===Infinity)return;
  const tint=soon<.48?'#ff6553':'#ffbb68',size=33+soon*10;
  for(const side of [-1,1]){
   const x=cx+side*size;
   line(x,cy,x-side*6,cy-7,tint,2.5);line(x,cy,x-side*6,cy+7,tint,2.5)
  }
 }
 function hologram(x,y,r,color,opacity){
  c.save();
  c.globalAlpha=opacity;
  c.fillStyle=color+'0c';
  c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
  circle(x,y,r,color+'55',1);
  circle(x,y,r-5,color+'37',1);
  for(let i=0;i<4;i++){
   const a=i*PI/2+PI/4;
   const C=cos(a),S=sin(a);
   circle(x,y,r+3,color,2,a-.19,a+.19);
   line(x+C*(r+3),y+S*(r+3),x+C*(r+9),y+S*(r+9),color,1.5)
  }
  c.restore()
 }
 // Keep the flight axis clear. Stack alerts in the existing status area,
 // or use a single strip on short landscape screens.
 function alertPanel(y,width,height){
  const half=min(width,w-24)/2,top=y-height/2;
  c.save();
  const glass=c.createLinearGradient(0,top,0,top+height);
  glass.addColorStop(0,'#fa41413b');
  glass.addColorStop(.35,'#29091890');
  glass.addColorStop(1,'#530d2059');
  c.fillStyle=glass;c.fillRect(cx-half,top,half*2,height);
  c.fillStyle='#ff988710';
  for(let i=2;i<height;i+=4)c.fillRect(cx-half,top+i,half*2,1);
  for(const side of [-1,1]){
   const x=cx+side*half;
   line(x,top+6,x,top+height-6,'#ff93847a',1);
   for(const edge of [top,top+height]){
    line(cx,edge,x-side*6,edge,'#ff88733d',1);
    line(x-side*6,edge,x-side*21,edge,'#ff9884',1.6);
    line(x-side*6,edge,x,edge+(edge===top?6:-6),'#ff9884',1.6)
   }
  }
  c.restore()
 }
 function dangerHUD(anchor){
  const burning=heatZone>=2,penalized=time<penaltyUntil;
  if(!burning&&!penalized)return;
  const small=h<500;
  const amount=penaltyRun?'  −'+penaltyRun:'';
  const loss=tr('ОГОНЬ ПО СВОИМ','FRIENDLY FIRE')+amount;
  const seconds=(Math.ceil((ignitionTime-ignition)*10)/10).toFixed(1).replace('.',tr(',','.'));
  const countdown=shield?tr('Щит активен','Shield active'):seconds+tr(' с',' s');
  let title=tr('ОПАСНОСТЬ ВОЗГОРАНИЯ','IGNITION WARNING');
  let action=tr('Развернитесь и уходите','Turn away from the Sun');
  if(heatZone===3)action=shield?countdown:tr('Уходите! До взрыва ','Escape! Ignition in ')+countdown;
  let height=burning?48:34;
  if(burning&&penalized)height+=24;
  if(small)height=30;
  const y=max(anchor,56+height/2);
  const width=small&&burning&&penalized?min(w-24,520):320;
  alertPanel(y,width,height);
  if(small){
   if(heatZone===3)title+= '  '+countdown;
   const text=burning&&penalized?title+'   /   '+loss:burning?title:loss;
   const font=clamp((width-22)/(.64*text.length),10,14);
   label(text,cx,y+5,'#ffafa2',font)
  }else{
   const start=y-height/2;
   if(burning){
    label(title,cx,start+19,'#ffac9b',16);
    label(action,cx,start+37,white,13)
   }
   if(penalized)label(loss,cx,burning?start+61:y+6,'#ffab97',17)
  }
  if(heatZone===3){
   const half=min(width/2-12,w/2-22),bar=y+height/2-2;
   line(cx-half,bar,cx+half,bar,'#ff796535',2);
   line(cx-half,bar,cx-half+2*half*ignition/ignitionTime,bar,'#ff6654',2)
  }
 }
 function display(){
  const target=pick(),tint=target?(friendly(target)?red:gold):cyan;
  for(const a of drawList)if(a.o.health)targetMark(a,target);
  const [ax,ay]=sight();
  if(mouseMode==='fallback'){
   const r=aimRadius(),turning=mouse&&hypot(mouse[0]-cx,mouse[1]-cy)>r;
   hologram(cx,cy,r,cyan,turning?1:.6);
   circle(cx,cy,1.4,cyan,1)
  }
  if(touch&&!mouse&&target&&!friendly(target))circle(target.x,target.y,3,gold,2);
  circle(ax,ay,1.7,tint,1.6);
  for(let i=0;i<4;i++){
   const t=i*PI/2,r=13+recoil*38;
   circle(ax,ay,r,tint,1.25,t-.43,t+.43);
   line(ax+(r+3)*cos(t),ay+(r+3)*sin(t),ax+(r+8)*cos(t),ay+(r+8)*sin(t),tint,1.4)
  }
  if(rapid>0)circle(ax,ay,26,gold,2,-PI/2,-PI/2+TAU*rapid/rapidDuration);
  incoming();
  for(const p of popups){
   c.globalAlpha=clamp((.85-p.age)*3,0,1);label(p.text,p.x,p.y-28-p.age*54,gold,16);c.globalAlpha=1
  }
  const top=max(h*.136,h<480?73:91),half=min(w*.27,146);
  const linking=inRange();
  if(boss||sos){
   const text=boss?boss.id+'  '+boss.health+' / '+boss.life:
    sos.active?tr('Ремонт · ','Repair · ')+Math.ceil(repairTime-sos.progress)+tr(' с   Союзник ',' s   Ally ')+Math.ceil(sos.integrity)+'%':
    tr('SOS · До зоны помощи ','SOS · To rescue range ')+Math.ceil(len(sub(sos.p,pos))-linkRange);
   if(!linking){
    label(text,cx,top,boss?white:mint,12);
    const f=boss?boss.health/boss.life:sos.active?sos.progress/repairTime:1-(len(sub(sos.p,pos))-linkRange)/(310-linkRange);
    line(cx-half,top+10,cx+half,top+10,'#233044',5);
    line(cx-half,top+10,cx+half*(2*clamp(f,0,1)-1),top+10,boss?red:mint,3)
   }
   const p=project((boss||sos).p);
   if(sos&&p.z>8&&p.x>20&&p.x<w-20&&p.y>40&&p.y<h-40){
    const r=touch?p.k*sos.r+7:clamp(p.k*sos.r+7,17,85);
    if(!touch){
     const underFire=sos.active&&sos.immune>.4;
     const color=shield&&sos.active?cyan:underFire?red:mint;
     hologram(p.x,p.y,r,color,linking||shield?1:.73);
     if(sos.active)circle(p.x,p.y,r+6,mint,2,-PI/2,-PI/2+TAU*sos.progress/repairTime);
     else label(linking?tr('E · НАЖМИТЕ','E · PRESS'):'SOS',p.x,p.y-r-15,mint,linking?15:12)
    }else if(sos.active){
     const underFire=sos.immune>.4;
     circle(p.x,p.y,r,shield?cyan:underFire?red:'#73ffc450',shield||underFire?2:1);
     circle(p.x,p.y,r,mint,2,-PI/2,-PI/2+TAU*sos.progress/repairTime)
    }else{
     circle(p.x,p.y,r,mint,1.4);label('SOS',p.x,p.y-r-6,mint,12)
    }
   }else if(p.z<=8||p.x<=20||p.x>=w-20||p.y<=40||p.y>=h-40){
    const angle=Math.atan2(p.y-cy,p.x-cx);
    c.save();c.translate(cx+cos(angle)*min(w*.4,h*.29),cy+sin(angle)*h*.21);c.rotate(angle);
    poly(boss?red:mint,-6,-6,7,0,-6,6);c.restore()
   }
  }
  const messageY=top+(linking?(touch?53:68):boss||sos?37:7);
  const alertVisible=heatZone>=2||time<penaltyUntil;
  if((heatZone===1||warning)&&heatZone<2){
   const y=messageY;
   const amount=warning?1:heat;
   const tint=warning?'#ff8f7c':gold;
   const alert=warning?tr('Столкновение','Impact ahead'):tr('Нагрев · Солнце рядом','Heat · Sun nearby');
   const offset=alert.length*4.3+14;
   for(let i=0;i<3;i++){
    const filled=warning||heatZone>i,x=cx-offset+i*6;
    line(x,y,x,y-5-3*i,filled?tint:'#9c98a888',3)
   }
   glow(cx-offset+7,y-4,12+amount*18,tint,.62+amount*.38);
   label(alert,cx+9,y,tint,13)
  }else if(news&&!alertVisible)label(news.text,cx,messageY,news.color,13);
  if(flash>0||heat>0){
   c.globalAlpha=min(.76,flash*(reduced?.36:1)+heat*.53);
   c.fillStyle=damageShade;c.fillRect(0,0,w,h);c.globalAlpha=1
  }
  if(alertVisible){
   let anchor=messageY;
   if(h>=500&&(boss||sos))anchor+=heatZone>=2&&time<penaltyUntil?20:10;
   if((heatZone===1||warning)&&heatZone<2)anchor+=31;
   dangerHUD(anchor)
  }
 }
 function tunnel(t){
  if(reduced)return;
  const power=sin(PI*t)**2,extent=hypot(w,h);
  c.save();c.globalAlpha=power;
  for(let i=0;i<125;i++){
   const a=i*2.4,d=((i*.137+t*1.7)%1)**2,dx=cos(a)*extent,dy=sin(a)*extent;
   line(cx+dx*d,cy+dy*d,cx+dx*(d+.32)*1.2,cy+dy*(d+.32)*1.2,i%3?'#a3d9ffa6':white,1+d*5)
  }
  glow(cx,cy,extent,'#79d2ff',power);glow(cx,cy,extent*.54,white,power**6);
  c.restore()
 }
 function render(){
  background();
  // Project each dust trail back along the flight axis. Length increases
  // with speed and parallax, leaving the central sight clear.
  const burn=reduced||warp?0:clamp((pace/speed-1)/(maxThrust-1),0,1);
  for(const d of dust){
   const {x,y,z,k}=project(d);
   if(z<4||x<0||x>w||y<0||y>h)continue;
   const head=min(.12,min(1.6,pace*.042)/z),width=clamp(k*.34,.68,1.6);
   if(burn>0){
    const t=min(.26,head+burn*32/z);
    c.globalAlpha=burn;
    line(x,y,x+(cx-x)*t,y+(cy-y)*t,'#89ccff55',width);
    line(x,y,x+(cx-x)*t*.55,y+(cy-y)*t*.55,'#a8e3ff88',width);
    c.globalAlpha=1
   }
   line(x,y,x+(cx-x)*head,y+(cy-y)*head,'#d0edffbd',width)
  }
  gather();
  if(escort&&!warp){
   const a=project(escort.p);
   drawRock({...a,o:escort,r:a.k*escort.r});
   if(allyBeam){
    const b=project(allyBeam.p);
    if(b.z>1){
     line(a.x,a.y,b.x,b.y,'#57ffc14f',5);
     line(a.x,a.y,b.x,b.y,mint,1.4);glow(a.x,a.y,17,mint,.8)
    }
   }
   label(tr('Напарник ','Wingman ')+Math.ceil(escort.remaining)+tr(' с',' s'),a.x,a.y-a.k*escort.r*.65-7,mint,11)
  }
  if(departure){
   const a=project(departure.p);
   if(a.z>1){
    const r=a.k*departure.r;
    glow(a.x,a.y,4*r,mint,.63);
    drawRock({...a,o:departure,r})
   }
  }
  for(const a of drawList){
   if(a.o.radius)scenery(a);else if(a.o.kind)cargo(a);else drawRock(a)
  }
  trails();c.fillStyle=shade;c.fillRect(0,0,w,h);
  if(intro){
   // The still-visible map lies behind the transparent cockpit during launch.
   const fade=clamp((.69-intro)/.21,0,1);
   sky.style.opacity=fade;
   c.save();c.globalCompositeOperation='destination-out';c.globalAlpha=1-fade;
   c.fillRect(0,0,w,h);c.restore();tunnel(1-intro)
  }else{
   if(sky.style.opacity!=='1')sky.style.opacity=1;
   if(warp)tunnel(warp/warpTime);else if(hp>0)display()
  }
  if(hp>0){
   for(const o of loot)if(o.locked)magnetTrail(o);
   player()
  }
 }
};
