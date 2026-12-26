(()=>{
'use strict';
/* Sniper Bossman: a remix of Feed Squeek (MIT, see LICENSE). A plain script; the page needs no build step to run it. */
const TAU=Math.PI*2, PI=Math.PI;
const $=id=>/** @type {any} */(document.getElementById(id));
const cv=$('game'), ctx=cv.getContext('2d');
/** @returns {[HTMLCanvasElement,CanvasRenderingContext2D]} */
const mk=()=>{const c=document.createElement('canvas');return [c,c.getContext('2d')];};
const [scene,sx]=mk(), [bg,bgx]=mk(), [lm,lx]=mk(), [noiseC,nx]=mk();
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const rand=(a,b)=>a+Math.random()*(b-a);
const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v;
const lerp=(a,b,t)=>a+(b-a)*t;
const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
function mulberry(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}

/* ---------- tuning ---------- */
const ZMAX=1.4, KK=1, ZMIN=0.09;
const CAP=60, RITUAL=4.0, GROW=14, BABY=0.4, RELOAD=0.34, RELOAD_AUTO=0.1;
const LEVELS={1:{start:14,speed:1,theme:'boiler',name:'Sub-basement B3',cue:'Clear the floor'},2:{start:18,speed:1.12,theme:'xmas',name:'Rec room, December 1986',cue:'Clear the rec room'}};
/* levels/*.js register here through src/levels.js, which runs before this file */
const LEVEL_FILES=/** @type {any} */(window).FeedSqueek?.levels||[];
let LEVEL=1, LV=LEVELS[1], START=LV.start;
/* the built-in rifle; a swarm level may bring its own weapon (LEVELS.md, "Weapon") */
/** @typedef {{name:string,reload:number,auto:boolean,pellets:number,spread:number,radius:number,recoil:number,sound:string,reticle:string,tint:string}} Weapon */
const BASE_WEAPON=/** @type {Weapon} */({name:'Bolt-action scope',reload:RELOAD,auto:false,pellets:1,spread:0,radius:1,recoil:1,sound:'shot',reticle:'cross',tint:'#ff4a33'});
let WP=BASE_WEAPON;
const rate=()=>WP.auto?WP.reload:auto?Math.min(WP.reload,RELOAD_AUTO):WP.reload;
const BULB={x:-0.45,z:0.5}, DRIP={x:0.5,z:0.6};
const FURS=[
 {top:'#e8ad63',mid:'#cf8a3f',low:'#95591f',belly:'#f7e8cc'},
 {top:'#d6904f',mid:'#b96d33',low:'#7f471c',belly:'#f2dec2',band:1},
 {top:'#c2bcb1',mid:'#9b958c',low:'#68635b',belly:'#f0ece4',stripe:'#45413b'},
 {top:'#f5e1b8',mid:'#e4c88f',low:'#b3955d',belly:'#fcf5e6'},
 {top:'#82644c',mid:'#5f4735',low:'#38291d',belly:'#dcc6a9'},
 {top:'#f6f3ec',mid:'#dedad0',low:'#a5a196',belly:'#ffffff'}
];

/* ---------- geometry ---------- */
let W=0,H=0,DPR=1; const G=/** @type {any} */({});
const sc=z=>1/(1+z*KK);
function proj(x,z){const s=sc(z),t=(s-G.sFar)/(1-G.sFar);return {x:G.cx+x*G.hw*s,y:G.yFF+(G.yFN-G.yFF)*t,s};}
function ceilY(z){const s=sc(z),t=(s-G.sFar)/(1-G.sFar);return G.yCF+(G.yCN-G.yCF)*t;}
function unproj(px,py){const t=(py-G.yFF)/(G.yFN-G.yFF);if(t<0)return null;const s=G.sFar+t*(1-G.sFar);const x=(px-G.cx)/(G.hw*s);if(Math.abs(x)>1)return null;return {x,z:(1/s-1)/KK,s};}
const squash=s=>G.fy*s/G.hw;
const xlim=z=>Math.min(0.95,(W*0.47)/(G.hw*sc(z)));

/* ---------- state ---------- */
let state='title', T=0, playT=0, playAt=1e9, fast=false;
let hams=[], rituals=[], parts=[], corpses=[], decals=[], ripples=[];
let kills=0, shots=0, births=0, peak=START, idc=1, hits=0, auto=false, holding=false, bfly=null, bflyT=6, board={id:'',at:0};
let bulbI=0, Lr=0, after=0, bulbAng=0, bulbVel=0, strAng=0, strVel=0, dip=0, dipT=6;
const fl={t:0,v:0};
let drop={};
let flash=0, shake=0, cool=0, scopeIn=0, endAt=0;
const mouse={x:0,y:0}, aim={x:0,y:0}, rec={x:0,y:0,vx:0,vy:0};
const B=/** @type {any} */({});
let hudN=-1, grainPat=null, vig=null;
const homeCv=$('home'), hcx=homeCv.getContext('2d'), homeLast={x:0,y:0}; let homeHams=[], homeStill=0, dustA=0, hasMouse=false, homeT=0;

/* ---------- audio ---------- */
const sfx=(()=>{
  let AC=null,out,noise,buzzG,muted=false;
  function init(){
    if(AC){ if(AC.state==='suspended')AC.resume(); return; }
    try{AC=new (window.AudioContext||/** @type {any} */(window).webkitAudioContext)();}catch(e){AC=null;return;}
    const comp=AC.createDynamicsCompressor(); out=AC.createGain(); out.gain.value=.8; out.connect(comp); comp.connect(AC.destination);
    noise=AC.createBuffer(1,AC.sampleRate*2,AC.sampleRate); const d=noise.getChannelData(0); for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
    const n=AC.createBufferSource(); n.buffer=noise; n.loop=true; const f=AC.createBiquadFilter(); f.type='lowpass'; f.frequency.value=210; const g=AC.createGain(); g.gain.value=.06; n.connect(f); f.connect(g); g.connect(out); n.start();
    const o=AC.createOscillator(); o.type='sawtooth'; o.frequency.value=120; const bf=AC.createBiquadFilter(); bf.type='bandpass'; bf.frequency.value=1900; bf.Q.value=2; buzzG=AC.createGain(); buzzG.gain.value=0; o.connect(bf); bf.connect(buzzG); buzzG.connect(out); o.start();
  }
  function nburst(dur,type,f0,f1,gain,when=0,q=1){
    if(!AC)return; const t=AC.currentTime+when; const s=AC.createBufferSource(); s.buffer=noise;
    const f=AC.createBiquadFilter(); f.type=type; f.Q.value=q; f.frequency.setValueAtTime(f0,t); f.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+dur);
    const g=AC.createGain(); g.gain.setValueAtTime(gain,t); g.gain.exponentialRampToValueAtTime(.001,t+dur);
    s.connect(f); f.connect(g); g.connect(out); s.start(t,Math.random()*1.5); s.stop(t+dur+.02);
  }
  function tone(type,f0,f1,dur,gain,when=0){
    if(!AC)return; const t=AC.currentTime+when; const o=AC.createOscillator(); o.type=type;
    o.frequency.setValueAtTime(f0,t); o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+dur);
    const g=AC.createGain(); g.gain.setValueAtTime(.0001,t); g.gain.exponentialRampToValueAtTime(gain,t+.004); g.gain.exponentialRampToValueAtTime(.001,t+dur);
    o.connect(g); g.connect(out); o.start(t); o.stop(t+dur+.02);
  }
  return {
    init,
    buzz(v){ if(AC) buzzG.gain.setTargetAtTime(v*.018,AC.currentTime,.012); },
    tink(){ nburst(.012,'highpass',3500,3500,.16); tone('sine',4200,3800,.02,.04); },
    plink(v=1){ tone('sine',1500,620,.1,.4*v); tone('sine',2300,1700,.06,.14*v,.035); nburst(.05,'bandpass',2600,1200,.08*v,0,2); },
    shot(){ nburst(.28,'lowpass',5200,260,1); tone('sine',150,38,.22,.9); nburst(.02,'highpass',2500,2500,.5); nburst(1.1,'bandpass',700,300,.15,.02);
            nburst(.012,'bandpass',1900,1900,.22,.15,3); nburst(.014,'bandpass',1400,1400,.22,.26,3); },
    squeak(p=1,v=1,when=0){ tone('triangle',2500*p,3500*p,.045,.08*v,when); tone('triangle',3500*p,2100*p,.06,.08*v,when+.045); },
    autoShot(){ nburst(.16,'lowpass',4800,400,.7); tone('sine',150,45,.12,.6); nburst(.015,'highpass',2500,2500,.35); },
    chime(){ [880,1175,1568,2093].forEach((f,i)=>tone('sine',f,f,.5,.12,i*.07)); },
    hitSqueak(p=1){ const w=.09; tone('sine',2100*p,3300*p,.05,.26,w); tone('sine',3300*p,1900*p,.1,.24,w+.05); },
    pop(){ tone('sine',420,900,.07,.22); },
    thud(){ tone('sine',110,50,.1,.4); },
    sting(win){ if(win){tone('sine',660,660,.5,.12);tone('sine',880,880,.5,.12,.12);tone('sine',1320,1320,.9,.12,.24);} else {tone('sawtooth',170,48,1.3,.22);tone('sine',85,40,1.3,.4);} },
    coin(n){ const f=1046*Math.pow(2,[0,2,4,7,9,12,14,16][Math.min(n,7)]/12); tone('triangle',f,f,.07,.16); tone('triangle',f*1.5,f*1.5,.2,.14,.06); },
    task(){ [659,784,988,1319].forEach((f,i)=>tone('triangle',f,f,.26,.13,i*.08)); },
    warnThrow(){ tone('square',520,1040,.32,.07); tone('square',520,1040,.32,.07,.42); },
    warnSlam(){ for(let i=0;i<3;i++)tone('sawtooth',92,70,.24,.26,i*.3); },
    whoosh(){ nburst(.5,'bandpass',500,2200,.28,0,1.5); },
    glass(){ nburst(.22,'highpass',5200,3000,.3); tone('sine',2600,1900,.12,.1); tone('sine',3400,2800,.16,.07,.04); },
    crack(){ nburst(.3,'highpass',3800,1500,.4); tone('sine',140,45,.3,.6); },
    slam(){ tone('sine',95,30,.5,.9); nburst(.45,'lowpass',900,80,.7); },
    clang(){ tone('triangle',1180,1120,.28,.12); tone('triangle',1870,1800,.2,.07); },
    open(){ tone('sine',700,1050,.14,.14); tone('sine',1050,1050,.2,.12,.13); },
    bossHit(pin){ tone('sine',190,90,.12,.4); nburst(.08,'lowpass',1800,300,.3); if(pin)tone('triangle',1760,1760,.22,.14); },
    toggle(){ muted=!muted; if(AC) out.gain.value=muted?0:.8; return muted; }
  };
})();

/* ---------- background painting ---------- */
function pipeH(c,x0,x1,y,r,cols){const g=c.createLinearGradient(0,y-r,0,y+r);g.addColorStop(0,cols[0]);g.addColorStop(.28,cols[1]);g.addColorStop(.62,cols[2]);g.addColorStop(1,cols[3]);c.fillStyle=g;c.fillRect(x0,y-r,x1-x0,2*r);}
const PIPE=['#2d3a3b','#a6bdbb','#5d7475','#19201f'], RUST=['#3a2416','#c07d48','#7a4526','#22130b'], IRON=['#262524','#8a8782','#4c4a46','#151413'];
function poly(c,pts){c.beginPath();c.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)c.lineTo(pts[i][0],pts[i][1]);c.closePath();}

function paintBG(){
  const c=bgx, r=mulberry(LV.seed||(LEVEL===1?11:29)); c.setTransform(DPR,0,0,DPR,0,0); c.globalAlpha=1; c.globalCompositeOperation='source-over';
  c.fillStyle='#000'; c.fillRect(0,0,W,H);
  G.lights=[]; G.glows=[]; G.fire=null;
  if(LV.swarm)paintSwarmRoom(c,r); else if(LV.theme==='xmas')paintXmas(c,r); else paintBoiler(c,r);
  c.globalCompositeOperation='overlay'; c.globalAlpha=.22; c.fillStyle=c.createPattern(noiseC,'repeat'); c.fillRect(0,0,W,H);
  c.globalCompositeOperation='source-over'; c.globalAlpha=1;
}
function paintBoiler(c,r){
  const xL=G.cx-G.hw*G.sFar, xR=G.cx+G.hw*G.sFar, yT=G.yCF, yB=G.yFF, wh=yB-yT, ww=xR-xL, rows=10, bh=wh/rows;
  const WAIN=.58;

  /* back wall */
  let g=c.createLinearGradient(0,yT,0,yB); g.addColorStop(0,'#8e8a7e'); g.addColorStop(1,'#a19c8f'); c.fillStyle=g; c.fillRect(xL,yT,ww,wh);
  g=c.createLinearGradient(0,yT+wh*WAIN,0,yB); g.addColorStop(0,'#5d807b'); g.addColorStop(1,'#48655f'); c.fillStyle=g; c.fillRect(xL,yT+wh*WAIN,ww,wh*(1-WAIN));
  c.fillStyle='rgba(20,30,28,.5)'; c.fillRect(xL,yT+wh*WAIN,ww,2);
  for(let i=0;i<60;i++){ // chipped paint
    const x=xL+r()*ww, y=yT+wh*(WAIN+r()*(1-WAIN)), w=2+r()*14, h=1+r()*6; c.fillStyle=`rgba(160,155,142,${.25+r()*.4})`; c.fillRect(x,y,w,h);
  }
  const bw=bh*2.1;
  for(let i=0;i<rows;i++){
    const y=yT+i*bh;
    for(let x=xL-(i%2)*bw/2;x<xR;x+=bw){
      c.fillStyle=r()<.5?`rgba(0,0,0,${r()*.09})`:`rgba(255,255,255,${r()*.05})`; c.fillRect(Math.max(xL,x),y,Math.min(bw,xR-Math.max(xL,x)),bh);
      if(x>xL){c.fillStyle='rgba(28,26,22,.5)';c.fillRect(x,y,1.2,bh);}
    }
    c.fillStyle='rgba(28,26,22,.55)'; c.fillRect(xL,y,ww,1.3); c.fillStyle='rgba(255,255,255,.07)'; c.fillRect(xL,y+1.3,ww,1);
  }
  for(let i=0;i<22;i++){ // water stains
    const x=xL+r()*ww, w=4+r()*26, y=yT+wh*(.08+r()*.2), h=wh*(.15+r()*.7);
    g=c.createLinearGradient(0,y,0,y+h); g.addColorStop(0,`rgba(52,38,24,${.12+r()*.2})`); g.addColorStop(1,'rgba(52,38,24,0)'); c.fillStyle=g; c.fillRect(x,y,w,h);
  }
  c.save(); c.font=`700 ${bh*1.9}px 'Stardos Stencil',Rockwell,serif`; c.textBaseline='middle'; c.fillStyle='rgba(24,21,18,.5)'; c.fillText('B3',xL+ww*.5,yT+wh*.4); c.restore();
  /* fuse box + conduit */
  { const bx=xL+ww*.82, by=yT+wh*.36, w=ww*.07, h=wh*.22;
    c.fillStyle='rgba(0,0,0,.3)'; c.fillRect(bx+4,by+5,w,h);
    pipeH(c,bx+w*.5-3,bx+w*.5+3,0,0,IRON); g=c.createLinearGradient(bx+w*.5-3,0,bx+w*.5+3,0); g.addColorStop(0,'#2a2927');g.addColorStop(.4,'#8f8c86');g.addColorStop(1,'#1c1b1a'); c.fillStyle=g; c.fillRect(bx+w*.5-3,yT,6,by-yT);
    g=c.createLinearGradient(bx,by,bx+w,by+h); g.addColorStop(0,'#7c7f7c'); g.addColorStop(1,'#4b4e4c'); c.fillStyle=g; c.fillRect(bx,by,w,h);
    c.strokeStyle='rgba(0,0,0,.45)'; c.lineWidth=1; c.strokeRect(bx+3,by+3,w-6,h-6); c.fillStyle='#1a1a1a'; c.fillRect(bx+w-9,by+h*.45,4,h*.12);
    c.fillStyle='#d9b23a'; c.fillRect(bx+6,by+7,w*.4,h*.1);
  }
  /* back wall pipes */
  { const y1=yT+wh*.1, r1=wh*.03, y2=yT+wh*.2, r2=wh*.018;
    c.fillStyle='rgba(0,0,0,.28)'; c.fillRect(xL,y1+r1*.6,ww,r1*1.6); c.fillRect(xL,y2+r2*.6,ww,r2*1.6);
    pipeH(c,xL,xR,y1,r1,PIPE); pipeH(c,xL,xR,y2,r2,RUST);
    for(const f of [.12,.37,.63,.9]){ const x=xL+ww*f; pipeH(c,x-4,x+4,y1,r1*1.35,IRON); }
    for(const f of [.25,.55,.78]){ const x=xL+ww*f; pipeH(c,x-3,x+3,y2,r2*1.4,IRON); c.fillStyle='#2b2a28'; c.fillRect(x-1.5,yT,3,y2-yT); }
    /* valve wheel */
    const vx=xL+ww*.3, vr=wh*.05; c.strokeStyle='#7d2a1c'; c.lineWidth=vr*.22; c.beginPath(); c.arc(vx,y1,vr,0,TAU); c.stroke();
    c.lineWidth=vr*.14; for(let a=0;a<3;a++){c.beginPath();c.moveTo(vx+Math.cos(a*PI/3)*vr,y1+Math.sin(a*PI/3)*vr);c.lineTo(vx-Math.cos(a*PI/3)*vr,y1-Math.sin(a*PI/3)*vr);c.stroke();}
    c.fillStyle='#3a1711'; c.beginPath(); c.arc(vx,y1,vr*.2,0,TAU); c.fill();
  }

  /* side walls */
  for(const sgn of [-1,1]){
    const xn=G.cx+sgn*G.hw, xf=G.cx+sgn*G.hw*G.sFar;
    poly(c,[[xn,G.yCN],[xf,yT],[xf,yB],[xn,G.yFN]]); g=c.createLinearGradient(xn,0,xf,0); g.addColorStop(0,'#7b776c'); g.addColorStop(1,'#8f8b7f'); c.fillStyle=g; c.fill();
    poly(c,[[xn,lerp(G.yCN,G.yFN,WAIN)],[xf,lerp(yT,yB,WAIN)],[xf,yB],[xn,G.yFN]]); g=c.createLinearGradient(xn,0,xf,0); g.addColorStop(0,'#456059'); g.addColorStop(1,'#52726c'); c.fillStyle=g; c.fill();
    c.strokeStyle='rgba(28,26,22,.5)'; c.lineWidth=1.3;
    for(let i=1;i<rows;i++){const f=i/rows;c.beginPath();c.moveTo(xn,lerp(G.yCN,G.yFN,f));c.lineTo(xf,lerp(yT,yB,f));c.stroke();}
    for(let z=.08;z<ZMAX;z+=.17){const x=G.cx+sgn*G.hw*sc(z);c.beginPath();c.moveTo(x,ceilY(z));c.lineTo(x,proj(0,z).y);c.stroke();}
    for(let i=0;i<10;i++){const z=r()*ZMAX,x=G.cx+sgn*G.hw*sc(z),y0=ceilY(z),y1=proj(0,z).y;g=c.createLinearGradient(0,y0,0,y1);g.addColorStop(0,`rgba(48,36,24,${.15+r()*.2})`);g.addColorStop(1,'rgba(48,36,24,0)');c.fillStyle=g;c.fillRect(x-6,y0,12+r()*16,(y1-y0)*(.3+r()*.6));}
    g=c.createLinearGradient(xf,0,xf-sgn*ww*.12,0); g.addColorStop(0,'rgba(0,0,0,.4)'); g.addColorStop(1,'rgba(0,0,0,0)'); c.fillStyle=g; c.fillRect(Math.min(xf,xf-sgn*ww*.12),yT,ww*.12,wh);
    g=c.createLinearGradient(xf,0,xf+sgn*ww*.1,0); g.addColorStop(0,'rgba(0,0,0,.35)'); g.addColorStop(1,'rgba(0,0,0,0)'); c.fillStyle=g; poly(c,[[xn,G.yCN],[xf,yT],[xf,yB],[xn,G.yFN]]); c.fill();
  }

  /* ceiling */
  poly(c,[[G.cx-G.hw,G.yCN],[G.cx+G.hw,G.yCN],[xR,yT],[xL,yT]]); g=c.createLinearGradient(0,G.yCN,0,yT); g.addColorStop(0,'#5d5a52'); g.addColorStop(1,'#6b675e'); c.fillStyle=g; c.fill();
  for(let z=.1;z<ZMAX;z+=.26){ const z2=z+.06, a=sc(z), b=sc(z2);
    poly(c,[[G.cx-G.hw*a,ceilY(z)],[G.cx+G.hw*a,ceilY(z)],[G.cx+G.hw*b,ceilY(z2)],[G.cx-G.hw*b,ceilY(z2)]]); c.fillStyle='#3d3a34'; c.fill();
    c.fillStyle='rgba(0,0,0,.35)'; c.fillRect(G.cx-G.hw*b,ceilY(z2),2*G.hw*b,3*b);
  }
  g=c.createLinearGradient(0,yT-wh*.08,0,yT+wh*.06); g.addColorStop(0,'rgba(0,0,0,0)'); g.addColorStop(.55,'rgba(0,0,0,.4)'); g.addColorStop(1,'rgba(0,0,0,0)'); c.fillStyle=g; c.fillRect(xL,yT-wh*.08,ww,wh*.14);

  /* floor */
  poly(c,[[xL,yB],[xR,yB],[G.cx+G.hw,G.yFN],[G.cx-G.hw,G.yFN]]); g=c.createLinearGradient(0,yB,0,H); g.addColorStop(0,'#928d81'); g.addColorStop(1,'#aaa598'); c.fillStyle=g; c.fill();
  c.save(); poly(c,[[xL,yB],[xR,yB],[G.cx+G.hw,G.yFN],[G.cx-G.hw,G.yFN]]); c.clip();
  for(let i=0;i<70;i++){ const z=r()*ZMAX, x=(r()*2-1), p=proj(x,z), rx=G.hw*p.s*(.03+r()*.16); c.fillStyle=r()<.7?`rgba(40,32,24,${.03+r()*.09})`:`rgba(255,250,235,${.02+r()*.05})`; c.beginPath(); c.ellipse(p.x,p.y,rx,rx*squash(p.s),0,0,TAU); c.fill(); }
  c.strokeStyle='rgba(26,23,19,.5)';
  for(let x=-.9;x<=.91;x+=.45){const a=proj(x,ZMAX),b=proj(x,0);c.lineWidth=1.6;c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();}
  for(let z=.2;z<ZMAX;z+=.34){const a=proj(-1,z),b=proj(1,z);c.lineWidth=1+2*a.s;c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();c.strokeStyle='rgba(255,255,255,.06)';c.beginPath();c.moveTo(a.x,a.y+1.5*a.s+1);c.lineTo(b.x,b.y+1.5*a.s+1);c.stroke();c.strokeStyle='rgba(26,23,19,.5)';}
  /* cracks */
  c.lineWidth=1; c.strokeStyle='rgba(20,17,14,.55)';
  for(let i=0;i<7;i++){ let x=r()*1.6-.8, z=r()*ZMAX, a=r()*TAU; c.beginPath(); let p=proj(x,z); c.moveTo(p.x,p.y); for(let k=0;k<7;k++){a+=(r()-.5)*1.2;x+=Math.cos(a)*.035;z=clamp(z+Math.sin(a)*.035,0,ZMAX);p=proj(x,z);c.lineTo(p.x,p.y);} c.stroke(); }
  /* seed husks and grit */
  for(let i=0;i<420;i++){ const z=r()*ZMAX, p=proj(r()*2-1,z), s=p.s*(1+r()*1.6); c.fillStyle=r()<.5?`rgba(235,220,180,${.25+r()*.4})`:`rgba(30,25,20,${.3+r()*.4})`; c.fillRect(p.x,p.y,s*1.6,s*.8); }
  /* drain */
  { const p=proj(.08,.78), rx=G.hw*p.s*.07, ry=rx*squash(p.s);
    c.fillStyle='rgba(30,26,22,.28)'; c.beginPath(); c.ellipse(p.x,p.y,rx*1.9,ry*1.9,0,0,TAU); c.fill();
    c.fillStyle='#3b3a37'; c.beginPath(); c.ellipse(p.x,p.y,rx,ry,0,0,TAU); c.fill();
    c.fillStyle='#0b0b0a'; for(let i=-2;i<=2;i++){c.fillRect(p.x-rx*.7,p.y+i*ry*.32-ry*.07,rx*1.4,ry*.14);}
    c.strokeStyle='rgba(200,195,180,.35)'; c.lineWidth=1; c.beginPath(); c.ellipse(p.x,p.y,rx,ry,0,0,TAU); c.stroke(); }
  /* wet patch under the leak */
  { const p=proj(DRIP.x,DRIP.z), rx=G.hw*p.s*.14, ry=rx*squash(p.s);
    g=c.createRadialGradient(0,0,0,0,0,rx); g.addColorStop(0,'rgba(28,34,36,.55)'); g.addColorStop(.7,'rgba(28,34,36,.35)'); g.addColorStop(1,'rgba(28,34,36,0)');
    c.save(); c.translate(p.x,p.y); c.scale(1,ry/rx); c.fillStyle=g; c.beginPath(); c.arc(0,0,rx,0,TAU); c.fill();
    c.fillStyle='rgba(210,225,230,.16)'; c.beginPath(); c.ellipse(-rx*.2,-rx*.15,rx*.4,rx*.18,-.3,0,TAU); c.fill(); c.restore(); }
  /* contact shadows */
  g=c.createLinearGradient(0,yB,0,yB+wh*.22); g.addColorStop(0,'rgba(0,0,0,.5)'); g.addColorStop(1,'rgba(0,0,0,0)'); c.fillStyle=g; c.fillRect(0,yB,W,wh*.22);
  c.restore();
  for(const sgn of [-1,1]){ // wall-floor seam
    c.strokeStyle='rgba(0,0,0,.45)'; c.lineWidth=5; c.beginPath(); c.moveTo(G.cx+sgn*G.hw*G.sFar,yB); c.lineTo(G.cx+sgn*G.hw,G.yFN); c.stroke();
  }
  c.fillStyle='rgba(0,0,0,.4)'; c.fillRect(xL,yB-2,ww,4);

  /* second ceiling run, further back */
  { const z=1.0, s=sc(z), pr=G.hw*.018*s, y=ceilY(z)+pr*2.4, x0=G.cx-G.hw*s, x1=G.cx+G.hw*s;
    pipeH(c,x0,x1,y,pr,RUST); for(const fx of [-.7,-.1,.55]){const x=G.cx+fx*G.hw*s;pipeH(c,x-3,x+3,y,pr*1.4,IRON);c.fillStyle='#22211f';c.fillRect(x-1,ceilY(z),2,y-ceilY(z));} }
  /* the leaking pipe */
  { const z=DRIP.z, s=sc(z), pr=G.hw*.03*s, cy0=ceilY(z), y=cy0+pr*2.2, x0=G.cx-G.hw*s, x1=G.cx+G.hw*s;
    for(const fx of [-.82,-.3,.2,.78]){ const x=G.cx+fx*G.hw*s; c.fillStyle='#1d1c1a'; c.fillRect(x-pr*.12,cy0-2,pr*.24,y-cy0); }
    pipeH(c,x0,x1,y,pr,PIPE);
    for(let i=0;i<26;i++){ const x=x0+r()*(x1-x0); c.fillStyle=`rgba(120,62,28,${.1+r()*.3})`; c.fillRect(x,y-pr+r()*pr*1.6,3+r()*20,1+r()*4); }
    for(const fx of [-.82,-.3,.2,.78]){ const x=G.cx+fx*G.hw*s; pipeH(c,x-pr*.22,x+pr*.22,y,pr*1.12,IRON); }
    for(const fx of [-.58,-.02]){ const x=G.cx+fx*G.hw*s; pipeH(c,x-pr*.3,x+pr*.3,y,pr*1.35,PIPE); c.fillStyle='rgba(0,0,0,.4)'; c.fillRect(x-pr*.3-1,y-pr*1.35,1,pr*2.7); c.fillRect(x+pr*.3,y-pr*1.35,1,pr*2.7); }
    const dx=proj(DRIP.x,z).x; // corroded coupling
    pipeH(c,dx-pr*.75,dx-pr*.15,y,pr*1.38,RUST); pipeH(c,dx+pr*.15,dx+pr*.75,y,pr*1.38,RUST); pipeH(c,dx-pr*.15,dx+pr*.15,y,pr*1.08,IRON);
    c.fillStyle='#1b100a'; for(const o of [-.45,.45]) for(const v of [-1,-.35,.35,1]) {c.beginPath();c.arc(dx+o*pr,y+v*pr*1.05,pr*.11,0,TAU);c.fill();}
    g=c.createLinearGradient(0,y,0,y+pr*1.4); g.addColorStop(0,'rgba(60,90,100,0)'); g.addColorStop(1,'rgba(150,190,200,.35)'); c.fillStyle=g; c.fillRect(dx-pr*.12,y,pr*.24,pr*1.4);
    G.dripX=dx; G.dripY=y+pr*1.36; G.pr=pr;
  }
}

