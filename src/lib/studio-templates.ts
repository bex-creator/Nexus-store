export type TemplateSeed = {
  slug: string;
  name: string;
  description: string;
  icon: string;
  category: string;
  sortOrder: number;
  code: string;
};

/** Placeholder replaced with the project name on the client. */
const NAME = "{{PROJECT_NAME}}";

const starter = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${NAME}</title>
<style>
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; font: 16px/1.5 system-ui, sans-serif; background: radial-gradient(circle at 20% 10%, #1e1b4b, #0b1020 60%); color: #e2e8f0; }
  .card { max-width: 420px; padding: 32px; border-radius: 24px; background: rgba(255,255,255,.05); border: 1px solid rgba(255,255,255,.1); text-align: center; }
  h1 { margin: 0 0 8px; font-size: 28px; }
  button { margin-top: 16px; padding: 10px 20px; border: 0; border-radius: 999px; font-weight: 700; background: #67e8f9; color: #0f172a; cursor: pointer; }
</style>
</head>
<body>
<main class="card">
  <h1>${NAME}</h1>
  <p>Your Nexus Studio project is ready. Edit the HTML, CSS and JavaScript — the preview updates live.</p>
  <button id="demo">Clicked 0 times</button>
</main>
<script>
  let n = 0;
  document.getElementById('demo').addEventListener('click', (e) => {
    n++; e.target.textContent = 'Clicked ' + n + ' time' + (n === 1 ? '' : 's');
    console.log('button clicked', n);
  });
</script>
</body>
</html>
`;

const snake = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${NAME}</title>
<style>
  html,body{margin:0;height:100%;background:#0b1020;color:#e2e8f0;font:600 14px system-ui,sans-serif;display:grid;place-items:center}
  canvas{background:#0f172a;border-radius:14px;box-shadow:0 20px 60px rgba(0,0,0,.5);max-width:92vw;max-height:78vh}
  #hud{display:flex;gap:18px;margin-bottom:10px}
</style></head>
<body>
<div><div id="hud"><span>Score: <b id="score">0</b></span><span>Best: <b id="best">0</b></span><span style="opacity:.6">Arrows / WASD · swipe on touch</span></div>
<canvas id="c" width="400" height="400"></canvas></div>
<script>
const c = document.getElementById('c'), x = c.getContext('2d'), N = 20, S = c.width / N;
let snake, dir, next, food, score, best = +localStorage.getItem('snake-best') || 0, timer, dead;
document.getElementById('best').textContent = best;
function reset(){ snake=[{x:10,y:10},{x:9,y:10},{x:8,y:10}]; dir=next={x:1,y:0}; score=0; dead=false; place(); clearInterval(timer); timer=setInterval(tick,110); update(); }
function place(){ do { food={x:Math.floor(Math.random()*N),y:Math.floor(Math.random()*N)}; } while(snake.some(s=>s.x===food.x&&s.y===food.y)); }
function update(){ document.getElementById('score').textContent=score; }
function tick(){
  dir=next; const h={x:(snake[0].x+dir.x+N)%N,y:(snake[0].y+dir.y+N)%N};
  if(snake.some(s=>s.x===h.x&&s.y===h.y)){ dead=true; clearInterval(timer); if(score>best){best=score;localStorage.setItem('snake-best',best);document.getElementById('best').textContent=best;} draw(); return; }
  snake.unshift(h);
  if(h.x===food.x&&h.y===food.y){ score++; update(); place(); } else snake.pop();
  draw();
}
function draw(){
  x.fillStyle='#0f172a'; x.fillRect(0,0,c.width,c.height);
  x.fillStyle='#f472b6'; x.beginPath(); x.arc(food.x*S+S/2,food.y*S+S/2,S/2-3,0,7); x.fill();
  snake.forEach((s,i)=>{ x.fillStyle=i?'#22d3ee':'#a5f3fc'; x.fillRect(s.x*S+1,s.y*S+1,S-2,S-2); });
  if(dead){ x.fillStyle='rgba(0,0,0,.6)'; x.fillRect(0,0,c.width,c.height); x.fillStyle='#fff'; x.font='700 26px system-ui'; x.textAlign='center'; x.fillText('Game over — press Space',c.width/2,c.height/2); }
}
const keys={ArrowUp:[0,-1],w:[0,-1],ArrowDown:[0,1],s:[0,1],ArrowLeft:[-1,0],a:[-1,0],ArrowRight:[1,0],d:[1,0]};
addEventListener('keydown',e=>{ if(e.key===' '&&dead) return reset(); const k=keys[e.key]; if(k&&!(k[0]===-dir.x&&k[1]===-dir.y)){ next={x:k[0],y:k[1]}; e.preventDefault(); } });
let t0; c.addEventListener('touchstart',e=>{t0=e.touches[0]; if(dead) reset();},{passive:true});
c.addEventListener('touchend',e=>{ const t=e.changedTouches[0],dx=t.clientX-t0.clientX,dy=t.clientY-t0.clientY; const k=Math.abs(dx)>Math.abs(dy)?[Math.sign(dx),0]:[0,Math.sign(dy)]; if(!(k[0]===-dir.x&&k[1]===-dir.y)) next={x:k[0],y:k[1]}; });
reset();
</script></body></html>
`;

const breakout = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${NAME}</title>
<style>html,body{margin:0;height:100%;background:#0b1020;display:grid;place-items:center;color:#cbd5e1;font:600 14px system-ui}canvas{background:#0f172a;border-radius:14px;max-width:96vw;max-height:80vh;touch-action:none}</style></head>
<body><div><canvas id="g" width="480" height="560"></canvas><p style="text-align:center;opacity:.7">Move with mouse / touch / ← →</p></div>
<script>
const cv=document.getElementById('g'),c=cv.getContext('2d'),W=cv.width,H=cv.height;
const rows=6,cols=8,bw=W/cols,bh=24,colors=['#f43f5e','#fb923c','#facc15','#4ade80','#22d3ee','#a78bfa'];
let bricks,ball,paddle,lives,score,running;
function reset(){bricks=[];for(let r=0;r<rows;r++)for(let k=0;k<cols;k++)bricks.push({x:k*bw,y:60+r*bh,alive:true,c:colors[r]});
 paddle={x:W/2-45,w:90,h:12};ball={x:W/2,y:H-60,vx:3.2,vy:-4,r:7};lives=3;score=0;running=true}
function loop(){ if(!running){draw('Game over — tap to restart');return requestAnimationFrame(loop)}
 ball.x+=ball.vx;ball.y+=ball.vy;
 if(ball.x<ball.r||ball.x>W-ball.r)ball.vx*=-1; if(ball.y<ball.r)ball.vy*=-1;
 if(ball.y>H-30-ball.r&&ball.y<H-18&&ball.x>paddle.x&&ball.x<paddle.x+paddle.w){ball.vy=-Math.abs(ball.vy);ball.vx=((ball.x-(paddle.x+paddle.w/2))/paddle.w)*8}
 if(ball.y>H){lives--;ball.x=W/2;ball.y=H-60;ball.vy=-4;if(lives<=0)running=false}
 for(const b of bricks)if(b.alive&&ball.x>b.x&&ball.x<b.x+bw&&ball.y>b.y&&ball.y<b.y+bh){b.alive=false;ball.vy*=-1;score+=10;break}
 if(bricks.every(b=>!b.alive)){reset()}
 draw();requestAnimationFrame(loop)}
function draw(msg){c.clearRect(0,0,W,H);bricks.forEach(b=>{if(b.alive){c.fillStyle=b.c;c.fillRect(b.x+1,b.y+1,bw-2,bh-2)}});
 c.fillStyle='#e2e8f0';c.fillRect(paddle.x,H-30,paddle.w,paddle.h);c.beginPath();c.arc(ball.x,ball.y,ball.r,0,7);c.fill();
 c.fillStyle='#94a3b8';c.font='600 14px system-ui';c.fillText('Score '+score+'   Lives '+lives,12,24);
 if(msg){c.fillStyle='rgba(0,0,0,.6)';c.fillRect(0,0,W,H);c.fillStyle='#fff';c.font='700 24px system-ui';c.textAlign='center';c.fillText(msg,W/2,H/2);c.textAlign='left'}}
function move(px){const r=cv.getBoundingClientRect();paddle.x=Math.max(0,Math.min(W-paddle.w,(px-r.left)/r.width*W-paddle.w/2))}
cv.addEventListener('pointermove',e=>move(e.clientX));cv.addEventListener('pointerdown',e=>{if(!running)reset();move(e.clientX)});
addEventListener('keydown',e=>{if(e.key==='ArrowLeft')paddle.x=Math.max(0,paddle.x-28);if(e.key==='ArrowRight')paddle.x=Math.min(W-paddle.w,paddle.x+28)});
reset();loop();
</script></body></html>
`;

const three = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${NAME}</title>
<style>html,body{margin:0;height:100%;overflow:hidden;background:#05070f}#hint{position:fixed;left:14px;bottom:12px;color:#94a3b8;font:600 12px system-ui}</style></head>
<body><div id="hint">Drag to orbit · ${NAME}</div>
<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>
<script>
const scene=new THREE.Scene();scene.fog=new THREE.Fog(0x05070f,8,28);
const cam=new THREE.PerspectiveCamera(60,innerWidth/innerHeight,.1,100);cam.position.set(0,1.5,7);
const r=new THREE.WebGLRenderer({antialias:true});r.setSize(innerWidth,innerHeight);r.setPixelRatio(Math.min(devicePixelRatio,2));document.body.appendChild(r.domElement);
scene.add(new THREE.AmbientLight(0x6677aa,.7));const l=new THREE.PointLight(0x22d3ee,2,30);l.position.set(4,5,4);scene.add(l);
const l2=new THREE.PointLight(0xf472b6,1.6,30);l2.position.set(-5,-2,3);scene.add(l2);
const knot=new THREE.Mesh(new THREE.TorusKnotGeometry(1.3,.4,160,24),new THREE.MeshStandardMaterial({color:0x8b5cf6,metalness:.6,roughness:.25}));scene.add(knot);
const pts=new THREE.BufferGeometry(),n=900,p=new Float32Array(n*3);for(let i=0;i<n*3;i++)p[i]=(Math.random()-.5)*30;
pts.setAttribute('position',new THREE.BufferAttribute(p,3));scene.add(new THREE.Points(pts,new THREE.PointsMaterial({size:.05,color:0x93c5fd})));
let drag=false,px=0,py=0,ry=0,rx=0;
addEventListener('pointerdown',e=>{drag=true;px=e.clientX;py=e.clientY});addEventListener('pointerup',()=>drag=false);
addEventListener('pointermove',e=>{if(drag){ry+=(e.clientX-px)*.008;rx+=(e.clientY-py)*.008;px=e.clientX;py=e.clientY}});
addEventListener('resize',()=>{cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();r.setSize(innerWidth,innerHeight)});
(function tick(t){knot.rotation.x=t*.0004+rx;knot.rotation.y=t*.0006+ry;r.render(scene,cam);requestAnimationFrame(tick)})(0);
</script></body></html>
`;

const landing = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${NAME}</title>
<style>
:root{--bg:#0b1020;--fg:#e2e8f0;--muted:#94a3b8;--accent:#22d3ee;--accent2:#a78bfa}
*{box-sizing:border-box}body{margin:0;font:16px/1.6 system-ui,sans-serif;background:var(--bg);color:var(--fg)}
a{color:inherit;text-decoration:none}.wrap{max-width:1040px;margin:0 auto;padding:0 20px}
nav{display:flex;justify-content:space-between;align-items:center;padding:20px 0}nav b{font-size:20px}nav a{margin-left:20px;color:var(--muted)}nav a:hover{color:#fff}
.hero{padding:80px 0 60px;text-align:center;background:radial-gradient(ellipse at 50% 0,rgba(167,139,250,.25),transparent 60%)}
.hero h1{font-size:clamp(36px,7vw,68px);line-height:1.05;margin:0 0 16px;letter-spacing:-.02em;background:linear-gradient(120deg,#fff,var(--accent) 50%,var(--accent2));-webkit-background-clip:text;color:transparent}
.hero p{max-width:560px;margin:0 auto 28px;color:var(--muted);font-size:18px}
.btn{display:inline-block;padding:13px 26px;border-radius:999px;font-weight:800;background:var(--accent);color:#06222b}.btn.alt{background:transparent;border:1px solid #334155;color:var(--fg);margin-left:10px}
.grid{display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));padding:40px 0}
.card{padding:24px;border-radius:20px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);transition:transform .2s}.card:hover{transform:translateY(-4px)}
.card h3{margin:.4em 0}.card p{color:var(--muted);margin:0}.ico{font-size:28px}
footer{padding:40px 0;text-align:center;color:var(--muted);font-size:14px}
</style></head>
<body><div class="wrap">
<nav><b>${NAME}</b><div><a href="#features">Features</a><a href="#cta">Contact</a></div></nav>
<header class="hero"><h1>Build something people love</h1><p>A clean, responsive landing page to start from. Swap the copy, colors and sections to make it yours.</p><a class="btn" href="#features">Get started</a><a class="btn alt" href="#cta">Learn more</a></header>
<section id="features" class="grid">
<div class="card"><div class="ico">⚡</div><h3>Fast</h3><p>Lightweight HTML and CSS with no build step.</p></div>
<div class="card"><div class="ico">📱</div><h3>Responsive</h3><p>Looks great from phones to ultrawide screens.</p></div>
<div class="card"><div class="ico">🎨</div><h3>Customisable</h3><p>Tweak the CSS variables at the top to rebrand it.</p></div>
</section>
<section id="cta" class="hero" style="padding:50px 0"><h2>Ready to ship?</h2><a class="btn" href="#" id="cta-btn">Say hello</a></section>
<footer>© <span id="y"></span> ${NAME}</footer></div>
<script>document.getElementById('y').textContent=new Date().getFullYear();document.getElementById('cta-btn').onclick=e=>{e.preventDefault();alert('Hello from ${NAME}!')}</script>
</body></html>
`;

const todo = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${NAME}</title>
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:start center;padding:40px 16px;background:#0b1020;color:#e2e8f0;font:16px system-ui,sans-serif}
.app{width:100%;max-width:460px;background:#111a30;border:1px solid #1e2a4a;border-radius:22px;padding:22px;box-shadow:0 20px 60px rgba(0,0,0,.4)}
h1{margin:0 0 14px;font-size:22px}form{display:flex;gap:8px}input[type=text]{flex:1;padding:12px 14px;border-radius:12px;border:1px solid #2a3a63;background:#0b1224;color:inherit;font:inherit}
button{border:0;border-radius:12px;padding:0 16px;font-weight:800;background:#67e8f9;color:#06222b;cursor:pointer}
ul{list-style:none;margin:16px 0 0;padding:0}li{display:flex;align-items:center;gap:10px;padding:10px 4px;border-bottom:1px solid #1b2745}
li.done span{text-decoration:line-through;opacity:.5}li span{flex:1}li button{background:transparent;color:#f87171;padding:4px 8px}
.bar{display:flex;gap:6px;margin-top:14px;font-size:13px;color:#94a3b8;align-items:center}.bar button{background:#1b2745;color:#cbd5e1;padding:5px 10px;border-radius:8px}.bar button.on{background:#a78bfa;color:#120b2e}
</style></head>
<body><div class="app"><h1>✅ ${NAME}</h1>
<form id="f"><input id="t" type="text" placeholder="What needs doing?" autocomplete="off" required><button>Add</button></form>
<ul id="l"></ul><div class="bar"><span id="c"></span><span style="flex:1"></span><button data-f="all" class="on">All</button><button data-f="open">Open</button><button data-f="done">Done</button></div></div>
<script>
let todos=JSON.parse(localStorage.getItem('todos')||'[]'),filter='all';
const $=s=>document.querySelector(s),save=()=>localStorage.setItem('todos',JSON.stringify(todos));
function render(){const list=todos.filter(t=>filter==='all'||(filter==='done')===t.done);
 $('#l').innerHTML=list.map(t=>'<li class="'+(t.done?'done':'')+'"><input type="checkbox" data-id="'+t.id+'" '+(t.done?'checked':'')+'><span>'+t.text.replace(/[<>&]/g,'')+'</span><button data-del="'+t.id+'">✕</button></li>').join('')||'<li style="opacity:.5">Nothing here yet</li>';
 $('#c').textContent=todos.filter(t=>!t.done).length+' left';document.querySelectorAll('[data-f]').forEach(b=>b.classList.toggle('on',b.dataset.f===filter))}
$('#f').onsubmit=e=>{e.preventDefault();todos.unshift({id:Date.now(),text:$('#t').value.trim(),done:false});$('#t').value='';save();render()};
$('#l').onclick=e=>{const id=+(e.target.dataset.id||e.target.dataset.del);if(e.target.dataset.id){const t=todos.find(x=>x.id===id);t.done=!t.done}else if(e.target.dataset.del)todos=todos.filter(x=>x.id!==id);else return;save();render()};
document.querySelector('.bar').onclick=e=>{if(e.target.dataset.f){filter=e.target.dataset.f;render()}};render();
</script></body></html>
`;

const particles = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${NAME}</title>
<style>html,body{margin:0;height:100%;overflow:hidden;background:#05070f}canvas{display:block}#t{position:fixed;top:14px;left:16px;color:#94a3b8;font:600 13px system-ui}</style></head>
<body><div id="t">${NAME} · move the pointer · click to burst</div><canvas id="c"></canvas>
<script>
const c=document.getElementById('c'),x=c.getContext('2d');let W,H,P=[],m={x:-1e3,y:-1e3};
function size(){W=c.width=innerWidth;H=c.height=innerHeight}addEventListener('resize',size);size();
for(let i=0;i<140;i++)P.push({x:Math.random()*W,y:Math.random()*H,vx:(Math.random()-.5)*.6,vy:(Math.random()-.5)*.6,h:180+Math.random()*120});
addEventListener('pointermove',e=>{m.x=e.clientX;m.y=e.clientY});
addEventListener('pointerdown',e=>{for(let i=0;i<40;i++){const a=Math.random()*6.28,s=2+Math.random()*4;P.push({x:e.clientX,y:e.clientY,vx:Math.cos(a)*s,vy:Math.sin(a)*s,h:300+Math.random()*60,life:90})}});
(function f(){x.fillStyle='rgba(5,7,15,.22)';x.fillRect(0,0,W,H);
 for(let i=P.length-1;i>=0;i--){const p=P[i];p.x+=p.vx;p.y+=p.vy;if(p.life&&--p.life<=0){P.splice(i,1);continue}
  const dx=p.x-m.x,dy=p.y-m.y,d=Math.hypot(dx,dy);if(d<120){p.vx+=dx/d*.12;p.vy+=dy/d*.12}
  p.vx*=.995;p.vy*=.995;if(p.x<0||p.x>W)p.vx*=-1;if(p.y<0||p.y>H)p.vy*=-1;
  x.fillStyle='hsl('+p.h+',90%,65%)';x.beginPath();x.arc(p.x,p.y,2,0,7);x.fill();
  for(let j=i-1;j>=Math.max(0,i-20);j--){const q=P[j],l=Math.hypot(p.x-q.x,p.y-q.y);if(l<90){x.strokeStyle='hsla('+p.h+',90%,65%,'+(1-l/90)*.35+')';x.beginPath();x.moveTo(p.x,p.y);x.lineTo(q.x,q.y);x.stroke()}}}
 if(P.length>600)P.splice(0,P.length-600);requestAnimationFrame(f)})();
</script></body></html>
`;

const pomodoro = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${NAME}</title>
<style>
body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0b1020;color:#e2e8f0;font:16px system-ui,sans-serif}
.box{text-align:center}.ring{position:relative;width:260px;height:260px;margin:0 auto 20px}svg{transform:rotate(-90deg)}
circle{fill:none;stroke-width:10}.bg{stroke:#1b2745}.fg{stroke:#22d3ee;stroke-linecap:round;transition:stroke-dashoffset .5s linear}
#time{position:absolute;inset:0;display:grid;place-items:center;font:800 52px ui-monospace,monospace}
button{margin:4px;padding:11px 22px;border:0;border-radius:999px;font-weight:800;cursor:pointer;background:#67e8f9;color:#06222b}button.alt{background:#1b2745;color:#cbd5e1}
.modes button{padding:7px 14px;font-size:13px}.modes .on{background:#a78bfa;color:#120b2e}
</style></head>
<body><div class="box"><div class="modes"><button class="alt on" data-m="25">Focus</button><button class="alt" data-m="5">Short</button><button class="alt" data-m="15">Long</button></div>
<div class="ring"><svg width="260" height="260"><circle class="bg" cx="130" cy="130" r="115"/><circle class="fg" id="fg" cx="130" cy="130" r="115" stroke-dasharray="722.6" stroke-dashoffset="0"/></svg><div id="time">25:00</div></div>
<button id="go">Start</button><button class="alt" id="rs">Reset</button><p id="done" style="opacity:.7"></p></div>
<script>
let total=25*60,left=total,timer=null,sessions=+localStorage.getItem('pomo')||0;const $=s=>document.querySelector(s);
function draw(){const m=String(Math.floor(left/60)).padStart(2,'0'),s=String(left%60).padStart(2,'0');$('#time').textContent=m+':'+s;$('#fg').style.strokeDashoffset=722.6*(1-left/total);document.title=m+':'+s+' · ${NAME}';$('#done').textContent=sessions+' focus sessions completed'}
$('#go').onclick=()=>{if(timer){clearInterval(timer);timer=null;$('#go').textContent='Resume';return}$('#go').textContent='Pause';timer=setInterval(()=>{if(--left<=0){clearInterval(timer);timer=null;left=0;if(total===1500){sessions++;localStorage.setItem('pomo',sessions)}$('#go').textContent='Start';console.log('Timer finished');try{new AudioContext().resume()}catch(e){}}draw()},1000)};
$('#rs').onclick=()=>{clearInterval(timer);timer=null;left=total;$('#go').textContent='Start';draw()};
document.querySelector('.modes').onclick=e=>{const m=e.target.dataset.m;if(!m)return;total=left=m*60;clearInterval(timer);timer=null;$('#go').textContent='Start';document.querySelectorAll('.modes button').forEach(b=>b.classList.toggle('on',b===e.target));draw()};draw();
</script></body></html>
`;

const calculator = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${NAME}</title>
<style>
body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0b1020;font-family:system-ui,sans-serif}
.calc{width:300px;padding:18px;border-radius:26px;background:#111a30;box-shadow:0 24px 60px rgba(0,0,0,.5)}
#d{height:70px;display:flex;flex-direction:column;align-items:flex-end;justify-content:flex-end;color:#fff;margin-bottom:12px;overflow:hidden}
#h{font-size:13px;color:#64748b;min-height:18px}#v{font:700 38px ui-monospace,monospace}
.k{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}button{height:58px;border:0;border-radius:16px;font:700 20px system-ui;background:#1b2745;color:#e2e8f0;cursor:pointer}
button:active{transform:scale(.94)}.op{background:#312e81;color:#c7d2fe}.eq{background:#22d3ee;color:#06222b}.fn{background:#334155}
</style></head>
<body><div class="calc"><div id="d"><div id="h"></div><div id="v">0</div></div><div class="k" id="k"></div></div>
<script>
const keys=['C','±','%','÷','7','8','9','×','4','5','6','−','1','2','3','+','0','.','⌫','='];
const k=document.getElementById('k'),v=document.getElementById('v'),h=document.getElementById('h');let expr='';
keys.forEach(t=>{const b=document.createElement('button');b.textContent=t;b.className='÷×−+'.includes(t)?'op':t==='='?'eq':'C±%⌫'.includes(t)?'fn':'';b.onclick=()=>press(t);k.appendChild(b)});
function press(t){
 if(t==='C')expr='';else if(t==='⌫')expr=expr.slice(0,-1);
 else if(t==='±')expr=expr.startsWith('-')?expr.slice(1):'-'+expr;
 else if(t==='='){try{const r=Function('"use strict";return ('+expr.replace(/÷/g,'/').replace(/×/g,'*').replace(/−/g,'-').replace(/%/g,'/100')+')')();h.textContent=expr+' =';expr=String(+r.toFixed(10))}catch(e){h.textContent='Error'}}
 else expr+=t;v.textContent=expr||'0'}
addEventListener('keydown',e=>{const m={'/':'÷','*':'×','-':'−',Enter:'=',Backspace:'⌫',Escape:'C'};const t=m[e.key]||e.key;if(keys.includes(t))press(t)});
</script></body></html>
`;

export const TEMPLATE_SEEDS: TemplateSeed[] = [
  { slug: "starter", name: "Starter", description: "A clean page with a button and console logging.", icon: "ph-rocket-launch", category: "basics", sortOrder: 1, code: starter },
  { slug: "landing-page", name: "Landing page", description: "Responsive hero, features and call-to-action.", icon: "ph-layout", category: "web", sortOrder: 2, code: landing },
  { slug: "snake", name: "Snake game", description: "Canvas game with score, best score and touch controls.", icon: "ph-game-controller", category: "games", sortOrder: 3, code: snake },
  { slug: "breakout", name: "Breakout", description: "Classic brick-breaker with mouse, touch and keyboard.", icon: "ph-cube", category: "games", sortOrder: 4, code: breakout },
  { slug: "three-scene", name: "3D scene (Three.js)", description: "Orbitable torus knot with lights and particles.", icon: "ph-cube-focus", category: "3d", sortOrder: 5, code: three },
  { slug: "todo-app", name: "Todo app", description: "Filters, persistence in localStorage, no dependencies.", icon: "ph-check-square", category: "apps", sortOrder: 6, code: todo },
  { slug: "particles", name: "Particle playground", description: "Interactive canvas particles that react to the pointer.", icon: "ph-sparkle", category: "art", sortOrder: 7, code: particles },
  { slug: "pomodoro", name: "Pomodoro timer", description: "Focus timer with progress ring and session counter.", icon: "ph-timer", category: "apps", sortOrder: 8, code: pomodoro },
  { slug: "calculator", name: "Calculator", description: "Keyboard-friendly calculator with a polished UI.", icon: "ph-calculator", category: "apps", sortOrder: 9, code: calculator },
];
