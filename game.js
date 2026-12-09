'use strict';
const canvas=document.getElementById('canvas'),ctx=canvas.getContext('2d');
const map={w:1600,h:900};
let W,H,dpr=1,camera={x:0,y:0,zoom:1},running=false,paused=false,speed=1,time=402,selected=[],units=[],particles=[],smokes=[],bullets=[],dead=[],objective={relay:false,tanks:false,hold:45};
let supply=640,fuel=320,drag=null,mouse={x:0,y:0,down:false},hudTick=0,last=performance.now(),shake=0;
const names={rifle:'Rifle Team',engineer:'Engineer',mg:'M.G. Team',tank:'Light Tank'};
function resize(){dpr=Math.min(devicePixelRatio||1,2);W=innerWidth;H=innerHeight;canvas.width=W*dpr;canvas.height=H*dpr;canvas.style.width=W+'px';canvas.style.height=H+'px';ctx.setTransform(dpr,0,0,dpr,0,0);camera.zoom=Math.max(.72,Math.min(1.05,(W-410)/(1600)));camera.zoom=Math.max(.58,camera.zoom);camera.x=Math.max(0,(map.w*camera.zoom-W)/2);camera.y=Math.max(0,(map.h*camera.zoom-H)/2)}addEventListener('resize',resize);resize();
function unit(type,x,y,team){const stats={rifle:[100,52,170,7,.6],engineer:[80,36,150,5,.5],mg:[130,28,210,9,.9],tank:[260,20,310,18,1.4]}[type];return{id:Math.random(),type,team,x,y,vx:0,vy:0,tx:x,ty:y,radius:type==='tank'?19:11,hp:stats[0],max:stats[0],speed:stats[1],range:stats[2],damage:stats[3],cooldown:stats[4],cd:Math.random(),order:null,angle:0,selected:false}}
function seed(){units=[];[["rifle",285,550],["rifle",340,585],["engineer",300,500],["mg",365,530],["tank",235,620]].forEach(a=>units.push(unit(a[0],a[1],a[2],'ally')));
for(let i=0;i<7;i++)units.push(unit(i%3?'rifle':'mg',1180+i*42,220+(i%3)*55,'enemy'));units.push(unit('tank',1370,330,'enemy'));units.push(unit('tank',1260,390,'enemy'));}
seed();
const relay={x:860,y:350,r:36,hp:220,max:220,team:'neutral'};
function world(e){const r=canvas.getBoundingClientRect();return{x:(e.clientX-r.left)/camera.zoom+camera.x,y:(e.clientY-r.top)/camera.zoom+camera.y}}
canvas.addEventListener('pointerdown',e=>{if(!running)return;const p=world(e);mouse.down=true;drag={sx:p.x,sy:p.y,x:p.x,y:p.y,client:e.pointerType==='touch'};e.preventDefault();});
canvas.addEventListener('pointermove',e=>{const p=world(e);mouse.x=p.x;mouse.y=p.y;if(drag&&mouse.down){drag.x=p.x;drag.y=p.y}});
canvas.addEventListener('pointerup',e=>{if(!running)return;mouse.down=false;const p=world(e);if(e.button===2){issueMove(p.x,p.y);drag=null;return}const dx=p.x-drag.sx,dy=p.y-drag.sy;if(Math.abs(dx)+Math.abs(dy)>18){selected=[];units.forEach(u=>{if(u.team==='ally'&&u.x>Math.min(drag.sx,p.x)&&u.x<Math.max(drag.sx,p.x)&&u.y>Math.min(drag.sy,p.y)&&u.y<Math.max(drag.sy,p.y)){selected.push(u);u.selected=true}})}else{const hit=units.find(u=>Math.hypot(u.x-p.x,u.y-p.y)<u.radius+7);selected=[];if(hit&&hit.team==='ally'){selected=[hit];hit.selected=true}else if(hit&&hit.team==='enemy'&&selected.length){selected.forEach(u=>u.order={type:'attack',target:hit})}}updateSelection();drag=null});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
function issueMove(x,y){if(!selected.length)return;if(selected.length>1){selected.forEach((u,i)=>{const a=i*2.3,r=18+i*2;u.order={type:'move',x:x+Math.cos(a)*r,y:y+Math.sin(a)*r}})}else selected.forEach(u=>u.order={type:'move',x,y});toast('MOVE ORDER CONFIRMED')}
function update(dt){if(!running||paused)return;dt*=speed;time+=dt*.25*speed;hudTick-=dt;if(hudTick<=0){hudTick=.25;updateHud()}
  if(shake>0)shake-=dt;
  for(const u of units){u.cd-=dt;if(u.team==='ally'||u.team==='enemy'){}
    let enemy=null;
    if(u.order&&u.order.type==='attack'&&u.order.target&&u.order.target.hp>0){enemy=u.order.target}else{let best=9999;for(const v of units)if(v.team!==u.team){let d=Math.hypot(v.x-u.x,v.y-u.y);if(d<best&&d<u.range*.9){best=d;enemy=v}}}
    if(enemy){u.angle=Math.atan2(enemy.y-u.y,enemy.x-u.x);if(Math.hypot(enemy.x-u.x,enemy.y-u.y)<=u.range){u.vx=u.vy=0;if(u.cd<=0){u.cd=u.cooldown;shoot(u,enemy)}}else moveToward(u,enemy.x,enemy.y,dt)}
    else if(u.order&&u.order.type==='move'){if(Math.hypot(u.order.x-u.x,u.order.y-u.y)>7)moveToward(u,u.order.x,u.order.y,dt);else u.order=null}
    else if(u.team==='enemy'){const nearest=units.filter(v=>v.team==='ally').sort((a,b)=>Math.hypot(a.x-u.x,a.y-u.y)-Math.hypot(b.x-u.x,b.y-u.y))[0];if(nearest&&Math.hypot(nearest.x-u.x,nearest.y-u.y)<520)moveToward(u,nearest.x,nearest.y,dt)}
    u.x+=u.vx*dt;u.y+=u.vy*dt;u.x=Math.max(20,Math.min(map.w-20,u.x));u.y=Math.max(20,Math.min(map.h-20,u.y));
  }
  units=units.filter(u=>{if(u.hp<=0){for(let i=0;i<12;i++)particles.push({x:u.x,y:u.y,vx:(Math.random()-0.5)*70,vy:(Math.random()-0.5)*70,life:1+Math.random(),c:i%3?'#b58b4e':'#25251e'});if(Math.random()<.35)smokes.push({x:u.x,y:u.y,r:8,life:8});return false}return true});
  for(const b of bullets){b.life-=dt;b.x+=b.vx*dt;b.y+=b.vy*dt;if(b.life<=0||!b.target||b.target.hp<=0)b.done=true;if(b.target&&Math.hypot(b.target.x-b.x,b.target.y-b.y)<10){b.target.hp-=b.damage;for(let i=0;i<4;i++)particles.push({x:b.x,y:b.y,vx:(Math.random()-.5)*40,vy:(Math.random()-.5)*40,life:.5,c:'#d2b565'});b.done=true}}
  bullets=bullets.filter(b=>!b.done);
  for(const p of particles){p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=.97;p.vy*=.97}particles=particles.filter(p=>p.life>0);
  for(const s of smokes){s.life-=dt;s.r+=dt*5;s.y-=dt*3}smokes=smokes.filter(s=>s.life>0);
}
function moveToward(u,x,y,dt){const a=Math.atan2(y-u.y,x-u.x);u.angle=a;u.vx=Math.cos(a)*u.speed;u.vy=Math.sin(a)*u.speed}
function shoot(a,b){bullets.push({x:a.x,y:a.y,vx:0,vy:0,target:b,damage:a.damage,life:1.2});const d=Math.max(1,Math.hypot(b.x-a.x,b.y-a.y));const speed=d/.18;bullets[bullets.length-1].vx=(b.x-a.x)/d*speed;bullets[bullets.length-1].vy=(b.y-a.y)/d*speed;if(a.type==='tank'||a.type==='mg')shake=.12}

