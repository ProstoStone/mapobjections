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
 const exit=tr('На базу','Return to base'),pauseLabel=tr('Пауза','Pause'),soundLabel=tr('Звук','Sound');
 dialog.innerHTML='<canvas class="fc-sky" aria-hidden="true"></canvas><canvas tabindex="-1"></canvas><div class="fc-bar"><div class="fc-vital"><div class="fc-line">'+
 tr('Корпус','Hull')+'<b>100%</b></div><div class="fc-meter"><i></i></div></div><div class="fc-score"><small>'+tr('Очки','Score')+'</small><span>000000</span></div><div class="fc-tools">'+
 action('sound',soundLabel,'M3 9h4l5-4v14l-5-4H3Z')+action('pause',pauseLabel+' · P','M9 5v14M15 5v14')+action('exit',exit,'M6 6l12 12M18 6 6 18')+'</div></div>'+
 '<div class="fc-guide"></div><div class="fc-stick" aria-hidden="true"><i></i></div>'+action('trigger',tr('Огонь','Fire'),'M12 2v6m0 8v6M2 12h6m8 0h6M12 4a8 8 0 1 1 0 16 8 8 0 1 1 0-16M11.4 12a.6.6 0 1 0 1.2 0 .6.6 0 1 0-1.2 0')+
 '<div class="fc-aux">'+action('pulse',tr('Суперпушка · E','Super cannon · E'),'M14 2 4 14h7l-1 8 10-13h-7Z')+action('jump',tr('Гиперскачок · Q','Hyperjump · Q'),'m4 19 8-7 8 7M4 11l8-7 8 7')+'</div><div class="fc-sheet"  hidden><div class="fc-card"><small class="fc-cap">'+tr('Карта возражений','Map of objections')+'</small><h2></h2><div class="fc-results"></div><div class="fc-best"></div><p></p><div class="fc-recent"></div><button class="fc-next"></button><button class="fc-quit">'+exit+'</button><details><summary></summary><ol></ol></details></div></div>';
 document.body.append(dialog);
 const q=s=>dialog.querySelector(s),canvas=q('canvas[tabindex]');
 let c;
 const guide=q('.fc-guide'),sheet=q('.fc-sheet'),stick=q('.fc-stick'),fire=q('.fc-trigger'),bar=q('.fc-bar');
 const touch=matchMedia('(any-pointer: coarse)').matches||navigator.maxTouchPoints>0;
 dialog.classList.toggle('fc-touch',touch);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const mint='#73ffc4';
 const pulse=q('.fc-pulse'),jump=q('.fc-jump'),aux=q('.fc-aux');
 for(const el of [pulse,jump])el.insertAdjacentHTML('beforeend','<b>0</b><kbd>'+(el===pulse?'E':'Q')+'</kbd>');
 q('.fc-vital').insertAdjacentHTML('beforeend','<div class="fc-shield"></div>');
 q('.fc-exit').insertAdjacentHTML('beforeend','<span>'+tr('На базу','Base')+'</span>');
 let recent,art,worlds,ratio,w,h,F,cx,cy,shipY,shipW,shade,damageShade;
 let state='off',frame=0,last=0,time,score,kills,hp,flash,immune,recoil,bank,bob,delay,spawn,danger,raid;
 let pos,forward,right,up,eye,rocks,bolts,flashes,sparks,popups,dust,beam,drawList,land,deck;
 let aim=null,joy=[0,0],joyId=null,shotId=null,held=new Set(),best=0,queued=false,aimTimer=0;
 let thermalAlarm,energy,armor,boost,warp,warpLength,heat,loot,lootAt,superDelay,superBeam,news,death,warning;
 let departure,shownVitals,changeAt,density,bossAt,chain,boss,wins,heavyAt,sos,sosAt,saved,pace;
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
 // Short synthesized effects. One mixer and a single distance-controlled engine.
 let audio,bus,noise,engine,drone,pan,sound=true;
 const soundKey='objection-flight.sound';
 try{sound=localStorage.getItem(soundKey)!=='off'}catch{}
 function soundIcon(){
  q('.fc-sound').innerHTML=svg('M3 9h4l5-4v14l-5-4H3Z '+(sound?'M16 9q3 3 0 6m3-9q6 6 0 12':'M16 10l5 5m-5 0 5-5'));
  q('.fc-sound').setAttribute('aria-pressed',sound)
 }
 function mix(){
  if(!audio)return;
  bus.gain.setTargetAtTime(sound&&(state==='ready'||state==='run')?.64:0,audio.currentTime,.018);
  engine.gain.setTargetAtTime(0,audio.currentTime,.045)
 }
 function unlock(){
  if(!sound)return;
  try{
   if(!audio){
    audio=new (window.AudioContext||window.webkitAudioContext)();
    bus=audio.createGain();bus.connect(audio.createDynamicsCompressor()).connect(audio.destination);
    noise=audio.createBuffer(1,audio.sampleRate*2,audio.sampleRate);
    const samples=noise.getChannelData(0);
    for(let i=0;i<samples.length;i++)samples[i]=rand(-1,1);
    engine=audio.createGain();engine.gain.value=0;
    const filter=audio.createBiquadFilter();filter.frequency.value=230;
    drone=audio.createOscillator();drone.type='sawtooth';drone.connect(filter).connect(engine);
    pan=audio.createStereoPanner?.();
    if(pan)engine.connect(pan).connect(bus);else engine.connect(bus);
    drone.start()
   }
   audio.resume().catch(()=>{});mix()
  }catch{sound=false;soundIcon()}
 }
 function hum(){
  if(!audio||!sound)return;
  let d=420,nearest;
  for(const o of rocks)if(o.enemy){
   const dist=len(sub(pos,o.p));
   if(dist<d){d=dist;nearest=o}
  }
  const t=audio.currentTime;
  engine.gain.setTargetAtTime((1-d/420)**2*.11,t,.12);
  if(!nearest)return;
  drone.frequency.setTargetAtTime((nearest.boss?40:72)+(290-d)*.085+sin(time*6)*3,t,.06);
  pan?.pan.setTargetAtTime(clamp(dot(sub(nearest.p,pos),right)/max(1,d),-1,1),t,.12)
 }
 function tone(type,start,end,duration,volume,offset=0){
  if(!audio||!sound)return;
  const at=audio.currentTime+offset,g=audio.createGain(),hiss=type==='noise';
  const src=hiss?audio.createBufferSource():audio.createOscillator();
  let out=src;
  if(hiss){
   src.buffer=noise;out=audio.createBiquadFilter();out.type='lowpass';src.connect(out)
  }else src.type=type;
  out.frequency.setValueAtTime(start,at);out.frequency.exponentialRampToValueAtTime(end,at+duration);
  g.gain.setValueAtTime(.0001,at);g.gain.linearRampToValueAtTime(volume,at+.006);
  g.gain.exponentialRampToValueAtTime(.0001,at+duration);
  out.connect(g).connect(bus);src.start(at);src.stop(at+duration+.01)
 }
 function fx(id){
  if(!audio||!sound)return;
  switch(id){
   case 'fire':tone('triangle',rand(920,1090),84,.17,.11);tone('noise',5800,440,.09,.086);tone('sine',176,55,.13,.13);break;
   case 'pulse':tone('sawtooth',150,1750,.16,.082);tone('noise',12000,75,1.2,.51,.04);tone('sine',520,26,1.3,.46,.045);tone('triangle',1350,49,.81,.14,.09);break;
   case 'hit':tone('noise',3700,160,.15,.1);tone('triangle',320,66,.12,.05);break;
   case 'injury':tone('noise',2600,80,.65,.52);tone('sawtooth',145,34,.35,.19);tone('sine',440,250,.18,.11,.11);break;
   case 'boom':case 'big':{
    const t=id==='big'?1.6:rand(.56,.9);
    tone('noise',rand(2300,5200),45,t,.46);tone('sine',126,24,t,.37);
    tone('noise',690,75,t*.72,.31,.13);break
   }
   case 'enemy':tone('sawtooth',rand(285,415),78,.27,.059);tone('triangle',180,625,.13,.062);break;
   case 'warp':tone('noise',140,6000,1.25,.49);tone('triangle',56,1150,.81,.16);tone('sine',170,32,.7,.35,.57);break;
   case 'warn':tone('sine',300,245,.31,.18);tone('sine',300,245,.33,.18,.34);break;
   case 'get':tone('sine',440,1150,.22,.16);tone('sine',810,1520,.2,.085,.11)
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
  clearInput();pos=[110,105,638];forward=[0,0,-1];right=[1,0,0];up=[0,1,0];
  time=score=kills=flash=immune=recoil=bank=bob=delay=0;hp=100;
  thermalAlarm=energy=armor=boost=warp=heat=superDelay=chain=wins=saved=0;
  shownVitals='';departure=sos=boss=news=beam=superBeam=warning=null;death='';pace=speed;
  lootAt=rand(7,13);heavyAt=rand(20,35);sosAt=rand(115,245);bossAt=rand(48,78);
  density=1;changeAt=rand(10,17);spawn=.95;danger=4.6;raid=9;
  rocks=[];bolts=[];flashes=[];sparks=[];popups=[];deck=[];recent=[];loot=[];
  dust=Array.from({length:touch?175:305},()=>position(rand(1,470),rand(-400,400),rand(-420,420)));
  surroundings();
  for(const a of [[205,0,0,1,true],[130,-56,-13,2],[167,59,30,1],[310,89,-41,2],[264,-98,57,0],[330,24,93,1],[240,165,-24,0],[418,-247,27,2]])spawnTarget(...a);
  for(let i=0;i<24;i++)ambient(true);
  for(const o of rocks)o.age=1;
  drop('part',position(230,32,-20));
  state='ready';sheet.scrollTop=0;sheet.hidden=guide.hidden=true;bar.hidden=aux.hidden=false;
  recorded=starting=false;intro=reduced?0:1;
  guide.innerHTML=touch?tr('<strong>Слева</strong> курс<br><strong>Справа</strong> огонь','Steer on the <strong>left</strong><br>Fire on the <strong>right</strong>'):
   tr('<strong>WASD / стрелки</strong> курс　 <strong>Мышь</strong> прицел　 <strong>ЛКМ / пробел</strong> огонь','<strong>WASD / arrows</strong> steer　 <strong>Mouse</strong> aim　 <strong>Click / space</strong> fire');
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
  const key=[Math.ceil(hp),Math.ceil(armor),energy,boost,score].join();
  if(key===shownVitals)return;
  shownVitals=key;
  q('.fc-score span').textContent=scoreText(score);
  q('.fc-line b').textContent=Math.ceil(hp)+'%';
  const meter=q('.fc-meter i');meter.style.width=hp+'%';
  meter.style.background=hp<=25?red:hp<=50?gold:cyan;
  q('.fc-shield').textContent=armor?tr('Броня +','Armor +')+Math.ceil(armor):'';
  pulse.querySelector('b').textContent=floor(energy/100);jump.querySelector('b').textContent=boost;
  pulse.style.setProperty('--charge',(energy%100)*3.6+'deg');
  pulse.classList.toggle('loaded',energy>=100);jump.classList.toggle('loaded',!!boost)
 }
 function menu(dead=false){
  if(state!=='run'&&state!=='ready'&&!(dead&&state==='dying'))return;
  cancelAnimationFrame(frame);clearInput();save(dead);
  if(intro){intro=0;render()}dialog.classList.remove('fc-intro');
  state=dead?'dead':'paused';guide.hidden=bar.hidden=aux.hidden=true;mix();audio?.suspend().catch(()=>{});
  q('h2').textContent=dead?tr('Корабль потерян','Ship lost'):pauseLabel;
  q('.fc-results').textContent=scoreText(score);
  q('.fc-best').textContent=tr('Ваш рекорд','Your best')+'  '+scoreText(best);
  listScores();
  const info=q('p');info.textContent=tr('Уничтожено ','Kills ')+kills+'  ·  '+tr('Боссы ','Bosses ')+wins+'  ·  '+tr('Спасено ','Rescues ')+saved;
  if(dead)info.append(document.createElement('br'),death);
  else info.append(document.createElement('br'),
   touch?tr('Слева курс, справа огонь. Молния - суперпушка, двойная стрелка - гиперскачок.','Left stick to steer, right button to fire. Lightning fires the super cannon. Double chevrons trigger a hyperjump.'):
   tr('Курс - WASD или стрелки. Огонь - ЛКМ или пробел. Суперпушка - E или ПКМ. Гиперскачок - Q.','WASD or arrows to steer. Click or hold space to fire. E or right click for the super cannon. Q to jump.'),
   document.createElement('br'),tr('Уничтожение целей заряжает пушку. Зелёный крест даёт 10% корпуса. За огонь по своим снимаются очки. Столкновение с планетой или станцией смертельно.','Kills charge the cannon. Green crosses repair 10% of the hull. Friendly fire costs points. Crashing into a planet or the station is fatal.'));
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
  else if(state==='paused'){sheet.hidden=true;bar.hidden=aux.hidden=false;state='ready';unlock();begin()}
 }
 function exitFlight(){
  if(state==='off')return;
  save(true);cancelAnimationFrame(frame);clearInput();state='off';mix();audio?.suspend().catch(()=>{});dialog.close();
  document.documentElement.classList.remove('fc-launch');dialog.classList.remove('fc-intro');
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
 // Prevent Safari's double-tap and pinch actions only on the flight controls.
 for(const event of ['gesturestart','gesturechange','dblclick','contextmenu']){
  dialog.addEventListener(event,e=>e.preventDefault(),{passive:false})
 }
 dialog.addEventListener('touchend',e=>{
  if(e.cancelable&&!e.target.closest('.fc-sheet,.fc-tools'))e.preventDefault()
 },{passive:false});
 function clearInput(){
  held.clear();joyId=shotId=aim=null;joy=[0,0];queued=false;stick.firstChild.style.transform=''
 }
 function special(isPulse){
  if(!sheet.hidden||intro||warp||state!=='run')return;
  canvas.focus({preventScroll:true});
  if(isPulse){
   if(energy<100){notice(tr('Заряд ','Charge ')+energy+'%',white,1);return}
   if(superDelay<=0){gather();shoot(true)}
  }else if(boost)hyper();
  else notice(tr('Нет заряда скачка','No jump charge'),cyan,1)
 }
 for(const button of [pulse,jump]){
  button.onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();special(button===pulse)};
  button.onclick=e=>{if(!e.detail)special(button===pulse)}
 }
 const keys=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight','Space','KeyP','KeyE','KeyQ'];
 dialog.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||!keys.includes(e.code))return;
  if(e.code==='Space'&&e.target.closest('button,summary'))return;
  e.preventDefault();
  if(e.code==='KeyP'){if(!e.repeat){if(state==='paused')resume();else menu()}return}
  if(state==='dead'||state==='paused'||state==='dying')return;
  if(e.code==='KeyE'||e.code==='KeyQ'){if(!e.repeat)special(e.code==='KeyE');return}
  if(e.code==='Space'){aim=null;if(!e.repeat)queued=true}
  else if(shotId===null)aim=null;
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
   if(state==='ready'&&!preview&&!intro)preview=requestAnimationFrame(()=>{preview=0;if(state==='ready'&&!intro)render()})
  }
 }
 for(const el of [canvas,stick,fire]){
  el.oncontextmenu=e=>e.preventDefault();
  el.onpointerdown=e=>{
   if(!sheet.hidden||state==='dying')return;
   if(e.button===2&&el===canvas){aim=[e.clientX,e.clientY];special(true);return}
   if(e.button!==0)return;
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
 canvas.onpointerleave=()=>{if(shotId===null){aim=null;if(state==='ready'&&!intro)render()}};
 fire.onclick=e=>{if(!e.detail&&sheet.hidden){aim=null;queued=true;begin()}};

 // Damage and hit tests share world units regardless of screen size.
 const hull=5.9,sizes=[
  {r:6,life:1,damage:9,points:100,charge:5},
  {r:11,life:3,damage:18,points:220,charge:8},
  {r:17,life:5,damage:32,points:400,charge:12},
  {r:13,life:6,damage:22,points:600,charge:16,name:tr('Перехватчик','Interceptor')},
  {r:16,life:10,damage:26,points:800,charge:19,name:tr('Штурмовик','Striker')},
  {r:19,life:14,damage:35,points:1050,charge:24,name:tr('Торпедоносец','Torpedo ship')},
  {r:24,life:30,damage:64,points:1550,charge:30,heavy:true},
  {r:48,life:154,damage:48,points:6000,charge:30,name:tr('Флагман','Flagship'),boss:true}
 ];
 function nextId(){
  if(!deck.length){
   deck=ids.slice();
   for(let i=deck.length-1;i>0;i--){let j=floor(random()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]]}
  }
  return deck.pop()
 }
 const speed=38;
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
   spin:rand(-.55,.55),angle:rand(0,TAU),tile:floor(random()*8),cool:rand(1.45,2.25),hit:0,burst:0};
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
  full:[tr('Полный ремонт','Full repair'),'#a1ffe3'],pulse:[tr('Суперзаряд','Super shot'),white],jump:[tr('Гиперскачок','Hyperjump'),'#c19fff']
 };
 function drop(kind,p){
  if(!blocked(p,5))loot.push({kind,p,r:6.4,age:0})
 }
 function collect(o){
  let gain='';
  if(o.kind==='part'||o.kind==='full'){
   const amount=min(100-hp,o.kind==='full'?100:10);
   hp+=amount;gain=' +'+Math.ceil(amount)+'%'
  }else if(o.kind==='armor'){armor+=50;gain=' +50'}
  else if(o.kind==='pulse'){energy+=200;gain=' +2'}
  else{boost++;gain=' +1'}
  const [name,tint]=pickups[o.kind];notice(name+gain,tint);fx('get');hud()
 }
 function salvage(dt){
  if(time>lootAt){
   const chance=random();
   drop(chance<.035?'armor':chance<.095?'jump':'part',position(rand(210,350),rand(-68,68),rand(-48,48)));
   lootAt=time+rand(7,14)
  }
  loot=loot.filter(o=>{
   o.age+=dt;
   const d=len(sub(o.p,pos));
   if(d<19){
    if(hp>=100&&(o.kind==='part'||o.kind==='full'))return true;
    collect(o);return false
   }
   if(d<33)o.p=add(o.p,sub(pos,o.p),dt*2.9);
   return d<610&&o.age<28
  })
 }
 function scheduleBoss(){
  boss=null;
  const repeat=chain<2&&random()<.23;
  bossAt=time+(repeat?rand(8,18):rand(63,178));
  chain=repeat?chain+1:0
 }
 function encounters(dt){
  if(time>=changeAt){
   // A lull lets the previous field drift behind the player.
   density=density===0?1:density===2||random()<.42?0:2;
   changeAt=time+(density===0?rand(12,23):rand(9,20));
   if(!density){spawn=0;danger=2;return}
  }
  if(!boss&&time>=bossAt&&!sos?.active){
   boss=spawnTarget(342,0,25,7);
   if(boss){
    for(const sign of [-1,1]){
     const escort=spawnTarget(290,sign*92,-27,sign<0?3:4);
     if(escort)escort.wing=sign
    }
    fx('warn');notice(tr('Флагман с эскортом','Flagship and escorts'),red,3)
   }else bossAt=time+3
  }
  if(!density||sos?.active)return;
  const stress=min(1,time/175);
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
  if(!boss&&(raid-=dt)<=0){
   if(rocks.filter(o=>o.enemy).length<3)spawnTarget(310,rand(-88,88),rand(-44,44),3+floor(random()*3));
   raid=rand(10,19)*(1-.22*stress)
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
 function hurt(n,cause,lethal=false,thermal=false){
  if(!hp||warp||(!thermal&&!lethal&&immune>0))return;
  const absorbed=min(armor,n);armor-=absorbed;
  hp=lethal?0:max(0,hp-(n-absorbed));
  if(!thermal||thermalAlarm<=time){
   if(thermal)thermalAlarm=time+.55;else immune=.69;flash=thermal?.26:.55;fx('injury')
  }
  if(!hp){death=cause;armor=0;burst(pos,red,29,true);fx('big')}
  hud()
 }
 function reticle(){
  if(touch&&aim&&shotId===null&&time-aimTimer>.25)aim=null;
  return aim||[cx,cy]
 }
 function gather(){
  drawList=[];
  for(const o of [...land,...rocks,...loot,...(sos?[sos]:[])]){
   const a=project(o.p),growth=o.radius||o.sos?1:min(1,o.age/(o.boss?1.36:o.kind?.42:.78));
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
 function pick(){
  const [x,y]=reticle();
  let target=null,offset=Infinity;
  const assist=aim?(touch?10:5):min(touch?28:20,min(w,h)*(touch?.053:.034));
  for(let i=drawList.length-1;i>=0;i--){
   const a=drawList[i],o=a.o;
   if(o.kind||a.z<8)continue;
   if(friendly(a)){
    if(touchBody(a,x,y))return target||a;
    continue
   }
   if(a.z>575||a.r<1||covered(a))continue;
   const d=hypot(x-a.x,(y-a.y)*(o.enemy?1.47:1)),extent=a.r*(o.enemy?1.05:.87);
   if(d<=extent)return a;
   if(d-extent<=assist&&d-extent<offset){target=a;offset=d-extent}
  }
  return target
 }
 function damage(a,power){
  const o=a.o;
  o.hit=.1;o.health-=power;
  if(o.health>0){burst(o.p,gold,o.r*.42,power>1);fx('hit');return}
  if(!o.enemy){recent.unshift(o.id);recent.length=min(recent.length,3)}
  if(o.boss){
   wins++;scheduleBoss();
   drop(['armor','jump','pulse','full'][floor(random()*4)],o.p);
   notice(tr('Флагман уничтожен','Flagship destroyed'))
  }else if(o.enemy&&random()<.47)drop('part',o.p);
  score+=o.points;kills++;
  const before=floor(energy/100);
  energy+=power>1?Math.ceil(o.charge*.38):o.charge;
  if(floor(energy/100)>before&&!o.boss)notice(tr('Суперзаряд +1','Super shot +1'),white,1.2);
  burst(o.p,o.enemy?red:gold,o.r,true);fx(o.heavy||o.boss?'big':'boom');
  popups.push({x:a.x,y:a.y,age:0,text:'+'+o.points});
  rocks.splice(rocks.indexOf(o),1)
 }
 function shoot(powerful=false){
  const a=pick(),[x,y]=reticle(),ray={x:a?.x??x,y:a?.y??y,t:powerful?.37:.091};
  if(powerful){
   energy-=100;superBeam=ray;superDelay=.58;recoil=.24;fx('pulse')
  }else{beam=ray;recoil=.108;delay+=.12;fx('fire')}
  if(a&&friendly(a)){
   const loss=min(score,powerful?300:50);
   score-=loss;notice(tr('Огонь по своим','Friendly fire')+(loss?'  -'+loss:''),red,1)
  }else if(powerful){
   // A direct hit takes 62 HP from a flagship. Nearby targets take splash damage.
   const impact=a?.o.p||position(220,(x-cx)*220/F,(cy-y)*220/F);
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
  boost--;warp=warpTime;departure=null;warpLength=805;
  for(;warpLength<2600;warpLength+=47){
   const p=position(warpLength,0,0);
   if(worlds.every(o=>o.mark||len(sub(p,o.pos).map(v=>v-period*Math.round(v/period)))>o.radius+(o.sun?164:95)))break
  }
  if(boss)scheduleBoss();
  if(sos)finishRescue(false);
  rocks=[];bolts=[];flashes=[];sparks=[];loot=[];heat=0;beam=superBeam=null;
  danger=4;raid=9;lootAt=time+rand(5,9);density=1;changeAt=time+rand(10,19);
  hud();fx('warp');notice(tr('Гиперскачок','Hyperjump'),white,warpTime)
 }
 // Rotate orthonormal camera axes in local space. No pole or pitch clamp.
 function steer(dt){
  const down=(a,b)=>Number(held.has(a)||held.has(b));
  const x=warp?0:clamp(joy[0]+down('KeyD','ArrowRight')-down('KeyA','ArrowLeft'),-1,1);
  const y=warp?0:clamp(joy[1]+down('KeyS','ArrowDown')-down('KeyW','ArrowUp'),-1,1);
  const horizontal=x*(.51+abs(x)*.81)*dt,vertical=-y*(.44+abs(y)*.65)*dt;
  const f=add(mul(forward,cos(horizontal)),right,sin(horizontal));
  right=unit(add(mul(right,cos(horizontal)),forward,-sin(horizontal)));
  forward=unit(add(mul(f,cos(vertical)),up,sin(vertical)));
  up=unit(add(mul(up,cos(vertical)),f,-sin(vertical)));
  bank+=(x-bank)*(1-exp(-8*dt));bob+=(y-bob)*(1-exp(-7*dt));
  if(x||y)skyDirty=true;
  pace=sos?.active?1.4:speed;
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
 function hazards(dt){
  heat=0;warning=null;
  if(warp)return;
  for(const body of land){
   if(body.mark)continue;
   const d=body.distance,edge=d-body.radius;
   if(body.sun){
    heat=clamp((171-d)/103,0,1);
    if(heat>0)hurt(heat*heat*195*dt,tr('Солнечный жар','Solar heat'),d<=68,true)
   }else if(edge<=hull){
    hurt(1000,body.station?tr('Столкновение со станцией','Station collision'):tr('Столкновение с планетой','Planet collision'),true)
   }else if(edge<158){
    const v=sub(body.p,pos),ahead=dot(v,forward);
    if(ahead>0&&d*d-ahead*ahead<(body.radius+hull)**2)warning=body
   }
  }
 }
 function finishRescue(ok){
  if(ok){departure={p:sos.p,sos:true,r:sos.r,roll:0,t:0};saved++;notice(tr('Экипаж спасён','Crew rescued'),mint,3);fx('get')}
  else if(sos.active){burst(sos.p,gold,18,true);notice(tr('Сигнал потерян','Signal lost'),red)}
  sos=null;sosAt=time+rand(165,325)
 }
 function rescue(dt){
  if(departure){
   departure.p=add(departure.p,forward,dt*(90+departure.t*195));
   departure.p=add(departure.p,up,dt*56);
   departure.roll-=dt*.31;
   if((departure.t+=dt)>2.2)departure=null
  }
  if(!sos&&time>=sosAt&&!boss){
   const p=position(350,rand(-65,65),rand(-30,30));
   if(blocked(p,40)){sosAt+=8;return}
   sos={p,r:12,sos:true,active:false,progress:0,integrity:100,reinforce:0};
   notice(tr('SOS · Нужна защита','SOS · Escort needed'),mint,3);fx('warn')
  }
  if(!sos)return;
  const d=len(sub(sos.p,pos));
  if(!sos.active){
   if(d<108)sos.active=true;
   else if(d>480||dot(sub(sos.p,pos),forward)<-80)finishRescue(false);
   return
  }
  sos.progress+=dt;
  if(sos.integrity<=0)return finishRescue(false);
  if(sos.progress>=15)return finishRescue(true);
  if((sos.reinforce-=dt)<=0){
   for(const sign of [-1,1]){
    const o=spawnTarget(251,sign*rand(45,92),rand(-45,53),random()<.6?3:4);
    if(o){o.attacking=sos;o.side=sign}
   }
   sos.reinforce=6.4
  }
 }
 function fireBolt(o,spread=0,torpedo=false){
  const victim=o.attacking===sos&&sos?.active?sos:null;
  const d=len(sub(o.p,victim?victim.p:pos)),t=max(.55,d/(torpedo?99:157));
  const point=victim?victim.p:position(pace*t,0,0);
  bolts.push({p:o.p,v:mul(sub(add(point,right,spread),o.p),1/t),age:0,torpedo,victim,
   damage:torpedo?24:o.boss?14:10})
 }
 function fight(o,dt){
  const t=o.age,defend=o.attacking===sos&&sos?.active;
  const side=sin(t*(o.boss?.66:o.type===3?1.36:.84)+o.angle);
  const x=defend?o.side*(58+side*18):o.wing&&boss?o.wing*(54+side*16):side*(o.boss?39:64);
  const y=sin(t*.88+o.tile)*(o.boss?16:29)+(o.boss?27:o.wing&&boss?-24:4);
  const z=defend?179:o.boss?221:o.type===3?137+29*side:o.type===4?178:230;
  const desired=sub(position(z,x,y),o.p);
  // Curved pursuit with a speed cap so a hard turn can break contact.
  const goal=add(mul(forward,pace),desired,min(1.1,98/max(1,len(desired))));
  o.v=add(o.v,sub(goal,o.v),1-exp(-dt*2.1));
  o.roll=side*.17;
  if((o.cool-=dt)>0||dot(sub(o.p,pos),forward)<40||len(sub(o.p,pos))>385)return;
  o.burst++;fx('enemy');
  if(o.boss){
   const torpedo=o.burst%3===0;
   for(const a of (torpedo?[-12,0,12]:[-36,-18,0,18,36]))fireBolt(o,a,torpedo);
   o.cool=torpedo?2.75:1.78
  }else if(o.type===3){
   fireBolt(o);o.cool=o.burst%2?.32:rand(2.65,3.4)
  }else if(o.type===4){
   for(const a of [-18,0,18])fireBolt(o,a);o.cool=rand(2.5,3.25)
  }else{
   fireBolt(o,0,true);o.cool=rand(3,4.2)
  }
 }
 function opponents(dt){
  rocks=rocks.filter(o=>{
   o.age+=dt;o.hit=max(0,o.hit-dt);o.angle+=o.spin*dt;
   if(o.enemy)fight(o,dt);
   o.p=add(o.p,o.v,dt);
   const d=len(sub(o.p,pos));
   let gone=d>660||o.age>(o.boss?145:o.enemy?37:32);
   if(d<o.r*.84+hull){
    hurt(o.damage,o.enemy?tr('Таран','Ship collision'):tr('Столкновение с ','Impact with ')+o.id);gone=true
   }
   if(!gone&&land.some(a=>!a.mark&&abs(a.distance-d)<a.radius+o.r+4&&len(sub(o.p,a.p))<a.radius+o.r*.46)){
    burst(o.p,gold,o.r,true);gone=true
   }
   if(gone&&o.boss)scheduleBoss();
   return !gone
  });
  bolts=bolts.filter(b=>{
   b.age+=dt;b.p=add(b.p,b.v,dt);
   if(len(sub(b.p,pos))<hull+(b.torpedo?3.5:1.5)){hurt(b.damage,tr('Вражеский огонь','Enemy fire'));return false}
   if(sos?.active&&b.victim===sos&&len(sub(b.p,sos.p))<sos.r){
    sos.integrity-=b.damage;burst(b.p,red,4);fx('hit');return false
   }
   return b.age<4.2&&!blocked(b.p,0)
  })
 }
 function step(dt){
  time+=dt;delay=max(-.01,delay-dt);superDelay-=dt;immune-=dt;
  recoil=max(0,recoil-dt);flash=max(0,flash-dt*1.45);
  if(news&&(news.t-=dt)<=0)news=null;
  if(beam&&(beam.t-=dt)<=0)beam=null;
  if(superBeam&&(superBeam.t-=dt)<=0)superBeam=null;
  steer(dt);hazards(dt);
  if(!hp)return;
  if(!warp){rescue(dt);encounters(dt);opponents(dt);if(hp)salvage(dt)}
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
  if(last&&elapsed<(touch?.030:.015)){frame=requestAnimationFrame(loop);return}
  last=ms;
  let dt=min(.09,elapsed);
  while(dt>0&&hp>0){
   const substep=min(dt,1/90);step(substep);dt-=substep;
   if((queued||held.has('Space')||shotId!==null)&&delay<=0&&hp>0&&!warp){
    gather();shoot();queued=false
   }
  }
  if(time>4.5&&!guide.hidden)guide.hidden=true;
  render();hum();
  if(hp<=0){lost();return}
  frame=requestAnimationFrame(loop)
 }
 function lost(){
  if(reduced){menu(true);return}
  clearInput();state='dying';bar.hidden=aux.hidden=true;flashes=[];
  const at=performance.now();
  function wreck(ms){
   if(state!=='dying')return;
   const t=(ms-at)/1000;
   if(t>=.72){menu(true);return}
   render();c.save();
   const a=project(pos);
   glow(a.x,a.y,shipW*1.5,'#ff6114',.45*(1-t));
   art.blast?.(c,a.x,a.y,t/.76,{id:7,big:true,seed:41,angle:.13,radius:shipW*.98});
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
   const a=r*(336/148);c.drawImage(o.pic,x-a,y-a,2*a,2*a)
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
  c.save();c.translate(cx,shipY+lift+(reduced?0:sin(time*2)*1.5+recoil*29));
  c.scale(shipW/200,shipW/200);c.rotate(bank*.48);
  c.transform(1,0,-bank*.18,1-bob*.2,0,0);
  glow(0,4,126,'#91b6e4',.22,47);
  if(armor>0){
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
   const stream=(warp?102:42)+sin(time*36+side)*4+approach*19;
   glow(29,26,18,'#ff6513',.96,stream*1.36);glow(29,18,34,'#ff9f25',.84,15);
   c.save();c.globalCompositeOperation='lighter';
   const plume=c.createLinearGradient(0,15,0,17+stream);
   for(const [a,s] of [[0,'#ffffff'],[.14,'#ffed99'],[.42,'#ff9015a0'],[1,'#fd460000']])plume.addColorStop(a,s);
   c.fillStyle=plume;c.beginPath();c.moveTo(19,16);c.lineTo(39,16);
   c.bezierCurveTo(36,22,34,28,29,17+stream);
   c.bezierCurveTo(24,28,22,22,19,16);c.fill();
   for(let j=0;j<4;j++)glow(29,21+j*stream*.14,6-j,'#ffb45a',.72-j*.14,stream*.17);
   line(20,16,38,16,gold,5);line(21,16,37,16,white,2.4);
   glow(29,19,13,'#ffdf80',1,18);c.restore();c.restore()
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
  const titan=o.boss,wide=o.type===4,heavy=o.type===5,ally=o.sos;
  const tint=ally?mint:heavy?'#ffb741':titan?'#ff5261':red;
  const plate=c.createLinearGradient(0,-36,0,25);
  plate.addColorStop(0,ally?'#afcfd2':heavy?'#958272':wide?'#827899':'#7c8594');
  plate.addColorStop(.45,ally?'#55737b':heavy?'#65584b':wide?'#514b67':'#40485a');
  plate.addColorStop(1,'#10141c');
  c.rotate(o.roll||0);
  for(const side of [-1,1]){
   c.save();c.scale(side,1);
   glow(77,0,38,tint,ally?.35:.43,15);
   if(titan){
    poly('#151622',0,-27,46,-18,102,-43,92,-11,108,3,88,28,52,15,23,28,0,22);
    poly(plate,27,-16,105,-45,90,-16,55,-4,13,-6);
    poly('#242739',35,7,104,2,87,25,54,10);
    poly('#3a3649',22,-1,76,0,61,14,20,28);
    poly('#101320',42,-15,99,-39,80,-16,53,-8);
    for(let i=0;i<7;i++){
     const x=36+i*8;
     line(x,-10-i*2.8,x+3,-9-i*2.8,tint,1.6);
     line(x+2,-6-i*2.8,x+4,-3-i*2.8,'#78819a',1.2);
     line(x,9,x+2,15,'#11151f',2)
    }
    line(43,-20,99,-41,'#a4aabd',.91);
    line(54,13,86,25,'#6f5363',1.3);
    for(const x of [36,65,88]){
     circle(x,1,6,'#818592',2);circle(x,1,4,'#050713',4);glow(x,1,10,tint,.82)
    }
   }else if(heavy||ally){
    poly('#1a1a29',0,-21,37,-14,68,-29,89,-23,98,13,62,31,22,19,0,29);
    poly(plate,14,-14,61,-21,78,-9,45,6,15,5);
    poly(plate,58,24,83,-13,96,12);
    line(65,-20,81,-17,'#bdaf98',3);
    circle(48,3,16,'#070b14',8);circle(48,3,12,tint,2);
    glow(48,3,24,tint,.78)
   }else if(wide){
    poly('#22202e',0,-19,99,-34,79,4,88,28,39,9,15,21,0,16);
    poly(plate,12,-17,100,-35,66,-8,27,0);
    poly('#38384b',34,6,68,1,91,28);
    line(68,-26,93,-31,'#c2bdcc',3);line(41,-7,73,-12,tint,3)
   }else{
    poly('#111423',0,17,25,-6,67,-15,94,-45,90,-5,38,18,15,14);
    poly(plate,9,-5,67,-18,96,-49,81,-9,42,4);
    line(69,-18,94,-45,'#b4b8c7',3);
    poly('#464e60',25,9,79,-1,50,12,36,32);
    line(44,6,74,-1,tint,3)
   }
   const x=wide?72:heavy?47:63;
   glow(x,1,o.cool<.45?35:14,tint,.94);line(x-4,0,x+4,0,white,2);
   c.restore()
  }
  poly('#242a39',-39,-4,-20,-25,0,-33,20,-25,39,-4,24,19,0,32,-24,19);
  poly(plate,-31,-7,-14,-23,0,-27,14,-23,31,-7,0,14);
  poly('#050811',-25,-9,-11,-21,12,-21,25,-9,0,0);
  line(-18,-11,0,-6,tint,3);line(18,-11,0,-6,tint,3);
  poly('#111320',-19,7,0,13,19,7,0,29);
  glow(0,-6,22,tint,.93,10);
  if(titan)for(let j=0;j<3;j++)line(-10+j*3,13+j*4,10-j*3,13+j*4,tint,1.5)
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
 function cargo(a){
  const {x,y,o}=a,[name,tint]=pickups[o.kind],s=min(26,max(7,a.r));
  c.save();c.translate(x,y);c.globalAlpha=min(1,o.age*3);
  glow(0,0,s*2.8,tint,.47+sin(time*5)*.13);
  c.scale(s/10,s/10);poly('#091c26',-10,-5,-5,-10,5,-10,10,-5,10,5,5,10,-5,10,-10,5);
  c.strokeStyle=tint;c.lineWidth=1.1;c.stroke();
  if(o.kind==='part'||o.kind==='full'){
   line(-5,0,5,0,tint,3);line(0,-5,0,5,tint,3);
   if(o.kind==='full')circle(0,0,7,tint,1)
  }else if(o.kind==='jump'){
   for(let i of [-3,2]){line(-5,i+2,0,i-2,tint,1.8);line(5,i+2,0,i-2,tint,1.8)}
  }else if(o.kind==='armor')poly(tint,-6,-5,0,-7,6,-5,5,3,0,7,-5,3);
  else poly(white,2,-8,-6,1,0,1,-2,8,6,-2,0,-2);
  c.restore();
  if(a.z<240&&!covered(a))label(name,x,y-s-6,tint,11)
 }
 function targetMark(a,target){
  const {x,y,r,o}=a;
  const hot=o.enemy||o.incoming,lock=a===target;
  if(r<2||(!lock&&!hot)||covered(a)||a.z<18)return;
  const color=hot?red:cyan,s=max(r*1.04,13),height=o.enemy?s*.61:s;
  c.save();c.globalAlpha=lock?.69:.38;
  for(let i=0;i<4;i++){
   const u=i*PI/2+PI/4;
   circle(x,y,s,color,1.36,u-.19,u+.19)
  }
  c.globalAlpha=lock?.93:.74;
  const tag=o.heavy?tr('Тяжёлый ','Heavy ')+o.id:o.id;
  if(!o.boss)label(tag,x,y-height-8,hot?'#ffc1a6':white,11);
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
   const tint=b.torpedo?'#ff9639':red;
   line(v.x,v.y,a.x,a.y,tint,clamp(a.k*.75,2,9));glow(a.x,a.y,min(64,a.k*7),tint,1);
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
 function radar(){
  if(touch||w<700||h<430)return;
  const r=clamp(w*.046,39,66);
  c.save();c.translate(r+max(20,.03*w),h-r-max(18,h*.04));
  c.fillStyle='#041124a8';circle(0,0,r,'#a5d3ff6b');c.fill();
  circle(0,0,r*.56,'#a5d3ff39');line(0,0,r*.65,-r*.74,'#a5d3ff38');line(0,0,-r*.65,-r*.74,'#a5d3ff38');
  for(const o of [...rocks,...loot,...land,...(sos?[sos]:[])]){
   const v=sub(o.p,pos),x=dot(v,right)/420*r,y=-dot(v,forward)/420*r;
   if(hypot(x,y)>r-3)continue;
   if(o.radius){if(!o.mark)circle(x,y,o.radius*r/420,o.sun?gold:'#bce6ff72',1);continue}
   const d=o.boss||o.sos?3:1.55;
   c.fillStyle=o.kind?pickups[o.kind][1]:o.sos?mint:o.enemy||o.incoming?red:'#b8d7ef';
   c.fillRect(x-d,y-d,d*2,d*2)
  }
  poly(cyan,-4,4,0,-6,4,4,0,2);c.restore()
 }
 function display(){
  const target=pick(),[x,y]=reticle(),tint=target?(friendly(target)?red:gold):cyan;
  for(const a of drawList)if(a.o.health)targetMark(a,target);
  if(target&&!aim&&!friendly(target))circle(target.x,target.y,2,gold,1.4);
  else{
   circle(x,y,2,tint,1.6);
   for(let i=0;i<4;i++){
    const t=i*PI/2,r=13+recoil*38;
    circle(x,y,r,tint,1.25,t-.43,t+.43);
    line(x+(r+3)*cos(t),y+(r+3)*sin(t),x+(r+8)*cos(t),y+(r+8)*sin(t),tint,1.4)
   }
  }
  for(const p of popups){
   c.globalAlpha=clamp((.85-p.age)*3,0,1);label(p.text,p.x,p.y-28-p.age*54,gold,16);c.globalAlpha=1
  }
  radar();
  const top=max(h*.136,h<480?73:91),half=min(w*.27,146);
  if(boss||sos){
   const text=boss?boss.id+'  '+boss.health+' / '+boss.life:
    sos.active?tr('Защита · ремонт ','Escort · repairs ')+floor(sos.progress/15*100)+'%':
    tr('SOS · Сближение  ','SOS · Approach  ')+Math.ceil(len(sub(sos.p,pos)));
   label(text,cx,top,boss?white:mint,12);
   const f=boss?boss.health/boss.life:sos.integrity/100;
   line(cx-half,top+10,cx+half,top+10,'#233044',5);
   line(cx-half,top+10,cx+half*(2*clamp(f,0,1)-1),top+10,boss?red:mint,3);
   const p=project((boss||sos).p);
   if(sos&&p.z>0&&p.x>20&&p.x<w-20&&p.y>40&&p.y<h-40){
    circle(p.x,p.y,p.k*sos.r+7,mint,.9);label('SOS',p.x,p.y-p.k*sos.r-11,mint,12)
   }else if(p.z<0||p.x<15||p.x>w-15||p.y<20||p.y>h-25){
    const angle=Math.atan2(p.y-cy,p.x-cx);
    c.save();c.translate(cx+cos(angle)*min(w*.4,h*.29),cy+sin(angle)*h*.21);c.rotate(angle);
    poly(boss?red:mint,-6,-6,7,0,-6,6);c.restore()
   }
  }
  if(heat>0||warning){
   const y=top+(boss||sos?37:7);
   const amount=warning?1:heat;
   glow(cx-66,y-4,12+amount*18,red,.62+amount*.38);
   circle(cx-66,y-4,3.5+amount*2,red,2);
   label(heat>0?tr('Жар ','Heat ')+Math.ceil(heat*100)+'%':tr('Столкновение','Impact ahead'),cx+5,y,heat<.45&&!warning?gold:'#ff8f7c',13)
  }else if(news)label(news.text,cx,top+(boss||sos?36:4),news.color,13);
  if(flash>0||heat>0){
   c.globalAlpha=min(.76,flash*(reduced?.36:1)+heat*.53);
   c.fillStyle=damageShade;c.fillRect(0,0,w,h);c.globalAlpha=1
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
  for(const d of dust){
   const {x,y,z,k}=project(d);
   if(z<4||x<0||x>w||y<0||y>h)continue;
   const t=min(.082,1.6/z);
   line(x,y,x+(cx-x)*t,y+(cy-y)*t,'#c4e5ff99',min(1.6,k*.35))
  }
  gather();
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
   if(warp)tunnel(warp/warpTime);else display()
  }
  if(hp>0)player()
 }
};
