/* Rotationstrainer: Spiel-Logik. Buildliste: trainer-liste.js, Daten je Build: trainer/<id>.js (werden erst bei Bedarf geladen), Kampfszene: trainer-szene.js */
(()=>{'use strict';
const $=i=>document.getElementById(i),game=$('trGame'),LISTE=window.TRAINER_LISTE,IMG=game.dataset.img;let B=null;
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem('npg-tr-'+k))??d}catch(e){return d}},save=(k,v)=>{try{localStorage.setItem('npg-tr-'+k,JSON.stringify(v))}catch(e){}};
let lang='de';try{lang=localStorage.getItem('npg-lang')||'de'}catch(e){}
const T={de:{waffe:'Falsche Leiste',noch:'noch auf',dodge:'Ausweichen',lade:'Build wird geladen …',ladefehler:'Der Build konnte nicht geladen werden. Lade die Seite neu.',fix:'Nachgeholt',hol:'Nachholen',perfekt:'Perfekt',gut:'Gut',miss:'Verpasst',falsch:'Falsche Taste',frueh:'zu früh',spaet:'zu spät',los:'Los!',swap:'Waffenwechsel',auto:'Auto-Angriff',now:'Jetzt',next:'Als Nächstes',idle:'Wähle oben, was du üben willst, und drück auf Start.',
   rec:'Taste drücken …',mouse:'Maus',pause:'Pause',stop:'Beenden',weiter:'Weiter',start:'Start',again:'Noch einmal',weakBtn:'Schwächste Stelle üben',back:'Zurück zur Auswahl',
   t0:'Bereit?',p0l:'Die Rotation wartet auf dich. Weiter geht es erst mit der richtigen Taste.',p0t:'Drück die Taste, wenn das Symbol den goldenen Ring erreicht.',
   win:'Boss besiegt!',end:'Durchgang geschafft',pct:'Genauigkeit',first:'Auf Anhieb richtig',hit:'Treffer',ok:'Perfekt',wrong:'Falsche Tasten',missd:'Verpasst',str:'Längste Serie',time:'Dauer',tend:'Im Schnitt',exact:'genau im Takt',
   none:'Keine schwache Stelle, alles saß. Probier ein höheres Tempo oder die ganze Rotation.',weak:'Deine schwächste Stelle',at:(a,b)=>`Sekunde ${a} bis ${b} der Aufnahme. Rot: verpasst oder verdrückt, gelb: ungenau.`,skill:'Am häufigsten daneben:',best:'Bestwert',spot:'Übungsstelle',res:'Auswertung'},
 en:{waffe:'Wrong bar',noch:'still on',dodge:'Dodge',lade:'Loading build …',ladefehler:'The build could not be loaded. Please reload the page.',fix:'Caught up',hol:'Catch up',perfekt:'Perfect',gut:'Good',miss:'Missed',falsch:'Wrong key',frueh:'early',spaet:'late',los:'Go!',swap:'Weapon swap',auto:'Auto attack',now:'Now',next:'Up next',idle:'Pick what you want to practise above, then press Start.',
   rec:'Press a key …',mouse:'Mouse',pause:'Pause',stop:'Stop',weiter:'Resume',start:'Start',again:'Again',weakBtn:'Practise weakest spot',back:'Back to options',
   t0:'Ready?',p0l:'The rotation waits for you. It only moves on when you press the right key.',p0t:'Press the key when the icon reaches the golden ring.',
   win:'Boss defeated!',end:'Run finished',pct:'Accuracy',first:'Right first time',hit:'Hits',ok:'Perfect',wrong:'Wrong keys',missd:'Missed',str:'Longest streak',time:'Duration',tend:'On average',exact:'right on the beat',
   none:'No weak spot, everything landed. Try a higher speed or the full rotation.',weak:'Your weakest spot',at:(a,b)=>`Second ${a} to ${b} of the recording. Red: missed or wrong key, yellow: inaccurate.`,skill:'Most often off:',best:'Best',spot:'practice spot',res:'Results'}};
