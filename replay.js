import * as T from './three.module.min.js'
export async function init(output=null,assets={}){
const $=s=>document.querySelector(s),canvas=$('canvas'),slider=$('.bar input'),audio=new Audio('sound.m4a'),renderer=new T.WebGLRenderer({canvas,antialias:false}),scene=new T.Scene(),cam=new T.PerspectiveCamera(50,1,.12,26000),vec=(...a)=>new T.Vector3(...a)
cam.up.set(0,0,1);const ceiling=()=>Math.min(devicePixelRatio,2,Math.sqrt(3950000/(innerWidth*innerHeight)))
let quality=output?1:ceiling(),budgetStart=0,frames=0,shadowFrame=-1
// Resizing WebGL clears its backbuffer. Only resize immediately before drawing,
// never after rendering. Measure the actual pixel dimensions on both axes.
// Apply the same optical response to the film and interactive view, before UI.
const sensor=new T.WebGLRenderTarget(1,1,{samples:output?4:innerWidth<700?0:2})
const lensCamera=new T.OrthographicCamera(-1,1,1,-1,0,1)
const lens=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
 depthWrite:false,depthTest:false,uniforms:{image:{value:sensor.texture},time:{value:0}},
 vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:`varying vec2 v;uniform sampler2D image;uniform float time;
 void main(){
  vec2 px=1./vec2(textureSize(image,0));
  vec3 c=texture2D(image,v).rgb;
  vec3 soft=vec3(0.),halation=vec3(0.);
  for(int i=0;i<6;i++){
   float a=float(i)*1.0472;
   vec2 o=vec2(cos(a),sin(a))*px;
   soft+=texture2D(image,v+o*.91).rgb;
   vec3 b=texture2D(image,v+o*max(2.,.0025/px.y)).rgb;
   halation+=max(b-.82,0.);
  }
  c=mix(c,soft/6.,.31)+halation*.064;
  float l=dot(c,vec3(.24,.65,.11));
  c=mix(vec3(l),c,.91);
  c=c*(1.055-.058*dot(v-.5,v-.5))-.024+.039*exp(-c*17.);
  c+=vec3(-.008,.004,.002)*smoothstep(.17,.69,l);
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))+floor(time*60.)*.091));
  gl_FragColor=vec4(c+.011*(grain-.5),1.);
 }`
}))
lens.frustumCulled=false
function prepareFrame(){
 const w=output?.width||Math.max(innerWidth,1),h=output?.height||Math.max(innerHeight,1)
 if(!output)quality=Math.min(quality,ceiling())
 if(canvas.width!==Math.floor(w*quality)||canvas.height!==Math.floor(h*quality)){
  renderer.setDrawingBufferSize(w,h,quality)
 }
 return w/h
}
let r=await fetch(assets['flight.gz']||'flight.gz'),buf=await r.arrayBuffer()
if(new Uint8Array(buf)[0]===31)buf=await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
const motion=new Float32Array(buf,0,1980*32),data=new DataView(buf,1980*128),groups=[0,1,2,3].map(()=>({p:[],n:[],m:[]}))
for(let i=0;i<data.byteLength;i+=18){let g=groups[data.getUint8(i+17)];for(let j=0;j<3;j++){g.p.push(data.getFloat32(i+4*j,true));g.n.push(data.getInt8(i+12+j)/127)}g.m.push(data.getUint8(i+15),data.getUint8(i+16)*.01)}
// Batch small fittings into the existing four meshes, in metres.
const boxMesh=new T.BoxGeometry(), pipeMesh=new T.CylinderGeometry(1,1,1,10)
const up=vec(0,1,0),rot=new T.Quaternion(),pos=vec(),norm=vec()
function part(id,geo,center,size,rotation,shade,kind=0){
 const {position,normal}=geo.attributes,g=groups[id]
 for(const j of geo.index.array){
  pos.fromBufferAttribute(position,j).multiply(size).applyQuaternion(rotation).add(center)
  norm.fromBufferAttribute(normal,j).applyQuaternion(rotation)
  g.p.push(pos.x,pos.y,pos.z);g.n.push(norm.x,norm.y,norm.z);g.m.push(kind,shade)
 }
}
const box=(id,x,y,z,a,b,c,l=1,m=0,angle=0)=>part(id,boxMesh,vec(x,y,z),vec(a,b,c),rot.setFromAxisAngle(vec(0,0,1),angle),l,m)
function pipe(id,a,b,r,l=1,m=0){
 const delta=b.clone().sub(a)
 part(id,pipeMesh,a.clone().lerp(b,.5),vec(r,delta.length(),r),rot.setFromUnitVectors(up,delta.normalize()),l,m)
}
const polar=(a,r,z)=>vec(Math.cos(a)*r,Math.sin(a)*r,z)
for(const sign of [-1,1]){
 // Actuator covers, harness clips, inspection fittings and hinge lines.
 for(const a of [1.71,2.53,2.65,3.07]){
  let A=sign*a
  pipe(1,polar(A,4.52,a>3?1.45:1),polar(A,4.52,32),.048,1,3)
  for(let j=a>3?1.45:1;j<32;j+=1.82){
   const p=polar(A,4.56,j)
   box(1,p.x,p.y,j,.09,.22,.09,.7,0,A)
  }
 }
 for(const z of [2,5,9,14,19,23,31,33,38]){
  const a=sign*(z>31?2.65:2.39),r=z>36?4.49:4.52
  pipe(1,polar(a,r-.08,z),polar(a,r+.04,z),.21,1.48)
  pipe(1,polar(a,r+.04,z),polar(a,r+.06,z),.155,.29)
 }
 for(let j=0;j<12;j++){
  const y=sign*(4.5+j*.34)
  pipe(1,vec(-.24,y,1.1),vec(-.24,y,12.85-j*.42),.028,.92)
 }
 const id=sign>0?2:3
 for(let j=0;j<24;j++){
  const x=j-15.5
  box(id,x,sign*6.2,126.82,.93,1.62,.11,.8)
  box(id,x,sign*7.22,126.38,.18,.15,.62,1.35)
  if(j%4===0)box(id,x,sign*7.25,127,.24,.17,.09,1,6)
 }
 for(let j=0;j<5;j++)pipe(id,vec(-15,sign*(5.4+.32*j),121),vec(-4,sign*(5.4+.32*j),126.4),.083,.65)
 for(let j=0;j<45;j++)box(0,-31.8+.355*j,sign*8.06,142,.092,.14,6,.86)
 for(let j=0;j<10;j++){
  const z=14*j
  for(let k=0;k<17;k++){
   box(0,-24+sign*5,-5+.58*k,z+.4+.41*k,1.9,.62,.105,1.26)
   box(0,-24+sign*5,5-.58*k,z+7.4+.41*k,1.9,.62,.105,1.26)
  }
  for(let k=0;k<4;k++)box(0,-30+4*k,sign*7.9,z+1.25,.14,.18,2.46,1.32)
 }
 for(let k=0;k<6;k++)pipe(0,vec(-30+k*.46,sign*5.8,0),vec(-30+k*.46,sign*5.8,139),.16,1.3)
}
for(let j=0;j<6;j++){
 const a=j*Math.PI/3,r=j%2?2.94:1.14,R=j%2?1.32:.7
 for(let k=0;k<7;k++){
  const z=.12+k*.28
  pipe(1,polar(a,r,z),polar(a,r,z+.042),R-(R-.35)*z/2.5+.024,1.18)
 }
}
for(let j=0;j<64;j++){
 const a=j*Math.PI/32
 pipe(1,polar(a,4.42,0),polar(a,4.42,2.4),.064,.78)
}
for(let j=0;j<16;j++)box(0,-32.08,-7.5+j,142,.22,.12,6,.8)
for(const x of [-31.85,-16.15]){
 for(let j=0;j<15;j++)box(0,x,j-7,145.61,.056,.06,1.28,1.32)
 for(const z of [145.5,146.2])box(0,x,0,z,.06,16,.06,1.22)
}
// Cryogenic pipe racks, perimeter, floodlights, pressure vessels and supports.
for(const y of [-145,-82,118,164]){
 for(let j=0;j<8;j++){
  const yy=y+.58*j
  pipe(0,vec(-212,yy,4.5),vec(-45,yy,4.5),.21,1.55)
  pipe(0,vec(-45,yy,4.5),vec(-45,yy,.25),.21,1.45)
 }
 for(let x=-212;x<-44;x+=6){
  for(const yy of [y-.45,y+4.6])box(0,x,yy,2.2,.23,.23,4.4,.6)
  box(0,x,y+2,4.15,.25,5.5,.31,.68)
 }
}
for(const y of [-304,307]){
 box(0,-138,y,2.5,615,.48,5,.69)
 for(let x=-435;x<170;x+=36){
  pipe(0,vec(x,y,0),vec(x,y,18),.18,1.3)
  box(0,x,y,18,2.6,.45,1.24,.55)
  box(0,x,y-Math.sign(y)*.26,18,2.4,.09,.94,1.7)
 }
}
for(let j=0;j<12;j++){
 const y=48+j*19
 pipe(0,vec(18,y,0),vec(18,y,19),2,1.95)
 pipe(0,vec(18,y,18),vec(18,y,18.28),2.09,1)
 for(let k=0;k<5;k++)box(0,23+k*.95,y,4.75,.46,11,9.5,.65)
}
// Wind-built ridges parallel to the beach. Low-poly relief gives a real silhouette.
let landscapeSeed=84721
function rand(){landscapeSeed=(Math.imul(1664525,landscapeSeed)+1013904223)>>>0;return landscapeSeed/4294967296}
const duneGeo=new T.IcosahedronGeometry(1,0)
function mound(x,y,z,w,l,h,kind){
 const g=groups[0],vertices=duneGeo.attributes.position
 const shade=.74+rand()*.38
 for(let j=0;j<vertices.count;j+=3){
  const point=k=>{
   const X=vertices.getX(k)*w,Y=vertices.getY(k)*l
   return vec(x+.97*X-.243*Y,y+.243*X+.97*Y,z+h*vertices.getZ(k))
  }
  const a=point(j),b=point(j+1),c=point(j+2)
  const n=b.clone().sub(a).cross(c.clone().sub(a)).normalize()
  for(const v of [a,b,c]){
   g.p.push(v.x,v.y,v.z);g.n.push(n.x,n.y,n.z);g.m.push(kind,shade)
  }
 }
}
for(let j=0;j<540;j++){
 const y=j*8-2120,x=374-.092*y+Math.sin(y*.015)*5+rand()*15
 const X=x,Y=y
 const rise=1.7+rand()*3.1
 mound(X,Y,-.5,15+rand()*12,19+rand()*34,rise,7)
 for(let k=0;k<4;k++)mound(X-rand()*24,Y+rand()*12,.45,2+rand()*4,3+rand()*6,.65+rand()*1.35,8)
}
// Vehicle bays and service trailers along the east apron.
for(let j=0;j<18;j++){
 const x=163+11*(j%2),y=-256+17*Math.floor(j/2)
 if(j%5===0)continue
 box(0,x,y,1.92,2.5,10,2.8,1.3+rand()*.55)
 box(0,x,y-6.5,1.43,2.44,2.7,2.48,1.44)
 box(0,x,y-6.5,2.03,2.51,2.82,.7,.32)
 for(const sign of [-1,1]){
  for(const dy of [-6.6,-3.5,3.8])pipe(0,vec(x+sign*.75,y+dy,.5),vec(x+sign*1.3,y+dy,.5),.5,.23)
  for(let k=0;k<9;k++)box(0,x+sign*1.26,y+k-4,1.97,.06,.085,2.46,.91)
 }
}
for(let j=0;j<52;j++){
 const x=-477+12*j
 for(const y of [-289,-282]){
  if(rand()<.28)continue
  box(0,x,y,1.38,10.7,2.5,2.76,.61+.92*rand())
  box(0,x,y,2.81,10.8,2.58,.12,1.43)
 }
}
for(let j=0;j<16;j++){
 const x=-428+j*22
 for(let k=0;k<3;k++)pipe(0,vec(x+k*4,-202,2),vec(x+k*4,-169,2),1.23,1.48)
 for(const y of [-198,-184,-173])box(0,x+4,y,.58,12,.56,1.15,.76)
}