function render(){ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#31372f';ctx.fillRect(0,0,W,H);ctx.save();ctx.translate(-camera.x*camera.zoom,-camera.y*camera.zoom);ctx.scale(camera.zoom,camera.zoom);
drawTerrain();for(const s of smokes){ctx.globalAlpha=Math.max(0,s.life/8);ctx.fillStyle='#777';ctx.beginPath();ctx.arc(s.x,s.y,s.r,0,7);ctx.fill()}ctx.globalAlpha=1;
drawRelay();for(const u of units.slice().sort((a,b)=>a.y-b.y))drawUnit(u);
for(const b of bullets){ctx.strokeStyle='#e4ca7c';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(b.x,b.y);ctx.lineTo(b.x-b.vx*.04,b.y-b.vy*.04);ctx.stroke()}
for(const p of particles){ctx.globalAlpha=Math.min(1,p.life);ctx.fillStyle=p.c;ctx.fillRect(p.x,p.y,3,3)}ctx.globalAlpha=1;
if(drag&&mouse.down){ctx.strokeStyle='#d6d1a1';ctx.fillStyle='#d6d1a122';ctx.lineWidth=1/camera.zoom;ctx.fillRect(drag.sx,drag.sy,drag.x-drag.sx,drag.y-drag.sy);ctx.strokeRect(drag.sx,drag.sy,drag.x-drag.sx,drag.y-drag.sy)}ctx.restore();drawMinimap();}
function drawTerrain(){ctx.fillStyle='#555e43';ctx.fillRect(0,0,map.w,map.h);ctx.fillStyle='#6b704f';ctx.fillRect(0,0,160,900);ctx.fillStyle='#4b5037';ctx.fillRect(1450,0,150,900);
ctx.save();ctx.translate(0,80);ctx.strokeStyle='#8b8065';ctx.lineWidth=92;ctx.beginPath();ctx.moveTo(-30,560);ctx.bezierCurveTo(280,520,520,480,760,420);ctx.bezierCurveTo(1020,355,1200,280,1630,180);ctx.stroke();ctx.strokeStyle='#777159';ctx.lineWidth=2;ctx.setLineDash([18,24]);ctx.beginPath();ctx.moveTo(-30,560);ctx.bezierCurveTo(280,520,520,480,760,420);ctx.bezierCurveTo(1020,355,1200,280,1630,180);ctx.stroke();ctx.restore();ctx.setLineDash([]);
ctx.fillStyle='#343a2d';ctx.fillRect(510,440,320,18);ctx.fillRect(530,458,18,70);ctx.fillStyle='#8b8062';ctx.fillRect(950,285,180,22);ctx.fillStyle='#3a402f';ctx.beginPath();ctx.arc(1030,296,45,0,7);ctx.fill();
ctx.strokeStyle='#454b39';ctx.lineWidth=2;for(let y=80;y<850;y+=55){ctx.beginPath();ctx.moveTo(0,y);for(let x=0;x<map.w;x+=35)ctx.lineTo(x,y+Math.sin(x*.025+y)*7);ctx.stroke()}ctx.fillStyle='#4d4b3b';for(let i=0;i<12;i++)ctx.fillRect(1120+i*20,500+(i%2)*9,14,14)}
function drawRelay(){ctx.fillStyle='#777758';ctx.fillRect(relay.x-28,relay.y-24,56,48);ctx.fillStyle='#30362d';ctx.fillRect(relay.x-20,relay.y-16,40,32);ctx.strokeStyle='#a7a17a';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(relay.x,relay.y-16);ctx.lineTo(relay.x,relay.y-70);ctx.lineTo(relay.x+28,relay.y-58);ctx.stroke();ctx.fillStyle='#bcb17a';ctx.beginPath();ctx.arc(relay.x,relay.y-70,4,0,7);ctx.fill();ctx.fillStyle='#151815';ctx.fillRect(relay.x-25,relay.y-28,50,4);if(!objective.relay){ctx.font='10px Arial';ctx.fillStyle='#d5d2b5';ctx.textAlign='center';ctx.fillText('RELAY',relay.x,relay.y+44)}}
function drawUnit(u){ctx.save();ctx.translate(u.x,u.y);ctx.rotate(u.angle||0);ctx.fillStyle=u.team==='ally'?(u.type==='tank'?'#9b9a78':'#78896a'):(u.type==='tank'?'#a1735a':'#9b6656');
if(u.type==='tank'){ctx.fillRect(-17,-12,34,24);ctx.fillStyle='#66664f';ctx.beginPath();ctx.arc(0,0,9,0,7);ctx.fill();ctx.strokeStyle='#b3b09a';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(5,0);ctx.lineTo(26,0);ctx.stroke()}else{ctx.beginPath();ctx.ellipse(0,0,u.radius,u.radius*.75,0,0,7);ctx.fill();ctx.strokeStyle=u.team==='ally'?'#c1c5a4':'#c49a88';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(4,0);ctx.lineTo(u.type==='mg'?20:15,0);ctx.stroke();ctx.strokeStyle='#2d3029';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-4,-6);ctx.lineTo(-4,7);ctx.stroke()}ctx.restore();
if(u.team==='ally'&&u.hp<u.max){ctx.fillStyle='#23251f';ctx.fillRect(u.x-15,u.y-u.radius-10,30,3);ctx.fillStyle='#899d6a';ctx.fillRect(u.x-15,u.y-u.radius-10,30*u.hp/u.max,3)}if(u.selected){ctx.strokeStyle='#e2dcaa';ctx.lineWidth=2;ctx.beginPath();ctx.arc(u.x,u.y,u.radius+6,0,7);ctx.stroke();ctx.fillStyle='#d8d4a9';ctx.fillRect(u.x-3,u.y-u.radius-15,6,6)}}
function drawMinimap(){const c=document.getElementById('minimap'),x=c.getContext('2d');x.fillStyle='#2d3228';x.fillRect(0,0,c.width,c.height);for(const u of units){x.fillStyle=u.team==='ally'?'#aebd87':u.team==='enemy'?'#ba806b':'#aaa';x.fillRect(u.x/map.w*c.width,u.y/map.h*c.height,3,3)}x.strokeStyle='#d4d09b';x.lineWidth=1;x.strokeRect(camera.x/map.w*c.width,camera.y/map.h*c.height,W/camera.zoom/map.w*c.width,H/camera.zoom/map.h*c.height)}