/* ---------- level 2: rec room, December 1986 ---------- */
const LCOL=['255,60,50','60,230,110','70,130,255','255,190,60','255,90,200'], glowCache={};
function addLight(x,y,rad,i){G.lights.push({x,y,r:rad,col:LCOL[i%5],sp:1.5+((i*7)%5)*.7,ph:i*1.9});}
function glow(col){ let s=glowCache[col]; if(s)return s; s=document.createElement('canvas'); s.width=s.height=64; const x=s.getContext('2d'), g=x.createRadialGradient(32,32,0,32,32,32);
  g.addColorStop(0,`rgba(${col},.9)`); g.addColorStop(.25,`rgba(${col},.4)`); g.addColorStop(1,`rgba(${col},0)`); x.fillStyle=g; x.fillRect(0,0,64,64); return glowCache[col]=s; }
function paintXmas(c,r){
  const xL=G.cx-G.hw*G.sFar, xR=G.cx+G.hw*G.sFar, yT=G.yCF, yB=G.yFF, wh=yB-yT, ww=xR-xL;
  const floorPoly=[[xL,yB],[xR,yB],[G.cx+G.hw,G.yFN],[G.cx-G.hw,G.yFN]];
  let g, li=0;
  /* back wall: wood paneling */
  g=c.createLinearGradient(0,yT,0,yB); g.addColorStop(0,'#b07a47'); g.addColorStop(1,'#946033'); c.fillStyle=g; c.fillRect(xL,yT,ww,wh);
  const pw=ww/26;
  for(let i=0;i<26;i++){ const x=xL+i*pw; c.fillStyle=r()<.5?`rgba(40,18,4,${r()*.16})`:`rgba(255,225,175,${r()*.09})`; c.fillRect(x,yT,pw,wh);
    for(let k=0;k<6;k++){c.fillStyle=`rgba(60,30,10,${.06+r()*.12})`;c.fillRect(x+r()*pw,yT+r()*wh*.75,1,wh*(.1+r()*.25));}
    c.fillStyle='rgba(30,14,5,.65)'; c.fillRect(x,yT,1.6,wh); c.fillStyle='rgba(255,230,190,.1)'; c.fillRect(x+1.6,yT,1,wh); }
  c.fillStyle='#4a2b14'; c.fillRect(xL,yB-wh*.055,ww,wh*.055); c.fillStyle='rgba(255,220,170,.15)'; c.fillRect(xL,yB-wh*.055,ww,1.5);

  /* window onto a snowy night */
  { const wx=xL+ww*.42, wy=yT+wh*.22, w=ww*.2, h=wh*.4;
    c.save(); c.beginPath(); c.rect(wx,wy,w,h); c.clip();
    g=c.createLinearGradient(0,wy,0,wy+h); g.addColorStop(0,'#0a1330'); g.addColorStop(1,'#243a70'); c.fillStyle=g; c.fillRect(wx,wy,w,h);
    c.fillStyle='#d5e0f2'; c.beginPath(); c.ellipse(wx+w*.4,wy+h*1.05,w*.8,h*.28,0,0,TAU); c.fill();
    c.fillStyle='#16304a'; for(const [px,ph] of [[.2,.5],[.32,.38],[.8,.46]]){ c.beginPath(); c.moveTo(wx+w*px,wy+h*(.82-ph)); c.lineTo(wx+w*(px-.08),wy+h*.82); c.lineTo(wx+w*(px+.08),wy+h*.82); c.fill(); }
    for(let i=0;i<70;i++){c.fillStyle=`rgba(255,255,255,${.3+r()*.6})`;c.beginPath();c.arc(wx+r()*w,wy+r()*h,.6+r()*1.4,0,TAU);c.fill();}
    for(const [qx,qy] of [[0,0],[1,0],[0,1],[1,1]]){ g=c.createRadialGradient(wx+qx*w,wy+qy*h,0,wx+qx*w,wy+qy*h,w*.28); g.addColorStop(0,'rgba(230,240,255,.55)'); g.addColorStop(1,'rgba(230,240,255,0)'); c.fillStyle=g; c.fillRect(wx,wy,w,h); }
    c.restore();
    c.strokeStyle='#ece4d0'; c.lineWidth=Math.max(4,ww*.008); c.strokeRect(wx,wy,w,h); c.lineWidth=Math.max(2,ww*.004); c.beginPath(); c.moveTo(wx+w/2,wy); c.lineTo(wx+w/2,wy+h); c.moveTo(wx,wy+h/2); c.lineTo(wx+w,wy+h/2); c.stroke();
    c.fillStyle='#d8cfb8'; c.fillRect(wx-w*.05,wy+h,w*1.1,wh*.025);
    for(const sd of [0,1]){ const cw=w*.26, cx0=sd?wx+w-cw*.35:wx-cw*.65, cy0=wy-h*.1, ch=h*1.3;
      c.fillStyle='#a32222'; c.fillRect(cx0,cy0,cw,ch);
      c.fillStyle='rgba(20,70,40,.6)'; for(let k=0;k<3;k++)c.fillRect(cx0+cw*(.15+k*.3),cy0,cw*.09,ch); for(let k=0;k<7;k++)c.fillRect(cx0,cy0+ch*(.06+k*.14),cw,ch*.03);
      c.fillStyle='rgba(240,200,90,.5)'; for(let k=0;k<3;k++)c.fillRect(cx0+cw*(.28+k*.3),cy0,1.5,ch);
      g=c.createLinearGradient(cx0,0,cx0+cw,0); g.addColorStop(0,'rgba(0,0,0,.35)'); g.addColorStop(.5,'rgba(0,0,0,0)'); g.addColorStop(1,'rgba(0,0,0,.3)'); c.fillStyle=g; c.fillRect(cx0,cy0,cw,ch); }
    c.fillStyle='#6b4a1e'; c.fillRect(wx-w*.22,wy-h*.12,w*1.44,wh*.014);
  }
  /* wreath */
  { const wx=xL+ww*.215, wy=yT+wh*.25, wr=wh*.085;
    for(let i=0;i<28;i++){ const a=i/28*TAU; c.fillStyle=i%2?'#1c5e38':'#2f8450'; c.beginPath(); c.arc(wx+Math.cos(a)*wr,wy+Math.sin(a)*wr,wr*.3,0,TAU); c.fill(); if(i%4===0){c.fillStyle='#d12c2c';c.beginPath();c.arc(wx+Math.cos(a+.1)*wr,wy+Math.sin(a+.1)*wr,wr*.09,0,TAU);c.fill();} }
    c.fillStyle='#d12c2c'; for(const sd of [-1,1]){ c.beginPath(); c.moveTo(wx,wy+wr); c.lineTo(wx+sd*wr*.5,wy+wr*.7); c.lineTo(wx+sd*wr*.5,wy+wr*1.3); c.closePath(); c.fill(); } }
  /* brick fireplace */
  { const fw=ww*.25, fx=xL+ww*.09, fh=wh*.55, fy=yB-fh;
    c.fillStyle='rgba(0,0,0,.25)'; c.fillRect(fx+6,fy+4,fw,fh);
    c.fillStyle='#8a3a28'; c.fillRect(fx,fy,fw,fh);
    const bh=fh/11, bw=bh*2.3;
    for(let i=0;i<11;i++){ const y=fy+i*bh; for(let x=fx-(i%2)*bw/2;x<fx+fw;x+=bw){ const x0=Math.max(fx,x), w=Math.min(x+bw,fx+fw)-x0; c.fillStyle=r()<.5?`rgba(0,0,0,${r()*.2})`:`rgba(255,170,120,${r()*.12})`; c.fillRect(x0,y,w,bh); if(x>fx){c.fillStyle='rgba(215,200,180,.6)';c.fillRect(x,y,1.5,bh);} } c.fillStyle='rgba(215,200,180,.6)'; c.fillRect(fx,y,fw,1.5); }
    const ow=fw*.56, ox=fx+(fw-ow)/2, oh=fh*.6, oy=yB-oh;
    c.fillStyle='#0a0605'; c.beginPath(); c.moveTo(ox,yB); c.lineTo(ox,oy+ow*.25); c.quadraticCurveTo(ox+ow/2,oy-ow*.12,ox+ow,oy+ow*.25); c.lineTo(ox+ow,yB); c.fill();
    c.fillStyle='#3b2413'; for(const [lxp,lyp] of [[.3,.06],[.6,.05],[.45,.13]]){ c.beginPath(); c.ellipse(ox+ow*lxp,yB-oh*lyp-2,ow*.26,oh*.05,lxp-.4,0,TAU); c.fill(); }
    const my=fy-wh*.04; g=c.createLinearGradient(0,my,0,my+wh*.05); g.addColorStop(0,'#7a4a24'); g.addColorStop(1,'#4a2a12'); c.fillStyle=g; c.fillRect(fx-fw*.06,my,fw*1.12,wh*.05);
    c.fillStyle='rgba(0,0,0,.35)'; c.fillRect(fx-fw*.03,my+wh*.05,fw*1.06,wh*.012);
    for(let i=0;i<=22;i++){ const x=fx+fw*i/22, y=my-wh*.008+Math.sin(i*1.3)*2; c.fillStyle=i%2?'#1c5e38':'#2c7a4a'; c.beginPath(); c.arc(x,y,wh*.022,0,TAU); c.fill(); if(i%3===1)addLight(x,y,Math.max(1.6,wh*.008),li++); }
    const cols=['#c62a2a','#1e7a44','#c62a2a'];
    for(let i=0;i<3;i++){ const sxp=fx+fw*(.2+i*.3), sy=my+wh*.06, sw=fw*.085, sh=wh*.13;
      c.fillStyle=cols[i]; c.fillRect(sxp-sw/2,sy,sw,sh); c.beginPath(); c.ellipse(sxp+sw*.35,sy+sh,sw*.95,sw*.55,0,0,TAU); c.fill();
      c.fillStyle='#f3ecdd'; c.fillRect(sxp-sw*.62,sy-2,sw*1.24,sh*.24); }
    G.fire={x:ox+ow/2,y:yB-2,w:ow,h:oh};
    G.glows.push({x:ox+ow/2,y:yB+wh*.12,r:ww*.34,col:'255,130,50',a:.4,fl:1});
  }
  /* garland and lights along the top of the wall */
  for(let i=0;i<=44;i++){ const f=i/44, x=xL+ww*f, y=yT+wh*(.03+.04*Math.abs(Math.sin(f*PI*4)));
    c.fillStyle=i%2?'#1c5e38':'#2c7a4a'; c.beginPath(); c.arc(x,y,wh*.02,0,TAU); c.fill(); if(i%2===0)addLight(x,y+wh*.018,Math.max(2,wh*.011),li++); }
  /* tree and presents */
  { const tx=xL+ww*.86, base=yB+wh*.04, th=wh*.9, tw=ww*.12;
    c.fillStyle='rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(tx,base,tw*1.1,wh*.03,0,0,TAU); c.fill();
    c.fillStyle='#4a2c14'; c.fillRect(tx-tw*.08,base-th*.12,tw*.16,th*.12);
    for(let t=0;t<5;t++){ const y0=base-th+t*th*.16, y1=y0+th*.3, hw=tw*(.36+.16*t);
      g=c.createLinearGradient(0,y0,0,y1); g.addColorStop(0,'#2f8450'); g.addColorStop(1,'#12432a'); c.fillStyle=g;
      c.beginPath(); c.moveTo(tx,y0); for(let k=0;k<=8;k++){ const f=k/8; c.lineTo(tx+hw*(1-2*f),y1+(k%2?-th*.035:0)); } c.closePath(); c.fill(); }
    const pt=()=>{const v=.12+r()*.7; return [tx+(r()*2-1)*tw*(.12+.85*v)*.8, base-th+v*th*.9];};
    c.strokeStyle='rgba(225,230,240,.5)'; c.lineWidth=1.5; for(let k=0;k<4;k++){ const v=.25+k*.17, hw=tw*(.12+.85*v)*.85, y=base-th+v*th*.9; c.beginPath(); c.moveTo(tx-hw,y); c.quadraticCurveTo(tx,y+th*.07,tx+hw,y-th*.03); c.stroke(); }
    const oc=['#d12c2c','#e8b93a','#2f6fd6','#d94fa5','#e9e9ee'];
    for(let i=0;i<18;i++){ const [x,y]=pt(), rr=wh*.014; c.fillStyle=oc[i%5]; c.beginPath(); c.arc(x,y,rr,0,TAU); c.fill(); c.fillStyle='rgba(255,255,255,.6)'; c.beginPath(); c.arc(x-rr*.3,y-rr*.3,rr*.3,0,TAU); c.fill(); }
    for(let i=0;i<24;i++){ const [x,y]=pt(); addLight(x,y,Math.max(1.8,wh*.009),li++); }
    const sy=base-th-wh*.01, sr=wh*.04; c.fillStyle='#f6cf4a'; c.beginPath(); for(let k=0;k<10;k++){ const a=-PI/2+k*PI/5, q=k%2?sr*.45:sr; c.lineTo(tx+Math.cos(a)*q,sy+Math.sin(a)*q); } c.closePath(); c.fill();
    G.lights.push({x:tx,y:sy,r:sr*.4,col:'255,210,90',sp:2,ph:0});
    const pc=[['#c62a2a','#f1d36a'],['#1f6fb5','#f3ecdd'],['#1e7a44','#d12c2c'],['#e8b93a','#c62a2a'],['#8a2fa0','#f1d36a']];
    for(let i=0;i<5;i++){ const pwid=tw*(.3+r()*.25), ph=wh*(.07+r()*.06), px=tx-tw*1.05+i*tw*.46, py=base+wh*.01-ph;
      c.fillStyle=pc[i][0]; c.fillRect(px,py,pwid,ph); c.fillStyle='rgba(0,0,0,.2)'; c.fillRect(px+pwid*.75,py,pwid*.25,ph);
      c.fillStyle=pc[i][1]; c.fillRect(px+pwid*.42,py,pwid*.14,ph); c.fillRect(px,py+ph*.42,pwid,ph*.14); }
    G.glows.push({x:tx,y:base-th*.4,r:ww*.3,col:'150,255,180',a:.14});
  }
  /* side walls */
  for(const sgn of [-1,1]){ const xn=G.cx+sgn*G.hw, xf=G.cx+sgn*G.hw*G.sFar;
    poly(c,[[xn,G.yCN],[xf,yT],[xf,yB],[xn,G.yFN]]); g=c.createLinearGradient(xn,0,xf,0); g.addColorStop(0,'#8c5a2f'); g.addColorStop(1,'#a06c3c'); c.fillStyle=g; c.fill();
    c.save(); poly(c,[[xn,G.yCN],[xf,yT],[xf,yB],[xn,G.yFN]]); c.clip();
    for(let z=.03;z<ZMAX;z+=.075){ const x=G.cx+sgn*G.hw*sc(z), x2=G.cx+sgn*G.hw*sc(z+.075); c.fillStyle=`rgba(40,18,4,${r()*.16})`; c.fillRect(Math.min(x,x2),0,Math.abs(x2-x),H); c.fillStyle='rgba(30,14,5,.6)'; c.fillRect(x,0,1.6,H); }
    c.restore();
    poly(c,[[xn,lerp(G.yCN,G.yFN,.945)],[xf,lerp(yT,yB,.945)],[xf,yB],[xn,G.yFN]]); c.fillStyle='#4a2b14'; c.fill();
    for(let z=.12,i=0;z<ZMAX;z+=.11,i++){ const s=sc(z), x=G.cx+sgn*G.hw*s, y0=ceilY(z), y1=proj(0,z).y, y=y0+(y1-y0)*(.05+.03*(i%2)), k=s/G.sFar; c.fillStyle=i%2?'#1c5e38':'#2c7a4a'; c.beginPath(); c.arc(x,y,wh*.02*k,0,TAU); c.fill(); addLight(x,y+wh*.02*k,Math.max(2,wh*.011*k),li++); }
    g=c.createLinearGradient(xf,0,xf-sgn*ww*.12,0); g.addColorStop(0,'rgba(0,0,0,.4)'); g.addColorStop(1,'rgba(0,0,0,0)'); c.fillStyle=g; c.fillRect(Math.min(xf,xf-sgn*ww*.12),yT,ww*.12,wh);
    g=c.createLinearGradient(xf,0,xf+sgn*ww*.1,0); g.addColorStop(0,'rgba(0,0,0,.35)'); g.addColorStop(1,'rgba(0,0,0,0)'); c.fillStyle=g; poly(c,[[xn,G.yCN],[xf,yT],[xf,yB],[xn,G.yFN]]); c.fill();
  }
  /* popcorn ceiling */
  const ceil=[[G.cx-G.hw,G.yCN],[G.cx+G.hw,G.yCN],[xR,yT],[xL,yT]];
  poly(c,ceil); g=c.createLinearGradient(0,G.yCN,0,yT); g.addColorStop(0,'#c8c0ac'); g.addColorStop(1,'#b3ab98'); c.fillStyle=g; c.fill();
  c.save(); poly(c,ceil); c.clip(); for(let i=0;i<900;i++){ c.fillStyle=r()<.5?'rgba(0,0,0,.12)':'rgba(255,255,255,.18)'; c.fillRect(r()*W,G.yCN+r()*(yT-G.yCN),1.5,1.5); } c.restore();
  g=c.createLinearGradient(0,yT-wh*.08,0,yT+wh*.06); g.addColorStop(0,'rgba(0,0,0,0)'); g.addColorStop(.55,'rgba(0,0,0,.4)'); g.addColorStop(1,'rgba(0,0,0,0)'); c.fillStyle=g; c.fillRect(xL,yT-wh*.08,ww,wh*.14);
  /* shag carpet */
  poly(c,floorPoly); g=c.createLinearGradient(0,yB,0,H); g.addColorStop(0,'#b25f28'); g.addColorStop(1,'#cf7a38'); c.fillStyle=g; c.fill();
  c.save(); poly(c,floorPoly); c.clip();
  { const p=proj(-.08,.72), rx=G.hw*p.s*.62, ry=rx*squash(p.s)*.62, rc=['#6e1c1c','#eadfc4','#1c5a3a','#eadfc4','#8a2424','#eadfc4','#1c5a3a'];
    rc.forEach((col,i)=>{ const f=1-i*.13; c.fillStyle=col; c.beginPath(); c.ellipse(p.x,p.y,rx*f,ry*f,0,0,TAU); c.fill(); }); }
  for(let i=0;i<3400;i++){ const p=proj(r()*2-1,r()*ZMAX), len=(3+r()*6)*p.s*1.4, a=-PI/2+(r()-.5)*1.4; c.strokeStyle=r()<.55?`rgba(60,22,4,${.12+r()*.2})`:`rgba(255,200,140,${.1+r()*.16})`; c.lineWidth=.6+p.s*1.2; c.beginPath(); c.moveTo(p.x,p.y); c.lineTo(p.x+Math.cos(a)*len,p.y+Math.sin(a)*len); c.stroke(); }
  c.globalAlpha=.7; for(let i=0;i<160;i++){ const p=proj(r()*2-1,r()*ZMAX); c.fillStyle=['#1c5e38','#d12c2c','#f1d36a','#e9e9ee'][i%4]; c.fillRect(p.x,p.y,2.2*p.s+.6,1.2*p.s+.4); } c.globalAlpha=1;
  for(let i=0;i<5;i++){ const p=proj(r()*1.6-.8,.15+r()*1.1), rr=G.unit*.1*p.s; c.fillStyle='rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(p.x,p.y,rr*1.1,rr*.35,0,0,TAU); c.fill(); c.fillStyle=['#d12c2c','#e8b93a','#2f6fd6'][i%3]; c.beginPath(); c.arc(p.x,p.y-rr,rr,0,TAU); c.fill(); c.fillStyle='rgba(255,255,255,.65)'; c.beginPath(); c.arc(p.x-rr*.3,p.y-rr*1.35,rr*.28,0,TAU); c.fill(); }
  { const p=proj(DRIP.x,DRIP.z), rx=G.hw*p.s*.14, ry=rx*squash(p.s);
    g=c.createRadialGradient(0,0,0,0,0,rx); g.addColorStop(0,'rgba(50,20,6,.6)'); g.addColorStop(.7,'rgba(50,20,6,.35)'); g.addColorStop(1,'rgba(50,20,6,0)');
    c.save(); c.translate(p.x,p.y); c.scale(1,ry/rx); c.fillStyle=g; c.beginPath(); c.arc(0,0,rx,0,TAU); c.fill(); c.restore(); }
  g=c.createLinearGradient(0,yB,0,yB+wh*.22); g.addColorStop(0,'rgba(0,0,0,.5)'); g.addColorStop(1,'rgba(0,0,0,0)'); c.fillStyle=g; c.fillRect(0,yB,W,wh*.22);
  c.restore();
  for(const sgn of [-1,1]){ c.strokeStyle='rgba(0,0,0,.45)'; c.lineWidth=5; c.beginPath(); c.moveTo(G.cx+sgn*G.hw*G.sFar,yB); c.lineTo(G.cx+sgn*G.hw,G.yFN); c.stroke(); }
  c.fillStyle='rgba(0,0,0,.4)'; c.fillRect(xL,yB-2,ww,4);
  /* the leaking copper pipe, wrapped in tinsel */
  { const z=DRIP.z, s=sc(z), pr=G.hw*.026*s, cy0=ceilY(z), y=cy0+pr*2.4, x0=G.cx-G.hw*s, x1=G.cx+G.hw*s, COP=['#3a1d0e','#eab07c','#a8642f','#24100a'];
    for(const fx of [-.82,-.3,.2,.78]){ const x=G.cx+fx*G.hw*s; c.fillStyle='#2a1a10'; c.fillRect(x-pr*.12,cy0-2,pr*.24,y-cy0); }
    pipeH(c,x0,x1,y,pr,COP);
    for(const fx of [-.58,-.02]){ const x=G.cx+fx*G.hw*s; pipeH(c,x-pr*.3,x+pr*.3,y,pr*1.3,COP); }
    const dx=proj(DRIP.x,z).x; pipeH(c,dx-pr*.7,dx+pr*.7,y,pr*1.35,RUST); pipeH(c,dx-pr*.15,dx+pr*.15,y,pr*1.08,IRON);
    c.strokeStyle='rgba(40,140,80,.9)'; c.lineWidth=pr*.35; c.beginPath(); for(let x=x0;x<x1;x+=pr*1.6){ if(Math.abs(x-dx)<pr*1.6)continue; c.moveTo(x,y-pr*1.05); c.lineTo(x+pr*1.1,y+pr*1.05); } c.stroke();
    for(let x=x0+pr*2;x<x1;x+=pr*4.2){ if(Math.abs(x-dx)<pr*1.8)continue; addLight(x,y+pr*1.35,Math.max(2.2,pr*.26),li++); }
    g=c.createLinearGradient(0,y,0,y+pr*1.4); g.addColorStop(0,'rgba(60,90,100,0)'); g.addColorStop(1,'rgba(150,190,200,.35)'); c.fillStyle=g; c.fillRect(dx-pr*.12,y,pr*.24,pr*1.4);
    G.dripX=dx; G.dripY=y+pr*1.36; G.pr=pr;
  }
}
function drawLights(c){
  if(Lr<=0||(!G.lights.length&&!G.fire))return;
  c.save(); c.globalCompositeOperation='lighter';
  for(const l of G.lights){ const tw=(.55+.45*Math.sin(T*l.sp+l.ph))*Lr, s=l.r*9; c.globalAlpha=tw*.7; c.drawImage(glow(l.col),l.x-s/2,l.y-s/2,s,s); c.globalAlpha=tw; c.fillStyle=`rgb(${l.col})`; c.beginPath(); c.arc(l.x,l.y,l.r,0,TAU); c.fill(); }
  if(G.fire){ const f=G.fire; for(let i=0;i<5;i++){ const fx=f.x+(i-2)*f.w*.14, fl=.6+.4*Math.sin(T*(9+i*2.3)+i), h=f.h*(.5+.35*fl), w=f.w*.34; c.globalAlpha=Lr*(.5+.3*fl); c.drawImage(glow(i%2?'255,120,30':'255,190,70'),fx-w/2,f.y-h*.75,w,h); } }
  c.restore();
}

/* ---------- the butterfly ---------- */
function showCue(t,s){$('cueT').textContent=t;$('cueS').textContent=s;const q=$('cue');q.classList.remove('show');void q.offsetWidth;q.classList.add('show');}
const bflySize=()=>Math.max(13,G.unit*.26);
function updateBfly(dt){
  if(state!=='play'||stage!=='floor'){bfly=null;return;}
  if(!bfly){ if(auto)return; bflyT-=dt; if(bflyT<=0){ const d=Math.random()<.5?1:-1, wh=G.yFF-G.yCF; bfly={x:d>0?-40:W+40,y:G.yCF+wh*.5,dir:d,base:G.yCF+wh*rand(.38,.68),t:0,sp:rand(70,95)*Math.max(.7,W/1280),ph:rand(0,TAU),amp:wh}; } return; }
  const b=bfly; b.t+=dt; b.x+=b.dir*b.sp*dt*(.75+.45*Math.sin(b.t*1.3+b.ph)); b.y=b.base+Math.sin(b.t*1.7+b.ph)*b.amp*.13+Math.sin(b.t*4.3)*b.amp*.03;
  if(Math.random()<dt*9)parts.push({type:'glint',x:b.x-b.dir*8,y:b.y+rand(-6,6),vx:rand(-10,10),vy:rand(5,25),g:0,life:0,max:rand(.5,1),size:rand(1,2.2),col:'150,220,255'});
  if(b.x<-60||b.x>W+60){bfly=null;bflyT=rand(9,15);}
}
function drawBfly(c){
  const b=bfly; if(!b)return; const s=bflySize(), flap=.15+.85*Math.abs(Math.sin(b.t*13));
  c.save(); c.globalCompositeOperation='lighter'; c.globalAlpha=.55; const gs=s*7; c.drawImage(glow('110,190,255'),b.x-gs/2,b.y-gs/2,gs,gs); c.restore();
  c.save(); c.translate(b.x,b.y); c.rotate(b.dir*.25+Math.sin(b.t*1.7+b.ph)*.2);
  for(const side of [-1,1]){ c.save(); c.scale(side*flap,1);
    const g=c.createLinearGradient(0,-s,s*1.2,s*.4); g.addColorStop(0,'#eafcff'); g.addColorStop(.35,'#49c8ff'); g.addColorStop(.8,'#2b5bff'); g.addColorStop(1,'#12123a');
    c.fillStyle=g; c.strokeStyle='#0b0b24'; c.lineWidth=1.2;
    c.beginPath(); c.moveTo(0,0); c.bezierCurveTo(s*.3,-s*1.2,s*1.4,-s*1.1,s*1.15,-s*.15); c.bezierCurveTo(s,s*.1,s*.4,s*.1,0,0); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(0,0); c.bezierCurveTo(s*.6,s*.05,s,s*.5,s*.6,s*.9); c.bezierCurveTo(s*.3,s,s*.1,s*.5,0,0); c.fill(); c.stroke();
    c.fillStyle='rgba(255,255,255,.85)'; for(const [px,py] of [[.95,-.55],[1.05,-.3],[.6,.7]]){c.beginPath();c.arc(s*px,s*py,s*.06,0,TAU);c.fill();}
    c.restore(); }
  c.fillStyle='#0b0b24'; c.beginPath(); c.ellipse(0,0,s*.09,s*.5,0,0,TAU); c.fill();
  c.strokeStyle='#0b0b24'; c.lineWidth=1; c.beginPath(); c.moveTo(0,-s*.45); c.quadraticCurveTo(-s*.2,-s*.8,-s*.3,-s*.85); c.moveTo(0,-s*.45); c.quadraticCurveTo(s*.2,-s*.8,s*.3,-s*.85); c.stroke();
  c.restore();
}
function hitBfly(ax,ay){
  const b=bfly; if(!b)return false; if(Math.hypot(ax-b.x,ay-b.y)>bflySize()*1.25+8)return false;
  auto=true; doTask('moth'); bfly=null; $('auto').hidden=false; sfx.chime(); flash=1;
  for(let i=0;i<34;i++){const a=rand(0,TAU),v=rand(40,260);parts.push({type:'glint',x:b.x,y:b.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,g:120,life:0,max:rand(.5,1.2),size:rand(1.2,3),col:i%3?'120,200,255':'255,120,200',drag:2.5});}
  showCue('Automatic','Hold Space or the mouse button');
  return true;
}

function resize(){
  DPR=Math.min(window.devicePixelRatio||1,1.5);
  W=cv.clientWidth||innerWidth; H=cv.clientHeight||innerHeight;
  for(const c of [cv,scene,bg,homeCv]){c.width=Math.round(W*DPR);c.height=Math.round(H*DPR);}
  lm.width=Math.ceil(W/4); lm.height=Math.ceil(H/4);
  G.cx=W/2; G.hw=W*.75; G.sFar=sc(ZMAX);
  G.yFN=H*1.03; G.yFF=H*.5; G.yCN=-H*.05; G.yCF=H*.15;
  G.unit=Math.max(G.hw*.082,40); G.fy=(G.yFN-G.yFF)/(1-G.sFar)*KK;
  G.scopeR=clamp(Math.min(W,H)*.17,84,190);
  const s=sc(BULB.z); B.ax=G.cx+BULB.x*G.hw*s; B.r=Math.max(13,G.hw*.036*s); B.wr=Math.max(26,B.r*1.9); B.wy=ceilY(BULB.z)+B.wr+8; B.ay=B.wy+B.wr+13; B.len=Math.max(B.r*2.7,ceilY(BULB.z)+H*.25-B.ay);
  paintBG();
  if($('fan').children.length)layoutFan();
  vig=ctx.createRadialGradient(W/2,H*.5,Math.min(W,H)*.3,W/2,H*.5,Math.hypot(W,H)*.6);
  vig.addColorStop(0,'rgba(0,0,0,0)'); vig.addColorStop(1,'rgba(0,0,0,.72)');
  grainPat=ctx.createPattern(noiseC,'repeat');
  if(!mouse.x&&!mouse.y){mouse.x=W/2;mouse.y=H*.68;aim.x=mouse.x;aim.y=mouse.y;}
}
function makeNoise(){
  noiseC.width=noiseC.height=160; const id=nx.createImageData(160,160);
  for(let i=0;i<id.data.length;i+=4){const v=Math.random()*255|0;id.data[i]=id.data[i+1]=id.data[i+2]=v;id.data[i+3]=255;}
  nx.putImageData(id,0,0);
}

/* ---------- hamsters ---------- */
function newHam(x,z,size,fur,kind){
  if(kind===undefined)kind=KIND_NAMES[Math.random()*KIND_NAMES.length|0];
  if(kind)fur={mid:KINDS[kind][0],belly:KINDS[kind][1]};
  return {kind,id:idc++,x,z,dir:rand(0,TAU),wdir:rand(0,TAU),wt:rand(0,1.5),pause:0,face:Math.random()<.5?1:-1,size,pop:size<1?0:1,
    fur:fur||FURS[Math.random()*FURS.length|0],state:'mill',timer:0,jit:0,cool:rand(5,11),partner:null,phase:rand(0,TAU),age:rand(0,10),moving:false,hop:0,gone:false};
}
function steer(h,target,dt,rate){let d=target-h.dir;d=Math.atan2(Math.sin(d),Math.cos(d));h.dir+=clamp(d,-rate*dt,rate*dt);}
function panic(h,fx,fz,dur){
  if(h.partner){const o=h.partner;h.partner=null;if(o.partner===h){o.partner=null;if(o.state==='seek')o.state='wander';}}
  h.state='panic'; h.timer=dur*rand(.8,1.25); h.dir=Math.atan2(h.z-fz,h.x-fx)+rand(-.6,.6); h.hop=0; h.pause=0;
  if(h.size>=1&&h.cool<2.5)h.cool=rand(2.5,5);
}
function cancelRitual(r,fx,fz){
  const i=rituals.indexOf(r); if(i>=0)rituals.splice(i,1);
  for(const h of [r.a,r.b]){ if(h.gone)continue; h.partner=null; panic(h,fx,fz,1.4); }
}
function panicNear(x,z,rad,dur){
  for(const h of hams){ const d=Math.hypot(h.x-x,h.z-z); if(d>rad)continue;
    if(h.state==='ritual'){ if(d<.14){const r=rituals.find(q=>q.a===h||q.b===h); if(r)cancelRitual(r,x,z);} }
    else panic(h,x,z,dur);
  }
}
function findMate(h){
  let best=null,bd=1e9;
  for(const o of hams){ if(o===h||o.size<1||o.cool>0||o.partner||o.state!=='wander')continue; const d=Math.hypot(o.x-h.x,o.z-h.z); if(d<bd){bd=d;best=o;} }
  if(best){h.partner=best;best.partner=h;h.state=best.state='seek';}
}
function startRitual(a,b){
  a.state=b.state='ritual'; const cx=(a.x+b.x)/2, cz=clamp((a.z+b.z)/2,ZMIN+.08,ZMAX-.12);
  rituals.push({a,b,cx:clamp(cx,-xlim(cz)+.1,xlim(cz)-.1),cz,t:0,a0:Math.atan2(a.z-cz,a.x-cx),hb:.2});
  sfx.squeak(1.25,.7);
}
function updateRituals(dt){
  for(let i=rituals.length-1;i>=0;i--){
    const r=rituals[i], {a,b}=r; r.t+=dt*(.8+.5*wheel.act); const k=r.t/RITUAL;
    if(k<.68){
      const ang=r.a0+r.t*6.5*(1-k*.5), rad=lerp(.095,.055,k/.68);
      a.x=r.cx+Math.cos(ang)*rad; a.z=r.cz+Math.sin(ang)*rad*.7; b.x=r.cx-Math.cos(ang)*rad; b.z=r.cz-Math.sin(ang)*rad*.7;
      a.dir=ang+PI/2; b.dir=ang-PI/2; a.hop=b.hop=0;
      for(const h of [a,b]){const c=Math.cos(h.dir);if(Math.abs(c)>.25)h.face=c>0?1:-1;h.moving=true;h.phase+=dt*22;}
    } else {
      const e=1-Math.exp(-dt*12);
      a.x=lerp(a.x,r.cx-.058,e); b.x=lerp(b.x,r.cx+.058,e); a.z=lerp(a.z,r.cz,e); b.z=lerp(b.z,r.cz,e);
      a.face=1; b.face=-1; a.dir=0; b.dir=PI; a.moving=b.moving=false;
      a.hop=Math.max(0,Math.sin(r.t*11)); b.hop=Math.max(0,Math.sin(r.t*11+PI));
    }
    r.hb-=dt; if(r.hb<=0){ r.hb=lerp(.5,.13,k); const p=proj(r.cx,r.cz);
      parts.push({type:'heart',x:p.x+rand(-1,1)*G.unit*p.s*.5,y:p.y-G.unit*p.s*.6,vx:rand(-12,12),vy:-rand(30,55)*p.s*1.6,g:0,life:0,max:rand(.9,1.4),size:G.unit*p.s*rand(.1,.17)}); }
    if(k>=1){
      rituals.splice(i,1);
      for(const h of [a,b]){h.state='wander';h.partner=null;h.cool=rand(12,18);h.hop=0;h.wt=0;}
      if(hams.length<CAP+12){
        for(let n=0;n<3;n++){ const kid=newHam(clamp(r.cx+rand(-.05,.05),-.9,.9),clamp(r.cz+rand(-.04,.04),ZMIN,ZMAX-.07),BABY,null,Math.random()<.5?a.kind:b.kind);
          kid.state='panic'; kid.timer=rand(.4,.8); kid.dir=TAU*n/3+rand(0,1); hams.push(kid); }
        births+=3; const p=proj(r.cx,r.cz);
        parts.push({type:'text',txt:'+3',x:p.x,y:p.y-G.unit*p.s*.9,vx:0,vy:-34,g:0,life:0,max:1.3,size:Math.max(13,G.unit*p.s*.34)});
        dust(p.x,p.y-G.unit*p.s*.2,7,p.s,'rgba(255,190,200,');
        sfx.pop(); sfx.squeak(1.6,.6,.05); sfx.squeak(1.8,.5,.12);
      }
    }
  }
}
function updateHams(dt){
  const play=state==='play';
  for(const h of hams){
    h.age+=dt; if(h.pop<1)h.pop=Math.min(1,h.pop+dt*3.5);
    if(h.size<1){ if(state!=='intro'){h.size+=dt*(1-BABY)/GROW; if(h.size>=1){h.size=1;h.cool=rand(2,5);}} }
    else h.cool-=dt;
    if(h.state==='ritual')continue;
    let sp=0;
    if(h.state==='panic'){
      h.timer-=dt; sp=lerp(.3,.9,clamp(h.timer/1.4)); h.jit-=dt; if(h.jit<=0){h.dir+=rand(-.9,.9);h.jit=rand(.14,.4);}
      if(h.timer<=0){h.state='wander';h.wt=0;}
    } else if(h.state==='seek'){
      const o=h.partner;
      if(!o||o.gone||o.partner!==h||!play){h.partner=null;h.state='wander';}
      else { const dx=o.x-h.x,dz=o.z-h.z,d=Math.hypot(dx,dz); steer(h,Math.atan2(dz,dx),dt,7); sp=.3; if(d<.11&&h.id<o.id&&o.state==='seek')startRitual(h,o); }
    } else {
      h.wt-=dt; if(h.wt<=0){h.wdir=h.dir+rand(-1.3,1.3);h.wt=rand(.5,1.8);h.pause=Math.random()<(h.state==='mill'?.35:.15)?rand(.3,1.1):0;}
      if(h.pause>0)h.pause-=dt; else sp=h.state==='mill'?.075:(h.size<1?.2:.16);
      steer(h,h.wdir,dt,4);
      if(play&&h.size>=1&&h.cool<=0&&!h.partner)findMate(h);
    }
    if(h.state==='ritual')continue;
    sp*=LV.speed*(.75+.5*wheel.act); h.x+=Math.cos(h.dir)*sp*dt; h.z+=Math.sin(h.dir)*sp*dt;
    const xl=xlim(h.z);
    if(h.x>xl){h.x=xl;h.dir=PI-h.dir;h.wdir=h.dir;} else if(h.x<-xl){h.x=-xl;h.dir=PI-h.dir;h.wdir=h.dir;}
    if(h.z<ZMIN){h.z=ZMIN;h.dir=-h.dir;h.wdir=h.dir;} else if(h.z>ZMAX-.07){h.z=ZMAX-.07;h.dir=-h.dir;h.wdir=h.dir;}
    h.moving=sp>.01; if(h.moving)h.phase+=dt*(9+sp*42);
    const c=Math.cos(h.dir); if(Math.abs(c)>.2)h.face=c>0?1:-1;
  }
  for(let i=0;i<hams.length;i++){ const a=hams[i]; if(a.state==='ritual')continue;
    for(let j=i+1;j<hams.length;j++){ const b=hams[j]; if(b.state==='ritual'||a.partner===b)continue;
      const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz),m=.05*(a.size+b.size); if(d<m&&d>1e-4){const p=(m-d)/d*.5;a.x-=dx*p;a.z-=dz*p;b.x+=dx*p;b.z+=dz*p;} } }
}

