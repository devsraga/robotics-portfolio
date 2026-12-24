import * as T from './three.module.js';
export function makeScene(canvas,features,keys) {
 const gl=new T.WebGLRenderer({canvas,antialias:true,alpha:false,preserveDrawingBuffer:true});
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(40,1.75,.02,50);
 cam.up.set(0,0,1);
 scene.background=new T.Color(0xddeaf2);
 scene.add(new T.HemisphereLight(0xffffff,0xbbc7ce,1.6));
 const light=new T.DirectionalLight(0xfff6d9,2.45);light.position.set(3,-5,8);scene.add(light,light.target);
 gl.shadowMap.enabled=true;gl.shadowMap.type=T.PCFSoftShadowMap;
 light.castShadow=true;light.shadow.mapSize.set(1024,1024);
 Object.assign(light.shadow.camera,{left:-2,right:2,top:2,bottom:-2,near:1,far:18});light.shadow.normalBias=.002;
 const materials=new Map(),cube=new T.BoxGeometry(1,1,1),cylinder=new T.CylinderGeometry(.5,.5,1,36).rotateX(Math.PI/2);
 function part(p,x,y,z,l,w,h,hex,round=false,shadow=true){
  if(!materials.has(hex))materials.set(hex,new T.MeshStandardMaterial({color:hex,roughness:.62}));
  let o=new T.Mesh(round?cylinder:cube,materials.get(hex));o.position.set(x,y,z);o.scale.set(l,w,h);o.receiveShadow=true;o.castShadow=shadow;p.add(o);return o;
 }
 part(scene,0,0,-.05,12.6,10.6,.095,0x99aeba,false,false);
 for(let x=-6;x<6;x++)for(let y=-5;y<5;y++)part(scene,x+.5,y+.5,-.01,.996,.996,.02,(x+y)%2?0xc2d5df:0xe7eef0,false,false);
 const ink=0x183548,yellow=0xffae28;
 for(let i of [-1,1]){part(scene,i*6.05,0,.25,.1,10,.5,ink);part(scene,0,i*5.05,.25,12.2,.1,.5,ink)}
 const barriers=[];
 for(let [x,y,w,h,z] of features){
  const count=scene.children.length;
  part(scene,x,y,z/2,w,Math.abs(h),z,0xf98c19,h<0);
  part(scene,x,y,z*.81,w+.003,Math.abs(h)+.003,.057,0xffdb86,h<0);
  part(scene,x,y,z*.68,w+.003,Math.abs(h)+.003,.017,ink,h<0);
  const parts=scene.children.slice(count);
  for(let piece of parts){piece.material=piece.material.clone();piece.material.transparent=true}
  barriers.push({parts,x,y});
 }
 for(let i=0;i<4;i++)part(scene,-2+i*.45,2.15,.0075*(i+1),.45,1.15,.015*(i+1),[0x348385,0x2b656f][i%2]);
 const a=Math.PI/18;
 part(scene,-2+Math.cos(a)+.05*Math.sin(a),3.8,Math.sin(a)-.05*Math.cos(a),2,1.4,.1,0x348385).rotation.y=-a;
 part(scene,-1+2*Math.cos(a),3.8,Math.sin(a),2,1.4,2*Math.sin(a),0x2c6c7a);
 for(let x of [-4.5,-1.5])part(scene,x,-3.9,.001,.04,1.22,.002,0x15877c,false,false);
 for(let i of [-1,1]){part(scene,2+i*.5,-2.35,.001,.035,.9,.002,yellow);part(scene,2,-2.35+i*.45,.001,1,.035,.002,yellow)}
 const robot=new T.Group();scene.add(robot);
 part(robot,0,0,0,.5,.335,.08,0x027d7e);
 part(robot,0,0,.039,.48,.316,.008,0x14a59a);
 for(let y of [-1,1]){
  part(robot,0,y*.162,-.014,.48,.016,.032,0x065354);
  for(let x of [-1,1]){
   part(robot,.224*x,.132*y,.044,.016,.016,.004,ink,true);
   part(robot,.25*x,.115*y,.018,.007,.06,.022,x===1?0xfff5a0:0xe74429);
  }
 }
 part(robot,.163,0,.046,.03,.295,.005,yellow);
 part(robot,-.055,0,.045,.218,.18,.008,ink);
 part(robot,-.055,0,.050,.164,.15,.004,0x0a514f);
 for(let i=-1;i<=1;i++){
  const x=-.047+i*.04;
  for(let k of [-1,1])part(robot,x,.022*k,.053,.013,.06,.003,0xa0ffe6).rotation.z=k*.65;
 }
 const wheels=[];
 for(let y of [1,-1])for(let x of [.155,-.155]){
  const axle=new T.Group();axle.position.set(x,y*.21,-.03);robot.add(axle);wheels.push(axle);
  function disc(d,h,c,off=0){part(axle,0,off*y,0,d,d,h,c,true).rotation.x=Math.PI/2}
  disc(.176,.05,0x142435);disc(.12,.051,0x43627b);disc(.095,.052,0xd4e7ea);disc(.042,.058,0x12354b);disc(.017,.06,yellow);
  for(let i=0;i<20;i++){
   let k=i*Math.PI/10;part(axle,Math.sin(k)*.087,0,Math.cos(k)*.087,.018,.051,.006,0x23364b).rotation.y=k;
   if(!(i%4))part(axle,Math.sin(k)*.033,.0265*y,Math.cos(k)*.033,.014,.003,.019,0x143a4f).rotation.y=k;
  }
 }
 const dot=new T.SphereGeometry(.01,10,8),path=new T.InstancedMesh(dot,new T.MeshStandardMaterial({color:0x008776}),1200);
 path.frustumCulled=false;scene.add(path);
 let prev=null;
 return (d,i)=>{
  const W=Math.max(300,canvas.clientWidth),H=Math.max(200,canvas.clientHeight);
  if(cam.aspect!==W/H||canvas.width!==Math.round(W*1.4)){gl.setSize(Math.round(W*1.4),Math.round(H*1.4),false);cam.aspect=W/H;cam.updateProjectionMatrix()}
  if(prev!==d){
   prev=d;
   for(let j=0;j<d.t.length;j++)path.setMatrixAt(j,new T.Matrix4().makeTranslation(d.x[j],d.y[j],d.z[j]-.11));
   path.instanceMatrix.needsUpdate=true;
  }
  path.count=i;
  const x=d.x[i],y=d.y[i],z=d.z[i];
  robot.position.set(x,y,z);robot.rotation.set(d.roll[i],d.pitch[i],d.yaw[i],'ZYX');
  wheels.forEach((w,j)=>w.rotation.y=d[keys[j]][i]);
  light.position.set(x+3,y-5,8);light.target.position.set(x,y,0);
  for(const barrier of barriers){
   const dx=barrier.x-x,dy=barrier.y-y;
   const along=-(.51*dx+.86*dy),cross=Math.abs(.86*dx-.51*dy);
   const fade=Math.max(0,Math.min(1,(along-.2)*6,(1.3-along)*4,(.75-cross)*4));
   for(const piece of barrier.parts){piece.material.opacity=1-.77*fade;piece.material.depthWrite=fade<.5}
  }
  cam.position.set(x-.69,y-1.19,z+1.04);
  cam.lookAt(x+.11,y,z-.015);
  gl.render(scene,cam)
 };
}