const tx=k=>T[lang][k],esc=s=>String(s).replace(/[&<>"']/g,m=>'&#'+m.charCodeAt(0)+';');
const SWAP='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h14l-4-4M20 16H6l4 4"/></svg>';
const DODGE='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6l6 6-6 6M12 6l6 6-6 6"/></svg>',pic=id=>{const n=String(id).replace('x','');return window.TRAINER_BILD?window.TRAINER_BILD(n):IMG+'s'+n+'.png'};
const name=n=>n.k==='SW'?tx('swap'):n.k==='DO'?tx('dodge'):n.auto?tx('auto'):B.skills[n.id][lang==='de'?0:1];

/* ---- Tasten ---- */
const SLOTS=['1','2','3','4','5','6','7','8','9','0','F1','F2','F3','F4','F5','SW','DO'];
const DEF=Object.fromEntries(SLOTS.map(s=>[s,{c:s==='SW'?'Backquote':s==='DO'?'KeyV':s[0]==='F'?s:'Digit'+s}]));
let keys={...DEF,...load('keys',{})},layout=null;
if(navigator.keyboard&&navigator.keyboard.getLayoutMap)navigator.keyboard.getLayoutMap().then(m=>{layout=m;labels()}).catch(()=>{});
function label(b){if(!b)return'–';const m=(b.m||'').replace('S','⇧').replace('A','Alt+').replace('C',lang==='de'?'Strg+':'Ctrl+'),c=b.c;let l;
  if(c[0]==='M'&&/^M\d$/.test(c))l=tx('mouse')[0]+(+c[1]+1);else if(/^Digit/.test(c))l=c[5];else if(/^F\d+$/.test(c))l=c;
  else l=(layout&&layout.get(c))||b.l||(c==='Backquote'?(lang==='de'?'^':'`'):c.replace(/^Key|^Numpad/,''));
  if(l==='Dead')l=c==='Backquote'?'^':c;return m+(l.length===1?l.toUpperCase():l)}
const cap1=s=>s==='F2'&&B&&B.any?label(keys.F2)+'–'+label(keys.F4):label(keys[s]);
const bind=e=>{const m=(e.ctrlKey?'C':'')+(e.altKey?'A':'')+(e.shiftKey?'S':'');return e.type==='mousedown'?{c:'M'+e.button,m}:{c:e.code,m,l:e.key}};
const same=(a,b)=>a&&b&&a.c===b.c&&(a.m||'')===(b.m||'');
const slotOf=b=>SLOTS.find(s=>same(keys[s],b))||SLOTS.find(s=>same(keys[s],{c:b.c}));

/* ---- Skill-Leiste ---- */
const slotBtn=s=>`<button type="button" class="tr-s" data-s="${s}" tabindex="-1">${s==='SW'?SWAP:s==='DO'?DODGE:'<img alt="">'}<kbd></kbd></button>`;
$('trBar').innerHTML=`<div class="tr-row f">${['SW','F1','F2','F3','F4','F5','DO'].map(slotBtn).join('')}</div><div class="tr-row m">${['1','2','3','4','5'].map(slotBtn).join('')}<div class="tr-combo"><span id="trCombo">0</span><small><span class="l-de">Serie</span><span class="l-en">streak</span></small></div>${['6','7','8','9','0'].map(slotBtn).join('')}</div>`;
const btn=Object.fromEntries([...$('trBar').querySelectorAll('.tr-s')].map(b=>[b.dataset.s,b]));
let set=0;
// Skills mit zweiter Stufe: Symbol der Stufe zeigen, die als Nächstes dran ist (bis zum nächsten Leistenwechsel)
function upcoming(s){for(const n of run.notes){if(n.st||n.auto)continue;if(n.k===s)return n.need===set?n.id:0;if(n.b!=null)return 0}return 0}
function bar(){if(!B)return;const L=B.bars[set];for(const s of SLOTS){const b=btn[s],there=L[s]!=null,id=(run&&upcoming(s))||L[s],n=!there?'':s==='SW'?tx('swap'):s==='DO'?tx('dodge'):(B.skills[id]||['',''])[lang==='de'?0:1];
  b.classList.toggle('off',!there);if(there&&s!=='SW'&&s!=='DO'){const u=pic(id),i=b.firstChild;if(i.getAttribute('src')!==u)i.src=u}b.title=n;b.setAttribute('aria-label',n)}scene.waffe(set,B.st[set])}
function labels(){for(const s of SLOTS)btn[s].lastChild.textContent=cap1(s);
  $('trKeys').innerHTML=SLOTS.map(s=>`<button type="button" data-k="${s}" class="${rec===s?'rec':''}"><span>${esc(s==='SW'?tx('swap'):s==='DO'?tx('dodge'):SLN[s][lang==='de'?0:1])}</span>${rec===s?tx('rec'):`<kbd>${esc(label(keys[s]))}</kbd>`}</button>`).join('')}
const SLN={6:['Heilung','Heal'],7:['Hilfsskill 1','Utility 1'],8:['Hilfsskill 2','Utility 2'],9:['Hilfsskill 3','Utility 3'],0:['Elite','Elite']};
for(let i=1;i<6;i++){SLN[i]=['Waffe '+i,'Weapon '+i];SLN['F'+i]=['Klasse F'+i,'Class F'+i]}
let rec=null;
$('trKeys').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;rec=rec===b.dataset.k?null:b.dataset.k;labels();const n=$('trKeys').querySelector(`[data-k="${b.dataset.k}"]`);n&&n.focus()});
$('trReset').addEventListener('click',()=>{keys={...DEF};rec=null;save('keys',{});labels()});
function record(b){const o=SLOTS.find(s=>s!==rec&&same(keys[s],b));if(o)keys[o]=keys[rec];keys[rec]=b;const r=rec;rec=null;save('keys',keys);labels();$('trKeys').querySelector(`[data-k="${r}"]`).focus()}

