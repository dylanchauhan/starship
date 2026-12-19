import * as T from './three.module.min.js'
export async function init(){
const $=s=>document.querySelector(s),canvas=$('canvas'),slider=$('.bar input'),audio=new Audio('sound.m4a'),renderer=new T.WebGLRenderer({canvas,antialias:true}),scene=new T.Scene(),cam=new T.PerspectiveCamera(50,1,.12,26000),vec=(...a)=>new T.Vector3(...a)
cam.up.set(0,0,1);renderer.setPixelRatio(Math.min(devicePixelRatio,1.65))
let r=await fetch('flight.gz'),buf=await r.arrayBuffer()
if(new Uint8Array(buf)[0]===31)buf=await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
const motion=new Float32Array(buf,0,1980*32),data=new DataView(buf,1980*128),groups=[0,1,2,3].map(()=>({p:[],n:[],m:[]}))
for(let i=0;i<data.byteLength;i+=18){let g=groups[data.getUint8(i+17)];for(let j=0;j<3;j++){g.p.push(data.getFloat32(i+4*j,true));g.n.push(data.getInt8(i+12+j)/127)}g.m.push(data.getUint8(i+15),data.getUint8(i+16)*.01)}
const material=new T.ShaderMaterial({side:T.DoubleSide,vertexShader:`
attribute vec2 kind;varying vec2 k;varying vec3 p,n,w;
void main(){p=position;k=kind;n=mat3(modelMatrix)*normal;w=(modelMatrix*vec4(p,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
fragmentShader:`varying vec2 k;varying vec3 p,n,w;
float h(vec2 v){return fract(sin(dot(v,vec2(41.7,17.2)))*4375.3);}
void main(){vec3 N=normalize(n),V=normalize(cameraPosition-w),R=reflect(-V,N);
float a=atan(p.y,p.x),m=k.x,z=p.z,l=.58+.22*N.z+.19*dot(N,vec3(.6,-.7,.2));
vec3 c=vec3(.46,.48,.5)*k.y*l;
if(m==1.||m==3.){
float f=smoothstep(-.45,.48,R.z+.18*sin(10.*a)+.15*sin(17.*a)+.045*sin(z*3.46));
c=mix(vec3(.28,.245,.22),vec3(.75,.8,.86),f)+.044*sin(a*31.)+.024*sin(a*74.+z*.18);
c*=.43+.57*smoothstep(0.,18.,z);c*=1.-.24*step(.975,fract(z/1.82));}
if(m==2.||(m==1.&&(abs(a)<1.32+max(z-36.,0.)*.024||z>50.||abs(z-49.)<.5))){
vec2 t=vec2(a*18.,z*4.);t.x+=floor(t.y)*.5;vec2 u=fract(t);
c=vec3(.122,.13,.145)*(.68+l*.42+.29*h(floor(t))-.24*step(.95,max(u.x,u.y)));}if(m==6.)c=vec3(1.,.82,.49);
gl_FragColor=vec4(mix(c,vec3(.68,.73,.79),1.-exp(-length(w-cameraPosition)*.0006)),1.);}`})
const objects=groups.map((g,i)=>{const geo=new T.BufferGeometry();for(let [name,arr,size] of [['position',g.p,3],['normal',g.n,3],['kind',g.m,2]])geo.setAttribute(name,new T.Float32BufferAttribute(arr,size));let obj=new T.Mesh(geo,material),pivot=new T.Group();if(i===1)obj.position.z=-25;if(i>=2)obj.position.set(16,i===2?-5:5,0);pivot.add(obj);scene.add(pivot);return pivot})
const env=new T.Mesh(new T.SphereGeometry(14500,40,24),new T.ShaderMaterial({side:T.BackSide,vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}`,fragmentShader:`varying vec3 dir;
float hash(vec2 p){return fract(sin(dot(p,vec2(39.13,71.47)))*43758.5);}
float noise(vec2 p){vec2 a=fract(p);a=a*a*(3.-2.*a);vec2 q=floor(p);return mix(mix(hash(q),hash(q+vec2(1,0)),a.x),mix(hash(q+vec2(0,1)),hash(q+1.),a.x),a.y);}
float fb(vec2 p){float w=.55,v=0.;for(int i=0;i<6;i++){v+=w*noise(p);p=mat2(1.6,-1.3,1.3,1.6)*p;w*=.48;}return v;}
void main(){vec3 d=normalize(dir),fog=vec3(.69,.74,.8),c;if(d.z>0.){
float f=fb(3.*d.xy/(d.z+.14));c=mix(fog,mix(vec3(.28,.37,.46),vec3(.9,.93,.96),f),smoothstep(0.,.3,d.z));}
else{vec2 p=cameraPosition.xy-cameraPosition.z*d.xy/d.z;float a=fb(p*.003),b=fb(p*.05);
c=mix(vec3(.25,.26,.19),vec3(.56,.5,.43),smoothstep(.44,.54,a))*(.7+.5*b);
if(p.x+140.*a+p.y*.25>740.||a<.4)c=vec3(.28,.39,.46)+.14*b;
if(abs(p.x+140.)<325.&&abs(p.y)<330.){c=vec3(.42,.4,.37)*(.71+.53*b);if(abs(p.x+70.)<6.||abs(p.y+68.)<7.)c*=.48;}
c=mix(c,fog,1.-exp(.00039*cameraPosition.z/d.z));}gl_FragColor=vec4(c,1.);}`}))
scene.add(env)
const flame=new T.Mesh(new T.CylinderGeometry(1.2,3.2,1,32,1,true),new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{clock:{value:0}},vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`varying vec2 v;uniform float clock;void main(){float a=pow(v.y,1.35)*(.9+.13*sin(45.*v.y+clock*54.)+.08*sin(clock*171.+v.x*52.));gl_FragColor=vec4(1.,.63,.69,a);}`}))
flame.rotation.x=Math.PI/2;objects[1].add(flame)
let running=false,playing=true,t=0,prev=0,mode=1,az=-1.9,el=.2,dist=81,zoom=1,id
const buttons=[...document.querySelectorAll('#view button')]
function camera(i){mode=i;az=i===1?-1.9:0;el=i===1?.2:0;zoom=1;dist=81;buttons.forEach((b,j)=>b.classList.toggle('active',j===i))}
buttons.forEach((b,i)=>{
 b.title=b.textContent+' ('+(i+1)+')'
 b.setAttribute('aria-keyshortcuts',String(i+1))
 b.onclick=()=>camera(i)
})
let fingers=new Map(),pinch=0,hover=null
let locked=false,notice
const status=$('#lookStatus')
function clearNotice(){
 clearTimeout(notice)
 status.classList.remove('visible')
 status.textContent=''
}
canvas.addEventListener('click',e=>{
 if(!running||e.pointerType==='touch'||e.pointerType==='pen')return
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
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);fingers.set(e.pointerId,[e.clientX,e.clientY]);pinch=0}
canvas.onpointerup=canvas.onpointercancel=e=>fingers.delete(e.pointerId)
const lookRate=.007*.82,zoomRate=1.18
function scale(s){s=Math.pow(s,zoomRate);if(!mode)camera(1);if(mode===1)dist=T.MathUtils.clamp(dist*s,8,900);else zoom=T.MathUtils.clamp(zoom*s,.14,1.25)}
canvas.onpointermove=e=>{
 const mouse=e.pointerType==='mouse',point=[e.clientX,e.clientY]
 const old=mouse?hover:fingers.get(e.pointerId)
 if(mouse)hover=point
 if(!old||(mouse&&locked))return
 if(fingers.has(e.pointerId))fingers.set(e.pointerId,point)
 if(fingers.size>1){
  const [a,b]=fingers.values(),d=Math.hypot(a[0]-b[0],a[1]-b[1])
  if(pinch&&d)scale(pinch/d)
  pinch=d
  return
 }
 // Keep the directed Film shot intact while crossing the canvas to the controls.
 if(!mode){if(mouse&&!e.buttons)return;camera(1)}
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
if(isPlaying()){t=(t+Math.min(.15,(now-prev)/1000))%33;if(!audio.muted&&Math.abs(audio.currentTime-t)>.27)sync()}prev=now;slider.value=t
let i=Math.min(1979,Math.floor(t*60))*32,u=j=>motion[i+j],v=j=>vec(u(j),u(j+1),u(j+2)),center=v(16)
objects[1].position.copy(center);objects[1].rotation.y=Math.atan2(u(20),u(22))
for(let j of [2,3]){let sign=j===2?1:-1;objects[j].position.set(-16,5*sign,126.7*0+u(29)*.55);objects[j].rotation.z=sign*u(28)}
let h=u(27)*(43+3*Math.sin(t*72));flame.visible=h>.05;flame.scale.y=h;flame.position.z=-25-h/2;flame.material.uniforms.clock.value=t
let aspect=innerWidth/innerHeight;if(cam.aspect!==aspect||canvas.clientWidth!==innerWidth||canvas.width!==Math.floor(innerWidth*renderer.getPixelRatio()))renderer.setSize(innerWidth,innerHeight,false)
cam.aspect=aspect;let target=center.clone(),fov=52
if(!mode){cam.position.copy(v(0));target=cam.position.clone().add(v(4));fov=2*Math.atan(1/u(26))*180/Math.PI}
if(mode===1)cam.position.copy(center).addScaledVector(vec(Math.cos(az)*Math.cos(el),Math.sin(az)*Math.cos(el),Math.sin(el)),dist)
if(mode>=2){if(mode===2)cam.position.set(-15,-7.85,141.65);else cam.position.copy(vec(9,-1.55,128.66).applyQuaternion(objects[3].quaternion).add(objects[3].position))
let d=center.clone().sub(cam.position).normalize(),p=T.MathUtils.clamp(Math.asin(d.z)+el,-1.55,1.55),a=Math.atan2(d.y,d.x)+az
target=cam.position.clone().add(vec(Math.cos(a)*Math.cos(p),Math.sin(a)*Math.cos(p),Math.sin(p)));fov=86*zoom}
cam.fov=Math.min(120,fov*Math.max(1,Math.min(1.55,1.25/aspect)));cam.updateProjectionMatrix();cam.lookAt(target);env.position.copy(cam.position);renderer.render(scene,cam)
let speed=Math.hypot(u(16)-motion[Math.max(0,i-32)+16],u(18)-motion[Math.max(0,i-32)+18])*216
$('#stats').textContent='T+22:32:'+Math.floor(t+10)+'   ·   '+Math.round(speed)+' KM/H'+(innerWidth<=580?'\n':' · ')+Math.round(u(18)-25)+' M   ·   '+(t>14&&t<24?'1.7':'1.0')+' G'
id=requestAnimationFrame(draw)}
return {syncPlayback:sync,start(){camera(1);t=0;playing=running=true;prev=performance.now();sync();draw(prev)},stop(){locked=false;clearNotice();running=false;hover=null;fingers.clear();pinch=0;cancelAnimationFrame(id);audio.pause()}}
}
