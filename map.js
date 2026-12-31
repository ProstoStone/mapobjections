(function(){
'use strict';
const DATA=mapCatalogue;
const english=document.documentElement.lang==='en';
const tr=(ru,en)=>english?en:ru;
const assets={
  "sky": "assets/sky.webp",
  "sun": "assets/sun.webp",
  "worlds": "assets/worlds.webp",
  "rocks": "assets/rocks.webp",
  "portrait": "assets/portrait.webp"
};
'use strict';
const {sin,cos,abs,min,max,sqrt,hypot,PI,pow,exp,round,floor,atan2}=Math, TAU=2*PI,D=PI/180,
 unit=(x)=>max(0,min(1,x)),limit=(x,a,b)=>max(a,min(x,b)),
 mix=(x,y,t)=>x+(y-x)*t, ease=t=>(t=unit(t),t*t*(3-2*t)),phase=(x)=>atan2(sin(x),cos(x)),
 adj=(a,b)=>a+phase(b-a), tau=t=>(t%TAU+TAU)%TAU;
let seed=28374;
function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const pad=(n,c=2)=>('00'+n).slice(-c), key=n=>'CR-'+pad(n,3);
const size=(w,h)=>{let o=document.createElement('canvas');o.width=w;o.height=h;return o};
const $=id=>document.getElementById(id), cvs=$('universe'), bg=$('space');let c=cvs.getContext('2d',{alpha:true}), sky=bg.getContext('2d',{alpha:false});
let tex={},surface;
let W=1400,H=900,pix=1,cx,cy,scale,sx,sy,ux,uy,sz,foo=0,ori=0;
let panX=0,panY=0,wantedX=0,wantedY=0,swipeX=0,swipeY=0;
let narrow=false, small=false, pocket=false,system=true;
const modeNames=tr(['Орбиты','Сфера','Секторы','Голограмма'],['Orbits','Sphere','Sectors','Hologram']);
const titleCore=tr('Явление','Phenomenon'),golds='#ffcd75',pale='#fff0c1',cold='#7cdfef';
const RX=[119,145,171,197,223],Th=['I','II','III','IV','V'];
const palette=['#ff9569','#72c9ce','#679bff','#ebb38e','#e8bf7b','#f4ddac','#8be4dd'];
const LOCS=DATA.blocks.map((name,i)=>({id:''+(i+1),name,kind:'sector',i,hue:palette[i],a:(205+i*360/7)*D,r:[417,437,417,436,408,403,411][i],rad:[34,39,37,43,33,38,34][i]}));
const HUB={id:'core',i:0,kind:'core',name:titleCore,hue:golds}; 
const NODES=Th.map((n,i)=>({id:'T'+(i+1),kind:'shell',i,name:tr('Тезис ','Thesis ')+(i+1),text:DATA.thesis[i],hue:golds,a:[-157,-60,12,126,198][i]*D,r:RX[i]}));
const FAR=[
 ['term',tr('Термины','Terms'),259,148],['mf',tr('Монофеноменализм','Monophenomenalism'),299,328],['rk',tr('Рабочая карта','Working Map'),528,186],
 ['ex',tr('Примеры','Examples'),560,22],['art',tr('Статьи','Articles'),598,285],['res',tr('Исследования','Research'),646,153]
].map(([id,name,r,a],i)=>({id,kind:'sat',i,name,hue:'#a0c5e0',r,a:a*D}));
const allNodes=[HUB,...NODES,...LOCS,...FAR],DICT=Object.fromEntries(allNodes.map(o=>[o.id,o]));
const MF=DICT.mf;
MF.hue='#bcaaff';
// On the raised hologram the station and Neptune would otherwise coincide.
const stationAngle=()=>MF.a+19*D*holo;
const sect=t=>t[0]==='F'?'mf':/^[1-7]\./.test(t)?t[0]:t;
const items=DATA.items;
for(let o of allNodes){
 o.items=items.filter(t=>sect(t.main)===o.id);
 o.links=items.filter(t=>o.kind==='core'?t.targets.some(v=>v[0]==='T'):sect(t.main)===o.id||t.targets.some(v=>sect(v)===o.id));
 o.sub=o.kind==='sector'?Object.keys(DATA.paras).filter(t=>t[0]===o.id):[];
}
const src=id=>items[id-1];
const linked=new Map();
function byPara(t){if(!linked.has(t))linked.set(t,items.filter(b=>b.targets.includes(t)));return linked.get(t)}
const glowCache={};
function glow(color,x,y,r,a=1,squash=1){
 if(a<=.001||r<.4||x+r<0||x-r>W||y+r*squash<0||y-r*squash>H)return;
 const dim=mode===1&&r*pix*max(squash,1)<25?48:192,key=color+dim;
 if(!glowCache[key]){
  const m=dim/2,s=size(dim,dim),g=s.getContext('2d'),g1=g.createRadialGradient(m,m,.1,m,m,m);
  for(let [t,l] of [[0,'ff'],[.065,'de'],[.18,'8b'],[.37,'3f'],[.57,'17'],[.8,'06'],[1,'00']])g1.addColorStop(t,color+l);
  g.fillStyle=g1;g.fillRect(0,0,dim,dim);glowCache[key]=s;
 }
 let aa=c.globalAlpha;c.globalAlpha=aa*unit(a);
 c.drawImage(glowCache[key],x-r,y-r*squash,2*r,2*r*squash);
 c.globalAlpha=aa;
}
function dot(x,y,r,color,a=1){
 if(r<.1||a<.002)return;
 c.globalAlpha=unit(a);c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=color;c.fill();c.globalAlpha=1;
}
function ring(x,y,r,color,wd,alpha,start=0,end=TAU){
 if(r<.1||alpha<=.002)return;
 c.beginPath();c.arc(x,y,r,start,end);stroke(color,wd,alpha);
}
function stroke(color,wd=1,alpha=1){c.globalAlpha=unit(alpha);c.lineWidth=wd;c.strokeStyle=color;c.stroke();c.globalAlpha=1}
function seg(x,y,X,Y,color,w=1,a=1){c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);stroke(color,w,a)}
function poly(points,fill,alpha,strokeCol=null,wd=.8){
 c.globalAlpha=unit(alpha);c.beginPath();
 for(let [x,y] of points)c.lineTo(x,y); c.closePath();
 if(fill){c.fillStyle=fill;c.fill()}
 if(strokeCol){c.strokeStyle=strokeCol;c.lineWidth=wd;c.stroke()}
 c.globalAlpha=1;
}
function textLabel(str,x,y,fs,color,opacity=1,space=0,weight=700,align='center',mono=false){
 if(opacity<.02)return;
 c.font=weight+' '+fs+'px '+(mono?'monospace':'Orbit, Arial, sans-serif');c.textBaseline='middle';c.textAlign=align;
 c.lineJoin='round';c.lineWidth=3.5;c.strokeStyle='rgba(2,7,15,.55)';c.globalAlpha=unit(opacity);
 c.fillStyle=color;
 if(!space||!('letterSpacing' in c)){c.strokeText(str,x,y);c.fillText(str,x,y)}
 else{c.letterSpacing=space+'px';c.strokeText(str,x,y);c.fillText(str,x,y);c.letterSpacing='0px'}
 c.globalAlpha=1;
}
function starpoint(x,y,r,color,a=1){
 c.globalAlpha=unit(a);c.globalCompositeOperation='lighter';
 glow(color,x,y,r*6,.83);glow(color,x,y,r*11,.38,.06);glow(color,x,y,r*.54,.64,10);c.globalCompositeOperation='source-over';dot(x,y,r,'#fff6dc',a)
}
let anim=0,played=0,nowS=0,redo=true,paused=false,mode=0,normal=1,flat=0,sphere=0,holo=0;
let active=null,para=null,focused=null,action=null,camFocus=null,camAmt=0;
let zoom=1,targetZoom=1,yaw=0,inclination=.614,targetIncl=.614,targetYaw=0, vx=0,vy=0,destZ=0;
let moX=0,moY=0,calm=false,gesture=false,selected=0,hover=null,hoverKey='',enabledLabels=true;
let markers=[],hot=[],pointMap=new Map(),trav=null,pinned=null;
let sw=1,sh=1,cg=0,sg=0,ci,si,cameraDistance,zBase=0,topMargin=70;
const aspect=()=>W/H;
function dimensions(){
 pocket=H<510;narrow=touchMap?touchPortrait:W<790&&!(pocket&&W>=590);small=W<610;
 topMargin=pocket?48:small?57:74;
}
function pitch(m){return m===2?PI/2:m===1?.35:m===3?.492:small&&H>W?.88:.626}
function persp(){return small?.045:.115}
function calc(){
 dimensions();sphere=blend[1];flat=blend[2];holo=blend[3];normal=blend[0];
 let room=W/(small?1060:narrow?1170:1330);
 let high=H/(pocket?790:852);
 let horb=min(room,high*1.03/(.8+.2*sin(inclination)));
 let compact=min(W/(small?1120:1180),H/(pocket?1190:1240));
 let globe=min(W/(small?1090:1240),H/1040);
 let holoS=min(W/(small?1180:1310),H/916);
 let k=normal*horb+flat*compact+sphere*globe+holo*holoS;
 scale=zoom*k;
 cx=W*.5;cy=H*(.458+.011*flat+.018*sphere+.04*holo+(small?.008:0));
 if(pocket)cy=H*.47;
 if(touchMap){
  const height=touchBottom-touchTop;
  const span=normal*(touchPortrait?950:737)+flat*1100+sphere*1070+holo*875;
  scale=zoom*min(k,height/span);
  cy=touchTop+height*(.49-.012*sphere-.02*holo);
 }
 ci=cos(inclination);si=sin(inclination);cg=cos(yaw);sg=sin(yaw);
 cameraDistance=4300;zBase=0;sx=cx+panX;sy=cy+panY;
 let focus=camFocus||HUB;
 if(camAmt>.00001){
  let q=atNode(focus);
  let tx=narrow?W*.5:(W-(panel.classList.contains('wide')?min(W*.486,690):pocket?286:limit(W*.315,320,408)))*.5;
  let ty=narrow?H*(panel.classList.contains('wide')?.236:H<=660&&small?.315:.296):H*.47;
  if(touchMap){
   tx=touchPortrait?cx:touchLeft+(W*.52-touchLeft)*.5;
   ty=touchPortrait?(touchTop+sheetTop)*.5:H*.50
  }
  sx+=camAmt*(tx-q.x)+swipeX;sy+=camAmt*(ty-q.y)+swipeY;
 }
}
function project(x,y,z){
 let u=x*cg-z*sg,v=z*cg+x*sg,d=v*ci+y*si;
 let fac=scale/(1-d/cameraDistance);
 return {x:sx+u*fac,y:sy+(v*si-y*ci)*fac,z:d,k:fac};
}
function coord(r,t,y=0,tilt=0,az=0){
 if(!tilt)return project(r*cos(t),y,r*sin(t));
 let ct=r*cos(t-az),st=r*sin(t-az),v=st*cos(tilt);
 return project(ct*cos(az)-v*sin(az),y+st*sin(tilt),ct*sin(az)+v*cos(az));
}
function altitude(r){return (165-r*.56)*holo}
function arr(r,t,y=0,tilt=0,az=0){return coord(r,t,altitude(r)+y,tilt,az)}
function tiltS(i){return sphere*(.74+.1*sin(i*1.7))}
function plane(id,t,r,lh=0){
 let o=DICT[id],incl=0,az=0,e=0;
 if(o?.kind==='shell'){incl=sphere*(o.i-1.6)*.33;az=o.i*1.71}
 else if(o?.kind==='sector'){incl=tiltS(o.i);az=o.a+[1,-1,.52,-1,1,-1.15,.85][o.i];e=(o.i%2?7:-4)*holo}
 else if(o?.kind==='sat'){incl=sphere*(o.i%2?1:-1)*.84;az=o.i*1.1}
 return arr(r,t,lh+e,incl,az);
}
function atNode(o){
 if(o.kind==='core')return arr(0,0);
 let a=o===MF?stationAngle():o.a;
 
 let r=o.kind==='sector'?mix(o.r,401,flat):o.r;
 return plane(o.id,a,r);
}
// A circle in perspective. Twelve cubic arcs keep the paths on their projected
// orbits, including edge-on views. The scale ratios recover the tangents before projection.
const arcCount=12,arcAngle=TAU/arcCount,arcHandle=2*Math.tan(arcAngle/4)/(3*sin(arcAngle));
const arcPoints=new Array(arcCount);
function projectedRing(ctx,point){
 const pts=arcPoints,n=arcCount;
 for(let i=0;i<n;i++)pts[i]=point(i*arcAngle);
 for(let i=0;i<n;i++){
  const p=pts[i],a=pts[(i+n-1)%n],b=pts[(i+1)%n],t=arcHandle*p.k;
  p.dx=t*((b.x-p.x)/b.k+(p.x-a.x)/a.k);
  p.dy=t*((b.y-p.y)/b.k+(p.y-a.y)/a.k)
 }
 ctx.moveTo(pts[0].x,pts[0].y);
 for(let i=0;i<n;i++){
  const a=pts[i],b=pts[(i+1)%n];
  ctx.bezierCurveTo(a.x+a.dx,a.y+a.dy,b.x-b.dx,b.y-b.dy,b.x,b.y)
 }
 ctx.closePath()
}
function orbitPath(r,a=0,b=TAU,id=null,rev=false,steps=0,shift=0){
 if(sphere===1&&a===0&&b===TAU&&!rev&&!steps){
  projectedRing(c,t=>plane(id,t,r,shift));return
 }
 let count=steps||max(3,Math.ceil(abs(b-a)*max(18,19*sqrt(zoom))));
 for(let i=0;i<=count;i++){let t=a+(b-a)*i/count,p=plane(id,t,r,shift);if(!i&&!rev)c.moveTo(p.x,p.y);else c.lineTo(p.x,p.y)}
}
function orb(r,ink,width,alpha,a=0,b=TAU,id=null,shift=0){
 if(alpha<.006)return;
 c.beginPath();orbitPath(r,a,b,id,false,0,shift);stroke(ink,width,alpha);
}
function patch(i,r1,r2,a1,a2,color,alpha,bd=null,w=.6){
 if(alpha<.005)return;
 c.beginPath();orbitPath(r1,a1,a2,i);orbitPath(r2,a2,a1,i,true);c.closePath();c.globalAlpha=unit(alpha);
 c.fillStyle=color;c.fill();c.globalAlpha=1;
 if(bd)stroke(bd,w,min(1,alpha*3));
}
function guide({x,y},radius,clr,a=1){
 let r=radius;c.beginPath();for(let i=0;i<4;i++){let t=PI/2*i;c.moveTo(x+cos(t-.408)*r,y+sin(t-.408)*r);c.arc(x,y,r,t-.408,t+.408)}stroke(clr,1.3,a);
}
function mark(o,x,y,r,z=1){
 if(x>-r&&y>-r&&x<W+r&&y<H+r)markers.push({o,x,y,r,z});
}
const stars=Array.from({length:180},(_,i)=>({u:rnd(),v:rnd(),z:rnd(),d:rnd(),s:rnd()*TAU}));
let lastSky='',skyWidth,skyHeight,skyX,skyY,portraitSky;
// Keep texture density independent of the visible browser area.
function frameSky(){
 portraitSky=touchMap?touchPortrait:W/H<.93;
 const phone=touchMap&&Math.min(screen.width,screen.height)<=540;
 const density=phone?(portraitSky?.55:.42):1;
 const image=portraitSky?tex.portrait:tex.sky;
 if(!image)return;
 skyWidth=image.naturalWidth*density;skyHeight=image.naturalHeight*density;
 skyX=round((W-skyWidth)/2);skyY=round((H-skyHeight)/2);
}
let skyYaw=0,skyTilt=0;
function background(){
 if(mode!==1){skyYaw=sin(yaw*.56);skyTilt=inclination-.6}
 let off=skyYaw,ky=skyTilt;
 let k=round(120*off),y=round(ky*54),idx=[W,H,k,y,round(holo*40)].join('/');
 if(!tex.sky||idx===lastSky)return;
 lastSky=idx;
 sky.setTransform(pix,0,0,pix,0,0);sky.fillStyle='#030610';sky.fillRect(0,0,W,H);
 frameSky();
 const img=portraitSky?tex.portrait:tex.sky;
 const sw=skyWidth,sh=skyHeight;
 const x=skyX+round(off*sw*.02),top=skyY+round(ky*sh*.025);
 sky.globalAlpha=1-.73*holo;
 // Reflect only outside the original frame on extra-wide or tall displays.
 for(let i=floor(-x/sw);i<Math.ceil((W-x)/sw);i++){
  for(let j=floor(-top/sh);j<Math.ceil((H-top)/sh);j++){
   sky.save();
   sky.translate(x+(i+(i&1))*sw,top+(j+(j&1))*sh);
   sky.scale(i&1?-1:1,j&1?-1:1);
   sky.drawImage(img,0,0,sw,sh);
   sky.restore()
  }
 }
 sky.globalAlpha=1;
 let v=sky.createRadialGradient(W*.5,H*.47,0,W*.5,H*.48,hypot(W,H)*.57);
 v.addColorStop(0,'rgba(2,5,12,.16)');v.addColorStop(.64,'rgba(2,5,12,.02)');v.addColorStop(1,'rgba(1,4,10,.64)');
 sky.fillStyle=v;sky.fillRect(0,0,W,H)
}
function stardust(){
 for(let {u,v,z,d,s} of stars){
  let x=((u+.5+.04*sin(yaw+z*2)*z+anim*.00014*(.6+z))%1)*skyWidth+skyX;
  let y=((v+1+.05*(inclination+.2)*z+anim*.000014)%1)*skyHeight+skyY;
  if(x< -14||y< -14||x>W+14||y>H+14)continue;
  let alpha=unit((.14+.68*z)*(.71+.23*sin(s+anim*(.31+z*.83))))*(1-.65*holo);
  if(d>.996)starpoint(x,y,.5+z*.7,'#8dcfff',alpha);
  else dot(x,y,.24+.55*d,d<.82?'#daecff':'#ffce99',alpha);
 }
}
function sun(p,r){
 let x=p.x,y=p.y;
 if(x+r*6<0||x-r*6>W||y+r*6<0||y-r*6>H)return;
 c.globalCompositeOperation='lighter';
 let breathe=1+.026*sin(anim*1.7);
 glow('#fe7008',x,y,r*6,.47*breathe);
 glow('#ff9f2d',x,y,r*3.35,.76);
 glow('#ff7900',x,y,r*1.92,.8);
 glow('#ff9f43',x,y,r*6,.39,.033);
 glow('#ffd088',x,y,r*4,.31,.011);
 c.globalCompositeOperation='source-over';dot(x,y,r*.997,'#080400');c.globalCompositeOperation='lighter';
 c.save();c.translate(x,y);c.rotate(-anim*.024);
 let size=r*448/274,solar=tex.solar&&r*pix<102?tex.solar:tex.sun;
 c.globalAlpha=.978-.596*holo;
 c.drawImage(solar,-size,-size,size*2,size*2);
 c.rotate(.42+.054*anim);
 c.globalAlpha=.045*breathe;c.drawImage(solar,-size*1.025,-size*1.025,size*2.05,size*2.05);
 c.restore();
 c.globalAlpha=1;
 c.globalCompositeOperation='source-over';
 if(holo>.01){
  dot(x,y,r,'#e8861d',holo*.75);
  gridOrb(x,y,r,'#fff099',holo,.38,anim*.24);
 }
}
let buffers=new Map(),planetRefresh=0;
// Lighting depends on dot products. Share lookup tables across all seven planets.
let lighting;
function lightTables(){
 if(lighting)return lighting;
 const diffuse=new Float32Array(4097),haze=new Float32Array(4097),shine=new Float32Array(2049);
 for(let i=0;i<=4096;i++){
  const d=(i-2048)/2048;
  diffuse[i]=pow(unit(d+.05),.66);
  haze[i]=exp(-abs(d)*6)*.095;
  if(i<=2048)shine[i]=pow(i/2048,22)
 }
 return lighting={diffuse,haze,shine}
}
// Cache projected texture coordinates and surface normals until the raster size changes.
function planetMesh(rad,id,angle,raw){
 const n=rad*2,total=n*n;
 const z=new Float32Array(total),u=new Float32Array(total),row=new Uint32Array(total);
 const ca=cos(angle),sa=sin(angle),offset=[.54,.54,.603,.48,.56,.58,.55][id];
 for(let j=0,k=0;j<n;j++){
  const y=(j+.5)/rad-1;
  for(let i=0;i<n;i++,k++){
   const x=(i+.5)/rad-1,sq=1-x*x-y*y;
   if(sq<=0)continue;
   const depth=z[k]=sqrt(sq);
   u[k]=(atan2(x*ca-y*sa,depth)/TAU+offset)*768;
   const v=min(383,floor((Math.asin(y*ca+x*sa)/PI+.5)*384));
   row[k]=(v+id*384)*768*4;
   raw[k*4+3]=min(255,sq*rad*168)
  }
 }
 return {z,u,row}
}
function shadePlanet(p,r,o,center){
 let rad=limit(round(r*pix*1.09),13,175),id=o.i;
 let img=buffers.get(id);
 const cached=mode===1;
 if(cached){
  // Reuse each raster across changes in perspective and small changes in zoom.
  const bound=active===o?152:96;
  rad=min(rad,bound);
  if(img?.mesh&&img.r<=bound&&img.r>=rad*.92&&img.r<=rad*1.65)rad=img.r;
  else rad=min(bound,Math.ceil(rad*1.1/8)*8)
 }
 let az=atan2(center.y-p.y,center.x-p.x),ph=limit((center.z-p.z)/o.r*.56+.32,-.09,.81);
 let spin=anim*.0023+yaw*.087,angle=[-.28,.28,-.18,.12,-.4,.31,1.21][id];
 let sign=[cached,rad,round(az*56),round(ph*40),round(spin*216+(cached?id/7:0))].join();
 // Only positions and silhouettes have to change on every drag frame. Refresh
 // each visible texture in turn. Release, pause and selection use current lighting.
 if(cached&&gesture&&tagged&&img?.mesh&&img.r===rad){
  const age=(id-planetRefresh+7)%7;
  if(age>=2&&abs(ph-img.phase)<.35&&abs(phase(az-img.angle))<.6){
   c.drawImage(img.c,p.x-r,p.y-r,2*r,2*r);return
  }
 }
 if(!img||img.sig!==sign){
  if(!img||img.r!==rad||cached!==!!img.mesh){
   let sc=size(rad*2,rad*2),ct=sc.getContext('2d');
   img={c:sc,ct,r:rad,buf:ct.createImageData(2*rad,2*rad)};
   if(cached)img.mesh=planetMesh(rad,id,angle,img.buf.data);
   buffers.set(id,img)
  }
  img.sig=sign;img.angle=az;img.phase=ph;
  let raw=img.buf.data;
  let la=sqrt(1-ph*ph),lx=cos(az)*la,ly=sin(az)*la;
  let ca=cos(angle),sa=sin(angle);
  const specular=id===1?.6:.18,mesh=img.mesh,table=mesh&&lightTables();
  const shift=(spin-floor(spin))*768;
  let tt=palette[id],tint=[1,3,5].map(i=>parseInt(tt.slice(i,i+2),16));
  for(let j=0,l=0;j<2*rad;j++){
   let yy=(j+.5)/rad-1;
   for(let i=0;i<2*rad;i++,l+=4){
    const xx=(i+.5)/rad-1,k=l>>2;
    let z,idx,light,haze,spec,rel;
    if(mesh){
     z=mesh.z[k];if(!z)continue;
     idx=mesh.row[k]+4*(floor(mesh.u[k]+shift)%768);
     rel=xx*lx+yy*ly+z*ph;
     const d=limit(round(rel*2048)+2048,0,4096);
     light=table.diffuse[d];haze=table.haze[d];
     spec=table.shine[round(unit(2*rel*z-ph)*2048)]*specular
    }else{
     z=1-yy*yy-xx*xx;
     if(z<0){raw[l+3]=0;continue}z=sqrt(z);
     rel=xx*lx+yy*ly+z*ph;
     const alt=yy*ca+xx*sa,lon=atan2(xx*ca-yy*sa,z);
     const tx=floor((lon/TAU+spin+[.54,.54,.603,.48,.56,.58,.55][id]+10)%1*768);
     const ty=min(383,floor((Math.asin(alt)/PI+.5)*384));
     idx=((ty+id*384)*768+tx)*4;
     light=pow(unit(rel+.05),.66);
     haze=exp(-abs(rel)*6)*.095;spec=pow(unit(2*rel*z-ph),22)*specular;
     raw[l+3]=min(255,z*z*rad*168)
    }
    const edge=1-z,sq=edge*edge,fourth=sq*sq;
    const rim=edge*sq*max(.23,.94+rel*.92),limb=fourth*fourth*.41;
    let ambient=.085+.07*(1-z);
    raw[l]=surface[idx]*(ambient+1.23*light)+tint[0]*(rim*.65+haze)+spec*195+55*limb;
    raw[l+1]=surface[idx+1]*(ambient+1.08*light)+tint[1]*(rim*.94+haze)+spec*184+53*limb+3;
    raw[l+2]=surface[idx+2]*(ambient+.94*light)+tint[2]*(rim*1.16+haze)+spec*161+55*limb+9;
   }
  }
  img.ct.putImageData(img.buf,0,0);
 }
 c.drawImage(img.c,p.x-r,p.y-r,2*r,2*r);
}
function rings(p,r,o,front){
 let id=o.i,alpha=1-.81*holo,color=id===5?'#e1c49b':id===6?'#b8b2e8':'#bad7dd';
 c.save();c.translate(p.x,p.y);c.rotate(id===5?-.31:id===6?-1.24:-.52);
 let a=front?0:PI,b=a+PI;
 let squash=(id===5?.247:.27)+sin(yaw)*.06;
 c.scale(1,squash);
 let start=id===5?1.28:1.34,step=id===5?.024:.008,lim=id===5?31:3;
 for(let j=0;j<lim;j++){
  if(j===21||j===22||j===9)continue;
  ring(0,0,r*(start+step*j),color,max(.8,r*step*1.05),alpha*(.24+.15*sin(j*168.6)+(j>15&&j<21?.21:0)),a,b);
 }
 ring(0,0,r*(id===5?2.16:1.66),color,.74,.58*alpha,a,b);
 c.restore();
}
function gridOrb(x,y,r,color,a=1,angle=0,spin=0){
 c.save();c.translate(x,y);c.rotate(angle);
 ring(0,0,r,color,1,a);
 c.beginPath();
 for(let j=-4;j<=4;j++){let v=r*j*.2,w=sqrt(r*r-v*v);c.moveTo(-w,v);c.lineTo(w,v)}
 for(let j=0;j<10;j++){let t=sin(spin+j*PI/10);c.moveTo(0,-r);c.bezierCurveTo(t*r*1.33,-r,t*r*1.33,r,0,r)}
 stroke(color,.7,a*.67);c.restore();
}
function planet(p,r,o,center,bold=false){
 let x=p.x,y=p.y;
 if(x+2*r<0||x-2*r>W||y+2*r<0||y-2*r>H)return;
 let has=o.i===5||o.i===6;
 let ag=atan2(center.y-y,center.x-x);
 glow(o.hue,x+cos(ag)*r*.69,y+sin(ag)*r*.69,2.38*r,.37);
 if(has)rings(p,r,o,false);
 dot(x,y,r-1,'#020712',.97);
 if(holo<.997){
  c.globalAlpha=1-holo*.85;shadePlanet(p,r,o,center);c.globalAlpha=1;
  ring(x,y,r*.993,o.hue,.85,(1-holo)*.83,ag-1.72,ag+1.72);
 }
 if(holo>.01){
  dot(x,y,r,'#113043',holo*.9);
  gridOrb(x,y,r,cold,holo,-.31,anim*.13+o.i)
 }
 if(has)rings(p,r,o,true);
 if(bold||hover===o)guide(p,r+8,o.hue);
}

let blend=[1,0,0,0];
let warmth=Array(7).fill(0),fading=false;
function hologram(){
 if(holo<=.003)return;
 let a=holo*(1-camAmt*.67);
 let h0=arr(0,0),b0=project(0,-210,0);
 c.beginPath();
 for(let i=-12;i<=12;i++){
  let r=sqrt(675*675-55*55*i*i);
  for(let sw of [0,1]){
    let a=project(sw?55*i:-r,-210,sw?-r:55*i),b=project(sw?55*i:r,-210,sw?r:55*i);
    c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);
  }
 }
 stroke('#65c4ef',.7,.18*a);
 seg(h0.x,h0.y,b0.x,b0.y,cold,1,a*.35);
 glow('#09baf4',b0.x,b0.y,310*scale,a*.51,.42);
 for(let i=0;i<5;i++)orb(90+i*138,cold,1,a*(i===4?.58:.19),0,TAU,null,-210-altitude(90+i*138));
 for(let d=0;d<32;d++){
  let t=anim*.135-.52-d*.013;
  c.beginPath();
  for(let r=38;r<676;r+=21){let p=arr(r,t);c.lineTo(p.x,p.y)}
  stroke(cold,d===0?1.7:5,(d===0?.73:.086*(1-d/32))*a);
 }
 for(let o of LOCS){
  let p=atNode(o),q=arr(o.r,o.a,-210-altitude(o.r));
  seg(p.x,p.y,q.x,q.y,'#90daff',1,a*.58);
  dot(q.x,q.y,2,cold,a);c.beginPath();c.ellipse(q.x,q.y,21*q.k,10*q.k,0,0,TAU);stroke(cold,.9,a*.52);
 }
}
// Sphere overlays many paths in projection. Only dim the guides, never the markers or labels.
const sphereGuideAlpha=.14;
const guideOpacity=()=>mix(1,sphereGuideAlpha,sphere);
// All five shells share a centre. Their illumination is constant at every
// camera angle, so rasterise the translucent layers once and scale them together.
const sunward=r=>(RX[RX.length-1]-r)/(RX[RX.length-1]-RX[0]);
let shells=null;
const shellPad=224;
function shellLayer(){
 if(shells)return shells;
 shells=size(shellPad*4,shellPad*4);
 const ctx=shells.getContext('2d');
 ctx.setTransform(2,0,0,2,shellPad*2,shellPad*2);
 for(let i=RX.length-1;i>=0;i--){
  const r=RX[i],towardSun=sunward(r);
  const light=towardSun*(.55+.45*towardSun);
  const fill=ctx.createRadialGradient(0,0,0,0,0,r);
  fill.addColorStop(0,'#ffd56d00');fill.addColorStop(.78,'#ffb23604');
  fill.addColorStop(.94,'#ffbc4424');fill.addColorStop(1,'#ffe38da1');
  ctx.beginPath();ctx.arc(0,0,r,0,TAU);
  ctx.globalAlpha=.082+.26*light;ctx.fillStyle=fill;ctx.fill();
  ctx.globalAlpha=.075+.29*light;ctx.strokeStyle='#ffdc8d';ctx.lineWidth=1.1;ctx.stroke()
 }
 return shells
}
function globe(){
 if(sphere<.005)return;
 const q=atNode(HUB),wire=sphere*sphereGuideAlpha,r=shellPad*scale;
 c.globalAlpha=sphere;c.drawImage(shellLayer(),q.x-r,q.y-r,r*2,r*2);c.globalAlpha=1;
 function meridians(radius,n,ink,width,alpha){
  c.beginPath();
  for(let l=0;l<n;l++){
   const t=l*PI/n;
   projectedRing(c,a=>coord(radius,t+a,0,PI/2,t))
  }
  stroke(ink,width,wire*alpha)
 }
 function parallels(radius,count,step,ink,width,alpha){
  c.beginPath();
  for(let i=-count;i<=count;i++){
   const d=radius*cos(i*step),h=radius*sin(i*step);
   projectedRing(c,t=>arr(d,t,h))
  }
  stroke(ink,width,wire*alpha)
 }
 parallels(223,4,.289,golds,.7,.31);
 meridians(223,14,'#ffcf7e',.7,.18);
 meridians(466,6,'#80b0d7',.63,.19);
 parallels(466,3,.346,'#8fbad8',.8,.22);
 ring(q.x,q.y,466*scale,'#95c4e7',.85,wire*.52);
}
const wedge=PI/7;
function drawZones(){
 heat();
 let alpha=flat+holo,focusArea=null;
 let sectors=.1+.9*flat+.38*holo;
 for(let o of LOCS){
  let h=warmth[o.i],highlight=h>.1;let a=o.a-wedge,b=o.a+wedge;let hue=holo>.5?cold:o.hue;
  let sector=.023+.115*h;
  patch(null,319,489,a+.005,b-.005,hue,normal*(.046+h*.156));
  if(sphere>.01)slice(o,sphere*h);
 
  if(sphere>.005){
    orb(o.r,o.hue,.8,(.054+.095*h)*sphere,0,TAU,o.id);
    orb(o.r,o.hue,1.05,(.095+.21*h)*sphere,o.a-.27,o.a+.27,o.id);
  }
  if(alpha<.005)continue;
  patch(null,319,489,a+.006,b-.006,hue,alpha*(sector+flat*.107+holo*.054),hue);
  patch(null,462,489,a+.006,b-.006,hue,alpha*(.028+flat*.128+holo*.068));
  orb(489,hue,1.1,alpha*(.22+.58*flat+.44*holo+(highlight?.33:0)),a+.006,b-.006);
  orb(319,hue,.95,alpha*(.27+.38*flat+.32*holo),a+.006,b-.006);
  if(highlight||flat>.1||holo>.01){
    orb(462,hue,.85,alpha*(.36+.2*flat+.37*holo),a+.006,b-.006);
    orb(335,hue,.58,alpha*.3,a+.016,b-.016);
  }
  let p=arr(300,a),q=arr(504,a);
  seg(p.x,p.y,q.x,q.y,hue,.87,alpha*(.16+.42*flat+.34*holo));
  dot(q.x,q.y,1.27,hue,.71*alpha);
  let count=o.sub.length;
  for(let i=0;i<count;i++){
    let t=a+.011+(b-a-.022)/count*i;
    let r1=arr(mix(i%4?481:473,462,flat),t),r2=arr(489,t);
    seg(r1.x,r1.y,r2.x,r2.y,hue,.83,alpha*(.38+.45*flat+.36*holo));
    if(flat>.01||highlight){
     let rt=byPara(o.sub[i]).length;
     orb(474,hue,min(9,1+rt*.92),alpha*(.16+.44*flat),t+.004,t+(b-a-.022)/count-.004);
    }
  }
  if(flat<1){
   orb(o.r,'#b4d7f0',.7,alpha*(1-flat)*.21,a+.01,b-.01);
   orb(o.r,hue,.78,alpha*(1-flat)*.44,o.a-.27,o.a+.27);
  }
 }
 const arcs=holo>.48?cold:'#afcce8';
 for(let o of FAR){
  if(o===MF){drawStationZone();continue}
  let z=o.i,ink=z===0?'#ead9af':arcs;
  if(z==1||z==4)c.setLineDash([4,7]);
  orb(o.r,ink,z<2?.83:.8,(.19+(z<3?.16:0)+holo*.24+flat*.07)*guideOpacity(),0,TAU,o.id);
  c.setLineDash([]);
  let l=anim*.008*(z%2?-1:1)+z*1.72;
  for(let j=0;j<3;j++){
   let t=l+j*2.08;
   orb(o.r,ink,1.02,.37*guideOpacity(),t,t+.087+(z%3)*.06,o.id);
   let p=plane(o.id,t,o.r);
   dot(p.x,p.y,1.37,ink,.88*(1-.58*sphere));
  }
 }
 if(alpha<.005)return;
 let nn=180;
 c.beginPath();
 for(let i=0;i<nn;i++){
  let a=TAU*i/nn, r1=arr(530,a),r2=arr(i%5===0?540:534,a);
  c.moveTo(r1.x,r1.y);c.lineTo(r2.x,r2.y)
 }
 stroke(arcs,.78,(.36+flat*.24)*alpha);
 for(let r of [516,702,799]){
  c.setLineDash(r===516?[]:[1,6]);orb(r,arcs,.75,.22*alpha);c.setLineDash([]);
 }
}
// A projected spherical patch can fold back over itself near the limb.
// Batch triangles with one screen winding so overlaps fill once, without seams.
const patchCache=new Map();
function sphericalPatch(r,a,b){
 let signature=[sx,sy,scale,pix,yaw,inclination,cameraDistance].join('/');
 if(patchCache.signature!==signature){patchCache.clear();patchCache.signature=signature}
 let handle=r+' '+a+' '+b;
 if(patchCache.has(handle))return patchCache.get(handle);
 let path=new Path2D(),density=limit(.62*sqrt(r*scale*pix),9,24);
 let cols=Math.ceil((b-a)*density),rows=Math.ceil(PI*density);
 function face(p,q,s){
  let cross=(q.x-p.x)*(s.y-p.y)-(q.y-p.y)*(s.x-p.x);
  if(abs(cross)<1e-10)return;
  if(cross<0){let swap=q;q=s;s=swap}
  path.moveTo(p.x,p.y);path.lineTo(q.x,q.y);path.lineTo(s.x,s.y);path.closePath()
 }
 let prev=[];
 for(let j=0;j<=rows;j++){
  let lat=PI*(j/rows-.5),d=r*cos(lat),h=r*sin(lat),row=[];
  for(let i=0;i<=cols;i++){
   row.push(coord(d,mix(a,b,i/cols),h));
   if(i&&j){
    face(prev[i-1],prev[i],row[i]);
    face(prev[i-1],row[i],row[i-1])
   }
  }
  prev=row
 }
 patchCache.set(handle,path);
 return path
}
function slice(o,power){
 if(power<.002)return;
 let a=o.a-wedge+.006,b=o.a+wedge-.006,lo=246,hi=480,ink=o.hue;
 function point(r,k,l){return coord(r*cos(l),k,r*sin(l))}
 function edge(r,k,start=-PI/2,end=PI/2){
  for(let i=0;i<=52;i++){
   let p=point(r,k,mix(start,end,i/52));c.lineTo(p.x,p.y)
  }
 }
 function paintFace(op){c.closePath();c.globalAlpha=op*power;c.fillStyle=ink;c.fill();c.globalAlpha=1}
 for(let k of [a,b]){
  c.beginPath();edge(hi,k);edge(lo,k,PI/2,-PI/2);paintFace(.125);
  c.beginPath();edge(hi,k);stroke(ink,1.05,power*.36)
 }
 for(let r of [lo,hi]){
  c.globalAlpha=power*(r===hi?.21:.07);
  c.fillStyle=ink;c.fill(sphericalPatch(r,a,b),'nonzero');c.globalAlpha=1;
  for(let j=-4;j<=4;j++){
   let l=j*.307;
   orb(r*cos(l),ink,.76,power*(r===hi?.125:.05),a,b,null,r*sin(l))
  }
 }
 for(let i=1;i<5;i++){
  c.beginPath();edge(hi,mix(a,b,i/5));stroke(ink,.8,.085*power)
 }
 for(let l of [-PI/2,PI/2,0]){
  for(let k of [a,b]){
   let p=point(lo,k,l),q=point(hi,k,l);
   seg(p.x,p.y,q.x,q.y,ink,1,.25*power)
  }
 }
 let p=atNode(o);glow(ink,p.x,p.y,128*p.k,.38*power);
}
function heat(){
 fading=false;
 // A moving camera would rebuild the fading selection mesh at every new angle.
 if(mode===1&&(!hover||gesture&&tagged)){
  warmth.fill(0);patchCache.clear();return
 }
 let dest=hover?.kind==='obj'?hover.node:hover?.kind==='sector'?hover:null;
 for(let o of LOCS){
   let connected=hover?.kind==='obj'&&hover.it.targets.some(t=>sect(t)===o.id);
   let goal=active?0:dest===o?1:connected&&sphere>.2?.45:0;
   let t=warmth[o.i]=calm?goal:mix(warmth[o.i],goal,goal?.29:.21);
   if(abs(goal-t)>.004)fading=true;else warmth[o.i]=goal;
 }
}
function goldRings(){
 let col='#ffbf5b',lo=99,hi=242;
 if(holo>.01){
  for(let o of NODES){
   c.setLineDash([1,4]);orb(o.r-6,pale,.82,.39*holo);c.setLineDash([]);
   orb(o.r+5,col,.6,.34*holo);
   c.beginPath();
   for(let i=0;i<60;i++){
    let t=i*TAU/60,p=arr(o.r-1,t),q=arr(o.r+(i%5===0?5:2),t);
    c.moveTo(p.x,p.y);c.lineTo(q.x,q.y)
   }
   stroke(golds,.8,.62*holo)
  }
 }
 patch(null,lo,hi,0,TAU,col,.086*(1-sphere));
 for(let i=0;i<6;i++)patch(null,lo+2*i,hi-2*i,0,TAU,col,.007*(1-sphere));
 for(let o of NODES){
  let high=hover===o||active===o||hover?.node===o;
  orb(o.r,high?pale:col,high?1.38:.82,high?mix(.87,.26,sphere):.65*guideOpacity(),0,TAU,o.id);
 }
}


