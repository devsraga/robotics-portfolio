import {models,tools,fk,cloud,volume,add} from './models.js'
import {viewer} from './view.js'
const $=id=>document.getElementById(id), page=document.body.dataset.page
const key='serial-lab-v1',load=(k,d)=>{try{return JSON.parse(localStorage.getItem(key+k))??d}catch{return d}}
function save(k,data){try{localStorage.setItem(key+k,JSON.stringify(data))}catch{$('notice').textContent='Storage unavailable. Download your data before leaving.'}}
let rows=load('rows',[]),view,code,tool,q,spec,points,target,timer,pose
const fmt=v=>Math.abs(v)<.05?'0.0':v.toFixed(1),xyz=p=>p.map(fmt).join(' · ')
const titles={PPP:'Gantry',PPR:'Tilting slide',PRP:'Swing boom',PRR:'Lift arm',RPP:'Cylindrical',RPR:'Pitch boom',RRP:'Polar',RRR:'Articulated',SCARA:'SCARA',KUKA:'6R case study',Wrist:'Yaw–pitch–roll'}
for(let [k,label] of Object.entries(titles))$('model').add(new Option(k+' · '+label,k))
for(let k of Object.keys(tools))$('tool').add(new Option(k,k))
let initial=document.body.dataset.model
$('model').value=initial
window.addEventListener('pageshow',e=>{if(e.persisted){rows=load('rows',rows);log();for(const t of document.querySelectorAll('textarea'))t.value=load(t.id,t.value)}})
function stop(){cancelAnimationFrame(timer);timer=0;$('play').textContent='▶ Sweep'}
function setup(){
 stop();code=$('model').value;spec=models[code];q=spec.map(j=>j.start)
 $('tool').value=spec.length>3?(page==='tools'?'Gripper':'Flange'):'Flange'
 $('tool').disabled=spec.length<=3
 $('sliders').innerHTML=spec.map((j,i)=>`<label><span>J${i+1} · ${j.name} <small>${j.kind} / ${j.axis.toUpperCase()}</small></span><output></output><input type="range" min="${j.lo}" max="${j.hi}" step="1" aria-label="J${i+1} ${j.name}" value="${q[i]}"></label>`).join('')
 $('sliders').querySelectorAll('input').forEach((e,i)=>e.oninput=()=>{stop();q[i]=+e.value;draw()})
 $('axis').replaceChildren(...spec.map((j,i)=>new Option('J'+(i+1)+' · '+j.name,i)))
 $('axis').value=spec.length===6?4:1
 $('match').hidden=code===initial
 $('signature').textContent=spec.map(j=>j.kind).join(' → ')
 target=null;view?.camera('3D');resample()
}
function resample(){
 tool=$('tool').value;points=cloud(code,tool,+$('samples').value)
 view?.cloud($('cloud').checked?points:null)
 metrics();draw()
}
function metrics(){
 let [cells,v]=volume(points,+$('size').value)
 $('volume').textContent=v.toFixed(5)+' m³'
 $('cells').textContent=cells+' occupied cells'
 $('bounds').textContent=['X','Y','Z'].map((n,i)=>{let a=points.map(p=>p[i]);return n+'  '+fmt(Math.min(...a))+' … '+fmt(Math.max(...a))}).join('   /   ')+' mm'
}
function draw(){
 pose=fk(code,q,tool,true)
 view?.draw(code,pose,tool,target,$('axes').checked)
 $('sliders').querySelectorAll('input').forEach((e,i)=>{e.value=q[i];e.previousElementSibling.textContent=q[i]+spec[i].unit})
 $('position').textContent=xyz(pose.p)
 $('radius').textContent=fmt(Math.hypot(...pose.p))+' mm'
 $('frame').textContent='Flange XYZ (mm)   '+xyz(pose.flange)+'\n'+['x','y','z'].map(k=>'Tool '+k+' in base   '+pose[k].map(v=>v.toFixed(3).padStart(7)).join(' ')).join('\n')
 $('error').textContent=target?'Target '+xyz(target)+' mm · miss '+fmt(Math.hypot(...add(pose.p,target,-1)))+' mm':'Choose a target and try to get within 10 mm.'
}
$('model').onchange=setup
$('match').onclick=()=>{$('model').value=initial;setup()}
$('cloud').onchange=()=>view?.cloud($('cloud').checked?points:null)
$('tool').onchange=()=>{stop();target=null;resample()}
$('samples').onchange=resample;$('size').onchange=metrics;$('axes').onchange=draw
$('axis').onchange=stop
$('play').onclick=()=>{
 if(timer)return stop()
 let i=+$('axis').value,j=spec[i],start=performance.now(),phase=Math.asin(2*(q[i]-j.lo)/(j.hi-j.lo)-1)
 function tick(t){
  q[i]=Math.round(j.lo+(j.hi-j.lo)*(.5+.5*Math.sin(phase+(t-start)*.00072)));draw();timer=requestAnimationFrame(tick)
 }
 timer=requestAnimationFrame(tick);$('play').textContent='Ⅱ Pause'
}
$('reset').onclick=()=>{stop();q=spec.map(j=>j.start);draw()}
$('zero').onclick=()=>{stop();q=spec.map(j=>Math.max(0,j.lo));draw()}
$('target').onclick=()=>{stop();target=fk(code,spec.map(j=>Math.round(j.lo+(.25+Math.random()*.5)*(j.hi-j.lo))),tool);draw()}
$('hide').onclick=()=>{target=null;draw()}
document.querySelectorAll('[data-cam]').forEach(e=>e.onclick=()=>view?.camera(e.dataset.cam))
function download(name,content,type='text/csv'){
 const link=document.createElement('a');link.download=name;link.href=URL.createObjectURL(new Blob([content],{type}));link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2000)
}
$('png').onclick=()=>{let a=document.createElement('a');a.href=$('robot').toDataURL();a.download=code+'-pose.png';a.click()}
$('cloudcsv').onclick=()=>download(code+'-'+tool+'-workspace.csv','x_mm,y_mm,z_mm\n'+points.map(p=>p.map(v=>v.toFixed(4)).join(',')).join('\n'))
const columns=['model','tool','chain','q1','q2','q3','q4','q5','q6','x_mm','y_mm','z_mm','reach_from_origin_mm','samples','cell_mm','occupied','volume_m3','target_x','target_y','target_z','miss_mm','tool_x1','tool_x2','tool_x3','tool_y1','tool_y2','tool_y3','tool_z1','tool_z2','tool_z3']
$('record').onclick=()=>{
 stop();let [cells,v]=volume(points,+$('size').value)
 rows.push([code,tool,spec.map(j=>j.kind).join(''),...q,...Array(6-q.length).fill(''),...pose.p,Math.hypot(...pose.p),+$('samples').value,+$('size').value,cells,v,...(target||['','','']),target?Math.hypot(...add(pose.p,target,-1)):'',...pose.x,...pose.y,...pose.z].map(n=>typeof n==='number'?+n.toFixed(6):n))
 save('rows',rows);log();$('notice').textContent='Saved trial '+rows.length+' · '+code+' · '+tool
}
$('csv').onclick=()=>download('serial-trials.csv',[columns,...rows].map(r=>r.join(',')).join('\n'))
$('undo').onclick=()=>{rows.pop();save('rows',rows);log();$('notice').textContent='Last trial removed.'}
function log(){
 $('total').textContent=rows.length
 $('body').replaceChildren()
 rows.forEach((r,i)=>{
  let tr=$('body').insertRow()
  for(let v of [i+1,r[0],r[1],r.slice(3,9).filter(v=>v!=='').join(' / '),xyz(r.slice(9,12)),r[13],r[14],r[16].toFixed(5)])tr.insertCell().textContent=v
 })
 $('csv').disabled=$('undo').disabled=!rows.length
 const k=+$('measure').value,vals=rows.map(r=>r[k]),low=Math.min(0,...vals),high=Math.max(0,...vals)
 $('summary').textContent=rows.length?$('measure').selectedOptions[0].text+' · Min '+lowValue(vals)+'   ·   Max '+Math.max(...vals).toFixed(5)+'   ·   Mean '+(vals.reduce((a,b)=>a+b,0)/vals.length).toFixed(5)+'   ·   Last − first '+(vals.at(-1)-vals[0]).toFixed(5):'Record a pose to start your comparison.'
 let range=high-low||1
 $('bars').replaceChildren()
 rows.forEach((r,i)=>{
  let d=document.createElement('div'),v=vals[i],b=document.createElement('i')
  d.textContent=(i+1)+'  '+r[0]+'   '+v.toFixed(5)
  b.style.marginLeft=100*(Math.min(v,0)-low)/range+'%';b.style.width=100*Math.abs(v)/range+'%';d.append(b);$('bars').append(d)
 })
}
$('clear').onclick=()=>{
 if(!confirm('Remove all serial lab trials and worksheet answers from this browser? Save a copy first.'))return
 rows=[];save('rows',rows)
 for(const t of document.querySelectorAll('textarea')){t.value='';save(t.id,'')}
 log();$('notice').textContent='Notebook cleared.'
}
function lowValue(a){return Math.min(...a).toFixed(5)}
$('measure').onchange=log
for(let t of document.querySelectorAll('textarea')){
 t.value=load(t.id,'');t.oninput=()=>save(t.id,t.value)
}
$('print').onclick=()=>{document.querySelectorAll('textarea').forEach(t=>t.nextElementSibling.textContent=t.value);window.print()}
$('notes').onclick=()=>download('serial-worksheet.txt',[...document.querySelectorAll('textarea')].map(t=>t.previousElementSibling.textContent+'\n'+t.value).join('\n\n')+'\n\n'+$('summary').textContent+'\n'+$('measure').selectedOptions[0].text+'\n'+[columns,...rows].map(r=>r.join(',')).join('\n'),'text/plain')
try{view=viewer($('robot'))}catch(e){$('stage').innerHTML='<p>3D requires WebGL 2. Enable hardware acceleration to see the model. Joint calculations and measurements still work.</p>'}
setup();log()
$('custom').onsubmit=e=>{
 e.preventDefault();stop();target=['X','Y','Z'].map(k=>+$('target'+k).value);draw()
}
