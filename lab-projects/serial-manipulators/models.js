// Lengths in millimetres, angles in degrees. Each transform acts in the moving frame.
export const rad=Math.PI/180, X=[1,0,0],Y=[0,1,0],Z=[0,0,1]
export const add=(a,b,k=1)=>a.map((v,i)=>v+k*b[i])
const R=(name,axis,lo,hi,start,length=0)=>({name,axis,lo,hi,start,length,kind:'R',unit:'°'})
const P=(name,axis,lo,hi,start)=>({...R(name,axis,lo,hi,start),kind:'P',unit:' mm'})
const turn=R('Base','z',-180,180,30),lift=P('Lift','z',0,300,140),slide=P('Travel','x',0,500,180)
const planar=[R('Shoulder','z',-180,180,25,300),R('Elbow','z',-150,150,65,220)]
const bend=R('Elevation','-y',-60,75,30)
const six=[R('A1 · Base','z',-170,170,20),R('A2 · Shoulder','y',-190,45,-65,400),R('A3 · Elbow','y',-120,156,80,400),R('A4 · Roll','x',-185,185,15),R('A5 · Bend','y',-120,120,40),R('A6 · Spin','x',-350,350,10,101)]
export const models={
 PPP:[slide,P('Bridge','y',0,400,200),P('Ram','-z',0,300,160)],
 PPR:[slide,P('Cross slide','y',0,320,120),R('Tilt','-y',-90,90,45,170)],
 PRP:[lift,R('Pivot','z',-120,120,35),P('Reach','x',100,460,320)],
 PRR:[lift,...planar],
 RPP:[turn,lift,P('Reach','x',100,460,340)],
 RPR:[turn,P('Boom','x',160,430,270),R('Tip pitch','-y',-80,80,40,160)],
 RRP:[turn,bend,P('Extension','x',130,500,380)],
 RRR:[turn,R('Shoulder','-y',-50,100,55,300),R('Elbow','-y',-145,145,-85,220)],
 SCARA:[...planar,P('Quill','-z',0,260,140),R('Tool spin','z',-180,180,30)],
 KUKA:six,
 Wrist:[...six.slice(0,3),R('Yaw','z',-180,180,15),R('Pitch','y',-90,90,35),R('Roll','x',-180,180,20,101)]
}
export const tools={Flange:0,Gripper:125,Suction:85,Probe:170,Magnet:65}
export function fk(code,q,tool='Flange',draw=false){
 const gantry=code==='PPP',big=q.length===6
 let p=gantry?[0,0,400]:code==='SCARA'?[0,0,380]:[0,0,big?330:code==='RRP'||code==='RRR'?320:code==='PPR'||code==='RPR'?225:100]
 let x=X,y=Y,z=Z,links=[],joints=[]
 const line=(a,b,type='link')=>{if(draw)links.push({a,b,type})}
 if(draw&&gantry){
   for(let i of [0,500])for(let j of [0,400])line([i,j,0],[i,j,400],'post')
   for(let j of [0,400])line([0,j,400],[500,j,400],'rail')
   line([q[0],0,400],[q[0],400,400],'rail')
 }else if(draw)line([0,0,0],p,'base')
 for(let i=0;i<q.length;i++){
   const j=models[code][i],v=q[i],a=j.axis.at(-1),sign=j.axis.startsWith('-')?-1:1
   const axis=a==='x'?x:a==='y'?y:z
   if(j.kind==='P'){
     if(draw&&(!gantry||i===2))line(p,add(p,axis,sign*j.hi),'rail')
     p=add(p,axis,sign*v)
   }else{
     const c=Math.cos(v*rad*sign),s=Math.sin(v*rad*sign)
     const mix=(a,b,k)=>[c*a[0]+k*b[0],c*a[1]+k*b[1],c*a[2]+k*b[2]]
     if(a==='z')[x,y]=[mix(x,y,s),mix(y,x,-s)]
     if(a==='y')[z,x]=[mix(z,x,s),mix(x,z,-s)]
     if(a==='x')[y,z]=[mix(y,z,s),mix(z,y,-s)]
   }
   if(draw)joints.push({p,axis,kind:j.kind,i})
   if(j.length){let b=add(p,x,j.length);line(p,b,i===5?'wrist':'link');p=b}
 }
 const flange=p
 if(code==='SCARA')[x,z]=[z.map(t=>-t),x]
 if(tools[tool])p=add(p,x,tools[tool])
 return draw?{links,joints,p,flange,x,y,z}:p
}
function halton(n,b){let r=0,f=1;while(n){f/=b;r+=(n%b)*f;n=Math.floor(n/b)}return r}
export function cloud(code,tool,n){
 let points=[],spec=models[code],bases=[2,3,5,7,11,13]
 for(let i=1;i<=n;i++){
  let q=spec.map((j,k)=>j.lo+(j.hi-j.lo)*halton(i,bases[k]))
  points.push(fk(code,q,tool))
 }
 return points
}
export function volume(points,size){
 let cells=new Set()
 for(let p of points)cells.add(p.map(v=>Math.floor(v/size)).join(','))
 return [cells.size,cells.size*size**3/1e9]
}
