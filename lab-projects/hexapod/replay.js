(() => {
 const byId = id => document.getElementById(id)
 const display = byId('run-frame'), ctx = display.getContext('2d')
 const range = byId('run-seek'), toggle = byId('run-toggle')
 const motion = matchMedia('(prefers-reduced-motion: reduce)')
 let data, decoder, sheet, index=0, playing=false, timer, generation=0
 const x=i=>40+350*i/150
 const y=(v,lo,hi)=>9+(hi-v)*91/(hi-lo)
 function graph(id, series, lo, hi, ticks) {
   let svg=byId(id)
   let markup=ticks.map(v=>`<text x="32" y="${y(v,lo,hi)+4}" text-anchor="end">${v}</text><path d="M40 ${y(v,lo,hi)} H390" stroke="#365365"/>`).join('')
   for(let t=14;t<=26;t+=2)markup+=`<text x="${x((t-14)*12.5)}" y="119" text-anchor="middle">${t}</text>`
   for(const [col,colour] of series){
     let d=data.map((r,i)=> (i?(col===3?'H':'L'):'M')+x(i)+(i&&col===3?' V':' ')+y(r[col],lo,hi)).join(' ')
     markup+=`<path d="${d}" fill="none" stroke="${colour}" stroke-width="2" stroke-linejoin="round"/><circle id="dot-${col}" r="4" stroke="#0f293d" fill="${colour}"/>`
   }
   svg.innerHTML=markup+`<path id="${id}-cursor" d="M0 4V102" stroke="white" stroke-width="1.5"/>`
   return i=>{
    byId(id+'-cursor').setAttribute('transform','translate('+x(i)+',0)')
    for(const [col] of series){
     let dot=byId('dot-'+col)
     dot.setAttribute('cx',x(i));dot.setAttribute('cy',y(data[i][col],lo,hi))
    }
   }
 }
 let angle,contact
 async function fallback(){
   const img=new Image()
   img.src='walk-frames.webp'
   await img.decode()
   sheet=img
 }
 async function paint(i){
   const token=++generation
   if(decoder){
     try{
       const {image}=await decoder.decode({frameIndex:i})
       if(token===generation)ctx.drawImage(image,0,0)
       image.close()
     }catch{
       if(token!==generation)return
       decoder.close();decoder=null;await fallback()
     }
   }
   if(token!==generation)return
   if(sheet)ctx.drawImage(sheet,(i%10)*560,Math.floor(i/10)*392,560,392,0,0,560,392)
   index=i; range.value=i
   display.hidden=false;byId('run-still').hidden=true
   const [time,roll,pitch,feet]=data[i]
   byId('clock').textContent=time.toFixed(2)+' s'
   byId('roll').textContent=roll.toFixed(1)+'°'
   byId('pitch').textContent=pitch.toFixed(1)+'°'
   byId('feet').textContent=feet+' / 6'
   range.setAttribute('aria-valuetext',time.toFixed(2)+' seconds')
   angle(i);contact(i)
 }
 function play(on){
   playing=on;clearTimeout(timer)
   toggle.textContent=on?'Pause':'Play'
   if(on){
     let next=performance.now()+80
     const tick=async()=>{
       if(!playing)return
       await paint((index+1)%data.length)
       next=Math.max(next+80,performance.now())
       if(playing)timer=setTimeout(tick,Math.max(0,next-performance.now()))
     }
     timer=setTimeout(tick,80)
   }
 }
 async function init(){
   data=await (await fetch('trace.json')).json()
   let limit=Math.ceil(Math.max(...data.flatMap(r=>r.slice(1,3).map(Math.abs)))/2)*2
   angle=graph('angles',[[1,'#6de3c6'],[2,'#ffb45b']],-limit,limit,[-limit,0,limit])
   contact=graph('contacts',[[3,'#96caff']],0,6,[0,2,4,6])
   if(window.ImageDecoder && await ImageDecoder.isTypeSupported('image/gif')){
     const bytes=await (await fetch('walk.gif')).arrayBuffer()
     decoder=new ImageDecoder({data:bytes,type:'image/gif',preferAnimation:true})
     await decoder.tracks.ready
   }else await fallback()
   await paint(0)
   range.disabled=toggle.disabled=false
   toggle.onclick=()=>play(!playing)
   range.oninput=()=>{play(false);paint(+range.value)}
   document.addEventListener('visibilitychange',()=>{if(document.hidden)play(false)})
   motion.addEventListener('change',()=>{if(motion.matches)play(false)})
   play(!motion.matches)
 }
 init().catch(()=>{byId('clock').textContent='Open GIF to replay';if(!motion.matches)byId('run-still').src='walk.gif'})
})()

;(() => {
  const img=document.getElementById('avoid-demo'), btn=document.getElementById('avoid-toggle')
  if(!img || !btn)return
  let moving=!matchMedia('(prefers-reduced-motion: reduce)').matches
  btn.hidden=false
  function update(){
    img.parentElement.querySelector('source').srcset=moving?'Avoidance.gif':'Avoidance.png'
    img.src=moving?'Avoidance.gif':'Avoidance.png'
    btn.textContent=moving?'Stop replay':'Play replay'
  }
  btn.onclick=()=>{moving=!moving;update()}
  update()
})()
