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
function drawUnit(u){const c=$('#unitCanvas'),g=c.getContext('2d');g.clearRect(0,0,c.width,c.height);g.save();g.translate(260,210);g.rotate(-.12);g.fillStyle='#20231d';g.strokeStyle='#9a9b7d';g.lineWidth=3;if(activeTab==='tank'||activeTab==='vehicle'){g.fillStyle='#555843';g.strokeRect(-95,-28,190,56);g.fillRect(-70,-95,140,190);g.fillStyle='#686b50';g.beginPath();g.arc(0,0,58,0,7);g.fill();g.stroke();g.fillStyle='#3a3d31';g.beginPath();g.arc(0,0,38,0,7);g.fill();g.strokeStyle='#aaa98a';g.beginPath();g.moveTo(0,-35);g.lineTo(0,-155);g.lineWidth=12;g.stroke();g.fillStyle='#181a16';g.fillRect(-105,-70,16,140);g.fillRect(89,-70,16,140)}else{g.fillStyle='#5d6049';for(let i=-3;i<4;i++){g.beginPath();g.arc(i*32,0,18,0,7);g.fill();g.stroke()}g.fillStyle='#33362c';g.fillRect(-8,-65,16,130);g.strokeStyle='#aaa98a';g.beginPath();g.moveTo(0,0);g.lineTo(0,-130);g.stroke()}g.restore();g.strokeStyle='rgba(190,180,140,.3)';g.beginPath();g.arc(260,210,150,0,7);g.stroke();g.beginPath();g.moveTo(260,60);g.lineTo(260,360);g.moveTo(110,210);g.lineTo(410,210);g.stroke()}
renderUnits();