/* ---------- the snacks: what hamsters eat, with arms and faces ---------- */
const KINDS={lettuce:['#9bd45f','#5fa63a'],spinach:['#3a8f45','#1f5c2c'],broccoli:['#3f9a46','#b9d98a'],carrot:['#f08a2c','#4fa83d'],cucumber:['#3f8f3c','#a8d58a'],apple:['#d63a32','#6b3a1c'],
  banana:['#f2d13c','#8a6a1c'],strawberry:['#e23a4a','#3f9a46'],egg:['#f7f2e6','#f2b632'],chicken:['#c98a4a','#f3ead8'],mealworm:['#d9a860','#a8743a']}, KIND_NAMES=Object.keys(KINDS);
/* arm height, half width, face height, sideways offset */
const KFACE={lettuce:[-.36,.25,-.46,0],spinach:[-.4,.24,-.5,0],broccoli:[-.24,.12,-.5,0],carrot:[-.46,.15,-.58,0],cucumber:[-.4,.19,-.52,0],apple:[-.34,.29,-.4,0],banana:[-.42,.13,-.52,-.1],strawberry:[-.42,.24,-.5,0],egg:[-.36,.24,-.5,0],chicken:[-.32,.26,-.4,0],mealworm:[-.16,.1,-.24,.24]};
function drawCritter(c,h,ns){ if(h.kind)drawFood(c,h,ns); else drawHamster(c,h,ns); }
function drawFood(c,h,noShadow){
  const p=h.scr||proj(h.x,h.z), e=h.pop<1?1-Math.pow(1-h.pop,3):1, u=G.unit*p.s*h.size*e; if(u<1)return;
  const k=h.kind, [m,a]=KINDS[k], [ay,hw,fy,xo]=KFACE[k], panic=h.state==='panic', love=h.state==='ritual', worm=k==='mealworm', L='#2a1d12';
  const bob=h.moving?Math.abs(Math.sin(h.phase))*.05:Math.sin(h.age*3)*.01, hop=(h.hop||0)*.16;
  if(!noShadow){ c.fillStyle='rgba(0,0,0,.42)'; c.beginPath(); c.ellipse(p.x,p.y,.4*u*(1-(h.hop||0)*.2),.16*u*clamp(squash(p.s)*1.3,.4,1),0,0,TAU); c.fill(); }
  c.save(); c.translate(p.x,p.y-(bob+hop)*u); c.scale(h.face*u,u); c.lineCap='round'; c.lineJoin='round';
  const el=(x,y,rx,ry,r=0)=>{c.beginPath();c.ellipse(x,y,rx,ry,r,0,TAU);c.fill();};
  const ln=(x0,y0,x1,y1)=>{c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.stroke();};
  /* legs */
  c.strokeStyle=L; c.fillStyle=L; c.lineWidth=.04;
  if(!worm)for(const sd of [-1,1]){ const ph=h.phase+(sd>0?0:PI), sw=h.moving?Math.sin(ph)*.09:0, up=h.moving?Math.max(0,Math.cos(ph))*.05:0; ln(xo+sd*.09,-.14,xo+sd*.09+sw,-.02-up+bob); el(xo+sd*.09+sw+.03,-.015-up+bob,.05,.025); }
  /* body */
  switch(k){
    case 'lettuce': c.fillStyle=a; for(let i=0;i<8;i++){const g=i/8*TAU;el(Math.cos(g)*.25,-.42+Math.sin(g)*.34,.09,.09);} c.fillStyle=m; el(0,-.42,.26,.36);
      c.strokeStyle='#dff2b8'; c.lineWidth=.05; ln(0,-.72,0,-.14); c.lineWidth=.02; for(const s of [-1,1]){ln(0,-.56,s*.14,-.66);ln(0,-.3,s*.15,-.38);} break;
    case 'spinach': c.fillStyle=m; c.beginPath(); c.moveTo(0,-.84); c.bezierCurveTo(.4,-.6,.3,-.14,0,-.12); c.bezierCurveTo(-.3,-.14,-.4,-.6,0,-.84); c.fill();
      c.strokeStyle=a; c.lineWidth=.03; ln(0,-.78,0,-.06); c.lineWidth=.018; for(const s of [-1,1]){ln(0,-.62,s*.15,-.7);ln(0,-.32,s*.16,-.4);} break;
    case 'broccoli': c.fillStyle=a; el(0,-.24,.12,.2); c.fillStyle=m; el(-.18,-.5,.17,.16); el(.18,-.5,.17,.16); el(0,-.64,.2,.18); el(0,-.46,.18,.15);
      c.fillStyle='rgba(20,70,30,.35)'; for(const [x,y] of [[-.22,-.56],[.2,-.58],[0,-.72],[.1,-.66],[-.1,-.7]])el(x,y,.03,.03); break;
    case 'carrot': c.fillStyle=a; el(-.08,-.84,.05,.12,-.4); el(0,-.88,.05,.13); el(.08,-.84,.05,.12,.4);
      c.fillStyle=m; c.beginPath(); c.moveTo(-.2,-.72); c.quadraticCurveTo(0,-.82,.2,-.72); c.lineTo(.03,-.1); c.quadraticCurveTo(0,-.05,-.03,-.1); c.closePath(); c.fill();
      c.strokeStyle='#c96a1a'; c.lineWidth=.02; ln(-.14,-.4,-.05,-.4); ln(.04,-.28,.1,-.28); ln(-.02,-.18,.05,-.18); break;
    case 'cucumber': c.fillStyle=m; el(0,-.44,.19,.38); c.strokeStyle='rgba(168,213,138,.6)'; c.lineWidth=.025; ln(-.08,-.74,-.08,-.14); ln(.08,-.74,.08,-.14); break;
    case 'apple': c.fillStyle=m; el(0,-.36,.3,.29); c.fillStyle='rgba(255,255,255,.3)'; el(-.14,-.5,.06,.1,.5); c.strokeStyle=a; c.lineWidth=.04; ln(0,-.62,.04,-.76); c.fillStyle='#4fa83d'; el(.13,-.74,.09,.045,-.5); break;
    case 'banana': c.fillStyle=m; c.beginPath(); c.moveTo(-.02,-.84); c.quadraticCurveTo(-.4,-.46,-.06,-.08); c.quadraticCurveTo(.1,-.02,.16,-.12); c.quadraticCurveTo(-.1,-.44,.08,-.8); c.closePath(); c.fill();
      c.fillStyle=a; el(.03,-.83,.055,.04); el(.11,-.07,.05,.035); break;
    case 'strawberry': c.fillStyle=m; c.beginPath(); c.moveTo(-.26,-.6); c.quadraticCurveTo(0,-.8,.26,-.6); c.quadraticCurveTo(.3,-.3,0,-.06); c.quadraticCurveTo(-.3,-.3,-.26,-.6); c.fill();
      c.fillStyle='#f6e27a'; for(const [x,y] of [[-.16,-.36],[.16,-.34],[0,-.22],[-.08,-.28],[.1,-.2],[-.18,-.56],[.19,-.54]])el(x,y,.018,.025);
      c.fillStyle=a; el(-.1,-.72,.1,.04,.4); el(.1,-.72,.1,.04,-.4); el(0,-.76,.05,.08); break;
    case 'egg': c.fillStyle=m; el(0,-.4,.25,.34); c.fillStyle='rgba(150,130,100,.22)'; el(.09,-.3,.14,.22); c.fillStyle=a; el(0,-.2,.1,.085); break;
    case 'chicken': c.fillStyle=a; c.fillRect(-.05,-.78,.1,.3); el(-.07,-.8,.07,.065); el(.07,-.8,.07,.065); c.fillStyle=m; el(0,-.34,.27,.27); c.fillStyle='rgba(120,70,30,.35)'; el(.1,-.26,.14,.16); break;
    case 'mealworm': for(let i=0;i<5;i++){ c.fillStyle=i%2&&i<4?a:m; el(-.3+i*.14,-.2+Math.sin(h.phase*.6+i*.9)*.03,.12,.13); } break;
  }
  /* arms */
  c.strokeStyle=L; c.fillStyle=L; c.lineWidth=.04;
  for(const sd of [-1,1]){ const g=panic?-1.15+Math.sin(h.age*18+sd)*.35:h.moving?1+Math.sin(h.phase+(sd>0?PI:0))*.7:1.1, x0=xo+sd*hw, x1=x0+sd*Math.cos(g)*.2, y1=ay+Math.sin(g)*.2; ln(x0,ay,x1,y1); el(x1,y1,.035,.035); }
  /* face */
  const fx=xo+.04; c.fillStyle='#fff'; c.strokeStyle=L; c.lineWidth=.012;
  for(const ex of [fx-.075,fx+.085]){ c.beginPath(); c.ellipse(ex,fy,.062,.07,0,0,TAU); c.fill(); c.stroke(); }
  c.fillStyle=L; el(fx-.058,fy+.006,.03,.036); el(fx+.102,fy+.006,.03,.036);
  if(panic)el(fx+.01,fy+.15,.04,.05); else { c.lineWidth=.025; c.beginPath(); c.arc(fx+.01,fy+.09,.06,.15*PI,.85*PI); c.stroke(); }
  if(love){ c.fillStyle='rgba(255,107,138,.6)'; el(fx-.14,fy+.1,.04,.028); el(fx+.15,fy+.1,.04,.028); }
  c.restore();
}

