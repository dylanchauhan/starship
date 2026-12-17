import bpy as b,numpy as np,os,math
from mathutils import Vector,Matrix
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
s.render.engine='CYCLES'
s.render.fps=60;s.frame_end=1980
s.render.resolution_x=3840;s.render.resolution_y=2160
s.render.use_persistent_data=True
s.cycles.samples=4;s.cycles.max_bounces=3;s.cycles.use_denoising=True
prefs=b.context.preferences.addons['cycles'].preferences
prefs.compute_device_type='METAL'
prefs.refresh_devices()
for d in prefs.devices:
 d.use=d.type=='METAL'
 print(d.name,d.use)
 if d.use:s.cycles.device='GPU'
s.world=b.data.worlds.new('Gulf cloud deck');s.world.use_nodes=True
def node(m,n):return m.node_tree.nodes.new('ShaderNode'+n)
def link(m,a,c):m.node_tree.links.new(a,c)
def ramp(m,x,colors):
 r=node(m,'ValToRGB');e=r.color_ramp.elements;e.remove(e[1])
 for i,(v,col) in enumerate(colors):
  q=e.new(v) if i else e[0];q.position=v;q.color=(*col,1)
 link(m,x,r.inputs[0]);return r.outputs[0]
def noise(m,x,scale,detail=5):
 n=node(m,'TexNoise');n.inputs['Scale'].default_value=scale;n.inputs['Detail'].default_value=detail;link(m,x,n.inputs[0]);return n.outputs[0]
m=s.world;v=node(m,'TexCoord').outputs['Normal']
cloud=noise(m,v,3.3,8)
link(m,ramp(m,cloud,[(.29,(.19,.25,.32)),(.49,(.37,.47,.58)),(.7,(.95,1.05,1.2))]),m.node_tree.nodes['Background'].inputs[0])
def mat(name,c,metal=0,rough=.58):
 m=b.data.materials.new(name);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF')
 p.inputs['Base Color'].default_value=(*c,1);p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough
 return m
def texture(m,scale,colors,strength):
 p=m.node_tree.nodes.get('Principled BSDF');v=node(m,'TexCoord').outputs['Object']
 a=node(m,'VectorMath');a.operation='MULTIPLY';a.inputs[1].default_value=scale;link(m,v,a.inputs[0])
 n=noise(m,a.outputs[0],1)
 link(m,ramp(m,n,colors),p.inputs['Base Color'])
 bump=node(m,'Bump');bump.inputs['Strength'].default_value=strength;bump.inputs['Distance'].default_value=.008;link(m,n,bump.inputs['Height']);link(m,bump.outputs[0],p.inputs['Normal'])
steel=mat('S42 • rolled stainless',(.55,)*3,.92,.27)
texture(steel,(2,2,.11),[(.28,(.32,.34,.37)),(.44,(.39,.36,.31)),(.54,(.54,.59,.64)),(.72,(.69,.68,.63))],.36)
tile=mat('Ceramic',(.023,.021,.023),.08,.72)
texture(tile,(3,3,3),[(.2,(.007,)*3),(.8,(.038,.034,.032))],.33)
mats=[mat('Galvanized truss',(.21,.22,.235),.57),steel,tile,steel,steel,tile,mat('Beacons',(1,.8,.4))]
for i in range(6):
 k=.012+i*.002;mats.append(mat('Silica %d'%i,(k,k*.95,k*.98),.06,.67))
for i in range(6):
 k=.08+i*.054;mats.append(mat('Soot %d'%i,(k,k*.93,k*.84),.73,.38))
for i in range(8):
 k=.035+.01*i*i;mats.append(mat('Pad %d'%i,(k,k*1.01,k*1.03),.38))
def obj(name,data=None):
 o=b.data.objects.new(name,data);s.collection.objects.link(o);return o
raw=np.fromfile('geometry.bin','f').reshape(-1,3,12)
parts=[]
for i,name in enumerate(['Starbase','Ship 42','North carriage','South carriage']):
 a=raw[raw[:,0,10]==i];v=a[:,:,:3].copy();p=v.mean(1);z=p[:,2];kind=a[:,0,8].astype(int);shade=a[:,0,9]
 if i==1:
  ang=np.abs(np.arctan2(p[:,1],p[:,0]));dark=(kind==1)&((ang<1.32+np.maximum(0,z-36)*.024)|(z>=50)|((z>48.5)&(z<49.35)))
  kind[dark]=2
  mask=(kind==1)&(z<14);kind[mask]=13+(z[mask]*.42).astype(int)
  body=(a[:,:,8]==1)
  zz=v[:,:,2];w=1+.0018*np.cos(zz*3.45)+.0009*np.sin(zz*9)
  v[:,:,:2]*=np.where(body,w,1)[:,:,None]
  v[:,:,2]-=25
 elif i>=2:v-=(-16,5 if i==2 else -5,0)
 k=kind==0;kind[k]=19+np.clip((shade[k]*4).astype(int),0,7)
 mesh=b.data.meshes.new(name);mesh.from_pydata(v.reshape(-1,3).tolist(),[],np.arange(len(a)*3).reshape(-1,3).tolist())
 for m in mats:mesh.materials.append(m)
 mesh.polygons.foreach_set('material_index',np.ascontiguousarray(kind,dtype=np.int32));mesh.update()
 mesh.normals_split_custom_set_from_vertices(a[:,:,4:7].reshape(-1,3).tolist())
 parts.append(obj(name,mesh))