// Service road to the fabrication yards. Place all elevated road furniture
// with the same centreline used by the ground shader.
// Distant integration bays, low assembly halls and adjoining tank farm.
for(let i=0;i<3;i++){
 const x=-3060+104*i,y=-1040,h=[82,96,73][i]
 box(0,x,y,h/2,74,81,h,1.24)
 box(0,x,y,h+2,79,88,4,1.61)
 box(0,x+37.1,y,h*.41,1,47,h*.82,.38)
 for(let k=-3;k<=3;k++)box(0,x+k*11,y-41,h*.5,.93,2,h,1.6)
}
for(let j=0;j<12;j++){
 const x=-2730+92*(j%4),y=-955+Math.floor(j/4)*84
 box(0,x,y,7,75,53,14,1.32)
 box(0,x,y,14.3,77,54,.7,1.58)
 for(let k=-2;k<=2;k++)box(0,x+k*12,y,15,4,41,.9,1.02)
}
for(let j=0;j<10;j++){
 const x=-3140+14*j
 pipe(0,vec(x,-1102,0),vec(x,-1102,22),4.4,1.84)
}
// Coastal settlement across the bay. Align the distant skyline with the spit.
for(let j=0;j<93;j++){
 const u=j*12-645,y=7940+u*1.75+rand()*156,x=375-.1*y-rand()*280
 const X=x,Y=y
 const h=6+rand()*8+(j%7===0?28+rand()*56:0)
 box(0,X,Y,h*.5,20,25,h,.74+rand()*.94,0,.245)
 if(h>20)box(0,X,Y,h+2,12,8,4,1.34)
}
// Lattice booms and cable stays over the distant fabrication bays.
for(const x of [-3135,-2820]){
 const y=-1084
 for(const a of [-2,2])for(const b of [-2,2])box(0,x+a,y+b,61,.53,.53,122,.83)
 for(let j=0;j<20;j++)for(const a of [-2,2]){
  pipe(0,vec(x-2,y+a,6*j),vec(x+2,y+a,6*j+6),.24,.82)
  pipe(0,vec(x+a,y+2,6*j),vec(x+a,y-2,6*j+6),.24,.82)
 }
 box(0,x+25,y,116,113,3,2,.78)
 box(0,x-25,y,115,8,5,5,.52)
 for(const d of [-29,78])pipe(0,vec(x,y,130),vec(x+d,y,117),.22,.88)
 box(0,x,y,124,1.8,1.8,12,.84)
}
// Arm rail drive packs, guide wheels and hydraulic lines.
for(let id=2;id<=3;id++){
 const side=id===2?1:-1
 for(const x of [-14,-10,6,9]){
  const y=side*6.45
  box(id,x,y,127.12,1.18,.69,.5,.61)
  for(const dx of [-.35,.35])pipe(id,vec(x+dx,y-.4,127.08),vec(x+dx,y+.4,127.08),.21,1.32)
 }
 for(let j=0;j<3;j++)pipe(id,vec(-14,side*6.94,126.4-.13*j),vec(9,side*6.94,126.4-.13*j),.045,1.12)
}
// Rail splice plates, gusset bolts, hoist sheaves and bundled hydraulics.
for(const sign of [-1,1]){
 const arm=sign===1?2:3
 for(const x of [-14.1,-10.5,-6.9,-3.3,.3,3.9,7.5]){
  box(arm,x,sign*7.06,126.08,.73,.095,.68,.62)
  for(const dx of [-.24,.24])for(const dz of [-.21,.21])
   pipe(arm,vec(x+dx,sign*7.1,126.08+dz),vec(x+dx,sign*7.18,126.08+dz),.066,1.38)
 }
 for(const y of [5.48,5.78,6.08]){
  pipe(0,vec(-17.3,sign*(y-.105),139.25),vec(-17.3,sign*(y+.105),139.25),.94,.48)
  pipe(0,vec(-17.3,sign*(y-.122),139.25),vec(-17.3,sign*(y+.122),139.25),.61,1.15)
  pipe(0,vec(-16.4,sign*y,139.25),vec(-16.4,sign*y,127.1),.062,.45)
 }
 for(let j=0;j<12;j++){
  const z=8+j*1.82
  for(const a of [2.5,2.65]){
   const foot=polar(sign*a,4.54,z)
   box(1,foot.x,foot.y,z,.13,.34,.095,.91,0,sign*a)
  }
 }
}
// Panelized elevator shaft, guide rails, landings and hoist cables.
for(let k=0;k<20;k++){
 const z=3.5+k*7
 box(0,-25.7,0,z,4.1,5.7,6.96,.76+.09*Math.sin(k*7))
 box(0,-25.7,0,z+3.38,4.32,5.94,.14,.43)
 for(const sign of [-1,1]){
  box(0,-24,sign*7.6,z-3.4,15.5,1.22,.16,.62)
  for(const dz of [.62,1.16])box(0,-24,sign*8.19,z-3.4+dz,15.6,.055,.054,1.38)
  for(let i=0;i<9;i++)box(0,-31.6+i*1.9,sign*8.19,z-2.84,.055,.06,1.18,.93)
  if(k<10)box(0,-24,sign*8.13,z,14.6,.15,6.95,1.04+.12*Math.sin(k*1.8))
 }
}
for(const sign of [-1,1]){
 for(let i=0;i<6;i++){
  const y=sign*(4.02+.28*i)
  pipe(0,vec(-16.5,y,7),vec(-16.5,y,141),.074,.47)
 }
 for(let i=0;i<16;i++)box(0,-24+sign*8.14,i-7.5,142,.17,.096,6.2,1.53)
 for(let i=0;i<20;i++)box(0,-31.6+.8*i,sign*8.22,139.1,.36,.43,.52,.59)
 for(let i=0;i<3;i++){
  const z=139.12+i*2.95
  box(0,-24,sign*8.19,z,16.4,.16,.12,1.07)
 }
}
// Bunded tank cells, insulated transfer lines, pumps and compressor sheds.
for(const [x,y] of [[-309,40],[-385,196],[-205,213],[-318,-123]]){
 for(const side of [-1,1]){
  box(0,x,y+side*29,1.7,89,.52,3.4,1.14)
  box(0,x+side*44,y,1.7,.52,58,3.4,1.12)
 }
 for(let i=0;i<7;i++){
  const b=y-22+i*6
  pipe(0,vec(x-37,b,3.4),vec(x-4,b,3.4),2.74,1.79+.13*Math.cos(i))
  for(const dx of [-34,-10])box(0,x+dx,b,.74,.75,5.3,1.48,.77)
  pipe(0,vec(x-5,b,3.4),vec(x+9,b,3.4),.32,1.42)
  for(let j=0;j<5;j++){
   const a=x+11+j*6
   box(0,a,b,1.85,4.6,4.5,3.7,.47+.23*Math.cos(i*j))
   pipe(0,vec(a,b,3.7),vec(a,b,4.12),1.68,.95)
   pipe(0,vec(a,b,4.12),vec(a,b,4.16),1.47,.29)
  }
 }
 for(let k=0;k<6;k++)pipe(0,vec(x+2+k*.76,y-26,5),vec(x+2+k*.76,y+26,5),.28,1.41)
}
for(const y of [81,201]){
 box(0,61,y,4.4,39,28,8.8,1.32)
 box(0,61,y,8.9,41,30,.32,1.83)
 for(let i=0;i<17;i++)box(0,43+i*2.25,y,9.12,.13,29,.22,1.25)
 for(let i=0;i<5;i++)box(0,46+i*7.4,y-14.1,3.3,5.6,.26,6.6,.51)
}
// Project the pad geometry into a blurred contact-occlusion map.
const aoCanvas=document.createElement('canvas')
aoCanvas.width=aoCanvas.height=1024
const ctx=aoCanvas.getContext('2d')
ctx.fillStyle='white';ctx.fillRect(0,0,1024,1024)
ctx.fillStyle='#444';const ground=groups[0].p
for(let i=0;i<ground.length;i+=9){
 if(ground[i+2]>35||Math.abs(ground[i]+160)>380||Math.abs(ground[i+1])>370)continue
 ctx.beginPath()
 for(let j=i;j<i+9;j+=3)ctx.lineTo(512+(ground[j]+160)*1.4,512-ground[j+1]*1.4)
 ctx.fill()
}
ctx.filter='blur(3px)';ctx.drawImage(aoCanvas,0,0)
ctx.globalAlpha=.34;ctx.filter='blur(8px)';ctx.drawImage(aoCanvas,3,3)
const contact=new T.CanvasTexture(aoCanvas)
for(const s of [-1,1]){
 for(let j=0;j<10;j++){
  for(const x of [-24+s*4.14,-24+s*5.86]){
   for(const k of [0,1]){
    const y=k?5:-5,z=14*j+7*k
    pipe(0,vec(x,y,z),vec(x,-y,z+7),.125,.68)
    pipe(0,vec(x,y,z+1.35),vec(x,-y,z+8.35),.041,1.34)
   }
  }
  box(0,-24+s*5,5.7,14*j+7,2.1,1.7,.22,.89)
  box(0,-24+s*5,-5.7,14*j,2.1,1.7,.22,.89)
 }
 for(let j=0;j<9;j++){
  const x=-32+2*j
  box(0,x,7.98*s,138.75,.32,.36,.64,.54)
  box(0,x,8.1*s,144.79,.42,.25,.19,.47)
 }
 for(const z of [139.1,144.83])box(0,-24,s*8.17,z,16,.23,.18,.58)
 for(const x of [-31,-17])box(0,x,s*7,4.2,3.45,3.45,8.4,1.15)
 for(let j=0;j<7;j++){
  if(s===1)break;const y=44+36*j
  for(const x of [78,144]){
   for(let k=0;k<4;k++){
    const yy=y+k*4.6
    pipe(0,vec(x,yy,2.8),vec(x+18,yy,2.8),2.08,1.76)
    for(const a of [2,8,16]){
     pipe(0,vec(x+a,yy,2.8),vec(x+a+.21,yy,2.8),2.14,.86)
     box(0,x+a,yy,.68,.57,3.1,1.34,.67)
    }
    for(const a of [0,18])pipe(0,vec(x+a,yy-2.2,.5),vec(x+a,yy,2.8),.23,1.12)
   }
  }
  if(s===1)break
 }
}
// Leeward details measured by eye against the 9 m cylinder in the rollout and recovery views.
for(const sign of [-1,1]){
 const A=sign*2.73
 const anchor=polar(A,4.55,0)
 // Fairings terminate in angled covers above the skirt.
 pipe(1,polar(A,4.48,3.9),polar(A,4.48,9),.34,1,3)
 for(let i=0;i<4;i++){
  const h=4.6+1.48*i
  box(1,anchor.x,anchor.y,h,.63,.63,.085,1.1,0,A)
 }
 for(const h of [1.1,4.94,8.66,12.7]){
  box(1,-.67,sign*4.51,h,1.12,.29,.14,.75)
  box(1,-.84,sign*4.59,h,.19,.36,.27,1.23)
 }
 // Four bent service lines at each aft hinge.
 for(const h of [2.2,6.5]){
  for(let j=0;j<4;j++){
   const y=sign*(4.2-.053*j),z=h+j*.14,x=-1.23-.21*j
   const path=[vec(-.44,sign*4.58,z),vec(x+.21,y,z),vec(x,y,z+.21),vec(x,y,z+1.12),vec(x+.21,y,z+1.33),vec(-.44,sign*4.58,z+1.33)]
   for(let i=1;i<path.length;i++)pipe(1,path[i-1],path[i],.049,1,3)
  }
 }
 // Forward hinge actuators, attachment bosses, latch and guide surfaces.
 for(const z of [42.4,44.55,46.7]){
  const y=sign*(3.85-(z-42)*.17)
  pipe(1,vec(-2.24,y-.42*sign,z),vec(-1.69,y+.42*sign,z+.18),.105,.54)
  box(1,-1.8,y,z,.25,.54,.26,.58)
 }
 for(const z of [1.7,3.3,7.15,8.5]){
  for(let j=0;j<3;j++)pipe(1,vec(-.35,sign*(5.01+j*.45),z),vec(-.18,sign*(5.01+j*.45),z),.085,.48)
 }
 for(const z of [3.8,4.4]){
  const a=sign*3.018,b=polar(a,4.51,z)
  box(1,b.x,b.y,z,.12,.78,.58,.69,0,a)
  pipe(1,polar(a,4.56,z),polar(a,4.64,z),.216,1.67)
  pipe(1,polar(a,4.63,z),polar(a,4.66,z),.146,.32)
 }
}
for(let j=0;j<6;j++){
 const a=j*Math.PI/3,r=j%2?2.94:1.14,R=j%2?1.32:.7
 const hub=polar(a,r,0)
 for(let k=0;k<48;k++){
  const b=k*Math.PI/24
  pipe(1,hub.clone().add(polar(b,R,.05)),hub.clone().add(polar(b,R-(R-.35)*.6,1.54)),.016,.71)
 }
}