function updateSelection(){const area=document.getElementById('selectionInfo');if(!selected.length){area.innerHTML='<div class="emptySelection">NO UNIT SELECTED</div>';return}if(selected.length===1){const u=selected[0];area.innerHTML=`<div class="selectionCard"><h2>${names[u.type].toUpperCase()}</h2><div class="stats"><span>HP ${Math.ceil(u.hp)}</span><span>DMG ${u.damage}</span><span>RNG ${u.range}</span></div><div class="health"><i style="width:${u.hp/u.max*100}%"></i></div></div><div class="actionButtons"><button id="moveBtn">MOVE</button><button id="holdBtn">HOLD</button><button id="guardBtn">GUARD</button></div>`;document.getElementById('moveBtn').onclick=()=>toast('RIGHT-CLICK A DESTINATION');document.getElementById('holdBtn').onclick=()=>{selected.forEach(v=>v.order={type:'hold'});toast('UNIT HOLDING')};document.getElementById('guardBtn').onclick=()=>{selected.forEach(v=>v.order=null);toast('GUARDING POSITION')}}else{area.innerHTML=`<div class="selectionCard"><h2>${selected.length} UNITS SELECTED</h2><div class="stats"><span>GROUP READY</span></div><div class="health"><i style="width:100%"></i></div></div><div class="actionButtons"><button id="moveAll">MOVE</button><button id="holdAll">HOLD</button><button id="guardAll">GUARD</button></div>`;document.getElementById('moveAll').onclick=()=>toast('RIGHT-CLICK A DESTINATION');document.getElementById('holdAll').onclick=()=>{selected.forEach(v=>v.order={type:'hold'});toast('SQUADS HOLDING')};document.getElementById('guardAll').onclick=()=>{selected.forEach(v=>v.order=null);toast('GUARDING')}}}

