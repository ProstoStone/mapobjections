'use strict';
/* Map of Objections - flight simulator. Local axes are right, up, forward.
   Every collision is resolved in world space; screen size only affects aim assist. */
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
 const exit=tr('К карте','Back to map'),pauseLabel=tr('Пауза','Pause'),soundLabel=tr('Звук','Sound');
 dialog.innerHTML='<canvas tabindex="-1"></canvas><div class="fc-bar"><div class="fc-vital"><div class="fc-line">'+
 tr('Корпус','Hull')+'<b>100%</b></div><div class="fc-meter"><i></i></div></div><div class="fc-score"><small>'+tr('Очки','Score')+'</small><span>000000</span></div><div class="fc-tools">'+
 action('sound',soundLabel,'M3 9h4l5-4v14l-5-4H3Z')+action('pause',pauseLabel+' · P','M9 5v14M15 5v14')+action('exit',exit,'M6 6l12 12M18 6 6 18')+'</div></div>'+
 '<div class="fc-guide"></div><div class="fc-stick" aria-hidden="true"><i></i></div>'+action('trigger',tr('Огонь','Fire'),'M12 2v6m0 8v6M2 12h6m8 0h6M12 4a8 8 0 1 1 0 16 8 8 0 1 1 0-16M11.4 12a.6.6 0 1 0 1.2 0 .6.6 0 1 0-1.2 0')+
 '<div class="fc-sheet" hidden><div class="fc-card"><small class="fc-cap">'+tr('Карта возражений','Map of objections')+'</small><h2></h2><div class="fc-results"></div><p></p><div class="fc-recent"></div><button class="fc-next"></button><button class="fc-quit">'+exit+'</button></div></div>';
 document.body.append(dialog);
 const q=s=>dialog.querySelector(s),canvas=q('canvas');
 let c;
 const guide=q('.fc-guide'),sheet=q('.fc-sheet'),stick=q('.fc-stick'),fire=q('.fc-trigger'),bar=q('.fc-bar');
 const touch=matchMedia('(any-pointer: coarse)').matches||navigator.maxTouchPoints>0;
 dialog.classList.toggle('fc-touch',touch);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let recent,art,worlds,sky,skyPad,ratio,w,h,F,cx,cy,shipY,shipW,shade,damageShade;
 let state='off',frame=0,last=0,time,score,kills,hp,flash,immune,recoil,bank,bob,delay,spawn,danger,raid;
 let pos,forward,right,up,eye,rocks,bolts,flashes,sparks,popups,dust,beam,drawList,land,deck;
 let aim=null,joy=[0,0],joyId=null,shotId=null,held=new Set(),best=0,queued=false,aimTimer=0;
 const recordKey='objection-flight.best.v1';
 try{best=Number(localStorage.getItem(recordKey))||0}catch{}
 function save(){
  if(score>best){best=score;try{localStorage.setItem(recordKey,String(score))}catch{}}
 }
 let audio=null,sound=false;
 function soundIcon(){
  q('.fc-sound').innerHTML=svg('M3 9h4l5-4v14l-5-4H3Z '+(sound?'M16 9q3 3 0 6m3-9q6 6 0 12':'M16 10l5 5m-5 0 5-5'));
  q('.fc-sound').setAttribute('aria-pressed',sound)
 }
 soundIcon();
 q('.fc-sound').onclick=()=>{
  try{
   audio??=new (window.AudioContext||window.webkitAudioContext)();
   audio.resume().catch(()=>{});sound=!sound;soundIcon();fx(650,90,.09,.045)
  }catch{q('.fc-sound').hidden=true}
  canvas.focus()
 };
 function fx(start,end,duration,volume){
  if(!sound||!audio||audio.state!=='running')return;
  const at=audio.currentTime,o=audio.createOscillator(),g=audio.createGain();
  o.type='triangle';o.frequency.setValueAtTime(start,at);o.frequency.exponentialRampToValueAtTime(end,at+duration);
  g.gain.setValueAtTime(volume,at);g.gain.exponentialRampToValueAtTime(.0001,at+duration);
  o.connect(g);g.connect(audio.destination);o.start();o.stop(at+duration)
 }
 function resize(){
  if(!dialog.open)return;
  w=dialog.clientWidth;h=dialog.clientHeight;
  if(!w||!h)return;
  ratio=min(devicePixelRatio||1,touch?1.65:1.4,sqrt(1950000/(w*h)));
  canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
  c.setTransform(ratio,0,0,ratio,0,0);c.lineJoin=c.lineCap='round';
  F=min(h*.85,w*.93);cx=w*.5;cy=h*.44;shipY=h*(w<h?.72:.747);
  shipW=min(196,w*.29,h*.235);
  // Crop to the viewport once. Moving dust carries most of the parallax.
  const image=w<h?art.portrait:art.sky;
  skyPad=32;sky=document.createElement('canvas');
  sky.width=canvas.width+skyPad*2;sky.height=canvas.height+skyPad*2;
  const k=max(sky.width/image.width,sky.height/image.height);
  sky.getContext('2d').drawImage(image,(sky.width-image.width*k)/2,(sky.height-image.height*k)/2,image.width*k,image.height*k);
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
  eye=position(-18,0,18*(shipY-cy)/F)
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
  clearInput();pos=[110,105,638];forward=[0,0,-1];right=[1,0,0];up=[0,1,0];
  time=score=kills=flash=immune=recoil=bank=bob=delay=0;hp=100;
  spawn=1.1;danger=3.9;raid=9;beam=null;
  rocks=[];bolts=[];flashes=[];sparks=[];popups=[];deck=[];recent=[];
  dust=Array.from({length:touch?190:310},()=>position(rand(1,470),rand(-400,400),rand(-420,420)));
  surroundings();
  for(const a of [[205,0,0,1,true],[130,-56,-13,2],[167,59,30,1],[310,89,-41,2],[264,-98,57,0],[330,24,93,1],[240,165,-24,0],[418,-247,27,2]])spawnTarget(...a);
  for(let i=0;i<10;i++)scatter();
  for(let i=0;i<36;i++)ambient(true);
  state='ready';sheet.hidden=true;bar.hidden=false;
  guide.hidden=false;
  guide.innerHTML=touch?tr('<strong>Слева</strong> курс<br><strong>Справа</strong> огонь','<strong>Left</strong> steer<br><strong>Right</strong> fire'):
   tr('<strong>WASD / стрелки</strong> курс　 <strong>Мышь</strong> прицел　 <strong>ЛКМ / пробел</strong> огонь','<strong>WASD / arrows</strong> steer　 <strong>Mouse</strong> aim　 <strong>Click / space</strong> fire');
  hud();canvas.focus({preventScroll:true});resize();
 }
 function begin(){
  if(state!=='ready')return;
  state='run';guide.hidden=true;last=0;canvas.focus({preventScroll:true});frame=requestAnimationFrame(loop)
 }
 function hud(){
  q('.fc-score span').textContent=scoreText(score);
  q('.fc-line b').textContent=hp+'%';
  const meter=q('.fc-meter i');meter.style.width=hp+'%';
  meter.style.background=hp<=25?red:hp<=50?gold:cyan;
 }
 function menu(dead=false){
  if(state!=='run'&&state!=='ready')return;
  cancelAnimationFrame(frame);clearInput();save();
  state=dead?'dead':'paused';guide.hidden=bar.hidden=true;
  q('h2').textContent=dead?tr('Корабль потерян','Ship lost'):pauseLabel;
  q('.fc-results').textContent=scoreText(score);
  q('p').textContent=tr('Целей уничтожено: ','Targets destroyed: ')+kills+' · '+tr('Рекорд: ','Best: ')+best;
  if(!dead)q('p').append(document.createElement('br'),touch?tr('Джойстик меняет курс. Кнопка справа ведёт непрерывный огонь.','Steer with the stick. Hold the right button to fire.'):tr('Курс - WASD или стрелки. Прицел - мышь. Огонь - пробел или левая кнопка мыши.','Steer with WASD or arrows. Aim with the mouse. Hold space or click to fire.'),document.createElement('br'),tr('Каждые 10 целей восстанавливают 15% корпуса.','Every 10 kills restore 15% hull.'));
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
  sheet.hidden=false;q('.fc-next').focus({preventScroll:true})
 }
 function resume(){
  if(state==='dead')reset();
  else if(state==='paused'){sheet.hidden=true;bar.hidden=false;state='ready';begin()}
 }
 function exitFlight(){
  if(state==='off')return;
  save();cancelAnimationFrame(frame);clearInput();state='off';dialog.close();
  onFlight(false);launch.focus({preventScroll:true});sky=null;canvas.width=canvas.height=1;
 }
 if(!dialog.showModal)return;
 launch.hidden=false;
 launch.onclick=()=>{
  if(state!=='off')return;
  if(!art){
   c=canvas.getContext('2d',{alpha:false});
   art=flightArt();
   worlds=[{pos:[0,0,0],radius:53,sun:true},...art.planets,...art.marks.map(o=>({...o,radius:6,mark:true})),{...art.station,radius:31,station:true}];
  }
  dialog.showModal();onFlight(true);reset()
 };
 q('.fc-exit').onclick=q('.fc-quit').onclick=exitFlight;
 q('.fc-pause').onclick=()=>menu();q('.fc-next').onclick=resume;
 dialog.oncancel=e=>{e.preventDefault();if(state==='run')menu();else exitFlight()};
 window.addEventListener('resize',resize);
 window.visualViewport?.addEventListener('resize',resize);
 window.addEventListener('blur',()=>{if(state==='run')menu()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&state==='run')menu()});
 window.addEventListener('pagehide',()=>{if(state==='run')menu()});
 window.addEventListener('hashchange',exitFlight);
 function clearInput(){
  held.clear();joyId=shotId=aim=null;joy=[0,0];queued=false;stick.firstChild.style.transform=''
 }
 const keys=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight','Space','KeyP'];
 dialog.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||!keys.includes(e.code))return;
  if(e.code==='Space'&&e.target.closest('button'))return;
  e.preventDefault();
  if(e.code==='KeyP'){if(!e.repeat){if(state==='paused')resume();else menu()}return}
  if(state==='dead'||state==='paused')return;
  if(e.code==="Space"){aim=null;if(!e.repeat)queued=true}
  else aim=null;
  held.add(e.code);begin()
 });
 dialog.addEventListener('keyup',e=>held.delete(e.code));
 function tilt(e){
  const b=stick.getBoundingClientRect(),x=e.clientX-b.left-b.width/2,y=e.clientY-b.top-b.height/2;
  const radius=b.width*.35,m=max(radius,hypot(x,y),1);
  joy=[x/m,y/m];stick.firstChild.style.transform='translate('+joy[0]*radius+'px,'+joy[1]*radius+'px)'
 }
 function pointer(e){
  if(state!=='run'&&state!=='ready')return;
  if(joyId===e.pointerId){tilt(e);return}
  if(e.target===canvas&&(e.pointerType==='mouse'||e.pointerId===shotId)){
   aim=[e.clientX,e.clientY];aimTimer=time;
   if(state==='ready'&&!preview)preview=requestAnimationFrame(()=>{preview=0;if(state==='ready')render()})
  }
 }
 for(const el of [canvas,stick,fire]){
  el.oncontextmenu=e=>e.preventDefault();
  el.onpointerdown=e=>{
   if(e.button!==0||!sheet.hidden)return;
   e.preventDefault();el.setPointerCapture(e.pointerId);canvas.focus({preventScroll:true});
   if(el===stick){joyId=e.pointerId;tilt(e);aim=null}
   else{shotId=e.pointerId;queued=true;if(el===fire)aim=null;else pointer(e)}
   begin()
  };
  el.onpointermove=pointer;
  el.onpointerup=el.onpointercancel=el.onlostpointercapture=e=>{
   if(e.pointerId===joyId){joyId=null;joy=[0,0];stick.firstChild.style.transform=''}
   if(e.pointerId===shotId){shotId=null;if(e.pointerType!=='mouse'&&!queued)aim=null}
  };
 }
 let preview=0;
 canvas.onpointerleave=()=>{if(shotId===null){aim=null;if(state==='ready')render()}};
 fire.onclick=e=>{if(!e.detail&&sheet.hidden){aim=null;queued=true;begin()}};

 // Small, medium and large bodies have independent durability and impact damage.
 const sizes=[
  {r:6,life:1,damage:9,points:100},
  {r:11,life:3,damage:18,points:220},
  {r:17,life:5,damage:32,points:400},
  {r:12,life:6,damage:24,points:600}
 ];
 function nextId(){
  if(!deck.length){
   deck=ids.slice();
   for(let i=deck.length-1;i>0;i--){let j=floor(random()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]]}
  }
  return deck.pop()
 }
 const speed=38;
 function spawnTarget(z,x,y,type,incoming=false){
  const enemy=type===3,p=position(z,x,y),s=sizes[type];
  if(land.some(o=>!o.mark&&len(sub(o.p,p))<o.radius+s.r))return false;
  const v=incoming?add(mul(forward,speed),sub(pos,p),(65+min(36,time*.25))/z):
   add(add(mul(forward,rand(-18,6)),right,rand(-10,10)),up,rand(-7,7));
  rocks.push({...s,p,v,enemy,incoming,id:enemy?tr('Перехватчик','Interceptor'):nextId(),health:s.life,
   age:0,spin:rand(-.55,.55),angle:rand(0,TAU),tile:floor(random()*8),cool:1.45,hit:0});
  return true
 }
 // A belt on all sides gives a turn immediate targets, including behind the ship.
 function ambient(initial=false){
  const dir=unit([rand(-1,1),rand(-1,1),rand(-1,1)]);
  const d=initial?rand(210,555):rand(465,585);
  if(spawnTarget(dir[2]*d,dir[0]*d,dir[1]*d,floor(random()*3))){
   const o=rocks[rocks.length-1];
   o.v=mul(dir,rand(-9,2));o.age=initial?rand(-13,0):0
  }
 }
 function scatter(){
  let z=rand(248,476);
  spawnTarget(z,z*rand(-1.05,1.05),z*rand(-.64,.64),floor(random()*3))
 }
 function burst(p,tint,n,scale){
  flashes.push({p,tint,scale,age:0});
  for(let i=0;i<n&&sparks.length<160;i++){
   const v=mul(unit([rand(-1,1),rand(-1,1),rand(-1,1)]),scale*rand(1.4,4));
   sparks.push({p,v,tint:i%3?tint:white,t:rand(.25,.75)})
  }
 }
 function hurt(n){
  if(immune>0)return;
  hp=max(0,hp-n);immune=.78;flash=.52;hud();fx(125,22,.34,.17);
  if(!hp)burst(pos,red,42,5)
 }
 function reticle(){
  if(touch&&aim&&shotId===null&&time-aimTimer>.25)aim=null;
  return aim||[cx,cy]
 }
 // Project each live object once. Planets can hide and shield a target.
 function gather(){
  drawList=[];
  for(const o of [...land,...rocks]){
   const a=project(o.p),r=(o.radius||o.r)*a.k;
   if(a.z<(o.radius?2:8)||a.x<-r*3||a.x>w+r*3||a.y<-r*3||a.y>h+r*3)continue;
   drawList.push({...a,r,o})
  }
  drawList.sort((a,b)=>b.z-a.z)
 }
 function pick(){
  const [x,y]=reticle();
  let target=null,bestOffset=Infinity;
  const assist=aim?(touch?22:12):min(touch?68:46,min(w,h)*(touch?.13:.078));
  for(const a of drawList){
   if(!a.o.health||a.z<11||a.z>550)continue;
   const d=hypot(x-a.x,y-a.y),extent=a.r*.87+assist;
   if(d>extent||d/extent>=bestOffset)continue;
   if(drawList.some(b=>b.z<a.z&&b.o.radius&&!b.o.mark&&!b.o.station&&hypot(a.x-b.x,a.y-b.y)<b.r))continue;
   target=a;bestOffset=d/extent
  }
  return target
 }
 function shoot(){
  const a=pick(),[x,y]=reticle();
  beam={x:a?.x??x,y:a?.y??y,t:.086};recoil=.105;delay=.117;
  fx(890,140,.09,.038);
  if(!a)return;
  const o=a.o;
  o.hit=.095;
  if(--o.health>0){burst(o.p,cyan,4,o.r*.42);return}
  if(!o.enemy){recent.unshift(o.id);recent.length=min(recent.length,3)}
  score+=o.points;kills++;
  if(kills%10===0)hp=min(100,hp+15);
  hud();burst(o.p,o.enemy?red:gold,25,o.r);fx(180,28,.31,.1);
  popups.push({x:a.x,y:a.y,age:0,text:'+'+o.points+(kills%10===0?'  ✚':'')});
  rocks.splice(rocks.indexOf(o),1)
 }
 // Rotate orthonormal camera axes in local space. No pole or pitch clamp.
 function steer(dt){
  const down=(a,b)=>Number(held.has(a)||held.has(b));
  const x=clamp(joy[0]+down('KeyD','ArrowRight')-down('KeyA','ArrowLeft'),-1,1);
  const y=clamp(joy[1]+down('KeyS','ArrowDown')-down('KeyW','ArrowUp'),-1,1);
  const horizontal=x*(.51+abs(x)*.81)*dt,vertical=-y*(.44+abs(y)*.65)*dt;
  const f=add(mul(forward,cos(horizontal)),right,sin(horizontal));
  right=unit(add(mul(right,cos(horizontal)),forward,-sin(horizontal)));
  forward=unit(add(mul(f,cos(vertical)),up,sin(vertical)));
  up=unit(add(mul(up,cos(vertical)),f,-sin(vertical)));
  bank+=(x-bank)*(1-exp(-8*dt));bob+=(y-bob)*(1-exp(-7*dt));
  pos=add(pos,forward,speed*dt);
  surroundings();
  for(const o of land){
   // A gentle, tangential flyby keeps the camera outside solid scenery.
   if(o.mark||o.station||o.distance>o.radius+48)continue;
   let n=unit(sub(pos,o.p)),inward=dot(n,forward);
   if(inward<0){
    let side=add(n,forward,-inward);
    if(len(side)<.08)side=right;
    pos=add(pos,unit(side),-inward*speed*dt*(1-(o.distance-o.radius-19)/29));
   }
   if(o.distance<o.radius+19)pos=add(o.p,unit(sub(pos,o.p)),o.radius+19)
  }
  camera()
 }
 function step(dt){
  time+=dt;steer(dt);
  flash=max(0,flash-dt);immune-=dt;recoil=max(0,recoil-dt);delay-=dt;
  if(beam&&(beam.t-=dt)<=0)beam=null;
  const stress=min(1,time/160);
  spawn-=dt;danger-=dt;raid-=dt;
  if(spawn<=0){if(rocks.length<75)scatter();spawn=rand(.48,.92)*(1-stress*.45)}
  if(danger<=0){
   const z=rand(205,295);
   const ok=spawnTarget(z,z*rand(-.34,.34),z*rand(-.23,.23),floor(random()*3),true);
   danger=ok?rand(3.3,5.5)*(1-.57*stress):.32
  }
  if(raid<=0){
   const ok=spawnTarget(225,rand(-82,82),rand(-52,45),3);
   raid=ok?rand(10,16)*(1-.47*stress):1
  }
  rocks=rocks.filter(o=>{
   o.age+=dt;o.angle+=dt*o.spin;o.hit-=dt;
   let d=sub(o.p,pos),dist=len(d);
   if(dist>665||o.age>(o.enemy?16:19))return false;
   if(o.enemy){
    const approach=unit(d),side=sin(o.age*1.15);
    const goal=add(add(mul(forward,speed),approach,clamp((156-dist)*.58,-48,34)),right,side*31);
    o.v=add(o.v,sub(goal,o.v),1-exp(-dt*1.4));
    o.cool-=dt;
    if(o.cool<=0&&dist<335&&dot(approach,forward)>.42){
     const flightTime=dist/158;
     bolts.push({p:o.p,v:mul(sub(position(speed*flightTime,0,0),o.p),1/flightTime),age:0});
     o.cool=rand(2,2.7)-stress*.55;fx(285,65,.23,.06)
    }
   }
   o.p=add(o.p,o.v,dt);
   if(len(sub(o.p,pos))<o.r*.84+3.1){hurt(o.damage);return false}
   if(land.some(a=>!a.mark&&!a.station&&abs(a.distance-dist)<a.radius+o.r+4&&len(sub(o.p,a.p))<a.radius+o.r*.54))return false;
   return true
  });
  if(rocks.length<61&&random()<dt*6)ambient();
  bolts=bolts.filter(b=>{
   b.age+=dt;b.p=add(b.p,b.v,dt);
   if(len(sub(b.p,pos))<5.5){hurt(10);return false}
   return b.age<3&&!land.some(o=>!o.mark&&!o.station&&len(sub(b.p,o.p))<o.radius)
  });
  flashes=flashes.filter(o=>(o.age+=dt)<.5);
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
  if(last&&elapsed<(touch?.030:.015)){frame=requestAnimationFrame(loop);return}
  last=ms;
  // Substeps keep fast shots from skipping the hull on lower frame rates.
  let dt=min(.09,elapsed);
  while(dt>0&&hp>0){const substep=min(dt,1/90);step(substep);dt-=substep}
  if((queued||held.has('Space')||shotId!==null)&&delay<=0&&hp>0){
   gather();shoot();queued=false
  }
  render();
  if(hp<=0){menu(true);return}
  frame=requestAnimationFrame(loop)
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
   c.translate(x,y);c.rotate(-.27);glow(0,0,2*r,'#7b89ff',.5);c.drawImage(o.pic,-r,-r*.567,r*2,r*1.134)
  }else{
   const a=r*(336/148);c.drawImage(o.pic,x-a,y-a,2*a,2*a)
  }
  c.restore()
 }
 function drawRock(a){
  const {x,y,o,r}=a;
  c.save();c.translate(x,y);
  c.globalAlpha=clamp((600-a.z)/130,.05,1);
  if(o.enemy){
   c.rotate(.36*sin(o.age*1.15));
   glow(0,0,r*2.2,red,.52);c.drawImage(art.enemy,-r*1.48,-r*1.48,r*2.96,r*2.96);
   for(const side of [-1,1])glow(r*.46*side,0,r*(o.cool<.5?1.35:.46),red,.96)
  }else{
   const t=o.tile;
   c.rotate(o.angle);
   c.drawImage(art.rocks,t%4*256,floor(t/4)*256,256,256,-r,-r,r*2,r*2)
  }
  if(o.hit>0)glow(0,0,r*1.6,white,o.hit*8);
  c.restore()
 }
 function targetMark(a,target){
  const {x,y,r,o}=a;
  const hot=o.enemy||o.incoming,lock=a===target;
  if(!lock&&!hot)return;
  if(drawList.some(b=>b.z<a.z&&b.o.radius&&!b.o.station&&!b.o.mark&&hypot(b.x-x,b.y-y)<b.r))return;
  const color=hot?red:cyan,s=max(r*1.04,14);
  c.save();c.globalAlpha=lock?1:.85;
  for(let i=0;i<4;i++){
   const u=i*PI/2+PI/4;
   circle(x,y,s,color,1.65,u-.235,u+.235)
  }
  if(lock||o.enemy){
   label(o.id,x,y-s-10,hot?'#ffb6a4':white,11);
   for(let i=0;i<o.life;i++){
    let dx=x-o.life*4+i*8;
    line(dx,y+s+9,dx+5,y+s+9,i<o.health?color:'#36495b',3)
   }
  }else if(a.z>85)label(o.id,x,y-s-6,'#ffb6a4',10);
  c.restore()
 }
 function poly(fill,...coords){
  c.beginPath();
  for(let i=0;i<coords.length;i+=2)c.lineTo(coords[i],coords[i+1]);
  c.closePath();c.fillStyle=fill;c.fill();c.strokeStyle='#080f1d';c.lineWidth=.7;c.stroke()
 }
 // Rear view of the interceptor, with independent wing facets and twin ion exhausts.
 function player(){
  c.save();c.translate(cx,shipY+(reduced?0:sin(time*2)*1.5+recoil*28));
  c.scale(shipW/200,shipW/200);c.rotate(bank*.51);
  c.transform(1,0,-bank*.18,1-bob*.21,0,0);
  glow(0,7,112,'#265bae',.33,52);
  for(const side of [-1,1]){
   c.save();c.scale(side,1);
   poly('#0c1525',4,-36,98,14,94,24,10,18);
   poly('#4e647b',8,-31,94,11,65,11,17,-5);
   poly('#93aabe',8,-31,88,6,93,10,71,4);
   poly('#a3672e',49,-9,68,-1,78,9,64,8);
   poly('#26384c',19,-4,94,14,80,19,14,10);
   poly('#132132',81,16,92,-11,98,-7,97,19);
   line(96,15,96,-9,cyan,1.5);glow(96,14,9,cyan);
   poly('#19293b',33,7,37,-10,44,-37,50,-39,51,10);
   poly('#53728a',39,0,49,-38,49,-2);
   line(47,-35,48,-28,gold,2);
   poly('#0b1421',9,-26,30,-10,45,12,38,22,10,21);
   poly('#8097b1',12,-25,30,-9,42,8,25,5);
   poly('#3b5069',12,-24,26,4,15,17,7,4);
   for(let j=0;j<4;j++)line(24+j*1.8,-7+j*3,29+j*2,-7+j*3,'#16263a',1.4);
   poly('#101e32',19,10,39,10,40,18,19,18);
   const stream=45+sin(time*31+side)*6;
   glow(29,27,15,'#27aaff',.92,stream);
   glow(29,17,28,'#47cbff',.88,14);
   line(21,14,37,14,cyan,4);line(22,14,36,14,white,1.7);
   line(53,13,70,15,cyan,1.2);c.restore()
  }
  poly('#172637',0,-52,15,-19,18,14,0,26,-18,14,-15,-19);
  poly('#86a6bd',0,-51,0,21,-16,10,-11,-22);
  poly('#35516b',0,-51,11,-22,16,10,0,21);
  poly('#0d2946',0,-39,8,-22,8,-10,0,-5,-8,-10,-8,-22);
  poly('#428fb2',0,-37,0,-15,-7,-12,-6,-23);
  line(-6,-11,5,-11,cyan,1.4);
  poly('#0f1c2a',-13,6,13,6,11,17,0,23,-11,17);
  for(let i=0;i<3;i++)line(-8+i*2,10+i*3,8-i*2,10+i*3,'#6c879a',1);
  c.restore()
 }
 function trails(){
  for(const b of bolts){
   const a=project(b.p),v=project(add(b.p,b.v,-.09));
   if(a.z<1)continue;
   line(v.x,v.y,a.x,a.y,red,clamp(a.k*.85,2,9));glow(a.x,a.y,min(62,a.k*6),red,1);
   circle(a.x,a.y,clamp(a.k*.85,2,12),white,2)
  }
  if(beam){
   const {x,y,t}=beam;
   c.save();c.globalAlpha=t/.086;
   for(const side of [-1,1]){
    const dx=cx+side*shipW*.47*cos(bank*.51),dy=shipY+side*shipW*.47*sin(bank*.51)-shipW*.04;
    const start=1-t/.086;
    line(dx+(x-dx)*start,dy+(y-dy)*start,x,y,'#29caff75',5);
    line(dx+(x-dx)*start,dy+(y-dy)*start,x,y,'#cbffff',1.65);
    glow(dx,dy,22,cyan,.8)
   }
   glow(x,y,28,cyan,1);c.restore()
  }
  for(const o of flashes){
   const {x,y,z,k}=project(o.p);if(z<2)continue;
   const t=o.age*2,r=min(390,k*o.scale*(1+2*t));glow(x,y,r,o.tint,(1-t)*.92);
   c.globalAlpha=(1-t)**2;circle(x,y,r*.71,o.tint,1.5);c.globalAlpha=1
  }
  for(const s of sparks){
   const a=project(s.p),b=project(add(s.p,s.v,-.043));if(a.z<3||b.z<3)continue;
   c.globalAlpha=min(1,s.t*2);line(a.x,a.y,b.x,b.y,s.tint,clamp(a.k*.34,.8,3));c.globalAlpha=1
  }
 }
 function radar(){
  if(touch||w<700||h<430)return;
  const r=clamp(w*.046,39,66);
  c.save();c.translate(r+max(20,.03*w),h-r-max(18,h*.04));
  c.fillStyle='#041124a8';circle(0,0,r,'#a5d3ff6b');c.fill();
  circle(0,0,r*.56,'#a5d3ff39');line(0,0,r*.65,-r*.74,'#a5d3ff38');line(0,0,-r*.65,-r*.74,'#a5d3ff38');
  for(const o of rocks){
   let v=sub(o.p,pos),x=dot(v,right)/365*r,y=-dot(v,forward)/365*r;
   if(hypot(x,y)>r-3)continue;
   c.fillStyle=o.enemy||o.incoming?red:'#b8d7ef';c.fillRect(x-1.5,y-1.5,3,3)
  }
  poly(cyan,-4,4,0,-6,4,4,0,2);c.restore()
 }
 function render(){
  const ox=skyPad*(1+forward[0]),oy=skyPad*(1-forward[1]);
  c.drawImage(sky,ox,oy,canvas.width,canvas.height,0,0,w,h);
  for(const d of dust){
   const {x,y,z,k}=project(d);
   if(z<4||x<0||x>w||y<0||y>h)continue;
   const t=min(.082,1.6/z);
   line(x,y,x+(cx-x)*t,y+(cy-y)*t,'#c4e5ff99',min(1.6,k*.35))
  }
  gather();
  for(const a of drawList){
   if(a.o.radius)scenery(a);else drawRock(a)
  }
  trails();c.fillStyle=shade;c.fillRect(0,0,w,h);
  const target=pick();
  for(const a of drawList)if(a.o.health)targetMark(a,target);
  if(hp>0)player();
  const [x,y]=reticle(),tint=target?gold:cyan;
  if(target&&!aim){
   // The red/blue tracking brackets replace the central sight during lock.
   circle(target.x,target.y,2,gold,1.4)
  }else{
  circle(x,y,2,tint,1.6);
  for(let i=0;i<4;i++){
   let t=i*PI/2;
   const r=13+recoil*38;
   circle(x,y,r,tint,1.4,t-.43,t+.43);
   line(x+(r+3)*cos(t),y+(r+3)*sin(t),x+(r+8)*cos(t),y+(r+8)*sin(t),tint,1.6)
  }
  }
  for(const p of popups){
   c.globalAlpha=clamp((.85-p.age)*3,0,1);label(p.text,p.x,p.y-28-p.age*54,gold,16);c.globalAlpha=1
  }
  radar();
  if(flash>0){c.globalAlpha=flash*(reduced?.42:1);c.fillStyle=damageShade;c.fillRect(0,0,w,h);c.globalAlpha=1}
 }
};