function cores(p){
 let rr=coreRadius();
 let r=rr*mix(1,.83,camAmt);
 sun(p,r);
 mark(HUB,p.x,p.y,r+6,3);
 if(hover===HUB||active===HUB)guide(p,r+11,pale);
}
function thesisMarks(p){
 let r=coreRadius()*mix(1,.83,camAmt);
 let base=(small?7.2:9)*limit(.85+.15*zoom,.93,1.18);
 for(let o of NODES){
   let q=atNode(o),bold=hover===o||active===o;
   let size=base+(bold?1.4:0);
   if(hypot(q.x-p.x,q.y-p.y)<r+6)continue;
   if(camAmt>.1&&active===o)continue;
   glow('#ffc142',q.x,q.y,size*2.7,bold?.77:.43+.23*sphere*sunward(o.r));
   dot(q.x,q.y,size+.85,'#100e10',.79);
   ring(q.x,q.y,size,bold?'#ffefb9':'#ffce72',bold?1.8:1.28,.99);
   glow('#ffa423',q.x,q.y,size*1.1,.77);
   dot(q.x,q.y,bold?3.55:small?2.29:2.71,pale,1);
   mark(o,q.x,q.y,max(size+5,small?13:15),5);
   thesisPoints.push([o,q,base]);
 }
}
function coreRadius(){return max(12,38*scale*(1+.07*flat-.23*holo+.14*sphere))}
const mips={};
function rockMip(r){
 let w=256;
 if(!mips[256]){
   mips[256]=tex.rocks;
   for(let s=128;s>=2;s/=2){
    let el=size(4*s,2*s),ct=el.getContext('2d');
    ct.imageSmoothingQuality='high';ct.drawImage(mips[s*2],0,0,4*s,2*s);mips[s]=el;
   }
 }
 while(w>2&&w>r*pix*2.9)w/=2;
 return w
}
function rubble(p,r,x,y,i,al,light=0){
 if(r<.25||al<.004||x<-r||y<-r||x>W+r||y>H+r)return;
 let rel=atan2(p.y-y,p.x-x);
 if(r<1.38){dot(x,y,r*.79,i%2?'#b4c3cd':'#b29679',al*.81);return}
 if(holo<1){
   c.save();c.globalAlpha=unit(al*(1-holo));c.translate(x,y);c.rotate(rel+.32+light);
   let w=rockMip(r);c.scale(1,.87+.19*sin(i*8));
   c.drawImage(mips[w],i%4*w,floor(i/4)*w,w,w,-r,-r,r*2,r*2);c.restore();
 }
 if(holo>.01){dot(x,y,max(.62,r*.29),cold,holo*al)}
}
const asteroidScale=b=>b.form==='ship'||b.form==='comet'?1:1.10;
const objects=[];
for(let o of allNodes){
 let base=o.items.length,order=o.items.slice().sort((x,y)=>x.id*353%211-y.id*353%211);
 for(let [i,it] of order.entries()){
  let sect=o.kind==='sector',outer=o.kind==='sat',core=o.kind==='shell';
  let a=sect?o.a+((i+.5)/base-.5)*wedge*1.89:(i+.3)*TAU/base+o.a;
  let r=sect?(i%3===0?336:i%3===1?468:389)+(rnd()-.5)*46:o.r+(rnd()-.5)*(outer?16:6);
  if(sect&&abs(a-o.a)<.18&&abs(r-o.r)<68)r=339+rnd()*14;
  let dy=(rnd()+rnd()-1)*(sect?34:outer?18:7);
  let sz=core?3+2.6*rnd():3.7+pow(rnd(),2)*12;
  if(outer)sz*=1.08;
  let ind=objects.length;
  let row={it,node:o,idx:ind,id:it.id,kind:'obj',a,r,sz,dy,tag:o.id,v:rnd(),type:floor(rnd()*8),tone:rnd()};
  objects.push(row);
 }
}
function enforce(id,deg,r,sz,y,form,span=0){Object.assign(objects.find(o=>o.id===id),{a:deg*D,r,sz,dy:y,form,span})}
enforce(155,215,647,75,35,'ship',145);
enforce(164,33,630,85,-8,'ship',148);
enforce(154,317,526,38,27,'ship',95);
enforce(153,164,534,31,2,'ship',75);
enforce(13,247,574,12,15,'comet',120);
enforce(46,193,516,13,16,'comet',129);
enforce(64,228,389,9,22,'comet',88);
enforce(187,121,502,11,0,'comet',142);
enforce(90,331,479,9,8,'comet',98);
enforce(103,21,400,9,2,'comet',97);
enforce(142,138,434,8,1,'comet',87);
enforce(23,289,218,6,6,'comet',75);
enforce(159,5,580,15,12,'comet',167);
enforce(172,162,648,43,-55,'rock');
enforce(174,158,717,19,-37,'rock');
enforce(176,357,733,39,7,'rock');
enforce(180,313,740,40,-37,'rock');
enforce(173,66,585,26,10,'rock');
const byID=objects.slice().sort((a,b)=>a.id-b.id);
function jetCoord(o,da,dr){
 let rad=mix(o.r,limit(o.node.r+(o.idx%3-1)*39,114,563),flat);
 rad=mix(rad,o.node.r+(.48+o.v)*128,sphere);
 if(small)rad*=.83;
 return plane(o.node.id,o.a+da,rad+dr,o.dy*(1-flat))
}
function posObj(o,clock=anim){
 if(o.form==='ship')return jetCoord(o,0,0);
 let v=o.v,t=clock*(.21+v*.176)+o.idx*341;
 let a=o.a+sin(t*.19)*(o.form?.067:.056);
 if(!o.form&&o.node.kind!=='sector')a=o.a+clock*(.008+.015*v);
 let dy=(o.dy+sin(t)*(o.form?6:5))*(1-flat);
 let r=o.r+cos(t)*(o.form==='comet'?29:3);
 if(flat>0&&o.form)r=mix(r,limit(o.node.r+(o.idx%3-1)*39,114,563),flat);
 if(sphere>.001&&o.form)r=mix(r,o.node.r+(.48+v)*128,sphere);
 if(small&&o.form==='ship')r*=.83;
 if(o.node.kind==='sector'&&o.form==='comet')a+=phase(o.node.a-a)*flat*.77;
 if(sphere>.05&&o.node.kind==='sector'){
  a+=phase(o.node.a-a)*sphere*.29
 }
 let p=plane(o.node.id,a,r,dy);
 return p
}

