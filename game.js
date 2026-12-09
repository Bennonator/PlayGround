const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const screens={mainMenu:$('#mainMenu'),missions:$('#missions'),arsenal:$('#arsenal'),settings:$('#settings')};
function show(id){Object.values(screens).forEach(s=>s.classList.remove('active'));$('#battleHUD').classList.add('hidden');if(screens[id])screens[id].classList.add('active')}
$$('[data-screen]').forEach(b=>b.onclick=()=>show(b.dataset.screen));$$('.back').forEach(b=>b.onclick=()=>show('mainMenu'));
const missions=[
 {title:'Vorstoß in die Ruinen',difficulty:'SCHWER',resources:'1 400',enemy:'MECHANISIERTE KOMPANIE',text:'Durchbrecht die Sperrzone und sichert den westlichen Stadtrand. Feindliche Panzer werden in den Ruinen gemeldet.'},
 {title:'Hinterhalt an der Kreuzung',difficulty:'EXTREM',resources:'1 650',enemy:'PANZERJÄGER-ZUG',text:'Sichert die Kreuzung und vernichtet den feindlichen Konvoi, bevor Verstärkungen eintreffen.'},
 {title:'Verteidigung der Stellung',difficulty:'NORMAL',resources:'2 000',enemy:'ZWEI INFANTERIEZÜGE',text:'Haltet die Verteidigungslinie. Feindliche Angriffe werden aus Nordosten erwartet.'}
];$$('.missionMarker').forEach(b=>b.onclick=()=>{$$('.missionMarker').forEach(x=>x.classList.remove('active'));b.classList.add('active');let m=missions[+b.dataset.mission];$('#missionTitle').text=text=m.title;$('#difficulty').textContent=m.difficulty;$('#resources').textContent=m.resources;$('#enemy').textContent=m.enemy;$('#missionText').textContent=m.text});

const units={inf:[
 {name:'SCHÜTZENTRUPP',icon:'♟',hp:100,spd:42,sight:220,weapon:'Karabiner 98k',ammo:180,armor:'Weich',mods:'Kein Modulschaden'},
 {name:'MG-TEAM',icon:'⊛',hp:120,spd:28,sight:260,weapon:'MG 42',ammo:360,armor:'Weich',mods:'Gurt-Kühlung'},
 {name:'PIONIERGRUPPE',icon:'⚒',hp:110,spd:35,sight:190,weapon:'MP 40',ammo:160,armor:'Weich',mods:'Sprengmittel'}
],tank:[
 {name:'PANZER IV G',icon:'▰',hp:760,spd:36,sight:330,weapon:'75 mm KwK 40',ammo:68,armor:'Front 80 / Seite 35 / Heck 20',mods:'Kette, Motor, Turm'},
 {name:'STUG III',icon:'◆',hp:680,spd:32,sight:300,weapon:'75 mm StuK 40',ammo:54,armor:'Front 80 / Seite 30 / Heck 20',mods:'Kette, Motor'},
 {name:'TIGER I',icon:'⬟',hp:980,spd:24,sight:380,weapon:'88 mm KwK 36',ammo:64,armor:'Front 100 / Seite 80 / Heck 25',mods:'Kette, Motor, Turm'}
],vehicle:[
 {name:'KÜBELWAGEN',icon:'▱',hp:260,spd:78,sight:260,weapon:'Kein Fahrzeug',ammo:'—',armor:'Leicht',mods:'Kette / Motor'},
 {name:'SDKFZ 251',icon:'▰',hp:420,spd:58,sight:290,weapon:'MG 34',ammo:400,armor:'Seite 12',mods:'Motor, Motorhaube'}
]};let activeTab='inf',activeUnit=0;
function renderUnits(){let list=$('#unitList');list.innerHTML='';units[activeTab].forEach((u,i)=>{let b=document.createElement('button');b.className='unitCard'+(i===activeUnit?' active':'');b.innerHTML=`<span>${u.icon}</span><b>${u.name}</b>`;b.onclick=()=>{activeUnit=i;renderUnits()};list.appendChild(b)});let u=units[activeTab][activeUnit];$('#stats').innerHTML=`<h3>${u.name}</h3><div class="stat"><span>LEBENS PUNKTE</span><b>${u.hp}</b></div><div class="stat"><span>GESCHWINDIGKEIT</span><b>${u.spd} km/h</b></div><div class="stat"><span>SICHTWEITE</span><b>${u.sight} m</b></div><div class="stat"><span>BEWAFFNUNG</span><b>${u.weapon}</b></div><div class="stat"><span>MUNITION</span><b>${u.ammo}</b></div><div class="stat"><span>LEICHTE PANZERUNG</span><b>${u.armor}</b></div><div class="modules"><b>MODULSCHÄDEN</b><br>${u.mods}</div>`;drawUnit(u)}
$$('.tab').forEach(t=>t.onclick=()=>{$$('.tab').forEach(x=>x.classList.remove('active'));t.classList.add('active');activeTab=t.dataset.tab;activeUnit=0;$('#armorZones').style.display=activeTab==='tank'?'flex':'none';renderUnits()});
let arsenalAngle=0,arsenalDrag=false,arsenalLastX=0,previewTime=0;
function resizePreviewCanvas(c){const rect=c.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,3);const w=Math.max(1,Math.round(rect.width*dpr)),h=Math.max(1,Math.round(rect.height*dpr));if(c.width!==w||c.height!==h){c.width=w;c.height=h}return dpr}
function drawDetailedPreview(u,g,dpr,now=0){g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,g.canvas.clientWidth,g.canvas.clientHeight);const cx=g.canvas.clientWidth/2,cy=g.canvas.clientHeight/2;g.save();g.translate(cx,cy);g.scale(2.15,2.15);const fake={x:0,y:0,team:'player',type:activeTab==='inf'?'soldier':'tank',angle:arsenalAngle,bodyAngle:arsenalAngle,turretAngle:arsenalAngle,stance:'stehen',move:null,walkPhase:now*.004,trackPhase:now*.0008,recoil:0,muzzle:0,smoke:0};const old=ctx;window._previewContext=g;drawTankTo(g,fake);window._previewContext=old;g.restore();g.setTransform(dpr,0,0,dpr,0,0);g.strokeStyle='rgba(190,180,140,.3)';g.beginPath();g.arc(cx,cy,150*dpr/dpr,0,Math.PI*2);g.stroke();g.beginPath();g.moveTo(cx,cy-150);g.lineTo(cx,cy+150);g.moveTo(cx-150,cy);g.lineTo(cx+150,cy);g.stroke()}
function drawUnit(u){const c=$('#unitCanvas'),dpr=resizePreviewCanvas(c),g=c.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,c.clientWidth,c.clientHeight);g.fillStyle='#34392e';g.fillRect(0,0,c.clientWidth,c.clientHeight);g.save();g.translate(c.clientWidth/2,c.clientHeight/2);g.scale(activeTab==='tank'?2.25:2.8,activeTab==='tank'?2.25:2.8);const fake={x:0,y:0,team:'player',type:activeTab==='inf'?'soldier':'tank',angle:arsenalAngle,bodyAngle:arsenalAngle,turretAngle:arsenalAngle,stance:'stehen',move:null,walkPhase:0,trackPhase:0,recoil:0,muzzle:0,smoke:0};if(fake.type==='tank')drawTankTo(g,fake);else drawSoldierTo(g,fake);g.restore();g.setTransform(dpr,0,0,dpr,0,0);g.strokeStyle='rgba(190,180,140,.3)';g.beginPath();g.arc(c.clientWidth/2,c.clientHeight/2,150,0,Math.PI*2);g.stroke();g.beginPath();g.moveTo(c.clientWidth/2,60);g.lineTo(c.clientWidth/2,c.clientHeight-60);g.moveTo(c.clientWidth/2-150,c.clientHeight/2);g.lineTo(c.clientWidth/2+150,c.clientHeight/2);g.stroke()}
renderUnits();
const unitCanvas=$('#unitCanvas');
unitCanvas.addEventListener('pointerdown',e=>{arsenalDrag=true;arsenalLastX=e.clientX;unitCanvas.setPointerCapture(e.pointerId)});
unitCanvas.addEventListener('pointermove',e=>{if(!arsenalDrag)return;arsenalAngle+=(e.clientX-arsenalLastX)*.018;arsenalLastX=e.clientX;drawUnit(units[activeTab][activeUnit])});
function endArsenalDrag(e){if(arsenalDrag)arsenalDrag=false}
unitCanvas.addEventListener('pointerup',endArsenalDrag);unitCanvas.addEventListener('pointercancel',endArsenalDrag);

