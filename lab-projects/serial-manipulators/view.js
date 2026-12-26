import * as T from '../dream-robot/three.module.js'
import {add,X,Y,Z} from './models.js'
const V=a=>new T.Vector3(...a), up=V(Y), orange=0xff8d36,steel=0x829fb6,ink=0x20374b,mint=0x41dfc2
export function viewer(canvas){
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,1,10000)
 cam.up.set(0,0,1)
 const renderer=new T.WebGLRenderer({antialias:true,canvas,preserveDrawingBuffer:true})
 renderer.setPixelRatio(Math.min(devicePixelRatio,2))
 scene.background=new T.Color(0x0b2034)
 const grid=new T.GridHelper(3000,30,0x42768b,0x234055)
 grid.rotation.x=Math.PI/2;scene.add(grid)
 scene.add(new T.HemisphereLight(0xffffff,0x92b9e1,2))
 let light=new T.DirectionalLight(0xfff5df,2.2);light.position.set(4,-5,8);scene.add(light)
 const geo={rod:new T.CylinderGeometry(1,1,1,32),box:new T.BoxGeometry(),ball:new T.SphereGeometry(1,24,16)}
 let count=0,pool=[],materials={},az=-1.01,el=.48,zoom=1,center=V([0,0,240]),span=1200,group
 function mesh(kind,c,p,w,h,d){
   let mat=materials[c]??=new T.MeshStandardMaterial({color:c,metalness:.22,roughness:.42})
   if(!pool[count]){pool[count]=new T.Mesh(geo[kind],mat);scene.add(pool[count])}
   let m=pool[count++];m.visible=true;m.renderOrder=0;m.geometry=geo[kind];m.material=mat;m.position.copy(V(p));m.scale.set(w,h,d);m.quaternion.identity();return m
 }
 function rod(a,b,r,c,type='rod'){
   const delta=V(b).sub(V(a)),len=delta.length()
   if(len<.001)return
   mesh(type,c,add(a,b).map(v=>v/2),r,len,r).quaternion.setFromUnitVectors(up,delta.normalize())
 }
 const ball=(p,r,c)=>mesh('ball',c,p,r,r,r)
 function paint(){
   const ratio=canvas.clientWidth/canvas.clientHeight
   let h=span/zoom/2*Math.max(1,1/ratio)
   Object.assign(cam,{left:-h*ratio,right:h*ratio,top:h,bottom:-h})

   cam.position.set(3000*Math.cos(az)*Math.cos(el),3000*Math.sin(az)*Math.cos(el),3000*Math.sin(el)).add(center)
   cam.lookAt(center);cam.updateProjectionMatrix();renderer.render(scene,cam)
 }
 new ResizeObserver(()=>{renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);paint()}).observe(canvas)
 canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId)
 canvas.onpointermove=e=>{
   if(!canvas.hasPointerCapture(e.pointerId))return
   az-=e.movementX*.01;el=Math.max(-1.56,Math.min(1.56,el+e.movementY*.01));paint()
 }
 function tool(g,name){
   let {flange:f,x,y,z}=g
   const at=(a,b=0,d=0)=>add(add(add(f,x,a),y,b),z,d)
   rod(at(-8),at(8),32,steel)
   if(name==='Gripper'){
     rod(at(10),at(60),30,ink);rod(at(60,-52),at(60,52),27,steel,'box')
     for(let side of [-1,1]){rod(at(60,42*side),at(127,42*side),16,mint,'box');rod(at(119,42*side),at(119,28*side),16,ink,'box')}
   }
   if(name==='Suction'){rod(f,at(62),15,steel);for(let j=0;j<6;j++)rod(at(60+j*4),at(65+j*4),16+5*j,mint)}
   if(name==='Probe'){rod(f,at(62),20,steel);rod(at(62),at(170),6,mint)}
   if(name==='Magnet'){rod(f,at(55),44,ink);rod(at(55),at(65),44,mint)}
 }
 return {
 camera(v){
   if(v==='in'||v==='out')zoom=Math.min(4,Math.max(.4,zoom*(v==='in'?1.24:1/1.24)))
   else {az=v==='3D'?-1.01:-Math.PI/2;el=v==='Top'?1.57079:v==='Front'?0:.48;zoom=1}
   paint()
 },
 cloud(points){
   if(group){scene.remove(group);group.geometry.dispose();group.material.dispose();group=null}
   if(points){
     const geo=new T.BufferGeometry().setFromPoints(points.map(V))
     group=new T.Points(geo,new T.PointsMaterial({size:2,sizeAttenuation:false,color:0x61d9ef,transparent:true,opacity:.29,depthWrite:false}));scene.add(group)
   }
   paint()
 },
 draw(code,g,name,target,axes){
   count=0;let big=g.joints.length===6
   center=V(code==='PPP'?[250,200,200]:code==='PPR'?[250,160,225]:[0,0,big?400:250])
   span=big?1850:code==='PPP'?860:1220
   if(code!=='PPP'){rod([0,0,-10],[0,0,25],big?122:75,ink);rod([0,0,25],[0,0,42],big?100:62,steel)}
   for(let {a,b,type} of g.links){
     let rail=type==='rail'||type==='post',base=type==='base'
     rod(a,b,rail?27:base?(big?64:40):big?47:24,rail?steel:base?ink:orange,rail?'box':'rod')
     if(!rail&&!base)rod(add(a,V(b).sub(V(a)).toArray(),.23),add(a,V(b).sub(V(a)).toArray(),.72),big?48:25,0xffa044)
   }
   for(let {p,axis,kind,i} of g.joints){
     let r=big?(i<3?69:53):34
     if(kind==='P')mesh('box',orange,p,52,52,52)
     else{
       rod(add(p,axis,-r*.85),add(p,axis,r*.85),r,ink)
       for(let k of [-1,1]){
         rod(add(p,axis,k*r*.84),add(p,axis,k*r*.94),r*.7,steel)
         rod(add(p,axis,k*r*.94),add(p,axis,k*r),r*.38,orange)
       }
     }
     if(axes)rod(add(p,axis,-r*1.5),add(p,axis,r*1.65),3,kind==='P'?mint:0xffcb65)
   }
   if(big||code==='SCARA')tool(g,name)
   const basis=[g.x,g.y,g.z]
   for(let i=0;i<3;i++){
     let c=[0xff6360,0x64e69b,0x64acff][i],end=add(g.p,basis[i],big?145:86)
     rod(g.p,end,4,c);ball(end,7,c)
   }
   const tcp=mesh('ball',mint,g.p,big?16:12,big?16:12,big?16:12)
   tcp.material=materials.dot??=new T.MeshBasicMaterial({color:mint,depthTest:false,depthWrite:false})
   tcp.renderOrder=4
   if(target)for(let v of [X,Y,Z]){
     rod(add(target,v,-28),add(target,v,28),5,0xff79c7)
     const cross=pool[count-1]
     cross.material=materials.cross??=new T.MeshBasicMaterial({color:0xff79c7,depthTest:false,depthWrite:false})
     cross.renderOrder=3
   }
   for(let j=count;j<pool.length;j++)pool[j].visible=false
   paint()
 }}
}