// The same projected belt is used for painting and pointer picking.
const mfRelated=new Set(MF.links.map(t=>t.id));
let mfHeat=0, zoneKey='',mfZone,mfPath,mfWidth=0;
function stationPaths(){
 const key=[sx,sy,scale,yaw,inclination,sphere,holo].join('/');
 if(zoneKey===key)return;
 zoneKey=key;
 function path(r){
  const line=new Path2D(),n=round(136*max(1,sqrt(scale)));
  for(let i=0;i<n;i++){
   const p=plane(MF.id,i*TAU/n,r);
   if(i===0)line.moveTo(p.x,p.y);else line.lineTo(p.x,p.y)
  }
  line.closePath();return line
 }
 if(sphere===1){
  mfZone=null;mfPath=new Path2D();
  projectedRing(mfPath,t=>plane(MF.id,t,MF.r))
 }else{
  mfZone=path(276);mfZone.addPath(path(317));
  mfPath=path(MF.r)
 }
 mfWidth=37*scale;
}
function drawStationZone(){
 const over=hover?.kind==='obj'?hover:focused;
 let goal=0;
 if(active===MF||hover===MF)goal=1;
 else if(!active&&over)goal=over.node===MF ? .86 : mfRelated.has(over.id) ? .58 : 0;
 mfHeat=calm||mode===1&&gesture?goal:mix(mfHeat,goal,goal>mfHeat?.27:.2);
 if(abs(goal-mfHeat)<.004)mfHeat=goal;else fading=true;
 stationPaths();
 const hue=MF.hue,f=mfHeat;
 const visibility=mix(.23,.08,sphere)+.77*min(1,f*1.6);
 c.save();
 c.fillStyle='#9877ff';c.strokeStyle='#ac91ff';
 c.globalAlpha=visibility*(1-sphere)*(.108+.063*flat+.032*holo+.167*f);
 if(mfZone)c.fill(mfZone,'evenodd');
 // Give the spherical view a round cross section, also when seen edge on.
 c.lineJoin='round';
 if(sphere>.001){
  for(const [w,a] of [[1,.06],[.81,.024],[.57,.024],[.29,.026]]){
   c.lineWidth=mfWidth*w;c.globalAlpha=visibility*a*sphere*(1+1.6*f);c.stroke(mfPath)
  }
 }
 c.strokeStyle=hue;c.lineWidth=.85+f*.42;
 c.globalAlpha=visibility*(.44+.36*f+.09*flat);c.stroke(mfPath);
 if(flat+holo>.001){
  c.lineWidth=.66;c.globalAlpha=visibility*.32*(flat+holo);c.stroke(mfZone)
 }
 c.restore();
 const t=stationAngle();
 orb(MF.r,hue,1.42,visibility*(.77+.2*f),t-.245,t+.245,MF.id);
}
function inStationZone(x,y){
 if(!mfPath)return false;
 const X=x*pix,Y=y*pix;
 if(mfZone&&sphere<.55&&c.isPointInPath(mfZone,X,Y,'evenodd'))return true;
 c.save();c.lineWidth=max(small?7:4,mfWidth*sphere);
 const hot=c.isPointInStroke(mfPath,X,Y);
 c.restore();return hot
}

// A truss with four folding photovoltaic wings, radiators, laboratories and docking ports.
// The engineering detail lives on an offscreen canvas, downsampled once per zoom level.
const stationMaps=[];
function stationArtwork(wire){
 const image=size(960,544),g=image.getContext('2d');
 g.scale(4,4);g.translate(120,68);g.lineJoin='round';
 const silver=wire?'#c3fcff':'#eaf4ff',rim=wire?'#aaf4ff':'#ffe3a2',dark=wire?'#101943':'#17263b';
 function box(x,y,w,h,fill,border,weight=.66){
  g.fillStyle=fill;g.fillRect(x,y,w,h);
  if(border){g.strokeStyle=border;g.lineWidth=weight;g.strokeRect(x,y,w,h)}
 }
 function line(x,y,u,v,col,w=1){
  g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.strokeStyle=col;g.lineWidth=w;g.stroke()
 }
 function oval(x,y,rx,ry,col,edge){
  g.beginPath();g.ellipse(x,y,rx,ry,0,0,TAU);g.fillStyle=col;g.fill();
  if(edge){g.strokeStyle=edge;g.lineWidth=.65;g.stroke()}
 }
 function shade(x,y,dx,dy,colors){
  const grad=g.createLinearGradient(x,y,x+dx,y+dy);
  colors.forEach((v,i)=>grad.addColorStop(i/(colors.length-1),v));return grad
 }
 function metal(x,y,w,h){
  return shade(x,y,w,h,wire?['#216692','#b2f7ff','#61c2ea','#2786ad','#0b365c']:['#7c91ad','#f4faff','#fffefa','#d6dce4','#8091aa','#354559','#8294ab'])
 }
 function tube(x,y,w,h,dir=0){
  g.save();g.translate(x,y);g.rotate(dir);
  const a=-w/2,b=-h/2;
  box(a,b,w,h,metal(a,0,w,0),dark,1);
  for(const s of [-1,1]){
   const j=s*(h/2-1.6);
   box(a-.4,j-.86,w+.8,1.68,metal(a,0,w,0),dark,.47);
   line(a+1,j-.65,-a-1,j-.65,silver,.45)
  }
  box(a+1,b+3,.65,max(1,h-6),silver);
  box(-a-2.7,b+3,1.8,max(1,h-6),'#2937527d');
  if(w>9)for(let k=0;k<3;k++)box(-w*.26+k*1.72,b+h*.46,1.1,1.2,dark);
  g.restore()
 }
 function wing(x,y,side,deck,i){
  g.save();g.translate(x,y);g.scale(side,deck);
  const rail=wire?'#70daff':'#e8b675';
  const cells=wire?['#125184','#1a6994','#164c75','#1d7195']:
     i%2?['#1b2656','#455aa2','#2e437a','#5266ac']:['#263369','#5e78bd','#384e92','#1c2d62'];
  box(-6.3,1.4,12.6,50.4,'#080e23');
  box(-5.95,0,11.9,50,shade(-6,0,11,45,cells),rail,1.07);
  for(let n=1;n<16;n++){
    let j=n*50/16;line(-5.6,j,5.6,j,n%4?'#b6d0ff74':rail,n%4?.38:.72)
  }
  line(0,0,0,50,dark,.94);line(.7,0,.7,50,'#ceefff7f',.4);
  line(-5.6,0,-5.6,50,rim,.72);line(-6,50,6,50,rim,.93);
  box(-4,-2.8,8,2.4,metal(-4,-2.8,0,2.4),dark,.46);
  g.restore()
 }
 // Paired arrays and smaller accordion radiators.
 for(let side of [-1,1]){
  g.save();g.scale(side,1);
  for(let d of [-1,1]){
   line(33,d*2,42,d*31,silver,1.2);
   for(let j=0;j<2;j++){
    const x=29+j*10.4,y=d>0?6:-32;
    box(x,y,9.5,26,wire?'#376994':shade(x,y,9.5,0,['#788ba2','#f4f6fd','#adbfcd']),silver,.7);
    for(let i=1;i<8;i++)line(x,y+i*3.25,x+9.5,y+i*3.25,dark,.48)
   }
   for(let j=0;j<2;j++){
     let mid=65+34*j;
     line(mid,d*3,mid,d*56,silver,1.15);
     for(let i of [-1,1])wing(mid+i*7.7,d*7,1,d,j+(i>0?1:0)+(side>0?1:0))
   }
  }
  g.restore()
 }
 // Backbone and transverse bracing, with outboard joints.
 box(-109,-4,218,8,dark,'#13253c',1);
 for(let i=-106;i<103;i+=6)line(i,-3.3,i+5.9,3.3,silver,1.1);
 for(let i=-106;i<103;i+=12)line(i,3.3,i+6,-3.3,'#9babc8',.8);
 for(let d of [-1,1]){
  box(-110,3.2*d-1.2,220,2.4,metal(0,3.2*d-1.2,0,2.4));
  for(let j of [24,51,65,84,99])tube(j*d,0,11,j===51?9:6,PI*.5);
  tube(d*15,-9,10,19,PI*.5);tube(d*17,8,8,17,PI*.5);
  box(d*78-3,-2,6,4,wire?'#4191b6':'#b37a42',rim,.58);
 }
 tube(0,0,12,108);
 tube(0,-29,14,22);tube(0,27,15,28);
 tube(0,-12,17,11);tube(0,6,18,21);
 tube(0,45,9,13);
 box(-4,-57,8,5,dark,silver,.82);oval(0,-57,3.9,1.3,silver);
 oval(0,53,4.7,3.6,metal(-5,0,10,0),dark);
 oval(-1,3,6.6,6.6,silver,dark);
 oval(-1,3,4.65,4.65,wire?'#126494':'#263755');
 oval(-2,1.8,2.1,1.8,'#92d8ff');
 line(-13,-12,-23,-30,silver,1.7);line(-23,-30,-16,-35,silver,1.2);
 oval(-20,-31,5.9,3.2,metal(0,-34,0,6),dark);
 for(let d of [-1,1]){
   line(4*d,32,28*d,32,silver,1.32);
   box(d>0?10:-26,28,16,8,wire?'#328aad':'#2e447b',rim,.77);
   for(let i=1;i<=3;i++)line(d*(10+i*4),28,d*(10+i*4),36,silver,.41);
   line(18*d,32,26*d,32,silver,.55);
   line(110*d,0,115*d,0,silver,1.2);
  }
 const levels=[image];
 while(levels[levels.length-1].width>60){
  const old=levels[levels.length-1],sm=size(old.width/2,old.height/2);
  sm.getContext('2d').drawImage(old,0,0,sm.width,sm.height);levels.push(sm)
 }
 return levels
}
const stationScale=.5;
function mfSpan(p){return stationScale*limit(69*p.k,small?33:42,270)}
function drawStation(p,span,detail=false){
 const {x,y}=p;
 const wire=+(holo>.5),levels=stationMaps[wire]||(stationMaps[wire]=stationArtwork(wire));
 let map=levels[0];
 for(const t of levels){if(t.width<span*pix)break;map=t}
 const a=detail?-.34:stationAngle()+yaw+.12;
 const angle=atan2(sin(a)*(.63+.37*si),cos(a)),k=span/240;
 const height=detail?.97:.72+si*.24,skew=detail?-.105:-.13*cos(a)*ci;
 const heat=detail?.58:mfHeat;
 c.save();
 glow('#16102d',x,y,span*1.16,.85);
 glow('#a48aff',x,y,span*1.09,.34+heat*.39);
 c.translate(x,y);c.rotate(angle);
 c.transform(k,0,k*skew,k*height,0,0);
 if(!detail&&mode!==1){
  c.shadowColor='#030819';c.shadowBlur=limit(span*pix*.085,2,10)
 }
 c.drawImage(map,-120,-68,240,136);
 c.restore();
 const cs=cos(angle),sn=sin(angle);
 for(const d of [-1,1]){
  const X=x+d*114*k*cs,Y=y+d*114*k*sn;
  const pulse=.68+.28*sin(anim*2.35+1.6*d);
  const color=d<0?'#ffc18a':'#b6eaff';
  glow(color,X,Y,limit(span*.19,5,17),pulse);
  dot(X,Y,limit(span*.014,.75,2),color,.92);
 }
 if(detail)return;
 // Prefer the station only inside its footprint, so asteroids beside it remain accessible.
 const sr=span*.275;
 for(let d of [-1,0,1])mark(MF,x+d*sr*cs,y+d*sr*sn,max(touchMap?15:10,sr*.94),6.1);
 if(hover===MF)guide(p,max(13,span*.6),MF.hue,.93);
 const w=span*(abs(cs)+.54*abs(sn)),h=span*(.54*abs(cs)+abs(sn));
 mfBox={x,y,w,h};
}
let mfBox=null;
function tagStation(){
 if(!mfBox||camAmt>.4)return;
 const {x,y,w,h}=mfBox;
 const fs=small?10:narrow?11:12.4,ww=small?26:35,hh=small?14:17;
 const dx=w*.5+ww*.5+(small?2:6),dy=h*.5+hh*.5+(small?2:5);
 const offsets=[[dx,0],[-dx,0],[0,-dy],[0,dy],[.76*dx,-.81*dy],[.76*dx,.81*dy],[-.76*dx,-.81*dy],[-.76*dx,.81*dy]];
 const fits=([i,j])=>labelFits(x+i,y+j,ww,hh);
 const pos=offsets.find(fits)||offsets.map(([i,j])=>[i*1.6,j*1.6]).find(fits);
 if(!pos)return;
 const [i,j]=pos,tx=x+i,ty=y+j;
 const power=1-camAmt;
 if(abs(i)>dx||abs(j)>dy)seg(x+i*.53,y+j*.53,x+i*.75,y+j*.75,MF.hue,.9,.78*power);
 glow('#080b19',tx,ty,ww*1.1,.96*power,.56);
 textLabel(tr('МФ','MPh'),tx,ty,fs,hover===MF?'#ffffff':'#e0d9ff',power,1.55,700);
 const label={x:tx,y:ty,w:ww,h:hh,o:MF};
 labels.push(label);avoid.push(label)
}

