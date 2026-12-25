(() => {
  const canvas = document.querySelector('#game'), ctx = canvas.getContext('2d');
  const W = 960, H = 540;
  const cars = [
    {name:'TURBO GT', color:'#ee574d', stats:'VELOCIDAD ★★★★☆', max:224, accel:1.04, handling:1},
    {name:'NEON RX', color:'#58d8bc', stats:'MANEJO ★★★★★', max:208, accel:1.1, handling:1.25},
    {name:'NIGHT V8', color:'#9b72e8', stats:'POTENCIA ★★★★★', max:238, accel:.94, handling:.9},
    {name:'SUNSET 86', color:'#f4be55', stats:'EQUILIBRIO ★★★★☆', max:218, accel:1, handling:1.08},
    {name:'RALLY FOX', color:'#59a8e8', stats:'ACELERACIÓN ★★★★★', max:214, accel:1.23, handling:1.02}
  ];
  const tracks = [
    {name:'SUNSET COAST', short:'SUNSET', detail:'COSTA · ATARDECER', sky:['#f28b69','#f8c07f','#719eaa'], ground:'#59885c', road:'#56535b', accent:'#ffd477', curve:.0009, scenery:'palm'},
    {name:'NEON TOKYO', short:'TOKYO', detail:'CIUDAD · NOCHE', sky:['#211e53','#512965','#ec6683'], ground:'#25253d', road:'#343346', accent:'#47f2d0', curve:-.0011, scenery:'city'},
    {name:'FROST PEAK', short:'FROST', detail:'ALPES · NIEVE', sky:['#659bb3','#bed9de','#edf2df'], ground:'#e7e9dc', road:'#505963', accent:'#ffffff', curve:.0014, scenery:'pine'}
  ];
  const rivals = [
    {name:'VEX',color:'#f2c348'}, {name:'MOTO',color:'#6ad4c2'}, {name:'KRAK',color:'#cd6bd0'},
    {name:'BOLT',color:'#5599ea'}, {name:'ACE',color:'#e96956'}
  ];
  let carIndex=0, trackIndex=0, state='menu', last=0, elapsed=0, speed=0, nitro=100, playerX=0, distance=0, lap=1, opponents=[], particles=[], shake=0;
  let keys={}, touch={left:false,right:false,nitro:false}, raceStart=0, lastToast=0, pausedFrom='';
  const $ = s => document.querySelector(s), hud=$('#hud'), menu=$('#menu'), result=$('#result'), mobile=$('#mobileControls');
  const track=()=>tracks[trackIndex], car=()=>cars[carIndex];
  function initMenu(){
    $('#carName').textContent=car().name; $('#carStats').textContent=car().stats; $('#carSwatch').style.background=car().color;
    $('#carSwatch').style.filter=`drop-shadow(0 0 8px ${car().color})`;
    $('#trackSelect').innerHTML=tracks.map((t,i)=>`<button class="track-card ${i===trackIndex?'active':''}" data-track="${i}" style="--track:${t.accent}"><b>${t.short}</b><small>${t.detail}</small><i></i></button>`).join('');
    document.querySelectorAll('.track-card').forEach(b=>b.onclick=()=>{trackIndex=+b.dataset.track;initMenu();render(0)});
  }
  $('#carPrev').onclick=()=>{carIndex=(carIndex+cars.length-1)%cars.length;initMenu()};
  $('#carNext').onclick=()=>{carIndex=(carIndex+1)%cars.length;initMenu()};
  $('#startBtn').onclick=startRace; $('#againBtn').onclick=startRace;
  $('#menuBtn').onclick=()=>{state='menu';result.hidden=true;menu.hidden=false;hud.hidden=true;mobile.hidden=true;initMenu();render(0)};
  $('#pauseBtn').onclick=togglePause;
  function startRace(){
    state='playing';elapsed=0;speed=0;nitro=100;playerX=0;distance=0;lap=1;shake=0;particles=[];
    opponents=rivals.map((r,i)=>({name:r.name,color:r.color,x:(i%2?1:-1)*(.43+(i%3)*.1),rel:175+i*112,pace:.88+(i%4)*.04,passed:false}));
    menu.hidden=true;result.hidden=true;hud.hidden=false;mobile.hidden=false;
    $('#trackLabel').innerHTML=`${track().name} <i>●</i>`;showToast('¡A CORRER!');last=performance.now();raceStart=last;
  }
  function togglePause(){if(state==='playing'){state='paused';pausedFrom='playing';showToast('PAUSA · P PARA SEGUIR')}else if(state==='paused'){state='playing';last=performance.now();showToast('¡SIGUE!')}}
  function showToast(text){const el=$('#toast');el.textContent=text;el.classList.add('show');lastToast=performance.now()+1200}
  function keyChange(e,down){const k=e.key.toLowerCase();if(['arrowleft','arrowright','arrowup','arrowdown',' ','a','d','w','p'].includes(k))e.preventDefault();keys[k]=down;if(down&&k==='p'&&state!=='menu'&&state!=='finished')togglePause();if(down&&k==='escape'&&state==='playing')togglePause()}
  window.addEventListener('keydown',e=>keyChange(e,true));window.addEventListener('keyup',e=>keyChange(e,false));
  document.querySelectorAll('[data-control]').forEach(b=>{const k=b.dataset.control;b.addEventListener('pointerdown',e=>{e.preventDefault();touch[k]=true;b.setPointerCapture(e.pointerId)});['pointerup','pointercancel','lostpointercapture'].forEach(ev=>b.addEventListener(ev,()=>touch[k]=false))});
  function roadCurve(d){return Math.sin(d*.00072)*1.08+Math.sin(d*.00023+1.4)*.7+Math.sin(d*.0016)*.18+track().curve*150;}
  function update(dt){
    if(state!=='playing')return;
    const sec=Math.min(dt/1000,.05);elapsed+=sec;
    const accelerating=keys.arrowup||keys.w, braking=keys.arrowdown||keys.s;
    const usingNitro=(keys[' ']||touch.nitro)&&nitro>0&&speed>45;
    if(accelerating)speed+=car().accel*43*sec;else speed-=(braking?72:17)*sec;
    if(usingNitro){speed+=67*sec;nitro=Math.max(0,nitro-25*sec)}else nitro=Math.min(100,nitro+5.7*sec);
    speed=Math.min(speed,car().max+(usingNitro?32:0));
    const steering=(keys.arrowleft||keys.a||touch.left?-1:0)+(keys.arrowright||keys.d||touch.right?1:0);
    playerX+=steering*sec*(1.13+speed/170)*car().handling;
    playerX-=roadCurve(distance)*speed*sec*.0008;
    if(Math.abs(playerX)>1.14){speed=Math.max(52,speed-65*sec);playerX=Math.sign(playerX)*1.14;if(Math.random()<.2)particles.push({x:W/2+playerX*230,y:430,vx:(Math.random()-.5)*70,life:.5,color:'#e9d5a4'});}
    distance+=speed*sec*.92;
    for(const o of opponents){o.rel+=(o.pace*205-speed)*sec*.48;if(Math.abs(o.rel)<15&&Math.abs(playerX-o.x)<.24){speed*=.67;shake=7;o.rel+=o.rel<0?-30:30;showToast('¡CHOQUE!');}}
    opponents=opponents.filter(o=>o.rel>-280&&o.rel<500);
    if(opponents.length<4){const r=rivals[Math.floor(Math.random()*rivals.length)];opponents.push({name:r.name,color:r.color,x:(Math.random()-.5)*1.5,rel:450+Math.random()*100,pace:.87+Math.random()*.16})}
    if(distance>=3300*lap){lap++;if(lap>3){finishRace();return}showToast(`VUELTA ${lap} / 3`)}
    shake=Math.max(0,shake-sec*27);
    particles=particles.filter(p=>p.life>0);particles.forEach(p=>{p.x+=p.vx*sec;p.y+=25*sec;p.life-=sec});
    hudUpdate();
  }
  function rank(){return 1+opponents.filter(o=>o.rel<0).length}
  function fmt(t){const m=Math.floor(t/60),s=Math.floor(t%60),cs=Math.floor((t%1)*100);return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}.${String(cs).padStart(2,'0')}`}
  function hudUpdate(){
    $('#lap').innerHTML=`${String(Math.min(lap,3)).padStart(2,'0')}<span> / 03</span>`;$('#time').textContent=fmt(elapsed);$('#position').innerHTML=`${rank()}<span> / 06</span>`;
    $('#speed').textContent=String(Math.round(speed)).padStart(3,'0');$('#speedFill').style.width=`${Math.min(100,speed/(car().max+32)*100)}%`;$('#nitroFill').style.width=`${nitro}%`;
  }
  function finishRace(){state='finished';const pos=rank();$('#resultTitle').textContent=pos===1?'¡VICTORIA!':'¡CARRERA TERMINADA!';$('#resultSubtitle').textContent=pos===1?'La pista ya tiene nuevo rey.':'Cada carrera te acerca al podio.';$('#finalTime').textContent=fmt(elapsed);$('#finalPosition').textContent=`${pos}º`;hud.hidden=true;mobile.hidden=true;result.hidden=false;}
  function rect(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))}
  function polygon(points,c){ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(points[0][0],points[0][1]);for(let i=1;i<points.length;i++)ctx.lineTo(points[i][0],points[i][1]);ctx.closePath();ctx.fill()}
  function gradientSky(){const t=track(),g=ctx.createLinearGradient(0,0,0,240);g.addColorStop(0,t.sky[0]);g.addColorStop(.65,t.sky[1]);g.addColorStop(1,t.sky[2]);ctx.fillStyle=g;ctx.fillRect(0,0,W,280)}
  function background(){
    const t=track();gradientSky();
    if(trackIndex===0){rect(0,183,W,21,'#f9d694');ctx.fillStyle='#ffd984';ctx.beginPath();ctx.arc(726,130,43,0,Math.PI*2);ctx.fill();
      polygon([[0,252],[0,210],[82,169],[154,224],[237,180],[322,232],[402,197],[506,231],[586,184],[674,231],[765,190],[849,230],[960,174],[960,270]],'#829596');
      polygon([[0,271],[0,239],[100,209],[203,247],[317,215],[421,258],[534,214],[652,251],[775,206],[900,245],[960,222],[960,280]],'#668078');
    }else if(trackIndex===1){rect(0,205,W,75,'#24233b');for(let i=0;i<13;i++){let x=i*83-15,h=50+(i*37%90);rect(x,204-h,62,h,'#33324d');rect(x+8,214-h,7,6,'#ed6392');rect(x+32,214-h,7,6,'#56ecd0');rect(x+8,230-h,7,6,'#56ecd0');rect(x+32,230-h,7,6,'#ed6392');}rect(0,248,W,6,'#f36d9b');rect(0,256,W,3,'#68e9cc');
    }else{polygon([[0,266],[0,179],[125,223],[219,122],[363,229],[482,127],[626,229],[740,155],[869,230],[960,170],[960,280]],'#e7ede5');polygon([[0,252],[125,223],[219,122],[363,229],[482,127],[626,229],[740,155],[869,230],[960,170],[960,260],[869,245],[740,181],[626,255],[482,153],[363,254],[219,148],[125,247],[0,270]],'#a4c4c9');}
    const shift=(distance*.24)%90;
    for(let i=0;i<13;i++){const y=278+(i*22+shift)%280;const scale=(y-230)/310;const x=90+((i*137+Math.floor(distance*.11))%790);drawScenery(x,y,scale)}
  }
  function drawScenery(x,y,s){
    const kind=track().scenery;if(s<.15)return;
    if(kind==='palm'){const h=72*s;rect(x-2*s,y-h,4*s,h,'#685341');for(let i=0;i<5;i++){const a=i*Math.PI*2/5;polygon([[x,y-h],[x+Math.cos(a)*25*s,y-h+Math.sin(a)*15*s],[x+Math.cos(a+.2)*12*s,y-h+Math.sin(a+.2)*11*s]],'#315e4b')}rect(x-8*s,y-3*s,16*s,4*s,'#3c5145')}
    else if(kind==='pine'){const h=78*s;rect(x-2*s,y-h,4*s,h,'#685d4d');for(let j=0;j<3;j++)polygon([[x,y-h+j*16*s],[x-19*s,y-h+30*s+j*13*s],[x+19*s,y-h+30*s+j*13*s]],'#32615c');}
    else {const h=53*s,w=29*s;rect(x-w/2,y-h,w,h,'#312b43');rect(x-w/2+4*s,y-h+8*s,4*s,4*s,'#ff598b');rect(x+4*s,y-h+8*s,4*s,4*s,'#59f1ce');rect(x-w/2+4*s,y-h+19*s,4*s,4*s,'#59f1ce');}
  }
  function road(){
    const t=track(), horizon=265, bottom=H+5, steps=40;
    const curveNow=roadCurve(distance), drift=playerX*95;
    for(let i=0;i<steps;i++){
      const p1=i/steps,p2=(i+1)/steps,y1=horizon+(bottom-horizon)*p1*p1,y2=horizon+(bottom-horizon)*p2*p2;
      const prog=1-p1, curve=roadCurve(distance+prog*520);const cx1=W/2+curve*165*prog-drift*prog,cx2=W/2+roadCurve(distance+(1-p2)*520)*165*(1-p2)-drift*(1-p2);
      const rw1=38+390*p1,rw2=38+390*p2;const band=Math.floor((distance/45)+i/2)%2;
      polygon([[cx1-rw1-10*p1,y1],[cx1+rw1+10*p1,y1],[cx2+rw2+10*p2,y2],[cx2-rw2-10*p2,y2]],band?'#efe3ca':'#d45a55');
      polygon([[cx1-rw1,y1],[cx1+rw1,y1],[cx2+rw2,y2],[cx2-rw2,y2]],t.road);
      if(band===0)polygon([[cx1-2*p1,y1],[cx1+2*p1,y1],[cx2+2*p2,y2],[cx2-2*p2,y2]],'#f3e5c8');
      const dash=(Math.floor(distance/75)+i)%2===0;
      if(dash&&p1>.12){for(const f of [-.33,.33]){const ww=2+4*p1,xx1=cx1+f*rw1,xx2=cx2+f*rw2;polygon([[xx1-ww,y1],[xx1+ww,y1],[xx2+ww*1.7,y2],[xx2-ww*1.7,y2]],'#dfd8c5')}}
    }
    // checkered start/finish stripe
    const mark=(distance%3300);if(mark<155&&mark>95){const y=H-((mark-95)/60)*320;const cx=W/2+curveNow*60-playerX*50;const width=310*(y/H);for(let a=0;a<10;a++)for(let b=0;b<2;b++)if((a+b)%2===0)rect(cx-width/2+a*width/10,y+b*5,width/10+1,5,'#f3f0df')}
  }
  function drawCar(x,y,scale,color,player=false,name=''){
    const w=34*scale,h=54*scale;ctx.save();ctx.translate(x,y);if(player&&shake)ctx.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake);
    // chunky sprite body
    rect(-w*.53,-h*.12,w*.18,h*.5,'#141821');rect(w*.35,-h*.12,w*.18,h*.5,'#141821');
    rect(-w*.42,-h*.5,w*.84,h*.9,'#22232a');rect(-w*.5,-h*.22,w,h*.55,color);
    rect(-w*.37,-h*.45,w*.74,h*.28,color);rect(-w*.28,-h*.51,w*.56,h*.16,'#252d35');
    rect(-w*.23,-h*.45,w*.46,h*.18,player?'#9bd8da':'#8298a5');rect(-w*.36,h*.29,w*.72,h*.12,'#38353a');
    rect(-w*.42,h*.25,w*.23,h*.12,'#fff0bb');rect(w*.19,h*.25,w*.23,h*.12,'#fff0bb');
    rect(-w*.49,-h*.06,w*.14,h*.22,'#12151b');rect(w*.35,-h*.06,w*.14,h*.22,'#12151b');
    if(player){rect(-w*.12,-h*.02,w*.24,h*.13,'#f8e7a9');rect(-w*.28,h*.39,w*.56,h*.09,'#23252a')}
    if(name&&scale>.5){ctx.font=`${Math.max(7,8*scale)}px Space Mono`;ctx.textAlign='center';ctx.fillStyle='#fff';ctx.fillText(name,0,-h*.68)}
    ctx.restore();
  }
  function render(now){
    ctx.save();if(shake&&state==='playing')ctx.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake);
    background();road();
    const ordered=[...opponents].sort((a,b)=>b.rel-a.rel);
    for(const o of ordered){const y=H-((o.rel+100)/800)*235;if(y<269||y>H+12)continue;const roadCenter=W/2+roadCurve(distance+o.rel)*130*(1-(y-265)/280)-playerX*75;const x=roadCenter+o.x*(70+260*(y-265)/275);drawCar(x,y,Math.max(.3,(y-250)/285),o.color,false,o.name)}
    // player's car stays anchored in the lower frame
    drawCar(W/2+playerX*225,H-47,1.65,car().color,true);
    for(const p of particles)rect(p.x,p.y,3,3,p.color);
    if((keys[' ']||touch.nitro)&&nitro>0&&state==='playing'){ctx.fillStyle='#ffb34e18';ctx.fillRect(0,0,W,H);for(let i=0;i<12;i++){const x=(i*97+now*.35)%W;rect(x,H-130-(i*31%170),2,25,'#ffcf7566')}}
    if(state==='paused'){ctx.fillStyle='#11151d99';ctx.fillRect(0,0,W,H);ctx.fillStyle='#fff';ctx.font='20px "Press Start 2P"';ctx.textAlign='center';ctx.fillText('PAUSA',W/2,H/2)}
    ctx.restore();
  }
  function loop(now){const dt=last?now-last:16;last=now;update(dt);render(now);if(lastToast&&now>lastToast){$('#toast').classList.remove('show');lastToast=0}requestAnimationFrame(loop)}
  initMenu();render(0);requestAnimationFrame(loop);
})();