let relaySec=0,objectiveStarted=false,toastTimer;
function toast(text){const t=document.getElementById('toast');t.textContent=text;t.style.opacity=1;clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.style.opacity=0,1600)}
function updateHud(){document.getElementById('supply').textContent=Math.floor(supply);document.getElementById('fuel').textContent=Math.floor(fuel);const m=Math.floor(time/60),s=Math.floor(time%60);document.getElementById('clock').textContent=String(m).padStart(2,'0')+':'+String(s).padStart(2,'0');
  if(!objective.relay){const near=units.some(u=>u.team==='ally'&&Math.hypot(u.x-relay.x,u.y-relay.y)<90);relaySec+=near?.25:near?0:-.08;relaySec=Math.max(0,relaySec);if(relaySec>=3){objective.relay=true;document.getElementById('obj1').classList.add('done');document.getElementById('obj1').querySelector('em').textContent='SECURED';toast('RELAY STATION SECURED')}}
  const enemyTanks=units.filter(u=>u.team==='enemy'&&u.type==='tank').length;if(!objective.tanks&&enemyTanks===0){objective.tanks=true;document.getElementById('obj2').classList.add('done');document.getElementById('obj2').querySelector('em').textContent='CLEAR';toast('HOSTILE ARMOR DESTROYED')}
  if(objective.relay&&objective.tanks&&!objectiveStarted){objectiveStarted=true;toast('HOLD THE ROAD FOR EXTRACTION')}
  if(objectiveStarted&&objective.hold>0){objective.hold-=.25;document.getElementById('obj3').querySelector('em').textContent='0:'+String(Math.ceil(objective.hold)).padStart(2,'0');if(objective.hold<=0)endGame(true)}
  const allies=units.filter(u=>u.team==='ally');if(running&&allies.length===0)endGame(false);
  document.getElementById('squadList').innerHTML=allies.slice(0,5).map((u,i)=>`<div class="squad"><div class="squadIcon"></div><div><b>${names[u.type].toUpperCase()}</b><div class="health"><i style="width:${u.hp/u.max*100}%"></i></div><small>ALPHA-${i+1}</small></div></div>`).join('')}

