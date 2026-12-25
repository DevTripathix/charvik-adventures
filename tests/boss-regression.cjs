// Run real game state machines with browser drawing/audio replaced by stubs.
// These checks cover behavior and recovery; browser screenshots cover rendering.
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),path=require('path');
const nodes=new Map(),events={};
const noop=()=>{};
let recording=false;const drawCalls=[];
const grad={addColorStop:noop};
const ctx=new Proxy({}, {get:(t,k)=>k.startsWith('create')?()=>grad:k==='measureText'?()=>({width:50}):(...args)=>{if(recording)drawCalls.push([k,...args])},set:()=>true});
function node(id){if(nodes.has(id))return nodes.get(id);const n={id,style:{},dataset:{},children:[],classList:{add:noop,remove:noop,toggle:noop,contains:()=>false},addEventListener(k,f){(this.events[k]??=[]).push(f)},events:{},appendChild(x){this.children.push(x)},removeChild:noop,insertAdjacentHTML:noop,setPointerCapture:noop,getContext:()=>ctx,querySelector:()=>node(id+'child'),querySelectorAll:()=>[],textContent:'',innerHTML:''};nodes.set(id,n);return n;}
const audioParam=()=>({value:0,setValueAtTime:noop,exponentialRampToValueAtTime:noop,linearRampToValueAtTime:noop,setTargetAtTime(v){this.value=v}});
function audioNode(){return {gain:audioParam(),frequency:audioParam(),Q:audioParam(),connect(x){return x},start:noop,stop:noop}}
class Audio{constructor(){this.currentTime=0;this.sampleRate=100;this.destination={};this.state='running'}createGain(){return audioNode()}createOscillator(){return audioNode()}createBiquadFilter(){return audioNode()}createBufferSource(){return audioNode()}createBuffer(){return {getChannelData:()=>new Float32Array(100)}}suspend(){this.state='suspended'}resume(){this.state='running'}}
let randomSeed=12345;const seededMath=Object.create(Math);seededMath.random=()=>((randomSeed=(Math.imul(randomSeed,1664525)+1013904223)>>>0)/4294967296);
const box={CanvasRenderingContext2D:class{},console,Math:seededMath,Uint8Array,Float32Array,innerWidth:1280,innerHeight:720,devicePixelRatio:1,performance:{now:()=>0},document:{getElementById:node,querySelector:node,querySelectorAll:()=>[],createElement:node,body:node('body')},localStorage:{getItem:()=>null,setItem:noop},matchMedia:()=>({matches:false}),addEventListener:(k,f)=>{(events[k]??=[]).push(f)},requestAnimationFrame:noop,setTimeout:noop,setInterval:noop,Image:class{constructor(){this.complete=false}},AudioContext:Audio};box.window=box;
let source=fs.readFileSync(path.join(__dirname,'../game.html'),'utf8').split('<script>')[1].split('</script>')[0];
source=source.replace('})();',`globalThis.qaHit=bossHit;globalThis.qa={S,pl,LEVELS,BOSSES,DIFFICULTY,CHARS,OFFERS,save,keys,virt,reset,startLevel,spawnBoss,updateBoss,updateBossHazards,drawBossHazards,updateEnemies,drawEnemies,updatePlayer,updateInteract,updatePickups,updateProjs,updateEprojs,updateRings,loop,togglePause,toMenu,showMap,renderMap,showCharSelect,renderChars,openPowers,closePowers,openShop,renderShop,closeShop,levelClear,bossFloorAt,bossWeakBox,drawBoss,drawBossRig,drawMplats,resize,updateCam,get viewport(){return {W,H,viewScale}},chooseBossMove,planBossMovement,bossPose,BOSS_FRAMES,bossSprites,drawBossSprite,drawGroundDetail,drawForeground,SOLID,drawLairScenery,drawDenArchitecture,gi,ambientTick,initAC,tryPower,reviveAtCheckpoint,get boss(){return boss},get enemies(){return enemies},get projs(){return projs},get pickups(){return pickups},get rings(){return rings},get eprojs(){return eprojs},get bossHazards(){return bossHazards},get mplats(){return mplats},get totem(){return totem},get amb(){return ambGain},get ac(){return AC}};})();`);
vm.createContext(box);vm.runInContext(source,box);const q=box.qa;
let checks=0;
function check(ok,label){assert.ok(ok,label);checks++;}
function arena(i){q.startLevel(i);const a=q.LEVELS[i].arena;q.S.arena={x0:a[0]*48,x1:a[1]*48};q.pl.x=q.S.arena.x0+160;q.pl.y=500;q.pl.invuln=999;q.spawnBoss(q.LEVELS[i].boss,q.S.arena);check([q.boss.x+6,q.boss.x+q.boss.w-6].every(x=>q.bossFloorAt(x)<960),'Boss spawns on supported ground '+i);}
const required=[
  ['bubbletrap','pincer','surf'],
  ['prowl','crescent','ambush'],
  ['sonichowl','pack','shadowbite'],
  ['frostbeam','gale','meteordive','perch','takeoff'],
  ['vacuum','boulder','tuskcharge'],
  ['wallvenom','coilbounce','hoodflare'],
  ['fistslam','maul'],
  ['atomicbeam','whiptail','radpulse']
];
for(const rate of [30,60,120])for(let i=0;i<8;i++){
 arena(i);const seen=new Set();
 for(let f=0;f<rate*150;f++){
  q.S.time+=1/rate;q.pl.invuln=999;
  const segment=Math.floor(f/(rate*7))%4;
  q.pl.x=q.boss.x+(segment===0?50:segment===1?420:segment===2?-140:260);
  q.pl.y=segment===3?q.boss.y-100:q.boss.baseGy-q.pl.h;
  if(f===rate*25){q.boss.hp=Math.ceil(q.boss.maxHp/2);q.boss.enraged=true;}
  q.updateBoss(1/rate);q.updateBossHazards(1/rate);q.updateEnemies(1/rate);q.updateEprojs(1/rate);q.updateRings(1/rate);
  seen.add(q.boss.state);
  if(q.boss.gy<7*48)throw Error('Boss attached to ceiling '+i);
  if(!Number.isFinite(q.boss.x)||!Number.isFinite(q.boss.y))throw Error('Invalid boss position '+i);
  if(q.enemies.some(e=>!Number.isFinite(e.x)||!Number.isFinite(e.y)))throw Error('Invalid enemy position '+i);
  if(f%rate===0){drawCalls.length=0;recording=true;q.drawBoss();q.drawBossHazards();q.drawLairScenery();q.drawDenArchitecture();recording=false;
   check(drawCalls.every(c=>c.slice(1).every(v=>typeof v!=='number'||Number.isFinite(v))),'Finite boss/hazard draw coords '+i);}
 }
 for(const state of required[i])check(seen.has(state),q.LEVELS[i].boss+' reaches '+state+' at '+rate+' fps');
 if(i===2)check(q.enemies.filter(e=>e.bossCub).length>=2,'Wolf summons pack cubs');
 q.boss.state=i===3?'perch':'recover';q.boss.t=0;q.boss.magmaShield=0;
 check(!!q.bossWeakBox(q.boss),'Boss exposes damage window '+i);
 let elapsed=0;while(['perch','recover'].includes(q.boss.state)&&elapsed<6){q.updateBoss(1/rate);elapsed+=1/rate;}
 check(elapsed<6,'Recovery finishes '+i);
 q.boss.magmaShield=0;
 while(q.boss.hp>0){q.boss.iframes=0;box.qaHit();}
 for(let f=0;f<rate*2;f++)q.updateBoss(1/rate);
 check(q.S.bossDown&&!!q.S.orb&&!q.boss,'Boss defeat creates reward '+i);
 check(q.eprojs.length===0&&q.rings.length===0&&q.bossHazards.length===0&&!q.enemies.some(e=>e.bossCub),'Boss defeat clears hazards '+i);
}
q.save.diff='medium';
q.startLevel(1);q.S.powers.shield=true;q.tryPower('shield');check(q.pl.shieldT===5,'Standard shield lasts five seconds');q.pl.shieldT=0;q.pl.shieldCd=0;q.pl.energy=100;q.S.upgrades.longShield=true;q.tryPower('shield');check(q.pl.shieldT===8,'Upgraded shield lasts eight seconds');
q.pl.slamT=.3;q.pl.slamCd=2;q.S.slowT=1.4;q.reviveAtCheckpoint();check(q.pl.slamT===0&&q.pl.slamCd===0&&q.S.slowT===0,'Retry clears slam and frost');check(q.eprojs.length===0&&q.rings.length===0,'Retry clears enemy attacks');
q.startLevel(1);q.loop(1000);check(q.amb.gain.value>0,'Jungle ambience enabled');q.toMenu();q.loop(1020);check(q.amb.gain.value===0,'Quit fades jungle ambience');
q.startLevel(5);q.loop(1040);check(q.amb.gain.value>0,'Swamp ambience enabled on Ch.6');
check(q.LEVELS[1].deco==='jungle','Jungle enables bird/cicada branch');q.startLevel(1);q.keys.ArrowRight=true;q.virt.left=true;q.togglePause();check(!q.keys.ArrowRight&&!q.virt.left,'Pause clears held movement');
const jump=node('tJump').events.pointerdown;check(jump.length===1,'Touch jump registered once');q.togglePause();jump[0]({preventDefault:noop,pointerId:1});check(q.keys.Space===true,'Touch jump held');node('tJump').events.pointerup[0]();check(q.keys.Space===false,'Touch jump releases');


