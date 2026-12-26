const el=k=>document.getElementById(k),poses=[]
const rad=x=>x*Math.PI/180
function update(){
 let u=+el('j1').value,v=+el('j2').value,a=rad(u),b=rad(u+v)
 let x=300*Math.cos(a),y=300*Math.sin(a),X=x+250*Math.cos(b),Y=y+250*Math.sin(b),det=.075*Math.sin(rad(v))
 el('a1').textContent=u+'°';el('a2').textContent=v+'°'
 el('arm').innerHTML=`<circle r="275" fill="#1b4961"/><circle r="75.2" fill="#102b40"/><path d="M-300 0H300 M0 -300V300" stroke="#94b3c3" stroke-dasharray="6 6"/><g transform="scale(.5,-.5)" stroke-width="22" stroke-linecap="round"><path d="M0 0L${x} ${y}" stroke="#62bbff"/><path d="M${x} ${y}L${X} ${Y}" stroke="#67dfc2"/><circle r="23" fill="white"/><circle cx="${x}" cy="${y}" r="19" fill="white"/><circle cx="${X}" cy="${Y}" r="19" fill="#ffb158"/></g><g style="font:22px system-ui" fill="#fff"><text x="283" y="-12">X</text><text x="12" y="-285">Y</text><text x="-295" y="305">Radius ${Math.hypot(X,Y).toFixed(1)} mm</text></g>`
 el('xy').innerHTML=`X = ${X.toFixed(2)} mm &nbsp; Y = ${Y.toFixed(2)} mm<br>det J = ${det.toFixed(5)} m²`
 el('explain').textContent=v===0?'Singular pose. Try bending the elbow one degree and observe the radius.':Math.abs(v)===150?'The elbow has reached its mechanical limit.':'The Jacobian has two independent columns. The solver can request both planar velocity components locally, subject to rate limits.'
 return [u,v,X,Y,det]
}
for(let id of ['j1','j2'])el(id).oninput=update
document.querySelectorAll('[data-p]').forEach(btn=>btn.onclick=()=>{[el('j1').value,el('j2').value]=btn.dataset.p.split(',');update()})
el('sample').onclick=()=>{poses.push(update());el('count').textContent=poses.length+' pose(s) recorded in this tab.'}
el('export').onclick=()=>{if(!poses.length)el('sample').click();let a=document.createElement('a');a.download='poses.csv';a.href=URL.createObjectURL(new Blob(['q1_deg,q2_deg,x_mm,y_mm,det_m2\n'+poses.join('\n')]));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}
update()