function drawMenuScene(now){
 const c=$('#menuCanvas');if(!c)return;const dpr=Math.min(devicePixelRatio||1,3);const rect=c.getBoundingClientRect();const w=Math.max(1,Math.round(rect.width*dpr)),h=Math.max(1,Math.round(rect.height*dpr));if(c.width!==w||c.height!==h){c.width=w;c.height=h}const g=c.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,rect.width,rect.height);
 g.fillStyle='#343a2d';g.fillRect(0,0,rect.width,rect.height);g.globalAlpha=.55;g.fillStyle='#6a7054';for(let i=0;i<55;i++){const x=(i*173+now*.012)%rect.width,y=(i*97)%rect.height;g.beginPath();g.arc(x,y,1.5+(i%3),0,Math.PI*2);g.fill()}g.globalAlpha=1;
 const wr=g.save.bind(g),old=ctx;ctx=g;
 g.save();g.translate(rect.width*.72,rect.height*.66);g.rotate(-.18);g.fillStyle='rgba(8,10,7,.5)';g.beginPath();g.ellipse(5,25,70,28,0,0,Math.PI*2);g.fill();g.restore();
 const wreck={x:rect.width*.72,y:rect.height*.66,team:'enemy',type:'tank',angle:.18,bodyAngle:.18,turretAngle:.18+(Math.sin(now*.0005)*.35),move:null,tracked:true,trackPhase:0,recoil:0,muzzle:0,smoke:0};drawTank(wreck);
 for(let i=0;i<4;i++){const x=rect.width*(.62+i*.07),y=rect.height*(.72+(i%2)*.05);const soldier={x,y,team:i%2?'enemy':'player',type:'soldier',angle:Math.PI+(i%2)*.3,bodyAngle:Math.PI+(i%2)*.3,stance:'stehen',move:null,walkPhase:now*.003+i,tracked:false};drawSoldier(soldier)}
 ctx=old;
 // Krater, Sandsacklinie und leuchtende Rauchpinsel.
 g.save();g.fillStyle='rgba(12,14,11,.65)';for(let i=0;i<5;i++){g.beginPath();g.ellipse(rect.width*(.48+i*.09),rect.height*(.78-i*.035),34+i*4,16+i*2,0,0,Math.PI*2);g.fill()}g.restore();
 g.save();g.fillStyle='rgba(185,190,155,.18)';for(let i=0;i<8;i++){let x=rect.width*(.68+i*.014),y=rect.height*(.53-Math.sin(now*.001+i)*.018);g.beginPath();g.ellipse(x,y,18,10,0,0,Math.PI*2);g.fill()}g.restore();
}