const craftScale=.9;
const fleets=[
 {beam:'#ff3029',core:'#ffe5cd',metal:['#090e16','#131d29','#222f3e','#344254','#536170','#8e9ba8'],scale:.88},
 {beam:'#20ff86',core:'#deffed',metal:['#151c25','#293444','#394555','#4b586a','#64748a','#9baabf'],scale:1.04}
];
const fleetOf=b=>fleets[b.id%2===0?1:0];
function paintCraft(x,y,length,ex,ey,ez,b,compact=false){
 const fleet=fleetOf(b),heavy=fleet===fleets[1],k=length/100;
 const {beam,core,metal}=fleet;
 const project=([u,v,w])=>[u*ex[0]+v*ey[0]+w*ez[0],u*ex[1]+v*ey[1]+w*ez[1]];
 const wire=holo>.62,edge=wire?'#89d6e5':'#9eacbd';
 const paint=(i,...pts)=>poly(pts.map(project),wire?['#091725','#112b40','#19465e','#266079','#397a91','#6ea8bb'][i]:metal[i],1,wire?'#518ba5':'#101722',wire?.51:.38);
 function line(a,b,t,w=1,opacity=1){seg(...project(a),...project(b),t,w,opacity)}
 const up=ez[2]>=0?1:-1;
 c.save();c.translate(x,y);c.scale(k,k);c.lineJoin='round';
 const sides=ey[2]>0?[-1,1]:[1,-1];
 const motors=heavy?[-21,-7,7,21]:[-23,23];
 function plume(v){
   const strength=.8+.15*sin(anim*6+v);
   let [a,d]=project([-44,v,0]),[e,f]=project([-44-limit(17*strength,3.8/k,30),v,0]);
   c.save();c.globalCompositeOperation='lighter';
   let grad=c.createLinearGradient(a,d,e+.001,f);
   grad.addColorStop(0,beam);grad.addColorStop(1,beam+'00');
   seg(a,d,e,f,grad,max(5,1.35/k),.83);glow(beam,a,d,max(18,6/k),.9);glow(beam,a,d,9,1);
   dot(a,d,max(2.1,.69/k),core,1);c.restore()
 }
 
 // Each station describes the keel, outer edge and dorsal ridge of the wedge.
 const ribs=heavy?[[-43,34,8],[-29,34,11],[-12,26,10],[0,22,9],[26,12,6],[56,1.3,2.4]]:
 [[-39,19,7],[-25,27,9],[-8,22,10],[7,17,8],[32,9,5],[56,2,2.5]];
 function pod(s){
   let v=s*23;
   paint(1,[-44,v-5,0],[-44,v+5,0],[-18,v+6,0],[-12,v,0],[-18,v-6,0]);
   for(let j of [-1,1]){
    let t=v+j*5;
    paint(j===-1?3:1,[-43,t,0],[-43,v,6*up],[-18,v,6*up],[-13,v,0],[-18,t,0]);
    for(let i of [-39,-34,-22])line([i,t,0],[i,v,6*up],'#778494',.64,.8)
   }
   line([-42,v,6*up],[-19,v,6*up],edge,.9)
 }
 if(compact){
  for(const side of sides){
   const a=[-39,side*(heavy?33:24),0],b=[-43,side*9,up*6],tip=[56,0,0];
   paint(0,a,[-43,0,0],tip);
   paint(side<0?1:2,a,b,tip);
   paint(side<0?3:4,b,[-18,0,up*14],tip);
   line(a,tip,edge,max(.8,.52/k),.83);
   if(!heavy)line([-43,side*23,0],[-17,side*23,0],metal[3],max(5,1.16/k))
  }
  line([-12,0,up*14],[24,0,up*7],'#7cdeff',max(1,.6/k),.87);
  motors.forEach(plume);c.restore();return
 }
 if(!heavy)pod(sides[0]);
 for(let s of sides){
  const pt=([u,w,h],t,z=up)=>[u,w*t*s,z*(h*(1-t)+2*t)];
  for(let i=0;i<ribs.length-1;i++){
   let l=ribs[i],r=ribs[i+1],lit=(s<0?1:0)+(i%2);
   paint(0,pt(l,1,-up),pt(r,1,-up),pt(r,1),pt(l,1));
   if(i<4)line([l[0]+1,s*(l[1]-.4),0],[l[0]+3,s*(l[1]-.8),0],'#ffd28b',1.25);
   for(let [a,d,t] of [[0,.24,2],[.24,.82,1],[.82,1,2]]){
    paint(t+lit,pt(l,a),pt(l,d),pt(r,d),pt(r,a))
   }
   line(pt(l,1),pt(r,1),edge,limit(.43/k,.6,1.65),s<0?.98:.64);
   line(pt(l,.25),pt(r,.25),metal[0],1.2);
   line(pt(l,.7),pt(r,.7),metal[4],.42);
  }
  let h=up*(heavy?15:13);
  paint(s<0?3:1,[-32,0,h],[-28,s*10,8*up],[-6,s*8,9*up],[18,0,7*up],[-8,0,h]);
  paint(0,[-10,0,h+.5*up],[-6,5*s,11*up],[11,0,8.5*up]);
  line([-7,4*s,11*up],[5,1*s,10*up],wire?'#84f7ff':'#7cb4d3',1.3);
  if(heavy){
   paint(2,[-34,s*14,8*up],[-20,s*14,8*up],[-17,s*6,11*up],[-33,s*6,11*up]);
   for(let j=0;j<4;j++)line([-31+j*3,s*12,9*up],[-30+j*3,s*7,11*up],metal[0],1.2);
  }
 }
 if(!heavy)pod(sides[1]);
 line([-32,0,up*14],[-9,0,up*14],edge,1.2);
 line([16,0,up*7],[55,0,up*2],edge,1.08);
 motors.forEach(plume);
 c.restore()
}
function drawShip(x,y,rot,len,ship){
 const a=cos(rot),b=sin(rot);
 paintCraft(x,y,len,[a,b,0],[-b*.91,a*.91,.414],[b*.414,-a*.414,.91],ship)
}
function fleetJet(b,p,r){
 // Both axes are fixed to the orbit, including when the deck is seen edge on.
 const basis=q=>[(q.x-sx)/q.k-(p.x-sx)/p.k,(q.y-sy)/q.k-(p.y-sy)/p.k,q.z-p.z];
 const norm=v=>{let l=hypot(...v)||1;return v.map(n=>n/l)};
 const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
 const ex=norm(basis(jetCoord(b,0,-12)));
 const ez=norm(cross(ex,basis(jetCoord(b,-12/b.r,0))));
 paintCraft(p.x,p.y,r,ex,cross(ez,ex),ez,b,mode===1&&r*pix<72)
}


function trail(path,col,weight=1){
 c.save();c.globalCompositeOperation='lighter';c.lineCap='round';
 for(let i=1;i<path.length;i++){
   let f=i/(path.length-1),q=path[i-1],p=path[i];
   seg(q.x,q.y,p.x,p.y,col,weight*4*f,.044*f*f);
   seg(q.x,q.y,p.x,p.y,col,weight*1.14*f,.32*f*f)
 }
 c.restore()
}
function drawObj(b,p,star,r){
 let over=hover===b||focused===b;
 if(b.form==='ship'){
  fleetJet(b,p,r);
 }else{
  let comet=b.form==='comet';
  if(comet){
    let tail=[];for(let i=10;i>=0;i--)tail.push(posObj(b,anim-.24*i));
    trail(tail,'#ffb373',min(1.38,p.k));
    glow('#fa913b',p.x,p.y,3.8*r,.55)
  }
  if(holo>.68){
   let gain=asteroidScale(b),v=limit(r*.57,1.65*gain,5.1*gain);
   c.save();c.translate(p.x,p.y);c.rotate(atan2(star.y-p.y,star.x-p.x));
   poly([[v*1.45,0],[-v,-v*.9],[-v*.39,0],[-v,v*.9]],b.tone>.72?'#ef936e':cold,.88);
   c.restore()
  }
  else{
   rubble(star,r,p.x,p.y,b.type,.95);
   if(r<3.7*asteroidScale(b)||comet||b.tone>.75)dot(p.x+r*.34,p.y-r*.23,comet?1.32:.92,comet||b.tone>.75?'#ffbf81':'#becddd',.85)
  }
 }
 if(over)ring(p.x,p.y,(b.form==='ship'?r*.55:r)+5,golds,.96,.85)
}
function shipsAndDust(star,front){
 for(let {p,b,r} of hot){
  if((p.z>=star.z)!==front)continue;
  if(trav?.b===b&&(b.form!=='ship'||trav.start))continue;
  if(idleRun?.b===b&&b.form!=='ship')continue;
  drawObj(b,p,star,r);
  mark(b,p.x,p.y,max(b.form==='ship'?r*.5:r,small?11:8),b.form?2:1);
 }
}
function arcPoint(p,q,t){
 let dx=q.x-p.x,dy=q.y-p.y,h=.44*t*(1-t);
 return {x:p.x+t*dx-h*dy,y:p.y+t*dy+h*dx}
}
function track(o,p,out,q=atNode(o.node)){
 c.beginPath();c.moveTo(p.x,p.y);
 let j=arcPoint(p,q,.5);
 c.quadraticCurveTo(2*j.x-(p.x+q.x)/2,2*j.y-(p.y+q.y)/2,q.x,q.y);
 stroke(out?'#ffce87':'#b4d7f0',.87,out?.46:.52);
 ring(q.x,q.y,o.node===MF?mfSpan(q)*.57:max(10,(o.node.rad||14)*q.k*.68+6),golds,.9,.68)
}
function markTarget(b){
 if(!b||trav)return;
 let o=b.node,q=atNode(o);
 ring(q.x,q.y,o===MF?mfSpan(q)*.57:max(12,(o.rad||12)*q.k*.68+7),golds,1,.77)
}

// The same physical object keeps its impact class at every camera distance.
function bodyRadius(b,k){
 let s=b.sz*k;
 if(b.form==='ship')return limit(s*.62,small?15:19,116)*craftScale*fleetOf(b).scale;
 if(b.form==='comet')return limit(s*.59,2.4,17);
 if(!b.form)s*=.94+.08*b.tone;
 return limit(s*(b.form?.46:.64),1.25,52)*asteroidScale(b)
}
const shuffled=[[],[]],lastEffect=[-1,-1];
function pickEffect(index){
 const bag=shuffled[index];
 if(!bag.length){
  bag.push(0,1,2,3,4);
  for(let i=4;i>0;i--){
   let j=floor(Math.random()*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]]
  }
  if(bag[4]===lastEffect[index])[bag[0],bag[4]]=[bag[4],bag[0]]
 }
 return lastEffect[index]=bag.pop()
}
function burstFor(b,ambient){
 const ship=b.form==='ship',m=bodyRadius(b,1)*(ship?.43:1);
 const big=m>=8.25;
 const id=pickEffect(+big)+(big?5:0);
 const extent=limit(min(W,H)/840,.68,1.12);
 const radius=extent*(ambient?.81:1)*(big?97+min(80,(m-8.25)*6.5):33+5.9*m);
 return {id,big,radius,angle:(Math.random()-.5)*1.5,seed:Math.random()*150,
   duration:(big?1.43:1.04)+Math.random()*.13}
}
const spectrum=[
 ['#ff9550','#fff3c0'],['#749fff','#d0f9ff'],['#ff7839','#ffe6a9'],['#47cecc','#d0fff8'],['#f5c27e','#fffcdc'],
 ['#ff7c37','#fff0ad'],['#63a5fc','#e0f6ff'],['#ff6640','#ffdda8'],['#b588ff','#edeaff'],['#5dcad8','#ffedbe']
];
function shock(q,f,fx){
 if(f>=1||f<0)return;
 const {id,big,radius:R,angle,seed}=fx;
 const [warm,light]=spectrum[id];
 const speed=1-pow(1-f,2.27),ext=R*speed,fade=pow(1-f,1.32),flash=exp(-f*10);
 const rndAt=i=>{let n=sin(seed+i*41.76)*17892.46;return n-floor(n)};
 c.save();c.translate(q.x,q.y);c.rotate(angle);c.globalCompositeOperation='lighter';
 function front(r,col,edge,strength=1,thin=.08,ratio=1){
  if(r<.4||strength<.001)return;
  c.save();c.scale(1,ratio);
  let g=c.createRadialGradient(0,0,0,0,0,r*1.12);
  for(let [k,d] of [[0,col+'00'],[.46,col+'08'],[.89-thin*2,col+'14'],[.89-thin,col+'55'],[.89,edge+'e8'],[.89+thin*.35,col+'68'],[1,col+'00']])g.addColorStop(k,d);
  dot(0,0,r*1.12,g,strength);ring(0,0,r,edge,big?1.35:.98,strength*.99);
  c.restore()
 }
 function motes(n,range,cone,stretch,color){
  for(let i=0;i<n;i++){
   let t=unit((f-.097*rndAt(i+21))*1.18),a=(rndAt(i)-.5)*cone+(i%2===0?PI:0);
   let r=R*(.18+range*rndAt(i+65))*(1-pow(1-t,1.57));
   let x=r*cos(a),y=r*sin(a),v=(1-t)*(.53+.45*rndAt(i+42));
   let l=stretch*(1-f);
   seg(x*(1-l),y*(1-l),x,y,color,.5+rndAt(i+89),v);
   if(i%4===0)glow(warm,x,y,5,v)
  }
 }
 function clouds(n,size,strength){
  for(let j=0;j<n;j++){
   let t=j*2.399+seed,dr=ext*(.14+.52*rndAt(j+7)),x=dr*cos(t),y=dr*sin(t);
   glow(j%3===0?light:warm,x,y,(.46+.76*rndAt(j+91))*R*size,fade*strength)
  }
 }
 // Common initial flash and expanding shock front, with distinct after-effects.
 glow(warm,0,0,R*1.16,.85*flash);
 glow(light,0,0,R*.57,.98*flash);
 glow(light,0,0,R*(big?1.54:1.12),.94*flash,.046);
 dot(0,0,R*.105*flash,'#fffdf3',flash);
 front(ext,warm,light,fade*(id===8?.54:1),id===7?.13:.068);
 switch(id){
  case 0:
   glow(warm,0,0,R*.68,fade*.8);motes(11,.8,TAU,.14,light);break;
  case 1:
   front(ext*.67,warm,light,fade*.78,.046);glow(light,0,0,ext*1.4,fade,.064);break;
  case 2:
   motes(29,1.1,1.42,.34,light);clouds(5,.28,.44);break;
  case 3:
   front(ext*1.3,light,light,fade,.04,.32);glow(warm,0,0,R*.95,fade,.32);break;
  case 4:
   clouds(12,.53,.73);ring(0,0,ext*.69,light,1.8,fade*.6,angle+f,angle+f+PI*.78);break;
  case 5:
   clouds(15,.49,.5);motes(39,.95,TAU,.22,light);
   front(R*ease((f-.08)*1.36)*.71,warm,light,fade*.83,.067);break;
  case 6:
   front(ext*1.55,warm,light,fade,.03,.184);
   front(ext*1.24,warm,light,fade*.62,.036,.24);
   glow(light,0,0,R*1.67,fade,.036);motes(34,1.19,.24,.46,light);break;
  case 7:
   clouds(24,.5,.5);motes(67,1.16,TAU,.4,light);
   for(let j=0;j<9;j++){
    let a=j*2.399+seed;
    glow(warm,ext*.76*cos(a),ext*.76*sin(a),R*.37,fade*.6)
   }
   break;
  case 8:
   front(ext*1.13,warm,light,fade,.061,.46);
   c.rotate(1.37);front(ext*1.14,warm,light,fade,.05,.38);
   for(let j=0;j<17;j++){
    let a=j*2.4+seed+f*.42;
    ring(0,0,ext*(.64+.23*rndAt(j)),j%2?light:warm,1.25,fade*.93,a,a+.18+rndAt(j+6)*.67)
   }
   break;
  case 9:
   motes(20,.84,TAU,.18,light);
   for(let i=0;i<5;i++){
    let t=unit((f-.086-.055*i)*1.58);
    if(!t||t>=1)continue;
    let a=i*2.4+seed,d=R*(.33+.27*rndAt(i));
    c.save();c.translate(d*cos(a),d*sin(a));glow(light,0,0,.32*R,.8*(1-t));
    front(.31*R*(1-pow(1-t,2)),i%2?'#ffb256':warm,light,(1-t)*.94,.075);c.restore()
   }
   break
 }
 c.restore()
}
const flightDuration=(b,dist)=>b.form==='ship'?limit(.62+dist*.00075,.73,1.18):limit(.86+dist*.00105,.98,1.66);
function shot(p,q,t,span,b){
 const {beam,core}=fleetOf(b);
 let dx=q.x-p.x,dy=q.y-p.y,len=hypot(dx,dy)||1;
 let a=atan2(dy,dx),gun=min(span*.3,len*.18);
 c.save();c.translate(p.x,p.y);c.rotate(a);c.globalCompositeOperation='lighter';
 let shift=min(span*.15,len*.045);
 for(let i=0;i<2;i++){
  let phase=unit((t-i*.18)/.82),s=i?shift:-shift;
  if(phase<=0||phase>=1)continue;
  let x=mix(gun,len,phase),y=s*(1-phase);
  let w=min(64,(len-gun)*.23,x-gun);
  glow(beam,gun,s,16,exp(-phase*15));
  let grad=c.createLinearGradient(x-w,0,x+.01,0);grad.addColorStop(0,beam+'00');grad.addColorStop(1,beam);
  seg(x-w,y+s*w/len,x,y,grad,5,.25);seg(x-w,y+s*w/len,x,y,grad,1.95,.96);
  seg(x-w*.29,y+s*w*.29/len,x,y,core,1.25,1);
  glow(beam,x,y,11,.96)
 }
 c.restore()
}
function makeFlight(b,time,local,start,ambient=false){
 const p=start||posObj(b),q=atNode(local||b.node);
 return {b,time,local,start,ambient,fly:flightDuration(b,hypot(q.x-p.x,q.y-p.y)),fx:null}
}
function playFlight(run,clock){
 let {b,time,start,local,ambient,fly}=run,t=(clock-time)/fly;
 let p=start||posObj(b),q=atNode(local||b.node),ship=b.form==='ship';
 let span=p.span||bodyRadius(b,p.k);
 if(ship&&start)drawShip(p.x,p.y,p.rot??atan2(q.y-p.y,q.x-p.x),span,b);
 if(t<1){
  if(ship)shot(p,q,t,span,b);
  else{
   if(!ambient)track(b,p,true,q);
   let u=t*(.38+.62*t),z=arcPoint(p,q,u),tail=[];
   for(let j=12;j>=0;j--)tail.push(arcPoint(p,q,max(0,u-j*.015)));
   trail(tail,'#ffc078',ambient?.96:1.35);
   let r=span*(1-.35*u);
   rubble(q,r,z.x,z.y,b.type,1);glow('#feb175',z.x,z.y,min(29,6+r*1.28),.57)
  }
  return false
 }
 if(!run.fx)run.fx=burstFor(b,ambient);
 let f=unit((clock-time-fly)/run.fx.duration);
 shock(q,f,run.fx);
 if(!ambient&&f>.74)stage.classList.remove('flight');
 return f>=1
}
function animateArrival(){
 if(trav&&playFlight(trav,played)){trav=null;invalidate()}
}
let idleRun=null,idleDue=5,nextIsShip=Math.random()<.5,lastShot=0,lastFall=0;
function resetIdle(){
 idleRun=null;idleDue=anim+4+Math.random()*3
}
for(let event of ['pointerdown','wheel','keydown'])window.addEventListener(event,resetIdle,{passive:true,capture:true});
document.addEventListener('visibilitychange',resetIdle);
function idleSchedule(){
 if(calm||route||trav||gesture||(mode===1&&hover)||moving>.008){if(idleRun)resetIdle();return}
 if(paused||idleRun||anim<idleDue)return;
 const clear=(q,off)=>q.x>off&&q.x<W-off&&q.y>topMargin&&q.y<H-(narrow?142:91);
 let options=objects.filter(b=>{
  let p=posObj(b),q=atNode(b.node);
  return clear(p,14)&&clear(q,36)&&hypot(p.x-q.x,p.y-q.y)>min(92,W*.17)
 });
 let select=options.filter(b=>(b.form==='ship')===nextIsShip);
 if(!select.length)select=options;
 if(!select.length){idleDue=anim+3;return}
 if(select.length>1)select=select.filter(b=>b.id!==(b.form==='ship'?lastShot:lastFall));
 const b=select[floor(Math.random()*select.length)];
 nextIsShip=b.form!=='ship';
 if(nextIsShip)lastFall=b.id;else lastShot=b.id;
 idleRun=makeFlight(b,anim,null,null,true)
}
function passes(){
 if(idleRun&&playFlight(idleRun,anim)){
  idleRun=null;idleDue=anim+5.4+Math.random()*4.1
 }
}

