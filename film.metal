#include <metal_stdlib>
using namespace metal;
typedef float3 V;
typedef texture2d<float> Tex;
struct U {
  V eye, f, r, u, c, a;
  float4 d, e;
  V oldEye, oldF, oldR, oldU, oldC, oldA;
};
struct Vertex {
  V p, n;
  float4 mat;
};
struct Out {
  float4 pos [[position]];
  V p, n, local;
  float3 mat;
};
struct Screen {
  float4 pos [[position]];
  float2 uv;
};
vertex Screen full(uint i [[vertex_id]]) {
  float2 p = float2(i == 1 ? 3 : -1, i == 2 ? 3 : -1);
  return {float4(p, 1, 1), p * float2(.5, -.5) + .5};
}
V ray(float2 uv, constant U &b) {
  float2 p = uv * 2 - 1;
  return normalize(b.f * b.d.z + b.r * p.x * b.d.y - b.u * p.y);
}
V turn(V p, V a) { return V(a.z * p.x + a.x * p.z, p.y, a.z * p.z - a.x * p.x); }
float4 orthographic(V p) {
  return float4((p.xy + p.z * float2(-.34, .46)) / 355., .94 - p.z / 2000., 1.);
}
float occlusion(depth2d<float> shadow, V p) {
  float3 q = orthographic(p).xyz;
  if (max(abs(q.x), abs(q.y)) > .998)
    return 1.;
  constexpr sampler s(coord::normalized, address::clamp_to_edge, filter::linear,
                      compare_func::less_equal);
  float2 uv = .5 + q.xy * float2(.5, -.5);
  float vis = 0;
  for (int i = 0; i < 4; i++) {
    float2 d = float2(i % 2, i / 2) - .5;
    vis += shadow.sample_compare(s, uv + d / 3400., q.z - .00019);
  }
  return .74 + .065 * vis;
}
vertex Out vs(uint id [[vertex_id]], device const Vertex *vertices [[buffer(0)]],
              constant U &b [[buffer(1)]]) {
  Vertex v = vertices[id];
  V p = v.p, n = v.n;
  if (v.mat.z == 1) {
    p = turn(p - V(0, 0, 25), b.a) + b.c;
    n = turn(n, b.a);
  }
  if (v.mat.z >= 2) {
    float s = v.mat.z == 2 ? 1 : -1;
    float2 anchor = float2(-16, 5 * s), q = p.xy - anchor;
    float a = b.e.x * s;
    p.xy = anchor + q * cos(a) + float2(-q.y, q.x) * sin(a);
    n.xy = n.xy * cos(a) + float2(-n.y, n.x) * sin(a);
    p.z += b.e.y * .55;
  }
  V rel = p - b.eye;
  float z = dot(rel, b.f);
  if (b.e.z > .5)
    return {orthographic(p), p, n, v.p, v.mat.xyz};
  return {float4(dot(rel, b.r) * b.d.z / b.d.y, dot(rel, b.u) * b.d.z, z - .2, z), p, n, v.p, v.mat.xyz};
}
constexpr sampler wrap(coord::normalized, address::repeat, filter::linear);
float N(Tex tex, float2 p) {
  float2 a = fract(p);
  return tex.sample(wrap, (floor(p) + a * a * (3 - 2 * a) + .5) / 512).r;
}
float fb(Tex tex, float2 p) {
  float val = 0, w = .48;
  for (int i = 0; i < 6; i++) {
    val += w * N(tex, p);
    p = float2(p.x * 1.74 + p.y * 1.13, p.y * 1.74 - p.x * 1.13) + 13;
    w *= .53;
  }
  return val;
}
constant V fog = V(.696, .738, .77);
constexpr sampler projectSampler(coord::normalized,address::clamp_to_edge,filter::linear);
float2 project(V rel,constant U &ref){
 return .5+.5*ref.d.z*float2(dot(rel,ref.r)/ref.d.y,-dot(rel,ref.u))/max(.001,dot(rel,ref.f));
}
fragment float4 sky(Screen in [[stage_in]], constant U &b [[buffer(1)]], Tex tex [[texture(0)]],
                    depth2d<float> shadow [[texture(3)]], Tex plate [[texture(5)]],constant U &ref [[buffer(2)]]) {
  V r = ray(in.uv, b);
  float t = b.d.x;
  V col;
  if (r.z > 0) {
    float2 p =
        r.xy * max(1.05, 2.85 - b.eye.z * .00166) / (r.z + .09) + float2(t * .019, 4) + b.eye.xy * .0013;
    float w = fb(tex, p), f = fb(tex, p * 2.4 + w * 2);
    float l = smoothstep(.26, .76, w * .72 + f * .28);
    col = mix(V(.30, .388, .483), V(.817, .862, .907), l) + .11 * (f - .5) + .06 * r.x;
    if(ref.e.w>.5){
      float2 coord=project(r,ref);
      V cloud=plate.sample(projectSampler,coord).rgb;
      if(min(coord.x,coord.y)>0&&max(coord.x,coord.y)<1&&cloud.g>.55)col+=.015*(cloud.g-.68);
    }
    col = mix(fog, col, smoothstep(0., .29, r.z));
  } else {
    float2 p = b.eye.xy - b.eye.z * r.xy / r.z;
    float w = fb(tex, p * .002), g = fb(tex, p * .053), d = p.x + 170 * w - 720 + p.y * .25;
    float s = N(tex, p * float2(.031, .114));
    col = mix(V(.26, .282, .226), V(.561, .495, .422), smoothstep(.44, .56, w + .05 * g)) *
          (.59 + .78 * g);
    if (w < .408 + g * .031 || d > 0)
      col = V(.315, .394, .43) + .142 * s + .062 * g;
    if (abs(d) < 14)
      col += .32 * s;
    float2 a = abs(p + float2(160, 0)) - float2(360, 330);
    if (max(a.x, a.y) < 12 * g - 6) {
      col = V(.49, .468, .44) * (.58 + .8 * g + .09 * s);
      if (abs(p.y + 68) < 7 || abs(p.x + 76) < 6 || abs(p.y - 132) < 10)
        col *= .42;
      float2 slab = abs(fract(p / 8.) - .5);
      col *= .96 + .053 * N(tex, floor(p / 8)) - .072 * smoothstep(.493, .5, max(slab.x, slab.y));
      if (abs(p.x + 145) < 75 && abs(p.y - 78) < 18)
        col *= .6;
      if (abs(p.x + 145) < 70 && abs(p.y + 26) < 12)
        col *= .53;
      col *= .62 + .38 * smoothstep(16., 45., length(p + float2(23, 0)));
    }
    if (abs(p.x + 145) < 70 && abs(p.y + 26) < 12)
      col += .065 * step(.5, fract(p.y * 1.5));
    if (p.x > 20 && p.x < 115 && abs(p.y) < 310) {
      float road = abs(p.x - 74 - 12 * sin(p.y * .015));
      if (road < 6)
        col = V(.23 + .08 * g);
      else if (road < 9)
        col = V(.56 + .04 * g);
    }
    if (p.y > 41 && p.y < 270 && p.x > 26 && p.x < 66)
      col *= .69 + .08 * s;
    if (p.y > -124 && p.y < 315 && abs(p.x - 118) < 30)
      col *= .85;
    if (abs(p.y - 132) < 10 && p.x > 82 && p.x < 190)
      col = V(.434, .411, .379) * (.58 + .8 * g);
    if (d < -13 && p.x > 160 && p.x < 450 && abs(p.y) < 420) {
      float path = abs(p.x - 280. - 63. * sin(.008 * p.y) - 45. * w);
      if (path < 7)
        col = V(.52, .474, .393) * (.85 + .25 * g);
    }
    col *= occlusion(shadow, V(p, 0));
    float salt=fb(tex,p*.27);
    col*=.89+.23*salt;
    float bank=abs(w+.025*g-.424);
    if(d<0&&max(a.x,a.y)>0)col+=.133*(1.-smoothstep(.001,.013,bank));
    float dust = smoothstep(16., 22., t) * (1 - smoothstep(24., 33., t));
    col = mix(col, V(.68, .627, .56),
              dust * smoothstep(.27, .73, fb(tex, p * .022 - normalize(p) * (t - 16) * .42)) *
                  (1 - smoothstep(40., 200., length(p))));
    col = mix(col, fog, 1 - exp(-.00039 * b.eye.z / -r.z));
  }
  return float4(col, 1);
}
fragment float4 surface(Out in [[stage_in]], constant U &b [[buffer(1)]], Tex tex [[texture(0)]],
                        depth2d<float> shadow [[texture(3)]], Tex plate [[texture(5)]],constant U &ref [[buffer(2)]]) {
  V n = normalize(in.n), v = normalize(b.eye - in.p), p = in.local;
  float m = in.mat.x, t = b.d.x, h = p.z, az = atan2(p.y, p.x), x = az * 4.5;
  float l = .53 + .34 * n.z + .19 * dot(n, V(.5, -.85, .1));
  float burn = 1 - smoothstep(0., 20., h);
  float2 uv = float2(x, h);
  float grain = N(tex, uv * 27), lines = N(tex, uv * float2(3, .13));
  V c = V(.49, .495, .5) * l * in.mat.y;
  if (m == 1 || m == 3) {
    float row = h / 1.82, ring = abs(fract(row) - .5);
    float ripple = .03 * sin(row * 6.283) + .024 * (lines - .5) + .01 * (grain - .5);
    V refl = reflect(-v, normalize(n + b.a * ripple));
    float reflection =
        smoothstep(-.58, .37, refl.z + .17 * (lines - .5) + .27 * sin(az * 7) + .14 * cos(az * 13));
    float spec = pow(saturate(.5 + .5 * dot(refl, normalize(V(-.27, -.66, .62)))), 14.);
    float stripe = N(tex, float2(x * 1.08, 1.3));
    c = mix(V(.382, .357, .335), V(.72, .763, .807), reflection) * (.72 + .29 * stripe + .16 * lines) +
        .14 * spec;
    c += .04 * grain + .075 * N(tex, float2(floor(row), 7)) - .06;
    c += V(.099, .028, -.081) * sin(13 * stripe + lines) * (.45 + burn);
    c *= 1 - .71 * burn * (.58 + .68 * lines);
    c *= 1 - .23 * smoothstep(.478, .499, ring) + .08 * smoothstep(.46, .478, ring);
    if (m == 1) {
      float2 hatch = float2(abs(x) - 12.55, h - 35);
      float edge = length(max(abs(hatch) - float2(1.44, .57), 0.)) - .5;
      if (abs(edge) < .032)
        c *= .36;
      if (length(float2(abs(x) - 11.82, h - 33.54)) < .295 ||
          (abs(abs(x) - 11.35) < .4 && abs(h - 41) < .44))
        c *= .16;
      if (abs(h - 31.5) < .43 || abs(h - 19) < .32)
        c *= .81 + .16 * step(.5, fract(x * 9));
      if (h > 48.5 && h < 49.4)
        c *= .27;
    }
  }
  if (m == 2 || (m == 1 && (abs(az) < 1.32 + .045 * floor((h - 36) * .6) * step(36., h) || h > 50))) {
    float2 q = uv * 4.3;
    q.x += .5 * floor(q.y);
    float2 a = abs(fract(q) - .5);
    float seam = smoothstep(.433, .499, max(a.x, a.y));
    float tile = N(tex, floor(q) + .34);
    c = V(.116, .115, .123) * (.67 + .62 * l + .47 * tile - .34 * seam) + .028 * grain + .047 * lines +
        .047 * burn;
    c += .072 * pow(1 - abs(dot(n, v)), 3.);
  }
  if (m == 0)
    c *= .91 + .13 * N(tex, in.p.xy * .9 + in.p.z * .17) + .04 * grain;
  if (m == 6)
    c = V(1, .92, .72);
  c *= mix(1., occlusion(shadow, in.p), 1. - smoothstep(150., 200., in.p.z));
  if(ref.e.w>.5){
    V point=in.p;
    if(in.mat.z==1)point=turn(in.local-V(0,0,25),ref.a)+ref.c;
    if(in.mat.z>=2){
      float sign=in.mat.z==2?1:-1;
      float2 anchor=float2(-16,5*sign),q=in.local.xy-anchor;
      float angle=ref.e.x*sign;
      point.xy=anchor+q*cos(angle)+float2(-q.y,q.x)*sin(angle);
    }
    float2 uv=project(point-ref.eye,ref);
    V baked=plate.sample(projectSampler,uv).rgb;
    float edge=max(abs(uv.x-.5),abs(uv.y-.5));
    float weight=(1.-smoothstep(.465,.5,edge))*(in.mat.z==1?.69:.52);
    if(m==2|| (m==1&&abs(az)<1.32))weight*=1.-smoothstep(.29,.48,baked.g);
    if(in.mat.z==0&&baked.g>.58)weight*=.2;
    c=mix(c,baked,weight);
  }
  float dist = length(in.p - b.c + b.a * 25);
  c += b.d.w * V(1, .43, .23) * exp(-dist * .125) * (.15 + .85 * saturate(-dot(n, b.a)));
  c *= 1 - .26 * exp(-max(0., length(in.p.xy + float2(24, 0)) - 4) * .12);
  return float4(mix(c, fog, 1 - exp(-.00041 * length(b.eye - in.p))), 1);
}
constexpr sampler clampS(coord::normalized, address::clamp_to_edge, filter::linear);
fragment float4 grade(Screen in [[stage_in]], constant U &b [[buffer(1)]], Tex tex [[texture(0)]],
                      Tex img [[texture(1)]], depth2d<float> depth [[texture(2)]], Tex hud [[texture(4)]]) {
  float2 uv = in.uv;
  V dir = ray(uv, b), light = 0.;
  float t = b.d.x;
  float scene = .2 / max(1e-6, 1 - depth.read(uint2(in.pos.xy))) / dot(dir, b.f);
  if (b.d.w > 0) {
    V o = b.c - 25 * b.a - b.eye;
    float k = dot(dir, b.a), den = max(.001, 1 - k * k);
    float s = (dot(dir, o) - k * dot(o, b.a)) / den, z = dot(o, b.a) - s * k;
    V q = dir * s - o + b.a * z;
    float x = dot(q, normalize(cross(dir, b.a))), r = abs(x);
    float power = b.d.w * (1 - .32 * smoothstep(15., 21., t));
    if (s > 0 && s < scene + 1 && z > -6 && z < 150 && r < 36) {
      float2 p = float2(x, z - 104 * t);
      float w = fb(tex, p * float2(.36, .095)), f = fb(tex, p * .07 + 4.);
      float len = power * (42 + 4 * sin(t * 72) + 29 * w);
      float width = 1.04 + .046 * max(z, 0.) + w * .74;
      float fall = exp(-pow(r / width, 2.)) * smoothstep(-.4, 1., z) * (1 - smoothstep(0., len, z));
      float integrated = 0;
      for (int i = -5; i <= 5; i++) {
        float y = float(i) * .26;
        float turbulence = N(tex, p * float2(.24, .07) + float2(y * 3, y * .8));
        integrated += exp(-y * y * 1.9) * (.29 + turbulence) *
                      smoothstep(.1, 1., 1.3 - abs(y) * .44 + turbulence * .55 - r / width * .65);
      }
      float flame = fall * (.37 + .24 * integrated + .22 * sin(z * 1.4 + t * 39));
      flame *= .76 + .4 * smoothstep(1., 11., z) + .29 * cos(x * 5) * exp(-abs(z) * .18);
      light += power * (V(1, .59, .69) * flame * 1.68 + V(.44, .52, 1) * flame * exp(-abs(z) * .12));
      light += V(.88, .54, .46) * power * .21 * exp(-r * .14 - abs(z) * .038);
      float vapor = (1 - smoothstep(0., 23. + .09 * z, r)) * smoothstep(9., 51., z) *
                    (1 - smoothstep(63., 144., z)) * f;
      light += V(.27, .24, .21) * vapor * power;
      uv += float2(w - .5, f - .5) * .009 * power * exp(-r * .11) * smoothstep(0., 12., z);
    }
  }
  if (t > 23.85) {
    V vent = b.c + V(-3, -3, 5);
    float along = dot(vent - b.eye, dir);
    V off = dir * along + b.eye - vent;
    float age = t - 23.85;
    float drift = clamp(-off.y, 0., age * 5.);
    float radius = 1. + drift * .29;
    float dist = length(off + V(.36 * drift, drift, .34 * drift));
    if (along > 0 && along < scene + 3 && dist < radius * 2) {
      float density = fb(tex, off.xz * .65 + float2(t, t * .8) + off.y * .31);
      light += V(.44, .48, .52) * smoothstep(.27, .74, density) *
               exp(-dist * dist / (radius * radius) - drift * .14) * smoothstep(0., .48, age) *
               (1 - smoothstep(3., 8., age));
    }
  }
  if (t > 23.92 && t < 28.) {
    float age = t - 23.92;
    V origin = b.c - 25 * b.a;
    float hit = dot(origin - b.eye, dir);
    V d = dir * hit + b.eye - origin;
    if (hit > 0 && hit < scene + 4 && abs(d.z) < 32 && d.z < 3.) {
      float width = 2.2 + age * 2. - .23 * d.z;
      float plume = exp(-dot(d.xy, d.xy) / (width * width) - abs(d.z + age * 6) * .089);
      float w = fb(tex, d.xz * .24 + float2(age * .76, age * 2.1));
      light += V(.45, .43, .4) * smoothstep(.2, .68, w) * plume * (1 - smoothstep(.1, 3.1, age)) *
               smoothstep(0., .3, age);
    }
  }
  float2 delta = float2(.32, .18) / float2(img.get_width(), img.get_height());
  V c = img.sample(clampS, uv).rgb * .5 +
        .25 * (img.sample(clampS, uv + delta).rgb + img.sample(clampS, uv - delta).rgb);
  V world = b.eye + dir * scene;
  float ao = 0;
  if (scene < 1400) {
    float2 unit = 1. / float2(img.get_width(), img.get_height());
    float2 arm = float2(1., 0.);
    for (int i = 1; i <= 12; i++) {
      arm = float2(-.737 * arm.x - .676 * arm.y, .676 * arm.x - .737 * arm.y);
      float2 off = arm * (1. + i * .82) * unit;
      float distance = .2 / max(1e-6, 1 - depth.sample(clampS, uv + off)) / dot(dir, b.f);
      float diff = (scene - distance) / scene;
      ao += smoothstep(.001, .006, diff) * (1 - smoothstep(.012, .092, diff));
    }
    c *= 1 - .037 * ao;
    V back = world - b.oldEye;
    if (length(world - b.c) < 28.) {
      V local = turn(world - b.c, V(-b.a.x, 0, b.a.z));
      back = b.oldC + turn(local, b.oldA) - b.oldEye;
    }
    float2 old =
        .5 + .5 * float2(dot(back, b.oldR) / b.d.y, -dot(back, b.oldU)) * b.d.z / dot(back, b.oldF);
    float2 vel = clamp(old - uv, -.012, .012);
    for (int i = 1; i < 6; i++)
      c += img.sample(clampS, uv + vel * (float(i) / 6.)).rgb * (1 - .037 * ao);
    c /= 6;
  }
  c+=light/(1.+.38*light);
  c*=V(.97,.992,1.01);
  if (t < 9.8) {
    float mist = fb(tex, dir.xy * 3. + float2(dir.z * 6, t * .44) + 3.);
    c = mix(c, fog, .51 * smoothstep(.39, .76, mist) * (1 - smoothstep(2., 9., t)));
  }
  c = (c - .44) * 1.048 + .44;
  c *= 1 - .15 * dot(uv - .5, uv - .5);
  c += .022 * (tex.sample(wrap, (in.pos.xy + t * 719) / 512).r - .5);
  if(b.e.w>.5){
   float2 screen=in.uv;
   float y=(1.-screen.y)*1920./b.d.y;
   if(y<240.){
    float side=smoothstep(.28,.342,abs(screen.x-.5)+.00051*(165.-y));
    float fade=(1.-smoothstep(0.,230.,y))*.86+side*.24*(1.-smoothstep(182.,186.,y));
    c*=1.-min(.94,fade);
    float4 h=hud.sample(clampS,float2(screen.x,1.-y/240.));
    c=c*(1.-h.a)+h.rgb;
   }
  }
  return float4(c, 1);
}