/* ---- Szene und Bilder ---- */
const scene=window.Szene($('trScene'));
const img={},isAuto=id=>B.auto.includes(id);
function lade(id){return new Promise((ok,no)=>{if(window.TRAINER&&window.TRAINER[id])return ok(window.TRAINER[id]);const e=document.createElement('script');e.src=game.dataset.data+id+'.js?v='+(window.TRAINER_V||0);e.onload=()=>window.TRAINER&&window.TRAINER[id]?ok(window.TRAINER[id]):no();e.onerror=no;document.body.append(e)})}
function setBuild(id){over(tx('lade'),'',[]);lade(id).then(d=>{if(id!==opt.build)return;B=d;for(const k in B.skills)if(!img[k]){img[k]=new Image();img[k].src=pic(k)}
  for(const s of SLOTS)btn[s].hidden=!B.bars.some(b=>b[s]!=null);set=0;scene.figur(B.figur,B.prof,B.st[0]);scene.reset();bar();labels();texts();hint();idle()}).catch(()=>over(tx('ladefehler'),'',[]))}
function texts(){if(!B)return;const de=lang==='de',i=de?0:1;$('trSpec').textContent=B.spec;$('trGuide').href=(game.dataset.base||'')+B.guide;
  $('trInfo').textContent=(de?`Opener heißt hier: die ersten ${B.on} Tasten der Aufnahme. `:`Opener here means the first ${B.on} key presses of the recording. `)+(B.pre?(de?'Die ersten fünf Skills vor dem Kampf kommen aus unserem Guide, ihr Takt ist geschätzt.':'The first five skills before the fight come from our guide and their timing is estimated.'):(de?'Was vor dem Kampf gewirkt wird, fehlt teilweise im Log. Den vollständigen Opener zeigt der Guide.':'Skills cast before the fight are partly missing from the log. The guide shows the full opener.'))+(B.any?(de?' Artefakte landen im Spiel zufällig auf F2, F3 oder F4. Hier zählt jede der drei Tasten.':' In game, artifacts land on F2, F3 or F4 at random. Here any of the three keys counts.'):'');
  $('trSrc').textContent=`Benchmark-Log (${B.dps.toLocaleString(de?'de-DE':'en-US')} DPS, ${B.mon[i]} 2026)`;$('trSrc').href=B.log}

/* ---- Auswahl ---- */
const opt={build:'condi-virtuoso',mode:'learn',speed:'0.5',scope:'opener',help:true,auto:false,anim:!matchMedia('(prefers-reduced-motion:reduce)').matches,sound:false,...load('opt',{})};
const gibt=id=>LISTE.find(b=>b[1]===id),fromHash=()=>{const h=location.hash.slice(1);return gibt(h)?h:null};opt.build=fromHash()||(gibt(opt.build)?opt.build:'condi-virtuoso');
function wahl(){const k=gibt(opt.build)[0];for(const e of $('trForm').elements)if(e.name==='klasse')e.checked=e.value===k;
  $('trBuild').innerHTML=LISTE.filter(b=>b[0]===k).map(b=>`<option value="${b[1]}">${esc(b[2]+' · '+b[lang==='de'?3:4]+' · '+(b[5]/1000).toLocaleString(lang==='de'?'de-DE':'en-US',{maximumFractionDigits:1,minimumFractionDigits:1})+'k')}</option>`).join('');$('trBuild').value=opt.build}