/* ---------- Squeektoshi's wheel: the hamster powers the bulb ----------
   The original also read a live wheel over the network. This remix makes no requests: the wheel runs and rests by itself. */
const wheel={act:.7,status:'ACTIVE',speed:.8,ang:0,simT:18,simRun:true,run:true,txt:'',ham:null};
function updateWheel(dt){
  wheel.simT-=dt; if(wheel.simT<=0){wheel.simRun=!wheel.simRun;wheel.simT=wheel.simRun?rand(16,30):rand(7,13);}
    wheel.status=wheel.simRun?'ACTIVE':'IDLE'; wheel.speed+=((wheel.simRun?.75+.3*Math.sin(T*.5):0)-wheel.speed)*Math.min(1,dt*1.5);
  const run=wheel.status==='ACTIVE'&&wheel.speed>.03; wheel.run=run;
  wheel.act+=((run?clamp(.45+wheel.speed/1.3*.55):0)-wheel.act)*Math.min(1,dt*.9);
  wheel.ang+=dt*wheel.speed*9;
  if(!wheel.ham){ wheel.ham=newHam(0,0,1,FURS[0],null); wheel.ham.face=1; wheel.ham.dir=0; }
  wheel.ham.moving=run; wheel.ham.age+=dt; if(run)wheel.ham.phase+=dt*(8+wheel.speed*14);
}
function drawWheel(c){
  if(!wheel.ham)return; const R=B.wr, x=B.ax, y=B.wy, top=y-R-10;
  c.lineCap='round'; c.strokeStyle='#1a1714'; c.lineWidth=Math.max(2,R*.08); c.beginPath(); c.moveTo(x-R*.75,top); c.lineTo(x,y); c.lineTo(x+R*.75,top); c.stroke();
  c.fillStyle='rgba(70,82,84,.35)'; c.beginPath(); c.arc(x,y,R,0,TAU); c.fill();
  const h=wheel.ham; h.scr={x:x+(wheel.run?R*.12:0),y:y+R*.84,s:R*1.05/G.unit}; drawHamster(c,h,true);
  c.strokeStyle='rgba(170,186,184,.75)'; c.lineWidth=Math.max(1,R*.035); c.beginPath(); for(let i=0;i<6;i++){ const g=wheel.ang+i*TAU/6; c.moveTo(x,y); c.lineTo(x+Math.cos(g)*R,y+Math.sin(g)*R); } c.stroke();
  c.strokeStyle='#a9b8b6'; c.lineWidth=R*.1; c.beginPath(); c.arc(x,y,R,0,TAU); c.stroke();
  c.fillStyle='#2a2826'; c.beginPath(); c.arc(x,y,R*.12,0,TAU); c.fill();
  c.fillStyle='#3a2a1a'; c.fillRect(x-R*.22,y+R+3,R*.44,10); c.fillStyle='#b87333'; c.fillRect(x-R*.14,y+R+6,R*.28,3);
}
function drawWheelFx(c){
  if(wheel.run||!wheel.ham||Lr<=0)return;
  for(let i=0;i<3;i++){ const t=(T*.45+i/3)%1; c.fillStyle=`rgba(233,226,210,${(1-t)*.7*Lr})`; c.font=`600 ${10+t*9}px 'IBM Plex Mono',monospace`; c.fillText('z',B.ax+B.wr*.35+t*20,B.wy-t*B.wr); }
}

function drawHamster(c,h,noShadow){
  const p=h.scr||proj(h.x,h.z), e=h.pop<1?1-Math.pow(1-h.pop,3):1, u=G.unit*p.s*h.size*e; if(u<1)return;
  const f=h.face, fs=.76+.24*Math.abs(Math.cos(h.dir));
  const bob=h.moving?Math.abs(Math.sin(h.phase))*.04*u:Math.sin(h.age*3)*.008*u, hop=(h.hop||0)*.16*u, F=h.fur;
  if(!noShadow){ c.fillStyle='rgba(0,0,0,.42)'; c.beginPath(); c.ellipse(p.x,p.y,.58*u*fs*(1-(h.hop||0)*.2),.2*u*clamp(squash(p.s)*1.3,.4,1),0,0,TAU); c.fill(); }
  c.save(); c.translate(p.x,p.y-bob-hop); c.scale(f,1);
  /* feet */
  c.fillStyle='#eaa9a2';
  for(let i=0;i<4;i++){ const bx=[-.3,-.16,.18,.32][i]*fs*u, sw=h.moving?Math.sin(h.phase+i*1.7)*.07*u:0, up=h.moving?Math.max(0,Math.cos(h.phase+i*1.7))*.04*u:0;
    c.beginPath(); c.ellipse(bx+sw,-.02*u-up+bob,.075*u,.036*u,0,0,TAU); c.fill(); }
  /* tail nub */
  c.fillStyle='#e8a39c'; c.beginPath(); c.ellipse(-.5*u*fs,-.2*u,.07*u,.045*u,-.4,0,TAU); c.fill();
  /* body */
  let g=c.createLinearGradient(0,-.64*u,0,0); g.addColorStop(0,F.top); g.addColorStop(.5,F.mid); g.addColorStop(1,F.low);
  c.fillStyle=g; c.beginPath(); c.ellipse(-.05*u*fs,-.31*u,.5*u*fs,.31*u,0,0,TAU); c.fill();
  if(F.band){ c.save(); c.beginPath(); c.ellipse(-.05*u*fs,-.31*u,.5*u*fs,.31*u,0,0,TAU); c.clip(); c.fillStyle='rgba(250,244,232,.92)'; c.fillRect(-.16*u*fs,-.7*u,.2*u*fs,.7*u); c.restore(); }
  if(F.stripe){ c.fillStyle=F.stripe; c.beginPath(); c.ellipse(-.08*u*fs,-.565*u,.3*u*fs,.045*u,0,0,TAU); c.fill(); }
  c.globalAlpha=.9; c.fillStyle=F.belly; c.beginPath(); c.ellipse(.02*u*fs,-.115*u,.36*u*fs,.1*u,0,0,TAU); c.fill(); c.globalAlpha=1;
  /* fur sheen */
  c.fillStyle='rgba(255,255,255,.14)'; c.beginPath(); c.ellipse(-.1*u*fs,-.5*u,.26*u*fs,.07*u,-.08,0,TAU); c.fill();
  /* head */
  const hr=.235*u*(1+(1-h.size)*.3), hx=.36*u*fs, hy=-.37*u;
  c.fillStyle=F.low; c.beginPath(); c.arc(hx-.12*u,hy-hr*.82,.085*u,0,TAU); c.fill();
  g=c.createRadialGradient(hx-hr*.2,hy-hr*.4,hr*.1,hx,hy,hr); g.addColorStop(0,F.top); g.addColorStop(1,F.mid);
  c.fillStyle=g; c.beginPath(); c.arc(hx,hy,hr,0,TAU); c.fill();
  c.fillStyle=F.belly; c.beginPath(); c.ellipse(hx+.07*u,hy+hr*.42,.15*u,.1*u,0,0,TAU); c.fill();
  c.fillStyle=F.mid; c.beginPath(); c.arc(hx,hy-hr*.9,.095*u,0,TAU); c.fill();
  c.fillStyle='#d98884'; c.beginPath(); c.arc(hx+.005*u,hy-hr*.88,.055*u,0,TAU); c.fill();
  c.fillStyle='#0b0908'; c.beginPath(); c.arc(hx+hr*.42,hy-hr*.16,.045*u,0,TAU); c.fill();
  c.fillStyle='rgba(255,255,255,.9)'; c.beginPath(); c.arc(hx+hr*.47,hy-hr*.23,.015*u,0,TAU); c.fill();
  c.fillStyle='#e58f93'; c.beginPath(); c.arc(hx+hr*.97,hy+hr*.12,.03*u,0,TAU); c.fill();
  if(u>22){ c.strokeStyle='rgba(255,255,255,.4)'; c.lineWidth=Math.max(.6,u*.008); c.beginPath();
    for(const a of [-.35,0,.35]){c.moveTo(hx+hr*.8,hy+hr*.25);c.lineTo(hx+hr*.8+Math.cos(a)*.22*u,hy+hr*.25+Math.sin(a)*.22*u);} c.stroke(); }
  c.restore();
}

/* ---------- the round: coins, tasks and the arcade's hooks ----------
   One level is one round. The arcade may put window.PlayToEarn on the page; the game only reports to it. A round holds
   COINS coins (25 on the floor, 6 at each of the boss's two phase breaks, 13 when the boss falls) and ten tasks, each
   once, so nothing pays for waiting. */
const COIN_ARCS=5, COIN_ARC=5, COIN_BREAK=6, COIN_WIN=13, COINS=COIN_ARCS*COIN_ARC+2*COIN_BREAK+COIN_WIN, SPOILS=8;
const TASKS=[
  {id:'floor',name:'Clear the floor'},
  {id:'streak',name:'Hit 6 in a row'},
  {id:'dance',name:'Stop a dance'},
  {id:'moth',name:'Hit the blue butterfly'},
  {id:'few',name:'Let 3 or fewer be born'},
  {id:'jar',name:'Shoot a jar before it lands'},
  {id:'slam',name:'Dodge a slam'},
  {id:'pin',name:'Hit the gold tie pin 3 times'},
  {id:'boss',name:'Beat the boss'},
  {id:'lens',name:'Beat the boss with 3 lenses'}
];
const LENSES=3, done=new Set(), prev={x:0,y:0}, keys={x:0,y:0};
let inRound=false, stage='floor', coins=[], coinN=0, coinSeq=0, coinT=0, spoilT=0, streak=0, pins=0, lens=LENSES, boss=null, splat=0, toastQ=[], toastT=0, endWhy='', hudKey='';

function startRound(){ if(inRound)endRound(); inRound=true; window.PlayToEarn?.start(); }
function endRound(){ if(!inRound)return; inRound=false; window.PlayToEarn?.end(); }
function doTask(id){
  if(!inRound||state!=='play'||done.has(id))return;
  done.add(id); window.PlayToEarn?.task(); sfx.task();
  toastQ.push('Task done: '+TASKS.find(t=>t.id===id).name);
}
function updateToast(dt){
  if(toastT>0){ toastT-=dt; if(toastT<=0)$('toast').classList.remove('show'); return; }
  if(toastQ.length){ $('toast').textContent=toastQ.shift(); $('toast').classList.add('show'); toastT=toastQ.length?1.3:2.2; }
}

const coinR=s=>Math.max(9,G.unit*.24*s);
function addCoin(x,z,from,delay=0){ z=clamp(z,ZMIN+.03,ZMAX-.12); const xl=xlim(z)-.03; coins.push({x:clamp(x,-xl,xl),z,ph:rand(0,TAU),from:from||null,t:from?-delay:1}); }
/* five short arcs, one per strip of the floor, at mixed depths */
function layCoins(){
  coins=[]; const zs=[.28,.5,.72,.94,1.16].sort(()=>Math.random()-.5);
  for(let i=0;i<COIN_ARCS;i++){ const z=zs[i]+rand(-.06,.06), xl=xlim(z)-.03, step=clamp(coinR(sc(z))*2.5/(G.hw*sc(z)),.075,xl*.4), cx=(i-2)/2*(xl-step*2), bend=rand(-.09,.09);
    for(let j=0;j<COIN_ARC;j++){ const o=j-2; addCoin(cx+o*step,z+bend*(1-o*o/4)); } }
}
function spillCoins(n,x,z){ for(let i=0;i<n;i++){ const a=i/n*TAU+.4, r=n>8&&i%2?.34:.2; addCoin(x+Math.cos(a)*r*1.5,z+Math.sin(a)*r,{x,z},i*.03); } }
function coinPos(q){
  if(q.t>=1){ const p=proj(q.x,q.z), r=coinR(p.s); return {x:p.x,y:p.y-r*1.25-(reduce?0:Math.sin(T*3+q.ph)*r*.2),r,s:p.s,fy:p.y}; }
  const k=clamp(q.t), p=proj(lerp(q.from.x,q.x,k),lerp(q.from.z,q.z,k)), r=coinR(p.s); return {x:p.x,y:p.y-r*1.25-Math.sin(k*PI)*G.unit*2.2*p.s,r,s:p.s,fy:p.y};
}
/* The scope's centre picks coins up. The test uses the whole path since the last frame, so a fast sweep counts. */
function updateCoins(dt){
  coinT-=dt; if(coinT<=0)coinSeq=0;
  const x0=prev.x,y0=prev.y,dx=aim.x-x0,dy=aim.y-y0,L=dx*dx+dy*dy; prev.x=aim.x; prev.y=aim.y;
  for(let i=coins.length-1;i>=0;i--){ const q=coins[i]; if(q.t<1){ q.t=Math.min(1,q.t+dt*1.7); continue; }
    if(state!=='play'||scopeIn<.6)continue;
    const p=coinPos(q), t=L?clamp(((p.x-x0)*dx+(p.y-y0)*dy)/L):0;
    if(Math.hypot(x0+dx*t-p.x,y0+dy*t-p.y)>p.r+9)continue;
    coins.splice(i,1); coinN++; window.PlayToEarn?.coin(); sfx.coin(coinSeq++); coinT=1.2;
    for(let n=0;n<9;n++){ const a=rand(0,TAU),v=rand(30,150); parts.push({type:'glint',x:p.x,y:p.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,g:60,life:0,max:rand(.3,.6),size:rand(1.2,2.6),col:'255,214,110',drag:3}); }
    parts.push({type:'text',txt:'+1',col:'255,224,140',x:p.x,y:p.y-p.r*1.6,vx:0,vy:-46,g:0,life:0,max:.7,size:14});
  }
}
/* back: only the coins the boss stands in front of, drawn before the boss */
function drawCoins(c,back){
  for(const q of coins){ if(q.t<0||back!==(!!boss&&q.z>boss.z))continue; const p=coinPos(q), r=p.r, w=reduce?1:.35+.65*Math.abs(Math.cos(T*2.1+q.ph)), v=.35+.65*Lr;
    c.globalAlpha=v; c.fillStyle='rgba(0,0,0,.4)'; c.beginPath(); c.ellipse(p.x,p.fy,r*.8,r*.25,0,0,TAU); c.fill();
    c.save(); c.translate(p.x,p.y); c.scale(w,1);
    c.fillStyle='#7a4a0c'; c.beginPath(); c.arc(1.5,0,r,0,TAU); c.fill();
    c.fillStyle='#ffc93c'; c.beginPath(); c.arc(0,0,r,0,TAU); c.fill();
    c.fillStyle='#ffe694'; c.beginPath(); c.arc(0,0,r*.74,0,TAU); c.fill();
    c.strokeStyle='#a5670f'; c.lineWidth=Math.max(1.2,r*.14); c.beginPath(); c.arc(0,0,r*.36,0,TAU);
    for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){ c.moveTo(a*r*.2,b*r*.2); c.lineTo(a*r*.6,b*r*.6); } c.stroke();
    c.restore(); }
  c.globalAlpha=1;
}

