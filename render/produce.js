import {init} from './replay.js'
const source=document.querySelector('canvas')
const status=document.querySelector('main')
const W=3840,H=2160
const master=document.createElement('canvas')
master.width=W;master.height=H
const g=master.getContext('2d',{alpha:false})
g.scale(2,2)
function hud(frame,{speed,altitude,pitch}){
 const t=frame/60
 const shade=g.createLinearGradient(0,862,0,1080)
 shade.addColorStop(0,'#00000000');shade.addColorStop(1,'#05080de8')
 g.fillStyle=shade;g.fillRect(0,862,1920,218)
 g.fillStyle='white';g.strokeStyle='white';g.textAlign='center'
 function label(s,x,y,size,a=1){
  g.globalAlpha=a;g.font=size+'px Barlow';g.letterSpacing=size*.045+'px'
  g.fillText(s,x,y)
 }
 function dial(x,name,value,unit,f){
  g.lineWidth=3.5
  for(let j=0;j<2;j++){
   g.globalAlpha=j?.95:.26
   g.beginPath();g.arc(x,984,67,2.58,2.58+4.26*(j?Math.min(1,f):1));g.stroke()
  }
  label(name,x,960,15,.83);label(value,x,1003,40);label(unit,x,1025,15,.78)
 }
 label('Contains modified Copernicus Sentinel data 2026 · USGS',233,1060,10,.68)
 dial(152,'SPEED',Math.round(speed),'KM/H',speed/400)
 dial(318,'ALTITUDE',Math.round(altitude),'M',altitude/1500)
 const load=1+.703*Math.min(1,Math.max(0,(t-13.85)/.3),Math.max(0,(24.15-t)/.3))
 dial(1768,'G-FORCE',load.toFixed(1),'G',load/3)
 label('T+ 22:32:'+Math.floor(t+10),960,999,45)
 label('STARSHIP FLIGHT 15',960,1029,16,.86)
 label('SIMULATION',960,1053,11,.68)
 g.globalAlpha=.35;g.fillRect(438,928,1044,1);g.globalAlpha=.94;g.fillRect(438,927,1044*t/33,2)
 g.save();g.translate(1602,984);g.globalAlpha=.35;g.lineWidth=1.5
 for(const h of [66,18]){g.beginPath();g.ellipse(0,0,66,h,0,0,Math.PI*2);g.stroke()}
 g.rotate(-pitch);g.globalAlpha=.92;g.fill(new Path2D('M0 -47 Q9 -38 9 -24 L9 20 L16 38 H-16 L-9 20 L-9 -24 Q-9 -38 0 -47'));g.restore()
 g.globalAlpha=1
}
async function render(){
 await document.fonts.load('40px Barlow')
 const draw=await init({width:W,height:H})
 for(let i=0;i<1980;i++){
  const data=draw(i)
  if(source.width!==W||source.height!==H)throw Error('Resolution')
  g.drawImage(source,0,0,1920,1080)
  hud(i,data)
  const blob=await new Promise(resolve=>master.toBlob(resolve,'image/jpeg',.965))
  let r
  for(let attempt=0;attempt<4;attempt++){
   try{r=await fetch('/encode/'+i,{method:'POST',body:blob});break}
   catch(e){
    if(attempt===3)throw e
    await new Promise(resolve=>setTimeout(resolve,500*(attempt+1)))
   }
  }
  if(!r.ok)throw Error('Encoding failed at '+i)
  if(i%15===0)status.textContent='Frame '+i
 }
 status.textContent='Complete'
}
render().catch(e=>{status.textContent=e.stack;console.error(e);if(e instanceof TypeError)setTimeout(()=>location.reload(),1500)})