for(const e of $('trForm').elements)if(e.type==='radio'&&e.name!=='klasse'){e.checked=opt[e.name]===e.value}
for(const k of['help','auto','anim','sound'])$('tr-'+k).checked=opt[k];
function readOpt(){for(const e of $('trForm').elements)if(e.type==='radio'&&e.checked&&e.name!=='klasse')opt[e.name]=e.value;opt.build=$('trBuild').value||opt.build;for(const k of['help','auto','anim','sound'])opt[k]=$('tr-'+k).checked;save('opt',opt);const neu=!B||B.id!==opt.build;if(neu)setBuild(opt.build);$('trSpeed').disabled=opt.mode==='learn';scene.ruhig(!opt.anim);if(!run&&!neu)idle();hint()}
$('trForm').addEventListener('change',e=>{if(run)quit();else if(!$('trRes').hidden)quit();if(e.target.name==='klasse'){opt.build=LISTE.find(b=>b[0]===e.target.value)[1];wahl()}readOpt();if(/klasse|build/.test(e.target.name))try{history.replaceState(null,'','#'+opt.build)}catch(x){}});
addEventListener('hashchange',()=>{const h=fromHash();if(!h||B&&h===B.id)return;opt.build=h;wahl();if(run)quit();readOpt()});$('trSet').addEventListener('change',e=>{if(e.target.id==='tr-auto'&&run)quit();readOpt()});

/* ---- Ton ---- */
let ac=null;function beep(f,d,v){if(!opt.sound)return;try{ac=ac||new AudioContext();ac.resume();const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=f;o.type='triangle';g.gain.setValueAtTime(v||.12,ac.currentTime);g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+d);o.connect(g).connect(ac.destination);o.start();o.stop(ac.currentTime+d)}catch(e){}}

/* ---- Spiel ---- */
const PERF=130,WIN=290,LEAD=3000;
let run=null,lastRun=null,raf=0,prev=0;
const autoFlag=()=>opt.auto;
function build(range){
  let bar0=0;let N=B.notes.map(([t,d,k,id,b],i)=>({t,d,k,id,b,i,auto:isAuto(id),st:0,w:0,off:0}));
  N.forEach(n=>{n.need=bar0;if(n.b!=null)bar0=n.b}); // Leiste, die vor diesem Skill gelten muss
  if(range)N=N.filter(n=>n.i>=range[0]&&n.i<=range[1]);else if(opt.scope==='opener')N=N.filter(n=>n.t<=B.opener);
  N.forEach(n=>n.play=!n.auto||autoFlag());while(N.length&&!N[N.length-1].play)N.pop();return N}
function start(range){
  if(!B)return;
  const notes=build(range),learn=opt.mode==='learn',sp=learn?1:+opt.speed;
  set=notes[0].need;scene.reset();if(!opt.anim)scene.ruhig(true);
  run={notes,early:null,learn,sp,range,t:notes[0].t-(learn?500:LEAD*sp),combo:0,best:0,wrong:0,total:notes.filter(n=>n.play).length,done:0,ms:0,pause:false,judge:null,end:notes[notes.length-1].t,cd:4,autoAt:-9};
  $('trOv').hidden=true;$('trRes').hidden=true;$('trPause').hidden=$('trStop').hidden=false;$('trPause').textContent=tx('pause');
  bar();hp();$('trCombo').textContent=0;game.focus({preventScroll:true});const r=game.getBoundingClientRect();if(r.bottom>innerHeight||r.top<64)scrollTo({top:scrollY+r.top-72,behavior:opt.anim?'smooth':'auto'});
  hint();prev=0;if(!raf)raf=requestAnimationFrame(tick)}
const next=()=>run&&run.notes.find(n=>n.play&&!n.st);
function hp(){const v=run?1-run.done/run.total:1;$('trHp').style.transform=`scaleX(${v})`;scene.leben(v)}
function judge(txt,col,sub){run.judge={txt,col,sub,at:performance.now()}}
/* Leiste: gilt, was wirklich gedrückt wurde. Wer Waffenwechsel oder Form verpasst, bleibt auf der alten Leiste. */
const isState=k=>B.tr[set][k]!=null;
function go(k){const s=B.tr[set][k];if(s==null)return false;set=s;bar();return true}
function soll(){let b=run.notes[0].need;for(const n of run.notes)if(n.st&&n.b!=null)b=n.b;return b}
function passt(n){const a=B.bars[set][n.k],b=B.bars[n.need][n.k];return b==null?set===n.need:a===b}
function weg(von,nach){ // kürzester Weg zurück auf die richtige Leiste: [erste Taste, Anzahl]
  if(von===nach)return[null,0];const seen={[von]:1};let q=[[von,null]];for(let d=1;q.length;d++){const m=[];for(const[s,k]of q)for(const t in B.tr[s]){const z=B.tr[s][t];if(seen[z])continue;seen[z]=1;if(z===nach)return[k||t,d];m.push([z,k||t])}q=m}return[null,99]}