// A tapered ogive above the shoulder, with the same transform on flap roots.
const hull=groups[1]
for(let j=0;j<hull.p.length;j+=3){
 const f=T.MathUtils.smoothstep(hull.p[j+2],39,52)
 // Keep the panel tips broad while tapering the nose.
 const span=Math.abs(hull.p[j+1])
 const flap=T.MathUtils.smoothstep(span,3.94,5.9)*T.MathUtils.smoothstep(hull.p[j+2],41.2,42.)
 hull.p[j]*=1-.24*f
 hull.p[j+1]*=1-.24*f+flap*(.24*f+.092)
}
const loader=new T.TextureLoader()
const [sky,satellite,coastPhoto,localPhoto]=await Promise.all(['sky.jpg','boca-20260823.jpg','boca-3m.jpg','boca-1m.jpg'].map(name=>loader.loadAsync(assets[name]||name)))
for(const photo of [satellite,coastPhoto,localPhoto])photo.anisotropy=4
sky.wrapS=T.RepeatWrapping
// Fit diffuse sky irradiance on the six axial directions. Weight texels by
// solid angle and incident cosine, accumulating in linear light.
function sampleSky(image){
 const canvas=document.createElement('canvas')
 canvas.width=96;canvas.height=24
 const c=canvas.getContext('2d')
 c.drawImage(image,0,0,96,24)
 const pixels=c.getImageData(0,0,96,24).data
 const axes=Array.from({length:6},()=>vec())
 const sun=vec(),zenith=vec()
 for(let y=0;y<24;y++)for(let x=0;x<96;x++){
  const a=(.5-(x+.5)/96)*Math.PI*2,b=(23.5-y)*Math.PI/48
  const d=polar(a,Math.sin(b),Math.cos(b))
  const i=4*(y*96+x)
  // Average the ring just outside the pinched part of the panorama.
  if(y===20)zenith.addScaledVector(vec(pixels[i],pixels[i+1],pixels[i+2]),1/(96*255))
  const rgb=vec(...Array.from(pixels.subarray(i,i+3),v=>(v/255)**2.2))
  const area=Math.sin(b)*Math.PI/2304
  for(let j=0;j<6;j++)axes[j].addScaledVector(rgb,area*Math.max(0,d.getComponent(j%3)*(j<3?1:-1)))
  sun.addScaledVector(d,area*Math.pow(rgb.length()*.577,8))
 }
 const scale=.52/Math.max(.05,axes[2].y)
 for(const face of axes)face.multiplyScalar(scale)
 return {axes,sun:sun.normalize(),zenith}
}
const daylight=sampleSky(sky.image)
// Ink masks wrap with the cylinder. Red stores the X and green the serial.
const ink=document.createElement('canvas')
ink.width=1024;ink.height=512
const pen=ink.getContext('2d')
pen.fillStyle='#000';pen.fillRect(0,0,1024,512)
pen.fillStyle='#f00'
pen.fill(new Path2D('M 35 29 L 230 29 L 517 226 L 325 226 Z M 21 226 Q 430 4 1000 9 Q 516 42 186 226 Z'))
pen.textAlign='center';pen.fillStyle='#0f0'
pen.font='bold 54px Arial, sans-serif'
pen.letterSpacing='6px'
pen.fillText("DON’T PANIC",512,316,490)
pen.font='900 206px Arial, sans-serif'
pen.fillText('S42',512,490,481)
const markings=new T.CanvasTexture(ink)
markings.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())