// Battle game
const canvas=$('#game'),ctx=canvas.getContext('2d');let W,H,game=null,selected=[],camera={x:0,y:0,zoom:1},keys={},direct=false,frame=false,pointers=new Map(),dragStart=null;const directInput={x:0,y:0,fire:false,pointerId:null};let controlled=null;
function resize(){W=Math.max(1,innerWidth*devicePixelRatio);H=Math.max(1,innerHeight*devicePixelRatio);canvas.width=W;canvas.height=H;canvas.style.width=innerWidth+'px';canvas.style.height=innerHeight+'px';canvas.style.display=game?'block':canvas.style.display}addEventListener('resize',resize);resize();
const world={w:2400,h:1600};
function makeWorld(){
  camera={x:1200,y:800,zoom:1};selected=[];
  let units=[];
  const add=(x,y,team,type,angle=-.3)=>units.push({x,y,team,type,hp:type==='tank'?760:100,ammo:type==='tank'?68:180,angle,target:null,move:null,stance:'stehen',tracked:false});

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
  if(u.team==='player'&&direct&&u===controlled){
   const speed=u.type==='tank'?115:155,mag=Math.hypot(directInput.x,directInput.y);
   if(mag>.08&&!u.tracked){const scale=Math.min(1,mag);u.x=Math.max(12,Math.min(world.w-12,u.x+directInput.x*scale*speed*dt));u.y=Math.max(12,Math.min(world.h-12,u.y+directInput.y*scale*speed*dt));u.move=null;}
   if(u.aim){u.angle=Math.atan2(u.aim.y-u.y,u.aim.x-u.x)}
   u.fireCooldown=Math.max(0,(u.fireCooldown||0)-dt);
   if(directInput.fire&&u.ammo>0&&u.fireCooldown<=0){
    const enemies=game.units.filter(v=>v.team==='enemy'&&v.hp>0&&dist(u,v)<(u.type==='tank'?480:340)&&los(u,v));
    const target=enemies.sort((a,b)=>u.aim?dist(a,u.aim)-dist(b,u.aim):dist(u,a)-dist(u,b))[0];
    if(target){u.angle=Math.atan2(target.y-u.y,target.x-u.x);u.ammo-=u.type==='tank'?4:1;target.hp-=u.type==='tank'?150:24;u.fireCooldown=u.type==='tank'?.85:.22;game.particles.push({x:target.x,y:target.y,t:.7});if(target.hp<=0&&target.type==='tank')target.tracked=true;}
   }
  }else if(u.team==='player'&&u.move){
   const dx=u.move.x-u.x,dy=u.move.y-u.y,d=Math.hypot(dx,dy);
   if(d>8&&!u.tracked){const step=Math.min(d,dt*(u.type==='tank'?55:80));u.x+=dx/d*step;u.y+=dy/d*step;u.angle=Math.atan2(dy,dx)}else u.move=null;
  }
  if(u.target&&u.target.hp>0&&los(u,u.target)&&dist(u,u.target)<(u.type==='tank'?420:300)){
   if(!(direct&&u===controlled)){u.angle=Math.atan2(u.target.y-u.y,u.target.x-u.x);u.fireCooldown=Math.max(0,(u.fireCooldown||0)-dt);if(u.ammo>0&&u.fireCooldown<=0){u.ammo-=u.type==='tank'?4:1;u.target.hp-=u.type==='tank'?150:7;u.fireCooldown=u.type==='tank'?.9:.75;if(u.target.hp<=0&&u.target.type==='tank')u.target.tracked=true;game.particles.push({x:u.target.x,y:u.target.y,t:.7})}}
  }else if(u.team==='player'&&u.target&&u.target.hp<=0)u.target=null;
 }
}
function dist(a,b){return Math.hypot(a.x-b.x,a.y-b.y)}
function draw(){if(!game||canvas.style.display==='none')return;ctx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0);ctx.clearRect(0,0,innerWidth,innerHeight);ctx.fillStyle='#42483a';ctx.fillRect(0,0,innerWidth,innerHeight);ctx.save();ctx.translate(innerWidth/2,innerHeight/2);ctx.scale(camera.zoom,camera.zoom);ctx.translate(-camera.x,-camera.y);
ctx.fillStyle='#555b48';ctx.fillRect(0,0,world.w,world.h);ctx.strokeStyle='rgba(180,180,140,.12)';ctx.lineWidth=1;for(let x=0;x<world.w;x+=80){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,world.h);ctx.stroke()}for(let y=0;y<world.h;y+=80){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(world.w,y);ctx.stroke()}
ctx.fillStyle='#303c38';ctx.beginPath();ctx.moveTo(0,120);ctx.bezierCurveTo(500,300,250,950,700,1600);ctx.lineTo(820,1600);ctx.bezierCurveTo(390,950,620,300,120,120);ctx.fill();ctx.fillStyle='#777963';ctx.beginPath();ctx.moveTo(-100,1350);ctx.bezierCurveTo(500,1120,900,1260,1500,780);ctx.lineTo(1550,850);ctx.bezierCurveTo(1000,1320,500,1190,-100,1420);ctx.fill();
for(const c of game.covers){if(c.hp<=0)continue;ctx.fillStyle=c.type==='wreck'?'#2b2d27':c.type==='bags'?'#77745c':'#676957';ctx.fillRect(c.x-c.w/2,c.y-c.h/2,c.w,c.h);ctx.strokeStyle='#9a9978';ctx.strokeRect(c.x-c.w/2,c.y-c.h/2,c.w,c.h)}
for(const u of game.units){if(u.hp<=0)continue;let visible=u.team==='player'||game.units.some(v=>v.team==='player'&&los(v,u)&&dist(v,u)<(v.type==='tank'?380:280));if(!visible)continue;ctx.save();ctx.translate(u.x,u.y);ctx.rotate(u.angle);if(u.type==='tank'){ctx.fillStyle=u.team==='player'?'#5f6849':'#6d4a3d';ctx.fillRect(-28,-18,56,36);ctx.fillStyle='#74775a';ctx.beginPath();ctx.arc(0,0,17,0,7);ctx.fill();ctx.fillStyle='#292c24';ctx.fillRect(-32,-23,64,5);ctx.fillRect(-32,18,64,5);ctx.fillRect(-2,-3,45,6)}else{ctx.fillStyle=u.team==='player'?'#8e9872':'#8f5948';ctx.beginPath();ctx.arc(0,0,10,0,7);ctx.fill();ctx.fillStyle='#1e211b';ctx.fillRect(-2,-3,23,4)}ctx.restore();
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
$$('.reinforce').forEach(b=>b.onclick=()=>{if(!game||b.classList.contains('cooling'))return;let cost={soldier:240,tank:900,jeep:520}[b.dataset.type];if(game.points<cost)return;game.points-=cost;b.classList.add('cooling');setTimeout(()=>b.classList.remove('cooling'),8000);$('#points').textContent=game.points;let type=b.dataset.type==='tank'?'tank':'soldier';let visibleTopLeft=screenToWorld(30,innerHeight*.5);let x=Math.max(40,visibleTopLeft.x+(Math.random()*50));let y=visibleTopLeft.y+(Math.random()*100-50);game.units.push({x,y,team:'player',type,hp:type==='tank'?760:100,ammo:type==='tank'?68:180,angle:0,target:null,move:{x:camera.x,y:camera.y},stance:'stehen',tracked:false})});
$('#volume').oninput=e=>document.body.style.filter=`brightness(${0.75+e.target.value/400})`; 