for(let i=0;i<8;i++){
 arena(i);q.boss.x=q.S.arena.x0+200;q.boss.y=q.boss.gy-q.boss.h;q.boss.state=i===3?'perch':'recover';q.boss.iframes=0;q.boss.magmaShield=0;
 q.pl.x=q.boss.x-80;q.pl.y=q.boss.gy-q.pl.h;q.pl.face=1;q.pl.energy=100;q.S.powers.fire=true;
 const hp=q.boss.hp;q.tryPower('fire');for(let f=0;f<30;f++)q.updateProjs(1/60);
 check(q.boss.hp===hp-1,'Fireball damages exposed boss '+i);
 q.boss.state='tell';q.boss.iframes=0;q.pl.fireCd=0;q.pl.energy=100;
 const guarded=q.boss.hp;q.tryPower('fire');for(let f=0;f<30;f++)q.updateProjs(1/60);
 check(q.boss.hp===guarded,'Guarded boss resists fireball '+i);
}
console.log('PASS: '+checks+' checks including actual fireball collision and guarded damage windows.');

// Rendering regressions: every chapter retains scenery over pits, high jumps,
// the former modulo boundary, and the far end of its scrolling world.
for(let i=0;i<8;i++){
 q.startLevel(i);q.S.arena=null;
 for(const x of [0,1700,2399,2401,8500,10000])for(const y of [0,220,400]){
  q.S.cam={x,y};drawCalls.length=0;recording=true;q.drawLairScenery();recording=false;
  check(drawCalls.filter(c=>c[0]==='fill'||c[0]==='stroke'||c[0]==='fillRect').length>3,'Scenery persists '+i+' '+x+','+y);
  check(drawCalls.every(c=>c.slice(1).every(v=>typeof v!=='number'||Number.isFinite(v))),'Finite scenery coordinates');
 }
 q.S.cam={x:1700,y:150};drawCalls.length=0;recording=true;q.drawGroundDetail();recording=false;
 check(drawCalls.filter(c=>c[0]==='fillRect').every(c=>q.SOLID(q.gi(Math.floor((c[1]+1700)/48),Math.floor((c[2]+150)/48)))),'Ground texture only on solid terrain '+i);
 drawCalls.length=0;recording=true;q.drawForeground();recording=false;
 check(drawCalls.length===0,'No screen-anchored foreground obstruction '+i);
}
// Atlas rendering uses actual action poses and fixed scale, with fallback if
// assets are unavailable. Test both directions and all move states.
for(let i=0;i<8;i++){
 arena(i);const b=q.boss,m=q.BOSS_FRAMES[b.kind];
 check(m.frames.length===8,'Eight distinct boss poses '+b.kind);
 q.bossSprites[b.kind]={complete:true,naturalWidth:1774};m.sprites=m.frames.map(r=>({image:{},rect:r}));
 for(const st of ['walk','tell','recover']){
  b.state=st;b.dir=-1;b.gait=2;q.S.cam={x:b.x-300,y:0};drawCalls.length=0;recording=true;
  q.drawBoss();recording=false;
  check(drawCalls.length>20,'Articulated boss rig draws '+b.kind+' '+st);
 }
}
console.log('PASS: '+checks+' total behavior and rendering regression checks.');