const fixKey=()=>!run||run.learn?null:weg(set,soll())[0];
function good(n,off){n.st=Math.abs(off)<=PERF?1:2;n.off=off;run.done++;run.combo++;run.best=Math.max(run.best,run.combo);
  judge(n.st===1?tx('perfekt'):tx('gut'),n.st===1?'#ffe27a':'#f0d9b0',n.st===1?'':off<0?tx('frueh'):tx('spaet'));
  pop(n.k,'ok');const da=set===n.need;scene.fx(n.k==='SW'?'swap':(B.skills[n.id]||[0,0,'dash'])[2]);if(da&&n.b!=null){set=n.b;bar()}else if(!go(n.k))bar();beep(n.st===1?740:560,.12);$('trCombo').textContent=run.combo;hp();hint()}
function bad(n,why){run.combo=0;$('trCombo').textContent=0;judge(tx(why),'#ff8d7a',why==='waffe'&&set!==n.need&&B.st[set][0]?tx('noch')+' '+B.st[set][lang==='de'?0:1]:'');scene.fehler();beep(150,.2,.16);if(why==='falsch'){run.wrong++;if(n)n.w++}else{n.st=3;bar()}hint()}
function pop(k,c){const b=btn[k];b.classList.remove('ok','no');void b.offsetWidth;b.classList.add(c)}
function press(k){
  if(!run||run.pause||!k)return;if(B.any&&B.any[k])k=B.any[k];
  if(run.learn){const n=next();if(!n)return;if(n.k===k){good(n,0)}else if(k==='1'&&!opt.auto)pop(k,'ok');else{pop(k,'no');bad(n,'falsch')}return}
  const near=run.notes.filter(n=>n.play&&!n.st&&Math.abs(run.t-n.t)/run.sp<=WIN),n=near.find(n=>n.k===k);
  if(n&&passt(n))return good(n,(run.t-n.t)/run.sp);
  if(isState(k)&&run.t>=run.notes[0].t-WIN*run.sp){ // Wechsel außer der Reihe: passiert trotzdem, wie im Spiel
    const z=soll(),fix=!n&&!run.early&&weg(B.tr[set][k],z)[1]<weg(set,z)[1];if(n)bad(n,'waffe');
    if(!go(k)){if(!n){pop(k,'no');bad(near[0]||next(),'falsch')}return}
    scene.fx(k==='SW'?'swap':'form');
    if(fix){run.early=null;pop(k,'ok');judge(tx('fix'),'#f0d9b0','');beep(560,.1);hint()}else if(!n){run.early=k;pop(k,'no');bad(near[0]||next(),'falsch')}
    return}
  if(n){pop(k,'no');return bad(n,'waffe')}
  if(k==='1'&&!opt.auto)return pop(k,'ok');
  if(run.t<run.notes[0].t-WIN*run.sp)return;
  pop(k,'no');bad(near[0]||next(),'falsch')}
function tick(now){raf=0;if(!run)return;const dt=prev?Math.min(60,now-prev):0;prev=now;
  if(!run.pause){run.ms+=dt;const n=next();
    if(run.learn){const g=n?n.t:run.end+700;run.t+=(g-run.t)*(1-Math.exp(-dt/85));if(!n&&run.end+700-run.t<40)return finish()}
    else{run.t+=dt*run.sp;const left=Math.ceil((run.notes[0].t-run.t)/run.sp/1000);if(left!==run.cd){run.cd=left;if(left>=0&&left<=3)beep(left?440:880,.1)}
      for(const m of run.notes)if(m.play&&!m.st&&(run.t-m.t)/run.sp>WIN){
        if(m.k===run.early&&set===m.b){m.st=2;m.off=-WIN;run.early=null;run.done++;hp();hint()} // zu früh gewechselt: zählte schon als Fehler
        else bad(m,'miss')}
      if(run.t>run.end+900*run.sp)return finish()}
    for(const m of run.notes)if(!m.play&&!m.st&&run.t>=m.t-(run.learn?30:0)){m.st=1;if(now-run.autoAt>(run.learn?90:0)){run.autoAt=now;scene.fx(B.st[set][3]&&B.figur!=='virtuoso'?'shot':'auto')}}}
  lane(now);raf=requestAnimationFrame(tick)}
