/* Kampfszene im Hintergrund des Rotationstrainers. Alles selbst gezeichnet, nur Optik.
   Szene(canvas) -> figur(Klasse,Beruf,Zustand), {fx(art,taste), fehler(), leben(0..1), sieg(), reset(), waffe(0|1), ruhig(bool)} */
window.Szene=function(cv){
'use strict';
const c=cv.getContext('2d'),H=460,GY=322,TAU=Math.PI*2,sin=Math.sin,cos=Math.cos,PI=Math.PI;
let W=1240,S=1,dpr=1,bg=null,still=false,t=0,last=0,raf=0,hx=300,bx=900;
let hp=1,hpShow=1,dead=0,set=0,hurt=0,flash=0,shake=0,pose={k:'idle',t:-9,d:.5},stock=5,who='virtuoso',slam=-9,stagger=-9;
const fxs=[],parts=[],embers=[];
const rnd=(a,b)=>a+Math.random()*(b-a),clamp=(x,a,b)=>x<a?a:x>b?b:x,mix=(a,b,p)=>a+(b-a)*p;
const out=p=>1-(1-p)**3,inn=p=>p*p*p,bell=p=>sin(clamp(p,0,1)*PI);
let seed=7;const R=()=>(seed=(seed*16807)%2147483647)/2147483647,Q=(a,b)=>a+R()*(b-a);

/* ---- Hilfen ---- */
function poly(g,a,fill){g.beginPath();g.moveTo(a[0],a[1]);for(let i=2;i<a.length;i+=2)g.lineTo(a[i],a[i+1]);g.closePath();if(fill){g.fillStyle=fill;g.fill()}}
function line(g,a,col,w){g.beginPath();g.moveTo(a[0],a[1]);for(let i=2;i<a.length;i+=2)g.lineTo(a[i],a[i+1]);g.strokeStyle=col;g.lineWidth=w;g.stroke()}
function path(g,d,fill){const p=typeof d==='string'?(path.c[d]||(path.c[d]=new Path2D(d))):d;g.fillStyle=fill;g.fill(p)}
path.c={};
function lg(g,x0,y0,x1,y1,...s){const q=g.createLinearGradient(x0,y0,x1,y1);s.forEach((k,i)=>q.addColorStop(i/(s.length-1),k));return q}
const glowS={};
function glow(x,y,r,rgb,a){let s=glowS[rgb];if(!s){s=glowS[rgb]=document.createElement('canvas');s.width=s.height=128;const g=s.getContext('2d'),q=g.createRadialGradient(64,64,0,64,64,64);
  q.addColorStop(0,`rgba(${rgb},1)`);q.addColorStop(.25,`rgba(${rgb},.5)`);q.addColorStop(1,`rgba(${rgb},0)`);g.fillStyle=q;g.fillRect(0,0,128,128)}
  c.globalAlpha=clamp(a,0,1);c.drawImage(s,x-r,y-r,r*2,r*2);c.globalAlpha=1}
const VIO='176,84,255',PINK='255,120,220',EMB='255,120,40',GOLD='255,205,110';

/* ---- Hintergrund: einmal gemalt ---- */
function paint(){
  seed=7;bg=document.createElement('canvas');bg.width=Math.ceil(W*S);bg.height=Math.ceil(H*S);
  const g=bg.getContext('2d');g.scale(S,S);
  g.fillStyle=lg(g,0,0,0,H,'#1a1230','#4a1f45','#a8412f','#e98a3c','#3a1c18');g.fillRect(0,0,W,H);
  // Mond mit Tuschering
  const mx=W*.5,my=128;let q=g.createRadialGradient(mx,my,20,mx,my,280);q.addColorStop(0,'rgba(255,226,170,.75)');q.addColorStop(.3,'rgba(255,170,90,.32)');q.addColorStop(1,'rgba(255,140,60,0)');g.fillStyle=q;g.fillRect(0,0,W,H);
  g.fillStyle='#ffe9bd';g.beginPath();g.arc(mx,my,66,0,TAU);g.fill();
  g.fillStyle='rgba(222,150,90,.28)';[[-20,-16,18],[22,12,24],[-14,28,11],[30,-28,9]].forEach(k=>{g.beginPath();g.ellipse(mx+k[0],my+k[1],k[2],k[2]*.7,.4,0,TAU);g.fill()});
  for(let i=0;i<26;i++){g.strokeStyle=`rgba(30,12,30,${Q(.05,.2)})`;g.lineWidth=Q(1,7);const r=Q(78,104),a=Q(0,TAU);g.beginPath();g.ellipse(mx,my,r,r*.97,0,a,a+Q(.4,2.4));g.stroke()}
  // Wolken als breite Pinselstriche
  g.lineCap='round';
  for(let i=0;i<120;i++){const y=Q(10,250),x=Q(-80,W),l=Q(60,320);g.strokeStyle=['rgba(34,16,46,A)','rgba(255,176,110,A)','rgba(120,40,62,A)'][i%3].replace('A',Q(.03,.13).toFixed(3));g.lineWidth=Q(2,20);
    g.beginPath();g.moveTo(x,y);g.bezierCurveTo(x+l*.3,y-Q(-6,16),x+l*.7,y+Q(-6,14),x+l,y+Q(-8,8));g.stroke()}
  // ferne Berge
  const ridge=(base,amp,col,n)=>{g.beginPath();g.moveTo(-10,H);let x=-10;while(x<W+40){g.lineTo(x,base-Q(0,amp));x+=Q(W/n*.5,W/n*1.3)}g.lineTo(W+40,H);g.closePath();g.fillStyle=col;g.fill()};
  ridge(262,92,lg(g,0,170,0,320,'#8a3b45','#d3713f'),13);
  // schwebende Ruinen
  const isle=(x,y,s)=>{g.save();g.translate(x,y);g.scale(s,s);poly(g,[-70,0,70,0,44,22,20,66,2,40,-18,82,-40,30],lg(g,0,0,0,80,'#4d2340','#7c3541'));poly(g,[-70,0,70,0,58,9,-50,11],'#a3503f');
    g.fillStyle='#4a213e';g.fillRect(-44,-54,12,54);g.fillRect(20,-70,13,70);g.fillRect(-49,-60,22,8);g.fillRect(15,-78,23,9);g.beginPath();g.moveTo(-44,-54);g.quadraticCurveTo(-8,-104,20,-70);g.lineTo(20,-58);g.quadraticCurveTo(-8,-88,-32,-46);g.fill();
    g.fillStyle='rgba(255,180,110,.4)';g.fillRect(29,-70,3,70);g.fillRect(-36,-52,3,52);g.restore()};
  isle(W*.17,120,.95);isle(W*.86,92,.7);isle(W*.33,176,.42);
  ridge(300,64,lg(g,0,230,0,330,'#54243a','#9a4a38'),20);
  // Säulen und Bögen
  const col=(x,h,w,br)=>{const y=GY-6;g.fillStyle=lg(g,x,0,x+w,0,'#1d0f1e','#3b1c2e','#6d3336');g.fillRect(x,y-h,w,h);g.fillStyle='#241222';g.fillRect(x-7,y-12,w+14,14);if(!br){g.fillRect(x-8,y-h-14,w+16,16);g.fillStyle='rgba(255,170,100,.45)';g.fillRect(x-8,y-h-14,w+16,2)}
    else poly(g,[x,y-h+1,x+w*.3,y-h-16,x+w*.55,y-h-4,x+w,y-h-22,x+w,y-h+1],'#331829');
    g.strokeStyle='rgba(10,4,12,.5)';g.lineWidth=1.5;for(let k=1;k<4;k++){g.beginPath();g.moveTo(x+w*k/4,y-h);g.lineTo(x+w*k/4,y-12);g.stroke()}g.fillStyle='rgba(255,170,100,.35)';g.fillRect(x+w-3,y-h,3,h-12)};
  col(W*.03,236,34);col(W*.115,196,30);col(W*.91,250,36);col(W*.985,190,32,1);col(W*.42,70,24,1);col(W*.60,46,24,1);
  g.strokeStyle='#241222';g.lineWidth=20;g.beginPath();g.moveTo(W*.03+16,GY-250);g.quadraticCurveTo(W*.08+8,GY-300,W*.115+16,GY-210);g.stroke();g.strokeStyle='rgba(255,170,100,.3)';g.lineWidth=2;g.beginPath();g.moveTo(W*.03+18,GY-240);g.quadraticCurveTo(W*.08+8,GY-289,W*.115+14,GY-203);g.stroke();
  // Boden
  q=lg(g,0,GY-14,0,H,'#7a3a32','#3a1b20','#150b0e');g.fillStyle=q;g.beginPath();g.moveTo(-5,GY-4);for(let x=0;x<=W+30;x+=30)g.lineTo(x,GY-6+Q(-4,4));g.lineTo(W+30,H);g.lineTo(-5,H);g.fill();
  for(let i=0;i<150;i++){const y=GY+Q(0,1)**1.4*130,x=Q(-40,W),l=Q(20,170);g.strokeStyle=i%3?`rgba(16,6,10,${Q(.08,.3)})`:`rgba(255,160,90,${Q(.04,.14)})`;g.lineWidth=Q(1,5);g.beginPath();g.moveTo(x,y);g.lineTo(x+l,y+Q(-2,2));g.stroke()}
  g.save();g.translate(W*.5,GY+34);g.scale(1,.17);g.strokeStyle='rgba(255,190,110,.3)';[1,.93,.6].forEach((k,i)=>{g.lineWidth=i?3:8;g.beginPath();g.arc(0,0,W*.4*k,0,TAU);g.stroke()});for(let i=0;i<24;i++){const a=i/24*TAU;g.lineWidth=4;g.beginPath();g.moveTo(cos(a)*W*.24,sin(a)*W*.24);g.lineTo(cos(a+.08)*W*.37,sin(a+.08)*W*.37);g.stroke()}g.restore();
  if(who!=='virtuoso'&&S0.t){g.globalCompositeOperation='color';g.fillStyle=S0.t;g.fillRect(0,0,W,H);g.globalCompositeOperation='source-over'}
  // Tuscherand
  for(let i=0;i<60;i++){g.fillStyle=`rgba(12,6,10,${Q(.05,.2)})`;const s=i%2;g.beginPath();g.ellipse(s?W-Q(-30,60):Q(-30,60),Q(0,H),Q(20,90),Q(6,40),Q(-.5,.5),0,TAU);g.fill()}
}

/* ---- Klinge ---- */
function blade(x,y,a,s,al,rgb){c.save();c.translate(x,y);c.rotate(a);c.scale(s,s);c.globalAlpha=al;
  c.fillStyle=`rgba(${rgb||VIO},.35)`;c.beginPath();c.ellipse(-8,0,34,8,0,0,TAU);c.fill();
  poly(c,[26,0,6,-5,-12,-3.4,-12,3.4,6,5],lg(c,-12,0,26,0,'#a24be8','#ffd9ff'));poly(c,[26,0,6,-5,-12,-3.4,-12,0],'rgba(255,255,255,.55)');
  c.fillStyle='#e3b75a';c.fillRect(-15,-7,3.4,14);c.fillStyle='#4b2266';c.fillRect(-24,-2,9,4);c.restore();c.globalAlpha=1}

/* ---- Heldin: Virtuosin, eigener Entwurf ---- */
function hero(x,y,P,ghost,sc){
  // P: {arm,off,lean,bob,weapon}
  const G=ghost;c.save();c.translate(x,y+(P.bob||0));c.scale(sc||1.12,sc||1.12);c.rotate(P.lean||0);if(G){c.globalAlpha=G}
  const w=still?0:sin(t*2.1)*5,w2=still?0:sin(t*2.1+1)*7,back=P.kick||0;
  const A=G?'#e58bff':'#3a1a58',B=G?'#c25cff':'#24103c',C=G?'#ffd0ff':'#7a3fb0',D=G?'#ffe6ff':'#e3b75a',SK=G?'#ffe0ff':'#e8b99a',HA=G?'#d98cff':'#3b1430';
  if(!G){c.save();c.scale(1,.18);c.fillStyle='rgba(8,3,8,.55)';c.beginPath();c.arc(4,(6)/.18,48,0,TAU);c.fill();c.restore()}
  // hinterer Mantelschoß
  c.beginPath();c.moveTo(-9,-86);c.bezierCurveTo(-26,-60,-44-back-w,-36,-62-back-w2,-10);c.lineTo(-46-back-w,-13);c.lineTo(-40-back-w,-2);c.bezierCurveTo(-24,-26,-6,-44,8,-70);c.fillStyle=G?B:lg(c,-60,0,0,-80,'#170a28','#3a1a58');c.fill();
  // Beine
  c.lineCap='round';c.lineJoin='round';
  const leg=(a,b,d,e,f,g1,col)=>{c.beginPath();c.moveTo(a-6,b);c.lineTo(d-5,e);c.lineTo(f-4,g1);c.lineTo(f+4,g1);c.lineTo(d+5,e);c.lineTo(a+7,b);c.closePath();c.fillStyle=col;c.fill();c.beginPath();c.moveTo(f-5,g1-9);c.lineTo(f-5,g1+4);c.lineTo(f+13,g1+4);c.lineTo(f+5,g1-4);c.lineTo(f+5,g1-9);c.closePath();c.fill()};
  leg(-3,-66,-15,-36,-23,-3,G?B:'#160a22');leg(3,-66,16,-38,17,-3,G?A:'#22102f');
  line(c,[13,-36,18,-38],D,2.4);line(c,[12,-20,22,-20],D,1.5);
  // hinterer Arm (Nebenhand)
  arm(4,-108,P.off,P.offB||.35,G?B:'#2a1240',SK,D,set&&!G||P.weapon==='pistol'?'pistol':'sword',P.weapon);
  // Oberkörper
  path(c,'M-12-116C-4-122 8-122 14-114L16-96L10-76L12-62L-10-62L-9-78L-15-98Z',G?A:lg(c,-15,0,16,0,'#1f0d33','#4a2270','#6d36a0'));
  path(c,'M2-119L15-113L12-92L5-76Z',G?C:'#8d4fc4');line(c,[3,-118,7,-96,4,-76],D,1.6);
  c.fillStyle=D;c.fillRect(-11,-79,22,4);c.beginPath();c.arc(6,-77,3.4,0,TAU);c.fill();
  // vorderer Mantelschoß
  c.beginPath();c.moveTo(-11,-76);c.bezierCurveTo(-18,-54,-26-w,-34,-34-w2-back*.6,-16);c.lineTo(-20-w,-22);c.lineTo(-12-w,-12);c.bezierCurveTo(-3,-34,4,-54,4,-76);c.closePath();c.fillStyle=G?A:lg(c,-34,-16,4,-76,'#3f1c63','#5c2c88');c.fill();
  c.beginPath();c.moveTo(-34-w2-back*.6,-16);c.lineTo(-20-w,-22);c.lineTo(-12-w,-12);c.strokeStyle=D;c.lineWidth=1.8;c.stroke();
  path(c,'M4-76C9-62 18-52 24-42L15-46L12-36C6-50 0-60-2-76Z',G?B:'#341653');
  // Kopf
  c.save();c.translate(2,-121);c.rotate((P.lean||0)*-.5);
  c.beginPath();c.moveTo(-8,-24);c.bezierCurveTo(-26,-26,-32-w*.8,-10,-44-w2-back*.7,4);c.bezierCurveTo(-32-w,2,-22,2,-8,-6);c.fillStyle=G?HA:lg(c,-44,4,-6,-24,'#8c2f6e','#4a1838');c.fill();
  path(c,'M-3 4L6 4L6-8L-3-8Z',SK);path(c,'M-8-14C-8-24 9-27 11-15L13-11L11-9L10-3C6 1-1 0-5-4Z',SK);
  path(c,'M-11-10C-14-30 10-32 13-17C6-21 3-17-1-15C-2-11-4-9-5-4C-9-5-10-7-11-10Z',HA);line(c,[-9,-20,-2,-26,7,-25],G?'#fff':'#b8478f',1.7);
  path(c,'M0-15L13-14L12-10L5-9Z',G?'#fff':'#c58cff');c.restore();
  path(c,'M-13-116C-14-126-4-126 0-120L12-122C16-118 14-112 8-110L-6-110Z',G?C:'#532a7c');line(c,[-12,-117,-2,-119,12,-121],D,1.5);
  // vorderer Arm
  arm(-5,-109,P.arm,P.armB||.3,G?A:'#5a2b87',SK,D,'dagger',P.weapon);
  path(c,'M-15-116C-8-122 3-118 3-108L-4-102L-16-104Z',G?C:'#7a3fb0');line(c,[-15,-104,-4,-102,3,-108],D,1.7);
  if(!G){c.globalAlpha=.5;line(c,[13,-138,13,-131],'#ffd9a0',1.4);line(c,[16,-112,17,-97,11,-77],'#ffb27a',1.6);c.globalAlpha=1}
  c.restore();c.globalAlpha=1;
}
function arm(x,y,a,b,col,skin,gold,wp){c.save();c.translate(x,y);c.rotate(a);poly(c,[0,-6,25,-4.6,25,4.6,0,6],col);c.translate(24,0);c.rotate(b);poly(c,[-3,-5.6,20,-6.5,22,6.5,-3,4.6],col);line(c,[20,-6.4,21.5,6.4],gold,2);c.fillStyle=skin;c.beginPath();c.arc(26,0,4.6,0,TAU);c.fill();
  c.translate(27,0);if(wp==='dagger'){poly(c,[2,-3,20,-3,32,0,20,3.4,2,3],'#f0d8ff');poly(c,[2,0,32,0,20,3.4,2,3],'#a869e0');c.fillStyle=gold;c.fillRect(0,-6,3,12)}
  else if(wp==='sword'){poly(c,[4,-3,54,-2,66,1,54,3.4,4,3],'#f3e2ff');poly(c,[4,.6,66,1,54,3.4,4,3],'#9a5cd0');c.fillStyle=gold;c.beginPath();c.ellipse(3,0,3.6,9,0,0,TAU);c.fill()}
  else{poly(c,[-2,-6,28,-6,28,-1,8,0,4,9,-3,8],'#5b3a30');poly(c,[4,-7,30,-7,30,-2.5,4,-2.5],'#e0c7a0');c.fillStyle=gold;c.fillRect(26,-8.4,4,7)}c.restore()}

/* ---- Boss: Basaltkoloss, eigener Entwurf. Blickt nach links. ---- */
const CR='255,132,48';
function crack(a,w,al){c.globalAlpha=al*.35;line(c,a,'#ff6a1e',w*3.4);c.globalAlpha=al;line(c,a,'#ffb35a',w);c.globalAlpha=1}
function boss(){
  const br=still?0:sin(t*1.25),st=clamp((t-stagger)/.42,0,1),kick=st<1?bell(st)*13:0;
  const sp=(t-slam)/2.1;let raise=0,smash=0;if(sp>0&&sp<1){raise=sp<.45?out(sp/.45):sp<.56?1-inn((sp-.45)/.11):0;smash=sp>=.45&&sp<.56?1:sp>=.56?1-(sp-.56)/.44:0}
  const fall=dead?clamp((t-dead)/1.5,0,1):0,al=1-(fall>.55?(fall-.55)/.45:0);
  c.save();c.translate(bx+kick,GY+18+inn(fall)*70);c.scale(.82,.82);if(al<=0){c.restore();return}
  c.save();c.scale(1,.15);c.fillStyle=`rgba(8,2,5,${.6*al})`;c.beginPath();c.arc(0,0,190,0,TAU);c.fill();c.restore();
  c.globalAlpha=al;const puls=(still?.8:.72+.28*sin(t*2.4))*(1-fall*.7)+(1-hpShow)*.15,layer=c.globalAlpha;
  const lit='#8a5145',mid='#4a2a31',dk='#25141d',rim='#f0a063';
  c.lineJoin='round';
  // schwebende Splitter
  for(let i=0;i<7;i++){const a=i/7*PI+.15,r=196+(i%2)*22,x=24+cos(a)*r,y=-205-sin(a)*(110+(i%3)*14)+(still?0:sin(t*1.1+i)*7)+fall*140;c.save();c.translate(x,y);c.rotate(a*.6+i+(still?0:sin(t*.5+i)*.12));const s=.7+(i%3)*.28;c.scale(s,s);poly(c,[-13,-20,6,-28,17,-4,5,25,-12,14],mid);poly(c,[-13,-20,6,-28,0,0],lit);poly(c,[0,0,17,-4,5,25],dk);c.restore();c.globalAlpha=al}
  // hinterer Arm
  c.save();c.translate(100,-228-br*3);c.rotate(-.2-raise*.5+smash*.12);poly(c,[-30,-26,34,-32,56,36,44,96,2,92,-20,34],lg(c,-30,0,56,0,'#3a2029','#1b0e16'));c.translate(24,88);c.rotate(.28);poly(c,[-32,-8,32,-10,46,58,34,112,-30,114,-44,56],lg(c,-40,0,44,0,'#4a2931','#1d1018'));poly(c,[-32,-8,-44,56,-30,114,-10,60],'#5d3439');c.restore();
  // Beine
  poly(c,[-78,-118,-4,-126,-10,-60,-22,-2,-104,0,-110,-26,-88,-62],lg(c,-110,0,0,0,lit,mid,dk));poly(c,[-88,-62,-10,-60,-22,-2,-60,-20],dk);poly(c,[-78,-118,-88,-62,-110,-26,-70,-58],'#a3614c');
  poly(c,[8,-126,84,-116,98,-58,112,-20,104,2,24,0,14,-58],lg(c,8,0,112,0,mid,dk));poly(c,[14,-58,24,0,60,-6,52,-60],'#5c333a');
  c.translate(0,smash*8);
  // Rumpf
  c.save();c.translate(0,br*2.4);c.rotate(-raise*.05+smash*.07);
  poly(c,[-92,-122,-118,-186,-104,-258,-40,-302,52,-306,128,-272,142,-204,104,-140,76,-108,-60,-106],lg(c,-118,-200,142,-160,'#7a463f',mid,'#1d0f18'));
  poly(c,[-104,-258,-40,-302,-14,-262,-66,-222],'#b5714f');poly(c,[-118,-186,-104,-258,-66,-222,-72,-170],'#8f5446');poly(c,[-66,-222,-14,-262,30,-236,18,-176,-34,-160,-72,-170],'#5d353a');
  poly(c,[30,-236,52,-306,128,-272,142,-204,82,-196],'#38202a');poly(c,[18,-176,82,-196,104,-140,76,-108,12,-120],'#26141e');poly(c,[-72,-170,-34,-160,-24,-112,-60,-106,-92,-122],'#6e4040');
  line(c,[-118,-186,-104,-258,-40,-302,52,-306],rim,2.6);
  // Kern
  c.globalCompositeOperation='lighter';glow(-22,-206,74+puls*18,EMB,.8*puls*al);c.globalCompositeOperation='source-over';c.globalAlpha=al;
  poly(c,[-46,-210,-22,-236,4,-212,-6,-184,-34,-182],'#ff8a30');poly(c,[-36,-210,-22,-225,-6,-210,-14,-194,-30,-193],'#ffe6a8');
  crack([-46,-210,-72,-200,-92,-212,-108,-206],2.4,puls*al);crack([4,-212,34,-222,48,-252,84,-262],2.4,puls*al);crack([-34,-182,-44,-150,-30,-132,-40,-112],2.4,puls*al);crack([-6,-184,26,-164,40,-136,70,-128],2,puls*al);crack([-22,-236,-30,-262,-12,-286],2,puls*al);c.globalAlpha=al;
  // Kristallrücken
  [[60,-300,.35,1.25],[98,-282,.62,1.05],[24,-306,.1,1],[128,-250,.95,.85]].forEach(k=>{c.save();c.translate(k[0],k[1]);c.rotate(k[2]);c.scale(k[3],k[3]);poly(c,[-14,12,-10,-50,2,-78,13,-44,15,12],lg(c,0,-78,0,12,'#ffcf7a','#c2432a','#3c1a24'));poly(c,[2,-78,13,-44,15,12,3,12],'rgba(40,10,20,.45)');c.restore()});
  // Kopf
  c.save();c.translate(-62,-296+br*1.6);c.rotate(raise*.14-smash*.1-kick*.012);
  poly(c,[-46,8,-52,-22,-30,-50,14,-54,40,-26,34,14,2,30,-28,28],lg(c,-52,0,40,0,'#a4604a',mid,dk));poly(c,[-52,-22,-30,-50,14,-54,-10,-28],'#c98458');poly(c,[-28,28,2,30,34,14,2,8],dk);poly(c,[-46,8,-20,2,-14,14,-28,28],'#7d483f');
  // Hörner
  const horn=(x,y,r,s)=>{c.save();c.translate(x,y);c.rotate(r);c.scale(s,s);c.beginPath();c.moveTo(-13,4);c.quadraticCurveTo(-22,-46,-62,-66);c.quadraticCurveTo(-14,-66,13,0);c.closePath();c.fillStyle=lg(c,-60,-66,10,0,'#ffd58a','#b04a2c','#3a1a22');c.fill();c.restore()};
  horn(-20,-44,.1,1);horn(22,-46,.85,1.1);
  c.globalCompositeOperation='lighter';glow(-32,-10,26,EMB,puls*al);glow(-6,-12,20,EMB,.8*puls*al);c.globalCompositeOperation='source-over';c.globalAlpha=al;
  poly(c,[-44,-12,-24,-6,-28,-14],'#fff0b8');poly(c,[-14,-8,4,-16,-10,-16],'#ffe09a');line(c,[-36,14,-22,10,-8,15,6,10],'#ff8a30',2.4);c.restore();c.globalAlpha=al;
  c.restore();
  // vorderer Arm
  c.save();c.translate(-86,-240+br*2);c.rotate(.16+raise*1.25-smash*.35);
  poly(c,[-44,-32,24,-42,42,6,30,86,-26,90,-46,30],lg(c,-46,0,42,0,'#b06a4e','#5d353a',dk));poly(c,[-44,-32,24,-42,4,-8,-34,2],'#d08f5e');line(c,[-46,30,-44,-32,24,-42],rim,2.4);crack([-30,20,-8,34,-12,62,8,82],2.2,puls*al);c.globalAlpha=al;
  c.translate(2,82);c.rotate(-.24+raise*.5);poly(c,[-38,-10,34,-12,54,52,40,118,-36,124,-56,58],lg(c,-56,0,54,0,'#9c5b48','#4d2b33','#1f1119'));poly(c,[-38,-10,-56,58,-36,124,-12,64],'#bd7852');poly(c,[-36,124,40,118,30,146,-24,150],'#2b1720');for(let i=0;i<3;i++)line(c,[-18+i*18,122,-15+i*17,148],'#120810',3);line(c,[-38,-10,-56,58,-36,124],rim,2.4);crack([-20,14,-2,44,-16,76,4,108],2.4,puls*al);c.restore();
  if(st<1&&flash>0){c.globalCompositeOperation='lighter';glow(-10,-200,190,VIO,.45*(1-st))}
  c.restore();c.globalAlpha=1;c.globalCompositeOperation='source-over';
  if(sp>=.56&&!boss.hit){boss.hit=1;shake=still?0:7;for(let i=0;i<16;i++)parts.push({x:bx-150+rnd(-40,40),y:GY+16,vx:rnd(-170,130),vy:rnd(-250,-60),l:0,m:rnd(.4,.9),s:rnd(3,8),k:'rock'})}
  if(fall>.05&&!still&&Math.random()<.7)parts.push({x:bx+rnd(-120,120),y:GY-rnd(20,290),vx:rnd(-50,50),vy:rnd(-90,10),l:0,m:rnd(.5,1.1),s:rnd(3,9),k:Math.random()<.4?'em':'rock'});
}

/* ---- Effekte ---- */
const add=(d,f,hit)=>fxs.push({t,d,f,hit});
const HY=()=>GY-104,core=()=>[bx-30,GY-152];
function impact(x,y,n,k){stagger=t;flash=1;for(let i=0;i<n;i++)parts.push({x,y,vx:rnd(-190,150),vy:rnd(-190,90),l:0,m:rnd(.25,.6),s:rnd(2,6),k:k||'vio'})}
function shot(delay,x0,y0,x1,y1,s,arc){setT(delay,()=>add(.24,p=>{const q=p**1.3,x=mix(x0,x1,q),y=mix(y0,y1,q)-sin(q*PI)*(arc||0),a=Math.atan2(y1-y0-cos(q*PI)*PI*(arc||0),x1-x0);c.globalAlpha=.5;line(c,[x-cos(a)*70,y-sin(a)*70,x,y],'#b060ff',3.4*s);c.globalAlpha=1;blade(x,y,a,s,1)},()=>impact(x1,y1,5)))}
const timers=[];function setT(d,f){timers.push([t+d,f])}
function phantom(x,y,o,d,after){add(d,p=>{const al=p<.15?p/.15:p>.75?(1-p)/.25:1;c.globalCompositeOperation='lighter';glow(x,y-70,90,PINK,.3*al);c.globalCompositeOperation='source-over';o(p,al*.78)});if(after)after()}
const FX={
  auto(){pose={k:'throw',t,d:.36};const[a,b]=core();shot(.08,hx+58,HY()-4,a+rnd(-24,24),b+rnd(-34,40),.95,8);stock=Math.min(5,stock+.34)},
  fan(){pose={k:'wide',t,d:.5};const[a,b]=core();for(let i=0;i<5;i++)shot(.05+i*.035,hx-10,HY()-60+i*15,a+rnd(-30,30),b-60+i*30,1.15,60-i*22);stock=Math.min(5,stock+1)},
  storm(){pose={k:'wide',t,d:.5};const[a,b]=core();add(1.5,p=>{const al=bell(p)**.5;c.globalCompositeOperation='lighter';glow(a,b,120,VIO,.4*al);c.globalCompositeOperation='source-over';for(let i=0;i<8;i++){const g=i/8*TAU+p*15,r=66+i%2*30;blade(a+cos(g)*r*1.25,b+sin(g)*r*.62,g+PI/2,1.05,al)}});for(let i=1;i<5;i++)setT(i*.27,()=>impact(a+rnd(-40,40),b+rnd(-40,40),4))},
  sword(){pose={k:'point',t,d:.6};phantom(bx-190,GY+14,(p,al)=>{const q=clamp((p-.15)/.3,0,1),x=mix(bx-230,bx-140,out(q)),y=GY+14-bell(q)*88;hero(x,y,{arm:mix(-2.2,.7,q),off:mix(-1.9,.6,q),lean:mix(-.12,.3,bell(q)),weapon:'sword'},al,1.2);if(p>.34&&p<.66){const k=(p-.34)/.32;c.globalAlpha=1-k;c.strokeStyle='#ffd0ff';c.lineWidth=11*(1-k)+1;c.beginPath();c.arc(bx-96,GY-112,92,-1.9,-1.9+2.9*out(k));c.stroke();c.globalAlpha=1}},1.25);setT(.48,()=>impact(bx-50,GY-118,16,'pink'))},
  duel(){pose={k:'point',t,d:.55};const x=hx+130,y=GY+34,[a,b]=core();phantom(x,y,(p,al)=>hero(x,y,{arm:-.25,armB:.05,off:-.42,offB:.05,weapon:'pistol',kick:3},al,1.12),1.5);for(let i=0;i<8;i++)setT(.25+i*.11,()=>{const ty=b+rnd(-46,60),sx=x+74,sy=y-124;add(.12,p=>{c.globalAlpha=1-p;line(c,[mix(sx,a,p*.7),mix(sy,ty,p*.7),mix(sx,a,p*.7+.3),mix(sy,ty,p*.7+.3)],'#ffd7ff',4);c.globalCompositeOperation='lighter';glow(sx,sy,26,PINK,1-p);c.globalCompositeOperation='source-over';c.globalAlpha=1},()=>impact(a,ty,3,'pink'))})},
  warden(){pose={k:'wide',t,d:.6};const x=bx-168,y=GY+30;phantom(x,y,(p,al)=>{hero(x,y,{arm:sin(p*40)*.5-.3,off:-.8+sin(p*40)*.4,weapon:'sword'},al,1.12);for(let i=0;i<2;i++){const g=p*34+i*PI;c.save();c.translate(x+34,y-88);c.rotate(g);c.globalAlpha=al;c.fillStyle='#ffc8ff';c.beginPath();c.moveTo(24,-5);c.quadraticCurveTo(60,-36,72,4);c.quadraticCurveTo(50,-5,24,4);c.fill();c.strokeStyle='rgba(255,150,240,.5)';c.lineWidth=5;c.beginPath();c.arc(0,0,66,-1,-.1);c.stroke();c.restore()}c.globalAlpha=1},1.7);for(let i=1;i<7;i++)setT(.2+i*.2,()=>impact(bx-70+rnd(-30,30),GY-110+rnd(-40,40),4,'pink'))},
  harm(){pose={k:'throw',t,d:.6};const[a,b]=core();add(.4,p=>{c.globalCompositeOperation='lighter';glow(hx,HY()-20,110,VIO,bell(p));c.globalCompositeOperation='source-over'});for(let i=0;i<5;i++)shot(.12+i*.075,hx-40+i*8,HY()-96+i*16,a+rnd(-10,10),b-28+i*14,1.7,20);setT(.55,()=>{impact(a,b,24);ring(a,b,VIO)});stock=0},
  sorrow(){pose={k:'wide',t,d:.55};const[a,b]=core();for(let i=0;i<5;i++)setT(.08+i*.06,()=>{const x=a-80+i*42;add(.42,p=>{const q=out(clamp(p/.35,0,1)),al=p>.6?(1-p)/.4:1;blade(x,GY+30-q*(110+i%2*40),-PI/2,2,al)},0);impact(x,GY-50,5)});setT(.34,()=>ring(a,GY-20,PINK));stock=0},
  disso(){pose={k:'wide',t,d:.5};const[a,b]=core();for(let i=0;i<5;i++)shot(.05+i*.02,hx,HY()-50,a-50+i*25,b-50+i*22,1.3,70);setT(.3,()=>{ring(a,b,GOLD);ring(a,b,VIO);impact(a,b,14);shake=still?0:5});stock=0},
  shield(){pose={k:'wide',t,d:.5};add(1.3,p=>{const al=bell(p)**.4;for(let i=0;i<6;i++){const g=i/6*TAU+p*7;blade(hx+8+cos(g)*66,HY()+14+sin(g)*20,-PI/2+cos(g)*.3,1.35,al*(sin(g)>0?1:.55))}});stock=0},
  rift(){pose={k:'point',t,d:.8};const[a,b]=core();shake=still?0:5;add(2.1,p=>{const al=bell(p)**.35,x=hx+120,y=GY-150;c.globalCompositeOperation='lighter';glow(x,y,130,VIO,.8*al);c.globalCompositeOperation='source-over';c.save();c.translate(x,y);c.scale(.36,1);c.fillStyle='#1a0630';c.beginPath();c.arc(0,0,92*al,0,TAU);c.fill();c.strokeStyle='#e7a6ff';c.lineWidth=6;c.stroke();c.restore()});for(let i=0;i<22;i++)shot(.2+i*.07,hx+120,GY-150+rnd(-64,64),a+rnd(-40,50),b+rnd(-80,80),1.05,0)},
  heal(){pose={k:'up',t,d:.9};add(1.1,p=>{const al=bell(p);c.globalCompositeOperation='lighter';glow(hx,HY(),130,PINK,.7*al);c.globalCompositeOperation='source-over';c.save();c.translate(hx,GY+16);c.scale(1,.24);c.rotate(p*2);c.strokeStyle='#ffc4ff';c.globalAlpha=al;c.lineWidth=6;c.beginPath();c.arc(0,0,74,0,TAU);c.stroke();for(let i=0;i<3;i++){c.rotate(TAU/3);c.strokeRect(-38,-38,76,76)}c.restore();c.globalAlpha=1});for(let i=0;i<14;i++)parts.push({x:hx+rnd(-50,50),y:GY+10,vx:0,vy:rnd(-190,-70),l:0,m:rnd(.6,1.1),s:rnd(2,5),k:'pink'})},
  swap(){pose={k:'swap',t,d:.35};add(.35,p=>{c.globalAlpha=1-p;c.strokeStyle='#ffe2a0';c.lineWidth=5*(1-p);c.beginPath();c.arc(hx+16,HY()+10,30+60*out(p),-1.6,1.2);c.stroke();c.globalAlpha=1})}
};
function ring(x,y,rgb,flach){add(.5,p=>{c.globalAlpha=1-p;c.strokeStyle=`rgb(${rgb})`;c.lineWidth=12*(1-p)+1;c.beginPath();c.ellipse(x,y,30+150*out(p),(20+100*out(p))*(flach?.24:1),0,0,TAU);c.stroke();c.globalAlpha=1})}

/* ---- Figuren: eigene Entwürfe, je Klasse ein Stil. Waffe kommt aus dem Build (st = [de,en,[Waffen],Fernkampf,Form,Element]) ---- */
const GRN='70,255,165';
const EL=['255,120,40','70,170,255','190,130,255','200,160,80'];
const ART={ // a hell, b dunkel, c Akzent, m Metall/Rand, g Leuchtfarbe, t Hintergrund-Ton
 Warrior:{a:'#8f3327',b:'#3c1613',c:'#c9583a',m:'#dcb25c',s:'#6d6a6d',g:'255,140,60',kopf:'helm',schulter:2,umhang:.55,panzer:1,t:0},
 Guardian:{a:'#dcd3bd',b:'#6b6472',c:'#3f7fc4',m:'#e3b75a',s:'#c9c2b4',g:'110,200,255',kopf:'krone',schulter:2,umhang:.95,panzer:1,t:'rgba(40,86,150,.5)'},
 Revenant:{a:'#4a3238',b:'#1f1418',c:'#a3262c',m:'#b9987a',s:'#5b4a4c',g:'255,80,90',kopf:'binde',schulter:1,umhang:.7,panzer:1,t:'rgba(120,24,36,.5)'},
 Ranger:{a:'#5d6b3a',b:'#2a321d',c:'#a67c3d',m:'#cdb27a',s:'#6a4f33',g:'170,240,90',kopf:'kapuze',schulter:0,umhang:.8,t:'rgba(58,104,44,.55)'},
 Thief:{a:'#3a3442',b:'#17141d',c:'#a3243f',m:'#b9b2c4',s:'#4d4456',g:'255,90,150',kopf:'schal',schulter:0,umhang:.5,t:'rgba(74,38,92,.55)'},
 Engineer:{a:'#8a5a2f',b:'#3d2817',c:'#d99b3a',m:'#e0c07a',s:'#70492a',g:'255,200,80',kopf:'brille',schulter:1,umhang:0,mantel:1,t:'rgba(150,96,30,.4)'},
 Elementalist:{a:'#c94f33',b:'#5b1f25',c:'#f0a94c',m:'#ffe0a0',s:'#8b3530',g:EL[0],kopf:'haar',schulter:0,umhang:.45,robe:1,t:0},
 Mesmer:{a:'#6d36a0',b:'#24103c',c:'#c25cb0',m:'#e3b75a',s:'#3a1a58',g:'215,120,255',kopf:'maske',schulter:0,umhang:.75,mantel:1,t:'rgba(92,36,120,.4)'},
 Necromancer:{a:'#33524b',b:'#14211f',c:'#5b8175',m:'#d8caa2',s:'#2a4039',g:GRN,kopf:'schaedel',schulter:3,umhang:1,robe:1,t:'rgba(24,110,104,.62)'}};
let S0=ART.Warrior,wst=['','',['sword'],0,0],prof='',G='255,140,60',alt=0,hxT=300;
const far=()=>!!wst[3],W1=()=>wst[2][0]||'sword',ZWEI=/greatsword|spear|staff|hammer|rifle|bow|scythe|flame/;
function limb(x0,y0,x1,y1,b,w0,w1,col){const mx=(x0+x1)/2,my=(y0+y1)/2,l=Math.hypot(x1-x0,y1-y0)||1,ex=mx-(y1-y0)/l*b,ey=my+(x1-x0)/l*b;c.lineCap='round';c.lineJoin='round';c.strokeStyle=col;c.lineWidth=w0;c.beginPath();c.moveTo(x0,y0);c.lineTo(ex,ey);c.stroke();c.lineWidth=w1;c.beginPath();c.moveTo(ex,ey);c.lineTo(x1,y1);c.stroke()}
const gl=a=>`rgba(${G},${a})`;
function shaft(a,b,w,col){poly(c,[a,-w,b,-w,b,w,a,w],col||'#4a3527');line(c,[a,-w+.6,b,-w+.6],'rgba(255,225,170,.45)',1)}
function edge(p,g0,g1){poly(c,p,lg(c,p[0],0,p[4]||60,0,g0||'#6b7280',g1||'#f1f5f8'))}
const WAF={
 dagger(){edge([3,-3.4,22,-3.4,35,0,22,3.4,3,3.4]);poly(c,[3,0,35,0,22,3.4,3,3.4],'rgba(10,14,24,.35)');c.fillStyle=S0.m;c.fillRect(0,-6,3.4,12)},
 sword(){edge([4,-3.6,56,-3,70,0,56,3.6,4,3.6]);poly(c,[4,.4,70,0,56,3.6,4,3.6],'rgba(10,14,24,.38)');line(c,[8,-.4,54,-.4],gl(.9),1.6);c.fillStyle=S0.m;poly(c,[0,-10,5,-10,5,10,0,10],S0.m)},
 greatsword(){shaft(-26,10,3);c.fillStyle=S0.m;c.beginPath();c.arc(-28,0,5,0,TAU);c.fill();poly(c,[8,-16,16,-9,16,9,8,16,12,0],S0.m);edge([15,-9,104,-8,132,0,104,8.5,15,9],'#4d5563','#eef4f8');poly(c,[15,1,132,0,104,8.5,15,9],'rgba(10,14,24,.42)');line(c,[22,-.4,110,-.4],gl(.95),2.4)},
 spear(){shaft(-74,86,2.6);poly(c,[-90,0,-74,-5,-74,5],S0.m);c.fillStyle=S0.m;for(let i=0;i<3;i++)c.fillRect(70+i*5,-4.6,2.4,9.2);poly(c,[84,-5,95,-15,100,-6,136,0,100,6,95,15,84,5],lg(c,84,0,136,0,'#4d5563','#f4f8fb'));line(c,[90,0,124,0],gl(.95),2.2)},
 staff(){shaft(-72,78,2.8,'#5a4130');c.strokeStyle=S0.m;c.lineWidth=4;c.beginPath();c.arc(90,0,13,.6,TAU-.6);c.stroke();c.globalCompositeOperation='lighter';glow(90,0,26,G,c.globalAlpha);c.globalCompositeOperation='source-over';c.fillStyle='#fff';c.beginPath();c.arc(90,0,5,0,TAU);c.fill()},
 hammer(){shaft(-48,74,3.2);poly(c,[66,-26,92,-26,98,-18,98,18,92,26,66,26,60,16,60,-16],lg(c,60,0,98,0,S0.s,'#c9c4c0'));poly(c,[66,4,98,4,98,18,92,26,66,26,60,16],'rgba(10,10,18,.4)');c.fillStyle=gl(.95);c.fillRect(72,-20,4,40);poly(c,[74,0,112,-4,120,0,112,4],S0.m)},
 axe(){shaft(-10,44,2.6);poly(c,[28,-4,24,-24,42,-30,56,-18,54,0,44,-4],lg(c,24,-28,56,0,'#5b6470','#f1f5f8'));line(c,[24,-24,42,-30,56,-18,54,0],gl(.8),2);poly(c,[30,4,34,14,44,4],S0.m)},
 mace(){shaft(-8,34,2.8);c.fillStyle='#7a7f8a';c.beginPath();c.arc(42,0,11,0,TAU);c.fill();for(let i=0;i<7;i++){const a=i/7*TAU;poly(c,[42+cos(a-.25)*10,sin(a-.25)*10,42+cos(a)*18,sin(a)*18,42+cos(a+.25)*10,sin(a+.25)*10],S0.m)}c.fillStyle=gl(.9);c.beginPath();c.arc(42,0,4,0,TAU);c.fill()},
 scepter(){shaft(-10,30,2.6,'#5a4130');poly(c,[28,-7,36,-12,34,0,36,12,28,7],S0.m);c.globalCompositeOperation='lighter';glow(42,0,22,G,c.globalAlpha);c.globalCompositeOperation='source-over';poly(c,[34,0,42,-7,52,0,42,7],'#fff')},
 torch(){shaft(-8,24,3);poly(c,[22,-6,32,-8,32,8,22,6],S0.m);c.globalCompositeOperation='lighter';glow(42,0,28,G,c.globalAlpha);glow(50,still?0:sin(t*11)*4,17,'255,220,150',c.globalAlpha);c.globalCompositeOperation='source-over'},
 pistol(){poly(c,[-3,-6,30,-6,30,-.5,9,1,5,10,-3,9],'#5b3a30');poly(c,[4,-7.4,33,-7.4,33,-2.4,4,-2.4],lg(c,4,0,33,0,'#8d8f96','#e9e4da'));c.fillStyle=S0.m;c.fillRect(28,-9,4,8)},
 rifle(){poly(c,[-34,-4,-10,-7,22,-6,22,3,-6,4,-32,11],'#5b3a30');poly(c,[4,-8,78,-7,78,-2,4,-1],lg(c,4,0,78,0,'#6d7078','#e5e0d6'));poly(c,[14,-13,38,-13,38,-9,14,-9],S0.m);c.fillStyle=gl(.95);c.fillRect(66,-9,5,9)},
 shield(){c.save();c.scale(.62,1);c.beginPath();c.moveTo(0,-32);c.quadraticCurveTo(30,-26,28,2);c.quadraticCurveTo(22,28,0,38);c.quadraticCurveTo(-22,28,-28,2);c.quadraticCurveTo(-30,-26,0,-32);c.fillStyle=S0.m;c.fill();c.scale(.82,.84);c.fillStyle=S0.c;c.fill();c.restore();c.fillStyle='#fff';c.beginPath();c.arc(0,0,5,0,TAU);c.fill()},
 focus(){c.globalCompositeOperation='lighter';glow(16,-8,28,G,c.globalAlpha);c.globalCompositeOperation='source-over';c.save();c.translate(16,-8+(still?0:sin(t*3)*3));c.rotate(still?.4:t);poly(c,[-9,0,0,-13,9,0,0,13],S0.m);poly(c,[-5,0,0,-8,5,0,0,8],'#fff');c.restore()},
 warhorn(){c.beginPath();c.moveTo(-4,-3);c.quadraticCurveTo(24,-4,38,-22);c.lineTo(50,-8);c.quadraticCurveTo(30,8,-4,4);c.closePath();c.fillStyle='#e6d8b8';c.fill();line(c,[38,-22,50,-8],S0.m,4)},
 longbow(k){bogen(60,k)},shortbow(k){bogen(42,k)},
 scythe(){shaft(-70,92,3,'#12322b');c.beginPath();c.moveTo(84,-6);c.quadraticCurveTo(122,14,112,96);c.quadraticCurveTo(98,42,76,12);c.closePath();c.fillStyle=lg(c,90,0,112,96,gl(.4),'#eafff5');c.fill();c.strokeStyle=gl(1);c.lineWidth=2;c.stroke()},
 gunsaber(){shaft(-16,8,3.4,'#33302f');edge([10,-6,72,-8,96,0,72,7,10,7],'#3c414c','#e8edf2');poly(c,[4,-12,44,-12,44,-6,4,-6],'#8c6a3a');c.fillStyle=gl(1);c.fillRect(40,-13,6,8);line(c,[18,1,82,0],gl(1),3);poly(c,[2,-10,8,-10,8,11,2,11],S0.m)},
 grenade(){for(const[x,y]of[[8,-2],[20,6]]){c.fillStyle='#3b3f45';c.beginPath();c.arc(x,y,8,0,TAU);c.fill();c.fillStyle=gl(1);c.beginPath();c.arc(x,y,3,0,TAU);c.fill();line(c,[x,y-8,x+3,y-13],S0.m,2)}},
 bomb(){c.fillStyle='#2b2d33';c.beginPath();c.arc(16,2,17,0,TAU);c.fill();line(c,[22,-13,28,-22,36,-22],S0.m,3);c.globalCompositeOperation='lighter';glow(37,-22,14,'255,190,90',c.globalAlpha);c.globalCompositeOperation='source-over';c.fillStyle='rgba(255,255,255,.25)';c.beginPath();c.arc(10,-5,5,0,TAU);c.fill()},
 flame(){poly(c,[-24,-6,30,-9,58,-5,58,5,30,9,-24,8],'#6b4a35');poly(c,[30,-9,58,-5,58,5,30,9],S0.m);c.globalCompositeOperation='lighter';glow(66,0,22,'255,150,50',c.globalAlpha);c.globalCompositeOperation='source-over'},
 med(){poly(c,[-4,-9,26,-9,26,9,-4,9],'#dfe6e6');c.fillStyle='#c2392f';c.fillRect(8,-6,6,12);c.fillRect(5,-3,12,6)},
 book(){c.save();c.rotate(-.25);poly(c,[0,-15,22,-18,22,12,0,15],'#f3ead2');poly(c,[22,-18,44,-15,44,15,22,12],'#d9cba6');line(c,[22,-18,22,12],S0.m,2.4);c.globalCompositeOperation='lighter';glow(22,-16,34,G,c.globalAlpha*.8);c.globalCompositeOperation='source-over';c.restore()},
 orb(){c.globalCompositeOperation='lighter';glow(12,0,34,G,c.globalAlpha);c.globalCompositeOperation='source-over';c.fillStyle='#eafff5';c.beginPath();c.arc(12,0,6,0,TAU);c.fill()}
};
function bogen(r,k){c.save();c.lineCap='round';c.strokeStyle=S0.s;c.lineWidth=6;c.beginPath();c.moveTo(-14,-r);c.quadraticCurveTo(24,-r*.45,8,0);c.quadraticCurveTo(24,r*.45,-14,r);c.stroke();c.strokeStyle=S0.m;c.lineWidth=2;c.stroke();const z=-14-22*(k||0);c.strokeStyle='#f6ecd8';c.lineWidth=1.3;c.beginPath();c.moveTo(-14,-r);c.lineTo(z,0);c.lineTo(-14,r);c.stroke();if(k){line(c,[z,0,42,0],'#fff',2.4);c.globalCompositeOperation='lighter';glow(40,0,14,G,1);c.globalCompositeOperation='source-over'}c.restore()}
function flames(n,w,h,al){c.globalCompositeOperation='lighter';for(let i=0;i<n;i++){const a=still?i*.7:t*3+i*1.9,x=(i/(n-1)-.5)*w+sin(a)*5,hh=h*(.6+.4*sin(a*1.7+i));glow(x,-hh*.5+sin(a)*4,h*.42,G,al*(.25+.2*sin(a*1.3)))}c.globalCompositeOperation='source-over'}
function kopf(F,w,w2,k){const Z=S0,sk='#e4b594';
  const K=Z.kopf;c.save();c.translate(3,-112);
  if(K==='haar'){c.beginPath();c.moveTo(-10,-20);c.bezierCurveTo(-30,-22,-34-w,-2,-46-w2-k*.6,12);c.bezierCurveTo(-28,10,-20,8,-8,0);c.fillStyle=lg(c,-46,10,0,-24,gl(.9),'#7a2b1e');c.fill()}
  if(K==='maske'){c.beginPath();c.moveTo(-9,-22);c.bezierCurveTo(-26,-22,-30-w,-6,-40-w2-k*.5,8);c.bezierCurveTo(-26,6,-18,4,-7,-4);c.fillStyle='#5b2038';c.fill()}
  if(/haar|maske|binde|brille|krone/.test(K)){path(c,'M-4 6L7 6L8-6L-3-6Z',sk);path(c,'M-8-14C-9-26 11-29 13-16L15-11L13-9L12-2C8 3 0 2-5-3Z',F?gl(.8):sk);path(c,'M-12-8C-15-32 11-34 15-18C8-22 4-18 0-16C-2-11-4-9-5-3C-9-4-11-5-12-8Z',{haar:'#a63a22',maske:'#5b2038',binde:'#2a2022',brille:'#7a5230',krone:'#d9c07c'}[K])}
  if(K==='maske')path(c,'M0-16L15-15L14-10L6-9Z','#f0dcff');
  if(K==='binde'){path(c,'M-11-17L15-18L15-9L-10-8Z',S0.c);c.beginPath();c.moveTo(-10,-13);c.quadraticCurveTo(-26,-14-w,-36-w2-k*.4,-4);c.lineTo(-30-w2-k*.4,2);c.quadraticCurveTo(-22,-6,-10,-8);c.fillStyle=S0.c;c.fill();c.globalCompositeOperation='lighter';glow(9,-13,12,G,.8);c.globalCompositeOperation='source-over'}
  if(K==='brille'){path(c,'M-12-24C-8-34 10-34 15-23L-12-20Z','#5e3a1e');c.fillStyle=S0.m;c.beginPath();c.arc(8,-14,6,0,TAU);c.fill();c.fillStyle='#9fe7ff';c.beginPath();c.arc(9,-14,3.8,0,TAU);c.fill();line(c,[-10,-15,2,-14],'#3d2817',3)}
  if(K==='krone'){poly(c,[-10,-22,-12,-34,-3,-27,3,-37,8,-27,16,-32,14,-21],S0.m);c.strokeStyle=gl(.75);c.lineWidth=2.4;c.beginPath();c.ellipse(1,-24,25,25,0,0,TAU);c.stroke()}
  if(K==='helm'){path(c,'M-13 5C-20-28-4-38 6-35C18-32 20-20 18-8L14 5L3 9Z',lg(c,-16,-20,20,-10,'#4b4a50','#8a868a','#d6d0cb'));path(c,'M5-17L19-15L17-8L8-9Z','#160c0c');c.globalCompositeOperation='lighter';glow(14,-12,9,G,.8);c.globalCompositeOperation='source-over';c.beginPath();c.moveTo(8,-34);c.quadraticCurveTo(-14,-56-w,-36-w2,-30);c.quadraticCurveTo(-16,-38,-7,-28);c.closePath();c.fillStyle=S0.c;c.fill();line(c,[3,-35,3,-18],S0.m,2.4)}
  if(/kapuze|schal/.test(K)){path(c,'M-1-26L17-22L15-2L6 5L-4 2Z',sk);c.beginPath();c.moveTo(-16,9);c.bezierCurveTo(-25,-20,-12,-39,5,-36);c.bezierCurveTo(16,-34,21,-24,20,-17);c.lineTo(8,-20);c.lineTo(2,-8);c.lineTo(4,12);c.closePath();c.fillStyle=lg(c,-20,-20,20,-10,S0.b,S0.a);c.fill();line(c,[5,-36,16,-31,20,-18],S0.m,1.5);
    path(c,'M9-17L17-16L16-13L10-13Z','#1a1414');if(K==='schal'){path(c,'M2-10L17-9L15 2L4 8L-2 4Z',S0.c);c.beginPath();c.moveTo(-6,4);c.quadraticCurveTo(-26,-2-w,-44-w2-k*.6,8);c.lineTo(-38-w2-k*.6,14);c.quadraticCurveTo(-22,8,-4,12);c.fillStyle=S0.c;c.fill()}else poly(c,[-12,-30,-26,-46,-22,-28],gl(.85))}
  if(K==='schaedel'){c.beginPath();c.moveTo(-17,8);c.bezierCurveTo(-27,-22,-12,-42,6,-38);c.bezierCurveTo(17,-35,22,-24,21,-14);c.lineTo(17,8);c.lineTo(2,13);c.closePath();c.fillStyle=lg(c,-20,-20,20,-10,F?'#04110f':S0.b,F?'#0b2a25':S0.a,F?'#178064':S0.c);c.fill();poly(c,[6,-28,19,-22,18,-4,12,5,4,0,1,-15],'#030807');poly(c,[8,-9,18,-9,16,1,11,6,8,1],F?'#7dffcf':S0.m);for(let i=0;i<3;i++)line(c,[10+i*2.4,-3,10+i*2.2,2],'#1a2320',1);c.globalCompositeOperation='lighter';glow(13,-16,F?17:11,G,1);c.globalCompositeOperation='source-over';poly(c,[7,-18,12,-15,8,-14],'#eafff5');poly(c,[14,-15,19,-18,17,-13],'#eafff5');line(c,[6,-38,17,-33,21,-22,20,-10],F?gl(1):'#9cc7b4',1.6)}
  c.restore()}
function kaempfer(x,y,P,gh){
  const Z=S0,F=wst[4]===1,L=wst[4]===2,sc=F?1.36:1.2,w=still?0:sin(t*2)*4.5,w2=still?0:sin(t*2+1.2)*6.5,k=P.kick||0,al=gh||1,wp=wst[2],zwei=ZWEI.test(W1()),um=Z.umhang;
  c.save();c.translate(x,y+(P.bob||0));c.globalAlpha=al;
  if(!gh){c.save();c.scale(1,.18);c.fillStyle='rgba(5,5,8,.6)';c.beginPath();c.arc(0,(6-(P.bob||0))/.18,F?64:50,0,TAU);c.fill();c.restore()}
  c.scale(sc*(P.flip||1),sc);c.rotate(P.lean||0);if(F||L){if(F)c.translate(0,still?-5:-7+sin(t*2.4)*3);flames(8,86,118,.85*al);c.globalAlpha=al}
  const A=F?'#0b2a25':Z.a,B=F?'#04110f':Z.b,C=F?gl(.55):Z.c,M=F?gl(1):Z.m;
  if(um){c.beginPath();c.moveTo(-6,-108);c.bezierCurveTo(-28,-84,-40-k-w,-54,-66*um-k-w2,-8-60*(1-um));const z=Z.robe||Z.kopf==='schal'?[-56,-20,-50,-2,-38,-15,-30,2,-18,-13,-8,0]:[-50,-6,-36,-3,-22,-4,-8,-3];for(let i=0;i<z.length;i+=2)c.lineTo(z[i]*um-k*(1-i/14)-w*.7,z[i+1]-60*(1-um));c.lineTo(8,-80);c.closePath();c.fillStyle=lg(c,-66,0,0,-108,F?'rgba(4,40,34,.2)':B,B,C);c.fill()}
  // Beine
  if(!(F&&Z.robe)){const bein=(a,d,f,col,li)=>{poly(c,[a-7,-68,a+8,-68,d+7,-36,f+6,-4,f-6,-4,d-7,-36],col);poly(c,[f-7,-16,f+7,-16,f+8,-4,f+19,1,f+19,5,f-8,5],Z.panzer?Z.s:B);if(li){line(c,[d-6,-37,d+7,-39],M,3);line(c,[f-6,-16,f+7,-16],M,2)}};bein(-3,-13-k*.3,-20-k*.6,B,Z.panzer);bein(5,16,17,Z.panzer?Z.s:lg(c,0,-70,0,0,A,B),1)}
  // Hände: P.h1 [x,y,Winkel], P.h2
  const h1=P.h1,h2=P.h2,sp=zwei?({staff:40,spear:38,hammer:44,scythe:34}[W1()]||20):0;let hx2,hy2;
  if(zwei){const bow=/bow/.test(W1());hx2=bow?h1[0]-12-(P.zug||0)*24:h1[0]-cos(h1[2])*sp;hy2=bow?h1[1]:h1[1]-sin(h1[2])*sp}else{hx2=h2[0];hy2=h2[1]}
  if(!zwei){c.save();c.translate(hx2,hy2);c.rotate(h2[2]);if(wp[1]&&WAF[wp[1]])WAF[wp[1]]();else if(wp[0]==='orb')WAF.orb();c.restore();c.globalAlpha=al}
  limb(8,-101,hx2,hy2,9,12,9,Z.panzer&&!F?'#3a3338':B);
  // Rumpf
  if(Z.robe){c.beginPath();c.moveTo(-15,-108);c.lineTo(14,-108);c.bezierCurveTo(19,-84,12,-74,14,-62);const m=F?[30-w*.4,-14,20,-24,12-w*.5,-2,3,-20,-8-w,0,-15,-20,-29-w2*.6,-6]:[27-w*.3,-20,19,-26,13,-12,4,-22,-6-w*.4,-10,-14,-22,-27-w2*.5,-13];for(let i=0;i<m.length;i+=2)c.lineTo(m[i],m[i+1]);c.bezierCurveTo(-20,-50,-12,-72,-15,-108);c.closePath();c.fillStyle=F?lg(c,0,-108,0,0,'#0b2a25','#0a3a31',gl(.25)):lg(c,-22,0,24,0,B,A,C);c.fill();line(c,[14,-108,17,-86,13,-64,26,-22],M,1.7)}
  else{path(c,'M-15-112C-4-119 9-119 16-111L17-92L11-74L13-58L-12-58L-10-76L-17-96Z',lg(c,-16,0,17,0,B,A,Z.panzer?C:A));
    if(Z.panzer){path(c,'M-9-110C0-114 10-114 15-108L15-92L8-82L-6-84L-12-96Z',lg(c,-10,-112,16,-84,Z.s,'#e9e4dc'));line(c,[-12,-96,-6,-84,8,-82,15,-92],M,1.8);poly(c,[-13,-62,13,-62,20,-34,6,-42,0,-28,-7,-42,-19,-34],A);line(c,[-19,-34,-7,-42,0,-28,6,-42,20,-34],M,1.6)}
    else if(Z.mantel){c.beginPath();c.moveTo(-13,-74);c.bezierCurveTo(-20,-54,-27-w,-34,-34-w2-k*.6,-14);c.lineTo(-18-w,-17);c.lineTo(-9-w,-10);c.bezierCurveTo(-2,-34,4,-54,4,-74);c.closePath();c.fillStyle=lg(c,-34,-16,4,-76,B,A);c.fill();line(c,[-34-w2-k*.6,-14,-18-w,-17,-9-w,-10],M,1.6);path(c,'M3-76C9-62 19-50 24-38L15-43L11-32C6-50 0-60-2-76Z',B);line(c,[6,-112,9,-92,4,-74],M,1.6)}
    else{poly(c,[-13,-64,13,-64,17,-42,7,-49,1,-40,-6,-49,-18,-42],A);line(c,[-12,-108,12,-76],'#2a1b12',4);line(c,[-12,-109,12,-77],M,1.2)}}
  c.fillStyle=M;c.fillRect(-13,-70,27,4.6);c.beginPath();c.arc(5,-68,4,0,TAU);c.fill();
  if(Z.kopf==='brille'){poly(c,[-34,-108,-15,-112,-13,-72,-30,-68],'#5e4a3c');c.fillStyle=gl(.95);c.fillRect(-29,-98,8,18);line(c,[-34,-108,-30,-68],Z.m,2)}
  if(zwei||wp[0]){c.save();c.translate(h1[0],h1[1]);c.rotate(h1[2]);(WAF[F&&W1()==='orb'?'orb':W1()]||WAF.sword)(P.zug);c.restore();c.globalAlpha=al}
  kopf(F,w,w2,k);
  limb(-8,-101,h1[0],h1[1],-10,14,10,Z.panzer&&!F?Z.s:A);c.fillStyle=F?gl(.9):Z.panzer?Z.m:'#d9a985';c.beginPath();c.arc(h1[0],h1[1],5,0,TAU);c.arc(hx2,hy2,4.6,0,TAU);c.fill();
  if(Z.schulter===3)poly(c,[-23,-96,-20,-111,-34,-125,-13,-117,-8,-131,-2,-114,6,-104,-6,-95],F?'#1c8d6e':lg(c,-24,0,6,0,'#8f8465','#e6dab6'));
  else if(Z.schulter===2){path(c,'M-22-94C-28-116-8-126 3-114L5-102L-6-93Z',lg(c,-24,-118,5,-95,'#e9e4dc',Z.s));line(c,[-22,-94,-6,-93,5,-102],M,2.4);if(Z.kopf==='helm')poly(c,[-20,-112,-32,-126,-10,-119],M)}
  else if(Z.schulter===1){path(c,'M-20-96C-23-112-6-119 3-110L4-101L-7-94Z',Z.s);line(c,[-20,-96,-7,-94,4,-101],M,2)}
  c.restore();c.globalAlpha=1}
/* Haltung */
function kPose(){
  const p=clamp((t-pose.t)/pose.d,0,1),b=bell(p),w=W1(),zwei=ZWEI.test(w),bow=/bow/.test(w),gun=/rifle|pistol|flame/.test(w);
  const I=wst[4]===1?[30,-80,0]:bow?[34,-92,-.04]:w==='rifle'||w==='flame'?[24,-90,-.04]:w==='staff'?[26,-80,-1.25]:w==='spear'?[26,-78,far()?-1.1:-.32]:w==='hammer'?[24,-74,-1.05]:zwei?[25,-72,-.95]:w==='pistol'?[34,-90,-.05]:w==='book'?[24,-84,0]:[30,-78,-.55];
  const P={h1:[...I],h2:/pistol/.test(wst[2][1])?[36,-80,0]:/shield/.test(wst[2][1])?[30,-76,0]:[22,-70,.4],lean:.05,bob:still?0:sin(t*2)*1.5,kick:0,dx:0,flip:1,zug:0};
  if(p>=1||still)return P;const h=P.h1,g=P.h2;
  const sw=(a,z)=>{const q=p<.38?out(p/.38):p<.6?1:1-(p-.6)/.4;h[2]=p<.38?mix(I[2],a,q):p<.6?mix(a,z,inn((p-.38)/.22)):mix(I[2],z,q);h[0]=mix(I[0],p<.38?6:38,q);h[1]=mix(I[1],p<.38?-106:-72,q);P.lean=p<.38?-.12*q:.05+.2*q;P.dx=(p<.38?-8:32)*q;P.kick=b*14;if(!zwei){g[2]=mix(.4,p<.5?1.1:-.7,b);g[0]=mix(22,34,b)}};
  switch(pose.k){
   case'slash':sw(-2.4,.7);break;case'up':sw(1.1,-1.4);break;case'slam':sw(-2.6,.9);P.bob-=bell(clamp(p/.5,0,1))*24;break;
   case'thrust':{h[2]=mix(I[2],.02,Math.min(1,b*2));h[0]=I[0]+b*24;h[1]=mix(I[1],-86,b);P.lean=.05+b*.16;P.dx=b*30;P.kick=b*12;break}
   case'multi':{const q=Math.abs(sin(p*PI*4)),m=Math.min(1,b*3);h[2]=mix(I[2],sin(p*37)*.12,m);h[0]=I[0]+q*24*m;h[1]=mix(I[1],-86,m);g[2]=mix(.4,sin(p*31)*.2,m);g[0]=22+(1-q)*26*m;g[1]=mix(-70,-82,m);P.lean=.16*m;P.dx=q*22*m;P.kick=12*m;break}
   case'cast':h[2]=mix(I[2],bow||gun?-1.2:-1.5,b);h[1]=I[1]-b*28;h[0]=mix(I[0],22,b);g[1]=-70-b*40;g[2]=.4-b*1.4;P.bob-=b*5;P.kick=b*12;break;
   case'shoot':if(bow){P.zug=p<.55?out(p/.55):0;P.lean=-.03}else if(gun){const q=p<.2?p/.2:(1-p)/.8;h[0]-=q*7;h[2]-=q*.16;P.lean=.05-q*.07;g[0]-=q*5}else{h[2]=mix(I[2],w==='staff'?-.5:-.05,b);h[0]=mix(I[0],40,b);h[1]=mix(I[1],-90,b);P.lean=.05+.09*b}P.kick=b*6;break;
   case'throw':h[0]=p<.4?mix(I[0],0,out(p/.4)):mix(0,42,out((p-.4)/.6));h[1]=p<.4?mix(I[1],-116,p/.4):mix(-116,-82,(p-.4)/.6);P.lean=p<.4?-.08:.14*(1-p)+.05;P.kick=b*10;break;
   case'spin':{P.flip=cos(p*TAU*(pose.n||3))<0?-1:1;h[2]=-.12;h[0]=32;h[1]=-80;g[2]=3;g[0]=-18;P.kick=20;P.dx=b*(far()?0:40);break}
   case'charge':{const back=far()?-70:-150;h[2]=mix(I[2],.1,b);h[0]=I[0]+14*b;P.dx=(p<.8?mix(back,34,out(p/.8)):mix(34,0,(p-.8)/.2));P.lean=.28*(1-p*.6);P.kick=34*(1-p);P.bob-=bell(p)*18}
  }return P}
/* Begleiter: Wolf des Waldläufers, Mech des Ingenieurs */
let biss=-9;
function begleiter(){const p=clamp((t-biss)/.6,0,1),b=p<1&&!still?bell(p):0,x=hxT+(prof==='Mechanist'?-112:66)+b*70,y=GY+(prof==='Mechanist'?24:38);c.save();c.translate(x,y-b*26);const w=still?0:sin(t*3)*3;
  c.save();c.scale(1,.16);c.fillStyle='rgba(5,5,8,.5)';c.beginPath();c.arc(0,(b*26+4)/.16,prof==='Mechanist'?44:46,0,TAU);c.fill();c.restore();
  if(prof==='Mechanist'){c.scale(1.25,1.25);poly(c,[-26,-40,-8,-40,-6,0,-30,0],'#2f4a4d');poly(c,[8,-40,26,-40,32,0,8,0],'#3f6467');path(c,'M-36-108L28-116L42-78L24-38L-28-38L-44-74Z',lg(c,-44,0,42,0,'#24383b','#5d9a96','#bfe9dd'));poly(c,[-6,-126,20,-128,26,-112,-4,-110],'#7cc4b8');c.globalCompositeOperation='lighter';glow(16,-119,14,'120,255,220',1);glow(6,-78,30,'120,255,220',.7+.2*sin(t*3));c.globalCompositeOperation='source-over';limb(-36,-96,-48,-34+w,8,17,20,'#35575a');limb(34,-98,60+b*40,-56-b*26,-8,17,22,'#5d9a96');line(c,[-36,-108,28,-116,42,-78],'#e3c98a',2.4)}
  else if(who==='Ranger'){const f='#6f6a62',d='#37342f',h='#b7ae9c';path(c,'M-40-34C-58-40-66-54-72-60C-60-60-48-54-36-46Z',d);limb(-30,-26,-38,4,5,11,7,d);limb(20,-24,26+b*14,4-b*8,-5,10,6,d);path(c,'M-42-40C-28-54 10-54 30-46L40-36L26-20C6-14-22-14-40-22Z',lg(c,0,-52,0,-14,h,f,d));limb(-24,-24,-24-b*8,5,6,12,7,f);limb(26,-26,36+b*18,5-b*10,-5,11,7,f);path(c,'M22-44C26-62 42-66 52-58L74-48L72-42L56-38C44-30 30-30 22-44Z',lg(c,40,-62,48,-34,h,f));poly(c,[36,-60,34,-76,46,-62],f);poly(c,[44,-61,46,-76,54,-59],d);c.fillStyle=gl(1);c.beginPath();c.arc(56,-52,2.6,0,TAU);c.fill();line(c,[60,-41,72,-42],'#1a1614',1.6)}
  c.restore()}

/* ---- Effekte aller Klassen, nach Art des Skills ---- */
const ZL=()=>far()?core():[bx-88,GY-105],hit=(n,x,y)=>{const[a,b]=ZL();impact((x??a)+rnd(-18,28),(y??b)+rnd(-40,40),n,'gl')};
function cut(a0,a1,r,w,al,ox,oy,d){const col=G;add(d||.3,p=>{const q=out(clamp(p*1.7,0,1)),x=hx+(ox??26),y=GY-80+(oy||0);c.globalAlpha=(1-p)*(al||.85);c.fillStyle=`rgb(${col})`;const e=mix(a0,a1,q);c.beginPath();c.arc(x,y,r,a0,e,a1<a0);c.arc(x-w*.5,y,r-w*.75*(1-p*.6),e,a0,a1>=a0);c.closePath();c.fill();c.globalAlpha=(1-p)*.8;c.strokeStyle='#fff';c.lineWidth=2;c.beginPath();c.arc(x,y,r-1,a0,e,a1<a0);c.stroke();c.globalAlpha=1})}
function kreis(x,d){const s=rnd(0,6),rgb=G;add(d,p=>{const al=Math.min(1,p*7,(1-p)*5);c.save();c.translate(x,GY+20);c.scale(1,.2);c.globalAlpha=al*.55;c.fillStyle='#08060c';c.beginPath();c.arc(0,0,150,0,TAU);c.fill();c.globalAlpha=al;c.strokeStyle=`rgb(${rgb})`;c.lineWidth=7;c.stroke();c.rotate(s+p*4);c.lineWidth=4;c.beginPath();c.arc(0,0,112,0,TAU);for(let i=0;i<6;i++){const a=i/6*TAU;c.moveTo(cos(a)*112,sin(a)*112);c.lineTo(cos(a+2.09)*112,sin(a+2.09)*112)}c.stroke();c.restore();
   c.globalCompositeOperation='lighter';for(let i=0;i<9;i++){const q=(p*d*.8+i*.37)%1,a=i*2.4+s;glow(x+cos(a)*125,GY+16+sin(a)*22-q*110,26,rgb,al*(1-q)*.6)}c.globalCompositeOperation='source-over';c.globalAlpha=1})}
function smoke(n,col){for(let i=0;i<n;i++)parts.push({x:hx+rnd(-45,45),y:GY-rnd(-10,150),vx:rnd(-90,90),vy:rnd(-150,-10),l:0,m:rnd(.4,1),s:rnd(4,13),k:col})}
function whirl(p,n,r){const g=p*TAU*n,al=Math.min(1,p*6,(1-p)*6),x=hx+bell(p)*(far()?0:40);c.save();c.translate(x,GY-76);c.scale(1,.3);for(let j=0;j<3;j++){c.globalAlpha=al*(.85-j*.24);c.strokeStyle=['#fff',gl(.9),gl(.45)][j];c.lineWidth=[8,24,34][j];c.beginPath();c.arc(0,j*22,r-j*13,g-2.3+j*.3,g);c.stroke()}c.restore();c.globalAlpha=1}
const MUZ=()=>[hx+(/rifle|flame/.test(W1())?118:/bow/.test(W1())?82:/pistol/.test(W1())?82:74),GY-(/staff/.test(W1())?170:/scepter|dagger|book|orb/.test(W1())?116:103)];
function schuss(delay,sz,arc,dy){setT(delay,()=>{const[x0,y0]=MUZ(),[a,b]=core(),x1=a+rnd(-26,24),y1=b+(dy??rnd(-36,46)),bow=/bow/.test(W1()),gun=/pistol|rifle/.test(W1()),rgb=G;add(gun?.13:.24,p=>{const q=gun?p:p**1.2,x=mix(x0,x1,q),y=mix(y0,y1,q)-sin(q*PI)*(arc||0),an=Math.atan2(y1-y0-cos(q*PI)*PI*(arc||0),x1-x0);c.globalAlpha=.6;line(c,[x-cos(an)*(gun?130:70),y-sin(an)*(gun?130:70),x,y],`rgb(${rgb})`,4*sz);c.globalAlpha=1;c.globalCompositeOperation='lighter';glow(x,y,26*sz,rgb,1);if(gun)glow(x0,y0,34,'255,220,150',1-p);c.globalCompositeOperation='source-over';if(bow)line(c,[x-cos(an)*34,y-sin(an)*34,x,y],'#fff',3);else{c.fillStyle='#fff';c.beginPath();c.arc(x,y,4.5*sz,0,TAU);c.fill()}},()=>impact(x1,y1,gun?4:7,'gl'))})}
const FXK={
 auto(){alt^=1;pose={k:alt?'slash':'up',t,d:.46};setT(.16,()=>{cut(alt?-2.3:1.2,alt?.9:-1.7,ZWEI.test(W1())?136:104,28);hit(4)})},
 slash(){pose={k:'slash',t,d:.55};setT(.2,()=>{cut(-2.5,1,ZWEI.test(W1())?146:116,42,1);hit(11)})},
 cross(){pose={k:'slash',t,d:.6};setT(.2,()=>{cut(-2.5,.9,150,44,1);hit(9)});setT(.32,()=>{cut(1.2,-1.8,142,36,.9);hit(9);ring(bx-88,GY-100,G)})},
 thrust(){pose={k:'thrust',t,d:.45};setT(.14,()=>{const y=GY-104;add(.22,p=>{c.globalAlpha=1-p;poly(c,[hx+50+p*60,y-8,bx-60+p*30,y,hx+50+p*60,y+8],gl(.95));poly(c,[hx+60+p*60,y-3,bx-64+p*30,y,hx+60+p*60,y+3],'#fff');c.globalAlpha=1});hit(12)})},
 multi(){pose={k:'multi',t,d:.8};for(let i=0;i<5;i++)setT(.08+i*.13,()=>{const y=GY-105+rnd(-34,34);add(.18,p=>{c.globalAlpha=1-p;poly(c,[hx+44+p*60,y-5,bx-70+p*30,y,hx+44+p*60,y+5],gl(.95));c.globalAlpha=1});cut(rnd(-2,-1),rnd(.2,1),rnd(96,136),16,.6);hit(6)})},
 slam(){pose={k:'slam',t,d:.9};setT(.46,()=>{cut(-2.6,1.1,146,46,1,30,-6,.4);hit(18);ring(bx-90,GY+6,G,1);shake=still?0:6;const col=G;add(.7,p=>{const q=out(clamp(p*3,0,1)),al=1-inn(p);for(let i=0;i<7;i++){const x=bx-190+i*30,h=(34+(i*37%46))*q;c.globalAlpha=al;poly(c,[x-9,GY+20,x-3+i,GY+20-h,x+9,GY+20],lg(c,0,GY-60,0,GY+20,'#fff',`rgb(${col})`))}c.globalAlpha=1})})},
 spin(){pose={k:'spin',t,d:.95,n:3};add(.95,p=>whirl(p,3,134));for(let i=1;i<6;i++)setT(i*.16,()=>hit(6))},
 dash(){pose={k:'charge',t,d:.75};for(let i=0;i<4;i++)setT(i*.07,()=>{const x=hx-120+i*36;add(.3,p=>kaempfer(x,GY+18,{h1:[36,-84,.1],h2:[20,-70,.3],lean:.28,kick:30,flip:1},.35*(1-p)))});setT(.4,()=>{if(!far()){cut(-2.4,1,134,34);hit(13)}})},
 shot(){pose={k:/grenade|bomb|med|axe|dagger|sword/.test(W1())?'throw':'shoot',t,d:.5};schuss(/bow/.test(W1())?.28:.1,1,0)},
 volley(){pose={k:'shoot',t,d:.75};for(let i=0;i<6;i++)schuss(.08+i*.085,.85,8)},
 bomb(){pose={k:/rifle|pistol|staff|bow/.test(W1())?'shoot':'throw',t,d:.6};const[a]=core();for(let i=0;i<(W1()==='grenade'?3:1);i++)setT(.16+i*.07,()=>{const[x0,y0]=MUZ(),x1=a-70+i*34,y1=GY-20,rgb=G;add(.42,p=>{const x=mix(x0,x1,p),y=mix(y0,y1,p)-sin(p*PI)*110;c.fillStyle='#26282d';c.beginPath();c.arc(x,y,8,0,TAU);c.fill();c.globalCompositeOperation='lighter';glow(x,y,20,rgb,1);c.globalCompositeOperation='source-over'},()=>{knall(x1,y1-20,1)})})},
 beam(){pose={k:'shoot',t,d:.8};const[a,b]=core(),rgb=G;add(.7,p=>{const[x0,y0]=MUZ(),al=bell(p)**.4;c.globalAlpha=al*.45;line(c,[x0,y0,a,b],`rgb(${rgb})`,22+sin(t*40)*4);c.globalAlpha=al;line(c,[x0,y0,a,b],'#fff',6);c.globalAlpha=1;c.globalCompositeOperation='lighter';glow(a,b,80,rgb,al);glow(x0,y0,40,rgb,al);c.globalCompositeOperation='source-over'});for(let i=1;i<5;i++)setT(i*.14,()=>hit(5))},
 aoe(){pose={k:'cast',t,d:.55};kreis(bx-70,3.4);for(let i=1;i<5;i++)setT(i*.6,()=>impact(bx-60+rnd(-50,40),GY-60+rnd(-50,30),4,'gl'))},
 rain(){pose={k:'cast',t,d:.7};const[a]=core(),rgb=G;kreis(bx-60,1.7);for(let i=0;i<8;i++)setT(.15+i*.15,()=>{const x=a+rnd(-120,80),y=GY-rnd(0,120);add(.26,p=>{const q=inn(p)*.6+p*.4,xx=mix(x-110,x,q),yy=mix(-30,y,q);c.globalAlpha=.6;line(c,[xx-34,yy-90,xx,yy],`rgb(${rgb})`,9);c.globalAlpha=1;c.globalCompositeOperation='lighter';glow(xx,yy,38,rgb,1);c.globalCompositeOperation='source-over';c.fillStyle='#fff3d8';c.beginPath();c.arc(xx,yy,7,0,TAU);c.fill()},()=>{knall(x,y,.6)})})},
 wave(){pose={k:far()?'shoot':'slash',t,d:.6};const rgb=G;setT(.18,()=>add(.42,p=>{const x=mix(hx+60,bx-40,out(p)),y=GY-88,r=66+p*30;c.globalAlpha=(1-p)*.95;c.strokeStyle=`rgb(${rgb})`;c.lineWidth=20*(1-p*.6);c.beginPath();c.arc(x-r,y,r*1.15,-.85,.85);c.stroke();c.strokeStyle='#fff';c.lineWidth=4;c.stroke();c.globalAlpha=1},()=>hit(12)))},
 buff(){pose={k:'cast',t,d:.5};const rgb=G;add(.8,p=>{const al=bell(p);c.globalCompositeOperation='lighter';glow(hx,HY(),120,rgb,.7*al);c.globalCompositeOperation='source-over';c.save();c.translate(hx,GY+16);c.scale(1,.24);c.rotate(p*2);c.strokeStyle=`rgb(${rgb})`;c.globalAlpha=al;c.lineWidth=6;c.beginPath();c.arc(0,0,70,0,TAU);c.stroke();for(let i=0;i<3;i++){c.rotate(TAU/3);c.strokeRect(-36,-36,72,72)}c.restore();c.globalAlpha=1})},
 heal(){FXK.buff();for(let i=0;i<14;i++)parts.push({x:hx+rnd(-50,50),y:GY+10,vx:0,vy:rnd(-190,-70),l:0,m:rnd(.6,1.1),s:rnd(2,5),k:'heil'})},
 shout(){const rgb=G;biss=t;for(let i=0;i<3;i++)setT(i*.1,()=>add(.5,p=>{c.globalAlpha=1-p;c.strokeStyle=`rgb(${rgb})`;c.lineWidth=8*(1-p)+1;c.beginPath();c.arc(hx+14,GY-125,20+190*out(p),-.75,.6);c.stroke();c.globalAlpha=1}))},
 summon(){pose={k:'cast',t,d:.55};biss=t;const x=bx-180,rgb=G;add(1.2,p=>{const al=p<.15?p/.15:p>.7?(1-p)/.3:1,q=out(clamp((p-.15)/.3,0,1));c.globalCompositeOperation='lighter';glow(x+q*40,GY-70,96,rgb,.7*al);c.globalCompositeOperation='source-over';c.globalAlpha=1;kaempfer(x+q*46,GY+14-bell(q)*60,{h1:[34,-84,mix(-2.2,.6,q)],h2:[20,-72,.3],lean:.2*q,kick:20,flip:1},al*.5)});setT(.5,()=>{hit(14);ring(bx-88,GY-100,G)})},
 big(){pose={k:far()?'cast':'slam',t,d:1.1};const[a,b]=ZL(),rgb=G;add(1,p=>{const al=p<.45?out(p/.45):1-(p-.45)/.55,w=p<.45?10:70*(1-(p-.45)/.55)+4;c.globalAlpha=al*.5;c.fillStyle=`rgb(${rgb})`;c.fillRect(a-w,-20,w*2,GY+34);c.globalAlpha=al;c.fillStyle='#fff';c.fillRect(a-w*.35,-20,w*.7,GY+34);c.globalAlpha=1;c.globalCompositeOperation='lighter';glow(a,GY-10,170*al,rgb,al);c.globalCompositeOperation='source-over'});setT(.46,()=>{shake=still?0:9;hit(28);ring(a,b,G);ring(a,GY+10,G,1);if(!far())cut(-2.4,1,170,54,1,30,-10,.45)})},
 form(){smoke(16,'dark');smoke(14,'gl');const rgb=G;add(.55,p=>{c.globalCompositeOperation='lighter';glow(hx,GY-80,70+180*out(p),rgb,1-p);c.globalCompositeOperation='source-over'});ring(hx,GY-60,G)},
 swap(){pose={k:'cast',t,d:.35};add(.35,p=>{c.globalAlpha=1-p;c.strokeStyle='#ffe2a0';c.lineWidth=5*(1-p);c.beginPath();c.arc(hx+16,HY()+10,30+60*out(p),-1.6,1.2);c.stroke();c.globalAlpha=1})}
};
function knall(x,y,s){const rgb=G;impact(x,y,10*s,'gl');add(.38,p=>{c.globalCompositeOperation='lighter';glow(x,y,(40+90*out(p))*s,rgb,1-p);glow(x,y,44*s,'255,240,210',1-p*1.6);c.globalCompositeOperation='source-over';c.globalAlpha=1});ring(x,y,G)}

function heroPose(){
  const p=clamp((t-pose.t)/pose.d,0,1),b=bell(p),P={arm:.75,armB:-.75,off:.95,offB:-.5,lean:.05,bob:still?0:sin(t*2.1)*1.6,kick:0};
  if(p>=1||still)return P;
  if(pose.k==='throw'){P.arm=p<.3?mix(.75,-2,out(p/.3)):mix(-2,.75,out((p-.3)/.7));P.armB=-.3;if(p>.3&&p<.75){P.arm=mix(-1.2,.1,(p-.3)/.45);P.armB=0}P.lean=.05+b*.13;P.kick=b*8}
  if(pose.k==='wide'){P.arm=mix(.75,-.15,b);P.armB=mix(-.75,0,b);P.off=mix(.95,-.6,b);P.offB=mix(-.5,0,b);P.lean=-.04*b;P.kick=b*14}
  if(pose.k==='point'){P.arm=mix(.75,-.12,b);P.armB=mix(-.75,0,b);P.lean=.05+.12*b;P.kick=b*10}
  if(pose.k==='up'){P.arm=mix(.75,-1.45,b);P.armB=mix(-.75,-.1,b);P.bob-=b*7}
  if(pose.k==='swap'){P.off=.95-p*TAU;P.kick=b*6}
  return P}

function frame(now){
  raf=0;const n=now/1000,dt=Math.min(.05,last?n-last:0);last=n;t+=dt;draw(dt);if(!still&&!document.hidden)raf=requestAnimationFrame(frame)}
function draw(dt){
  if(!bg)return;for(let i=timers.length;i--;)if(t>=timers[i][0])timers.splice(i,1)[0][1]();
  hpShow+=(hp-hpShow)*Math.min(1,dt*6);flash=Math.max(0,flash-dt*3);hurt=Math.max(0,hurt-dt*2.4);shake=Math.max(0,shake-dt*16);
  if(!dead&&!still&&t-slam>9+3*sin(t)){slam=t;boss.hit=0}
  c.setTransform(1,0,0,1,0,0);c.drawImage(bg,0,0,cv.width,cv.height);
  c.setTransform(S,0,0,S,shake?rnd(-shake,shake)*S:0,shake?rnd(-shake,shake)*S*.6:0);
  if(!still&&embers.length<34&&Math.random()<.35)embers.push({x:rnd(0,W),y:H-90,v:rnd(16,46),s:rnd(1,2.8),p:rnd(0,9)});
  c.fillStyle='#ffb060';for(let i=embers.length;i--;){const e=embers[i];e.y-=e.v*dt;e.x+=sin(t+e.p)*14*dt;if(e.y<20){embers.splice(i,1);continue}c.globalAlpha=clamp((e.y-20)/160,0,.8);c.fillRect(e.x,e.y,e.s,e.s)}c.globalAlpha=1;
  boss();
  if(who!=='virtuoso'){hx+=(hxT-hx)*(still||!dt?1:Math.min(1,dt*7));if(who==='Ranger'||prof==='Mechanist')begleiter();const P=kPose();P.lean-=hurt*.2;kaempfer(hx+P.dx-hurt*12,GY+18,P)}else{
  const P=heroPose(),h=hurt?hurt*9:0;P.lean-=hurt*.22;
  // Klingenvorrat hinter der Figur
  const sn=Math.floor(stock+.01);for(let i=0;i<sn;i++){const a=-PI*.92+i*.33;blade(hx-14+cos(a)*62-h,HY()-22+sin(a)*56+(still?0:sin(t*2+i)*3),a+PI*.02,.95,.95)}
  hero(hx-h,GY+18,P);
  }
  for(let i=0;i<fxs.length;i++){const f=fxs[i],p=(t-f.t)/f.d;if(p>=1){fxs.splice(i--,1);if(f.hit)f.hit();continue}c.globalAlpha=1;f.f(Math.max(0,p));c.globalAlpha=1;c.globalCompositeOperation='source-over'}
  const col={vio:'#d79bff',pink:'#ffc0f2',rock:'#3a1f28',em:'#ffb060',gl:`rgb(${G})`,heil:'#b8ffd0',dark:'#141018'};
  for(let i=parts.length;i--;){const q=parts[i];q.l+=dt;if(q.l>q.m){parts.splice(i,1);continue}q.vy+=(q.k==='rock'?620:q.k==='pink'&&!q.vx?0:240)*dt;q.x+=q.vx*dt;q.y+=q.vy*dt;c.globalAlpha=1-q.l/q.m;c.fillStyle=col[q.k];c.save();c.translate(q.x,q.y);c.rotate(q.l*7+q.s);c.fillRect(-q.s/2,-q.s/2,q.s,q.s*.7);c.restore()}c.globalAlpha=1;
  if(parts.length>260)parts.splice(0,parts.length-260);
  if(hurt>0){c.fillStyle=`rgba(180,35,27,${hurt*.2})`;c.fillRect(0,0,W,H)}
}
function nah(){hxT=W<640?(far()?W*.2:Math.max(84,bx-W*.44)):far()?W*.25:bx-270}
function size(){const r=cv.getBoundingClientRect();if(!r.width||!r.height)return;dpr=Math.min(2,devicePixelRatio||1);cv.width=Math.round(r.width*dpr);cv.height=Math.round(r.height*dpr);S=cv.height/H;W=cv.width/S;
  hx=Math.max(96,W*.25);bx=Math.min(W-150,W*.73);if(W<640){hx=W*.2;bx=W*.74}nah();hx=who==='virtuoso'?hx:hxT;paint();draw(0)}
const go=()=>{if(!raf&&!still&&!document.hidden){last=0;raf=requestAnimationFrame(frame)}};
new ResizeObserver(size).observe(cv);document.addEventListener('visibilitychange',go);size();go();
return{fx(k){if(still||dead)return;if(who==='virtuoso')return(FX[k]||FX.auto)();if(k==='auto'&&who==='Ranger'&&Math.random()<.3)biss=t;if(who==='Ranger'&&k!=='auto'||prof==='Mechanist'&&Math.random()<.4)biss=t;(FXK[k]||FXK.auto)()},
  fehler(){if(!still)hurt=1},leben(v){hp=clamp(v,0,1)},get hp(){return hpShow},waffe(i,z){set=i;if(z&&who!=='virtuoso'){wst=z;G=who==='Elementalist'?EL[z[5]||0]:S0.g;nah();if(still)hx=hxT}if(still)draw(0)},
  figur(w,pr,z){if(w===who&&pr===prof){return}who=w;prof=pr;S0=ART[w]||ART.Warrior;G=S0.g;if(z)wst=z;set=0;pose.t=-9;fxs.length=timers.length=parts.length=0;size()},
  sieg(){if(!dead){dead=t||.001;if(still)hp=0}},reset(){dead=0;hp=hpShow=1;stock=5;fxs.length=timers.length=0;slam=t-4;if(still)draw(0)},
  ruhig(b){still=b;if(b){fxs.length=timers.length=parts.length=0;hurt=shake=0;draw(0)}go()},_t(d){t+=d;draw(d)}};
};