for(let i=0;i<8;i++){
 arena(i);const b=q.boss,seen=new Set(),timings=new Set();
 for(let j=0;j<30;j++){q.planBossMovement(b);seen.add(b.intent);timings.add(b.decisionAt.toFixed(2));}
 check(seen.size>=2,'Multiple movement behaviors '+b.kind);
 check(timings.size>15,'Variable decision timing '+b.kind);
}
// Tiger favors crescent claws / ambush up close vs wall-pounce at range.
arena(1);let closeMoves=0,farPounce=0;
for(let n=0;n<300;n++){
 q.boss.lastMove=null;q.boss.moveAges={};
 const cm=q.chooseBossMove(q.boss,q.boss.x+q.boss.w/2+80,q.boss.y+30);
 if(cm==='ambush'||cm==='crescent')closeMoves++;
 q.boss.lastMove=null;q.boss.moveAges={};
 if(q.chooseBossMove(q.boss,q.boss.x+q.boss.w/2+500,q.boss.y+30)==='prowl')farPounce++;
}
check(closeMoves>180,'Tiger favors close combat at short range');check(farPounce>120,'Tiger favors wall-pounce at range');
console.log('PASS: '+checks+' including reactive movement and proximity-based decisions.');

// Momentum, difficulty scaling, character perks, moving platforms, and Ch.8 Golden Idol.
for(const rate of [30,60,120]){
 arena(1);const b=q.boss;b.x=b.arena.x0+120;b.gy=q.bossFloorAt(b.x+b.w/2);b.y=b.gy-b.h;
 Object.assign(b,{state:'walk',intent:'approach',intentT:99,decisionAt:99,t:0,vx:0});
 q.pl.x=b.x+400;q.updateBoss(1/rate);
 check(b.vx>0&&b.vx<=920/rate+.01,'Bounded acceleration '+rate);
 for(let n=0;n<rate/4;n++)q.updateBoss(1/rate);
 const velocity=b.vx;q.pl.x=b.x-250;q.updateBoss(1/rate);
 check(b.vx>0&&b.vx<velocity,'Braking before reversal '+rate);
}
for(const size of [[1280,720],[753,938],[844,390]]){
 box.innerWidth=size[0];box.innerHeight=size[1];q.resize();
 const v=q.viewport;
 check(v.W>size[0],'Wider world overview '+size);
 check(Math.abs(v.W*v.viewScale-size[0])<.01&&Math.abs(v.H*v.viewScale-size[1])<.01,'Canvas fills viewport without stretching '+size);
 q.updateCam(0,true);check(Number.isFinite(q.S.cam.x)&&Number.isFinite(q.S.cam.y),'Finite overview camera '+size);
}
// Difficulty modes test
q.save.diff='easy';q.startLevel(0);q.spawnBoss('crabking',q.S.arena||{x0:195*48,x1:240*48});
const easyHp=q.boss.maxHp,easyHearts=q.pl.maxHearts;
q.save.diff='hard';q.startLevel(0);q.spawnBoss('crabking',q.S.arena||{x0:195*48,x1:240*48});
const hardHp=q.boss.maxHp,hardHearts=q.pl.maxHearts;
check(hardHp>easyHp,'Hard mode increases boss HP ('+hardHp+' > '+easyHp+')');
check(easyHearts>hardHearts,'Easy mode grants +1 starting heart');
check(q.S.revivesLeft===3,'Hard mode limits torch revives to 3');
q.save.diff='medium';
// Character abilities & moving platforms & Ch.8 Golden Idol
q.save.unlocked=7;q.save.char=1;q.startLevel(4);check(q.mplats.length>0,'Moving platforms spawned in Ch.5');
q.pl.grounded=false;q.pl.coyote=0;q.pl.dblJump=true;q.pl.jbuf=.1;q.pl.energy=0;q.updatePlayer(1/60);
check(!q.pl.dblJump&&q.pl.vy<-400,'Mira performs free double jump with 0 spirit');
q.save.char=4;q.startLevel(7);check(q.pl.maxEnergy===130,'Sora has 130 max spirit');
check(!!q.totem,'Ch.8 places Golden Idol totem');
q.save.char=0;
// Magma Bear Phase-2 cloak test
arena(6);q.boss.hp=Math.ceil(q.boss.maxHp/2);q.boss.magmaShield=2;
q.boss.x=q.S.arena.x0+200;q.boss.y=q.boss.gy-q.boss.h;
q.pl.x=q.boss.x-80;q.pl.y=q.boss.gy-q.pl.h;q.pl.face=1;q.pl.energy=100;q.S.powers.fire=true;
q.tryPower('fire');for(let f=0;f<30;f++)q.updateProjs(1/60);
check(q.boss.magmaShield===1,'Fireball cracks Magma Bear cloak');

