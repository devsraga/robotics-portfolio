'use strict';
(() => {
 const byId=id=>document.getElementById(id);
 const keys=['left_0_joint_q','left_1_joint_q','right_0_joint_q','right_1_joint_q'];
 const features=[[-2.3,0,.65,.8,.52],[.2,1,.8,-.8,.55],[1,-.85,.7,.9,.6],[3,0,.65,-.65,.5]];
 const next=(d,k)=>d[k].at(-1);
 const fmt=(v,n=2)=>v.toFixed(n);
 const labels={
  forward:['Speed','m/s'],clearance:['Clearance','m'],nearest:['Range','m'],work:['Work','J'],wz:['Yaw rate','rad/s'],pitch:['Pitch','rad'],z:['Height','m'],distance:['Path','m']
 };
 const accent=['#84edd6','#ffc475','#b8c5ff'];
 const trial=byId('trial'),seek=byId('seek'),play=byId('play'),plan=byId('plan'),world=byId('world');
 let d,charts=[],camera=null,map=false,idx=0,pause=true,elapsed=0,prev=0,visible=true;
 const prefers=matchMedia('(prefers-reduced-motion: reduce)');
 const tips={
  obstacles0:'Watch the speed trace as the robot steers around the blocks. Compare the closest pass with the slowest point.',
  ramp0:'Scout4 climbs a 10° slope. Find where pitch settles towards zero while the chassis remains above the floor.',
  steps0:'Four risers add 15 mm each. Follow the pitch changes as the front and rear wheels cross a step.',
  turn0:'The left wheels turn at 2 rad/s and the right at 6 rad/s. Compare yaw rate with the ideal prediction below.',
  sprint0:'The unloaded robot drives at 4 rad/s per side. Watch the work accumulated during acceleration.',
  sprint50:'The wheel commands match the unloaded sprint. Compare the final positive motor work for the two runs.'
 };
 function load() {
  const name=trial.value;
  d=trials[name];
  const range=d.clearance?'clearance':'nearest';
  let signals={obstacles0:['forward',range,'wz'],turn0:['forward','wz','distance'],steps0:['forward','pitch','z'],ramp0:['forward','pitch','z']}[name]||['forward','work','distance'];
  const group=byId('plots');group.replaceChildren();
  charts=signals.map((k,i)=>{
   const a=d[k],hi=Math.max(...a,.0001),lo=Math.min(0,...a);
   const wrap=document.createElement('div');
   const x=j=>300*j/(a.length-1),y=v=>54-(v-lo)*50/(hi-lo);
   let line=a.map((v,j)=>(j?'L':'M')+fmt(x(j),1)+' '+fmt(y(v),1)).join('');
   wrap.innerHTML='<div class="reading">'+labels[k][0]+'<b style="color:'+accent[i]+'"></b></div>'+
   '<svg class="spark" viewBox="0 0 300 58" preserveAspectRatio="none" aria-hidden="true"><path d="M0 4H300M0 29H300M0 54H300" stroke="#335365" stroke-dasharray="4 5"/>'+
   '<path fill="'+accent[i]+'" fill-opacity=".07" d="'+line+'V54H0Z"/><path d="'+line+'" fill="none" stroke="'+accent[i]+'" vector-effect="non-scaling-stroke" stroke-width="1.8"/>'+
   '<line y1="0" y2="58" stroke="#fff" stroke-width="1.4"/><circle r="3.5" fill="#fff"/></svg>';
   group.append(wrap);
   const chart=wrap.querySelector('svg');
   chart.addEventListener('click',e=>{
    const r=chart.getBoundingClientRect();
    setPlaying(false);
    draw(Math.max(0,Math.min(a.length-1,Math.round((e.clientX-r.left)/r.width*(a.length-1)))));
   });
   const text=wrap.querySelector('b'),mark=wrap.querySelector('line'),dot=wrap.querySelector('circle');
   return j=>{
    text.textContent=fmt(a[j])+' '+labels[k][1];
    mark.setAttribute('x1',x(j));mark.setAttribute('x2',x(j));dot.setAttribute('cx',x(j));dot.setAttribute('cy',y(a[j]));
   };
  });
  seek.max=d.t.length-1;idx=0;elapsed=0;
  let event={obstacles0:[range,'Closest pass',Math.min],steps0:['z','Peak height',Math.max],ramp0:['z','Peak height',Math.max],turn0:['wz','Peak yaw rate',Math.max]}[name]||['power','Peak power',Math.max];
  const target=d[event[0]].indexOf(event[2](...d[event[0]]));
  byId('jump').textContent=event[1]+' · '+fmt(d.t[target])+' s';
  byId('jump').onclick=()=>{setPlaying(false);draw(target)};
  byId('note').textContent=name==='obstacles0'&&d.clearance?
   'At the closest pass, the gap to the robot was '+fmt(d.clearance[target]*100,1)+' cm. The shortest ray from its centre measured '+fmt(d.nearest[target]*100,1)+' cm at that instant. Trace the route in the map view.':tips[name];
  draw(0);
 }
 function overhead() {
  if(plan.clientWidth){plan.width=Math.round(plan.clientWidth*1.4);plan.height=Math.round(plan.clientHeight*1.4)}
  const c=plan.getContext('2d'),W=plan.width,H=plan.height;
  c.fillStyle='#def0f4';c.fillRect(0,0,W,H);
  let minx=Math.min(...d.x)-.95,maxx=Math.max(...d.x)+.95,miny=Math.min(...d.y)-.9,maxy=Math.max(...d.y)+.9;
  const scale=Math.min(W/(maxx-minx),H/(maxy-miny));
  c.save();c.translate(W/2,H/2);c.scale(scale,-scale);c.translate(-(maxx+minx)/2,-(maxy+miny)/2);
  c.strokeStyle='#254863';c.fillStyle='#f0f6fa';c.lineWidth=.09;c.fillRect(-6,-5,12,10);c.strokeRect(-6,-5,12,10);
  c.fillStyle='#dbe8ed';for(let x=-6;x<6;x++)for(let y=-5;y<5;y++)if((x+y)%2)c.fillRect(x,y,1,1);
  c.fillStyle='#6494a1';c.fillRect(-2,3.1,3.97,1.4);
  for(let i=0;i<4;i++)c.fillRect(-2.225+i*.45,1.575,.43,1.15);
  c.fillStyle='#e28624';for(let [x,y,w,h] of features){if(h<0){c.beginPath();c.arc(x,y,w/2,0,2*Math.PI);c.fill()}else c.fillRect(x-w/2,y-h/2,w,h)}
  c.strokeStyle='#3c688c';c.lineWidth=.018;c.setLineDash([.06,.075]);c.beginPath();d.x.forEach((x,i)=>c.lineTo(x,d.y[i]));c.stroke();
  c.setLineDash([]);c.strokeStyle='#03867b';c.lineWidth=.045;c.beginPath();for(let i=0;i<=idx;i++)c.lineTo(d.x[i],d.y[i]);c.stroke();
  c.translate(d.x[idx],d.y[idx]);c.rotate(d.yaw[idx]);
  c.fillStyle='#00817d';c.fillRect(-.25,-.1675,.5,.335);c.fillStyle='#152c43';
  for(let x of [-.155,.155])for(let y of [-.21,.21])c.fillRect(x-.09,y-.03,.18,.06);
  c.fillStyle='#fff';c.beginPath();c.moveTo(.19,0);c.lineTo(-.09,.095);c.lineTo(-.09,-.095);c.fill();c.restore();
 }
 function draw(j){
  idx=j;seek.value=j;
  byId('clock').textContent=fmt(d.t[j])+' / '+fmt(next(d,'t'),1)+' s';
  seek.setAttribute('aria-valuetext',byId('clock').textContent);
  charts.forEach(f=>f(idx));
  if(map||!camera)overhead();else camera(d,idx);
 }
 function setView(useMap){
  map=useMap;plan.hidden=!map&&!!camera;world.hidden=!plan.hidden;
  byId('map').setAttribute('aria-pressed',map);byId('orbit').setAttribute('aria-pressed',!map);
  draw(idx);
 }
 function setPlaying(on){
  pause=!on;play.textContent=pause?'Play':'Pause';prev=0;
  if(on&&idx===d.t.length-1)draw(0);
 }
 function tick(now){
  if(!pause&&visible&&!document.hidden){
   elapsed+=prev?Math.min(now-prev,200)*+byId('rate').value:0;
   if(elapsed>=50){const j=(idx+Math.floor(elapsed/50))%d.t.length;elapsed%=50;draw(j)}
   prev=now;
  }else prev=0;
  requestAnimationFrame(tick)
 }
 play.onclick=()=>setPlaying(pause);
 seek.oninput=()=>{setPlaying(false);draw(+seek.value)};
 byId('orbit').onclick=()=>setView(false);byId('map').onclick=()=>setView(true);
 trial.onchange=load;
 byId('save').onclick=()=>{
  const cols=Object.keys(d),csv=[cols.join(','),...d.t.map((t,i)=>cols.map(k=>d[k][i]).join(','))].join('\n');
  let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='Scout4-'+trial.value+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 };
 new ResizeObserver(()=>draw(idx)).observe(byId('studio'));
 new IntersectionObserver(e=>visible=e[0].isIntersecting).observe(byId('studio'));
 load();setView(false);byId('fallback').remove();byId('transport').hidden=byId('jump-links').hidden=false;
 setPlaying(!prefers.matches);prefers.addEventListener('change',()=>{if(prefers.matches)setPlaying(false)});
 requestAnimationFrame(tick);
 import('./scene.js').then(({makeScene})=>{
  camera=makeScene(world,features,keys);document.querySelector('.views').hidden=false;setView(false);
 }).catch(()=>{setView(true)});
 const left=byId('left'),right=byId('right');
 function predict(){
  const L=+left.value,R=+right.value,v=.09*(R+L)/2,w=.09*(R-L)/.42;
  byId('left-val').textContent=L+' rad/s';byId('right-val').textContent=R+' rad/s';
  byId('v').textContent=fmt(v,3)+' m/s';byId('omega').textContent=fmt(w,3)+' rad/s';
  byId('radius').textContent=w?fmt(Math.abs(v/w),3)+' m':v?'∞':'—';
  const a=Array.from({length:121},(_,i)=>w?[v*Math.sin(w*i/40)/w,v*(1-Math.cos(w*i/40))/w]:[v*i/40,0]);
  let x=a.map(p=>p[0]),y=a.map(p=>p[1]);
  const low=Math.min(...x),high=Math.max(...x),bottom=Math.min(...y),top=Math.max(...y);
  const scale=Math.min(345/Math.max(high-low,.5),165/Math.max(top-bottom,.5)),tx=230-scale*(low+high)/2,ty=127+scale*(top+bottom)/2;
  let path=a.map(([x,y],i)=>(i?'L':'M')+fmt(tx+x*scale)+' '+fmt(ty-y*scale)).join('');
  let X=tx+x.at(-1)*scale,Y=ty-y.at(-1)*scale;
  byId('trajectory').innerHTML='<defs><pattern id="dot" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.1" fill="currentColor" opacity=".2"/></pattern></defs><rect width="460" height="254" fill="url(#dot)"/>'+
  '<path stroke="var(--jade)" stroke-width="4" fill="none" d="'+path+'"/><circle cx="'+tx+'" cy="'+ty+'" r="6" fill="currentColor"/><text x="15" y="238" font-size="14" fill="currentColor">Start heading →</text>'+
  '<g transform="translate('+X+' '+Y+') rotate('+(-3*w*180/Math.PI)+')"><rect x="-20" y="-14" width="40" height="28" rx="5" fill="#007a75"/><path d="M-18 -18h12m12 0h12M-18 18h12m12 0h12" stroke="#405878" stroke-width="6"/><path d="M-6 -8L10 0L-6 8Z" fill="white"/></g>';
  byId('prediction-note').textContent=(w?(v?'Arc':'Spin in place'):(v?'Straight line':'Stationary'))+' · '+fmt(Math.abs(v)*3)+' m of travel, '+fmt(w*540/Math.PI,1)+'° of rotation. Positive yaw is counterclockwise.';
 }
 left.oninput=right.oninput=predict;
 document.querySelectorAll('[data-pair]').forEach(el=>el.onclick=()=>{[left.value,right.value]=el.dataset.pair.split(',');predict()});predict();
 const turn=trials.turn0,mean=k=>{const a=turn[k].filter((_,i)=>turn.t[i]>=1&&turn.t[i]<=4);return a.reduce((a,b)=>a+b)/a.length};
 byId('turn-finding').textContent='The 2 and 6 rad/s left turn predicts 0.857 rad/s and a 0.420 m radius. From 1 to 4 s, the recorded mean yaw rate was '+fmt(mean('wz'),3)+' rad/s. Dividing the mean forward speed by that rate gives an effective radius of '+fmt(Math.abs(mean('forward')/mean('wz')),3)+' m.';
 const s=[trials.sprint0,trials.sprint50],work=s.map(a=>next(a,'work')),max=Math.max(...work),col=['var(--jade)','var(--plum)'];
 byId('load-finding').textContent='The load changed final motor work by '+fmt((work[1]/work[0]-1)*100,1)+'% over '+next(s[0],'t')+' s. Compare the distance covered before deciding whether the extra work bought any extra motion.';
 let svg='<svg viewBox="0 0 450 178" role="img" aria-label="Cumulative work for two payload trials">';
 for(let i=0;i<=2;i++){let y=146-65*i;svg+='<path d="M54 '+y+'H435" stroke="var(--line)"/><text x="0" y="'+(y+5)+'" font-size="13" fill="currentColor">'+fmt(max*i/2)+' J</text>'}
 s.forEach((a,i)=>{
  let path=a.work.map((v,j)=>(j?'L':'M')+fmt(54+381*a.t[j]/next(a,'t'))+' '+fmt(146-v/max*130)).join('');
  svg+='<path d="'+path+'" stroke="'+col[i]+'" stroke-width="3" fill="none"/>';
  byId('comparison').innerHTML+='<div class="comp-row"><b><i style="background:'+col[i]+'"></i>'+(i?'50% load':'No load')+'</b><span>'+fmt(next(a,'distance'),3)+' m</span><strong>'+fmt(work[i],3)+' J</strong></div>';
 });
 byId('energy-plot').innerHTML=svg+'<text x="54" y="171" font-size="13" fill="currentColor">0 s</text><text x="435" y="171" font-size="13" text-anchor="end" fill="currentColor">'+next(s[0],'t')+' s</text></svg>';
})();