/* ---------- the bossman ----------
   When the floor is clear the level's boss drops in. The boss hides behind a tray and has two attacks, each with one
   answer. The throw: a jar goes up, a ring closes on it, then it flies at the scope; shoot the jar. The slam: a red lane
   opens where the scope is and fills from the top, then the boss lands in it; move the scope out. After an attack the
   tray drops and shots count. An attack that lands breaks one of three lenses. Health has three parts; one opening can
   end only one part, so every fight shows both attacks. */
const BOSSES={
  boiler:{kind:'gouda',name:'Grand Gouda',hp:18,goo:'246,196,69',tie:'#23365e'},
  xmas:{kind:'plum',name:'Baron Plum',hp:20,goo:'247,236,206',tie:'#1f7a48'},
  'football-stadium-4f5d':{kind:'pretzel',name:'Coach Pretzel',hp:22,goo:'226,176,32',tie:'#1c4fd8'},
  'bangkok-chaos-1907':{kind:'bao',name:'Captain Bao',hp:22,goo:'226,84,48',tie:'#7a2a6a'}
};
/* seconds of warning by boss phase; the first time an attack comes it warns FIRST_WARN longer */
const WARN={throw:[1.5,1.3,1.15],slam:[1.9,1.7,1.5]}, FLIGHT=[1.7,1.5,1.35], FIRST_WARN=.7, OPEN_GOOD=3.1, OPEN_HIT=2.2;
function startBoss(){
  const def=BOSSES[LV.id||LV.theme]||BOSSES.boiler;
  stage='boss'; bfly=null; streak=0;
  boss={def,hp:def.hp,max:def.hp,phase:1,st:'enter',t:0,x:0,z:.72,y:3.4,tx:0,wait:.9,tray:1,age:0,hurt:0,squash:0,landed:false,moving:false,jars:[],toThrow:0,warn:1,lane:null,slams:0,last:'slam',n:0,twice:false,seen:{throw:false,slam:false},hitByThis:false,openFor:0};
  showCue(def.name,'Read the attack, then shoot when the tray drops.'); sfx.warnSlam();
}
function bossSet(st){ boss.st=st; boss.t=0; if(st==='strut'){ boss.tx=rand(-.5,.5); boss.wait=[1.1,.9,.75][boss.phase-1]; } }
/* throw, slam, then mostly in turn: the same attack never comes three times running */
function bossAttack(){
  const b=boss, kind=b.n>1&&!b.twice&&Math.random()<.3?b.last:b.last==='slam'?'throw':'slam';
  b.twice=kind===b.last; b.last=kind; b.n++; b.hitByThis=false;
  const extra=b.seen[kind]?0:FIRST_WARN; b.seen[kind]=true;
  if(kind==='throw'){ b.toThrow=b.phase>1?2:1; b.warn=WARN.throw[b.phase-1]+extra; bossSet('throw'); sfx.warnThrow(); }
  else { b.slams=b.phase>2?2:1; openLane(WARN.slam[b.phase-1]+extra); }
}
function openLane(warn){ const b=boss, w=clamp(W*.34,130,430); b.warn=warn; b.lane={x:clamp(aim.x,w*.35,W-w*.35),w}; bossSet('slam'); sfx.warnSlam(); }
const inLane=()=>!!boss&&!!boss.lane&&Math.abs(aim.x-boss.lane.x)<boss.lane.w/2;
function bossOpen(){ boss.openFor=boss.hitByThis?OPEN_HIT:OPEN_GOOD; bossSet('open'); sfx.open(); }
function bossBox(){ const b=boss, p=proj(b.x,b.z), u=Math.max(G.unit*4.4*p.s,Math.min(W,H)*.32); return {x:p.x,y:p.y-b.y*u,fy:p.y,u}; }
const handPos=q=>({x:q.x+q.u*.5,y:q.y-q.u*1.02,r:Math.max(12,q.u*.12)});
function jarPos(j){ const k=clamp(j.t/j.max), e=k*k*.65+k*.35; return {x:lerp(j.x0,j.x1,e),y:lerp(j.y0,j.y1,e)-Math.sin(k*PI)*H*.1,r:lerp(j.r0,Math.min(W,H)*.1,e),k}; }
function throwJar(){
  const b=boss, h=handPos(bossBox()), side=aim.x<W/2?1:-1;
  b.jars.push({x0:h.x,y0:h.y,r0:h.r,x1:clamp(aim.x+side*W*rand(.12,.26),W*.16,W*.84),y1:H*rand(.5,.68),t:0,max:FLIGHT[b.phase-1],rot:rand(0,TAU)}); sfx.whoosh();
}
function popJar(x,y,r){
  const b=boss, col=b.def.goo; sfx.glass(); doTask('jar');
  for(let i=0;i<26;i++){ const a=rand(0,TAU),v=rand(60,320); parts.push({type:'glint',x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-60,g:420,life:0,max:rand(.4,.9),size:rand(2,5),col:i%3?col:'225,240,245',drag:1.5}); }
  parts.push({type:'text',txt:'Stopped',col:'233,226,210',x,y:y-r-6,vx:0,vy:-40,g:0,life:0,max:.9,size:16});
}
function loseLens(goo){
  if(state!=='play')return;
  lens--; boss.hitByThis=true; sfx.crack(); if(goo)splat=2.4; flash=.6; if(!reduce){shake=9;rec.vx+=rand(-500,500);rec.vy-=420;}
  if(lens<=0){ endWhy='lens'; finish(false); }
}
function bossLand(){
  const b=boss, q=bossBox(); b.squash=1; sfx.slam(); if(!reduce)shake=8; bulbVel+=rand(-1,1)*1.4;
  dust(q.x-q.u*.4,q.fy,9,1.3); dust(q.x+q.u*.4,q.fy,9,1.3); ripples.push({x:b.x,z:b.z,t:0,max:.7,r:.4});
}
function updateBoss(dt){
  const b=boss; splat=Math.max(0,splat-dt); if(!b)return;
  b.age+=dt; b.hurt=Math.max(0,b.hurt-dt*6); b.squash=Math.max(0,b.squash-dt*3.4);
  b.tray+=((b.st==='open'||b.st==='dead'?0:1)-b.tray)*(1-Math.exp(-dt*16));
  if(state!=='play'){ b.moving=false; b.y=Math.max(0,b.y-dt*9); b.lane=null; b.jars=[]; return; }
  b.t+=dt;
  if(b.st==='enter'){ const k=clamp((b.t-.8)/.5); b.y=(1-k*k)*3.4; if(k>=1&&!b.landed){b.landed=true;bossLand();} if(b.t>2.4)bossSet('strut'); }
  else if(b.st==='strut'){ const dx=b.tx-b.x; b.moving=Math.abs(dx)>.02; b.x+=clamp(dx,-.6*dt,.6*dt); if(b.t>=b.wait){b.moving=false;bossAttack();} }
  else if(b.st==='throw'){ if(b.t>=b.warn){ throwJar(); jarGone(); } }
  else if(b.st==='watch'){ if(!b.jars.length)bossOpen(); }
  else if(b.st==='slam'){
    const k=b.t/b.warn; if(k>.55){ b.z=.6; b.x=clamp((b.lane.x-G.cx)/(G.hw*sc(b.z)),-xlim(b.z),xlim(b.z)); }
    b.y=k<.2?0:k<.55?smooth((k-.2)/.35)*3.4:k<.9?3.4:3.4*(1-((k-.9)/.1)**2);
    if(k>=1){ b.y=0; const hit=inLane(); b.lane=null; bossLand(); b.slams--;
      if(hit)loseLens(false); else { doTask('slam'); parts.push({type:'text',txt:'Dodged',col:'233,226,210',x:aim.x,y:aim.y-G.scopeR-14,vx:0,vy:-30,g:0,life:0,max:.9,size:16}); }
      if(state!=='play')return;
      if(b.slams>0)openLane(WARN.slam[b.phase-1]*.9); else bossOpen(); }
  }
  else if(b.st==='open'){ if(b.t>=b.openFor)bossSet('strut'); }
  else if(b.st==='dead'&&b.t>=1.1){ boss=null; stage='spoils'; spoilT=SPOILS; if(coins.length)showCue('Boss down','Sweep up the last coins.'); return; }
  for(let i=b.jars.length-1;i>=0;i--){ const j=b.jars[i]; j.t+=dt; if(j.t>=j.max){ b.jars.splice(i,1); loseLens(true); if(state!=='play')return; } }
}
/* the hand is empty: raise the next jar, or wait for the ones in the air */
function jarGone(){ const b=boss; b.toThrow--; if(b.toThrow>0){ b.warn=WARN.throw[b.phase-1]*.65; bossSet('throw'); sfx.warnThrow(); } else bossSet('watch'); }
/* returns 'hit', 'block' or '' */
function shootBoss(ax,ay){
  const b=boss; if(!b||b.st==='dead')return '';
  const wr=clamp(WP.radius,1,1.6);
  for(let i=b.jars.length-1;i>=0;i--){ const p=jarPos(b.jars[i]); if(Math.hypot(ax-p.x,ay-p.y)<=Math.max(30,p.r*1.35)*wr){ b.jars.splice(i,1); popJar(p.x,p.y,p.r); return 'hit'; } }
  const q=bossBox();
  if(b.st==='throw'&&b.t>.25){ const h=handPos(q); if(Math.hypot(ax-h.x,ay-h.y)<=Math.max(24,h.r*1.5)*wr){ popJar(h.x,h.y,h.r); jarGone(); return 'hit'; } }
  const dx=(ax-q.x)/(q.u*.45+4), dy=(ay-(q.y-q.u*.52))/(q.u*.54+4); if(dx*dx+dy*dy>1)return '';
  if(b.st!=='open'){
    sfx.clang(); for(let i=0;i<7;i++)parts.push({type:'spark',x:ax,y:ay,vx:rand(-280,280),vy:-rand(60,340),g:900,life:0,max:rand(.12,.3)});
    parts.push({type:'text',txt:'Blocked',col:'200,214,214',x:ax,y:ay-18,vx:0,vy:-36,g:0,life:0,max:.6,size:14}); return 'block';
  }
  const pin=Math.hypot(ax-q.x,ay-(q.y-q.u*.31))<=Math.max(11,q.u*.075)*wr, dmg=Math.max(.25,rate()/RELOAD)/WP.pellets*(pin?1.6:1);
  if(pin&&++pins>=3)doTask('pin');
  b.hp-=dmg; b.hurt=1; sfx.bossHit(pin);
  for(let i=0;i<8;i++)parts.push({type:'fur',col:`rgb(${b.def.goo})`,x:ax,y:ay,vx:rand(-180,180),vy:rand(-240,20),g:420,life:0,max:rand(.35,.8),size:rand(2,5),rot:rand(0,TAU),spin:rand(-8,8),drag:2});
  if(pin)parts.push({type:'text',txt:'Tie pin!',col:'255,224,140',x:ax,y:ay-20,vx:0,vy:-44,g:0,life:0,max:.7,size:16});
  const edge=b.max*(3-b.phase)/3;
  if(b.hp<=edge+1e-6){ b.hp=Math.max(0,edge);
    if(b.phase<3){ b.phase++; spillCoins(COIN_BREAK,b.x,b.z); sfx.chime(); b.squash=1; bossSet('strut'); b.wait=1.5; }
    else bossDown(); }
  return 'hit';
}
function bossDown(){
  const b=boss, q=bossBox(); bossSet('dead'); doTask('boss'); if(lens===LENSES)doTask('lens'); sfx.sting(true);
  spillCoins(COIN_WIN,b.x,b.z);
  for(let i=0;i<60;i++){ const a=rand(0,TAU),v=rand(60,420); parts.push({type:'glint',x:q.x,y:q.y-q.u*.5,vx:Math.cos(a)*v,vy:Math.sin(a)*v-120,g:420,life:0,max:rand(.6,1.5),size:rand(2,5),col:i%3?b.def.goo:'255,240,190',drag:1.4}); }
}

/* ---------- drawing the boss: everything in units of the boss's height, feet at 0,0 ---------- */
function drawBoss(c){
  const b=boss; if(!b)return; const q=bossBox(), u=q.u, dead=b.st==='dead'?clamp(b.t/1.1):0, open=b.st==='open'||dead>0;
  c.fillStyle='rgba(0,0,0,.5)'; const sh=clamp(1-b.y*.22,.25,1)*(1-dead); c.beginPath(); c.ellipse(q.x,q.fy,u*.46*sh,u*.09*sh,0,0,TAU); c.fill();
  if(dead>=1)return;
  const crouch=b.st==='slam'&&b.t/b.warn<.2?b.t/b.warn/.2:0, sq=Math.sin(b.squash*PI)*.14+crouch*.16, bob=b.moving?Math.abs(Math.sin(b.age*9))*.03:Math.sin(b.age*2.4)*.008;
  c.save(); c.translate(q.x+(b.hurt>0&&!reduce?Math.sin(b.age*70)*u*.012*b.hurt:0),q.y-bob*u); c.rotate(dead*1.1); c.scale(u*(1+sq)*(1-dead*.8),u*(1-sq)*(1-dead*.8)); c.lineCap='round'; c.lineJoin='round';
  const el=(x,y,rx,ry,r=0)=>{c.beginPath();c.ellipse(x,y,rx,ry,r,0,TAU);c.fill();}, ln=(...p)=>{c.beginPath();c.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.stroke();}, INK='#20150d';
  /* legs and shoes */
  c.strokeStyle=INK; c.lineWidth=.06; for(const s of [-1,1]){ const st=b.moving?Math.sin(b.age*9+(s>0?PI:0))*.05:0; ln(s*.15,-.2,s*.17+st,-.03); c.fillStyle=INK; el(s*.2+st,-.025,.095,.045); }
  /* the throwing arm goes behind the body, the other one holds the tray */
  const up=b.st==='throw'?smooth(b.t/.22):0; c.lineWidth=.06; ln(.36,-.52,lerp(.5,.52,up),lerp(-.36,-.76,up),lerp(.4,.5,up),lerp(-.2,-.96,up));
  const K=b.def.kind;
  if(K==='gouda'){
    c.fillStyle='#a92f20'; el(0,-.53,.43,.43); c.fillStyle='#d14a33'; el(-.02,-.55,.4,.4); c.fillStyle='#f6c445'; el(0,-.53,.35,.35);
    c.fillStyle='#d9a02c'; for(const [x,y,r] of [[-.24,-.68,.05],[.25,-.42,.055],[-.2,-.3,.045],[.2,-.77,.035],[-.27,-.48,.03]])el(x,y,r,r*.9);
    c.fillStyle=INK; c.beginPath(); c.ellipse(0,-.93,.2,.17,0,PI,TAU); c.fill(); el(0,-.92,.31,.04); c.fillStyle='#d14a33'; c.fillRect(-.195,-.975,.39,.04);
  } else if(K==='plum'){
    c.fillStyle='#3a1c12'; el(0,-.48,.44,.42); c.fillStyle='#5a2e1c'; el(-.03,-.51,.39,.37);
    for(const [x,y,k] of [[-.28,-.42,0],[.27,-.36,1],[-.14,-.2,1],[.16,-.18,0],[.31,-.56,1]]){ c.fillStyle=k?'#d99a3a':'#a5324a'; el(x,y,.032,.028); }
    c.fillStyle='#fbf4e2'; c.beginPath(); c.moveTo(-.36,-.7); c.bezierCurveTo(-.3,-1,.3,-1,.36,-.7); c.quadraticCurveTo(.34,-.6,.28,-.7); c.quadraticCurveTo(.2,-.8,.13,-.76); c.quadraticCurveTo(.02,-.72,-.08,-.77); c.quadraticCurveTo(-.17,-.8,-.23,-.7); c.quadraticCurveTo(-.33,-.58,-.36,-.7); c.fill();
    c.fillStyle='#1f7a48'; el(-.12,-.97,.13,.05,.35); el(.12,-.97,.13,.05,-.35); c.fillStyle='#e0312c'; el(-.03,-.98,.038,.038); el(.04,-.97,.038,.038); el(.01,-1.03,.038,.038);
  } else if(K==='pretzel'){
    for(const [w,col] of /** @type {[number,string][]} */([[.19,'#7d3f14'],[.15,'#c0702c']])){ c.strokeStyle=col; c.lineWidth=w; c.beginPath(); c.ellipse(-.23,-.62,.18,.22,-.2,0,TAU); c.stroke(); c.beginPath(); c.ellipse(.23,-.62,.18,.22,.2,0,TAU); c.stroke(); c.beginPath(); c.moveTo(-.33,-.42); c.quadraticCurveTo(0,.04,.33,-.42); c.stroke(); }
    c.fillStyle='#c0702c'; el(0,-.5,.29,.3); c.fillStyle='#d98a42'; el(-.05,-.57,.2,.18);
    c.fillStyle='#fff6e4'; for(const [x,y] of [[-.38,-.56],[-.3,-.8],[.36,-.52],[.3,-.8],[-.2,-.26],[.2,-.27],[.4,-.7],[-.4,-.7]]){c.save();c.translate(x,y);c.rotate(x*9);c.fillRect(-.018,-.018,.036,.036);c.restore();}
    c.fillStyle='#1c8a3a'; c.beginPath(); c.ellipse(0,-.79,.23,.17,0,PI,TAU); c.fill(); c.fillStyle='#125f28'; el(.07,-.785,.25,.032,-.04); c.fillStyle='#fff'; el(0,-.88,.045,.045);
  } else {
    c.fillStyle='#cdb692'; el(0,-.45,.45,.4); c.fillStyle='#f8eedb'; el(-.02,-.48,.41,.37);
    c.strokeStyle='rgba(150,120,80,.6)'; c.lineWidth=.016; for(let i=-3;i<=3;i++){ c.beginPath(); c.moveTo(i*.018,-.86); c.quadraticCurveTo(i*.09,-.82,i*.115,-.7); c.stroke(); }
    c.fillStyle='#22356b'; c.beginPath(); c.ellipse(0,-.88,.26,.13,0,PI,TAU); c.fill(); c.fillRect(-.2,-.9,.4,.07); c.fillStyle='#ffc93c'; c.fillRect(-.2,-.86,.4,.025); c.fillStyle=INK; el(0,-.825,.21,.03); c.fillStyle='#ffc93c'; el(0,-.94,.035,.035);
  }
  /* tie and the gold pin */
  c.fillStyle=b.def.tie; c.beginPath(); c.moveTo(-.045,-.44); c.lineTo(.045,-.44); c.lineTo(.03,-.39); c.lineTo(.075,-.2); c.lineTo(0,-.12); c.lineTo(-.075,-.2); c.lineTo(-.03,-.39); c.closePath(); c.fill();
  c.fillStyle='#8a5a0c'; el(0,-.31,.056,.056); c.fillStyle='#ffd55a'; el(0,-.31,.046,.046); c.fillStyle='#fff3c0'; el(-.014,-.324,.015,.015);
  /* face */
  const fy=-.62, look=clamp((aim.x-q.x)/W*3,-1,1)*.02;
  for(const s of [-1,1]){ const ex=s*.105;
    c.fillStyle='#fff'; c.strokeStyle=INK; c.lineWidth=.014; c.beginPath(); c.ellipse(ex,fy,.075,.08,0,0,TAU); c.fill(); c.stroke();
    if(open){ c.lineWidth=.02; ln(ex-.035,fy-.035,ex+.035,fy+.035); ln(ex+.035,fy-.035,ex-.035,fy+.035); }
    else { c.fillStyle=INK; el(ex+look,fy+.012,.034,.038); }
    c.lineWidth=.042; if(open)ln(s*.05,fy-.13,s*.18,fy-.11); else ln(s*.035,fy-.055,s*.19,fy-.125);
  }
  c.fillStyle=INK; if(K==='gouda'||K==='bao')for(const s of [-1,1]){ c.beginPath(); c.moveTo(0,-.525); c.quadraticCurveTo(s*.1,-.56,s*.17,-.5); c.quadraticCurveTo(s*.08,-.47,0,-.5); c.fill(); }
  c.strokeStyle=INK; c.lineWidth=.02; c.beginPath(); if(open)c.ellipse(0,-.465,.035,.028,0,0,TAU); else c.arc(0,-.42,.07,PI*1.2,PI*1.8); c.stroke();
  /* the serving tray: up in front of the body, or down on the floor */
  { const t=b.tray, x=lerp(-.62,0,t), y=lerp(-.05,-.3,t), rx=lerp(.24,.35,t), ry=lerp(.05,.27,t);
    c.strokeStyle=INK; c.lineWidth=.06; ln(-.36,-.5,lerp(-.52,-.44,t),lerp(-.34,-.4,t),lerp(-.5,-.3,t),lerp(-.16,-.3,t));
    c.fillStyle='#4d5a5e'; el(x,y+.012,rx,ry); c.fillStyle='#b9c8ca'; el(x,y,rx*.97,ry*.96); c.fillStyle='#8fa2a6'; el(x,y,rx*.76,ry*.76); c.fillStyle='rgba(255,255,255,.55)'; el(x-rx*.35,y-ry*.4,rx*.24,ry*.12,-.5); }
  if(b.hurt>.2){ c.globalAlpha=b.hurt*.4; c.fillStyle='#fff'; el(0,-.52,.42,.42); c.globalAlpha=1; }
  c.restore();
}
function drawJar(c,x,y,r,rot,goo){
  c.save(); c.translate(x,y); c.rotate(rot); c.fillStyle='rgba(20,14,8,.85)'; c.beginPath(); c.roundRect(-r*.76,-r*.86,r*1.52,r*1.9,r*.34); c.fill();
  c.fillStyle=`rgb(${goo})`; c.beginPath(); c.roundRect(-r*.66,-r*.5,r*1.32,r*1.44,r*.26); c.fill();
  c.fillStyle='rgba(255,255,255,.45)'; c.fillRect(-r*.5,-r*.36,r*.16,r*1.1); c.fillStyle='#e9e2d2'; c.fillRect(-r*.7,-r*1.06,r*1.4,r*.38); c.fillStyle='#b9ae98'; c.fillRect(-r*.7,-r*.76,r*1.4,r*.08);
  c.restore();
}
function sign(c,t,x,y,col){
  c.font="600 16px 'IBM Plex Sans',sans-serif"; c.textAlign='center'; c.textBaseline='middle'; const w=c.measureText(t).width+20; x=clamp(x,w/2+8,W-w/2-8);
  c.fillStyle='rgba(8,7,6,.86)'; c.beginPath(); c.roundRect(x-w/2,y-14,w,28,8); c.fill(); c.strokeStyle=col; c.lineWidth=1.5; c.stroke(); c.fillStyle='#f4eee0'; c.fillText(t,x,y+1); c.textAlign='start'; c.textBaseline='alphabetic';
}
/* A ring closes on the jar: when it touches the glass, time is up. */
function warnRing(c,x,y,r,left){
  c.strokeStyle='rgba(8,7,6,.7)'; c.lineWidth=7; c.beginPath(); c.arc(x,y,r*(1.25+left*1.9),0,TAU); c.stroke();
  c.strokeStyle='#ff6a52'; c.lineWidth=3.5; c.stroke(); c.setLineDash([6,6]); c.lineWidth=1.5; c.beginPath(); c.arc(x,y,r*1.25,0,TAU); c.stroke(); c.setLineDash([]);
}
/* Signs collect here while the room is drawn; drawWarnings() puts them above the scope. */
let signs=[];
function drawBossSigns(c){
  signs=[]; const b=boss; if(!b||state!=='play')return; const q=bossBox();
  if(b.lane){
    const k=clamp(b.t/b.warn), {x,w}=b.lane, l=x-w/2, yB=Math.min(q.fy,H), inside=inLane();
    c.save(); c.beginPath(); c.rect(l,0,w,H); c.clip();
    c.fillStyle='rgba(255,60,40,.2)'; c.fillRect(l,0,w,H); c.fillStyle='rgba(255,60,40,.26)'; c.fillRect(l,0,w,H*k);
    c.strokeStyle='rgba(255,120,96,.3)'; c.lineWidth=5; c.beginPath(); for(let i=-H;i<w;i+=34){ c.moveTo(l+i,H); c.lineTo(l+i+H,0); } c.stroke();
    c.fillStyle='#ffd0c6'; c.fillRect(l,H*k-2,w,4); c.restore();
    c.strokeStyle='#ff6a52'; c.lineWidth=3; c.beginPath(); c.moveTo(l,0); c.lineTo(l,H); c.moveTo(l+w,0); c.lineTo(l+w,H); c.stroke();
    c.fillStyle='rgba(0,0,0,.6)'; c.beginPath(); c.ellipse(x,yB,w*.42*(.3+.7*k),w*.09*(.3+.7*k),0,0,TAU); c.fill();
    c.fillStyle='#ffd0c6'; const nud=reduce?0:Math.sin(T*9)*4;
    for(const s of [-1,1])for(const n of [0,1]){ const ax=x+s*(w*.5-26+n*14+nud), ay=clamp(aim.y,H*.3,H*.9); c.beginPath(); c.moveTo(ax,ay-11); c.lineTo(ax+s*11,ay); c.lineTo(ax,ay+11); c.closePath(); c.fill(); }
    signs.push([inside?'Move out of the red':'Safe here, hold on',inside?x:aim.x,H*.3,inside?'#ff6a52':'#8fc7b4']);
  }
  if(b.st==='throw'){ const h=handPos(q); drawJar(c,h.x,h.y,h.r,-.2,b.def.goo); warnRing(c,h.x,h.y,h.r,1-clamp(b.t/b.warn)*.5); signs.push(['Shoot the jar',h.x,h.y-h.r*3.9-18,'#ff6a52']); }
  for(const j of b.jars){ const p=jarPos(j); drawJar(c,p.x,p.y,p.r,j.rot+j.t*4,b.def.goo); warnRing(c,p.x,p.y,p.r,.5*(1-p.k)); }
  if(b.st==='open'){
    for(let i=0;i<3;i++){ const a=(reduce?0:T*3)+i*TAU/3, x=q.x+Math.cos(a)*q.u*.3, y=q.y-q.u*1.13+Math.sin(a)*q.u*.05; c.fillStyle='#ffe28a'; c.beginPath(); for(let n=0;n<10;n++){ const r=q.u*(n%2?.022:.052), g=n*PI/5-PI/2; c.lineTo(x+Math.cos(g)*r,y+Math.sin(g)*r); } c.fill(); }
    signs.push(['Tray down, shoot',q.x,q.y-q.u*1.13-34,'#ffc93c']);
    const k=1-b.t/b.openFor, bw=q.u*.6; c.fillStyle='rgba(8,7,6,.8)'; c.fillRect(q.x-bw/2,q.fy+10,bw,6); c.fillStyle='#ffc93c'; c.fillRect(q.x-bw/2,q.fy+10,bw*k,6);
  }
}
/* The scope's housing and its zoom hide whatever sits near its rim, so a jar there is drawn again on top. */
function drawWarnings(){
  const b=boss; if(!b||state!=='play')return;
  const near=p=>{ const d=Math.hypot(p.x-aim.x,p.y-aim.y); return d>G.scopeR/1.75-p.r&&d<G.scopeR*1.2+p.r*3; };
  if(b.st==='throw'){ const h=handPos(bossBox()); if(near(h)){ drawJar(ctx,h.x,h.y,h.r,-.2,b.def.goo); warnRing(ctx,h.x,h.y,h.r,1-clamp(b.t/b.warn)*.5); } }
  for(const j of b.jars){ const p=jarPos(j); if(near(p)){ drawJar(ctx,p.x,p.y,p.r,j.rot+j.t*4,b.def.goo); warnRing(ctx,p.x,p.y,p.r,.5*(1-p.k)); } }
  for(const s of signs)sign(ctx,s[0],s[1],s[2],s[3]);
}
/* on the scope glass: one crack per lost lens, and sauce for a moment after a jar lands */
function drawLens(){
  if(scopeIn<.2||(lens===LENSES&&splat<=0))return; const R=G.scopeR, x=aim.x+rec.x, y=aim.y+rec.y;
  ctx.save(); ctx.beginPath(); ctx.arc(x,y,R,0,TAU); ctx.clip();
  for(let i=0;i<LENSES-lens;i++){ const r=mulberry(41+i*17), a0=[2.5,.5,4.4][i], cx=x+Math.cos(a0)*R*.72, cy=y+Math.sin(a0)*R*.72; ctx.strokeStyle='rgba(225,240,245,.62)'; ctx.lineWidth=1.4; ctx.beginPath();
    for(let n=0;n<7;n++){ let a=n/7*TAU+r(), px=cx, py=cy; ctx.moveTo(px,py); for(let s=0;s<3;s++){ a+=(r()-.5)*.9; px+=Math.cos(a)*R*.17; py+=Math.sin(a)*R*.17; ctx.lineTo(px,py); } } ctx.stroke(); }
  if(splat>0&&boss){ const r=mulberry(9); ctx.globalAlpha=Math.min(1,splat*1.2)*.88; ctx.fillStyle=`rgb(${boss.def.goo})`; for(let i=0;i<13;i++){ const a=r()*TAU, d=R*(.38+r()*.55), s=R*(.1+r()*.17); ctx.beginPath(); ctx.ellipse(x+Math.cos(a)*d,y+Math.sin(a)*d+(2.4-splat)*R*.12*r(),s,s*(1+(2.4-splat)*.25),0,0,TAU); ctx.fill(); } }
  ctx.restore();
}
/* ---------- in-play readouts ---------- */
function updateHud(){
  const k=[stage,coinN,done.size,lens,boss?boss.hp.toFixed(1):0].join('|'); if(k===hudKey)return; hudKey=k;
  $('coins').textContent=coinN; $('tasks').textContent=done.size; $('hud').classList.toggle('boss',stage!=='floor');
  if(boss){ $('bossName').textContent=boss.def.name; $('bossBar').style.transform=`scaleX(${boss.hp/boss.max})`; }
  $('lensTxt').textContent=`${lens} of ${LENSES} lenses`; $('lenses').querySelectorAll('i').forEach((e,i)=>e.classList.toggle('off',i>=lens));
}