let thesisPoints=[],labels=[],avoid=[],subSpots=[];
function labelFits(x,y,w,h,boxes=avoid){
 return x-w*.5>9&&x+w*.5<W-9&&y>(touchMap?touchTop+6:topMargin*(small?1.3:.88))&&y<(touchMap?touchBottom-3:H-(pocket?45:small?76:81))&&!boxes.some(b=>abs(b.x-x)<(b.w+w)*.5&&abs(b.y-y)<(b.h+h)*.5)
}
function tagPlanet(o,p,r,center){
 let alpha=active?(active===o?.7:1-camAmt):focused?(focused.node===o?1:.63):1;
 if(!enabledLabels||alpha<.08||!visible(p,r+42))return;
 let fs=small?9.8:narrow?11:pocket?10:limit(W*.0092,11.6,14);
 let dx=p.x-center.x,dy=p.y-center.y,sg=dx>0?1:-1;
 let v=dy>0?1:-1,mag=Math.atan2(dy,dx);
 let mark=o.name.toUpperCase(),space=small?.9:1.75;
 let w=(fs*.72+space)*mark.length+(small?13:28),h=fs+13;
 let hh=small?1:0;
 let linkHue=o.hue,dst=r+14;
 let lab,ag=0;
 for(let a of [mag,sg===1?0:PI,PI/2*v,0,PI,-PI/2*v,mag-.74,mag+.74]){
   let ca=cos(a),sa=sin(a),side=Math.sign(ca);
   let X=p.x+ca*(r+(small?11:27)+w*.45),Y=p.y+sa*(r+(small?16:27));
   if(abs(ca)<.08)X=p.x;
   if(labelFits(X,Y,w,h)){lab={x:X,y:Y,w,h};ag=a;break}
 }
 if(lab==null){
   let X=limit(p.x,w*.51+8,W-w*.51-8),Y=p.y+(r+14)*v;
   if(!labelFits(X,Y,w,h))Y=p.y-(r+14)*v;
   if(!labelFits(X,Y,w,h))return;
   lab={x:X,y:Y,w,h};ag=atan2(Y-p.y,X-p.x)
 }
 if(camAmt>.15&&(active===o||focused?.node===o&&small))return;
 let {x,y}=lab;
 let ex=x-cos(ag)*(w*.48-3),ey=y-sin(ag)*h*.41,px=p.x+(r+5)*cos(ag),py=p.y+(r+5)*sin(ag);
 if(!small){
   let hdir=ex<px?-1:1;
   seg(px,py,ex-hdir*3,ey,'#b3cde4',.84,.49*alpha);
   dot(ex,ey,1.8,o.hue,.97*alpha)
 }
 let red=hover===o;
 if(!small&&flat>.2&&alpha>.9){
  textLabel('0'+(o.i+1),x,y-15,9.5,o.hue,flat,2,400,'center',true)
 }
 textLabel(mark,x,y,fs,red?o.hue:'#f2f6ff',alpha,space,400);
 avoid.push(lab);labels.push({...lab,o})
}
function visible(p,r){return p.x>-r&&p.y>-r&&p.x<W+r&&p.y<H+r}
function drawThesisLabels(center,rad,alpha){
 if(alpha<.02)return;
 const fs=small?11:12, w=small?54:60, h=18;
 const reserved=[...avoid,{x:center.x,y:center.y,w:2*rad,h:2*rad}];
 for(const [,p,r] of thesisPoints)reserved.push({x:p.x,y:p.y,w:2*r+4,h:2*r+4});
 for(const [o,p,r] of thesisPoints){
  if(!visible(p,r))continue;
  const dx=r+w/2+3,dy=r+h/2+3;
  const side=p.x<center.x?-1:1;
  let best,score=Infinity;
  for(const [u,v] of [[0,-1],[0,1],[side,0],[-side,0],[side*.75,-1],[-side*.75,-1],[side*.75,1],[-side*.75,1],[0,-2],[0,2],[side,-2],[-side,-2],[side,2],[-side,2]]){
   const x=limit(p.x+u*dx,w/2+4,W-w/2-4),y=limit(p.y+v*dy,h/2+3,H-h/2-3);
   let cost=labelFits(x,y,w,h,[])?0:20;
   for(const b of reserved)if(abs(b.x-x)<(b.w+w)/2&&abs(b.y-y)<(b.h+h)/2)cost+=100;
   for(const b of avoid)if(abs(b.x-x)<(b.w+w)/2&&abs(b.y-y)<(b.h+h)/2)cost+=1;
   if(cost<score){best={x,y,w,h,o};score=cost}
   if(!cost)break;
  }
  const {x,y}=best;
  const ex=limit(p.x,x-w/2+3,x+w/2-3),ey=limit(p.y,y-h/2+2,y+h/2-2);
  const a=Math.atan2(ey-p.y,ex-p.x);
  seg(p.x+r*cos(a),p.y+r*sin(a),ex,ey,'#ffcf80',1,.75*alpha);
  textLabel(o.name,x,y,fs,hover===o?'#fff9df':'#ffe1a3',alpha,0,600);
  reserved.push(best);avoid.push(best);labels.push(best)
 }
 for(const [,p,r] of thesisPoints)avoid.push({x:p.x,y:p.y,w:2*r+4,h:2*r+4})
}
function drawNames(center){
 if(!enabledLabels)return;
 let rad=coreRadius(),alp=1-camAmt;
 let coreY=center.y+rad+max(13,scale*21);
 if(alp>.01&&visible(center,rad+22)){
  glow('#06060b',center.x,coreY,80,.97,.34);
  textLabel(tr('ЯВЛЕНИЕ','PHENOMENON'),center.x,coreY,small?11:narrow?12:14.5,pale,alp,small?2:3.26);
  avoid.push({x:center.x,y:coreY,w:small?80:116,h:22});
  labels.push({x:center.x,y:coreY,w:small?80:118,h:24,o:HUB})
 }
 drawThesisLabels(center,rad,alp);
 if(sphere>.5)avoid.push({x:center.x,y:center.y,w:rad*2+8,h:rad*2+8});
 for(let o of LOCS){
   let p=atNode(o),r=planetSize(o,p);avoid.push({x:p.x,y:p.y,w:2*r+5,h:2*r+5});
 }
 tagStation();
 if(mfBox)avoid.push(mfBox);
 for(let o of LOCS){let p=atNode(o);tagPlanet(o,p,planetSize(o,p),center)}
 for(let o of FAR){
  if(o===MF)continue;
  let p=atNode(o),label=o.name.toUpperCase(),w=label.length*8.46;
  if(focused?.node!==o&&(hover===o||flat>.62||zoom>1.47)&&labelFits(p.x,p.y-19,w,17)&&!active){
    textLabel(label,p.x,p.y-19,10.7,'#c7e9f8',.88,1.31);
    avoid.push({x:p.x,y:p.y-19,w,h:20});labels.push({x:p.x,y:p.y-19,w,h:20,o});
  }
 }
}
function station(o){
 let p=atNode(o),{x,y}=p;
 if(o===MF){
  if(visible(p,mfSpan(p))&&(active!==o||camAmt<.18))drawStation(p,mfSpan(p));
  return
 }
 if(!visible(p,35))return;
 if(camAmt<.3&&hypot(p.x-atNode(HUB).x,p.y-atNode(HUB).y)<coreRadius()+4)return;
 let a=hover===o||active===o;
 let s=limit(p.k*.69,small?.45:.56,1.25)*(a?1.32:1),ink=holo>.5?cold:o.hue;
 c.save();c.translate(x,y);c.scale(s,s);
 glow('#83cdff',0,0,27,a?.88:.38);
 c.rotate(PI*.25);
 poly([[-6,-6],[6,-6],[6,6],[-6,6]],'#0c1d32',.88,ink,1.28);
 poly([[-2,-2],[2,-2],[2,2],[-2,2]],ink,.9);
 c.rotate(-PI*.25);

 if(a)ring(0,0,15,ink,.96,1);
 c.restore();
 mark(o,x,y,max(12,13*s),4);
}
function planetSize(o,p){return max(6,p.k*o.rad*.665*(1-.12*flat+.08*sphere-.24*holo))}
let inside=[];
function inspectionBelt(o,p,r,a){
 let focus=para?byPara(para):o.kind==='sector'||o===HUB?null:o.links;
 if(!focus||!focus.length||focus.length>22)return;
 const count=focus.length, rad=r*(r<134?.487:.533);
 ring(p.x,p.y,rad,o.hue,.9,a*.5);
 for(let i=0;i<count;i++){
  let b=byID[focus[i].id-1],th=(i/count-.25)*TAU;
  let x=p.x+cos(th)*rad,y=p.y+sin(th)*rad;
  let lit=hover===b||hover?.slot===b.id;
  let s=asteroidScale(b)*limit(rad*PI*.66/count,4,r*.062);
  let u=max(s+4,min(20,rad*PI/count));
  if(lit){
    c.setLineDash([3,5]);seg(x,y,p.x,p.y,golds,1.3,a*.9);c.setLineDash([]);
    glow('#fa8a32',x,y,s*3.1,.78);
  }
  if(b.form==='ship'){
    drawShip(x,y,th+PI,s*2.9*craftScale*fleetOf(b).scale,b)
  }else if(holo>.78){
    dot(x,y,s*.49,cold,.89*a);
  }else{
    glow('#fe7331',x,y,s*2.3,.52*a);
    rubble(p,s*1.21,x,y,b.type,a);dot(x+.4*s,y-.4*s,1.85,golds,a);
  }
  let f=r>175?12.4:10.1;
  if((count<12&&r>140)||r>178||lit){
   let gap=s+f*(.81+abs(cos(th))*.42);
   let tx=x-cos(th)*gap,ty=y-sin(th)*gap;
   if(para||count<10){
    textLabel(pad(b.id,3),tx,ty,f,lit?pale:'#edf6ff',a,.34,700,'center',true);
    inside.push({x:tx,y:ty,b,u:f*1.05})
   }
  }
  if(lit)guide({x,y},s+6,golds,a);
  inside.push({x,y,b,u,body:true,rot:th+PI,span:b.form==='ship'?s*2.9*craftScale*fleetOf(b).scale:s*1.21});
 }
}
function drawInfoLayer(){
 if(!active||camAmt<.12)return;
 let o=active,p=atNode(o),a=ease((camAmt-.16)*1.25);
 let rad=min(narrow?W*.415:W*(panel.classList.contains('wide')?.192:.201),H*(narrow?(panel.classList.contains('wide')?.133:(small&&H<=660?.19:.18)):.317))*mix(.72,1,a);
 if(touchMap){
  const maxR=touchPortrait?min(W*.415,(sheetTop-touchTop-16)/2.12):min((p.x-touchLeft-9)*.95,(H-touchTop-8)*.46);
  rad=max(40,maxR)*mix(.72,1,a);
 }
 let r=rad, slots=o.kind==='sector'?o.sub:o.kind==='core'?NODES.map(q=>q.id):o.links.map(q=>q.id);
 let count=slots.length,gap=TAU/count;
 if(!count)return;
 let ringCol=o.hue,dense=o.kind==='sector'||count>20;
 let inner=dense?(r<134?.646:r<190?.706:.749):.776;
 let rc=.5*(inner+1),w=r*(1-inner);
 glow('#010716',p.x,p.y,r*2.15,.88*a);
 dot(p.x,p.y,r*inner,'#030913',.29*a);
 if(o.kind==='sector'){
    let pr=min(planetSize(o,p),r*(para?.282:.482));
    planet(p,pr,o,atNode(HUB),true);
 }
 if(o===HUB)sun(p,min(r*.59,coreRadius()*.81));
 if(o.kind==='shell'){
  glow('#ffac46',p.x,p.y,min(78,r*.28),.75*a);
  dot(p.x,p.y,5,golds);ring(p.x,p.y,12,pale,1.3,1)
 }
 if(o===MF){
  drawStation({x:p.x,y:p.y-r*.055},r*.96*stationScale,true);
  textLabel(tr('МФ','MPh'),p.x,p.y+r*.225,limit(r*.083,11,16),'#e5deff',a,1.8);
  if(r>146)textLabel(objections(o.links.length),p.x,p.y+r*.344,limit(r*.066,11,14),o.hue,a,.56,400)
 }else if(o.kind==='sat')station(o);
 ring(p.x,p.y,r,ringCol,.79,a*.52);
 ring(p.x,p.y,r*inner,ringCol,.79,a*.62);
 for(let i=0;i<count;i++){
   let t=-PI*.5+i*gap, id=slots[i],hot=para===id||hover?.slot===id||hover?.kind==='obj'&&hover.id===id,hue=hot?golds:ringCol;
   let a1=t-gap*.477,a2=t+gap*.477;
   if(count===1){a1=-PI*.49;a2=-.51*PI+TAU}
   ring(p.x,p.y,r*rc,hue,w*.94,(hot?.39:.135)*a,a1,a2);
   ring(p.x,p.y,r,hue,hot?2.7:1.55,a*(hot?1:.73),a1,a2);
   let x=p.x+(r*rc)*cos(t),y=p.y+(r*rc)*sin(t);
   let tag=o.kind==='sector'?id:o.kind==='core'?Th[i]:pad(id,3);
   let s=r>205?12:r>140?10.3:9.25,disp=dense&&(count>15||tag.length>3);
   if(disp)s=min(s,(w-4)/(.62*tag.length));
   if(s<7.7&&tag.length>3){s=min(9.4,(w-1.6)/(.61*tag.length))}
   let flip=cos(t)<-.02;
   c.save();c.translate(x,y);
   if(disp)c.rotate(t+(flip?PI:0));
   textLabel(tag,0,0,s,hot?pale:'#edf7ff',a,0,700,'center',true);
   c.restore();
   let xx=p.x+cos(t)*r*1.04,yy=p.y+sin(t)*r*1.04;
   let amt=typeof id==='string'?min(7,byPara(id).length):1;
   if(amt)dot(xx,yy,sqrt(amt)*1.52,hue,a*.92);
   subSpots.push({x:p.x,y:p.y,r,t,gap,slot:id,key:'slot'+id,kind:'slot',node:o,hue,inner});
 }
 if(o.kind!=='sector'&&o!==HUB&&o!==MF){
   let tx=o.name;
   textLabel(tx.toUpperCase(),p.x,p.y+min(34,r*.22),min(13,r*.078),pale,a,r>165?1.7:.6)
 }
 inspectionBelt(o,p,r,a);
}
function drawFocusedLabel(){
 if(!focused||trav||active)return;
 let point=pointMap.get(focused.id);if(!point)return;
 let {p,r}=point,text=key(focused.id),fs=small?10:12,ww=fs*4.6+10,hh=fs+8,rad=max(7,focused.form==='ship'?r*.55:r)+6;
 let panelBox=[];
 if(!panel.hidden){let b=panel.getBoundingClientRect(),a=stage.getBoundingClientRect();panelBox.push({x:b.left-a.left+b.width*.5,y:b.top-a.top+b.height*.5,w:b.width+6,h:b.height+6});}
 let blocked=avoid.concat(panelBox);
 let choices=[[p.x+rad+ww*.5+3,p.y],[p.x-rad-ww*.5-3,p.y],[p.x,p.y-rad-hh*.5-3],[p.x,p.y+rad+hh*.5+3],[p.x+rad+ww*.5,p.y-rad-hh*.5],[p.x-rad-ww*.5,p.y-rad-hh*.5]];
 let at=choices.find(([x,y])=>labelFits(x,y,ww,hh,blocked))||choices.find(([x,y])=>labelFits(x,y,ww,hh,panelBox));if(!at)return;
 let [x,y]=at;c.save();c.globalAlpha=1;c.globalCompositeOperation='source-over';c.beginPath();
 if(c.roundRect)c.roundRect(x-ww*.5,y-hh*.5,ww,hh,4);else c.rect(x-ww*.5,y-hh*.5,ww,hh);
 c.fillStyle='rgba(6,14,25,.89)';c.fill();c.strokeStyle='#c69c58';c.lineWidth=.8;c.stroke();
 textLabel(text,x,y+.5,fs,'#ffe0a6',1,0,600,'center',true);c.restore();
}
function draw(){
 if(!tex.sky)return;
 if(sphereCanvas!==(mode===1))fitCanvas();
 if(mode===1&&gesture&&tagged)planetRefresh=(planetRefresh+2)%7;
 calc();background();
 inside=[];subSpots=[];mfBox=null;
 markers.length=labels.length=thesisPoints.length=avoid.length=hot.length=0;pointMap.clear();
 c.setTransform(pix,0,0,pix,0,0);c.clearRect(0,0,W,H);
 c.globalAlpha=1;c.globalCompositeOperation='source-over';c.setLineDash([]);
 let star=atNode(HUB);
 stardust(); hologram();globe();drawZones();goldRings();
 idleSchedule();
 for(let b of objects){
  let p=posObj(b),r=bodyRadius(b,p.k);
  if(!visible(p,r+142))continue;
  hot.push({p,r,b});pointMap.set(b.id,{p,r})
 }
 hot.sort((a,b)=>(a.b?.form==="ship")-(b.b?.form==="ship")||a.p.z-b.p.z);
 let planets=LOCS.map(o=>({o,p:atNode(o)})).sort((a,b)=>a.p.z-b.p.z);
 shipsAndDust(star,false);
 let body=({o,p})=>{
  let r=planetSize(o,p);
  if(sphere>.5&&warmth[o.i]>.01)ring(p.x,p.y,r+6,o.hue,1.15,warmth[o.i]*sphere);
  if(active!==o||camAmt<.78)planet(p,r,o,star,active===o||focused?.node===o);
  mark(o,p.x,p.y,r+(small?9:6),6)
 };
 for(let obj of planets)if(obj.p.z<star.z)body(obj);
 cores(star);
 for(let obj of planets)if(obj.p.z>=star.z)body(obj);
 shipsAndDust(star,true);
 for(let o of FAR)station(o);
 thesisMarks(star);
 if(!trav&&(hover?.kind==='obj'||focused)){
   let b=hover?.kind==='obj'?hover:focused;
   let pos=pointMap.get(b.id);if(!active&&(!focused||hover===b))track(b,pos?pos.p:posObj(b),!!focused)
 }
 passes();animateArrival();
 markTarget(focused);drawNames(star);drawFocusedLabel();
 if(active&&camAmt>.01) {
   c.fillStyle='rgba(1,5,11,'+.61*camAmt+')';c.fillRect(0,0,W,H);
   drawInfoLayer()
 }else subSpots=[];
 if(!active&&!focused&&camAmt>.04){
  c.fillStyle='rgba(1,5,11,'+.61*camAmt+')';c.fillRect(0,0,W,H)
 }
}
function pick(x,y){
 if(active&&camAmt>.5){
   let nearest=Infinity,best=null;
   for(let p of inside){
    let d=hypot(x-p.x,y-p.y);
    if(d<=p.u+3&&d<nearest){nearest=d;best=p.b}
   }
   if(best)return best;
   for(let p of subSpots){
    let t=atan2(y-p.y,x-p.x),r=hypot(y-p.y,x-p.x)/p.r;
    if(abs(phase(t-p.t))<p.gap/2&&r>=p.inner-.044&&r<=1.117)return p
   }
   return null
 }
 for(let l of labels)if(abs(l.x-x)<l.w*.5+4&&abs(l.y-y)<l.h*.5)return l.o;
 let best=null,score=-100;
 for(let m of markers){
  let d=hypot(m.x-x,m.y-y);
  if(d<=m.r){let n=m.z+1-d/m.r;if(n>score){best=m.o;score=n}}
 }
 if(!best&&inStationZone(x,y))return MF;
 if(!best&&abs(si)>.1&&sphere<.15){
   let u=(x-sx)/scale,v=((y-sy)/scale+altitude(410)*ci)/si,rad=hypot(u,v)/(1+v*ci/cameraDistance),t=atan2(v,u)-yaw;
   if(rad>318&&rad<490)best=LOCS.find(o=>abs(phase(t-o.a))<=wedge);
   if(!best&&rad>90&&rad<250)best=NODES.find(o=>abs(rad-o.r)<min(10,4.5/scale))
 }
 
 return best;
}