const pixels=new Uint8Array(512*512)
let seed=4242
for(let i=0;i<pixels.length;i++){seed=(Math.imul(1664525,seed)+1013904223)>>>0;pixels[i]=seed>>>24}
const noise=new T.DataTexture(pixels,512,512,T.RedFormat)
noise.wrapS=noise.wrapT=T.RepeatWrapping
noise.generateMipmaps=true;noise.minFilter=T.LinearMipmapLinearFilter;noise.magFilter=T.LinearFilter;noise.needsUpdate=true
const lightCam=new T.OrthographicCamera(-105,105,105,-105,1,480)
lightCam.up.set(0,0,1);lightCam.position.copy(daylight.sun).multiplyScalar(273).add(vec(-10,0,100));lightCam.lookAt(-10,0,100);lightCam.updateMatrixWorld()
const mapSize=output?4096:innerWidth<680?1024:1536
const shadow=new T.WebGLRenderTarget(mapSize,mapSize,{depthTexture:new T.DepthTexture(mapSize,mapSize)})
const depthPass=new T.MeshDepthMaterial({side:T.DoubleSide})
const reflection=new T.WebGLCubeRenderTarget(output?256:128,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
const capture=new T.CubeCamera(.3,26000,reflection)
let probeFrame=-1,fastWindows=0
const uniforms={satellite:{value:satellite},coastPhoto:{value:coastPhoto},localPhoto:{value:localPhoto},yardMap:{value:null},yardFade:{value:0},skyBasis:{value:daylight.axes},bright:{value:daylight.sun},inkMap:{value:markings},probe:{value:null},padAO:{value:contact},dome:{value:sky},noiseTex:{value:noise},clock:{value:0},flare:{value:0},fire:{value:0},jetAxis:{value:vec()},engine:{value:vec()},shadowTex:{value:shadow.depthTexture},sunMatrix:{value:new T.Matrix4().multiplyMatrices(lightCam.projectionMatrix,lightCam.matrixWorldInverse)}}
const common=`
uniform samplerCube probe;
uniform sampler2D yardMap;
uniform float yardFade;

uniform sampler2D inkMap;
const vec3 zenith=vec3(${daylight.zenith.toArray().join(',')});
uniform vec3 skyBasis[6],bright;
vec3 diffuseSky(vec3 normalDir){
 vec3 w=normalDir*normalDir;
 vec3 skyMix=w.x*(normalDir.x>0.?skyBasis[0]:skyBasis[3])
            +w.y*(normalDir.y>0.?skyBasis[1]:skyBasis[4])
            +w.z*(normalDir.z>0.?skyBasis[2]:skyBasis[5]);
 return skyMix+vec3(.152,.139,.124)*(.5-.5*normalDir.z);
}
uniform sampler2D padAO,dome,noiseTex,shadowTex;
uniform mat4 sunMatrix;
uniform float clock,fire,flare;
uniform vec3 engine,jetAxis;
const vec3 haze=vec3(.689,.735,.764);
float noise2d(vec2 p){
 vec2 a=fract(p);
 return texture2D(noiseTex,(floor(p)+a*a*(3.-2.*a)+.5)/512.).r;
}
float fb(vec2 p){
 float w=.52,v=0.;
 for(int i=0;i<5;i++){v+=w*noise2d(p);p=mat2(1.62,-1.23,1.23,1.62)*p;w*=.5;}
 return v;
}
float cloudLight(vec2 pos){
 return .77+.39*smoothstep(.24,.75,fb(pos*.00079+vec2(.009*clock,2.4)));
}
vec3 skyColor(vec3 d,float rough){
 vec2 uv=vec2(.5-atan(d.y,d.x)*.159155+clock*.00039,acos(clamp(d.z,0.,1.))*.63662);
 // Explicit mip avoids a blurred stripe where longitude wraps from 1 to 0.
 vec3 c=textureLod(dome,uv,rough).rgb;
 // Longitude is undefined directly overhead. Fade to one shared pole color.
 c=mix(zenith,c,smoothstep(.09,.22,uv.y));
 return mix(haze,clamp((c-.56)*1.42+.56,.08,1.),smoothstep(0.,.18,d.z));
}
float visibility(vec3 point){
 vec3 q=(sunMatrix*vec4(point,1.)).xyz*.5+.5;
 float edge=max(max(abs(q.x-.5),abs(q.y-.5)),abs(q.z-.5));
 if(edge>.5)return 1.;
 float hits=0.;
 for(int i=0;i<9;i++){
  vec2 off=(vec2(i%3,i/3)-1.)*1.7/vec2(textureSize(shadowTex,0));
  hits+=step(texture2D(shadowTex,q.xy+off).r+.00029,q.z);
 }
 return 1.-.026*hits*(1.-smoothstep(.43,.5,edge));
}
`
const material=new T.ShaderMaterial({uniforms,side:T.DoubleSide,vertexShader:`
attribute vec2 kind;varying vec2 k;varying vec3 p,n,w,axisZ;
void main(){p=position;k=kind;axisZ=modelMatrix[2].xyz;n=mat3(modelMatrix)*normal;w=(modelMatrix*vec4(p,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
fragmentShader:common+`
varying vec2 k;varying vec3 p,n,w,axisZ;
void main(){
 vec3 N=normalize(n),V=normalize(cameraPosition-w);
 float a=atan(p.y,p.x),m=floor(k.x+.5),z=p.z;
 vec3 diffuse=sqrt(max(vec3(.001),diffuseSky(N)));
 float l=.86*diffuse.g+.19*max(0.,dot(N,bright));
 if(m==0.){
  float streak=fb(vec2((w.x+w.y)*2.5,w.z*.17));
  l*=.83+.29*streak+.08*noise2d(w.xy*4.+w.z);
  if(w.z<4.)l*=.66+.34*smoothstep(0.,4.,w.z);
  if(w.z>138.&&abs(N.z)<.1)l*=.92+.12*sin((w.x+w.y)*18.);
 }
 vec2 uv=vec2(a*4.5,z);
 float grain=noise2d(uv*26.),lines=noise2d(uv*vec2(3.,.13)),burn=1.-smoothstep(0.,20.,z);
 vec3 c=vec3(.478,.482,.488)*mix(vec3(1.),diffuse/diffuse.g,.69)*k.y*l*(.83+.27*noise2d(p.xy*.8+p.z*.17)+.066*grain);
 float rim=pow(clamp(1.-abs(dot(N,V)),0.,1.),3.);
 if(m==1.||m==3.){
  float row=z/1.82,ring=abs(fract(row)-.5);
  float band=noise2d(vec2(floor(row),.3));
  float streak=fb(vec2(uv.x*2.,z*.18));
  float crease=sin(row*6.283)*.015+.012*(grain-.5)+.055*(streak-.49);
  vec3 tangent=cross(axisZ,N);
  vec3 ripple=N+tangent*(.047*(lines-.5)+.007*sin(a*83.))+axisZ*crease;
  vec3 R=reflect(-V,normalize(ripple));
  // Integrate a wider lobe along the rolling direction of the steel.
  float grit=.27*burn+.15*streak;
  float lod=1.18+grit*3.9;
  vec3 env=textureLod(probe,R,lod).rgb;
  vec3 wide=textureLod(probe,R+axisZ*.087,lod+1.7).rgb;
  vec3 low=textureLod(probe,R-axisZ*.087,lod+1.7).rgb;
  vec3 steel=sqrt(mix(env*env,.5*(wide*wide+low*low),.38+grit));
  float hot=pow(max(0.,dot(R,bright)),18.);
  float oxide=.7*streak+.26*lines+.13*band;
  float phase=oxide*12.+2.5*abs(dot(N,V))+z*.09;
  vec3 temper=vec3(cos(phase),.36*cos(phase+.65),-cos(phase+.19));
  temper*=.41+.55*burn+.29*step(4.62,abs(p.y));
  c=steel*(vec3(.975,.963,.942)+.093*temper)*(.83+.12*band+.25*streak)+.082*hot+.069*rim+.019*(grain-.5);
  // Broad cloud highlights and grazing reflection on brushed steel.
  float fresnel=pow(1.-clamp(abs(dot(N,V)),0.,1.),5.);
  c=mix(c,steel*(.97+.14*hot),.44*fresnel);
  c+=vec3(1.,.958,.91)*(.095*hot+.054*pow(max(0.,dot(R,bright)),76.));
  c+=.027*temper*(.37+burn);
  c*=1.-.55*burn*(.47+.56*streak+.28*lines);
  c=mix(c,diffuse*.86,.101+.078*burn);
  float heat=fb(uv*vec2(1.9,.092)+.15*grain);
  c*=1.-.25*burn*smoothstep(.24,.66,heat);
  c+=vec3(.065,.043,.015)*smoothstep(.57,.75,heat)*smoothstep(26.,38.,z);
  // Local discoloration around the weld bead and fine rolling marks.
  float delta=.5-ring;
  float resolved=1.-smoothstep(.014,.12,fwidth(row));
  float anneal=exp(-delta*22.)*(.44+.56*lines);
  c+=anneal*vec3(.047,.015,-.039)*resolved;
  c+=.035*(noise2d(uv*vec2(.9,93.))-.5)*resolved;
  c*=1.-.103*smoothstep(.51,.73,heat)*smoothstep(33.,46.,z);
  float weld=1.-smoothstep(.005,.021+fwidth(row)*.3,.5-ring);
  c*=1.-.24*weld+.09*exp(-abs(ring-.47)*94.);
  float rivet=length(vec2(fract(uv.x*6.)-.5,(ring-.438)*9.));
  if(rivet<.086&&fwidth(uv.x)<.11)c*=.66;
  if(m==1.){
   float seam=abs(fract((uv.x+band*3.)/7.06858)-.5);
   if(seam<.002)c*=.76;
   if(abs(uv.x)>13.1&&z>32.&&z<36.){
    vec2 port=vec2(abs(uv.x)-13.52,z-34.22);
    if(length(port)<.28)c*=length(port)<.22?.23:1.34;
   }
   if(length(vec2(abs(uv.x)-11.82,z-33.54))<.295||(abs(abs(uv.x)-11.35)<.4&&abs(z-41.)<.44))c*=.14;
  }
 }
 if(m==2.||(m==1.&&(abs(a)<1.32+.045*floor(max(z-36.,0.)*.6)||z>51.35))){
  vec2 q=uv*4.35,period=vec2(1.,1.73205);
  vec2 A=fract(q/period+.5)*period-.5*period,B=fract(q/period)*period-.5*period;
  vec2 delta=dot(A,A)<dot(B,B)?A:B;
  float edge=max(abs(delta.x),dot(abs(delta),vec2(.5,.866025)));
  float aa=min(.26,length(fwidth(q))*.25);
  float seam=smoothstep(.46-aa,.499+aa,edge);
  float tile=noise2d(floor((q-delta)*2.+.5));
  float ash=fb(uv*vec2(.69,2.7)+.28*lines);
  float glazing=smoothstep(.51,.76,ash)*smoothstep(33.,50.,z);
  c=vec3(.048,.059,.064)*(.49+.74*l+.32*tile-.4*seam)+.012*grain+.019*lines+.017*burn+.049*rim;
  c+=vec3(.17,.19,.22)*glazing*(.25+rim+tile*.5);
  if(m==2.&&abs(p.y)>4.5)c*=.85+.16*noise2d(p.yz*3.);
 }
 // The eye can get within two metres of the tip. Use a local polar cap
 // projection to avoid pinching the cylindrical texture into radial streaks.
 if(m==1.&&z>51.35&&distance(cameraPosition,w)<5.){
  vec2 cap=p.xy*(1.+.43*length(p.xy));
  float soot=fb(cap*3.8);
  float pores=noise2d(cap*172.);
  float polish=pow(max(0.,1.-abs(dot(V,N))),2.);
  vec3 ceramic=vec3(.071,.083,.092)*(.48+.67*l+.6*soot)+.024*(pores-.5);
  ceramic+=vec3(.085,.102,.126)*polish*(.5+soot);
  c=mix(c,ceramic,1.-smoothstep(3.,5.,distance(cameraPosition,w)));
 }
 // Resolve a single unbroken coordinate across the leeward meridian.
 float x=atan(-p.y,-p.x)*4.5;
 float datum=abs(x);
 if(m==1.){
  // Obround payload door, perimeter fasteners, stiffener belts and skirt stringers.
  vec2 q=abs(vec2(x,z-35.2))-vec2(3.28,.52);
  float hatch=length(max(q,0.))-.48;
  float aa=max(.004,.45*fwidth(x));
  c*=1.-.49*(1.-smoothstep(.014,.02+aa,abs(hatch)));
  c+=.058*exp(-abs(hatch-.065)*57.);
  if(abs(hatch-.14)<.075&&length(fract(vec2(x,z)*8.)-.5)<.135)c*=.48;
  float edgeOcclusion=exp(-abs(datum-1.85)*6.)*smoothstep(1.,2.,z)*(1.-smoothstep(34.,35.,z));
  c*=1.-.24*edgeOcclusion;
  float belt=min(abs(z-5.35),abs(z-31.36));
  float rib=abs(fract(x*9.5)-.5);
  float detail=1.-smoothstep(.05,.18,fwidth(x));
  if(belt<.43)c*=.74+.19*detail*sin(x*59.69)+.16*smoothstep(.37,.43,belt);
  if(z<4.9)c*=.93+.082*detail*cos(71.*x)-.15*step(.455,rib)*detail;
  if(z<.12)c*=.52;
  if(abs(z-49.07)<.53)c*=.27;
  // Rectangular black protection at the catch rails and the lower hinges.
  float border=6.56-.51*smoothstep(37.5,38.5,z)-1.14*smoothstep(38.5,39.7,z);
  if((datum>border&&z>32.&&z<42.)||(datum>5.08+max(0.,7.5-z)*.43&&z<14.&&z>6.4)){
   c=vec3(.078,.088,.099)*(.9+.23*noise2d(floor(vec2(x,z)*2.7)))+.055*rim;
   if(max(abs(fract(x*2.7)-.5),abs(fract(z*2.7)-.5))>.484)c*=.72;
  }
  float scuff=smoothstep(23.5,24.12,clock)*smoothstep(35.3,38.8,z)*(1.-smoothstep(38.8,39.,z));
  c+=vec3(.28,.24,.19)*scuff*exp(-abs(datum-7.04)*6.)*lines;
  // Black forward X, pale skirt X, and rotated S42 stencil.
  vec2 upper=vec2(x/2.07,(z-41.33)/.63)+.5;
  vec2 lower=vec2(x/1.32,(z-.77)/.44)+.5;
  vec2 serial=vec2((z-37.05)/1.52,-(x-5.82)/.79)+.5;
  float dark=texture2D(inkMap,vec2(upper.x,.5+.5*upper.y)).r;
  float white=texture2D(inkMap,vec2(lower.x,.5+.5*lower.y)).r;
  float id=texture2D(inkMap,vec2(.25+.5*serial.x,.5*serial.y)).g;
  if(max(abs(upper.x-.5),abs(upper.y-.5))<.5)c=mix(c,vec3(.034,.038,.042),dark);
  if(max(abs(lower.x-.5),abs(lower.y-.5))<.5)c=mix(c,vec3(.81,.82,.8),white*.9);
  if(max(abs(serial.x-.5),abs(serial.y-.5))<.5)c=mix(c,vec3(.91,.918,.92),id);
 }
 if(m==3.&&abs(p.y)>4.6&&p.x<0.){
  vec2 panel=abs(fract(vec2(p.y*.74,z*.88))-.5);
  c*=.92+.06*sin(p.y*9.)-.29*smoothstep(.47,.5,max(panel.x,panel.y));
 }

 if(m==0.&&w.z<10.&&abs(N.z)<.2){
  vec2 facade=vec2(abs(N.x)>.6?w.y:w.x,w.z);
  c*=.93+.11*sin(facade.x*17.);
  if(abs(fract(facade.x*.24)-.5)<.27&&abs(facade.y-1.98)<.46)c*=.48;
 }
 if(m==0.&&w.z>10.){
  float shaft=1.-smoothstep(5.,8.5,max(abs(w.x+24.),abs(w.y)));
  c*=1.-.43*shaft;
  float grime=fb(vec2((w.x+w.y)*1.8,w.z*.19));
  c*=.79+.37*grime;
  if(w.z>138.&&abs(N.z)<.15)c*=1.29;
  if(w.x> -16.&&w.x<15.&&w.z>104.)c*=.64;
 }
 if(m==0.&&abs(z-126.875)<.015&&abs(N.z)>.9&&abs(p.y)>5.3&&abs(p.y)<7.1){
  vec2 grid=abs(fract(p.xy*vec2(11.,24.))-.5);
  float fade=1.-smoothstep(.2,1.,length(fwidth(p.xy)*18.));
  c*=mix(.74,.44+.59*smoothstep(.31,.42,max(grid.x,grid.y)),fade);
  if(abs(abs(p.y)-6.89)<.046)c=vec3(.61,.48,.23);
 }
 float shade=visibility(w+N*.08);
 float cloud=cloudLight(w.xy-w.z*bright.xy);
 if(m==0.&&w.z>5.){
  vec2 sheet=vec2(w.x+w.y,w.z);
  float closeup=1.-smoothstep(.016,.23,length(fwidth(sheet)));
  float wash=fb(sheet*vec2(6.,.34));
  c*=1.+closeup*(.22*(wash-.5)+.046*(noise2d(sheet*29.)-.5));
  c+=vec3(.047,.013,-.014)*closeup*smoothstep(.61,.78,wash);
  float edgeLight=pow(max(0.,dot(reflect(-V,N),bright)),16.);
  c+=vec3(1.,.96,.9)*.075*edgeLight;
  c*=.89+.11*smoothstep(-.52,.3,N.z);
 }
 if(m==1.||m==3.)c*=.96+.08*cloud;

 c*=mix(vec3(.94,.97,1.),vec3(1.06,1.04,1.),smoothstep(.79,1.13,cloud));
 c*=mix(vec3(.87,.925,1.),vec3(1.),shade)*shade;
 // Distributed light from the first hot metres of the expanding exhaust.
 vec3 lightVector=engine-jetAxis*3.-w;
 float facing=max(dot(normalize(lightVector),N),0.);
 float bounce=fire*(.22+flare*.45)/(1.+.016*dot(lightVector,lightVector));
 c+=vec3(1.,.59,.36)*bounce*(.21+.79*facing);

 c+=fire*(1.+flare*1.25)*vec3(1.,.46,.28)*exp(-distance(w,engine)*.118)*(.15+.85*max(0.,dot(N,normalize(engine-w))));
 if(m==5.)c=mix(vec3(.045),vec3(1.,.94,.91),fire);
 if(m==7.||m==8.){
  float clump=.59*fb(w.xy*.037)+.41*fb(w.xy*.18);
  c=mix(vec3(.132,.157,.119),vec3(.47,.426,.342),m==7.?smoothstep(.45,.71,clump):.035);
  c*=k.y*(.69+.35*clump+.13*N.z);
 }
 if(m==6.)c=vec3(1.,.87,.6);
 gl_FragColor=vec4(mix(c,haze,1.-exp(-length(w-cameraPosition)*.00041)),1.);
}`})
// Separate low yard hardware from towers, terrain and the moving assembly.
// One orthographic pass resolves it into a mip chain for the high descent.
const yard={p:[],n:[],m:[]},fixed={p:[],n:[],m:[]}
for(let i=0;i<ground.length;i+=9){
 let low=true
 for(let j=i;j<i+9;j+=3){
  if(ground[j+2]>10||Math.abs(ground[j]+160)>360||Math.abs(ground[j+1])>330||
     (Math.abs(ground[j])<52&&Math.abs(ground[j+1])<48))low=false
 }
 const g=low?yard:fixed
 for(let j=i;j<i+9;j++){g.p.push(ground[j]);g.n.push(groups[0].n[j])}
 for(let j=i*2/3;j<i*2/3+6;j++)g.m.push(groups[0].m[j])
}
groups[0]=fixed
groups.push(yard)
const objects=groups.map((g,i)=>{const geo=new T.BufferGeometry();for(let [name,arr,size] of [['position',g.p,3],['normal',g.n,3],['kind',g.m,2]])geo.setAttribute(name,new T.Float32BufferAttribute(arr,size));let obj=new T.Mesh(geo,material),pivot=new T.Group();if(i===1)obj.position.z=-25;if(i===2||i===3)obj.position.set(16,i===2?-5:5,0);pivot.add(obj);scene.add(pivot);return pivot})
const yardMesh=objects[4].children[0]
const atlasSize=innerWidth<700&&!output?1024:2048
const atlas=new T.WebGLRenderTarget(atlasSize,atlasSize,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
const top=new T.OrthographicCamera(-368,368,368,-368,1,100)
top.position.set(-160,0,60)
const bake=new T.Scene()
const roofShader=new T.ShaderMaterial({
 side:T.DoubleSide,
 vertexShader:`attribute vec2 kind;varying float tone;
 void main(){
 tone=kind.y*(.195+.164*max(normal.z,0.)+.046*normal.x);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`,
 fragmentShader:`varying float tone;
 void main(){gl_FragColor=vec4(vec3(.976,1.,1.035)*tone,1.);}`
})
bake.add(new T.Mesh(yardMesh.geometry,roofShader))
renderer.setRenderTarget(atlas)
renderer.setClearColor(0,0);renderer.render(bake,top)
renderer.setRenderTarget(null);renderer.setClearColor(0,1)
roofShader.dispose()
uniforms.yardMap.value=atlas.texture
// Compress parallax as small fittings merge into their filtered plan view.
const yardMaterial=new T.ShaderMaterial({uniforms,side:T.DoubleSide,
 vertexShader:material.vertexShader.replace('void main(){','uniform float yardFade;void main(){').replace('p=position;', 'p=position;p.z*=1.-yardFade;'),
 fragmentShader:material.fragmentShader.replace('float shade=visibility',`
 vec2 yardUV=.5+(w.xy+vec2(160.,0.))/736.;
 vec4 roof=texture2D(yardMap,yardUV);
 c=mix(c,roof.rgb/max(.001,roof.a),yardFade);
 float shade=visibility`)
})
yardMesh.material=yardMaterial
const env=new T.Mesh(new T.SphereGeometry(14500,48,32),new T.ShaderMaterial({uniforms,side:T.BackSide,vertexShader:`
varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}`,fragmentShader:common+`
uniform sampler2D satellite,coastPhoto,localPhoto;
float coverage(vec2 uv){
 vec2 a=abs(uv-.5);
 return 1.-smoothstep(.36,.49,max(a.x,a.y));
}
varying vec3 dir;
void main(){
 vec3 d=normalize(dir),c;
 if(d.z>0.){
  vec2 uv=d.xy*max(1.05,2.85-cameraPosition.z*.00166)/(d.z+.11)+vec2(clock*.019,4.)+cameraPosition.xy*.0013;
  float airy=fb(uv);
  float opening=pow(max(0.,dot(d,bright)),14.);
  c=skyColor(d,0.)+vec3(.119,.105,.083)*opening*(1.35-airy)+smoothstep(0.,.24,d.z)*(.29*(airy-.49)+.11*(fb(uv*2.4+airy*2.)-.5));
 }else{
  float depth=max(0.,cameraPosition.z)/max(-d.z,.0001);
  vec2 p=cameraPosition.xy+depth*d.xy;
  // UTM 14N. Subtract (684660,2876635) on the CPU side to preserve precision.
  vec2 farUV=.5+(p+vec2(190.,-35.))/30720.;
  vec2 midUV=.5+(p+vec2(188.,-37.))/6144.;
  vec2 nearUV=.5+(p+vec2(-140.,85.))/2048.;
  vec3 wide=texture2D(satellite,farUV).rgb;
  vec3 aerial=mix(texture2D(coastPhoto,midUV).rgb,texture2D(localPhoto,nearUV).rgb,coverage(nearUV));
  float macro=fb(p*.0011),grain=fb(p*.13),fine=noise2d(p*.95);
  float pixel=max(.001,length(fwidth(p)));
  float detail=1.-smoothstep(.23,2.6,pixel);
  wide=mix(wide,vec3(dot(wide,vec3(.28,.6,.12))),.35)*.8+.047;
  c=mix(wide,aerial*.88,coverage(midUV));
  float canopy=1.-smoothstep(.35,.72,c.g);
  c*=mix(vec3(.89,.91,.92),vec3(.76,.88,.78),canopy);
  float offshore=p.x+.092*p.y-432.;
  float ocean=smoothstep(-14.,55.,offshore);
  float glint=pow(max(0.,1.+d.z),3.);
  float ripple=fb(p*vec2(.09,.48)+vec2(.035,-.34)*clock);
  vec3 reflected=skyColor(vec3(d.xy,-d.z),3.5);
  vec3 gulf=mix(vec3(.226,.33,.355),reflected,.22+.37*glint);
  gulf+=.115*(ripple-.5)+.055*(macro-.5);
  float wash=offshore+6.*(macro-.5)+1.6*(grain-.5);
  float foam=pow(.5+.5*sin(.37*wash+.7*clock+2.*ripple),5.);
  gulf+=.32*foam*smoothstep(0.,19.,wash)*(1.-smoothstep(22.,86.,wash));
  gulf+=.12*(1.-smoothstep(0.,110.,abs(offshore)))*grain;
  c=mix(c,gulf,ocean*.88);
  c*=1.+.085*(grain-.5)*detail;
  c=mix(haze,c,coverage(farUV));
  float boundary=max(abs(p.x+160.)-360.,abs(p.y)-330.);
  vec3 marsh=c;
  if(boundary<14.){
   
   vec2 slab=abs(fract(p/vec2(7.8,11.4))-.5);
   float joint=max(slab.x,slab.y);
   float wear=fb(p*.033);
   c=vec3(.49,.476,.454)*(.59+.51*wear+.22*grain+.13*fine-.13*detail*smoothstep(.477,.5,joint));
   c=mix(c,marsh,.21);
   float road=min(min(abs(p.y+68.),abs(p.x+76.)),min(abs(p.y-132.),abs(p.x-74.-12.*sin(p.y*.015))));
   float aa=clamp(pixel*.39,.04,2.7);
   c*=mix(.49+.14*grain,1.,smoothstep(6.6-aa,6.6+aa,road));
   float paint=.16/max(.16,aa);
   c+=.24*paint*(1.-smoothstep(.09,.16+aa,abs(road-5.8)));
   float dash=smoothstep(-.12,.12,.29-abs(fract((p.x+p.y)*.09)-.5));
   c+=vec3(.39,.3,.16)*paint*dash*(1.-smoothstep(.09,.16+aa,road));
   // Concrete repairs, apron striping, rubber and radial exhaust staining.
   float pad=length(p-vec2(1.,0.));
   float runoff=fb(vec2(p.x*.15,p.y*.022));
   c*=.964+.061*noise2d(floor(p/vec2(7.8,11.4)))+.14*(runoff-.5);
   float patched=fb(p*.012+vec2(9.,14.));
   c=mix(c,c*vec3(.78,.79,.81),smoothstep(.49,.68,patched)*.74);
   float edge=abs(boundary+14.+4.*grain);
   if(edge<8.)c*=.69+.28*grain;
   // Service spurs, shoulders and a drainage strip between the vessel rows.
   float spur=min(abs(p.x-119.),abs(p.x+258.));
   if(p.y> -304.&&p.y<305.)c*=mix(.63+.12*grain,1.,smoothstep(5.-aa,5.+aa,spur));
   if(p.y>6.&&p.y<282.)c*=mix(.53,1.,smoothstep(1.4-aa,1.4+aa,abs(p.x-111.)));
   if(p.y< -268.&&p.y> -296.&&p.x<140.)c*=.84;
   float track=abs(length((p-vec2(-146.,-113.))*vec2(.66,1.))-38.);
   c*=1.-.14*(1.-smoothstep(.25,1.2,abs(track-1.3)))*grain;
   c*=1.-(.55+.31*grain)*(1.-smoothstep(7.,39.+12.*wear,pad));
   c=mix(c,vec3(.76,.68,.49),.64*paint*(1.-smoothstep(.07,.2+aa,min(abs(pad-31.),abs(pad-34.)))));
   if(road<5.4)c*=1.-.22*exp(-pow(abs(abs(road-3.)-1.)*2.6,2.));
   if(p.x>154.&&p.x<184.&&p.y> -265.&&p.y< -108.){
    c*=.76;
    c+=vec3(.32,.29,.18)*paint*(1.-smoothstep(.08,.2+aa,min(abs(fract((p.y+264.)/17.+.5)-.5)*17.,abs(p.x-169.))));
   }
   float ao=texture2D(padAO,.5+(p+vec2(160.,0.))*1.4/1024.).r;
   c*=visibility(vec3(p,0.))*(.43+.57*ao)*(.63+.37*smoothstep(14.,52.,length(p+vec2(23,0))));
   vec4 equipment=texture2D(yardMap,.5+(p+vec2(160.,0.))/736.);
   c=c*(1.-yardFade*equipment.a)+yardFade*equipment.rgb;
   float dust=smoothstep(18.,22.,clock)*(1.-smoothstep(24.,33.,clock));
   c=mix(c,vec3(.65,.61,.56),dust*.68*smoothstep(.27,.73,fb(p*.022-normalize(p)*(clock-16.)*.42))*(1.-smoothstep(40.,200.,length(p))));
  }
  c=mix(c,marsh,smoothstep(-55.,8.,boundary+11.*(grain-.5)));
  float light=cloudLight(p);
  float shafts=fb(p*vec2(.00031,.00072)+vec2(1.8+.006*clock,5.));
  c*=(.91+.18*macro)*light*mix(vec3(.89,.92,.96),vec3(1.12,1.08,1.02),smoothstep(.27,.68,shafts));
  c+=vec3(.075,.068,.056)*pow(max(0.,dot(d,bright)),5.)*smoothstep(450.,4200.,depth);
  c*=vec3(.989,1.,1.013);
  c=mix(c,haze,1.-exp(-.000153*depth));

 }
 gl_FragColor=vec4(c,1.);
}`}))
scene.add(env)
// Integrate density along the camera ray through a finite exhaust volume.
// Local coordinates are metres, positive depth points away from the skirt.
const plumeUniforms={...uniforms,eyeLocal:{value:vec()},extent:{value:1}}
const flame=new T.Mesh(new T.BoxGeometry(20,20,1),new T.ShaderMaterial({
 uniforms:plumeUniforms,transparent:true,depthWrite:false,
 vertexShader:`
 varying vec3 local;
 uniform float extent;
 void main(){
  local=vec3(position.xy,(.5-position.z)*extent);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`,
 fragmentShader:common+`
 uniform vec3 eyeLocal;
 uniform float extent;
 varying vec3 local;
 void main(){
  vec3 ray=normalize(local-eyeLocal);
  vec3 exitDist=(mix(vec3(-10.,-10.,0.),vec3(10.,10.,extent),step(vec3(0.),ray))-local)/(ray+1e-7);
  // Travel time down the jet moves pressure waves and flame pockets downstream.
  float travel=min(exitDist.x,min(exitDist.y,exitDist.z));
  float nearest=clamp(-dot(local.xy,ray.xy)/max(.00001,dot(ray.xy,ray.xy)),0.,travel);
  float along=clamp((local.z+nearest*ray.z)/extent,0.,1.);
  float spread=(4.+5.4*along+4.2*flare)/max(.001,length(ray.xy));
  float offset=max(0.,nearest-spread);
  travel=min(travel,nearest+spread)-offset;
  float stride=travel/20.;
  float mass=0.,core=0.,mist=0.,flames=0.;
  for(int i=0;i<20;i++){
   vec3 r=local+ray*(offset+(float(i)+.5)*stride);
   float z=r.z/extent;
   float lag=clock-r.z*.008;
   // Advect ignition overpressure and alternating bright/dark shock cells.
   float burst=exp(-pow(abs(lag-6.17)*12.,2.))+.72*exp(-pow(abs(lag-17.73)*13.,2.));
   float train=sin(lag*42.+sin(lag*16.)*.82);
   vec2 uv=vec2(r.x*.56+r.y*.39,r.z*.52-clock*32.);
   float n=noise2d(uv)+.5*noise2d(uv*2.3-r.y*.43)+.25*noise2d(uv*4.2);
   float packet=noise2d(vec2(lag*13.,4.8));
   vec2 sway=vec2(sin(lag*12.5),cos(lag*17.1))*.92+vec2(n-.87,noise2d(uv*.64+7.)-.5)*3.6;
   vec2 xy=r.xy+sway*z*(1.11+.23*flare);
   float radial=length(xy);
   float bell=min(length(xy-vec2(1.14,0.)),length(vec2(xy.x+.57,abs(xy.y)-.987)));
   // Follow the three, two and single engine portions of the landing burn.
   float two=smoothstep(15.85,16.12,lag);
   float one=smoothstep(22.87,23.12,lag);
   float pair=length(vec2(xy.x+.57,abs(xy.y)-.987));
   float last=length(xy-vec2(-.57,.987));
   bell=mix(mix(bell,pair,two),last,one);
   radial=length(xy+vec2(.57*two,-.987*one)*(1.-smoothstep(.19,.72,z)));
   float radius=mix(bell,radial,smoothstep(.025,.24,z));
   float width=mix(.54,1.44,smoothstep(0.,.17,z))+z*z*2.15;
   float cells=.5+.5*cos(r.z*(1.74-.5*z)-clock*7.5+2.15*packet+n*(1.+3.*z));
   width*=1.-(.085*two+.13*one)*smoothstep(.02,.23,z);
   width*=.84+.087*cells+.25*packet+.27*z*n+.43*burst+.048*train;
   float d=radius/width;
   float shear=noise2d(vec2(2.2*r.x-1.3*r.y,r.z*1.7-clock*83.));
   float fade=1.-smoothstep(.34,.72+.145*n+.11*shear,z);
   d+=z*.39*(shear-.5);
   float cloud=exp(-d*d)*fade*stride;
   mass+=cloud*(.41+.49*n*n)*(.67+.78*packet);
   core+=cloud*exp(-d*d*1.6)*(.81+cells*cells*.82+burst*1.5)*exp(-z*2.7);
   mist+=exp(-.24*d*d)*fade*stride*.094*n;
   float tongue=smoothstep(0.,13.,r.z);
   vec2 side=r.xy+vec2(4.9,-1.9)*tongue+sway*(.38+tongue);
   float blaze=exp(-dot(side,side)/(1.15+5.6*tongue));
   float shell=exp(-abs(d-1.21)*3.5)*exp(-z*3.8);
   flames+=stride*shell*(burst+.19*flare)*smoothstep(.59,1.3,n);
   flames+=stride*blaze*smoothstep(.22,1.19,n+.42*packet)*flare*(1.-smoothstep(8.,19.,r.z))*smoothstep(0.,3.,r.z);
  }
  vec3 tint=mix(vec3(.955,.855,.98),vec3(1.,.65,.44),smoothstep(.62,.97,along));
  vec3 color=tint+.205*(1.-exp(-core));
  float alpha=1.-exp(-fire*(mass*.56+core*1.08+mist*.29));
  float hot=1.-exp(-flames*fire*2.4);
  vec3 amber=mix(vec3(1.,.39,.085),vec3(1.,.995,.91),smoothstep(.31,.99,hot));
  color=mix(color,amber,hot/(hot+alpha*(1.-hot)+.001));
  gl_FragColor=vec4(color,alpha+hot*(1.-alpha));
 }`
}))
objects[1].add(flame)
// Diffuse residual vapour separates from the engine skirt after cutoff.
const vent=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
 uniforms,transparent:true,depthWrite:false,vertexShader:`
 varying vec2 st;
 void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:common+`
 varying vec2 st;
 void main(){
  float age=clock-23.92;
  vec2 p=st-.5;
  float density=fb(p*5.+vec2(-age*.45,age*.84));
  float falloff=1.-smoothstep(.06,.5,length(p)+.21*(density-.5));
  float opacity=falloff*smoothstep(.21,.74,density)*smoothstep(0.,.22,age)*(1.-smoothstep(.4,4.6,age));
  gl_FragColor=vec4(mix(vec3(.58,.57,.55),haze+.18,density),opacity*.72);
 }`
}))
scene.add(vent)
// Aerodynamic wisps peel off the aft flap roots during the flip and braking burn.
const wisps=[-1,1].map(sign=>{
 const mesh=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
  uniforms,transparent:true,depthWrite:false,vertexShader:vent.material.vertexShader,
  fragmentShader:common+`
  varying vec2 st;
  void main(){
   float y=st.y;
   float wave=fb(vec2(y*5.-clock*1.5,clock*.57))-.5;
   float x=st.x-.5+wave*y*.95;
   float vapor=fb(vec2(x*8.,y*6.-clock*3.)+wave*2.);
   float alpha=(1.-smoothstep(.015,.06+y*.34,abs(x)+.17*(vapor-.45)))*(1.-smoothstep(.12,1.,y));
   gl_FragColor=vec4(vec3(.77,.79,.8),alpha*vapor*.85*fire*smoothstep(6.,7.25,clock)*(1.-smoothstep(20.,22.,clock)));
  }`
 }))
 objects[1].add(mesh)
 return mesh
})

