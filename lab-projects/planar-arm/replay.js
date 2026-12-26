const $=k=>document.getElementById(k),f=$('film'),r=$('time'),trial=$('trial'),colors=['#65ead0','#ffba66']
let a,i=-1,draws=[],peak
const names={T02E:'Circle',T03E:'Ellipse',T04E:'Figure eight',T05E:'Waypoints with stops',T06B:'Near extension · baseline',T06E:'Near extension · enhanced'}
for(let v of [0,1,5])for(let m of ['B','E'])names['S'+v+m]=v+'° inward · '+(m==='B'?'baseline':'escape')
for(let [k,v] of Object.entries(names))trial.add(new Option(v,k))
let request=new URLSearchParams(location.search).get('run')
trial.value=Object.hasOwn(names,request)?request:'T04E'
const svg=(w,h,html)=>`<svg viewBox="0 0 ${w} ${h}" fill="#e9f6ff" font-family="system-ui" font-size="14">${html}</svg>`
function render(){
 draws=[];$('charts').replaceChildren()
 let mode=$('signals').selectedIndex
 let series=[
 [['X · mm',[5,3],1000],['Y · mm',[6,4],1000],['Position error · mm',[7],1]],
 [['Shoulder · degrees',[1],180/Math.PI],['Elbow · degrees',[2],180/Math.PI],['Smallest singular value · m',[12],1]],
 [['Shoulder · rad/s',[8],1],['Elbow · rad/s',[9],1],['Position error · mm',[7],1]],
 [['Shoulder · N·m',[10],1],['Elbow · N·m',[11],1],['Position error · mm',[7],1]]
 ][mode]
 for(let [label,keys,scale] of series){
  let vs=keys.flatMap(k=>a.map(d=>d[k]*scale)),hi=Math.max(...vs),lo=Math.min(...vs)
  if(hi-lo<1e-6){hi+=.01;lo-=.01}
  let x=j=>72+394*j/(a.length-1),y=v=>143-97*(v-lo)/(hi-lo)
  let str=`<text x="4" y="21" font-weight="600">${label}</text><text x="468" y="21" text-anchor="end" fill="#65ead0" class="value"></text>`
  for(let t of [0,.5,1]){let v=lo+t*(hi-lo);str+=`<path d="M72 ${y(v)}H466" stroke="#36566c"/><text x="65" y="${y(v)+4}" text-anchor="end">${v.toFixed(scale===1000?1:3)}</text>`}
  keys.forEach((k,b)=>str+=`<polyline fill="none" stroke="${colors[b]}" stroke-width="2.4" stroke-dasharray="${b?'6 5':'none'}" points="${a.map((d,j)=>x(j)+','+y(d[k]*scale)).join(' ')}"/>`)
  let div=document.createElement('div')
  div.innerHTML=svg(480,178,str+`<path class="marker" stroke="white"/><text x="72" y="166">0.05 s</text><text x="466" y="166" text-anchor="end">${a.at(-1)[0]} s</text>`)
  $('charts').append(div)
  div.onclick=e=>{let b=div.getBoundingClientRect();seek(Math.round(((e.clientX-b.left)*480/b.width-72)/394*(a.length-1)))}
  draws.push(j=>{div.querySelector('.value').textContent=(a[j][keys[0]]*scale).toFixed(3);div.querySelector('.marker').setAttribute('d','M'+x(j)+' 38V148')})
 }
 const X=a.flatMap(d=>[d[3],d[5]]),Y=a.flatMap(d=>[d[4],d[6]])
 const x0=(Math.max(...X)+Math.min(...X))/2,y0=(Math.max(...Y)+Math.min(...Y))/2
 let s=Math.min(440/Math.max(.001,Math.max(...X)-Math.min(...X)),126/Math.max(.001,Math.max(...Y)-Math.min(...Y)))
 let point=(d,k)=>[260+s*(d[k]-x0),106-s*(d[k+1]-y0)]
 $('path').innerHTML='<text x="16" y="23" fill="white" font-size="15">TCP path · XY</text><text x="280" y="23" fill="#65ead0">Measured</text><text x="388" y="23" fill="#ffba66">Desired</text>'+[5,3].map((k,b)=>`<polyline fill="none" stroke="${colors[b]}" stroke-dasharray="${b?'6 5':'none'}" stroke-width="3" points="${a.map(d=>point(d,k)).join(' ')}"/><circle fill="${colors[b]}" r="${b?4:7}"/>`).join('')
 draws.push(j=>$('path').querySelectorAll('circle').forEach((o,b)=>{let [x,y]=point(a[j],b?3:5);o.setAttribute('cx',x);o.setAttribute('cy',y)}))
 show(Math.max(0,i))
}
function show(j){
 i=Math.max(0,Math.min(j,a.length-1));r.value=i
 $('clock').textContent=a[i][0].toFixed(2)+' / '+a.at(-1)[0].toFixed(2)+' s'
 draws.forEach(fn=>fn(i))
}
function seek(j){f.pause();show(j);f.currentTime=(i+.3)/20}
function load(){
 f.pause();let k=trial.value;a=runs[k];i=0;r.max=a.length-1;f.src=k+'.mp4';f.playbackRate=+$('speed').value;$('csv').href=k+'.csv'
 const errs=a.map(d=>d[7]);peak=errs.indexOf(Math.max(...errs))
 $('stats').innerHTML=[['RMS error',Math.sqrt(errs.reduce((s,v)=>s+v*v,0)/errs.length),'mm'],['Peak error',errs[peak],'mm'],['Final error',errs.at(-1),'mm'],['Peak |torque|',Math.max(...a.flatMap(d=>[Math.abs(d[10]),Math.abs(d[11])])),'N·m']].map(([l,v,u])=>'<div>'+l+'<b>'+v.toFixed(3)+' '+u+'</b></div>').join('')
 $('tip').textContent=k.startsWith('S')?'Inward command from '+k[1]+'°. At 0° the baseline arm remains stationary even as the desired point moves. Compare the two controllers at the same angle.':k.startsWith('T06')?'The arm approaches full extension and retreats. Switch controller to see how the torque peak changes.':'Enhanced controller. Compare solid measured traces with the dashed desired coordinates. Find the point where tracking error is largest.'
 render()
}
trial.onchange=load;$('signals').onchange=render;r.oninput=()=>seek(+r.value)
$('peak').onclick=()=>seek(peak);$('speed').onchange=()=>f.playbackRate=+$('speed').value
$('play').onclick=()=>{if(f.paused){if(i===a.length-1)f.currentTime=0;f.play()}else f.pause()}
f.onplay=()=>{$('play').textContent='Pause';tick()};f.onpause=()=>$('play').textContent='Play'
function tick(){if(f.paused)return;let j=Math.floor(f.currentTime*20);if(i!==j)show(j);requestAnimationFrame(tick)}
f.onended=()=>show(a.length-1);load()