const panel=$('panel'),copy=$('copy'),stage=$('stage'),tip=$('tip'),modals=$('views').querySelectorAll('button'),quiet=$('hint');
const uiIcon=(id,small=false)=>'<svg aria-hidden="true"'+(small?' class="tiny"':'')+'><use href="#i-'+id+'"/></svg>';
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const newTab=' target="_blank" rel="noopener noreferrer"';
function sourcePair(index,override){
 const [name,url,pin]=DATA.sources[index],label=esc(override||name);
 const link='<a class="source-reader" href="'+esc(url)+'"'+newTab+'>'+label+'</a>';
 const hint=tr('Зафиксированный текст на GitHub','Source passage on GitHub')+' · '+esc(name);
 const original=pin?'<a class="source-pin" href="'+esc(pin)+'"'+newTab+' title="'+hint+'" aria-label="'+hint+'">↗</a>':'';
 return '<span class="source-pair">'+link+original+'</span>';
}
const baseURL=(id,title)=>sourcePair(DATA.ref[id],title);
// Keep the map and the list on the same edition. Only expand a list entry when it is opened.
const edition=t=>DATA.readings[t.id-1];
const arrowOut='<span aria-hidden="true">↗</span>';
function referenceRow(i){
 const [label,url,hint,pin,pinTitle]=DATA.references[i];
 const link=(href,caption,cls,title)=>'<a class="'+cls+'" href="'+esc(href)+'"'+newTab
    +(title?' title="'+esc(title)+'"':'')+'>'+caption+'</a>';
 return '<li>'+link(url,esc(label)+(pin?'':' '+arrowOut),'kv-source',hint)
   +(pin?link(pin,tr('Архив','Archive')+' '+arrowOut,'kv-archive',pinTitle):'')+'</li>';
}
function cardHeading(t){
 return '<span class="kv-target">'+esc(t.target)+'</span><span class="kv-context">'+esc(t.context)+'</span>';
}
function renderCard(t,reading=false){
 const r=edition(t),id=key(t.id),hash=stableHash(t.id);
 const mapLabel=tr('Ссылка на '+id+' на интерактивной карте',id+' on the interactive map');
 const copyLabel=tr('Скопировать ссылку на '+id+' на интерактивной карте','Copy the link to '+id+' on the interactive map');
 const where=r.where.map(([caption,url,label])=>'<div class="kv-where"><span>'+esc(caption)+'</span>'
  +'<a href="'+esc(url)+'"'+newTab+'>'+esc(label)+' '+arrowOut+'</a></div>').join('');
 const part=(kind,label,body)=>'<div class="kv-part '+kind+'"><h4>'+esc(label)+'</h4>'+body+'</div>';
 const para=s=>'<p>'+esc(s)+'</p>';
 const sources='<details class="card-sources"'+(reading?'':' id="fullText"')+'><summary>'
  +tr('Источники','Sources')+' <span class="kv-count">'+r.refs.length+'</span></summary>'
  +'<p class="kv-note">'+esc(r.note)+'</p><ul class="kv-sources">'+r.refs.map(referenceRow).join('')+'</ul></details>';
 return '<div class="entry-copy">'
  +(reading?'':cardHeading(t)+title(t.q))
  +'<p class="kv-short"><b>'+tr('Короткий ответ.','Short answer.')+'</b> '+esc(t.a)+'</p>'+where
  +'<div class="kv-links"><a href="'+hash+'">'+mapLabel+'</a>'
  +'<button type="button" class="action kv-copy" data-copy="'+hash+'" aria-label="'+copyLabel+'">'+tr('Копировать','Copy')+'</button></div>'
  +part('kv-object',t.subjectTitle,r.quote+para(t.subject))
  +part('kv-point',tr('В чём состоит возражение','What is the objection?'),r.challenge||t.objection.split('\n').map(para).join(''))
  +part('kv-point',tr('Ответ в рамках монофеноменализма','The reply within monophenomenalism'),r.reply)
  +part('kv-assessment',tr('Оценка критики после разбора','Assessment of the objection'),'<p><b>'+esc(t.status)+'</b> '+esc(t.assessment)+'</p>')
  +part('kv-point kv-result',t.conclusionTitle,para(t.conclusion))
  +'<a class="article-link" href="'+esc(t.article)+'" hreflang="'+document.documentElement.lang+'"'+newTab+' title="'+esc(t.articleTitle)+'">'
  +'<span>'+tr('Полный разбор в Каталоге критики','Full article in the Catalog of Criticism')+'</span><b>'+id+' '+arrowOut+'</b></a>'
  +sources+cardNavigation(t,reading)+'</div>';
}
function cardNavigation(t,reading){
 const b=byID[t.id-1],next=t.id%items.length+1;
 const step=(n,caption='')=>'<button type="button" class="action'+(caption?' kv-continue':'')+'" data-go="o'+n+'" title="'+esc(src(n).q)+'">'
   +(caption?'<span>'+caption+'</span>':'')+key(n)+uiIcon('next')+'</button>';
 return '<div class="kv-nav"><h4>'+tr('На карте','On the map')+'</h4>'+placeRow(b)
  +'<div class="flex pairs">'+actionBtn('replay',b.form==='ship'?tr('Выстрел','Replay shot'):tr('Траектория','Replay path'),'replay')
  +step(next)+(t.nextInGroup?step(t.nextInGroup,tr('Дальше в разделе','Continue in this section')):'')+'</div>'
  +(t.other.length?'<h4>'+tr('Похожие вопросы','Related questions')+'</h4>'+itemRows(t.other.map(src)):'')
  +'<div class="kv-bottom"><button class="action" type="button" data-top="'+t.id+'">'+uiIcon('up')+tr('К началу','Back to top')+'</button>'
  +'<a href="'+stableHash(t.id,true)+'">'+(reading?tr('Ссылка на ','Link to ')+key(t.id):tr('Читать в списке','Reading view'))+'</a>'
  +'<button type="button" class="action" data-index>'+tr('Все вопросы','All questions')+'</button></div></div>';
}
function readingTerms(t){
 const r=edition(t);
 return [t.target,t.context,t.subjectTitle,t.conclusionTitle,r.quote,r.reply,...r.where.map(pair=>pair[2]),
  ...r.refs.map(i=>DATA.references[i][0])].join(' ');
}
const searchNorm=v=>String(v||'').toLowerCase().replace(/ё/g,'е').replace(/<[^>]*>/g,' ').replace(/[^\p{L}\p{N}.]+/gu,' ').trim();
const searchIndex=items.map(t=>({t,terms:searchNorm([
 key(t.id),t.q,t.subject,t.objection,t.a,t.assessment,t.status,t.conclusion,t.articleTitle,readingTerms(t),
 DATA.groups[t.g-1],DATA.types[t.k],...t.targets.flatMap(p=>[p,DATA.paras[p]||'']),
 t.main,DATA.paras[t.main]||'',...t.cit.map(i=>DATA.sources[i][0])
].join(' '))}));
function searchItems(query){
 let raw=query.trim(),cr=raw.match(/^cr[\s-]*(\d{1,3})$/i);
 if(cr)return items.filter(t=>t.id===Number(cr[1]));
 if(/^\d{1,3}$/.test(raw)&&src(Number(raw)))return [src(Number(raw))];
 let paraQuery=raw.match(/^§?\s*(\d+(?:\.\d+)+)\s*$/);
 if(paraQuery)return items.filter(t=>t.targets.includes(paraQuery[1])||t.main===paraQuery[1]);
 let words=searchNorm(raw).split(/\s+/).filter(Boolean);
 return searchIndex.filter(x=>words.every(w=>x.terms.includes(w))).map(x=>x.t);
}
const stableHash=(id,reading=false)=>'#'+(reading?'read-':'')+key(id);
const language=$('language'),alternate=language.getAttribute('href');
function syncLanguage(){language.setAttribute('href',alternate+location.hash)}
syncLanguage();
function setStable(id,reading=false){
 const hash=id?stableHash(id,reading):'';
 if(location.hash!==hash)history.replaceState(history.state,'',location.pathname+location.search+hash);
 syncLanguage();
}
const countText=(n,one,two,many)=>n+' '+(n%100>=11&&n%100<=14?many:n%10===1?one:n%10>=2&&n%10<=4?two:many);
const objections=n=>english?n+(n===1?' objection':' objections'):countText(n,'возражение','возражения','возражений');
const sections=n=>english?n+(n===1?' section':' sections'):countText(n,'параграф','параграфа','параграфов');
const nameOf=o=>o.name;
const eyebrow=$('eyebrow');
let route='',hist=[],onReturn=null,baseCam=null,portalEntryRestored=false;
function reportPortalStep(){if(portalEntryRestored)window.dispatchEvent(new Event('mf-mapobjections-step'));}
function disappear(){quiet.classList.add('quiet')}
function row(to,label,badge='',counter='',cls=''){
 return '<button class="row '+cls+'" data-go="'+to+'">'+badge+'<span class="cap">'+label+'</span>'+(counter!==''?'<span class="cnt">'+counter+'</span>':'')+uiIcon('next',true)+'</button>';
}
const idx=s=>'<span class="index">'+s+'</span>';
function dotFor(o){
 if(o===MF)return '<svg viewBox="0 0 24 24" style="color:'+o.hue+'" aria-hidden="true"><g transform="rotate(-25 12 12)"><path d="M1 12h22m-11-8v16M3 6h5v12H3zM16 6h5v12h-5zM3 9h5m8 0h5M3 15h5m8 0h5"/><rect x="10" y="9" width="4" height="6" rx="1"/></g></svg>';
 return o.kind==='sector'?'<i class="orb" style="--local:'+o.hue+'"></i>':o===HUB?'<i class="sun"></i>':o.kind==='shell'?idx(Th[o.i]):'<i class="diamond"></i>';
}
function nodeRow(o){
 let tag=o.kind==='shell'?esc(o.text):'<b>'+esc(o.name)+'</b>';
 if(o===HUB)tag+=tr('<em>Пять тезисов</em>','<em>Five theses</em>');
 return row('n'+o.id,tag,dotFor(o),o===HUB?'':o.links.length)
}
function itemRows(cs){
 return cs.map(t=>row('o'+t.id,esc(t.q),idx(pad(t.id,3)))).join('')
}
function paraRows(o){
 return o.sub.map(n=>row('p'+n,esc(DATA.paras[n]),idx(n),byPara(n).length)).join('')
}
const title=(t,lg=false)=>'<h2'+(lg?' class="large"':'')+'>'+esc(t)+'</h2>';
const note=t=>'<p class="note">'+t+'</p>';
const head=t=>'<h3>'+esc(t)+'</h3>';
const actionBtn=(to,t,ic)=>'<button type="button" class="action" data-go="'+to+'">'+(ic?uiIcon(ic):'')+esc(t)+'</button>';
const topicOf=t=>t[0]==='T'?'n'+t:t[0]==='F'?'nmf':'p'+t;
function placeRow(b){
 let m=b.it.main,o=b.node;
 return o.kind==='sector'?row('p'+m,esc(DATA.paras[m])+'<em>'+o.name+' · § '+m+'</em>',dotFor(o),byPara(m).length):nodeRow(o)
}
function getContent(path){
 let kind=path[0],id=path.slice(1),html='',label='',accent=golds,activeNode=null,selectedItem=null,sectionKey=null;
 if(path==='guide'){
  if(english){
   label='Guide';
   html=title('How to read the map',true)
    +'<p>The phenomenon is at the center. Each gold ring around the star represents one of the five theses. Select the glowing point on a ring to read the thesis.</p>'
    +head('Seven planets')+'<p>Each planet represents a chapter of the Model of the Phenomenon. Select a section number on a ring to see the objections connected to it on the inner orbit. Diamonds mark terms and additional materials.</p>'
    +head('Monophenomenalism station')+'<p>The Monophenomenalism station travels on the violet orbit. Selecting the station or its belt opens '+objections(MF.links.length)+'. Some also concern other areas of the map.</p>'
    +head('204 objections')+'<p>Each asteroid, comet or spacecraft represents one objection. Its path shows what the objection addresses. Size and shape help distinguish the objects. They do not measure the strength of the argument.</p>'
    +head('Reading the entries')+'<p>Each entry gives the objection and reply, assesses the criticism and explains the conclusion. The Catalog of Criticism link opens the full article. Under Sources, select a title to read the text or Archive to open the version used in the article.</p><p>List view supports searches by CR number, section or keyword. RU switches to the Russian version of the same question.</p>'
    +head('Sphere view')+'<p>The sphere resumes its slow rotation as soon as you release it. Hover over an object or touch and hold it to pause. The closer a thesis shell is to the Sun, the brighter its rim. Color highlights the areas involved.</p>'
    +head('Controls')+'<p>Drag to rotate. Use the wheel or pinch to zoom. Pan with two fingers or hold Shift while dragging. Pause stops the motion.</p>'
    +(touchMap?head('On a phone')+'<p>Drag the handle above a card up to expand it or down to collapse it. Swipe up on the arrow tab to hide the browser bars. Swipe down to restore them. A full-screen button appears when supported.</p>':'')
    +note('Keys 1–4 change the view, arrows rotate, + and − zoom. Space pauses motion, Esc goes back and Home resets the view.')
    +head('Key')+note('The compact station label MPh stands for Monophenomenalism. Counts show the objections linked to each section. One objection can appear in several sections.')
    +'<div class="flex">'+actionBtn('dir','Layers','layers')+'</div>';
  }else{
  label='Путеводитель';
  html=title('Как читать карту',true)
  +'<p>В центре - «Явление». Каждое золотое кольцо рядом со звездой обозначает один из пяти тезисов. Выберите светящуюся точку на кольце, чтобы прочесть его.</p>'
  +head('Семь планет')+'<p>Планета открывает раздел «Модели явления». Выберите номер параграфа на кольце. На внутренней орбите появятся связанные с ним возражения. Ромбами отмечены термины и дополнительные материалы.</p>'
  +head(tr('Станция «Монофеноменализм»','Monophenomenalism station'))+'<p>На сиреневой орбите находится станция «Монофеноменализм». Нажмите на станцию или на свободное место в её поясе, чтобы открыть '+objections(MF.links.length)+'. Некоторые из них касаются и других разделов карты.</p>'
  +head('204 возражения')+'<p>Выберите астероид, комету или корабль. Корабль стреляет по цели с орбиты, астероиды и кометы летят к ней. Если вопрос затрагивает несколько мест, все они указаны в разборе.</p>'
  +note('У каждого возражения один объект. Размер и форма помогают различать объекты. Они ничего не говорят о силе довода. Мелкая космическая пыль служит фоном.')
  +head('Чтение карточек')+'<p>В каждой карточке есть возражение, ответ, оценка критики и вывод. Ссылка на Каталог критики открывает полную статью. В «Источниках» название ведёт к тексту. Кнопка «Архив» открывает версию, которую разбирали в статье.</p><p>В режиме «Читать списком» доступен поиск по номеру CR, параграфу или слову. Кнопка EN открывает тот же вопрос на английском.</p>'
  +head('Вид «Сфера»')+'<p>После ручного поворота сфера сразу продолжает медленно вращаться. Чтобы остановить её, наведите курсор на объект или удерживайте на нём палец. Чем ближе оболочка тезиса к Солнцу, тем ярче её край. Цвет показывает, какие области затронуты.</p>'+head('Управление')+'<p>Когда вы не трогаете карту, корабли иногда стреляют, а метеориты падают. Пауза останавливает движение.</p><p>Ведите по карте, чтобы повернуть её. Колесо мыши или два пальца меняют масштаб. Сдвинуть карту можно двумя пальцами или перетаскиванием с Shift.</p>'
  +(touchMap?head('На телефоне')+'<p>Вращайте карту одним пальцем. Двумя пальцами можно менять масштаб и сдвигать карту. Чтобы развернуть карточку, потяните за полоску над ней вверх. Потяните вниз, чтобы свернуть.</p><p>Чтобы спрятать панели браузера, потяните вверх за прямоугольник со стрелками. Обратный жест возвращает панели. Если браузер поддерживает полноэкранный режим, его можно включить кнопкой в шапке.</p>':'')
  +note('Клавиши 1–4 меняют вид, стрелки поворачивают карту, + и − меняют масштаб. Пробел останавливает движение. Esc возвращает на шаг назад, Home возвращает к общему плану.')
  +head('Обозначения')+note('Короткая подпись станции «МФ» означает «Монофеноменализм». Числа рядом с пунктами показывают количество связанных возражений. Одно и то же возражение может быть связано с несколькими пунктами.')
  +'<div class="flex">'+actionBtn('dir','К слоям','layers')+'</div>';
  }
 }else if(path==='dir'){
  label=tr('Слои карты','Map layers');
  html=title(tr('От ядра к орбитам','From the core to the orbits'),true)+row('all',tr('<b>Все возражения</b>','<b>All objections</b>'),uiIcon('layers'),items.length)
  +head(tr('Ядро и термины','Core and terms'))+nodeRow(HUB)+nodeRow(FAR[0])
  +head(tr('Модель явления · 97 параграфов','Model of the Phenomenon · 97 sections'))+LOCS.map(nodeRow).join('')
  +head(tr('Работы и материалы','Works and resources'))+FAR.slice(1).map(nodeRow).join('')
  +note(tr('Числа показывают, сколько возражений связано с каждым разделом. Одно возражение может касаться нескольких разделов.','Counts show how many objections relate to each section. An objection can concern more than one section.'));
 }else if(path==='catalog'){
  label=tr('Каталог возражений','List of objections');html=title(tr('Каталог возражений','List of objections'),true).replace('class="large"','class="sr"');selectedItem=catalogSelected?byID[catalogSelected-1]:null;
 }else if(kind==='o'){
  selectedItem=byID[Number(id)-1];let b=selectedItem,t=b.it,o=b.node;
  label=key(t.id)+' · '+DATA.types[t.k];accent=o.hue;
  html=renderCard(t);
 }else{
  let o=kind==='p'?DICT[id[0]]:DICT[id];if(!o)return null;
  accent=o.hue;activeNode=o;
  if(kind==='p'){
    sectionKey=id;
    let group=byPara(id);
    label=o.name+' · § '+id;
    html=title(DATA.paras[id])+note(baseURL(id,tr('Модель явления · § ','Model of the Phenomenon · § ')+id))
     +head(objections(group.length))+itemRows(group)
     +'<div class="flex">'+actionBtn('n'+o.id,tr('Все параграфы','All sections'),'layers')+'</div>';
  }else if(o===HUB){
    label=tr('Ядро · 5 тезисов','Core · 5 theses');
    html=title(o.name,true)+note(tr('Выберите тезис на кольце или в списке. Справа указано, сколько возражений его касается.','Select a thesis on its ring or in the list. The number on the right shows how many objections concern it.'))
      +NODES.map(nodeRow).join('');
  }else if(o.kind==='sector'){
    label=tr('Модель явления · 0','Model of the Phenomenon · 0')+o.id;
    html=title(o.name,true)+note(sections(o.sub.length)+' · '+objections(o.links.length))
      +'<div class="flex">'+actionBtn('n'+o.id,tr('Параграфы','Sections'),'pie')+actionBtn('s'+o.id,tr('Возражения','Objections'),'layers')+'</div>'
      +(kind==='s'?itemRows(o.links):paraRows(o));
    html=html.replace('class="action" data-go="'+path+'"','class="action on" aria-pressed="true" data-go="'+path+'"');
  }else{
    label=o===MF?tr('Орбитальная станция · Монофеноменализм','Orbital station · Monophenomenalism'):o.kind==='shell'?tr('Ядро · ','Core · ')+nameOf(o):tr('Орбита · материалы','Orbit · resources');
    html=title(o.text||o.name,!o.text)+(o.text?note(baseURL(o.id,tr('Модель явления · ','Model of the Phenomenon · ')+nameOf(o))):'')
      +head(objections(o.links.length))+itemRows(o.links);
  }
 }
 return {html,label,accent,activeNode,selectedItem,sectionKey};
}
function focusZoom(o){
 if(o.kind==='sector')return narrow?1.84:1.9;
 return o.kind==='core'?1.48:1.42;
}
function setWide(v){
 panel.classList.toggle('wide',v);
 $('mobileGrip').setAttribute('aria-expanded',String(v));
 $('mobileGrip').setAttribute('aria-label',v?tr('Свернуть карточку','Collapse card'):tr('Развернуть карточку','Expand card'));
 let to=v?tr('Свернуть','Collapse'):tr('Развернуть','Expand');
 $('enlarge').title=to;$('enlarge').setAttribute('aria-label',to);
 $('enlarge').innerHTML=uiIcon(v?'shrink':'maxread');
}
function openRoute(next,restore=null,replace=false){
 if(next==='all'||next==='search')next='catalog';
 if(next==='replay'){if(focused){runAttack(focused);invalidate()}return}
 if(!restore&&route===next)return;
 let state=getContent(next);if(!state)return;
 reportPortalStep();
 if(route==='catalog')parkCatalog();
 let fromPanel=!!route,prior=active,old=active||focused?.node;
 if(!route){
  baseCam={x:wantedX,y:wantedY,z:targetZoom};
  onReturn=document.activeElement;
 }
 if(!restore&&route&&!replace&&!(old===state.activeNode&&/^[ns]\d$/.test(route)&&/^[ns]\d$/.test(next))){
   hist.push({path:route,scroll:copy.scrollTop,full:!!$('fullText')?.open,wide:panel.classList.contains('wide')});
   if(hist.length>60)hist.shift()
 }
 route=next;active=state.activeNode;focused=state.selectedItem;para=state.sectionKey;
 setStable(focused?.it.id||null,next==='catalog');
 let node=active||focused?.node||null;
 if(focused){
   vx=vy=0;targetZoom=zoom;targetYaw=yaw;targetIncl=inclination;wantedX=panX;wantedY=panY;
   if(abs(swipeX)+abs(swipeY)>.01){panX=sx-cx;panY=sy-cy;wantedX=panX;wantedY=panY;camAmt=0;swipeX=swipeY=0;camFocus=null}
 }else if(node){
   if(node!==camFocus&&camAmt>.01)transferCamera(node);
   camFocus=node;
   targetZoom=focusZoom(active);
   vx=vy=0;
 }else if(baseCam){targetZoom=baseCam.z}
 cancelAttack();
 if(focused&&next!=='catalog'&&!restore&&!calm&&(!fromPanel||fromMap))runAttack(focused,prior);
 panel.hidden=false;stage.classList.add('inspect');
 panel.style.setProperty('--accent',state.accent);eyebrow.textContent=state.label;
 $('back').hidden=!hist.length&&!(next==='catalog'&&catalogHistory.length);
 $('layers').setAttribute('aria-expanded',String(route==='dir'));
 setWide(restore?restore.wide:next==='catalog'?(catalogWide??!narrow):!touchPortrait||!active);
 panel.classList.toggle('catalog',next==='catalog');
 smaller.hidden=larger.hidden=next!=='catalog'&&next[0]!=='o';
 copy.innerHTML=state.html;
 if(next==='catalog')mountCatalog();
 if(restore?.full&&$('fullText'))$('fullText').open=true;
 copy.scrollTop=restore?.scroll||0;
 $('announce').textContent=state.label+' · '+copy.querySelector('h2').textContent;
 if(document.activeElement!==cvs&&document.activeElement?.closest?.('button')||document.activeElement===document.body)copy.focus({preventScroll:true});
 clearHover();disappear();invalidate()
}
let fromMap=false;
function cancelAttack(){
 stage.classList.remove('flight');trav=null;
}
function runAttack(b,local=null){
 cancelAttack();
 let start=null;
 if(local){
  let a=inside.find(e=>e.b===b&&e.body);
  if(a)start={x:a.x,y:a.y,k:scale,span:a.span,rot:a.rot};
  else{
   let slot=subSpots.find(e=>e.slot===b.id);
   if(slot)start={x:slot.x+slot.r*.85*cos(slot.t),y:slot.y+slot.r*.85*sin(slot.t),k:scale};
  }
 }
 trav=makeFlight(b,played,local,start);
 stage.classList.add('flight');
 
}
function closeAll(rewind=true){
 cancelAttack();
 if(!route)return;
 reportPortalStep();
 let returnFocus=panel.contains(document.activeElement);
 if(route==='catalog')parkCatalog();panel.classList.remove('catalog');
 if(baseCam&&rewind){targetZoom=baseCam.z;wantedX=baseCam.x;wantedY=baseCam.y}
 baseCam=null;active=para=focused=trav=null;route='';hist.length=0;
 setStable(null);
 if(returnFocus)(onReturn?.isConnected&&onReturn!==document.body?onReturn:cvs).focus({preventScroll:true});
 panel.hidden=true;stage.classList.remove('inspect');copy.innerHTML='';
 $('layers').setAttribute('aria-expanded','false');
 clearHover();invalidate()
}
function previous(){
 if(route==='catalog'&&catalogHistory.length){let r=catalogHistory.pop();selectCatalog(r.id,{remember:false,scroll:r.scroll});return;}
 if(hist.length){let s=hist.pop();openRoute(s.path,s)}
 else closeAll()
}
function engage(o){fromMap=true;try{chooseObject(o)}finally{fromMap=false}}
function chooseObject(o){
 if(!o){if(route)closeAll();return}
 if(route==='catalog'&&(o.kind==='obj'||o.kind==='slot'&&typeof o.slot==='number')){selectCatalog(o.kind==='obj'?o.id:o.slot);return;}
 if(o.kind==='slot')openRoute(typeof o.slot==='number'?'o'+o.slot:o.slot[0]==='T'?'n'+o.slot:'p'+o.slot);
 else if(o.kind==='obj'){if(o===focused)openRoute('replay');else openRoute('o'+o.id)}
 else openRoute('n'+o.id)
}
const smaller=$('smaller'),larger=$('larger');
let textSize=0;
function resizeText(step){
 if(route==='catalog')rememberPosition();
 textSize=limit(step,-2,5);
 panel.style.setProperty('--kv-scale',String(1+textSize*.1));
 smaller.disabled=textSize===-2;larger.disabled=textSize===5;
 if(route==='catalog')restorePosition();
}
smaller.onclick=()=>resizeText(textSize-1);
larger.onclick=()=>resizeText(textSize+1);
async function copyAddress(button){
 const uri=new URL(button.dataset.copy,location.href);
 uri.search='';
 let copied=false;
 try{await navigator.clipboard.writeText(uri.href);copied=true}catch{
  const field=document.createElement('textarea');
  field.value=uri.href;field.readOnly=true;field.style.cssText='position:fixed;inset:0;opacity:0';
  panel.appendChild(field);
  try{field.select();copied=document.execCommand('copy')}catch{}
  field.remove();button.focus({preventScroll:true});
 }
 if(!copied){window.prompt(tr('Ссылка на карту','Map link'),uri.href);return}
 button.textContent=tr('Скопировано','Copied');
 $('announce').textContent=tr('Ссылка скопирована','Link copied');
 setTimeout(()=>{button.textContent=tr('Копировать','Copy')},1800);
}
function showAllQuestions(){
 openReader();
 group.value='0';$('readerSearch').value='';revealId=null;
 pages.querySelectorAll('details[id^="entry"][open]').forEach(d=>d.open=false);
 catalogHistory=[];catalogSelected=null;focused=null;clearHover();cancelAttack();
 pages.querySelectorAll('details.selected').forEach(d=>d.classList.remove('selected'));
 $('back').hidden=!hist.length;
 showGroup();setStable(null);$('readerSearch').focus({preventScroll:true});invalidate();
}
copy.addEventListener('click',e=>{
 const but=e.target.closest('button');
 if(!but)return;
 if(but.hasAttribute('data-copy')){copyAddress(but);return}
 if(but.hasAttribute('data-index')){showAllQuestions();return}
 if(but.hasAttribute('data-top')){
  if(reader.contains(but))selectCatalog(Number(but.dataset.top),{remember:false});
  else{copy.scrollTop=0;copy.focus({preventScroll:true})}
  return;
 }
 if(!reader.contains(but)&&but.dataset.go)openRoute(but.dataset.go);
});
$('layers').onclick=()=>route==='dir'?closeAll():openRoute('dir');
$('help').onclick=()=>route==='guide'?previous():openRoute('guide');
$('back').onclick=previous;
$('close').onclick=()=>closeAll();
$('enlarge').onclick=()=>{setWide(!panel.classList.contains('wide'));invalidate()};
function hoverInfo(o){
 if(o.kind==='obj')return [key(o.id)+' · '+nameOf(o.node),o.it.q];
 if(o.kind==='slot'){
  let i=o.slot;
  if(typeof i==='number')return [key(i),src(i).q];
  if(i[0]==='T')return [nameOf(DICT[i]),DICT[i].text];
  return ['§ '+i+' · '+objections(byPara(i).length),DATA.paras[i]]
 }
 if(o.kind==='shell')return [nameOf(o),o.text];
 if(o===MF)return [tr('Станция «Монофеноменализм»','Monophenomenalism station'),o.name+' · '+objections(o.links.length)];
 if(o===HUB)return [o.name,tr('Пять тезисов','Five theses')];
 return [o.name,(o.sub.length?sections(o.sub.length)+' · ':'')+objections(o.links.length)]
}
function clearHover(){
 hover=null;tip.hidden=true;hoverKey='';cvs.style.cursor=gesture?'grabbing':'grab';invalidate()
}
function hoverAt(x,y){
 let o=pick(x,y);
 if(!o){if(hover)clearHover();return}
 let k=o.kind+'/'+(o.key||o.id);
 if(hoverKey!==k){
  hoverKey=k;hover=o;cvs.style.cursor='pointer';invalidate();
  let [a,b]=hoverInfo(o);
  tip.innerHTML='<span class="tinytext">'+esc(a)+'</span><strong>'+esc(b)+'</strong>';
  tip.hidden=false;
 }
 let w=tip.offsetWidth,h=tip.offsetHeight,left=x+17,top=y+18;
 if(left+w>W-12)left=x-w-18;
 if(top+h>H-25)top=y-h-17;
 tip.style.left=max(8,left)+'px';tip.style.top=max(8,top)+'px';
}