let running=false,playing=true,t=0,prev=0,mode=1,az=-1.9,el=.2,dist=81,zoom=1,id
const buttons=[...document.querySelectorAll('#view button')]
function camera(i){
 locked=false;clearNotice();hover=null
 mode=i;az=i===1?-1.9:0;el=i===1?.2:0;zoom=1;dist=81;buttons.forEach((b,j)=>b.classList.toggle('active',j===i))}
buttons.forEach((b,i)=>{
 b.title=b.textContent+' ('+(i+1)+')'
 b.setAttribute('aria-keyshortcuts',String(i+1))
 b.onclick=()=>camera(i)
})
let fingers=new Map(),pinch=0,hover=null
let locked=false,notice,filmPress=false
const status=$('#lookStatus')
function clearNotice(){
 clearTimeout(notice)
 status.classList.remove('visible')
 status.textContent=''
}
canvas.addEventListener('click',e=>{
 if(!running||mode===0||filmPress||e.pointerType==='touch'||e.pointerType==='pen')return
 locked=!locked
 hover=[e.clientX,e.clientY]
 status.textContent=locked?'View locked. Click to unlock.':'View unlocked'
 clearTimeout(notice)
 status.classList.add('visible')
 notice=setTimeout(()=>{
  status.classList.remove('visible')
  notice=setTimeout(clearNotice,400)
 },1500)
})
canvas.onpointerenter=e=>{if(e.pointerType==='mouse')hover=[e.clientX,e.clientY]}
canvas.onpointerleave=()=>{hover=null}
canvas.onpointerdown=e=>{filmPress=mode===0;canvas.setPointerCapture(e.pointerId);fingers.set(e.pointerId,[e.clientX,e.clientY]);pinch=0}
canvas.onpointerup=canvas.onpointercancel=e=>fingers.delete(e.pointerId)
const lookRate=.007*.82,zoomRate=1.18
function scale(s){s=Math.pow(s,zoomRate);if(!mode)camera(1);if(mode===1)dist=T.MathUtils.clamp(dist*s,8,900);else zoom=T.MathUtils.clamp(zoom*s,.14,1.25)}
canvas.onpointermove=e=>{
 const mouse=e.pointerType==='mouse',point=[e.clientX,e.clientY]
 const old=mouse?hover:fingers.get(e.pointerId)
 if(mouse)hover=point
 if(!old||(mouse&&locked))return
 if((mode||!mouse)&&fingers.has(e.pointerId))fingers.set(e.pointerId,point)
 if(fingers.size>1){
  const [a,b]=fingers.values(),d=Math.hypot(a[0]-b[0],a[1]-b[1])
  if(pinch&&d)scale(pinch/d)
  pinch=d
  return
 }
 // Keep the directed Film shot intact while crossing the canvas to the controls.
 if(!mode){
  const start=fingers.get(e.pointerId)
  if(mouse&&(!start||!e.buttons||Math.hypot(point[0]-start[0],point[1]-start[1])<5))return
  camera(1)
 }
 az-=(point[0]-old[0])*lookRate
 el=T.MathUtils.clamp(el+(mode===1?1:-1)*(point[1]-old[1])*lookRate,-1.5,1.5)
}
canvas.onwheel=e=>{e.preventDefault();scale(Math.exp(e.deltaY*.0015))}
function icon(selector,on,label){let b=$(selector);b.dataset.on=String(on);b.title=label+(selector==='#pause'?' (Space)':' (M)');b.setAttribute('aria-label',label)}
// Opening Controls temporarily suspends the clock without changing the user's play setting.
const guide=$('#guide')
function isPlaying(){return running&&playing&&!guide.open}
function sync(){
 const active=isPlaying()
 audio.currentTime=t
 if(active&&!audio.muted)audio.play().catch(()=>{})
 else audio.pause()
 icon('#pause',active,active?'Pause':'Play')
}
audio.muted=true;$('#mute').onclick=()=>{audio.muted=!audio.muted;icon('#mute',!audio.muted,audio.muted?'Unmute':'Mute');sync()}
$('#pause').onclick=()=>{playing=!playing;sync()};slider.oninput=()=>{t=+slider.value;sync()};$('#catchBtn').onclick=()=>{t=20;playing=true;sync()}
$('#pause').setAttribute('aria-keyshortcuts','Space')
$('#mute').setAttribute('aria-keyshortcuts','M')
$('#mute').title='Unmute (M)'
$('#catchBtn').setAttribute('aria-keyshortcuts','C')
$('#catchBtn').title='Catch (C)'
slider.title='Skip ±5 seconds (← / →) · Restart (R)'
slider.setAttribute('aria-keyshortcuts','ArrowLeft ArrowRight R')
window.addEventListener('keydown',e=>{
 if(!running||$('#guide').open||e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return
 const key=e.key.toLowerCase()
 const actions={' ':'#pause',m:'#mute',c:'#catchBtn'}
 if(key==='arrowleft'||key==='arrowright'){
  t=T.MathUtils.clamp(t+(key==='arrowleft'?-5:5),0,32.99)
  sync()
 }else if(/^[1-4]$/.test(key))camera(Number(key)-1)
 else if(key==='r'){t=0;playing=true;sync()}
 else if(Object.hasOwn(actions,key)){if(!e.repeat)$(actions[key]).click()}
 else return
 e.preventDefault()
})
// Deterministic band-limited gusts. Sampling by mission time keeps pause and seek exact.
function gust(t,seed){
 const j=Math.floor(t),f=t-j
 const tap=x=>2*((Math.sin(x*37.73+seed)*17347.63%1+1)%1)-1
 return T.MathUtils.lerp(tap(j),tap(j+1),f*f*(3-2*f))
}
function attitude(time,pitch,center,ship){
 const smooth=T.MathUtils.smoothstep
 const air=(1-smooth(time,11,19)),flip=smooth(time,5.8,7)*(1-smooth(time,11.8,15.8))
 const buffeting=air*(.68+.32*gust(time*1.13,7))+.45*flip
 const kick=Math.max(0,time-6)
 const recoil=Math.sin(17*kick)*Math.exp(-kick*3.2)
 const correction=Math.sin((time-11.7)*5.3)*Math.exp(-Math.max(0,time-11.7)*1.1)*smooth(time,11.35,11.85)
 const buffet=(k)=>buffeting*(.021*gust(time*1.83,k)+.007*gust(time*5.7,k+2)+.0025*gust(time*13.7,k+4))
 const roll=air*.046*gust(time*.82,29)+buffet(42)
 const yaw=buffet(12)+.026*flip*gust(time*1.18,39)
 const angle=pitch+buffet(8)+.028*recoil+.026*correction+.033*flip*gust(time*1.04,17)
 ship.rotation.set(yaw,angle,roll,'XYZ')
 ship.position.copy(center)
 ship.position.x+=air*(.51*gust(time*1.08,6)+.07*gust(time*4.13,14))
 ship.position.y+=air*.44*gust(time*.97,5)
 ship.position.z+=.23*recoil+.09*buffeting*gust(time*2.31,4)
}

let lastPausedView=''
function draw(now){
if(!running)return
// A paused frame stays on the canvas until input changes its composition.
if(!output&&!isPlaying()){
 const view=[t,mode,az,el,dist,zoom,innerWidth,innerHeight,devicePixelRatio].join('/')
 if(lastPausedView===view){prev=now;budgetStart=frames=0;id=requestAnimationFrame(draw);return}
 lastPausedView=view
}else lastPausedView=''
if(isPlaying()){t=(t+T.MathUtils.clamp((now-prev)/1000,0,.15))%33;if(!audio.muted&&Math.abs(audio.currentTime-t)>.27)sync()}prev=now;slider.value=t
let i=Math.min(1979,Math.floor(t*60))*32,u=j=>motion[i+j],v=j=>vec(u(j),u(j+1),u(j+2)),center=v(16)
const blend=t*60-Math.floor(t*60)
const sample=j=>T.MathUtils.lerp(u(j),motion[Math.min(i+32,1979*32)+j],blend)
center.set(sample(16),sample(17),sample(18))
attitude(t,Math.atan2(sample(20),sample(22)),center,objects[1])
for(let j of [2,3]){let sign=j===2?1:-1;objects[j].position.set(-16,5*sign,126.7*0+u(29)*.55);objects[j].rotation.z=sign*u(28)}
// A quick light-off, a decaying impulse and short fuel-rich bursts on throttle changes.
const pulse=(start,width)=>Math.exp(-(((t-start)/width)**2))
const spike=pulse(6.22,.125)
const thrust=sample(27)
const power=thrust**.41
const flash=spike+pulse(6.68,.13)*.59+pulse(10.68,.16)*.65+pulse(12.17,.19)*.84+
 pulse(16.08,.105)*.87+pulse(23.04,.095)*.82+pulse(17.74,.115)+pulse(18.05,.12)*.64+pulse(20.32,.16)+pulse(20.61,.083)*.63+pulse(23.83,.12)*.69
const flutter=.09*gust(t*11.1,31)+.052*gust(t*23,7)
uniforms.flare.value=flash*(.92+gust(t*21,23)*.38)
uniforms.fire.value=power*(1+flutter+.52*flash)
const h=power*(64+24*spike+7*flash)*(1+flutter+.07*gust(t*4.3,65))*(1-.32*T.MathUtils.smoothstep(t,15,21))
flame.visible=h>.05;flame.scale.z=h;plumeUniforms.extent.value=h;flame.position.z=-25-h/2;flame.material.uniforms.clock.value=t
const aspect=prepareFrame()
cam.aspect=aspect;let target=center.clone(),fov=52
if(!mode){cam.position.copy(v(0));target=cam.position.clone().add(v(4));fov=2*Math.atan(1/u(26))*180/Math.PI}
// Open above the shore, then follow the pitch-up from below.
if(!mode&&t<4.5){
 cam.position.copy(center).add(vec(59-t*8,-114+5*t,85-t*9))
 target.copy(center).add(vec(0,0,-1.8))
 fov=23.8
}
// Move around the aft end before ignition so the plume has room to expand.
if(!mode&&t>=4.5&&t<8){
 const pull=T.MathUtils.smoothstep(t,5.35,7.55)
 const aft=vec(0,0,-1).applyQuaternion(objects[1].quaternion)
 cam.position.copy(center).add(vec(-28.-pull*23.,-52.-pull*39.,-14.-pull*7.))
 target.copy(center).addScaledVector(aft,11.+pull*9.)
 fov=36+pull*6
}
if(!mode&&t>=12.25&&t<15.75){
 cam.position.copy(center).add(vec(-104,-123+8*(t-12.25),54))
 target.copy(center).add(vec(0,0,-13))
 fov=36
}
if(!mode&&t>=19.55&&t<22.6){
 cam.position.set(235.-(t-20.)*4.,-352.,150.)
 target.set(-6.,0.,121.+(center.z-144.)*.68)
 fov=24.6
}
// Brief leeward inspection after the load transfers to the arms.
if(!mode&&t>=26&&t<28){
 cam.position.set(-14.35,-9.85,143.5)
 target.set(0.,0.,129.8)
 fov=86
}
if(mode===1)cam.position.copy(center).addScaledVector(vec(Math.cos(az)*Math.cos(el),Math.sin(az)*Math.cos(el),Math.sin(el)),dist)
cam.up.set(0,0,1)
if(mode===2){
 // The tip is 52 m above the skirt and the vehicle pivot is 25 m above it.
 const ship=objects[1],q=ship.quaternion
 cam.position.copy(ship.position).add(vec(0,0,28.68).applyQuaternion(q))
 // Follow the nose through the flip, but keep neutral gaze on the horizon.
 const approach=T.MathUtils.smoothstep(t,5.8,13.6)
 const heading=az+.24+(Math.PI-.24)*approach
 const gaze=vec(Math.cos(heading)*Math.cos(el),Math.sin(heading)*Math.cos(el),Math.sin(el))
 target.copy(cam.position).add(gaze)
 fov=91*zoom
}
if(mode===3){cam.position.copy(vec(10,-1.55,128.66).applyQuaternion(objects[3].quaternion).add(objects[3].position))
const aim=center.clone()

if(mode===3)aim.z+=14.*T.MathUtils.smoothstep(t,21,23.8)
let d=aim.sub(cam.position).normalize(),p=T.MathUtils.clamp(Math.asin(d.z)+el,-1.55,1.55),a=Math.atan2(d.y,d.x)+az
target=cam.position.clone().add(vec(Math.cos(a)*Math.cos(p),Math.sin(a)*Math.cos(p),Math.sin(p)));fov=86*zoom}
// Increase usable depth precision when the camera is clear of the pad.
const clearance=Math.min(cam.position.z-155,cam.position.distanceTo(center)-33)
cam.near=Math.max(.12,Math.min(16,clearance*.55))
if(!mode){
 const impact=Math.max(0,t-6.12)
 const tremor=(impact>0?Math.exp(-impact*3.7)*.0028:0)+.00021*power+.0006*pulse(23.83,.18)
 target.addScaledVector(vec(gust(t*22,6),gust(t*17,12),gust(t*21,32)),tremor*target.distanceTo(cam.position))
}
if(output?.hero){cam.position.set(...output.hero.pos);target.set(...output.hero.aim);fov=output.hero.fov}
cam.fov=mode===2?Math.min(118,fov*(aspect<1?1.11:1)):Math.min(120,fov*Math.max(1,Math.min(1.55,1.25/aspect)));cam.updateProjectionMatrix();cam.lookAt(target);env.position.copy(cam.position)
const axis=vec(0,0,1).applyQuaternion(objects[1].quaternion)
uniforms.jetAxis.value.copy(axis)
uniforms.engine.value.copy(objects[1].position).addScaledVector(axis,-25)
const eye=objects[1].worldToLocal(cam.position.clone())
plumeUniforms.eyeLocal.value.set(eye.x,eye.y,-25-eye.z)
wisps.forEach((mesh,j)=>{
 const s=j?1:-1
 mesh.visible=t>5.95&&t<22
 const drift=7.+1.25*Math.sin(t*2.+j)+1.8*gust(t*3.1,j+1)
 mesh.position.set(-2.,s*(4.5+.5*drift),-11.)
 mesh.scale.set(8,Math.hypot(12,drift),1)
 const upWind=vec(0,s*drift,12).normalize()
 const across=upWind.clone().cross(eye.clone().sub(mesh.position)).normalize()
 mesh.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(across,upWind,across.clone().cross(upWind)))
 mesh.material.side=T.DoubleSide
})
const age=t-23.92
vent.visible=age>0&&age<4.6
if(vent.visible){
 vent.position.copy(uniforms.engine.value).add(vec(age*2,-age*2,-age*5))
 vent.scale.set(9+age*6,11+age*7,1)
 vent.quaternion.copy(cam.quaternion)
}
const farYard=T.MathUtils.smoothstep(cam.position.z,410,790)
uniforms.yardFade.value=farYard
objects[4].visible=farYard<1
// Above the shadow frustum the pad shadow is static.
const shadowKey=center.z>450?(farYard===1?-2:-3):(output?i:Math.floor(i/64))
if(shadowFrame!==shadowKey){
 shadowFrame=shadowKey
 const steam=vent.visible;vent.visible=false;env.visible=false;flame.visible=false;scene.overrideMaterial=depthPass
 wisps.forEach(m=>m.layers.set(1));renderer.setRenderTarget(shadow);renderer.render(scene,lightCam);renderer.setRenderTarget(null)
 wisps.forEach(m=>m.layers.set(0));scene.overrideMaterial=null;vent.visible=steam;env.visible=true;flame.visible=h>.05
}
// Sample the surrounding launch site without reflecting the ship back onto itself.
if(probeFrame<0||Math.abs(i-probeFrame)>=(center.z>250?32*12:32*(output?4:7))){
 probeFrame=i
 const steam=vent.visible
 objects[1].visible=false;vent.visible=false;uniforms.probe.value=null
 capture.position.copy(center);env.position.copy(center)
 capture.update(renderer,scene)
 objects[1].visible=true;vent.visible=steam;env.position.copy(cam.position)
 uniforms.probe.value=reflection.texture
}
sensor.setSize(canvas.width,canvas.height)
renderer.setRenderTarget(sensor)
renderer.render(scene,cam)
renderer.setRenderTarget(null)
lens.material.uniforms.time.value=t
renderer.render(lens,lensCamera)
if(output)return {speed:i===0?248.4:Math.hypot(u(16)-motion[Math.max(0,i-32)+16],u(18)-motion[Math.max(0,i-32)+18])*216,altitude:center.z-25,pitch:objects[1].rotation.y}
frames++
if(now-budgetStart>1300){
 const fps=frames*1000/(now-budgetStart)
 let cap=ceiling()
 // Slow renderers can overshoot the sampling window by a whole frame.
 if(budgetStart&&!document.hidden){
  fastWindows=fps>58?fastWindows+1:0
  const next=Math.min(cap,Math.max(.7,quality*(fps<45?.84:fastWindows>=4?1.07:1)))
  if(next!==quality)fastWindows=0
  if(Math.abs(next-quality)>.025){quality=next}
 }
 frames=0;budgetStart=now
}
let speed=Math.hypot(u(16)-motion[Math.max(0,i-32)+16],u(18)-motion[Math.max(0,i-32)+18])*216
const reading='T+22:32:'+Math.floor(t+10)+'   ·   '+Math.round(speed)+' KM/H'+(innerWidth<=580?'\n':' · ')+Math.round(u(18)-25)+' M   ·   '+(t>14&&t<24?'1.7':'1.0')+' G'
const stats=$('#stats')
if(stats.textContent!==reading)stats.textContent=reading
id=requestAnimationFrame(draw)}
if(output)return frame=>{
 running=true;playing=false;mode=0;t=(frame+.00001)/60
 return draw(0)
}
return {syncPlayback:sync,start(){budgetStart=frames=0;camera(1);t=0;playing=running=true;prev=performance.now();sync();draw(prev)},stop(){locked=false;clearNotice();running=false;hover=null;fingers.clear();pinch=0;cancelAnimationFrame(id);audio.pause()}}
}