function hint(){if(!B)return;const f=run&&run.early?null:fixKey(),n=f?null:run&&run.early?run.notes.find(n=>n.play&&!n.st&&n.k!==run.early):next(),k=f||(n&&n.k);for(const s of SLOTS)btn[s].classList.toggle('next',!!(k&&opt.help&&k===s));
  const nm=f?(f==='SW'?tx('swap'):(B.skills[B.bars[set][f]]||['',''])[lang==='de'?0:1]):n?name(n):'';$('trNow').classList.toggle('tr-err',!!f);
  $('trNow').innerHTML=k?`${f?tx('hol'):run.learn?tx('now'):tx('next')}: ${opt.help?`<kbd>${esc(cap1(k))}</kbd>`:''}<b>${esc(nm)}</b>`:esc(run?'':tx('idle'))}
function finish(){const r=run;lastRun=r;run=null;result(r)}
function quit(){run=null;$('trPause').hidden=$('trStop').hidden=true;set=0;bar();scene.reset();hp();idle();hint();lane(0)}
function pause(p){if(!run||run.pause===p)return;run.pause=p;$('trPause').textContent=tx(p?'weiter':'pause');if(p)over(tx('pause'),'',[['weiter',()=>pause(false)],['stop',quit,1]]);else{$('trOv').hidden=true;game.focus({preventScroll:true});if(!run.learn)run.t-=1200*run.sp}}
function over(h,p,bs){const o=$('trOv');o.innerHTML=`<b>${esc(h)}</b>${p?`<p>${esc(p)}</p>`:''}<div>${bs.map((b,i)=>`<button type="button" class="tr-b ${b[2]?'alt':''}" data-i="${i}">${esc(tx(b[0]))}</button>`).join('')}</div>`;o.hidden=false;o.onclick=e=>{const b=e.target.closest('button');if(b)bs[b.dataset.i][1]()}}
const bestKey=()=>[B.id,opt.mode,opt.mode==='learn'?1:opt.speed,opt.scope,opt.auto?1:0].join('|');
function idle(){if(!B)return;const b=load('best',{})[bestKey()];$('trRes').hidden=true;over(tx('t0'),tx(opt.mode==='learn'?'p0l':'p0t')+(b!=null?` ${tx('best')}: ${b} %.`:''),[['start',()=>start()]])}