# Separated ceramic courses and welded tank seams
verts=[];faces=[];indices=[]
for j in range(198):
 z=j*.25
 def radius(h):return 4.5*math.sqrt(1-(max(0,h-36)/16)**2.42)
 da=.265/radius(z)
 for k in range(-int(1.32/da),int(1.32/da)):
  u=(k+.5*(j%2))*da;n=len(verts)
  for h,t in [(z,u),(z,u+.96*da),(z+.241,u+.96*da),(z+.241,u)]:
   r=radius(h)+.017;verts.append((r*math.cos(t),r*math.sin(t),h-25))
  faces.append((n,n+1,n+2,n+3));indices.append((j*17+k*43+j*k)%6)
mesh=b.data.meshes.new('Tile field');mesh.from_pydata(verts,[],faces)
for m in mats[7:13]:mesh.materials.append(m)
mesh.polygons.foreach_set('material_index',np.array(indices,'i'));obj('Individual ceramic tiles',mesh).parent=parts[1]
for j in range(1,22):
 h=j*1.82
 b.ops.mesh.primitive_torus_add(major_radius=radius(h),minor_radius=.024,major_segments=128,minor_segments=6,location=(0,0,h-25))
 o=b.context.object;o.parent=parts[1];o.data.materials.append(mats[16])
def plane(name,width,x,m):
 b.ops.mesh.primitive_plane_add(size=2,location=(x,0,-.2));o=b.context.object;o.name=name;o.scale=(width,18000,1);o.data.materials.append(m)
land=mat('Tidal flats',(.28,)*3)
texture(land,(58,170,1),[(.25,(.047,.069,.074)),(.42,(.13,.155,.15)),(.44,(.103,.1,.066)),(.56,(.175,.15,.106)),(.61,(.37,.3,.23)),(.8,(.46,.44,.4))],.24)
plane('Boca Chica',9000,-8260,land)
plane('Gulf',9000,9740,mat('Water',(.118,.17,.198),.32,.41))
b.ops.mesh.primitive_plane_add(size=2,location=(-120,0,-.1));pad=b.context.object;pad.scale=(290,330,1)
cement=mat('Apron',(.2,)*3);texture(cement,(28,32,1),[(.22,(.09,.08,.068)),(.75,(.35,.32,.29))],.2);pad.data.materials.append(cement)
b.ops.object.light_add(type='SUN',location=(0,0,1000));sun=b.context.object;sun.rotation_euler=(.55,-.45,.42);sun.data.energy=1.15;sun.data.angle=.38
cam=obj('Broadcast',b.data.cameras.new('Long lens'));s.camera=cam;cam.data.clip_end=30000
motion=np.fromfile('motion.bin','f').reshape(-1,8,4)
for f,u in enumerate(motion):
 if f%3 and f not in [299,467,935,1199,1343,1421,1541,1679,1979]:continue
 ship=parts[1];ship.location=u[4,:3];ship.rotation_euler.y=math.atan2(u[5,0],u[5,2])
 for i,o in enumerate(parts[2:]):
  sign=1-2*i;o.location=(-16,5*sign,u[7,1]*.55);o.rotation_euler.z=u[7,0]*sign
 cam.location=u[0,:3];cam.rotation_euler=Vector(u[1,:3]).to_track_quat('-Z','Y').to_euler()
 cam.data.lens=10.125*u[6,2];cam.data.keyframe_insert('lens',frame=f+1)
 for o in [ship,*parts[2:],cam]:
  for prop in ['location','rotation_euler']:o.keyframe_insert(prop,frame=f+1)
# Nested translucent hot cores for the editable scene
jets=[]
for i in range(3):
 t=2*math.pi*i/3
 b.ops.mesh.primitive_cone_add(vertices=48,radius1=1.85,radius2=.63,depth=1)
 o=b.context.object;o.parent=ship; jets.append(o);o.name='Raptor %d'%(i+1)
 m=mat(o.name,(1,.6,.45));p=m.node_tree.nodes.get('Principled BSDF')
 p.inputs['Emission Color'].default_value=(1,.61,.48,1);p.inputs['Emission Strength'].default_value=8;p.inputs['Alpha'].default_value=.54;o.data.materials.append(m)
 for f in range(0,1981,4):
  h=max(.001,motion[min(f,1979),6,3]*(37+3*math.sin(f*1.4))*(1-.36*min(1,max(0,(f-900)/420))))
  o.scale=(min(1,h),min(1,h),h);o.location=(1.14*math.cos(t),1.14*math.sin(t),-25-h/2)
  for prop in ['scale','location']:o.keyframe_insert(prop,frame=f+1)
s.frame_set(1561)
s.view_settings.look='AgX - Medium High Contrast'
b.ops.wm.save_as_mainfile(filepath=os.path.abspath('Ship42.blend'),compress=True)
for o in jets:o.hide_render=True
s.cycles.samples=2
s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=97
os.makedirs('plates',exist_ok=True)
for f in [1560,690,1830,140,384,510,820,1050,1260,1390,1480,1730,1950]:
 s.render.resolution_percentage=100 if f==1560 else 40
 s.frame_set(f+1);s.render.filepath=os.path.abspath('plates/%d.jpg'%f);b.ops.render.render(write_still=True)