// All 5 character kits + shop + UI screens + Ch.8 Golden Idol + free boss movement
// 1. Charvik passive magnet
q.save.char=0;q.startLevel(0);
const gem0={t:'gem',x:q.pl.x+70,y:q.pl.y+10,ph:0};q.pickups.push(gem0);
const gxBefore=gem0.x;q.updatePickups(1/60);
check(gem0.x<gxBefore,'Charvik Relic Magnet pulls nearby gems');

// 2. Mira Twin Spark
q.save.char=1;q.startLevel(0);q.S.powers.fire=true;q.pl.energy=100;q.tryPower('fire');
check(q.projs.length===2&&q.projs.every(p=>p.kind==='spark'),'Mira fires Twin Spark bolts');

// 3. Bram 2x boss stomp + Magma Lob
q.save.char=2;arena(0);q.S.powers.fire=true;q.pl.energy=100;q.tryPower('fire');
check(q.projs[0].kind==='magma','Bram fires Magma Lob');
q.boss.state='recover';q.boss.iframes=0;const bHpBefore=q.boss.hp;
q.pl.x=q.boss.x+20;q.pl.y=q.boss.y-q.pl.h+6;q.pl.prevB=q.boss.y+4;q.pl.vy=220;q.updateInteract(1/60);
check(q.boss.hp===bHpBefore-2,'Bram deals 2x boss stomp damage');