function endGame(win){if(!running)return;running=false;document.getElementById('endScreen').classList.remove('hidden');document.getElementById('endTitle').textContent=win?'MISSION COMPLETE':'MISSION FAILED';document.getElementById('endText').textContent=win?'Dust Road is secure. Extraction convoy inbound.':'No combat-effective units remain in the AO.'}

const costs={rifle:[80,10],engineer:[110,10],mg:[140,20],tank:[300,80]};document.querySelectorAll('.build').forEach(b=>b.onclick=()=>{const type=b.dataset.unit,[s,f]=costs[type];if(supply<s||fuel<f){toast('INSUFFICIENT RESOURCES');return}supply-=s;fuel-=f;const n=unit(type,210+Math.random()*100,650+Math.random()*50,'ally');n.order={type:'move',x:430+Math.random()*120,y:560+Math.random()*100};units.push(n);toast(names[type].toUpperCase()+' DEPLOYED')});

document.querySelectorAll('.speedBtn').forEach(b=>b.onclick=()=>{document.querySelectorAll('.speedBtn').forEach(v=>v.classList.remove('active'));b.classList.add('active');const v=Number(b.dataset.speed);paused=v===0;speed=paused?1:v});
document.getElementById('startBtn').onclick=()=>{document.getElementById('startScreen').style.display='none';running=true};document.getElementById('restartBtn').onclick=()=>{location.reload()};

const keys={};addEventListener('keydown',e=>keys[e.key.toLowerCase()]=true);addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
function loop(now){const dt=Math.min(.05,(now-last)/1000);last=now;if(running){if(keys.arrowleft||keys.a)camera.x-=5;if(keys.arrowright||keys.d)camera.x+=5;if(keys.arrowup||keys.w)camera.y-=5;if(keys.arrowdown||keys.s)camera.y+=5;camera.x=Math.max(0,Math.min(map.w-W/camera.zoom,camera.x));camera.y=Math.max(0,Math.min(map.h-H/camera.zoom,camera.y));update(dt)}render();requestAnimationFrame(loop)}requestAnimationFrame(loop);



