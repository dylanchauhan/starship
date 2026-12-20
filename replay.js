import * as T from './three.module.min.js'
export async function init(){
const $=s=>document.querySelector(s),canvas=$('canvas'),slider=$('.bar input'),audio=new Audio('sound.m4a'),renderer=new T.WebGLRenderer({canvas,antialias:true}),scene=new T.Scene(),cam=new T.PerspectiveCamera(50,1,.12,26000),vec=(...a)=>new T.Vector3(...a)
cam.up.set(0,0,1);const ceiling=()=>Math.min(devicePixelRatio,2,Math.sqrt(8294400/(innerWidth*innerHeight)))
let quality=ceiling(),budgetStart=0,frames=0,shadowFrame=-1
renderer.setPixelRatio(quality)
let r=await fetch('flight.gz'),buf=await r.arrayBuffer()
if(new Uint8Array(buf)[0]===31)buf=await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
const motion=new Float32Array(buf,0,1980*32),data=new DataView(buf,1980*128),groups=[0,1,2,3].map(()=>({p:[],n:[],m:[]}))
for(let i=0;i<data.byteLength;i+=18){let g=groups[data.getUint8(i+17)];for(let j=0;j<3;j++){g.p.push(data.getFloat32(i+4*j,true));g.n.push(data.getInt8(i+12+j)/127)}g.m.push(data.getUint8(i+15),data.getUint8(i+16)*.01)}
// World space is Z-up. Keep sky, terrain, and specular response in one color space.
const sky=await new T.TextureLoader().loadAsync('sky.jpg')
sky.wrapS=T.RepeatWrapping
const pixels=new Uint8Array(512*512)
let seed=4242
for(let i=0;i<pixels.length;i++){seed=(Math.imul(1664525,seed)+1013904223)>>>0;pixels[i]=seed>>>24}
const noise=new T.DataTexture(pixels,512,512,T.RedFormat)
noise.wrapS=noise.wrapT=T.RepeatWrapping
noise.magFilter=noise.minFilter=T.LinearFilter;noise.needsUpdate=true
const lightCam=new T.OrthographicCamera(-105,105,105,-105,1,480)
lightCam.up.set(0,0,1);lightCam.position.set(95,-128,330);lightCam.lookAt(-10,0,100);lightCam.updateMatrixWorld()
const mapSize=innerWidth<680?1024:2048
const shadow=new T.WebGLRenderTarget(mapSize,mapSize,{depthTexture:new T.DepthTexture(mapSize,mapSize)})
const depthPass=new T.MeshDepthMaterial({side:T.DoubleSide})
const uniforms={dome:{value:sky},noiseTex:{value:noise},clock:{value:0},fire:{value:0},engine:{value:vec()},shadowTex:{value:shadow.depthTexture},sunMatrix:{value:new T.Matrix4().multiplyMatrices(lightCam.projectionMatrix,lightCam.matrixWorldInverse)}}
const common=`
uniform sampler2D dome,noiseTex,shadowTex;
uniform mat4 sunMatrix;
uniform float clock,fire;
uniform vec3 engine;
const vec3 haze=vec3(.694,.738,.778);
float noise2d(vec2 p){
 vec2 a=fract(p);
 return texture2D(noiseTex,(floor(p)+a*a*(3.-2.*a)+.5)/512.).r;
}
float fb(vec2 p){
 float w=.52,v=0.;
 for(int i=0;i<5;i++){v+=w*noise2d(p);p=mat2(1.62,-1.23,1.23,1.62)*p;w*=.5;}
 return v;
}
vec3 skyColor(vec3 d,float rough){
 vec2 uv=vec2(.5-atan(d.y,d.x)*.159155+clock*.00039,acos(clamp(d.z,0.,1.))*.63662);
 vec3 c=texture2D(dome,uv,rough).rgb;
 return mix(haze,clamp((c-.56)*1.42+.56,.08,1.),smoothstep(0.,.18,d.z));
}
float visibility(vec3 point){
 vec3 q=(sunMatrix*vec4(point,1.)).xyz*.5+.5;
 float edge=max(max(abs(q.x-.5),abs(q.y-.5)),abs(q.z-.5));
 if(edge>.5)return 1.;
 float hits=0.;
 for(int i=0;i<4;i++){
  vec2 off=(vec2(i%2,i/2)-.5)/vec2(textureSize(shadowTex,0));
  hits+=step(texture2D(shadowTex,q.xy+off).r+.00029,q.z);
 }
 return 1.-.082*hits*(1.-smoothstep(.43,.5,edge));
}
`
const material=new T.ShaderMaterial({uniforms,side:T.DoubleSide,vertexShader:`
attribute vec2 kind;varying vec2 k;varying vec3 p,n,w;
void main(){p=position;k=kind;n=mat3(modelMatrix)*normal;w=(modelMatrix*vec4(p,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
fragmentShader:common+`
varying vec2 k;varying vec3 p,n,w;
void main(){
 vec3 N=normalize(n),V=normalize(cameraPosition-w);
 float a=atan(p.y,p.x),m=floor(k.x+.5),z=p.z;
 float l=.52+.29*N.z+.22*dot(N,vec3(.5,-.85,.1));
 vec2 uv=vec2(a*4.5,z);
 float grain=noise2d(uv*26.),lines=noise2d(uv*vec2(3.,.13)),burn=1.-smoothstep(0.,20.,z);
 vec3 c=vec3(.48,.492,.51)*k.y*l*(.83+.27*noise2d(p.xy*.8+p.z*.17)+.066*grain);
 float rim=pow(clamp(1.-abs(dot(N,V)),0.,1.),3.);
 if(m==1.||m==3.){
  float row=z/1.82,ring=abs(fract(row)-.5),stripe=noise2d(vec2(uv.x*1.08,1.3));
  vec3 R=reflect(-V,normalize(N+vec3(.019*(stripe-.5),.022*(lines-.5),.029*sin(row*6.283)+.019*(grain-.5))));
  vec3 earth=mix(vec3(.21,.187,.163),vec3(.47,.49,.49),stripe);
  vec3 env=mix(earth,skyColor(R,3.),smoothstep(-.27,.18,R.z+.21*(lines-.5)+.12*sin(a*11.)));
  float spec=pow(max(0.,dot(R,normalize(vec3(.35,-.74,.54)))),9.);
  c=env*(.69+.3*stripe+.19*lines)+.18*spec+.08*rim+.045*(grain-.5);
  c+=vec3(.065,.024,-.057)*sin(13.*stripe+lines)*(.45+burn);
  c*=1.-.71*burn*(.58+.68*lines);
  c*=1.-.23*smoothstep(.478,.499,ring)+.08*smoothstep(.46,.478,ring);
  if(m==1.){
   vec2 hatch=vec2(abs(uv.x)-12.55,z-35.);
   float edge=length(max(abs(hatch)-vec2(1.44,.57),0.))-.5;
   if(abs(edge)<.038)c*=.38;
   if(length(vec2(abs(uv.x)-11.82,z-33.54))<.295||(abs(abs(uv.x)-11.35)<.4&&abs(z-41.)<.44))c*=.14;
   if(abs(z-31.5)<.43||abs(z-19.)<.32)c*=.81+.16*step(.5,fract(uv.x*9.));
   if(abs(z-49.)<.5)c*=.27;
  }
 }
 if(m==2.||(m==1.&&(abs(a)<1.32+.045*floor(max(z-36.,0.)*.6)||z>50.))){
  vec2 q=uv*4.35,period=vec2(1.,1.73205);
  vec2 A=fract(q/period+.5)*period-.5*period,B=fract(q/period)*period-.5*period;
  vec2 delta=dot(A,A)<dot(B,B)?A:B;
  float edge=max(abs(delta.x),dot(abs(delta),vec2(.5,.866025)));
  float aa=min(.26,length(fwidth(q))*.25);
  float seam=smoothstep(.46-aa,.499+aa,edge);
  float tile=noise2d(floor((q-delta)*2.+.5));
  c=vec3(.11,.117,.132)*(.57+.64*l+.37*tile-.38*seam)+.014*grain+.036*lines+.037*burn+.075*rim;
 }
 c*=visibility(w+N*.06);
 c+=fire*vec3(1.,.46,.28)*exp(-distance(w,engine)*.118)*(.15+.85*max(0.,dot(N,normalize(engine-w))));
 if(m==6.)c=vec3(1.,.87,.6);
 gl_FragColor=vec4(mix(c,haze,1.-exp(-length(w-cameraPosition)*.00041)),1.);
}`})
const objects=groups.map((g,i)=>{const geo=new T.BufferGeometry();for(let [name,arr,size] of [['position',g.p,3],['normal',g.n,3],['kind',g.m,2]])geo.setAttribute(name,new T.Float32BufferAttribute(arr,size));let obj=new T.Mesh(geo,material),pivot=new T.Group();if(i===1)obj.position.z=-25;if(i>=2)obj.position.set(16,i===2?-5:5,0);pivot.add(obj);scene.add(pivot);return pivot})
const env=new T.Mesh(new T.SphereGeometry(14500,48,32),new T.ShaderMaterial({uniforms,side:T.BackSide,vertexShader:`
varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}`,fragmentShader:common+`
varying vec3 dir;
void main(){
 vec3 d=normalize(dir),c;
 if(d.z>0.){
  vec2 uv=d.xy*max(1.05,2.85-cameraPosition.z*.00166)/(d.z+.11)+vec2(clock*.019,4.)+cameraPosition.xy*.0013;
  float airy=fb(uv);
  c=skyColor(d,0.)+smoothstep(0.,.24,d.z)*(.53*(airy-.49)+.19*(fb(uv*2.4+airy*2.)-.5));
 }else{
  float depth=max(0.,cameraPosition.z)/max(-d.z,.0001);
  vec2 p=cameraPosition.xy+depth*d.xy;
  float w=fb(p*.002),g=fb(p*.053),coast=p.x+170.*w-720.+p.y*.25;
  float ripple=fb(p*vec2(.075,.33)+vec2(.025,-.23)*clock);
  w-=.12*(1.-smoothstep(.018,.14,abs(sin(.008*p.y+3.7*w+1.4*sin(p.x*.006)+.027*g))));
  c=mix(vec3(.23,.254,.18),vec3(.561,.495,.422),smoothstep(.43,.55,w+.05*g))*(.59+.78*g);
  if(w<.408+g*.031||coast>0.)c=mix(vec3(.175,.28,.312),haze,.17+.36*pow(1.+d.z,4.))+.12*ripple+.07*g;
  if(coast>0.)c+=.24*smoothstep(.76,.98,sin(.36*coast+6.*g-1.2*clock))*exp(-coast*.012)*ripple;
  if(abs(coast)<14.)c+=.23*ripple;
  if(abs(p.x+160.)<360.&&abs(p.y)<330.){
   vec2 slab=abs(fract(p/8.)-.5);
   c=vec3(.49,.468,.44)*(.55+.8*g+.1*ripple-.07*smoothstep(.49,.5,max(slab.x,slab.y)));
   if(abs(p.y+68.)<7.||abs(p.x+76.)<6.||abs(p.y-132.)<10.)c*=.42;
   if(abs(p.x-74.-12.*sin(p.y*.015))<6.)c=vec3(.23+.08*g);
   c*=visibility(vec3(p,0.))*(.64+.36*smoothstep(15.,48.,length(p+vec2(23,0))));
   float dust=smoothstep(16.,22.,clock)*(1.-smoothstep(24.,33.,clock));
   c=mix(c,vec3(.68,.627,.56),dust*smoothstep(.27,.73,fb(p*.022-normalize(p)*(clock-16.)*.42))*(1.-smoothstep(40.,200.,length(p))));
  }
  c=mix(c,haze,1.-exp(-.00039*depth));
 }
 gl_FragColor=vec4(c,1.);
}`}))
scene.add(env)
const flame=new T.Mesh(new T.PlaneGeometry(30,1),new T.ShaderMaterial({uniforms,side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexShader:`
varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:common+`
varying vec2 v;
void main(){
 float z=1.-v.y,x=(v.x-.5)*30.;
 vec2 q=vec2(x*.46,z*8.-clock*16.);
 float w=fb(q),f=fb(q*.61+4.);
 float r=abs(x+(f-.5)*z*3.2);
 float width=1.13+z*2.6+w*.68;
 float density=exp(-pow(r/width,2.))*(1.-smoothstep(.05,.86+.14*f,z));
 float shock=1.+.26*cos(z*105.-clock*4.)*exp(-6.*z);
 vec3 light=mix(vec3(.65,.7,1.),vec3(1.,.57,.43),smoothstep(0.,.62,z));
 light*=density*shock*(1.4+1.6*w+.41*cos(x*5.)*exp(-z*8.));
 light+=vec3(1.,.5,.32)*exp(-r*.31-z*3.)*.43;
 gl_FragColor=vec4(light,fire*(1.-smoothstep(.82,1.,z))*(1.-smoothstep(10.,15.,r)));
}`}))
flame.rotation.order='ZXY';flame.rotation.x=Math.PI/2;objects[1].add(flame)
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
let running=false,playing=true,t=0,prev=0,mode=1,az=-1.9,el=.2,dist=81,zoom=1,id
const buttons=[...document.querySelectorAll('#view button')]
function camera(i){
 if(i===0){locked=false;clearNotice()}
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
function draw(now){
if(!running)return
if(isPlaying()){t=(t+T.MathUtils.clamp((now-prev)/1000,0,.15))%33;if(!audio.muted&&Math.abs(audio.currentTime-t)>.27)sync()}prev=now;slider.value=t
let i=Math.min(1979,Math.floor(t*60))*32,u=j=>motion[i+j],v=j=>vec(u(j),u(j+1),u(j+2)),center=v(16)
objects[1].position.copy(center);objects[1].rotation.y=Math.atan2(u(20),u(22))
for(let j of [2,3]){let sign=j===2?1:-1;objects[j].position.set(-16,5*sign,126.7*0+u(29)*.55);objects[j].rotation.z=sign*u(28)}
let h=u(27)*(57+3*Math.sin(t*72))*(1-.32*T.MathUtils.smoothstep(t,15,21));flame.visible=h>.05;flame.scale.y=h;flame.position.z=-25-h/2;flame.material.uniforms.clock.value=t
let aspect=innerWidth/innerHeight;if(cam.aspect!==aspect||canvas.clientWidth!==innerWidth||canvas.width!==Math.floor(innerWidth*renderer.getPixelRatio()))renderer.setSize(innerWidth,innerHeight,false)
cam.aspect=aspect;let target=center.clone(),fov=52
if(!mode){cam.position.copy(v(0));target=cam.position.clone().add(v(4));fov=2*Math.atan(1/u(26))*180/Math.PI}
if(mode===1)cam.position.copy(center).addScaledVector(vec(Math.cos(az)*Math.cos(el),Math.sin(az)*Math.cos(el),Math.sin(el)),dist)
if(mode>=2){if(mode===2)cam.position.set(-15,-7.85,141.65);else cam.position.copy(vec(9,-1.55,128.66).applyQuaternion(objects[3].quaternion).add(objects[3].position))
let d=center.clone().sub(cam.position).normalize(),p=T.MathUtils.clamp(Math.asin(d.z)+el,-1.55,1.55),a=Math.atan2(d.y,d.x)+az
target=cam.position.clone().add(vec(Math.cos(a)*Math.cos(p),Math.sin(a)*Math.cos(p),Math.sin(p)));fov=86*zoom}
cam.fov=Math.min(120,fov*Math.max(1,Math.min(1.55,1.25/aspect)));cam.updateProjectionMatrix();cam.lookAt(target);env.position.copy(cam.position);uniforms.fire.value=u(27)
const axis=vec(u(20),u(21),u(22))
uniforms.engine.value.copy(center).addScaledVector(axis,-25)
const eye=objects[1].worldToLocal(cam.position.clone())
flame.rotation.z=Math.atan2(eye.y,eye.x)+Math.PI/2
const age=t-23.92
vent.visible=age>0&&age<4.6
if(vent.visible){
 vent.position.copy(uniforms.engine.value).add(vec(age*2,-age*2,-age*5))
 vent.scale.set(9+age*6,11+age*7,1)
 vent.quaternion.copy(cam.quaternion)
}
if(shadowFrame!==i){
 shadowFrame=i
 const steam=vent.visible;vent.visible=false;env.visible=false;flame.visible=false;scene.overrideMaterial=depthPass
 renderer.setRenderTarget(shadow);renderer.render(scene,lightCam);renderer.setRenderTarget(null)
 scene.overrideMaterial=null;vent.visible=steam;env.visible=true;flame.visible=h>.05
}
renderer.render(scene,cam)
frames++
if(now-budgetStart>1300){
 const fps=frames*1000/(now-budgetStart)
 let cap=ceiling()
 if(budgetStart&&now-budgetStart<1700){
  const next=Math.min(cap,Math.max(.75,quality*(fps<49?.85:fps>58?1.06:1)))
  if(Math.abs(next-quality)>.025){quality=next;renderer.setPixelRatio(next)}
 }
 frames=0;budgetStart=now
}
let speed=Math.hypot(u(16)-motion[Math.max(0,i-32)+16],u(18)-motion[Math.max(0,i-32)+18])*216
$('#stats').textContent='T+22:32:'+Math.floor(t+10)+'   ·   '+Math.round(speed)+' KM/H'+(innerWidth<=580?'\n':' · ')+Math.round(u(18)-25)+' M   ·   '+(t>14&&t<24?'1.7':'1.0')+' G'
id=requestAnimationFrame(draw)}
return {syncPlayback:sync,start(){camera(1);t=0;playing=running=true;prev=performance.now();sync();draw(prev)},stop(){locked=false;clearNotice();running=false;hover=null;fingers.clear();pinch=0;cancelAnimationFrame(id);audio.pause()}}
}