function previewLoop(now){if(screens.arsenal.classList.contains('active')){if(!arsenalDrag&&activeTab==='tank')arsenalAngle+=.003;drawUnit(units[activeTab][activeUnit])}if(screens.mainMenu.classList.contains('active'))drawMenuScene(now);previewTime=now;requestAnimationFrame(previewLoop)}
requestAnimationFrame(previewLoop);

// Battle game
const canvas=$('#game'),ctx=canvas.getContext('2d');let W,H,game=null,selected=[],camera={x:0,y:0,zoom:1},keys={},direct=false,frame=false,pointers=new Map(),dragStart=null;const directInput={x:0,y:0,fire:false,pointerId:null};let controlled=null;
function resize(){W=Math.max(1,innerWidth*devicePixelRatio);H=Math.max(1,innerHeight*devicePixelRatio);canvas.width=W;canvas.height=H;canvas.style.width=innerWidth+'px';canvas.style.height=innerHeight+'px';canvas.style.display=game?'block':canvas.style.display}addEventListener('resize',resize);resize();
const world={w:2400,h:1600};
function makeWorld(){
  camera={x:1200,y:800,zoom:1};selected=[];
  let units=[];
  const add=(x,y,team,type,angle=-.3)=>units.push({x,y,team,type,hp:type==='tank'?760:100,ammo:type==='tank'?68:180,angle,bodyAngle:type==='tank'?angle:angle,turretAngle:type==='tank'?angle:angle,target:null,move:null,stance:'stehen',tracked:false,walkPhase:Math.random()*Math.PI*2,trackPhase:0,recoil:0,muzzle:0,smoke:0});

  // Visible starting force centered around the camera.
  add(1120,800,'player','soldier',0);
  add(1260,820,'player','tank',0);

  // Enemy units are close enough to see and engage immediately.
  add(1480,760,'enemy','soldier',Math.PI);
  add(1560,860,'enemy','soldier',Math.PI);
  add(1640,790,'enemy','tank',Math.PI);

  let covers=[
    {x:1380,y:670,w:220,h:46,hp:240,type:'wall'},
    {x:1320,y:930,w:210,h:44,hp:180,type:'bags'},
    {x:1180,y:620,w:48,h:180,hp:170,type:'wall'},
    {x:1020,y:1000,w:95,h:85,hp:300,type:'wreck'},
    {x:1500,y:1020,w:180,h:48,hp:200,type:'bags'}
  ];
  return {units,covers,particles:[],points:1400};
}
let loopRunning=false;
function startBattle(){
  Object.values(screens).forEach(s=>{s.classList.remove('active');s.style.display='none'});
  $('#mainMenu').style.display='none';
  canvas.style.display='block';
  resize();
  $('#battleHUD').classList.remove('hidden');
  $('#resumeBtn').classList.remove('hidden');
  game=makeWorld();
  selected=[game.units[0],game.units[1]];
  camera.x=(game.units[0].x+game.units[1].x)/2;
  camera.y=(game.units[0].y+game.units[1].y)/2;
  camera.zoom=1;
  $('#selectionHint').textContent='Einheit ausgewählt — Karte antippen zum Bewegen';
  if(!loopRunning){loopRunning=true;requestAnimationFrame(loop)}
}
$('#startMission').onclick=startBattle;
$('#resumeBtn').onclick=startBattle;
$('#pauseBtn').onclick=()=>{canvas.style.display='none';$('#battleHUD').classList.add('hidden');show('mainMenu')};
function screenToWorld(x,y){return{x:(x-innerWidth/2)/camera.zoom+camera.x,y:(y-innerHeight/2)/camera.zoom+camera.y}}
function los(a,b){for(const c of game.covers){if(c.hp<=0)continue;let dx=b.x-a.x,dy=b.y-a.y,steps=20;for(let i=1;i<20;i++){let x=a.x+dx*i/steps,y=a.y+dy*i/steps;if(x>c.x-c.w/2&&x<c.x+c.w/2&&y>c.y-c.h/2&&y<c.y+c.h/2)return false}}return true}
function update(dt){
 if(!game)return;
 for(const u of game.units){
  if(u.hp<=0)continue;
  if(u.team==='enemy'){
   const targets=game.units.filter(v=>v.team==='player'&&v.hp>0).sort((a,b)=>dist(u,a)-dist(u,b));
   const target=targets[0];
   if(target&&dist(u,target)<420&&los(u,target))u.target=target;
  }
  u.recoil=Math.max(0,(u.recoil||0)-dt*3.8);u.muzzle=Math.max(0,(u.muzzle||0)-dt*6);u.smoke=Math.max(0,(u.smoke||0)-dt*.55);
  if(u.move)u.trackPhase=(u.trackPhase||0)+dt*(u.type==='tank'?3.2:8);
  u.walkPhase=(u.walkPhase||0)+dt*(u.move?7:1);
  if(u.team==='player'&&direct&&u===controlled){
   const speed=u.type==='tank'?115:155,mag=Math.hypot(directInput.x,directInput.y);
   if(mag>.08&&!u.tracked){const scale=Math.min(1,mag);u.x=Math.max(12,Math.min(world.w-12,u.x+directInput.x*scale*speed*dt));u.y=Math.max(12,Math.min(world.h-12,u.y+directInput.y*scale*speed*dt));u.move=null;}
   if(u.aim){u.angle=Math.atan2(u.aim.y-u.y,u.aim.x-u.x)}
   u.fireCooldown=Math.max(0,(u.fireCooldown||0)-dt);
   if(directInput.fire&&u.ammo>0&&u.fireCooldown<=0){
    const enemies=game.units.filter(v=>v.team==='enemy'&&v.hp>0&&dist(u,v)<(u.type==='tank'?480:340)&&los(u,v));
    const target=enemies.sort((a,b)=>u.aim?dist(a,u.aim)-dist(b,u.aim):dist(u,a)-dist(u,b))[0];
    if(target){u.turretAngle=Math.atan2(target.y-u.y,target.x-u.x);u.ammo-=u.type==='tank'?4:1;target.hp-=u.type==='tank'?150:24;u.fireCooldown=u.type==='tank'?.85:.22;u.recoil=1;u.muzzle=1;u.smoke=1;game.particles.push({x:target.x,y:target.y,t:.7,kind:'fire'});if(target.hp<=0&&target.type==='tank')target.tracked=true;}
   }
  }else if(u.team==='player'&&u.move){
   const dx=u.move.x-u.x,dy=u.move.y-u.y,d=Math.hypot(dx,dy);
   if(d>8&&!u.tracked){const step=Math.min(d,dt*(u.type==='tank'?55:80));u.x+=dx/d*step;u.y+=dy/d*step;u.angle=Math.atan2(dy,dx)}else u.move=null;
  }
  if(u.team==='enemy'&&u.target&&u.target.hp>0)u.turretAngle=Math.atan2(u.target.y-u.y,u.target.x-u.x);
  if(u.team==='player'&&u.target&&u.target.hp>0)u.turretAngle=Math.atan2(u.target.y-u.y,u.target.x-u.x);
  if(u.target&&u.target.hp>0&&los(u,u.target)&&dist(u,u.target)<(u.type==='tank'?420:300)){
   if(!(direct&&u===controlled)){u.turretAngle=Math.atan2(u.target.y-u.y,u.target.x-u.x);u.angle=Math.atan2(u.target.y-u.y,u.target.x-u.x);u.fireCooldown=Math.max(0,(u.fireCooldown||0)-dt);if(u.ammo>0&&u.fireCooldown<=0){u.ammo-=u.type==='tank'?4:1;u.target.hp-=u.type==='tank'?150:7;u.fireCooldown=u.type==='tank'?.9:.75;if(u.type==='tank'){u.recoil=1;u.muzzle=1;u.smoke=1}if(u.target.hp<=0&&u.target.type==='tank')u.target.tracked=true;game.particles.push({x:u.target.x,y:u.target.y,t:.7,kind:'fire'})}}
  }else if(u.team==='player'&&u.target&&u.target.hp<=0)u.target=null;
 }
}
function dist(a,b){return Math.hypot(a.x-b.x,a.y-b.y)}