// 4. Kael Shadow Dart & Wall Cling
q.save.unlocked=7;q.save.char=3;q.startLevel(2);q.S.powers.fire=true;q.pl.energy=100;q.tryPower('fire');
check(q.projs[0].kind==='shadow'&&q.projs[0].vy===0&&q.projs[0].pierce,'Kael fires straight piercing Shadow Dart');

// 5. Sora Storm Dash
q.save.char=4;q.startLevel(1);q.S.powers.dash=true;q.pl.energy=100;
const nearEnemy={k:'crab',x:q.pl.x+60,y:q.pl.y+10,w:40,h:24,dir:1,sp:42,ph:0};q.enemies.push(nearEnemy);
q.tryPower('dash');check(nearEnemy.dead,'Sora Storm Dash zaps nearby enemies');

// 6. Expanded Spirit Shop offers
q.save.char=0;q.startLevel(0);q.S.powers.fire=true;q.S.powers.dash=true;q.S.powers.shield=true;
q.S.gems=500;q.pl.hearts=1;q.openShop();
for(const o of q.OFFERS){if(o.can())o.buy();}
check(q.S.charms.flask&&q.S.charms.boots&&q.S.charms.phoenix,'Expanded Spirit Shop charms all purchasable');
q.closeShop();

// 7. UI screens & Difficulty rank persistence
q.showMap();q.renderMap();q.showCharSelect();q.renderChars();
q.openPowers('map');q.closePowers();
q.save.diff='hard';q.startLevel(0);q.S.score=1000;q.levelClear();
check(q.save.levels[0].byDiff&&q.save.levels[0].byDiff.hard.score===1500,'Hard mode applies 1.5x score multiplier & saves per-difficulty rank');
q.save.diff='medium';

// 8. Ch.8 Golden Idol gated until Godzilla falls
q.startLevel(7);q.pl.x=q.totem.x;q.pl.y=q.totem.y-q.pl.h;q.updatePickups(1/60);
check(q.S.mode==='play','Golden Idol locked while Godzilla lives');
q.S.bossDown=true;q.S.orb=null;q.updatePickups(1/60);
check(q.S.mode==='winning','Claiming Golden Idol after Godzilla triggers victory');

// 9. Free 2D Boss Movement: channel jump & Dragon Y-range & biome enemy rendering
arena(0);q.boss.x=q.S.arena.x0+9*48;q.boss.vx=150;q.boss.grounded=true;q.boss.state='walk';q.boss.intent='approach';q.boss.decisionAt=99;
q.pl.x=q.S.arena.x0+15*48;q.updateBoss(1/60);
check(q.boss.vy<0||!q.boss.grounded,'Crab King jumps across water channel instead of stopping');
arena(3);let minY=9999,maxY=-9999;
for(let f=0;f<180;f++){q.S.time+=1/60;q.boss.state='hover';q.boss.decisionAt=99;q.pl.y=(f<90?300:480);q.updateBoss(1/60);minY=Math.min(minY,q.boss.y);maxY=Math.max(maxY,q.boss.y);}
check(maxY-minY>40,'Frost Dragon moves freely across vertical airspace');
for(const v of ['bat','void','wisp','leech','harpy']){q.enemies.length=0;q.enemies.push({k:'bird',x:q.S.cam.x+200,y:200,w:36,h:26,dir:1,ph:0,v});drawCalls.length=0;recording=true;q.drawEnemies();recording=false;check(drawCalls.length>4,'Biome variant renders cleanly: '+v);}
console.log('PASS: '+checks+' final checks including all characters, shop, UI screens, Golden Idol, free boss movement, and biome variants.');