/* ---------- effects ---------- */
function dust(x,y,n,s,col){ for(let i=0;i<n;i++)parts.push({type:'dust',col:col||'rgba(190,184,168,',x,y,vx:rand(-70,70)*s,vy:rand(-90,-10)*s,g:40,life:0,max:rand(.4,.9),size:rand(4,11)*s}); }
function splash(first){
  const p=proj(DRIP.x,DRIP.z);
  ripples.push({x:DRIP.x,z:DRIP.z,t:0,max:first?1.5:.9,r:first?.2:.1}); if(first)ripples.push({x:DRIP.x,z:DRIP.z,t:-.18,max:1.5,r:.13});
  for(let i=0;i<(first?18:7);i++)parts.push({type:'water',x:p.x,y:p.y,vx:rand(-110,110)*p.s*(first?1.4:.8),vy:-rand(120,330)*p.s*(first?1.3:.7),g:900*p.s,life:0,max:rand(.3,.65),size:rand(1,2.6),floor:p.y+2});
  sfx.plink(first?1:.35);
  if(first){
    for(const h of hams){ h.state='panic'; h.timer=rand(1.3,2.3); h.dir=Math.atan2(h.z-DRIP.z,h.x-DRIP.x)+rand(-.7,.7); h.cool=rand(7,14); }
    for(let i=0;i<7;i++)sfx.squeak(rand(.85,1.35),.7,rand(.02,.45));
    playAt=T+1.15; if(!reduce)shake=3;
  } else panicNear(DRIP.x,DRIP.z,.17,.7);
}
function updateDrop(dt){
  const d=drop;
  if(d.phase==='wait'){ d.t-=dt; if(d.t<=0){d.phase='form';d.t=0;} }
  else if(d.phase==='form'){ d.t+=dt; if(d.t>=d.form){d.phase='fall';d.t=0;} }
  else { d.t+=dt; if(d.t>=d.fall){ const first=d.first; d.first=false; d.phase='wait'; d.t=rand(4,8); d.form=2.6; d.fall=.95; splash(first); } }
  Lr=d.first?(d.phase==='fall'?smooth(d.t/d.fall):0):1;
}
function drawDrop(c){
  const d=drop; if(d.phase==='wait'){d.vis=0;return;}
  const x=G.dripX, y0=G.dripY, yF=proj(DRIP.x,DRIP.z).y, R=Math.max(5.5,G.unit*.09), vis=.32+.68*bulbI;
  let cy,rx,ry;
  if(d.phase==='form'){ const k=d.t/d.form, r=R*(.15+.85*smooth(k)), sag=r*(.6+.9*k)+Math.sin(T*7)*r*.06*k; cy=y0+sag; rx=r*(1-.1*k); ry=r*(1+.18*k);
    c.fillStyle=`rgba(150,190,205,${.4*vis})`; c.beginPath(); c.moveTo(x-rx*.55,y0); c.quadraticCurveTo(x-rx*.15,(y0+cy)/2,x-rx*.85,cy); c.lineTo(x+rx*.85,cy); c.quadraticCurveTo(x+rx*.15,(y0+cy)/2,x+rx*.55,y0); c.fill();
  } else { const k=d.t/d.fall; cy=lerp(y0+R*1.5,yF,k*k); rx=R*(.85-.15*k); ry=R*(1.1+.8*k);
    const g=c.createLinearGradient(0,cy-ry*6,0,cy); g.addColorStop(0,'rgba(170,205,220,0)'); g.addColorStop(1,`rgba(170,205,220,${.25*vis*k})`); c.fillStyle=g; c.fillRect(x-rx*.5,cy-ry*6,rx,ry*6);
  }
  const g=c.createRadialGradient(x-rx*.3,cy-ry*.3,0,x,cy,Math.max(rx,ry)); g.addColorStop(0,`rgba(255,255,255,${.95*vis})`); g.addColorStop(.3,`rgba(190,225,240,${.6*vis})`); g.addColorStop(1,`rgba(80,120,140,${.4*vis})`);
  c.fillStyle=g; c.beginPath(); c.ellipse(x,cy,rx,ry,0,0,TAU); c.fill();
  c.strokeStyle=`rgba(255,196,120,${.75*bulbI})`; c.lineWidth=1.2; c.beginPath(); c.ellipse(x,cy,rx,ry,0,PI*.6,PI*1.35); c.stroke();
  d.vis=1; d.sy=cy;
}
function heart(c,x,y,s){c.beginPath();c.moveTo(x,y+s*.9);c.bezierCurveTo(x-s*1.5,y-s*.1,x-s*.75,y-s*1.2,x,y-s*.35);c.bezierCurveTo(x+s*.75,y-s*1.2,x+s*1.5,y-s*.1,x,y+s*.9);c.fill();}

function updateBulb(dt){
  const steadyAt=fast?.25:5.6, t0=fast?0:1.2;
  if(T<t0)bulbI=0;
  else if(T<steadyAt){
    if(reduce)bulbI=smooth((T-t0)/(steadyAt-t0));
    else { fl.t-=dt; if(fl.t<=0){ const prog=clamp((T-t0)/(steadyAt-t0)), on=Math.random()<.22+.62*prog, was=fl.v>.05;
        fl.v=on?rand(.35,1)*(.45+.55*prog):0; fl.t=on?rand(.03,.12+.3*prog):rand(.05,.55*(1-prog)+.06); if(on&&!was)sfx.tink(); }
      bulbI=fl.v; }
  } else {
    dipT-=dt; if(dipT<=0&&!reduce){dip=1;dipT=rand(6,15);sfx.tink();} dip=Math.max(0,dip-dt*6);
    bulbI=Math.max(0,(1-.03*(.5+.5*Math.sin(T*53))-dip*rand(.25,.6))*(.3+.7*wheel.act)-(1-wheel.act)*.06*(Math.sin(T*31)>.55?1:0));
  }
  after=Math.max(after-dt*2.2,bulbI);
  sfx.buzz(bulbI);
  /* pendulum */
  const acc=-9*bulbAng-1.1*bulbVel+Math.sin(T*.7)*.012; bulbVel+=acc*dt; bulbAng+=bulbVel*dt;
  const sa=-14*(strAng-bulbAng*.3)-1.4*strVel-acc*.8; strVel+=sa*dt; strAng+=strVel*dt;
  const Lb=B.len-B.r; B.x=B.ax-Math.sin(bulbAng)*Lb; B.y=B.ay+Math.cos(bulbAng)*Lb;
}
function bulbPath(c,cy,r){ c.beginPath(); c.moveTo(-r*.42,cy-r*1.45); c.lineTo(r*.42,cy-r*1.45); c.quadraticCurveTo(r*.5,cy-r*.95,r*.82,cy-r*.57); c.arc(0,cy,r,-.61,PI+.61,false); c.quadraticCurveTo(-r*.5,cy-r*.95,-r*.42,cy-r*1.45); c.closePath(); }
function drawBulbBody(c){
  const r=B.r, len=B.len, cy=len-r, sy=cy-r*2.25;
  c.save(); c.translate(B.ax,B.ay); c.rotate(bulbAng);
  c.strokeStyle='#17140f'; c.lineWidth=Math.max(1.6,r*.13); c.beginPath(); c.moveTo(0,-4); c.lineTo(0,sy); c.stroke();
  let g=c.createLinearGradient(-r*.5,0,r*.5,0); g.addColorStop(0,'#2b2318'); g.addColorStop(.35,'#a48a55'); g.addColorStop(.6,'#6b5936'); g.addColorStop(1,'#1e1810');
  c.fillStyle=g; c.fillRect(-r*.5,sy,r,r*.85); c.fillStyle='rgba(0,0,0,.35)'; for(let i=1;i<4;i++)c.fillRect(-r*.5,sy+i*r*.2,r,1.2);
  c.fillStyle='#14110d'; c.fillRect(-r*.56,sy-r*.12,r*1.12,r*.18);
  bulbPath(c,cy,r); c.fillStyle='rgba(150,160,160,.22)'; c.fill(); c.strokeStyle='rgba(220,230,230,.35)'; c.lineWidth=1; c.stroke();
  c.fillStyle='rgba(255,255,255,.3)'; c.beginPath(); c.ellipse(-r*.4,cy-r*.25,r*.12,r*.34,.5,0,TAU); c.fill();
  /* pull string */
  c.save(); c.translate(r*.5,sy+r*.4); c.rotate(strAng-bulbAng); const sl=r*4.1;
  c.strokeStyle='#cfc6ad'; c.lineWidth=Math.max(1,r*.06); c.beginPath(); c.moveTo(0,0); c.quadraticCurveTo(r*.3,sl*.4,r*.12,sl); c.stroke();
  c.fillStyle='#b79752'; c.beginPath(); c.ellipse(r*.12,sl+r*.16,r*.13,r*.2,0,0,TAU); c.fill(); c.restore();
  c.restore();
}
function drawBulbGlow(c){
  const r=B.r, cy=B.len-r, I=bulbI;
  c.save(); c.globalCompositeOperation='lighter';
  if(I>.01){
    const R=r*(5+10*Lr); let g=c.createRadialGradient(B.x,B.y,0,B.x,B.y,R);
    g.addColorStop(0,`rgba(255,222,165,${.6*I})`); g.addColorStop(.18,`rgba(255,172,84,${.24*I})`); g.addColorStop(1,'rgba(255,140,50,0)');
    c.fillStyle=g; c.fillRect(B.x-R,B.y-R,R*2,R*2);
    const sw=r*(6+22*Lr)*I; g=c.createLinearGradient(B.x-sw,0,B.x+sw,0); g.addColorStop(0,'rgba(255,190,110,0)'); g.addColorStop(.5,`rgba(255,205,140,${.16*I})`); g.addColorStop(1,'rgba(255,190,110,0)');
    c.fillStyle=g; c.fillRect(B.x-sw,B.y-r*.12,sw*2,r*.24);
  }
  c.translate(B.ax,B.ay); c.rotate(bulbAng);
  if(I>.01){ const g=c.createRadialGradient(0,cy,0,0,cy,r*1.1); g.addColorStop(0,`rgba(255,250,235,${I})`); g.addColorStop(.6,`rgba(255,200,120,${.8*I})`); g.addColorStop(1,`rgba(255,150,60,${.25*I})`); bulbPath(c,cy,r); c.fillStyle=g; c.fill(); }
  const fa=Math.max(I,after*.75);
  if(fa>.01){ c.strokeStyle=I>.3?`rgba(255,246,220,${fa})`:`rgba(255,${120+100*fa|0},${40+60*fa|0},${fa})`; c.lineWidth=Math.max(1,r*.07); c.lineJoin='round';
    c.beginPath(); c.moveTo(-r*.2,cy-r*1.2); c.lineTo(-r*.3,cy-r*.1); for(let i=0;i<=6;i++)c.lineTo(-r*.3+i*r*.1,cy-r*.1+(i%2?-1:1)*r*.14); c.lineTo(r*.2,cy-r*1.2); c.stroke(); }
  c.restore();
}
function buildLight(){
  lx.setTransform(lm.width/W,0,0,lm.height/H,0,0); lx.globalCompositeOperation='source-over';
  const a=.014+.27*Lr*bulbI+flash*.3; lx.fillStyle=`rgb(${a*190|0},${a*205|0},${a*235|0})`; lx.fillRect(0,0,W,H);
  lx.globalCompositeOperation='lighter';
  const E=bulbI*(.3+.7*Lr), R=Math.hypot(W,H)*(.2+.85*Lr);
  let g=lx.createRadialGradient(B.x,B.y,0,B.x,B.y,R);
  g.addColorStop(0,`rgba(255,224,172,${E})`); g.addColorStop(.16,`rgba(255,192,124,${E*.74})`); g.addColorStop(.5,`rgba(255,166,96,${E*.32})`); g.addColorStop(1,'rgba(255,140,70,0)');
  lx.fillStyle=g; lx.fillRect(0,0,W,H);
  if(Lr>0){ const p=proj(BULB.x,BULB.z), rx=G.hw*p.s*.8, ry=rx*squash(p.s);
    lx.save(); lx.translate(p.x-Math.sin(bulbAng)*B.len*1.6,p.y); lx.scale(1,ry/rx); g=lx.createRadialGradient(0,0,0,0,0,rx);
    g.addColorStop(0,`rgba(255,205,140,${.5*E*Lr})`); g.addColorStop(1,'rgba(255,170,100,0)'); lx.fillStyle=g; lx.beginPath(); lx.arc(0,0,rx,0,TAU); lx.fill(); lx.restore(); }
  for(const q of G.glows){ const a=q.a*Lr*(q.fl?.75+.2*Math.sin(T*9)+.1*Math.sin(T*23):1); g=lx.createRadialGradient(q.x,q.y,0,q.x,q.y,q.r); g.addColorStop(0,`rgba(${q.col},${a})`); g.addColorStop(1,`rgba(${q.col},0)`); lx.fillStyle=g; lx.fillRect(q.x-q.r,q.y-q.r,q.r*2,q.r*2); }
  if(boss){ const q=bossBox(), r=q.u*1.35, y=q.y-q.u*.5; g=lx.createRadialGradient(q.x,y,0,q.x,y,r); g.addColorStop(0,'rgba(255,238,210,.95)'); g.addColorStop(.55,'rgba(255,226,186,.6)'); g.addColorStop(1,'rgba(255,214,160,0)'); lx.fillStyle=g; lx.fillRect(q.x-r,y-r,r*2,r*2); }
  if(drop.vis){ const rr=G.unit*1.5; g=lx.createRadialGradient(G.dripX,drop.sy,0,G.dripX,drop.sy,rr); g.addColorStop(0,`rgba(170,205,225,${.3*(.25+.75*bulbI)})`); g.addColorStop(1,'rgba(170,205,225,0)'); lx.fillStyle=g; lx.fillRect(G.dripX-rr,drop.sy-rr,rr*2,rr*2); }
  if(Lr<1){ lx.globalCompositeOperation='source-over'; const y0=G.yFF-H*.13, y1=G.yFF+H*.02; g=lx.createLinearGradient(0,y0,0,y1); g.addColorStop(0,'rgba(0,0,0,0)'); g.addColorStop(1,`rgba(0,0,0,${1-Lr})`); lx.fillStyle=g; lx.fillRect(0,y0,W,H-y0); }
}