function angleDelta(a,b){return Math.atan2(Math.sin(b-a),Math.cos(b-a))}
function drawTank(u){
 const team=u.team==='player',moving=!!u.move&&!u.tracked,track=(u.trackPhase||0);
 u.bodyAngle=u.bodyAngle??(u.angle||0);u.turretAngle=u.turretAngle??u.bodyAngle;
 if(u.angle!=null)u.bodyAngle+=angleDelta(u.bodyAngle,u.angle)*.11;
 ctx.save();ctx.translate(u.x,u.y);
 ctx.fillStyle='rgba(10,12,9,.46)';ctx.beginPath();ctx.ellipse(7,17,42,24,0,0,Math.PI*2);ctx.fill();
 ctx.rotate(u.bodyAngle);ctx.translate(0,4);
 for(let side of [-1,1]){
  ctx.save();ctx.translate(0,side*23);
  ctx.fillStyle='#252821';ctx.beginPath();ctx.roundRect(-38,-10,76,20,7);ctx.fill();ctx.strokeStyle='#777a63';ctx.lineWidth=1.5;ctx.stroke();
  ctx.fillStyle='#151712';for(let i=-30;i<=30;i+=15){ctx.beginPath();ctx.arc(i,0,7.2,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#5c604c';ctx.lineWidth=1.5;ctx.stroke();ctx.beginPath();ctx.moveTo(i-4,0);ctx.lineTo(i+4,0);ctx.stroke()}
  ctx.strokeStyle='#747862';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-35,-9);ctx.lineTo(35,-9);ctx.moveTo(-35,9);ctx.lineTo(35,9);ctx.stroke();
  if(moving)for(let i=-34;i<=34;i+=8){let dx=((i+track*7)%68)-34;ctx.strokeStyle='#929480';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(dx,-9);ctx.lineTo(dx+side*1.5,9);ctx.stroke()}
  ctx.restore();
 }
 ctx.fillStyle=team?'#62684d':'#735548';ctx.beginPath();ctx.moveTo(-33,-18);ctx.lineTo(27,-18);ctx.lineTo(38,-8);ctx.lineTo(38,12);ctx.lineTo(24,19);ctx.lineTo(-33,19);ctx.closePath();ctx.fill();
 ctx.strokeStyle=team?'#88906c':'#9a7563';ctx.lineWidth=2;ctx.stroke();
 ctx.fillStyle='rgba(28,31,23,.28)';ctx.beginPath();ctx.moveTo(27,-18);ctx.lineTo(38,-8);ctx.lineTo(38,12);ctx.lineTo(24,19);ctx.closePath();ctx.fill();
 ctx.fillStyle='#4c513d';ctx.fillRect(-31,-14,14,28);ctx.strokeStyle='#34382d';ctx.strokeRect(-31,-14,14,28);
 ctx.fillStyle='#252820';for(let y=-12;y<=10;y+=7){ctx.fillRect(-28,y,8,3);ctx.fillRect(20,y,8,2)}
 ctx.strokeStyle='rgba(170,172,139,.35)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(-16,-12);ctx.lineTo(15,-12);ctx.moveTo(-18,13);ctx.lineTo(14,13);ctx.stroke();
 ctx.fillStyle='#b4a66a';ctx.beginPath();ctx.arc(-24,-15,2.4,0,Math.PI*2);ctx.fill();
 ctx.restore();
 ctx.save();ctx.translate(u.x,u.y);ctx.rotate(u.turretAngle); 
 ctx.fillStyle=team?'#5d6348':'#6f5045';ctx.beginPath();ctx.ellipse(-2,0,17,15,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle=team?'#89906b':'#98715f';ctx.lineWidth=2;ctx.stroke();
 ctx.fillStyle=team?'#535940':'#60483f';ctx.beginPath();ctx.arc(-4,0,10,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#2e3228';ctx.beginPath();ctx.arc(-7,-1,5,0,Math.PI*2);ctx.fill();
 ctx.strokeStyle='#22251e';ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(6,0);ctx.lineTo(25-(u.recoil||0)*7,0);ctx.stroke();
 ctx.strokeStyle='#777b65';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(7,0);ctx.lineTo(31-(u.recoil||0)*7,0);ctx.stroke();
 ctx.fillStyle='#3b3e32';ctx.fillRect(27-(u.recoil||0)*7,-3.5,7,7);ctx.strokeStyle='#151712';ctx.lineWidth=1;ctx.strokeRect(27-(u.recoil||0)*7,-3.5,7,7);
 ctx.strokeStyle='#4d513f';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(-5,-10);ctx.lineTo(-5,-20);ctx.moveTo(-3,-18);ctx.lineTo(-10,-24);ctx.stroke();
 if(u.muzzle>0){ctx.fillStyle=`rgba(255,244,170,${u.muzzle})`;ctx.beginPath();ctx.moveTo(34-(u.recoil||0)*7,0);ctx.lineTo(48-(u.recoil||0)*7,-7);ctx.lineTo(43-(u.recoil||0)*7,0);ctx.lineTo(48-(u.recoil||0)*7,7);ctx.closePath();ctx.fill()}
 ctx.restore();
 if(u.smoke>0){ctx.save();ctx.globalAlpha=u.smoke*.55;ctx.fillStyle='#77766a';for(let i=0;i<3;i++){ctx.beginPath();ctx.arc(u.x+Math.cos(u.turretAngle)*(35+i*8),u.y+Math.sin(u.turretAngle)*(35+i*8)-i*3,5+i*3,0,Math.PI*2);ctx.fill()}ctx.restore()}
}

function drawSoldier(u){
 u.bodyAngle=u.bodyAngle??(u.angle||0);if(u.angle!=null)u.bodyAngle+=angleDelta(u.bodyAngle,u.angle)*.16;
 const stance=u.stance||'stehen',walk=u.walkPhase||0,moving=!!u.move&&!u.tracked,team=u.team==='player';
 ctx.save();ctx.translate(u.x,u.y);ctx.rotate(u.bodyAngle);
 ctx.fillStyle='rgba(8,10,7,.48)';ctx.beginPath();ctx.ellipse(2,9,stance==='liegen'?24:12,stance==='liegen'?8:10,0,0,Math.PI*2);ctx.fill();
 if(stance==='liegen'){
  ctx.rotate(-.06);ctx.fillStyle=team?'#59634a':'#735143';ctx.beginPath();ctx.ellipse(-2,0,22,7,0,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#30352b';ctx.lineWidth=7;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-11,-4);ctx.lineTo(-25,-8);ctx.moveTo(-11,4);ctx.lineTo(-25,8);ctx.moveTo(9,-3);ctx.lineTo(28,-3);ctx.stroke();
  ctx.fillStyle=team?'#747c5c':'#89674f';ctx.beginPath();ctx.arc(-18,0,7,0,Math.PI*2);ctx.fill();ctx.fillStyle='#252920';ctx.fillRect(15,-3,19,6);ctx.fillStyle='#77725c';ctx.fillRect(29,-2,8,4);ctx.restore();return;
 }
 ctx.scale(1,stance==='hocken'?.72:1);const phase=moving?Math.sin(walk):0;
 // Füße treten vorne und hinten abwechselnd aus der Silhouette hervor.
 ctx.strokeStyle='#20241d';ctx.lineWidth=5;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-4,5);ctx.lineTo(-7+phase*6,15+Math.abs(phase)*2);ctx.moveTo(4,5);ctx.lineTo(7-phase*6,15+Math.abs(phase)*2);ctx.stroke();
 ctx.strokeStyle='#171913';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-7+phase*6,15);ctx.lineTo(-11+phase*7,18);ctx.moveTo(7-phase*6,15);ctx.lineTo(11-phase*7,18);ctx.stroke();
 // Schultern, taktische Weste und Rucksack: reine Draufsicht.
 ctx.fillStyle=team?'#626b54':'#705143';ctx.beginPath();ctx.ellipse(0,-1,11,13,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#85886c';ctx.lineWidth=1;ctx.stroke();
 ctx.fillStyle=team?'#3f4635':'#4b3a31';ctx.fillRect(-8,-7,16,14);ctx.strokeStyle='#25291f';ctx.strokeRect(-8,-7,16,14);
 ctx.fillStyle='#4b503e';ctx.beginPath();ctx.roundRect(-10,-12,20,8,3);ctx.fill();ctx.strokeStyle='#20231d';ctx.stroke();
 ctx.fillStyle='#34382e';ctx.fillRect(-6,-17,12,7);ctx.strokeStyle='#171912';ctx.strokeRect(-6,-17,12,7);
 // Helm mit Tarnflecken und zentraler Schattierung.
 ctx.fillStyle=team?'#747b5c':'#85664f';ctx.beginPath();ctx.arc(0,-10,7.2,0,Math.PI*2);ctx.fill();ctx.fillStyle='#565e45';ctx.beginPath();ctx.arc(-2,-12,4.8,Math.PI*.9,Math.PI*1.85);ctx.fill();ctx.strokeStyle='#25291f';ctx.lineWidth=1;ctx.stroke();
 ctx.fillStyle='rgba(20,22,17,.32)';ctx.beginPath();ctx.arc(2,-7,4.5,.1,Math.PI*.95);ctx.fill();
 // angewinkelte Arme folgen dem Lauf- und Waffenrhythmus.
 const shoulder=phase*1.2;ctx.strokeStyle=team?'#596250':'#684938';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(-8,-4);ctx.lineTo(-12,4+shoulder);ctx.moveTo(8,-4);ctx.lineTo(12,4-shoulder);ctx.stroke();
 ctx.fillStyle='#30332a';ctx.beginPath();ctx.ellipse(-11,5,3,2,phase*.2,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.ellipse(11,5,3,2,-phase*.2,0,Math.PI*2);ctx.fill();
 // Waffe zeigt nach vorn (oben in Blickrichtung).
 ctx.rotate(-phase*.018);ctx.fillStyle='#1a1c17';ctx.fillRect(-3,-26,6,20);ctx.fillStyle='#77745f';ctx.fillRect(-2,-38,4,15);ctx.fillStyle='#11130f';ctx.fillRect(-1,-43,2,8);ctx.restore();
}

function drawTankTo(g,u){
 const old=ctx;ctx=g;drawTank(u);ctx=old;
}
function drawSoldierTo(g,u){
 const old=ctx;ctx=g;drawSoldier(u);ctx=old;
}
function drawDetailedUnit(u){
 if(u.type==='tank')drawTank(u); else drawSoldier(u);
}

function draw(){if(!game||canvas.style.display==='none')return;ctx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0);ctx.clearRect(0,0,innerWidth,innerHeight);ctx.fillStyle='#42483a';ctx.fillRect(0,0,innerWidth,innerHeight);ctx.save();ctx.translate(innerWidth/2,innerHeight/2);ctx.scale(camera.zoom,camera.zoom);ctx.translate(-camera.x,-camera.y);
ctx.fillStyle='#555b48';ctx.fillRect(0,0,world.w,world.h);ctx.strokeStyle='rgba(180,180,140,.12)';ctx.lineWidth=1;for(let x=0;x<world.w;x+=80){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,world.h);ctx.stroke()}for(let y=0;y<world.h;y+=80){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(world.w,y);ctx.stroke()}
ctx.fillStyle='#303c38';ctx.beginPath();ctx.moveTo(0,120);ctx.bezierCurveTo(500,300,250,950,700,1600);ctx.lineTo(820,1600);ctx.bezierCurveTo(390,950,620,300,120,120);ctx.fill();ctx.fillStyle='#777963';ctx.beginPath();ctx.moveTo(-100,1350);ctx.bezierCurveTo(500,1120,900,1260,1500,780);ctx.lineTo(1550,850);ctx.bezierCurveTo(1000,1320,500,1190,-100,1420);ctx.fill();
// Asphalt wear, cracks and grass detail.
ctx.save();ctx.globalAlpha=.38;ctx.strokeStyle='#34382f';ctx.lineWidth=1.5;for(let i=0;i<38;i++){let x=(i*137)%world.w,y=(i*i*43+290)%world.h;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+18+(i%7)*4,y+7);ctx.lineTo(x+25+(i%5)*3,y+28);ctx.stroke()}ctx.strokeStyle='#66704f';for(let i=0;i<55;i++){let x=(i*89+37)%world.w,y=(i*151+91)%world.h;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-3,y-7);ctx.moveTo(x,y);ctx.lineTo(x+4,y-9);ctx.moveTo(x,y);ctx.lineTo(x+1,y-12);ctx.stroke()}ctx.restore();
for(const c of game.covers){if(c.hp<=0)continue;
 ctx.save();ctx.translate(c.x,c.y);
 ctx.fillStyle='rgba(10,12,9,.38)';ctx.beginPath();ctx.ellipse(7,c.h*.38,c.w*.58,c.h*.34,0,0,Math.PI*2);ctx.fill();
 if(c.type==='bags'){for(let row=0;row<Math.max(2,Math.round(c.h/22));row++){for(let x=-c.w/2+18;x<c.w/2;x+=36){ctx.save();ctx.translate(x+(row%2)*18,row*20-c.h/2+12);ctx.rotate((x*7+row*3)%11*.025-.12);ctx.fillStyle='#77745c';ctx.beginPath();ctx.ellipse(0,0,19,11,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#4e4e40';ctx.lineWidth=1;ctx.stroke();ctx.restore()}}}
 else if(c.type==='wall'){ctx.fillStyle='#77745f';ctx.fillRect(-c.w/2,-c.h/2,c.w,c.h);ctx.strokeStyle='#4f503f';ctx.lineWidth=2;ctx.strokeRect(-c.w/2,-c.h/2,c.w,c.h);for(let y=-c.h/2+12;y<c.h/2;y+=24){for(let x=-c.w/2+(Math.round(y)%48?12:0);x<c.w/2;x+=48){ctx.strokeStyle='rgba(54,55,44,.75)';ctx.strokeRect(x,y,46,22)}}}
 else if(c.type==='wreck'){ctx.rotate(-.12);ctx.fillStyle='#252922';ctx.fillRect(-c.w/2,-c.h/2,c.w,c.h);ctx.fillStyle='#3a3d32';ctx.beginPath();ctx.moveTo(-c.w*.38,-c.h*.35);ctx.lineTo(c.w*.2,-c.h*.35);ctx.lineTo(c.w*.38,-c.h*.05);ctx.lineTo(-c.w*.34,-c.h*.05);ctx.closePath();ctx.fill();ctx.strokeStyle='#11130f';ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(-c.w*.28,-c.h*.38);ctx.lineTo(c.w*.25,-c.h*.38);ctx.stroke();ctx.fillStyle='#090a08';for(let x of [-c.w*.36,c.w*.36]){ctx.beginPath();ctx.arc(x,c.h*.38,18,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#777863';ctx.lineWidth=3;ctx.stroke()}ctx.strokeStyle='#171914';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-c.w*.12,-c.h*.25);ctx.lineTo(c.w*.1,-c.h*.05);ctx.moveTo(c.w*.1,-c.h*.25);ctx.lineTo(-c.w*.12,-c.h*.05);ctx.stroke();ctx.fillStyle='rgba(25,25,20,.72)';ctx.fillRect(-c.w*.08,-c.h*.35,c.w*.12,c.h*.12)}
 ctx.restore()}
for(const u of game.units){if(u.hp<=0)continue;let visible=u.team==='player'||game.units.some(v=>v.team==='player'&&los(v,u)&&dist(v,u)<(v.type==='tank'?380:280));if(!visible)continue;
 drawDetailedUnit(u);

if(selected.includes(u)){ctx.save();ctx.setLineDash([10,7]);ctx.strokeStyle='#e7ca78';ctx.shadowColor='#e7ca78';ctx.shadowBlur=14;ctx.lineWidth=4;ctx.beginPath();ctx.arc(u.x,u.y,u.type==='tank'?38:30,0,Math.PI*2);ctx.stroke();ctx.restore()}
if(u.move){let dx=u.move.x-u.x,dy=u.move.y-u.y;if(Math.hypot(dx,dy)>8){ctx.save();ctx.setLineDash([8,10]);ctx.lineWidth=3;ctx.strokeStyle='rgba(230,205,128,.95)';ctx.beginPath();ctx.moveTo(u.x,u.y);ctx.lineTo(u.move.x,u.move.y);ctx.stroke();ctx.setLineDash([]);ctx.strokeStyle='#f2d58b';ctx.lineWidth=2;ctx.beginPath();ctx.arc(u.move.x,u.move.y,12,0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.moveTo(u.move.x-5,u.move.y);ctx.lineTo(u.move.x+5,u.move.y);ctx.moveTo(u.move.x,u.move.y-5);ctx.lineTo(u.move.x,u.move.y+5);ctx.stroke();ctx.restore()}}
let hp=u.hp/(u.type==='tank'?760:100);ctx.fillStyle='#191b17';ctx.fillRect(u.x-16,u.y-25,32,4);ctx.fillStyle=hp>.5?'#a7b276':'#b06a45';ctx.fillRect(u.x-16,u.y-25,32*Math.min(1,hp),4)}
for(let i=game.particles.length-1;i>=0;i--){let p=game.particles[i];ctx.fillStyle=`rgba(255,180,70,${p.t})`;ctx.beginPath();ctx.arc(p.x,p.y,8+(1-p.t)*20,0,7);ctx.fill();p.t-=.04;if(p.t<=0)game.particles.splice(i,1)}ctx.restore();requestAnimationFrame(loop)}
function loop(t){let dt=.016;update(dt);draw()}
canvas.addEventListener('pointerdown',e=>{if(!game)return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});canvas.setPointerCapture(e.pointerId);if(pointers.size===1)dragStart={pointerId:e.pointerId,cameraX:camera.x,cameraY:camera.y,startClientX:e.clientX,startClientY:e.clientY,moved:false};else dragStart=null});
canvas.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId)||!game)return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===1&&dragStart&&dragStart.pointerId===e.pointerId){const dx=e.clientX-dragStart.startClientX,dy=e.clientY-dragStart.startClientY;if(Math.hypot(dx,dy)>8)dragStart.moved=true;if(dragStart.moved&&!direct){camera.x=dragStart.cameraX-dx/camera.zoom;camera.y=dragStart.cameraY-dy/camera.zoom}}else if(pointers.size===2&&!direct){const pts=[...pointers.values()],d=Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y);if(!canvas.lastPinch)canvas.lastPinch=d;camera.zoom=Math.max(.55,Math.min(2,camera.zoom*(d/canvas.lastPinch)));canvas.lastPinch=d}});
function handleMapTap(clientX,clientY){const w=screenToWorld(clientX,clientY);let hit=null,best=Infinity;for(const u of game.units){if(u.team!=='player'||u.hp<=0)continue;const radius=u.type==='tank'?58:48,d=dist(u,w);if(d<=radius&&d<best){hit=u;best=d}}
 if(direct){if(controlled){controlled.aim=w;const enemy=game.units.filter(u=>u.team==='enemy'&&u.hp>0).sort((a,b)=>dist(a,w)-dist(b,w))[0];if(enemy)controlled.target=enemy;}return}
 if(hit&&!frame){selected=[hit];$('#selectionHint').textContent=hit.type==='tank'?'Panzer ausgewählt':'Einheit ausgewählt';return}
 if(!hit&&!frame&&selected.length){for(const u of selected){u.move={x:w.x,y:w.y};u.target=null;u.aim=null}}
}
canvas.addEventListener('pointerup',e=>{if(!game)return;const shouldTap=dragStart&&dragStart.pointerId===e.pointerId&&!dragStart.moved&&pointers.size===1;pointers.delete(e.pointerId);if(shouldTap)handleMapTap(e.clientX,e.clientY);canvas.lastPinch=null;if(pointers.size===0)dragStart=null});
canvas.addEventListener('pointercancel',e=>{pointers.delete(e.pointerId);if(pointers.size===0){dragStart=null;canvas.lastPinch=null}});
canvas.addEventListener('wheel',e=>{camera.zoom=Math.max(.55,Math.min(2,camera.zoom*(e.deltaY>0?.9:1.1)));e.preventDefault()},{passive:false});
$('#stanceBtn').onclick=()=>{let s=['stehen','hocken','liegen'];selected.forEach(u=>u.stance=s[(s.indexOf(u.stance)+1)%3]);let i=(parseInt($('#stanceBtn').dataset.standing)+1)%3;$('#stanceBtn').dataset.standing=i;$('#stanceBtn').querySelector('small').textContent=s[i].toUpperCase();$('#stanceBtn').innerHTML=(i===0?'♙':i===1?'♟':'＿')+`<small>${s[i].toUpperCase()}</small>`};
$('#grenadeBtn').onclick=()=>{if(!selected.length||!game)return;let u=selected[0],target=game.units.find(v=>v.team==='enemy'&&v.hp>0);if(target){let g={x:target.x,y:target.y,t:1};game.particles.push(g);for(const c of game.covers)if(dist(c,target)<100)c.hp-=120;target.hp-=180}};
$('#medkitBtn').onclick=()=>selected.forEach(u=>u.hp=Math.min(u.type==='tank'?760:100,u.hp+35));
function resetDirectControls(){directInput.x=0;directInput.y=0;directInput.fire=false;directInput.pointerId=null;const nub=$('#joystick i');if(nub)nub.style.transform='translate(-50%,-50%)';}
function enterDirect(){if(!game||!selected.length||selected[0].hp<=0){$('#selectionHint').textContent='Wähle zuerst eine eigene Einheit';return}controlled=selected[0];controlled.aim=null;direct=true;resetDirectControls();$('#battleHUD').classList.add('direct');$('#selectionHint').textContent=`Direktsteuerung: ${controlled.type==='tank'?'Panzer':'Infanterie'}`}
function leaveDirect(){direct=false;controlled=null;resetDirectControls();$('#battleHUD').classList.remove('direct')}
$('#directBtn').onclick=enterDirect;$('#leaveDirect').onclick=leaveDirect;
$('#frameBtn').onclick=()=>{frame=!frame};
const joystick=$('#joystick'),joystickNub=$('#joystick i');
function moveJoystick(e){const rect=joystick.getBoundingClientRect(),cx=rect.left+rect.width/2,cy=rect.top+rect.height/2,limit=Math.max(1,rect.width*.34);let dx=e.clientX-cx,dy=e.clientY-cy,d=Math.hypot(dx,dy);if(d>limit){dx=dx/d*limit;dy=dy/d*limit}directInput.x=dx/limit;directInput.y=dy/limit;joystickNub.style.transform=`translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px))`}
joystick.addEventListener('pointerdown',e=>{if(!direct)return;e.preventDefault();e.stopPropagation();directInput.pointerId=e.pointerId;joystick.setPointerCapture(e.pointerId);moveJoystick(e)});
joystick.addEventListener('pointermove',e=>{if(directInput.pointerId!==e.pointerId)return;e.preventDefault();moveJoystick(e)});
function releaseJoystick(e){if(directInput.pointerId!==e.pointerId)return;directInput.pointerId=null;directInput.x=0;directInput.y=0;joystickNub.style.transform='translate(-50%,-50%)'}
joystick.addEventListener('pointerup',releaseJoystick);joystick.addEventListener('pointercancel',releaseJoystick);joystick.addEventListener('lostpointercapture',releaseJoystick);
const fireBtn=$('#fireBtn');
fireBtn.addEventListener('pointerdown',e=>{if(!direct)return;e.preventDefault();e.stopPropagation();directInput.fire=true;fireBtn.setPointerCapture(e.pointerId)});
function releaseFire(){directInput.fire=false}
fireBtn.addEventListener('pointerup',releaseFire);fireBtn.addEventListener('pointercancel',releaseFire);fireBtn.addEventListener('lostpointercapture',releaseFire);
$$('.reinforce').forEach(b=>b.onclick=()=>{if(!game||b.classList.contains('cooling'))return;let cost={soldier:240,tank:900,jeep:520}[b.dataset.type];if(game.points<cost)return;game.points-=cost;b.classList.add('cooling');setTimeout(()=>b.classList.remove('cooling'),8000);$('#points').textContent=game.points;let type=b.dataset.type==='tank'?'tank':'soldier';let visibleTopLeft=screenToWorld(30,innerHeight*.5);let x=Math.max(40,visibleTopLeft.x+(Math.random()*50));let y=visibleTopLeft.y+(Math.random()*100-50);game.units.push({x,y,team:'player',type,hp:type==='tank'?760:100,ammo:type==='tank'?68:180,angle:0,bodyAngle:0,turretAngle:0,target:null,move:{x:camera.x,y:camera.y},stance:'stehen',tracked:false,walkPhase:Math.random()*Math.PI*2,trackPhase:0,recoil:0,muzzle:0,smoke:0})});
$('#volume').oninput=e=>document.body.style.filter=`brightness(${0.75+e.target.value/400})`; 