/* ---- Auswertung ---- */
const pen=n=>(n.st===3?2:n.st===2?.3:0)+n.w;
function weakest(r){const P=r.notes.filter(n=>n.play),k=Math.min(5,P.length);let b=0,at=-1;for(let i=0;i+k<=P.length;i++){const s=P.slice(i,i+k).reduce((a,n)=>a+pen(n),0);if(s>b+1e-6){b=s;at=i}}return b>=.6?P.slice(at,at+k):null}
function result(r){
  const P=r.notes.filter(n=>n.play),hits=P.filter(n=>n.st===1||n.st===2).length,perf=P.filter(n=>n.st===1).length,miss=P.length-hits,clean=P.filter(n=>!n.w).length;
  const pct=Math.round(r.learn?clean/P.length*100:hits/(P.length+r.wrong)*100),w=weakest(r);let neu=false;
  if(!r.range&&!r.saved){r.saved=1;const b=load('best',{}),k=bestKey();if(b[k]==null||pct>b[k]){b[k]=pct;save('best',b)}}
  $('trPause').hidden=$('trStop').hidden=true;hint();if(pct>=90&&!miss)scene.sieg();
  const o=P.filter(n=>n.st===1||n.st===2),avg=o.length?Math.round(o.reduce((a,n)=>a+n.off,0)/o.length):0;
  const s=r.ms/1000,nums=[[pct+' %',tx(r.learn?'first':'pct')],...(r.learn?[]:[[`${hits}/${P.length}`,tx('hit')],[perf,tx('ok')],[miss,tx('missd')]]),[r.wrong,tx('wrong')],[r.best,tx('str')],r.learn?[Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0'),tx('time')]:[Math.abs(avg)+' ms',tx('tend')+' '+(Math.abs(avg)<15?tx('exact'):avg<0?tx('frueh'):tx('spaet'))]];
  const by={};P.forEach(n=>{if(n.st===3||n.w){const k=n.k==='SW'?'SW':n.k==='DO'?'DO':n.id;(by[k]=by[k]||{n,c:0}).c++}});const top=Object.values(by).sort((a,b)=>b.c-a.c).slice(0,3);
  const O=B.notes[0][0],sec=n=>Math.round((n.t-O)/1000);
  $('trRes').innerHTML=`<h2>${tx('res')}${r.range?' · '+tx('spot'):''}</h2><div class="tr-nums">${nums.map(n=>`<div><b>${n[0]}</b><span>${n[1]}</span></div>`).join('')}</div>`+
   (w?`<h2>${tx('weak')}</h2><p>${tx('at')(sec(w[0]),sec(w[w.length-1]))}</p><div class="tr-weak">${w.map(n=>`<figure class="${n.st===3||n.w?'m':n.st===2?'g':''}" title="${esc(name(n))}">${n.k==='SW'||n.k==='DO'?`<div class="sw">${n.k==='SW'?SWAP:DODGE}</div>`:`<img src="${pic(n.id)}" alt="${esc(name(n))}">`}${esc(cap1(n.k))}</figure>`).join('')}</div>`+(top.length?`<p>${tx('skill')} ${top.map(x=>`<b>${esc(name(x.n))}</b> (${x.c}×)`).join(', ')}</p>`:''):`<p>${tx('none')}</p>`);
  $('trRes').hidden=false;
  const again=()=>start(r.range),bs=[['again',again]];if(w)bs.push(['weakBtn',()=>{const P2=B.notes;let a=w[0].i,b=w[w.length-1].i,k=0;while(a>0&&k<2){a--;if(!isAuto(P2[a][3]))k++}k=0;while(b<Math.max(r.notes[r.notes.length-1].i,b)&&k<1){b++;if(!isAuto(P2[b][3]))k++}start([a,b])},1]);bs.push(['back',quit,1]);
  over(tx(pct>=90&&!miss?'win':'end'),pct+' % '+tx(r.learn?'first':'pct'),bs);lane(performance.now())}

/* ---- Laufband ---- */
const lc=$('trLane'),g=lc.getContext('2d');let LW=0,LH=0,D=1;
function size(){const r=lc.getBoundingClientRect();D=Math.min(2,devicePixelRatio||1);LW=r.width;LH=r.height;lc.width=LW*D;lc.height=LH*D;lane(performance.now())}
new ResizeObserver(size).observe(lc);
function cap(x,y,s){g.font='700 14px "Fira Sans",sans-serif';const w=Math.max(20,g.measureText(s).width+10);g.fillStyle='#a87b2c';g.fillRect(x-w/2,y+2,w,19);g.fillStyle='#eadfc4';g.fillRect(x-w/2,y,w,19);g.fillStyle='#2b1f14';g.textAlign='center';g.textBaseline='middle';g.fillText(s,x,y+10)}
function lane(now){
  g.setTransform(D,0,0,D,0,0);g.clearRect(0,0,LW,LH);if(!run)return;
  const sm=LW<640,h=sm?112:122,top=LH-h,I=sm?42:52,J=sm?30:34,hx=sm?62:Math.max(96,LW*.16),px=(sm?.105:.15)/run.sp,y=LH-(sm?44:48),y2=top+(sm?22:24);
  let q=g.createLinearGradient(0,top-26,0,LH);q.addColorStop(0,'rgba(12,6,8,0)');q.addColorStop(.25,'rgba(12,6,8,.78)');q.addColorStop(1,'rgba(12,6,8,.94)');g.fillStyle=q;g.fillRect(0,top-26,LW,h+26);
  g.strokeStyle='rgba(227,183,90,.4)';g.lineWidth=1;g.beginPath();g.moveTo(0,y+.5);g.lineTo(LW,y+.5);g.stroke();
  const nx=next(),L=run.notes;
  for(let i=L.length;i--;){const n=L[i];let x=hx+(n.t-run.t)*px;if(x<-80||x>LW+80)continue;
    const inst=!n.d&&!n.auto,s=n.play?(inst?J:I):(sm?16:20),yy=inst?y2:y;let al=1,o=0;
    if(!n.play){if(n.st)continue;g.globalAlpha=.55}else if(n.st===3)al=.28;else if(n.st){continue}
    if(n.play&&!inst&&n.d){g.fillStyle='rgba(176,84,255,.28)';g.fillRect(x,yy+s/2-3,n.d*px-4,3)}
    if(n.play)g.globalAlpha=al;
    if(n.play){g.fillStyle=n===nx&&opt.help?'#f5e12a':'#e3b75a';g.fillRect(x-s/2-2,yy-s/2-2,s+4,s+4)}
    if(n.k==='SW'||n.k==='DO'){g.fillStyle='#241a14';g.fillRect(x-s/2,yy-s/2,s,s);g.save();g.translate(x-s*.34,yy-s*.34);g.scale(s*.68/24,s*.68/24);g.strokeStyle='#ffd98a';g.lineWidth=2.6;g.lineCap='round';g.stroke(n.k==='SW'?P2D:P2O);g.restore()}
    else{const m=img[n.id];if(m.complete&&m.naturalWidth)g.drawImage(m,x-s/2,yy-s/2,s,s)}
    if(n.play&&opt.help&&n.st!==3){if(inst)cap(x+s/2+16,yy-9,cap1(n.k));else cap(x,yy+s/2-8,cap1(n.k))}
    g.globalAlpha=1}
  // Treffer-Ring
  const age=run.judge?(now-run.judge.at)/1000:9,p=Math.max(0,1-age*4);
  g.strokeStyle='#ffe27a';g.lineWidth=3+p*4;g.beginPath();g.arc(hx,y,I/2+9+p*7,0,7);g.stroke();
  g.strokeStyle='rgba(255,226,122,.7)';g.lineWidth=2;g.beginPath();g.arc(hx,y2,J/2+6,0,7);g.stroke();
  g.textBaseline='alphabetic';g.shadowColor='#000';g.shadowBlur=6;
  if(age<.7&&run.judge.txt){g.globalAlpha=Math.min(1,(.7-age)*4);g.textAlign='left';g.fillStyle=run.judge.col;g.font=`800 ${sm?20:26}px Cinzel,serif`;const yy=top-14-age*16,xx=sm?14:Math.max(14,hx-40);g.fillText(run.judge.txt,xx,yy);const w=g.measureText(run.judge.txt).width;if(run.judge.sub){g.font='500 15px "Fira Sans",sans-serif';g.fillStyle='#efe6d3';g.fillText(run.judge.sub,xx+w+8,yy)}g.globalAlpha=1}
  if(!run.learn&&run.cd>0){g.textAlign='center';g.fillStyle='#ffe27a';g.font=`800 ${sm?70:96}px Cinzel,serif`;g.fillText(run.cd,LW/2,LH*.45)}
  g.shadowBlur=0}
const P2O=new Path2D('M4 6l6 6-6 6M12 6l6 6-6 6'),P2D=new Path2D('M4 8h14l-4-4M20 16H6l4 4');

/* ---- Eingabe ---- */
const MOD=/^(Shift|Control|Alt|Meta|OS)/;
addEventListener('keydown',e=>{
  if(rec){if(MOD.test(e.code))return;e.preventDefault();if(e.code==='Escape'){rec=null;labels();return}record(bind(e));return}
  if(!run)return;if(e.code==='Escape'){e.preventDefault();return pause(!run.pause)}
  const s=slotOf(bind(e));if(s){e.preventDefault();if(!e.repeat)press(s)}else if(!run.pause&&e.code==='Space')e.preventDefault()},true);
addEventListener('mousedown',e=>{if(rec&&e.button>0){e.preventDefault();record(bind(e));return}if(run&&e.button>0){const s=slotOf(bind(e));if(s){e.preventDefault();press(s)}}},true);
for(const t of['mouseup','auxclick','contextmenu'])addEventListener(t,e=>{if((run||rec||t==='mouseup')&&e.button>0&&SLOTS.some(s=>keys[s]&&keys[s].c==='M'+e.button))e.preventDefault()},true);
$('trBar').addEventListener('pointerdown',e=>{const b=e.target.closest('.tr-s');if(b&&e.button===0){e.preventDefault();if(run)press(b.dataset.s)}});
$('trPause').addEventListener('click',()=>pause(!run.pause));$('trStop').addEventListener('click',quit);
addEventListener('blur',()=>{if(run&&!run.learn)pause(true)});document.addEventListener('visibilitychange',()=>{if(document.hidden)pause(true)});

/* ---- Sprache ---- */
function setLang(l){lang=l;document.body.dataset.lang=l;document.documentElement.lang=l;document.querySelectorAll('.lang-sw button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.lang===l));try{localStorage.setItem('npg-lang',l)}catch(e){}
  $('trStop').textContent=tx('stop');$('trPause').textContent=tx(run&&run.pause?'weiter':'pause');texts();wahl();bar();labels();hint();if(run){if(run.pause){run.pause=false;pause(true)}}else if(!$('trRes').hidden&&lastRun)result(lastRun);else if(B)idle()}
document.querySelectorAll('.lang-sw button').forEach(b=>b.addEventListener('click',()=>setLang(b.dataset.lang)));
setLang(lang);readOpt();
})();