function renderScene(){
  const c=sx; c.setTransform(DPR,0,0,DPR,0,0); c.globalCompositeOperation='source-over'; c.globalAlpha=1;
  c.drawImage(bg,0,0,W,H);
  /* decals */
  for(const d of decals){
    if(d.wall){ const x=d.fx*W,y=d.fy*H; c.fillStyle='rgba(205,198,182,.55)'; c.beginPath(); c.arc(x,y,5.5,0,TAU); c.fill(); c.fillStyle='#0c0a08'; c.beginPath(); c.arc(x,y,2.8,0,TAU); c.fill();
      c.strokeStyle='rgba(15,12,10,.6)'; c.lineWidth=1; c.beginPath(); for(const a of d.cr){c.moveTo(x,y);c.lineTo(x+Math.cos(a)*11,y+Math.sin(a)*11);} c.stroke(); }
    else { const p=proj(d.x,d.z), rx=G.unit*.1*p.s, ry=rx*clamp(squash(p.s),.3,1); c.fillStyle='rgba(205,198,182,.5)'; c.beginPath(); c.ellipse(p.x,p.y,rx*1.7,ry*1.7,0,0,TAU); c.fill(); c.fillStyle=d.kill?'rgba(30,22,16,.7)':'#0f0d0b'; c.beginPath(); c.ellipse(p.x,p.y,rx,ry,0,0,TAU); c.fill(); }
  }
  const list=hams.slice().sort((a,b)=>b.z-a.z); for(const h of list)drawCritter(c,h);
  drawCoins(c,true); drawBoss(c);
  for(const k of corpses){ const h=k.h,p=proj(h.x,h.z),u=G.unit*p.s*h.size,t=k.t; c.save(); c.globalAlpha=clamp(1-t/.45);
    c.translate(p.x+k.vx*t,p.y-u*.3+k.vy*t+450*t*t*p.s); c.rotate(k.rot*t); c.translate(-p.x,-(p.y-u*.3)); drawCritter(c,h,true); c.restore(); }
  for(const p of parts){ const k=p.life/p.max;
    if(p.type==='dust'){ c.fillStyle=p.col+(.38*(1-k))+')'; c.beginPath(); c.arc(p.x,p.y,p.size*(1+k*1.6),0,TAU); c.fill(); }
    else if(p.type==='fur'){ c.save(); c.translate(p.x,p.y); c.rotate(p.rot+p.life*p.spin); c.globalAlpha=1-k*k; c.fillStyle=p.col; c.beginPath(); c.ellipse(0,0,p.size,p.size*.4,0,0,TAU); c.fill(); c.restore(); }
  }
  c.globalAlpha=1; drawWheel(c); drawBulbBody(c);
  buildLight(); c.globalCompositeOperation='multiply'; c.drawImage(lm,0,0,W,H); c.globalCompositeOperation='source-over';
  /* things that carry their own light */
  drawCoins(c,false);
  for(const r of ripples){ if(r.t<0)continue; const k=r.t/r.max,p=proj(r.x,r.z),rx=G.hw*p.s*r.r*(.15+.85*k),ry=rx*squash(p.s); c.strokeStyle=`rgba(200,225,235,${.5*(1-k)*bulbI})`; c.lineWidth=1.5*(1-k)+.5; c.beginPath(); c.ellipse(p.x,p.y,rx,ry,0,0,TAU); c.stroke(); }
  for(const r of rituals){ const k=r.t/RITUAL,p=proj(r.cx,r.cz),rx=G.hw*p.s*.15,ry=rx*clamp(squash(p.s),.25,1);
    c.lineWidth=1.5; c.strokeStyle='rgba(255,107,138,.22)'; c.beginPath(); c.ellipse(p.x,p.y,rx,ry,0,0,TAU); c.stroke();
    c.lineWidth=2.5; c.strokeStyle=`rgba(255,107,138,${.55+.4*Math.sin(T*10)*k})`; c.beginPath(); c.ellipse(p.x,p.y,rx,ry,0,-PI/2,-PI/2+TAU*k); c.stroke(); }
  for(const p of parts){ const k=p.life/p.max;
    if(p.type==='water'){ c.fillStyle=`rgba(205,228,238,${(1-k)*(.3+.7*bulbI)})`; c.beginPath(); c.arc(p.x,p.y,p.size,0,TAU); c.fill(); }
    else if(p.type==='spark'){ c.strokeStyle=`rgba(255,214,150,${1-k})`; c.lineWidth=1.4; c.beginPath(); c.moveTo(p.x,p.y); c.lineTo(p.x-p.vx*.025,p.y-p.vy*.025); c.stroke(); }
    else if(p.type==='heart'){ c.fillStyle=`rgba(255,107,138,${k<.15?k/.15:1-(k-.15)/.85})`; heart(c,p.x+Math.sin(p.life*5)*3,p.y,p.size); }
    else if(p.type==='glint'){ c.fillStyle=`rgba(${p.col},${1-k})`; c.fillRect(p.x-p.size/2,p.y-p.size/2,p.size,p.size); c.fillRect(p.x-p.size*1.5,p.y-.4,p.size*3,.8); }
    else if(p.type==='text'){ c.font=`600 ${p.size}px 'IBM Plex Mono',monospace`; c.textAlign='center'; c.fillStyle=`rgba(${p.col||'255,140,165'},${1-k*k})`; c.fillText(p.txt,p.x,p.y); c.textAlign='start'; }
  }
  drawWheelFx(c); drawLights(c); drawBfly(c); drawDrop(c); drawBulbGlow(c); drawBossSigns(c);
}

function drawScope(){
  const k=1-Math.pow(1-clamp(scopeIn),3); if(k<=.001)return;
  const R=G.scopeR*(.6+.4*k), x=aim.x+rec.x, y=aim.y+rec.y, Z=1.75;
  ctx.fillStyle=`rgba(0,0,0,${.2*k})`; ctx.fillRect(0,0,W,H);
  ctx.save(); ctx.globalAlpha=k; ctx.beginPath(); ctx.arc(x,y,R,0,TAU); ctx.clip();
  ctx.fillStyle='#000'; ctx.fillRect(x-R,y-R,R*2,R*2);
  ctx.save(); ctx.translate(x,y); ctx.scale(Z,Z); ctx.translate(-x,-y); ctx.drawImage(scene,0,0,W,H); ctx.restore();
  ctx.fillStyle='rgba(130,210,195,.05)'; ctx.fillRect(x-R,y-R,R*2,R*2);
  if(flash>0){ctx.fillStyle=`rgba(255,235,200,${flash*.22})`;ctx.fillRect(x-R,y-R,R*2,R*2);}
  let g=ctx.createRadialGradient(x,y,R*.5,x,y,R); g.addColorStop(0,'rgba(0,0,0,0)'); g.addColorStop(.82,'rgba(0,0,0,.3)'); g.addColorStop(1,'rgba(0,0,0,.95)'); ctx.fillStyle=g; ctx.fillRect(x-R,y-R,R*2,R*2);
  /* reticle */
  ctx.strokeStyle='rgba(6,6,6,.92)'; ctx.lineCap='butt'; const rt=WP.reticle;
  if(rt==='cross'){
    ctx.lineWidth=1; ctx.beginPath();
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){ ctx.moveTo(x+dx*R*.05,y+dy*R*.05); ctx.lineTo(x+dx*R*(dy<0?1:.46),y+dy*R*(dy<0?1:.46)); }
    for(const f of [.14,.24,.34]){ ctx.moveTo(x+R*f,y-3);ctx.lineTo(x+R*f,y+3);ctx.moveTo(x-R*f,y-3);ctx.lineTo(x-R*f,y+3);ctx.moveTo(x-3,y+R*f);ctx.lineTo(x+3,y+R*f);ctx.moveTo(x-3,y-R*f);ctx.lineTo(x+3,y-R*f); }
    ctx.stroke();
  } else if(rt==='ring'){ ctx.lineWidth=1.5; ctx.beginPath(); ctx.arc(x,y,R*.28,0,TAU); ctx.moveTo(x+R*.14,y); ctx.arc(x,y,R*.14,0,TAU); ctx.stroke(); }
  else if(rt==='chevron'){ ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(x-R*.12,y+R*.14); ctx.lineTo(x,y+R*.03); ctx.lineTo(x+R*.12,y+R*.14); ctx.stroke(); }
  if(WP.spread>0){ ctx.setLineDash([3,5]); ctx.lineWidth=1; ctx.strokeStyle='rgba(6,6,6,.6)'; ctx.beginPath(); ctx.arc(x,y,WP.spread,0,TAU); ctx.stroke(); ctx.setLineDash([]); ctx.strokeStyle='rgba(6,6,6,.92)'; }
  ctx.lineWidth=Math.max(3,R*.028); ctx.beginPath(); ctx.moveTo(x+R*.46,y);ctx.lineTo(x+R,y);ctx.moveTo(x-R*.46,y);ctx.lineTo(x-R,y);ctx.moveTo(x,y+R*.46);ctx.lineTo(x,y+R);ctx.stroke();
  ctx.shadowColor=WP.tint; ctx.shadowBlur=8; ctx.fillStyle=WP.tint; ctx.beginPath(); ctx.arc(x,y,rt==='dot'?3:1.9,0,TAU); ctx.fill(); ctx.shadowBlur=0;
  /* glare */
  g=ctx.createLinearGradient(x-R,y-R,x+R*.2,y+R*.2); g.addColorStop(0,'rgba(190,225,255,.13)'); g.addColorStop(.45,'rgba(190,225,255,0)'); ctx.fillStyle=g; ctx.beginPath(); ctx.arc(x,y,R,PI*.95,PI*1.6); ctx.arc(x+R*.25,y+R*.25,R*1.05,PI*1.5,PI*1.05,true); ctx.fill();
  ctx.restore();
  /* housing */
  ctx.save(); ctx.globalAlpha=k; const lw=R*.14;
  g=ctx.createLinearGradient(x-R,y-R,x+R,y+R); g.addColorStop(0,'#4a4e52'); g.addColorStop(.35,'#17191b'); g.addColorStop(.7,'#0a0b0c'); g.addColorStop(1,'#34373a');
  ctx.fillStyle=g; for(const [a,w,h] of [[-PI/2,lw*1.5,lw*1.3],[0,lw*1.5,lw*1.3]]){ ctx.save(); ctx.translate(x+Math.cos(a)*(R+lw),y+Math.sin(a)*(R+lw)); ctx.rotate(a+PI/2); ctx.fillRect(-w/2,-h/2,w,h*1.2); ctx.fillStyle='rgba(255,255,255,.1)'; for(let i=-3;i<=3;i++)ctx.fillRect(i*w/8-.5,-h/2,1,h*.7); ctx.restore(); ctx.fillStyle=g; }
  ctx.strokeStyle=g; ctx.lineWidth=lw; ctx.beginPath(); ctx.arc(x,y,R+lw/2-1,0,TAU); ctx.stroke();
  ctx.lineWidth=1; ctx.strokeStyle='rgba(255,255,255,.16)'; ctx.beginPath(); ctx.arc(x,y,R+lw-1.5,PI,PI*1.6); ctx.stroke();
  ctx.strokeStyle='rgba(0,0,0,.9)'; ctx.lineWidth=2; ctx.beginPath(); ctx.arc(x,y,R,0,TAU); ctx.stroke();
  if(cool>0){ ctx.strokeStyle=WP.tint; ctx.globalAlpha=k*.9; ctx.lineWidth=2.5; ctx.beginPath(); ctx.arc(x,y,R+lw*.5,-PI/2,-PI/2+TAU*(1-cool/rate())); ctx.stroke(); }
  ctx.restore();
}

function render(){
  renderScene();
  ctx.setTransform(DPR,0,0,DPR,0,0); ctx.globalCompositeOperation='source-over'; ctx.globalAlpha=1;
  ctx.fillStyle='#000'; ctx.fillRect(0,0,W,H);
  const ox=shake>0?rand(-shake,shake):0, oy=shake>0?rand(-shake,shake):0;
  ctx.drawImage(scene,ox,oy,W,H);
  ctx.fillStyle=vig; ctx.fillRect(0,0,W,H);
  drawScope(); drawLens(); drawWarnings();
  ctx.save(); ctx.globalAlpha=.055; ctx.globalCompositeOperation='overlay'; ctx.translate(-(Math.random()*160|0),-(Math.random()*160|0)); ctx.fillStyle=grainPat; ctx.fillRect(0,0,W+160,H+160); ctx.restore();
}

/* ---------- shooting ---------- */
function fire(){
  if(state!=='play'||cool>0||scopeIn<.85)return;
  cool=rate(); const h0=hits; let blocked=false;
  const light=auto||WP.sound==='auto', k=WP.recoil;
  if(light){sfx.autoShot();flash=.7;if(!reduce)shake=2.5*k;rec.vy-=210*k;rec.vx+=rand(-90,90)*k;bulbVel+=rand(-1,1)*.15;}
  else{sfx.shot();flash=1;if(!reduce)shake=5*k;rec.vy-=560*k;rec.vx+=rand(-140,140)*k;bulbVel+=rand(-1,1)*.5;strVel+=rand(-1,1)*2;}
  /* every pellet is one shot of the original rifle, spread around the aim point */
  for(let i=0;i<WP.pellets;i++){ const a=rand(0,TAU), d=i?WP.spread*Math.sqrt(Math.random()):0; if(shoot(aim.x+rec.x+Math.cos(a)*d, aim.y+rec.y+Math.sin(a)*d)==='block')blocked=true; }
  /* a shot the tray stops, or one with no target on the floor, counts for nothing either way */
  if(hits>h0){ hits=h0+1; shots++; if(++streak>=6)doTask('streak'); }
  else if(!blocked&&stage!=='spoils'&&boss?.st!=='enter'&&boss?.st!=='dead'){ shots++; streak=0; }
  if(decals.length>48)decals.splice(0,decals.length-48);
}
function shoot(ax,ay){
  const bh=shootBoss(ax,ay); if(bh){ if(bh==='hit')hits++; return bh; }
  let hit=null; const order=hams.slice().sort((a,b)=>a.z-b.z), wr=WP.radius;
  for(const h of order){ const p=proj(h.x,h.z),u=G.unit*p.s*h.size, cx=p.x, cy=p.y-.42*u-(h.hop||0)*.16*u, rx=(.44*u+4)*wr, ry=(.47*u+4)*wr, dx=(ax-cx)/rx, dy=(ay-cy)/ry; if(dx*dx+dy*dy<=1){hit=h;break;} }
  if(hit){
    hit.gone=true; hams.splice(hams.indexOf(hit),1); kills++; hits++;
    const r=rituals.find(q=>q.a===hit||q.b===hit); if(r){ cancelRitual(r,hit.x,hit.z); doTask('dance'); }
    if(hit.partner){const o=hit.partner;hit.partner=null;if(o.partner===hit){o.partner=null;panic(o,hit.x,hit.z,1.5);}}
    const p=proj(hit.x,hit.z),u=G.unit*p.s*hit.size;
    corpses.push({h:hit,t:0,vx:rand(-90,90),vy:-rand(200,300)*p.s,rot:rand(-9,9)});
    for(let i=0;i<16;i++)parts.push({type:'fur',col:i%3?hit.fur.mid:hit.fur.belly,x:ax,y:ay,vx:rand(-200,200)*p.s,vy:rand(-260,40)*p.s,g:260,life:0,max:rand(.45,1),size:rand(2,5)*p.s*(.6+hit.size*.6),rot:rand(0,TAU),spin:rand(-8,8),drag:3});
    dust(p.x,p.y-u*.2,8,p.s);
    decals.push({x:hit.x,z:hit.z,kill:1});
    sfx.thud(); sfx.hitSqueak(1+(1-hit.size)*.5);
    panicNear(hit.x,hit.z,.34,1.3);
  } else {
    if(hitBfly(ax,ay)){ hits++; return 'hit'; }
    const f=unproj(ax,ay);
    if(f&&f.z<=ZMAX){ decals.push({x:f.x,z:f.z}); dust(ax,ay,7,f.s); for(let i=0;i<5;i++)parts.push({type:'spark',x:ax,y:ay,vx:rand(-260,260),vy:-rand(80,380),g:900,life:0,max:rand(.12,.3)}); panicNear(f.x,f.z,.3,1.1); }
    else { decals.push({wall:1,fx:ax/W,fy:ay/H,cr:[rand(0,TAU),rand(0,TAU),rand(0,TAU)]}); dust(ax,ay,6,.7); for(let i=0;i<6;i++)parts.push({type:'spark',x:ax,y:ay,vx:rand(-240,240),vy:rand(-240,200),g:700,life:0,max:rand(.12,.3)}); }
  }
}

/* ---------- loop ---------- */
function update(dt){
  T+=dt;
  updateWheel(dt); updateBulb(dt); updateDrop(dt); updateHams(dt); updateRituals(dt);
  for(let i=parts.length-1;i>=0;i--){ const p=parts[i]; p.life+=dt; if(p.drag){const d=Math.exp(-p.drag*dt);p.vx*=d;p.vy*=d;} p.vy+=p.g*dt; p.x+=p.vx*dt; p.y+=p.vy*dt; if(p.life>=p.max||(p.floor&&p.y>p.floor&&p.vy>0))parts.splice(i,1); }
  for(let i=corpses.length-1;i>=0;i--){corpses[i].t+=dt;if(corpses[i].t>.45)corpses.splice(i,1);}
  for(let i=ripples.length-1;i>=0;i--){ripples[i].t+=dt;if(ripples[i].t>ripples[i].max)ripples.splice(i,1);}
  flash=Math.max(0,flash-dt*14); shake=Math.max(0,shake-dt*26); cool=Math.max(0,cool-dt);
  updateBfly(dt); updateBoss(dt); if(auto&&holding&&state==='play')fire();
  const e=1-Math.exp(-dt*24); aim.x+=(mouse.x-aim.x)*e; aim.y+=(mouse.y-aim.y)*e;
  if(keys.x||keys.y){ const v=Math.max(W,H)*.5*dt/(keys.x&&keys.y?1.41:1); mouse.x=clamp(mouse.x+keys.x*v,0,W); mouse.y=clamp(mouse.y+keys.y*v,0,H); }
  updateCoins(dt); updateToast(dt); updateHud();
  rec.vx+=(-320*rec.x-26*rec.vx)*dt; rec.vy+=(-320*rec.y-26*rec.vy)*dt; rec.x+=rec.vx*dt; rec.y+=rec.vy*dt;
  if(state==='intro'&&T>=playAt){ state='play'; playT=0; $('hud').hidden=false; showCue(LV.cue,WP===BASE_WEAPON?'They pair up. Every pair makes three more.':WP.name+'. They pair up. Every pair makes three more.'); bflyT=rand(5,8); }
  if(state==='play'){
    scopeIn=Math.min(1,scopeIn+dt*2.6); if(stage!=='spoils'&&boss?.st!=='dead')playT+=dt; peak=Math.max(peak,hams.length);
    if(stage==='floor'){ if(hams.length>=CAP){ endWhy='floor'; finish(false); } else if(hams.length===0){ doTask('floor'); if(births<=3)doTask('few'); startBoss(); } }
    else if(stage==='spoils'){ spoilT-=dt; if(spoilT<=0||(!coins.length&&spoilT<SPOILS-.6))finish(true); }
  } else { scopeIn=Math.max(0,scopeIn-dt*2.5); if((state==='won'||state==='lost')&&endAt&&T>=endAt){endAt=0;showEnd();} }
  const n=hams.length;
  if(n!==hudN){hudN=n;$('count').textContent=n;$('bar').style.transform=`scaleX(${clamp(n/CAP)})`;$('hud').classList.toggle('danger',n>=CAP*.7);}
  if(state==='play'){ $('time').textContent=fmt(playT); }
  $('kills').textContent=kills; $('born').textContent=births;
  const wt=wheel.run?'Squeektoshi is running, lights up':'Squeektoshi is resting, lights low';
  if(wt!==wheel.txt){ wheel.txt=wt; $('wheelTxt').textContent=wt; $('wheelChip').classList.toggle('run',!!wheel.run); }
}
const fmt=t=>`${t/60|0}:${String(t%60|0).padStart(2,'0')}.${(t*10|0)%10}`;
/* ---------- scoring ---------- */
/** @type {[number,string,string][]} */
const GRADES=[[85,'S','Apex exterminator'],[72,'A','Pest control pro'],[58,'B','Basement regular'],[44,'C','Weekend plinker'],[30,'D','Hamster sympathizer'],[-1,'F','Bedding material']];
/* The time part fades over 140 s instead of the original's 75 s, because a round now includes the boss. */
function calcScore(win){
  const acc=shots?hits/shots:0;
  const p={total:0,time:win?45*Math.exp(-playT/140):0, kills:5*clamp(kills/(START+births)), acc:25*clamp(acc), born:15*Math.exp(-births/10), peak:10*clamp((CAP-peak)/(CAP-START))};
  p.total=p.time+p.kills+p.acc+p.born+p.peak; return p;
}
function finish(win){ state=win?'won':'lost'; endRound(); endAt=T+(win?.7:1.4); holding=false; if(!win)sfx.sting(false); }
function showEnd(){
  const win=state==='won', foe=(BOSSES[LV.id||LV.theme]||BOSSES.boiler).name, acc=shots?hits/shots:0, P=calcScore(win), total=Math.round(P.total*1000)/1000, gr=GRADES.find(g=>total>=g[0]);
  $('end').classList.toggle('lost',!win);
  $('endTitle').textContent=win?'Boss beaten':endWhy==='lens'?'Lenses broken':'Overrun';
  $('endKick').textContent=`Level ${LEVEL}, ${LV.name}. `+(win?`You cleared the floor and beat ${foe}.`:endWhy==='lens'?`${foe} broke all three lenses.`:'The floor hit sixty snacks.');
  $('grade').textContent=gr[1]; $('score').textContent=total.toFixed(3); $('rtitle').textContent=gr[2];
  const rows=/** @type {[string,string|number,number][]} */([['Time',fmt(playT),P.time],['Snacks down',kills,P.kills],['Accuracy',Math.round(acc*100)+'%',P.acc],['Born on your watch',births,P.born],['Peak on floor',peak,P.peak]]);
  $('endStats').innerHTML=rows.map(r=>`<div><dt>${r[0]}</dt><dd>${r[1]}<small>+${r[2].toFixed(3)}</small></dd></div>`).join('');
  $('endCoins').textContent=`${coinN} of ${COINS}`; $('endTasks').textContent=`${done.size} of ${TASKS.length}`; listTasks($('endList'));
  const next=win&&!!LEVELS[LEVEL+1]; $('next').hidden=!next; $('again').classList.toggle('ghost',next);
  $('endGallery').appendChild($('gallery')); $('gHint').textContent='Pick a level to play it';
  selIdx=Math.max(0,GALLERY.findIndex(g=>g.level===(win&&LEVELS[LEVEL+1]?LEVEL+1:LEVEL))); layoutFan();
  saveBest(LV.id||LV.theme,{score:total,time:Math.round(playT*10)/10,coins:coinN,tasks:done.size}); renderBoard();
  $('hud').hidden=true; $('homeBtn').hidden=false; $('mute').hidden=true; $('toast').classList.remove('show'); $('end').hidden=false; $('end').scrollTop=0; layoutFan(); $(next?'next':'again').focus({preventScroll:true});
}