const reader=$('reader'),pages=$('pages'),group=$('group');
let built=false,catalogSelected=null,catalogScroll=0,catalogWide=null,catalogHistory=[],revealId=null;
function buildReader(){
 group.innerHTML='<option value="0">'+tr('Все разделы','All sections')+'</option>'
  +DATA.groups.map((s,i)=>'<option value="'+(i+1)+'">'+esc(s)+'</option>').join('');
 const intro='<div id="intro"><small>'+tr('Монофеноменализм · Модель явления','Monophenomenalism · Model of the Phenomenon')+'</small>'
  +'<h2>'+tr('Карта возражений','Map of Objections')+'</h2><p>'+esc(DATA.intro[0])+'</p>'
  +'<details class="preface"><summary>'+tr('Пять тезисов модели','The five theses')+'</summary>'
  +NODES.map(o=>'<p>'+baseURL(o.id,Th[o.i])+'　'+esc(o.text)+'</p>').join('')+'</details><p>'+esc(DATA.intro[1])+'</p></div>';
 const empty='<p id="readerEmpty" class="note" role="status" hidden>'
  +tr('Ничего не найдено. Попробуйте другое слово, номер CR или выберите другой раздел.','No matches. Try a different keyword, CR number or section.')+'</p>';
 function entry(t){
  return '<details id="entry'+t.id+'"><summary><small>'+key(t.id)+'</small><span class="kv-question">'+cardHeading(t)
   +'<span class="kv-title">'+esc(t.q)+'</span></span></summary><div class="readbody"></div></details>';
 }
 pages.innerHTML='<article>'+intro+empty+DATA.groups.map((name,i)=>'<section id="g'+(i+1)+'"><h3>'+esc(name)+'</h3>'
  +items.filter(t=>t.g===i+1).map(entry).join('')+'</section>').join('')+'</article>';
 built=true;
}
function loadEntry(entry){
 const body=entry.querySelector('.readbody');
 if(!body.firstChild)body.innerHTML=renderCard(src(Number(entry.id.slice(5))),true);
}
function showGroup(reset=true){
 const query=$('readerSearch').value, found=new Set(searchItems(query).map(t=>t.id));let shown=0;
 for(let [i,s]of Array.from(pages.querySelectorAll('section')).entries()){
  let eligible=+group.value===0||+group.value===i+1,visible=0;
  for(let d of s.querySelectorAll('details[id^="entry"]')){
   let id=Number(d.id.slice(5)),matches=eligible&&found.has(id),reveal=id===revealId;
   d.hidden=!matches&&!reveal;if(matches){shown++;visible++;}else if(reveal)visible++;
  }
  s.hidden=!visible;
 }
 $('intro').hidden=group.value!=='0'||!!query.trim();
 $('readerSearchCount').textContent=objections(shown)+(revealId&&!found.has(revealId)||revealId&&+group.value&&src(revealId).g!==+group.value?tr(' + связанное',' + related'):'');
 $('readerEmpty').hidden=shown>0||!!revealId;
 if(reset){pages.scrollTop=0;readingPosition=null;syncCatalogSelection();}
}
function syncCatalogSelection(){
 if(route!=='catalog')return;
 let current=catalogSelected?$('entry'+catalogSelected):null;
 if(current&&!current.hidden&&!current.closest('section').hidden)return;
 let open=[...pages.querySelectorAll('details[id^="entry"][open]')].filter(d=>!d.hidden&&!d.closest('section').hidden);
 if(open.length===1){selectCatalog(Number(open[0].id.slice(5)),{remember:false,scroll:0});return;}
 if(current||focused){
  pages.querySelectorAll('details.selected').forEach(d=>d.classList.remove('selected'));
  catalogSelected=null;focused=null;cancelAttack();clearHover();setStable(null);$('announce').textContent=tr('Каталог возражений','List of objections');invalidate();
 }
}
group.onchange=()=>{revealId=null;showGroup()};$('readerSearch').oninput=()=>{revealId=null;showGroup()};
function mountCatalog(){
 if(!built){buildReader();showGroup(false);}
 reader.hidden=false;copy.appendChild(reader);pages.scrollTop=catalogScroll;restorePosition();
 if(catalogSelected)requestAnimationFrame(()=>{if(route==='catalog')focusCatalogObject(catalogSelected);});
}
function parkCatalog(){
 catalogScroll=pages.scrollTop;catalogWide=panel.classList.contains('wide');
 reader.hidden=true;document.body.appendChild(reader);
}
function focusCatalogObject(id){
 let obj=byID[id-1];if(!obj)return;
 cancelAttack();active=para=null;focused=obj;camAmt=0;camFocus=null;swipeX=swipeY=0;vx=vy=0;
 targetZoom=zoom;targetYaw=yaw;targetIncl=inclination;calc();
 let bounds=panel.getBoundingClientRect(),stageBounds=stage.getBoundingClientRect(),point=posObj(obj);
 let topPanel=bounds.left-stageBounds.left<40&&bounds.width>W*.8;
 let tx=topPanel?W*.5:max(40,(bounds.left-stageBounds.left)*.5);
 let ty=topPanel?max(60,(bounds.top-stageBounds.top+topMargin)*.5):cy;
 wantedX=panX+tx-point.x;wantedY=panY+ty-point.y;clampPan();
 clearHover();invalidate();
}
// Keep a reading position relative to the visible text. A different width or
// text size can rewrap hundreds of questions above it, changing their height.
let readingPosition=null;
function rememberPosition(anchor=null){
 if(route!=='catalog'||!pages.clientWidth)return;
 const box=pages.getBoundingClientRect();
 if(!anchor&&pages.scrollTop>0){
  const hit=document.elementFromPoint(box.left+box.width/2,box.top+min(22,box.height/2));
  anchor=hit?.closest('summary,p,h3,h4,li,button,.article-link,details');
  if(anchor&&!pages.contains(anchor))anchor=null;
 }
 readingPosition=anchor?{anchor,offset:anchor.getBoundingClientRect().top-box.top,width:pages.clientWidth}:null;
}
function restorePosition(){
 if(route!=='catalog'||!readingPosition||!pages.clientWidth)return;
 const {anchor,offset}=readingPosition;
 if(!anchor.getClientRects().length){readingPosition=null;return}
 const dy=anchor.getBoundingClientRect().top-pages.getBoundingClientRect().top-offset;
 if(abs(dy)>.5)pages.scrollTop+=dy;
 readingPosition.width=pages.clientWidth;
}
pages.style.overflowAnchor='none';
pages.addEventListener('scroll',()=>{
 if(!readingPosition||readingPosition.width===pages.clientWidth)rememberPosition();
},{passive:true});
if(typeof ResizeObserver!=='undefined'){
 const resizeReader=new ResizeObserver(()=>{
  if(readingPosition&&readingPosition.width!==pages.clientWidth)restorePosition();
 });
 resizeReader.observe(pages);
}
function selectCatalog(id,{remember=true,scroll=null}={}){
 let t=src(id);if(!t)return;
 if(route!=='catalog')openRoute('catalog');
 if(remember&&catalogSelected&&catalogSelected!==id){catalogHistory.push({id:catalogSelected,scroll:pages.scrollTop});if(catalogHistory.length>60)catalogHistory.shift();}
 let target=$('entry'+id);if(!target)return;
 if(catalogSelected!==id)reportPortalStep();
 if(target.hidden||target.closest('section').hidden){revealId=id;showGroup(false);}
 loadEntry(target);catalogSelected=id;target.open=true;
 for(let d of pages.querySelectorAll('details[id^="entry"].selected'))d.classList.toggle('selected',d===target);
 target.classList.add('selected');
 setStable(id,true);focusCatalogObject(id);
 $('back').hidden=!hist.length&&!catalogHistory.length;
 $('announce').textContent=key(id)+' · '+t.q;
 if(scroll!=null){pages.scrollTop=scroll;rememberPosition();}
 else{target.querySelector('summary').focus({preventScroll:true});pages.scrollTop+=target.getBoundingClientRect().top-pages.getBoundingClientRect().top-8;rememberPosition(target);}
}
pages.onclick=e=>{
 let b=e.target.closest('button[data-go]');
 if(b){
  const dest=b.dataset.go;
  if(dest[0]==='o')selectCatalog(Number(dest.slice(1)));
  else if(dest==='replay'){
   const id=Number(b.closest('details[id^="entry"]').id.slice(5));
   openRoute('o'+id);openRoute('replay');
  }else openRoute(dest);
  return;
 }
 let summary=e.target.closest('summary'),entry=summary?.parentElement;
 if(entry?.id.startsWith('entry')){let id=Number(entry.id.slice(5));
  if(!entry.open)loadEntry(entry);
  if(entry.open&&catalogSelected!==id){e.preventDefault();selectCatalog(id,{scroll:pages.scrollTop});}
  else if(!entry.open)requestAnimationFrame(()=>{if(route==='catalog'&&entry.open&&catalogSelected!==id)selectCatalog(id,{scroll:pages.scrollTop});});
 }
};
panel.addEventListener('transitionend',e=>{if(route==='catalog'&&catalogSelected&&e.target===panel&&['top','width'].includes(e.propertyName))focusCatalogObject(catalogSelected);});
function openReader(id=null){
 if(route!=='catalog')openRoute('catalog');
 if(id)selectCatalog(id,{remember:false});
}
$('reading').onclick=()=>route==='catalog'?closeAll():openReader();
function followHash(){syncLanguage();let m=location.hash.match(/^#(read-)?CR-(\d{3})$/i);if(!m||!src(Number(m[2])))return;let id=Number(m[2]);if(m[1])openReader(id);else openRoute('o'+id);}
addEventListener('hashchange',()=>{if(canRun)followHash();});


// Deep links work in any tab. Store transient view preferences only for a same-tab switch.
const switchKey='mapobjections.languageSwitch';
language.addEventListener('click',e=>{
 if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0)return;
 const query=$('readerSearch').value.trim();
 const state={href:language.href,at:Date.now(),route,mode,paused,wide:panel.classList.contains('wide'),
  textSize,group:group.value,query:/^(?:CR[\s-]*|§\s*)?[\d.]+$/i.test(query)?query:''};
 try{sessionStorage.setItem(switchKey,JSON.stringify(state))}catch{}
});
function restoreView(){
 let saved;
 try{
  saved=JSON.parse(sessionStorage.getItem(switchKey));
  sessionStorage.removeItem(switchKey);
 }catch{}
 if(!saved||saved.href!==location.href||Date.now()-saved.at>30000){followHash();return}
 if(Number.isInteger(saved.textSize))resizeText(saved.textSize);
 if(Number.isInteger(saved.mode)&&saved.mode!==mode)setMode(saved.mode);
 if(typeof saved.paused==='boolean'){paused=saved.paused;showMotion()}
 if(saved.route==='catalog'){
  openReader();
  if(saved.group&&group.querySelectorAll('option')[Number(saved.group)])group.value=saved.group;
  $('readerSearch').value=saved.query||'';
  showGroup(false);
  const match=saved.href.match(/#read-CR-(\d{3})$/i);
  if(match)selectCatalog(Number(match[1]),{remember:false});
 }else if(location.hash)followHash();
 else if(/^(?:guide|dir|n(?:core|T[1-5]|[1-7]|mf|term|ex|art|res|rk)|s[1-7])$/.test(saved.route)
  ||(saved.route?.[0]==='p'&&Object.hasOwn(DATA.paras,saved.route.slice(1))))openRoute(saved.route);
 if(route&&typeof saved.wide==='boolean')setWide(saved.wide);
}
// The map is fixed. The browser needs a real, separate surface for collapsing its toolbars.
const root=document.documentElement;
const screenButton=$('full'),swipeZone=$('swipeZone'),grip=$('mobileGrip');
const tabMode=matchMedia('(display-mode:browser)');
const appMode=matchMedia('(display-mode:standalone),(display-mode:minimal-ui),(display-mode:fullscreen)');
const inTab=()=>tabMode.matches||(!appMode.matches&&!navigator.standalone);
const coarsePointer=matchMedia('(any-pointer:coarse)');
const sideways=matchMedia('(orientation:landscape) and (min-width:520px)');
const touchSize=matchMedia('(max-width:1366px),(max-height:540px)');
const phoneSize=matchMedia('(max-width:540px),(max-height:540px)');
const nativeFull=()=>document.fullscreenElement||document.webkitFullscreenElement;
let canExpand=!!((document.fullscreenEnabled&&root.requestFullscreen)||(document.webkitFullscreenEnabled&&root.webkitRequestFullscreen));
let touchMap=false,touchPortrait=false,touchTop=0,touchLeft=0,touchBottom=0,sheetTop=0;
const homeZoom=()=>touchMap&&phoneSize.matches?1.5:1;
function scrollHint(){
 const native=nativeFull()===root;
 swipeZone.hidden=!canRun||!(touchMap&&(native||inTab()));
 if(swipeZone.hidden)return;
 const down=native||window.scrollY>24;
 swipeZone.classList.toggle('returnBars',down);
 swipeZone.classList.toggle('exitScreen',native);
 const hint=down?tr('Потяните вниз\nдля возврата панелей','Swipe down\nto restore bars'):tr('Потяните вверх\nдля полного экрана','Swipe up\nfor full screen');
 const label=swipeZone.querySelector('.swipeHint'),short=swipeZone.querySelector('.swipeShort');
 if(label.textContent!==hint){label.textContent=hint;short.textContent=down?tr('Панели','Show bars'):tr('Весь экран','Full screen');swipeZone.title=hint.replace('\n',' ')}
}
function screenUI(){
 const native=nativeFull()===root,oldPortrait=touchPortrait;
 touchMap=touchSize.matches&&(coarsePointer.matches||navigator.maxTouchPoints>0);
 touchPortrait=touchMap&&!sideways.matches;
 root.classList.toggle('touchMap',touchMap);
 root.classList.toggle('touchPortrait',touchPortrait);
 root.classList.toggle('touchSide',touchMap&&!touchPortrait);
 root.classList.toggle('tabScroll',touchMap&&!native&&inTab());
 if(!CSS.supports('height:100dvh'))root.style.setProperty('--viewport',window.innerHeight+'px');
 if(oldPortrait!==touchPortrait&&active)setWide(!touchPortrait);
 screenButton.hidden=!native&&(!canExpand||(touchMap&&!inTab()));
 const t=native?tr('Выйти из полноэкранного режима','Exit full screen'):tr('Во весь экран','Full screen');
 if(screenButton.title!==t||!screenButton.hasAttribute('aria-pressed')){
  screenButton.innerHTML=uiIcon(native?'shrink':'expand');screenButton.title=t;
  screenButton.setAttribute('aria-pressed',String(native));screenButton.setAttribute('aria-label',t)
 }
 scrollHint()
}
function measureTouch(){
 if(!touchMap)return;
 const style=getComputedStyle(root);
 const n=k=>parseFloat(style.getPropertyValue(k))||0;
 touchTop=Math.ceil(stage.querySelector('header').getBoundingClientRect().bottom)+6;
 touchLeft=n('--safe-left');
 // Stable map centre while the sheet opens and the gesture pad disappears.
 touchBottom=H-max(n('--safe-bottom'),n('--base-bottom'))-n('--toolbar-height');
 const layers=$('layers').getBoundingClientRect(),camera=$('camera').getBoundingClientRect();
 const bar=$('zoombar').getBoundingClientRect();
 if(bar.width){
  root.style.setProperty('--zoom-left',bar.left+'px');
  root.style.setProperty('--zoom-width',bar.width+'px');
 }
 if(layers.width&&camera.width){
  const padding=touchPortrait?4:8;
  root.style.setProperty('--touch-gap-left',Math.ceil(layers.right+padding)+'px');
  root.style.setProperty('--touch-gap-width',max(0,floor(camera.left-layers.right-2*padding))+'px');
 }
 sheetTop=H*.44;
 topMargin=touchTop
}
function setupScreen(){
 let queue=0;
 const schedule=()=>{
  if(queue)return;
  queue=requestAnimationFrame(()=>{queue=0;screenUI();resize()})
 };
 screenButton.onclick=async()=>{
  try{
   if(nativeFull())await (document.exitFullscreen||document.webkitExitFullscreen).call(document);
   else if(root.requestFullscreen)await root.requestFullscreen({navigationUI:'hide'});
   else await root.webkitRequestFullscreen()
  }catch{if(!nativeFull())canExpand=false}
  schedule()
 };
 for(const name of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(name,schedule);
 for(const q of [tabMode,appMode,coarsePointer,touchSize,sideways]){
  if(q.addEventListener)q.addEventListener('change',schedule);else q.addListener(schedule)
 }
 window.addEventListener('resize',schedule);
 window.visualViewport?.addEventListener('resize',schedule);
 if(window.ResizeObserver){const observer=new ResizeObserver(schedule);for(const el of [stage,$('layers'),$('camera'),$('zoombar')])observer.observe(el)}
 window.addEventListener('scroll',scrollHint,{passive:true});
 // In native fullscreen the document has no scroll distance. A pull down leaves it.
 let exitDrag=null;
 swipeZone.onpointerdown=e=>{
  if(nativeFull()!==root||!e.isPrimary)return;
  exitDrag={id:e.pointerId,y:e.clientY};
  try{swipeZone.setPointerCapture(e.pointerId)}catch{}
 };
 swipeZone.onpointercancel=swipeZone.onlostpointercapture=()=>{exitDrag=null};
 swipeZone.onpointerup=e=>{
  if(exitDrag?.id===e.pointerId&&e.clientY-exitDrag.y>24&&nativeFull()===root)screenButton.click();
  exitDrag=null
 };
 const prevent=e=>{if(e.cancelable)e.preventDefault()};
 const blocking={passive:false};
 // Only this pad delegates vertical scrolling to the actual browser page.
 let padY=0;
 swipeZone.addEventListener('touchstart',e=>{padY=e.touches[0].clientY},{passive:true});
 swipeZone.addEventListener('touchmove',e=>{
  const y=e.touches[0].clientY;
  if(nativeFull()||e.touches.length>1||(window.scrollY<=0&&y>padY))prevent(e);
  padY=y
 },blocking);
 // Preserve pointer events, but suppress native zoom, pull-to-refresh and click-through.
 cvs.addEventListener('touchstart',e=>{if(e.touches.length>1)prevent(e)},blocking);
 cvs.addEventListener('touchend',prevent,blocking);
 for(const name of ['gesturestart','gesturechange','gestureend'])cvs.addEventListener(name,prevent,blocking);
 stage.addEventListener('touchmove',e=>{if(!copy.contains(e.target))prevent(e)},blocking);
 // Keep page scrolling isolated at the ends of the two text panes on older touch browsers.
 for(const box of [copy,pages]){
  let before=0;
  box.addEventListener('touchstart',e=>{before=e.touches[0].clientY},{passive:true});
  box.addEventListener('touchmove',e=>{
   if(e.touches.length!==1||box===copy&&pages.contains(e.target))return;
   const y=e.touches[0].clientY,dy=y-before;before=y;
   if((dy>0&&box.scrollTop<=0)||(dy<0&&box.scrollTop+box.clientHeight>=box.scrollHeight-1))prevent(e)
  },blocking)
 }
 let slide=null,dragged=false;
 grip.onpointerdown=e=>{
  if(!e.isPrimary)return;
  dragged=false;slide={id:e.pointerId,y:e.clientY};
  try{grip.setPointerCapture(e.pointerId)}catch{}
 };
 grip.onpointercancel=grip.onlostpointercapture=()=>{slide=null};
 grip.onpointerup=e=>{
  if(slide?.id!==e.pointerId)return;
  const dy=e.clientY-slide.y;slide=null;
  if(abs(dy)<14)return;
  dragged=true;
  if(dy>75&&!panel.classList.contains('wide'))closeAll();else setWide(dy<0);
  invalidate()
 };
 grip.onclick=e=>{if(!dragged||!e.detail)$('enlarge').click()};
 schedule()
}

let lastFrame=0,lastSent=-1,didSetup=false,canRun=false;
let sleeping=false;
function invalidate(){
 redo=true;
 if(sleeping&&!document.hidden){sleeping=false;requestAnimationFrame(loop)}
}
let moving=0,tipC=null;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
calm=reduced.matches;
paused=calm;
const pointerCache=new Map();
let dial=null,tagged=false,prevSpan=null,zoomNode=null;
const maxTilt=PI*.5,minTilt=.135;
const zoomMin=()=>active?.88:.51,zoomMax=()=>active?2.45:4.7;
function transferCamera(node){
 if(!camFocus)return;
 let old=atNode(camFocus),next=atNode(node);
 swipeX+=camAmt*(next.x-old.x);swipeY+=camAmt*(next.y-old.y);
}
// One small step per displayed frame. Never replay missed steps after a stall.
const sphereFPS=20,sphereFrameMs=1000/sphereFPS;
const sphereStep=TAU*.70/(240*sphereFPS);
let nextSphereFrame=0;
function rotateSphere(){
 if(mode!==1||paused||gesture||hover||route||trav)return;
 yaw+=sphereStep;targetYaw+=sphereStep;
}
function setMode(m){
 if(m<0||m>3)return;
 clearHover();disappear();mode=m;
 nextSphereFrame=0;
 for(let [i,b] of Array.from(modals).entries())b.setAttribute('aria-pressed',String(i===m));
 targetIncl=pitch(m);vx=vy=0;
 if(!active&&!focused){wantedX=wantedY=0;targetZoom=homeZoom()}
 $('announce').textContent=english?modeNames[m]+' view':'Вид «'+modeNames[m]+'»';
 invalidate();
}
function showMotion(){
 let title=paused?tr('Продолжить движение','Resume motion'):tr('Остановить движение','Pause motion');
 $('motion').innerHTML=uiIcon(paused?'play':'pause');
 $('motion').setAttribute('aria-label',title);$('motion').title=title+tr(' · Пробел',' · Space');
 $('motion').setAttribute('aria-pressed',String(paused));
}
function pause(){
 paused=!paused;showMotion();invalidate();
 if(paused){vx=vy=0}
}
function origin(){
 closeAll(false);targetZoom=homeZoom();targetIncl=pitch(mode);targetYaw=adj(yaw,0);
 wantedX=wantedY=vx=vy=0;
 clearHover();invalidate()
}
function clampPan(){
 let factor=max(.24,targetZoom-.23);
 wantedX=limit(wantedX,-W*.61*factor,W*.61*factor);
 wantedY=limit(wantedY,-H*.68*factor,H*.68*factor);
}
function zoomAt(z,x=W/2,y=cy){
 clearHover();disappear();invalidate();
 let old=targetZoom;
 if((active||focused)&&z<.87&&z<old){
  closeAll(false);targetZoom=homeZoom();wantedX=wantedY=0;return
 }
 targetZoom=limit(z,zoomMin(),zoomMax());
 if(active||focused&&camAmt>.01)return;
 wantedX+=(x-cx-wantedX)*(1-targetZoom/old);
 wantedY+=(y-cy-wantedY)*(1-targetZoom/old);
 if(targetZoom<1.005&&targetZoom<old){wantedX=wantedY=0}
 clampPan();
}
function wheel(ev){
 ev.preventDefault();if(!canRun)return;
 let mul=ev.deltaMode===1?20:ev.deltaMode===2?H:1,dv=ev.deltaY*mul;
 if(!dv)return;
 if(ev.ctrlKey)dv*=2;
 zoomAt(targetZoom*exp(-limit(dv*.00197,-.38,.38)),ev.clientX,ev.clientY);
}
function dragStart(ev){
 if(!canRun||ev.button!==0&&ev.button!==1&&ev.button!==2)return;
 let x=ev.clientX,y=ev.clientY;
 if(cvs.setPointerCapture)try{cvs.setPointerCapture(ev.pointerId)}catch{}
 pointerCache.set(ev.pointerId,{x,y});gesture=true;clearHover();disappear();
 vx=vy=0;tipC=null;
 if(pointerCache.size===1){
  tagged=false;dial={x,y,a:x,b:y,ts:performance.now(),panning:ev.shiftKey||ev.button!==0,hit:pick(x,y)};
  if(ev.pointerType==='touch'&&dial.hit){hover=dial.hit;invalidate()}
 }else{tagged=true;hover=null;prevSpan=spread();zoomNode=null}
}
function spread(){
 let [p,q]=pointerCache.values();return {x:(p.x+q.x)/2,y:(p.y+q.y)/2,d:max(8,hypot(p.x-q.x,p.y-q.y))}
}
function followPan(){
 if(mode===1){zoom=targetZoom;panX=wantedX;panY=wantedY}
}
function dragMove(ev){
 if(!canRun)return;
 let x=ev.clientX,y=ev.clientY;
 if(!pointerCache.has(ev.pointerId)){
  if(!gesture&&ev.pointerType!=='touch'){tipC={x,y};hoverAt(x,y)}
  return
 }
 pointerCache.set(ev.pointerId,{x,y});
 if(pointerCache.size>1){
   let u=spread();
   if(prevSpan){
     zoomAt(targetZoom*(u.d/prevSpan.d),prevSpan.x,prevSpan.y);
     if(!active&&!focused){wantedX+=u.x-prevSpan.x;wantedY+=u.y-prevSpan.y;clampPan();followPan()}
   }
   prevSpan=u;return
 }
 if(!dial)return;
 if(!tagged&&hypot(x-dial.a,y-dial.b)<(ev.pointerType==='touch'?7:4))return;
 tagged=true;hover=null;
 let stamp=performance.now(),dt=limit((stamp-dial.ts)*.001,.009,.1);
 let dx=x-dial.x,dy=y-dial.y;
 if(dial.panning&&!active&&!focused){
   wantedX+=dx;wantedY+=dy;clampPan();followPan()
 }else{
   let da=dx*4.85/max(415,min(1480,W)),db=dy*2.35/max(460,H);
   if(mode===1){
    // Use the latest pointer position on the next frame, without a trailing camera.
    yaw=targetYaw=yaw+da;
    inclination=targetIncl=limit(inclination+db,minTilt,maxTilt);
   }else{
    targetYaw+=da;targetIncl=limit(targetIncl+db,minTilt,maxTilt);
    vx=mix(vx,da/dt,.49);vy=mix(vy,db/dt,.43)
   }
 }
 dial.x=x;dial.y=y;dial.ts=stamp;invalidate()
}
function dragEnd(ev){
 if(mode===1&&tagged&&dial&&ev.type==='pointerup'&&pointerCache.size===1&&pointerCache.has(ev.pointerId)
    &&(ev.clientX!==dial.x||ev.clientY!==dial.y))dragMove(ev);
 if(!pointerCache.delete(ev.pointerId))return;
 if(pointerCache.size){
  let [u]=pointerCache.values();
  if(dial){dial.x=u.x;dial.y=u.y;dial.ts=performance.now()}
  prevSpan=pointerCache.size>1?spread():null;tagged=true;vx=vy=0;return;
 }
 gesture=false;
 if(ev.type==='pointerup'){
   if(!tagged&&dial&&!dial.panning&&hypot(ev.clientX-dial.a,ev.clientY-dial.b)<(ev.pointerType==='touch'?8:5))engage(dial.hit);

   else if(tagged&&dial&&performance.now()-dial.ts<85&&!calm&&mode!==1){
     vx=limit(vx,-3.4,3.4)*.68;vy=limit(vy,-1.7,1.7)*.35
   }else vx=vy=0;
 }else vx=vy=0;
 zoomNode=prevSpan=dial=null;clearHover();
}
function listen(){
 for(let [event,fun] of [['pointerdown',dragStart],['pointermove',dragMove],['pointerup',dragEnd],['pointercancel',dragEnd],['lostpointercapture',dragEnd]])cvs.addEventListener(event,fun);
 cvs.addEventListener('pointerleave',()=>{tipC=null;if(!gesture)clearHover()});
 cvs.addEventListener('wheel',wheel,{passive:false});
 cvs.oncontextmenu=e=>e.preventDefault();
 for(let b of modals)b.onclick=()=>setMode(+b.dataset.mode);
 $('motion').onclick=pause;$('reset').onclick=origin;
 $('level').onclick=()=>{wantedX=wantedY=0;targetZoom=homeZoom();invalidate()};
 $('more').onclick=()=>zoomAt(targetZoom*1.24);
 $('less').onclick=()=>zoomAt(targetZoom/1.24);
 setupScreen();
 window.addEventListener('blur',()=>{pointerCache.clear();gesture=false;dial=zoomNode=prevSpan=tipC=null;vx=vy=0;clearHover()});
 document.addEventListener('visibilitychange',()=>{lastFrame=nextSphereFrame=0;invalidate()});
 reduced.addEventListener?.('change',e=>{
  calm=e.matches;
  if(calm&&!paused)pause();
 });
 window.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||!canRun)return;
  if(e.target.closest?.('input,textarea,select,[contenteditable=true]')){
   // Leave native Escape clearing intact; an empty list search can return to the map.
   if(e.key==='Escape'&&route==='catalog'&&e.target.id==='readerSearch'&&!e.target.value&&!nativeFull()){
    e.preventDefault();previous();
   }
   return;
  }
  if(e.key==='Escape'){if(nativeFull())return;if(route)previous();else origin();return}
  if(e.target.closest?.('button,a,summary')&&['Enter',' '].includes(e.key))return;
  if(e.target.closest?.('#copy')&&[' ','ArrowUp','ArrowDown','Home','End'].includes(e.key))return;
  if(e.key===' ')pause();
  else if(e.key==='Home')origin();
  else if(e.key==='+'||e.key==='=')zoomAt(targetZoom*1.21);
  else if(e.key==='-'||e.key==='−')zoomAt(targetZoom/1.21);
  else if(/^[1-4]$/.test(e.key))setMode(Number(e.key)-1);
  else if(e.key==='ArrowRight')targetYaw+=.153;
  else if(e.key==='ArrowLeft')targetYaw-=.153;
  else if(e.key==='ArrowDown')targetIncl=limit(targetIncl+.089,minTilt,maxTilt);
  else if(e.key==='ArrowUp')targetIncl=limit(targetIncl-.089,minTilt,maxTilt);
  else if(e.key==='?')openRoute('guide');
  else return;
  e.preventDefault();invalidate();disappear();
 });
}
let sphereCanvas=false;
function fitCanvas(){
 sphereCanvas=mode===1;
 const budget=sphereCanvas?1550000:touchMap?6500000:3700000;
 const density=sphereCanvas?(touchMap||W<790?1.5:1.125):touchMap?3:W<790?2:1.55;
 pix=max(sphereCanvas?.5:.85,min(window.devicePixelRatio||1,density,sqrt(budget/(W*H))));
 for(let el of [cvs,bg]){
  if(el.width!==round(W*pix))el.width=round(W*pix);
  if(el.height!==round(H*pix))el.height=round(H*pix)
 }
 lastSky='';invalidate();
}
function resize(){
 const oldPitch=pitch(mode);
 let rect=stage.getBoundingClientRect();
 W=max(1,round(rect.width));H=max(1,round(rect.height));dimensions();measureTouch();
 fitCanvas();
 if(!didSetup){zoom=targetZoom=homeZoom();inclination=targetIncl=pitch(mode);updateButtons();didSetup=true}
 else{clampPan();if(!gesture&&!focused&&mode===0&&abs(targetIncl-oldPitch)<.001)targetIncl=pitch(mode)}
}
function updateButtons(){
 let per=round(targetZoom*100);
 if(lastSent===per)return;
 lastSent=per;$('level').textContent=per+'%';$('level').title=tr('Вернуть масштаб ','Reset zoom to ')+round(homeZoom()*100)+'%';
 $('less').disabled=targetZoom<=zoomMin()+.001&&!active;
 $('more').disabled=targetZoom>=zoomMax()-.001
}
function loop(ms){
 const still=paused||route||gesture||hover;
 // Stop scheduling frames once a still sphere has settled. The next input wakes it.
 if(document.hidden||(mode===1&&still&&!fading&&!redo&&moving<.0005&&!trav)){
  sleeping=true;lastFrame=0;return
 }
 requestAnimationFrame(loop);
 if(!canRun)return;
 let er=lastFrame?(ms-lastFrame)*.001:.017;
 if(mode===1){
  // Keep a fixed 50 ms cadence even when the display rate is not a multiple of 20.
  if(ms+.25<nextSphereFrame)return;
  if(!nextSphereFrame||ms-nextSphereFrame>=sphereFrameMs*.8)nextSphereFrame=ms;
  nextSphereFrame+=sphereFrameMs;
 }else if(lastFrame&&er<.031&&!gesture&&!redo&&moving<.0005&&!trav)return;
 let dt=limit(er,.001,.076);lastFrame=ms;
 if(mode!==1&&!gesture&&(abs(vx)+abs(vy))>.007){
  targetYaw+=vx*dt;targetIncl=limit(targetIncl+vy*dt,minTilt,maxTilt);vx*=exp(-5.3*dt);vy*=exp(-9*dt);invalidate();
 }
 if(paused&&!fading&&!redo&&moving<.0005&&!trav)return;
 played+=trav?min(er,.18):dt;
 if(!paused)anim+=dt;
 rotateSphere();
 let a=calm?1:1-exp(-dt*(gesture?29:9.1)),f=calm?1:1-exp(-dt*7.7);
 moving=0;
 function step(value,target,rate=a,eps=.00046){
  let delta=target-value;
  if(abs(delta)<eps)return target;
  moving+=abs(delta);return value+delta*rate
 }
 yaw=step(yaw,targetYaw);inclination=step(inclination,targetIncl);
 zoom=step(zoom,targetZoom);
 panX=step(panX,wantedX,a,.12);panY=step(panY,wantedY,a,.12);
 swipeX=step(swipeX,0,f,.15);swipeY=step(swipeY,0,f,.15);
 if(!focused)camAmt=step(camAmt,active?1:0,f);
 if(camAmt===0)camFocus=null;
 for(let i=0;i<4;i++)blend[i]=step(blend[i],+(i===mode),f);
 let sum=blend.reduce((x,y)=>x+y,0);if(sum!==1)blend=blend.map(e=>e/sum);
 updateButtons();redo=false;draw();
}
function loadTexture(v){
 return new Promise((ok,no)=>{
  let img=new Image();
  img.onload=()=>ok(img);img.onerror=()=>no(new Error(tr('Ошибка текстуры','Texture failed to load')));
  img.src=(english?'../':'')+v;
 })
}
async function start(){
 try{
  screenUI();resize();showMotion();
  let names=['sky','sun','worlds','rocks','portrait'];
  let images=await Promise.all(names.map(k=>loadTexture(assets[k])));
  if(document.fonts?.load)await Promise.all([document.fonts.load('700 16px Orbit',tr('Явление','Phenomenon')),document.fonts.load('400 14px Orbit',tr('Карта','Map'))]);
  names.forEach((s,i)=>tex[s]=images[i]);
  let surf=size(768,2688).getContext('2d');surf.drawImage(tex.worlds,0,0);
  surface=surf.getImageData(0,0,768,2688).data;
  const disk=size(896,896),dc=disk.getContext('2d');
  dc.drawImage(tex.sun,0,0);
  let img=dc.getImageData(0,0,896,896),rgba=img.data;
  for(let i=0;i<rgba.length;i+=4){
   let a=max(rgba[i],rgba[i+1],rgba[i+2]);
   rgba[i+3]=a;
   if(a>0)for(let k=0;k<3;k++)rgba[i+k]=255*rgba[i+k]/a
  }
  dc.putImageData(img,0,0);
  let starImg=tex.sun=disk;
  for(let size1 of [448,224]){
    tex.solar=size(size1,size1);let sc=tex.solar.getContext('2d');
    sc.imageSmoothingQuality='high';sc.drawImage(starImg,0,0,size1,size1);starImg=tex.solar;
  }
  listen();draw();canRun=true;$('load').hidden=true;scrollHint();restoreView();portalEntryRestored=true;
  setTimeout(disappear,12500);
  requestAnimationFrame(loop);
 }catch(e){
  $('load').textContent=tr('Не удалось загрузить карту. Проверьте подключение и обновите страницу.','The map could not load. Check the connection and reload the page.');
  console.error(e);
 }
}
start();

})();