function listTasks(ul){ ul.replaceChildren(...TASKS.map(t=>{ const li=document.createElement('li'), ok=done.has(t.id); li.className=ok?'done':''; li.textContent=t.name; if(ul.id==='endList'){ const s=document.createElement('span'); s.textContent=ok?'Done':'Not yet'; li.appendChild(s); } return li; })); }

/* ---------- best runs, kept on this device only ---------- */
const memory={};
function readBest(id){ try{ const v=JSON.parse(localStorage.getItem('sniper-bossman-'+id)||'null'); if(Array.isArray(v))return v.filter(r=>r&&isFinite(r.score)); }catch(e){} return memory[id]||[]; }
function saveBest(id,rec){ rec.at=Date.now(); const v=[...readBest(id),rec].sort((a,b)=>b.score-a.score).slice(0,5); memory[id]=v; board={id,at:rec.at}; try{ localStorage.setItem('sniper-bossman-'+id,JSON.stringify(v)); }catch(e){} }
function renderBoard(){
  const rows=readBest(board.id), cell=(cls,t)=>{ const s=document.createElement('span'); s.className=cls; s.textContent=t; return s; };
  $('boardList').replaceChildren(...rows.map((r,i)=>{ const li=document.createElement('li'); li.className=r.at===board.at?'me':'';
    li.append(cell('pos',String(i+1)),cell('nm',`${r.at===board.at?'This run, ':''}${fmt(r.time||0)}`),cell('sc',Number(r.score).toFixed(3))); return li; }));
  $('boardNote').textContent=rows.some(r=>r.at===board.at)?'Your five best runs of this level, kept on this device.':'This run did not reach your five best on this device.';
}

function reset(quick,level){
  startRound();
  if(level&&level!==LEVEL){LEVEL=level;LV=LEVELS[level];START=LV.start;paintBG();}
  fast=quick; T=0; playT=0; playAt=1e9; endAt=0; state='intro';
  hams=[]; rituals=[]; parts=[]; corpses=[]; decals=[]; ripples=[]; kills=shots=births=hits=0; peak=START; hudN=-1;
  stage='floor'; boss=null; coinN=0; coinSeq=0; streak=0; pins=0; lens=LENSES; splat=0; toastQ=[]; toastT=0; endWhy=''; hudKey=''; done.clear(); layCoins(); prev.x=aim.x; prev.y=aim.y; $('toast').classList.remove('show');
  WP=LV.weapon||BASE_WEAPON; auto=WP.auto; holding=false; bfly=null; bflyT=6; $('auto').hidden=!auto; $('mute').hidden=false;
  for(let i=0;i<START;i++){ const z=rand(.14,ZMAX-.14); hams.push(newHam(rand(-1,1)*xlim(z)*.92,z,1)); }
  drop={phase:'wait',t:quick?.5:5.3,form:quick?1.1:4.2,fall:quick?1.2:1.7,first:true,vis:0,sy:0};
  bulbI=0; Lr=0; after=0; fl.t=0; fl.v=0; dip=0; dipT=rand(6,12); scopeIn=0; cool=0; flash=0; shake=0; rec.x=rec.y=rec.vx=rec.vy=0;
  homeCv.hidden=true; $('homeBtn').hidden=false; $('hud').hidden=true; $('end').hidden=true; $('title').hidden=true; $('time').textContent='0:00.0'; $('cap').textContent=CAP;
}
let last=0;
function frame(now){
  const dt=Math.min(.05,(now-last)/1000||0); last=now;
  if(state!=='title'){ update(dt); render(); } else homeTick(dt);
  requestAnimationFrame(frame);
}

/* ---------- input ---------- */
function setMouse(e){const r=cv.getBoundingClientRect();mouse.x=e.clientX-r.left;mouse.y=e.clientY-r.top;hasMouse=true;}
window.addEventListener('pointermove',setMouse);
cv.addEventListener('pointerdown',e=>{ setMouse(e); if(e.pointerType==='touch'){aim.x=prev.x=mouse.x;aim.y=prev.y=mouse.y;} holding=true; fire(); e.preventDefault(); });
for(const ev of ['pointerup','pointercancel','blur'])window.addEventListener(ev,()=>{holding=false;if(ev==='blur')keys.x=keys.y=0;});
const ARROWS={ArrowLeft:['x',-1],ArrowRight:['x',1],ArrowUp:['y',-1],ArrowDown:['y',1]};
window.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  const live=state==='play'||state==='intro', ar=ARROWS[e.code];
  if(ar&&live){ e.preventDefault(); keys[ar[0]]=ar[1]; return; }
  if(e.code==='Space'&&!(e.target instanceof HTMLButtonElement)){ if(live){e.preventDefault(); if(!e.repeat){holding=true;fire();}} }
  else if(e.code==='KeyM'&&!e.repeat)toggleSound();
});
window.addEventListener('keyup',e=>{ if(e.code==='Space')holding=false; const ar=ARROWS[e.code]; if(ar&&keys[ar[0]]===ar[1])keys[ar[0]]=0; });
function toggleSound(){ $('mute').textContent=sfx.toggle()?'Turn sound on':'Mute sound'; }
$('mute').addEventListener('click',()=>{ toggleSound(); $('mute').blur(); });
$('again').addEventListener('click',()=>{ sfx.init(); reset(true,LEVEL); });
$('next').addEventListener('click',()=>{ sfx.init(); reset(true,LEVEL+1); });
let pulling=false;
$('start').addEventListener('click',()=>{ if(pulling)return; pulling=true; sfx.init(); sfx.tink(); $('start').classList.add('pulled');
  setTimeout(()=>{ pulling=false; $('start').classList.remove('pulled'); reset(false,selLevel); $('start').blur(); },reduce?0:340); });
function goHome(){
  endRound(); state='title'; boss=null; coins=[]; bfly=null; keys.x=keys.y=0; $('toast').classList.remove('show'); sfx.buzz(0); selLevel=LEVEL; holding=false; $('cue').classList.remove('show');
  for(const id of ['end','hud','mute','homeBtn'])$(id).hidden=true;
  document.querySelector('.tcol').appendChild($('gallery')); $('gHint').textContent='Pick one, then start';
  selIdx=Math.max(0,GALLERY.findIndex(g=>g.level===selLevel)); layoutFan();
  ctx.setTransform(1,0,0,1,0,0); ctx.clearRect(0,0,cv.width,cv.height);
  $('title').hidden=false; $('title').scrollTop=0; homeCv.hidden=false; layoutFan(); homeInit(); $('start').focus({preventScroll:true});
}
$('homeBtn').addEventListener('click',goHome);
window.addEventListener('resize',()=>{ resize(); if(state==='title')homeInit(); });

/* ---------- home screen hamsters ---------- */
/* With little room between the words and the cards, a few small hamsters stay inside that strip. */
const homeSmall=yd=>W<=1180||yd.height<200;
function homeInit(){
  homeHams=[]; hcx.clearRect(0,0,homeCv.width,homeCv.height); if(reduce)return;
  const yd=$('yard').getBoundingClientRect(), small=homeSmall(yd); if(small&&yd.height<56)return;
  for(let i=0;i<(small?5:13);i++){ const h=newHam(0,0,1,FURS[i%FURS.length],null); h.scr={x:rand(0,W*.6),y:rand(H*.3,H*.95),s:rand(.5,.72)}; h.spd=rand(150,235); h.wx=rand(40,W*.62); h.wy=rand(H*.25,H*.95); h.wt=rand(0,3); h.orb=rand(0,TAU); h.or=rand(16,64); h.od=Math.random()<.5?1:-1; h.pop=1; if(small){ h.scr.s=.42; h.scr.y=yd.bottom-6; h.scr.x=rand(yd.left+20,yd.right-20); } homeHams.push(h); }
}
function homeTick(dt){
  if(!homeHams.length)return;
  homeT+=dt; const c=hcx; c.setTransform(DPR,0,0,DPR,0,0); c.clearRect(0,0,W,H);
  let tx=mouse.x, ty=mouse.y; const pr=$('guide').getBoundingClientRect(), yd=$('yard').getBoundingClientRect(), small=homeSmall(yd);
  const wall=pr.left-66, inBand=y=>!small&&y>pr.top-40;   // keep the pile well clear of the guide
  if(inBand(ty)&&tx>wall-70)tx=wall-70;
  const top=small?yd.top+34:0, lim=small?Math.max(top,yd.bottom-4):$('gallery').getBoundingClientRect().top-8;   // and above the level cards
  ty=Math.min(ty,lim-44);
  if(Math.hypot(mouse.x-homeLast.x,mouse.y-homeLast.y)>3){homeStill=0;homeLast.x=mouse.x;homeLast.y=mouse.y;} else homeStill+=dt;
  let near=0;
  for(const h of homeHams){ const p=h.scr; let gx,gy;
    if(!hasMouse||small){ h.wt-=dt; if(h.wt<=0){h.wx=small?rand(yd.left+20,yd.right-20):rand(40,W*.62);h.wy=small?rand(top,lim):rand(lim*.45,lim);h.wt=rand(1.5,4);} gx=h.wx; gy=h.wy; }
    else { h.orb+=dt*h.od*(1.5+h.or*.02); gx=tx+Math.cos(h.orb)*h.or; gy=ty+18+Math.sin(h.orb)*h.or*.55; }
    if(gy>lim)gy=lim;
    const dx=gx-p.x, dy=gy-p.y, d=Math.hypot(dx,dy); if(Math.hypot(tx-p.x,ty-p.y)<125)near++;
    const sp=Math.min(h.spd*(hasMouse?1:.35),d*5);
    if(d>1){ steer(h,Math.atan2(dy,dx),dt,9); p.x+=Math.cos(h.dir)*sp*dt; p.y+=Math.sin(h.dir)*sp*dt; }
    if(p.y>lim)p.y+=(lim-p.y)*Math.min(1,dt*14);
    if(inBand(p.y)&&p.x>wall)p.x+=(wall-p.x)*Math.min(1,dt*14);
    h.moving=sp>12; if(h.moving)h.phase+=dt*(9+sp*.09); h.age+=dt; const cd=Math.cos(h.dir); if(Math.abs(cd)>.25)h.face=cd>0?1:-1;
  }
  for(let i=0;i<homeHams.length;i++)for(let j=i+1;j<homeHams.length;j++){ const a=homeHams[i].scr,b=homeHams[j].scr,dx=b.x-a.x,dy=(b.y-a.y)*1.8,d=Math.hypot(dx,dy),m=30*(a.s+b.s); if(d<m&&d>.01){const k=(m-d)/d*.5;a.x-=dx*k;b.x+=dx*k;a.y-=dy*k/1.8;b.y+=dy*k/1.8;} }
  for(const h of homeHams){ if(small)h.scr.y=clamp(h.scr.y,top,lim); if(h.scr.y>lim+2)h.scr.y=lim+2; if(inBand(h.scr.y)&&h.scr.x>wall+2)h.scr.x=wall+2; }
  homeHams.sort((a,b)=>a.scr.y-b.scr.y); for(const h of homeHams)drawHamster(c,h);
  const want=!small&&hasMouse&&homeStill>.45&&near>=6?1:0; dustA+=(want-dustA)*(1-Math.exp(-dt*3));
  if(dustA>.02){ const cx=tx, cy=ty-44;
    for(let i=0;i<30;i++){ const a=homeT*(2.5-i*.03)+i*2.399, lift=i*2.3, r=(15+(i*13%29))*(1+lift*.012), x=cx+Math.cos(a)*r, y=cy-lift+Math.sin(a)*r*.38, sz=7+(i*7%9)+Math.sin(homeT*3+i)*2;
      c.fillStyle=`rgba(200,188,164,${dustA*(.17-.0035*i)})`; c.beginPath(); c.arc(x,y,sz,0,TAU); c.fill(); } }
}

/* ---------- level gallery ----------
   The built-in levels; addSwarmLevel() adds the ones in levels/. */
const GALLERY=[
  {level:1,name:'Sub-basement B3',tag:'Original',hamsters:14,faster:'+0%'},
  {level:2,name:'Rec room, 1986',tag:'Holiday',hamsters:18,faster:'+12%'}
];
let selIdx=0, selLevel=1;
/* On a narrow screen the fan follows the selected card and its neighbours peek in from the sides.
   Up to five cards fan out around the middle; with more, the fan follows the selected card and hides the far ones. */
function layoutFan(){ const N=GALLERY.length, tight=$('fan').clientWidth<N*158+40, mid=tight?selIdx:N<=5?(N-1)/2:clamp(selIdx,2,N-3);
  $('fan').classList.toggle('tight',tight);
  GALLERY.forEach((g,i)=>{ const off=i-selIdx, a=Math.abs(off), far=Math.abs(i-mid)>2.5;
    g.el.style.transform=`translateX(${(i-mid)*158}px) translateY(${a*14}px) rotate(${off*4}deg) scale(${1-Math.min(a,4)*.06})`; g.el.style.zIndex=10-a;
    g.el.classList.toggle('far',far); g.el.tabIndex=far?-1:0; g.el.classList.toggle('sel',off===0); g.el.setAttribute('aria-pressed',String(off===0)); }); }
function buildGallery(){
  const fan=$('fan'); fan.replaceChildren();
  const mkE=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e;};
  GALLERY.forEach((g,i)=>{
    const b=mkE('button','card'); b.type='button'; b.setAttribute('aria-label',`${g.name}, level ${g.level}, ${g.hamsters} snacks, speed ${g.faster}`); const art=mkE('div','art');
    g.cv=document.createElement('canvas'); g.cv.width=g.cv.height=356; art.appendChild(g.cv); art.appendChild(mkE('span','tag',g.tag));
    const nm=mkE('div','nm'); nm.appendChild(mkE('span','',g.name)); nm.appendChild(mkE('em','','#'+g.level));
    const ft=mkE('div','ft'), l=mkE('span','','Snacks '), r=mkE('span','','Speed '); l.appendChild(mkE('b','',String(g.hamsters))); r.appendChild(mkE('b','',g.faster)); ft.append(l,r);
    b.append(art,nm,ft);
    b.addEventListener('click',()=>{
      if(state!=='title'){ sfx.init(); reset(true,g.level); return; }
      selIdx=i; selLevel=g.level; layoutFan(); });
    g.el=b; fan.appendChild(b);
  });
  layoutFan();
}
/* A card's picture: the room with a few snacks, cut to a square. src is the room at W x H, any resolution. */
function drawThumb(g,src){
  const c=sx; c.setTransform(DPR,0,0,DPR,0,0); c.globalCompositeOperation='source-over'; c.globalAlpha=1; c.drawImage(src,0,0,W,H);
  const r=mulberry(g.level*5+3), hs=[];
  for(let i=0;i<9;i++){ const z=.3+r()*.85, h=newHam((r()*2-1)*.42,z,1,null,KIND_NAMES[(i*3+g.level)%KIND_NAMES.length]); h.face=r()<.5?1:-1; h.dir=h.face>0?0:PI; h.age=0; h.phase=0; hs.push(h); }
  hs.sort((a,b)=>b.z-a.z); for(const h of hs)drawCritter(c,h);
  const side=Math.min(W,H)*DPR*.9, t=g.cv.getContext('2d'), n=g.cv.width;
  t.drawImage(scene,(W*DPR-side)/2,(H*DPR-side)*.42,side,side,0,0,n,n);
  const v=t.createRadialGradient(n*.42,n*.3,n*.1,n/2,n/2,n*.8); v.addColorStop(0,'rgba(255,190,110,.16)'); v.addColorStop(.55,'rgba(0,0,0,0)'); v.addColorStop(1,'rgba(0,0,0,.6)'); t.fillStyle=v; t.fillRect(0,0,n,n);
}
function makeThumbs(){
  const keep=LEVEL;
  for(const g of GALLERY){ if(!g.cv||!LEVELS[g.level])continue;
    const L=LEVELS[g.level];
    LEVEL=g.level; LV=L; paintBG(); drawThumb(g,bg);
  }
  LEVEL=keep; LV=LEVELS[keep]; START=LV.start; paintBG();
}
/* ---------- levels from levels/ ----------
   Each file registers one level (LEVELS.md). The files ship with the game and pass tools/validate-level.mjs in the build,
   so the page paints them itself, through a canvas that can only draw. A painter that fails falls back to the boiler room. */
const SWARM_IDS=new Set();
const CTX_FN=['fillRect','strokeRect','clearRect','beginPath','closePath','moveTo','lineTo','arc','arcTo','ellipse','rect','quadraticCurveTo','bezierCurveTo','fill','stroke','clip','save','restore','translate','rotate','scale','createLinearGradient','createRadialGradient','fillText','strokeText','measureText','setLineDash'];
const CTX_PROP=['fillStyle','strokeStyle','lineWidth','lineCap','lineJoin','miterLimit','globalAlpha','globalCompositeOperation','font','textAlign','textBaseline','shadowColor','shadowBlur','shadowOffsetX','shadowOffsetY','lineDashOffset'];
function drawOnly(c){ const o={}; for(const f of CTX_FN)o[f]=(...a)=>c[f](...a); for(const k of CTX_PROP)Object.defineProperty(o,k,{get:()=>c[k],set:v=>{c[k]=v;}}); return Object.freeze(o); }
const RGB=/^\d{1,3},\d{1,3},\d{1,3}$/, fin=(...v)=>v.every(n=>typeof n==='number'&&isFinite(n));
function paintSwarmRoom(c,r){
  const z=DRIP.z, pr=G.hw*.03*sc(z), lights=[], glows=[];
  const g={cx:G.cx,hw:G.hw,sFar:G.sFar,yFN:G.yFN,yFF:G.yFF,yCN:G.yCN,yCF:G.yCF,unit:G.unit,fy:G.fy,dripX:proj(DRIP.x,z).x,dripY:ceilY(z)+pr*3.56,pr,fire:null,lights,glows};
  const kit=Object.freeze({W,H,G:g,proj,ceilY,sc,squash,poly,clamp,lerp,smooth,TAU,PI,ZMAX,DRIP,BULB,PIPE,RUST,IRON,pipeH:(cx,x0,x1,y,rr,cols)=>pipeH(cx,x0,x1,y,rr,Array.isArray(cols)&&cols.length===4?cols:PIPE),
    addLight:(x,y,rad,i)=>{ i=Math.abs(Math.round(+i||0)); lights.push({x,y,r:rad,col:LCOL[i%5],sp:1.5+((i*7)%5)*.7,ph:i*1.9}); }});
  c.save();
  try{ LV.paint(drawOnly(c),r,kit); c.restore(); useSwarmG(g); }
  catch(e){ c.restore(); c.setTransform(DPR,0,0,DPR,0,0); LV.swarm=false; paintBoiler(c,r); }
}
function useSwarmG(g){
  if(!g)return;
  if(fin(g.dripX,g.dripY,g.pr)&&g.pr>0){ G.dripX=g.dripX; G.dripY=g.dripY; G.pr=g.pr; }
  G.lights=(Array.isArray(g.lights)?g.lights:[]).filter(l=>l&&fin(l.x,l.y,l.r,l.sp,l.ph)&&RGB.test(l.col)).slice(0,120).map(l=>({x:l.x,y:l.y,r:l.r,col:l.col,sp:l.sp,ph:l.ph}));
  G.glows=(Array.isArray(g.glows)?g.glows:[]).filter(q=>q&&fin(q.x,q.y,q.r,q.a)&&RGB.test(q.col)).slice(0,24).map(q=>({x:q.x,y:q.y,r:q.r,col:q.col,a:q.a,fl:q.fl?1:0}));
  const f=g.fire; G.fire=f&&fin(f.x,f.y,f.w,f.h)?{x:f.x,y:f.y,w:f.w,h:f.h}:null;
}
function weaponFrom(w){
  if(!w||typeof w!=='object')return BASE_WEAPON;
  const n=(v,a,b,d)=>typeof v==='number'&&isFinite(v)?Math.min(b,Math.max(a,v)):d;
  return Object.freeze({name:typeof w.name==='string'&&w.name.trim()?w.name.trim().slice(0,40):'Custom weapon',reload:n(w.reload,.06,1.2,RELOAD),auto:w.auto===true,pellets:Math.round(n(w.pellets,1,8,1)),
    spread:n(w.spread,0,80,0),radius:n(w.radius,.5,2.5,1),recoil:n(w.recoil,0,2,1),sound:w.sound==='auto'?'auto':'shot',
    reticle:['cross','dot','ring','chevron'].includes(w.reticle)?w.reticle:'cross',tint:/^#[0-9a-fA-F]{6}$/.test(w.tint||'')?w.tint:'#ff4a33'});
}
const seedOf=id=>{ let h=2166136261; for(const ch of id)h=Math.imul(h^ch.charCodeAt(0),16777619); return (h>>>0)||1; };
const label=(v,d)=>typeof v==='string'&&v.trim()?v.trim().slice(0,40):d;
function addSwarmLevel(d){
  if(!d||typeof d!=='object'||!/^[a-z0-9-]{3,48}$/.test(d.id||'')||SWARM_IDS.has(d.id)||typeof d.paint!=='function')return false;
  const n=Math.max(...Object.keys(LEVELS).map(Number))+1, start=Math.round(clamp(+d.start||14,8,40)), speed=clamp(+d.speed||1,1,2);
  LEVELS[n]={id:d.id,swarm:true,start,speed,theme:'swarm',name:label(d.name,d.id),cue:label(d.cue,'Clear the floor'),weapon:weaponFrom(d.weapon),seed:seedOf(d.id),paint:d.paint};
  SWARM_IDS.add(d.id);
  GALLERY.push({level:n,name:LEVELS[n].name,tag:'Swarm',hamsters:start,faster:'+'+Math.round((speed-1)*100)+'%'});
  return true;
}
for(const d of LEVEL_FILES)addSwarmLevel(d);
makeNoise(); resize(); buildGallery(); makeThumbs(); homeInit(); listTasks($('taskList'));
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>{ if(state==='title')makeThumbs(); else paintBG(); });
requestAnimationFrame(frame);
})();
