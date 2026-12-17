#import <AVFoundation/AVFoundation.h>
#import <MetalKit/MetalKit.h>
#include <random>
#include <vector>
using namespace simd;
using V = float3;
V X = {1, 0, 0}, Y = {0, 1, 0}, Z = {0, 0, 1}, O = {};
float PI = M_PI;
struct Vertex {
  V p, n;
  float4 mat;
};
std::vector<Vertex> mesh;
int group = 0;
std::mt19937 rng(42);
float randf() { return std::generate_canonical<float, 24>(rng); }
void quad(V a, V b, V c, V d, float m, float shade = 1, V n = O, V k = O) {
  if (length(n) == 0)
    n = k = normalize(cross(b - a, d - a));
  float4 f = {m, shade, float(group), 0};
  mesh.insert(mesh.end(), {{a, n, f}, {b, k, f}, {c, k, f}, {a, n, f}, {c, k, f}, {d, n, f}});
}
void beam(V a, V b, float w, float h = 0, float m = 0, float l = 1) {
  V z = normalize(b - a), x = normalize(cross(z, fabs(z.z) > .99 ? Y : Z)) * w * .5f,
    y = cross(z, x) * (h ? h / w : 1);
  for (int i = 0; i < 4; i++) {
    quad(a - x - y, a + x - y, b + x - y, b - x - y, m, l);
    V t = x;
    x = y;
    y = -t;
  }
  quad(b - x - y, b + x - y, b + x + y, b - x + y, m, l);
  quad(a - x + y, a + x + y, a + x - y, a - x - y, m, l);
}
void box(V c, float x, float y, float z, float m = 0, float l = 1) {
  beam(c - Z * z * .5f, c + Z * z * .5f, x, y, m, l);
}
V radial(float a) { return X * cosf(a) + Y * sinf(a); }
void tube(V a, V b, float r, float s, float m = 0, float l = 1, int N = 12) {
  V z = normalize(b - a), x = normalize(cross(z, fabs(z.z) > .99 ? Y : Z)), y = cross(z, x);
  auto dir = [&](float t) { return x * cosf(t) + y * sinf(t); };
  for (int i = 0; i < N; i++) {
    V u = dir(2 * PI * i / N), v = dir(2 * PI * (i + 1) / N), q = z * ((r - s) / length(b - a));
    quad(a + r * u, a + r * v, b + s * v, b + s * u, m, l, normalize(u + q), normalize(v + q));
  }
}
void rail(V a, V b) {
  for (float h : {.48f, 1.f})
    beam(a + Z * h, b + Z * h, .037);
  int n = ceil(length(a - b) / 1.5);
  for (int i = 0; i <= n; i++) {
    V p = a + (b - a) * (float(i) / n);
    beam(p, p + Z, .045);
  }
}
void ship() {
  group = 1;
  auto R = [](float z) { return 4.5f * sqrtf(fmaxf(.00005, 1 - powf(fmaxf(0, (z - 36) / 16), 2.42))); };
  for (float z = 0; z < 52; z += .25)
    tube(z * Z, (z + .25f) * Z, R(z), R(z + .25), 1, 1, 144);
  for (int sign : {-1, 1}) {
    V D = Y * sign;
    for (int front : {0, 1}) {
      float lo = front ? 42 : .35, hi = front ? 49.7 : 14, span = front ? 6.1 : 9;
      V a = D * (front ? 2.2 : 4) + Z * lo, b = D * span + Z * (lo + .8f),
        c = D * (span - .32f) + Z * (hi - (front ? 4 : 6)), d = D * (front ? 1.7 : 3.85) + Z * hi;
      V offset = X * (front ? -1.45f : 0);
      a += offset;
      b += offset;
      c += offset;
      d += offset;
      V p[] = {a, b, c, d};
      for (int i = 0; i < 4; i++) {
        V u = p[i], v = p[(i + 1) % 4];
        quad(u - X * .23f, v - X * .23f, v + X * .23f, u + X * .23f, 2, .8);
        tube(u, v, .24, .24, 2, .8);
      }
      for (int j : {-1, 1}) {
        V e = X * (.23f * j);
        quad(a + e, b + e, c + e, d + e, j > 0 ? 2 : 3, .85, X * j, X * j);
      }
      tube(a, d, .58, .33, 3);
      for (int i = 0; i < 7; i++) {
        V q = a + (d - a) * (i / 7.f);
        tube(q, q + .14f * Z, .59, .59, 2);
      }
    }
    V pin = D * 4.36f + Z * 39;
    tube(pin, pin + D * 1.04f, .36, .36, 3);
    box(pin + D * .92f, .84, .17, .85, 2);
    V p = -X * 4.09f + D * 1.79f;
    tube(p + Z * 1.5f, p + Z * 34, .285, .265, 3);
    tube(p + Z * 34, p + Z * 35, .265, .01, 3);
    for (int i = 2; i < 34; i += 2)
      tube(p + Z * i, p + Z * (i + .09f), .305, .305, 0, 1.25);
  }
  for (int s : {-1, 1}) {
    for (int i = 0; i < 7; i++) {
      V p = radial(s * (2.1f + .025f * i)) * 4.49f;
      tube(p + Z * 4, p + Z * (26 + i), .045, .045, 3, 1, 6);
    }
    for (int i = 0; i < 22; i++) {
      V p = radial(s * 1.48f) * 4.5f + Z * (i * 1.55f + 2);
      box(p, .29, .08, .52, 2);
    }
  }
  for (int i = 0; i < 6; i++) {
    V p = radial(i * PI / 3) * ((i % 2) ? 2.94f : 1.14f);
    float r = i % 2 ? 1.32 : .7;
    tube(p + .03f * Z, p + 2.5f * Z, r, .35, 2);
    tube(p, p + .1f * Z, r, r, 3);
    if (!(i % 2))
      tube(p, p + Z * .1f, .68, .68, 5);
  }
  tube(Z * 2.45f, Z * 2.46f, 4.49, .001, 2, 1, 96);
}
void tower() {
  group = 0;
  V C = -24 * X;
  for (int i = 0; i < 4; i++) {
    V a = C + X * (i < 2 ? -7 : 7) + Y * (i == 1 || i == 2 ? 7 : -7);
    V u = (i == 0 ? Y : i == 1 ? X : i == 2 ? -Y : -X);
    tube(a, a + Z * 141, .89, .86, 0, 1.22, 24);
    for (int j = 0; j < 10; j++) {
      V p = a + Z * (14 * j);
      beam(p, p + 14 * u, .92, 1.18);
      beam(p, p + 14 * u + 14 * Z, .64);
      beam(p + 14 * u, p + 14 * Z, .62);
      for (int k = 0; k < 7; k++)
        beam(p + 2 * k * u, p + 2 * k * u + 2 * u + Z * ((k % 2) ? -1 : 1) + 1.7f * Z, .14);
      beam(p + 2 * Z, p + 14 * u + 2 * Z, .24);
      V edge = p + normalize(a + 7 * u - C) * 1.1f;
      beam(edge, edge + 14 * u, 1.6, .17);
      rail(edge, edge + 14 * u);
      tube(p, p + .45f * Z, 1, 1);
      box(p + Z * 1.25f, .32, .32, .3, 6);
    }
  }
  for (int i = 0; i < 15; i++) {
    V p = C + Y * (i * .57f - 4) - X * 3;
    tube(p, p + Z * 140, .22, .22, 3);
  }
  box(C, 5, 5, 140, 0, .55);
  box(C + Z * 142, 16, 16, 6, 0, 1.18);
  for (int i = 0; i < 45; i++)
    box(C + X * 8 + Y * (i * .35f - 7.8f) + Z * 142, .13, .1, 6);
  for (int s : {-1, 1}) {
    V D = Y * s;
    rail(C + D * 7.8f - X * 8 + Z * 145, C + D * 7.8f + X * 8 + Z * 145);
    for (int j = 0; j < 4; j++) {
      V p = C + X * 8 + D * (4 + j * .38f);
      tube(p, p + Z * 141, .15, .15, 2);
    }
    box(C + X * 8 + D * 5 + Z * 121, 3, 4, 15, 0, .62);
    group = s > 0 ? 2 : 3;
    V p = -16 * X + 5 * D + Z * 126.695f;
    for (float y : {0.f, 2.15f}) {
      V q = p + y * D;
      beam(q, q + X * 24, .48, .64, 0, .51);
      beam(q - 7 * Z, q + X * 24 - Z * 2, .43, .45, 0, .48);
      for (int k = 0; k < 8; k++) {
        V a = q + 3 * k * X, b = a + 3 * X, c = a - Z * (7 - .625f * k),
          d = b - Z * (7 - .625f * (k + 1));
        beam(a, c, .29);
        beam(k % 2 ? a : b, k % 2 ? d : c, .32);
        beam(a, a + X * 3 + D * ((y == 0) ? 2.15f : -2.15f), .18);
      }
    }
    beam(p + .36f * Z + X * 8, p + .36f * Z + X * 23, .68, .17, 0, 1.58);
    rail(p + D * 2.15f, p + D * 2.15f + 24 * X);
    for (int j = 0; j < 24; j++) {
      V c = p + j * X;
      beam(c, c + D * 2.1f, .1, .12, 0, .65);
      if (j % 3 == 0)
        beam(c - Z * (7 - .20833f * j), c - Z * (7 - .20833f * j) + D * 2.15f, .2);
    }
    for (int j = 0; j < 5; j++) {
      V c = p - D * .22f - Z * (.52f + j * .129f);
      tube(c, c + 23 * X, .051, .051, 3, 1, 8);
    }
    for (int j = 0; j < 6; j++)
      tube(p - 7 * Z + D * (j * .25f), p + D * (j * .25f), .17, .17, 3);
    group = 0;
  }
}
void pad() {
  for (int i = 0; i < 3; i++) {
    V origin = V{32.f, 45.f + 80 * i, 0};
    for (int j = 0; j < 11; j++) {
      V p = origin + Y * (j * 6);
      for (int k = 0; k < 2; k++) {
        V a = p + X * (k * 12);
        tube(a, a + Z * 7, 2.7, 2.7, 0, 1.6, 24);
        tube(a + Z * 7, a + Z * 7.6f, 2.7, .01, 0, 1.8, 24);
        tube(a + Z * 6.2f, a + Z * 6.4f, 2.75, 2.75, 0, .8, 24);
      }
    }
    for (int k = 0; k < 5; k++) {
      V p = origin + X * (4 + k * .67f) + Z * 2;
      tube(p, p + Y * 65, .27, .27, 3);
    }
    box(origin + X * 28 + Y * 28 + Z * 3, 9, 54, 6, 0, .77);
    box(origin + X * 28 + Y * 28 + Z * 6, 9.4, 55, .33, 0, 1.46);
  }
  for (int i = 0; i < 34; i++) {
    V p = X * (92 + randf() * 44) + Y * (randf() * 410 - 110);
    box(p + Z * 1.5f, 5, 12, 3, 0, .94);
    box(p + Z * 3, 5.4, 12.6, .18, 0, 1.51);
  }

  for (int k = 0; k < 4; k++) {
    V corner = V{-205.f, -16.f + 17 * k, 0};
    for (int j = 0; j < 12; j++) {
      V p = corner + X * (j * 11);
      for (int i = 0; i < 6; i++) {
        V a = p + Y * (i * 2) + Z * 2;
        tube(a, a + 10 * X, .88, .88, 0, 1.44, 16);
        tube(a, a - .6f * X, .88, .01, 0, 1.45);
        tube(a + 10 * X, a + 10.6f * X, .88, .01, 0, 1.45);
        for (float t : {2.f, 8.f})
          box(a + X * t - Z * 1.2f, .4, 1.2, 1.6);
      }
    }
  }
  for (int i = 0; i < 52; i++) {
    V p = V{-68, -142, 0} + Y * (i * 4);
    beam(p, p + Z * 5, .34);
    beam(p + Z * 4, p + Z * 4 + X * 18, .39);
    for (float d : {0.f, 6.f, 12.f, 18.f})
      beam(p + X * d, p + X * d + Z * 5, .26);
  }
  for (int i = 0; i < 140; i++) {
    V p = X * (randf() * 216 - 215) + Y * (randf() * 235 - 115);
    if (length(p) < 34)
      continue;
    box(p + Z * .9f, 4.5, 2, 1.8, 0, .65 + randf());
    box(p + Z * 1.8f, 3.65, 1.9, .16, 0, 1.6);
  }
  for (int i = 0; i < 180; i++) {
    V p = X * (randf() * 630 - 480) + Y * (randf() * 620 - 310);
    if (length(p) < 72 || p.x > 55 || fabs(p.y + 68) < 16 || fabs(p.x + 76) < 16 ||
        fabs(p.y - 132) < 16 || (p.y > 50 && p.y < 104 && p.x > -220 && p.x < -60))
      continue;
    float h = 2 + randf() * 7, w = 6 + randf() * 20;
    box(p + Z * h * .5f, w, 9, h, 0, .6 + randf());
    box(p + h * Z, w + .4, 9.3, .25, 0, 1.65);
    for (int j = 0; j < 5; j++)
      box(p + Z * h + X * (j - 2) * w * .17f, 1.45, 6, .64, 0, 1.2);
  }
  for (int i = 0; i < 18; i++) {
    V p = -X * (80 + 13 * (i % 9)) + Y * (70 + 15 * (i / 9));
    tube(p, p + Z * 24, 5, 5, 0, 1.85, 32);
    tube(p + Z * 24, p + Z * 25, 5, .001, 0, 1.9, 32);
    for (int j = 2; j <= 24; j += 3)
      tube(p + Z * j, p + Z * (j + .1f), 5.06, 5.06);
  }
  for (int i = 0; i < 14; i++) {
    V p = X * (-48 - i * .54f) + Y * 160 + Z * 2;
    tube(p, p - Y * 325, .22, .22, 3);
  }
  for (int i = 0; i < 24; i++) {
    V p = radial(i * PI / 12);
    beam(p * 15, p * 10 + Z * 10, 3, 4, 0, .68);
    beam(p * 10 + Z * 10, radial((i + 1) * PI / 12) * 10 + Z * 10, 3, 3, 2);
  }
}
struct Uniform {
  V eye, f, r, u, center, axis;
  float4 data, env;
  V oldEye, oldF, oldR, oldU, oldC, oldA;
};
float smooth(float a, float b, float t) {
  float s = fmin(1, fmax(0, (t - a) / (b - a)));
  return s * s * (3 - 2 * s);
}
float base(float t) {
  float q = fmax(0, 24 - t);
  if (q <= 10)
    return 88.5 + 3.45 * q * q;
  return 433.5 + (q - 10) * 69;
}
V freePos;
float yaw, pitch;
bool fly = false;
int viewpoint=0;
float rangeM=77,azimuth=-1.9,elevation=.18,zoom=1;
bool scripted=false;
Uniform frame(float t, float aspect) {
  float q = fmax(0, 24 - t),
        angle = 1.48 * (1 - smooth(6, 12.6, t)) - .085 * smooth(11, 12.6, t) * (1 - smooth(12.6, 16, t));
  float j = smooth(6.0, 6.4, t) * (1 - smooth(23.94, 24.3, t));
  float shake = j * .009 * sin(t * 106) + .07 * expf(-4 * fabsf(t - 24)) * sin(22 * t);
  V a = Z * cosf(angle) + X * sinf(angle),
    c = Z * (base(t) + 25 + shake) + X * (68 * (1 - smooth(11, 23, t))) + Y * shake;
  V eye, aim = c;
  float fov;
  if (t < 5) {
    eye = c + V{48, -237, -132} + Y * (t * 22);
    fov = 14;
    aim += X * (t - 2) * 2.8f + Z * (t - 2) * 2.f;
  } else if (t < 7.8) {
    eye = c + V{-34, -49, -24} + X * ((t - 5) * 10);
    aim += a * (8 - (t - 5) * 4);
    fov = 25;
  } else if (t < 15.6) {
    eye = c + V{94, 160, -54} + - Y * (t - 10) * 6;
    fov = 32;
    aim -= 8 * a;
  } else if (t < 20) {
    eye = V{121, -270, 4};
    aim -= Z * (t - 15.6f) * 4;
    fov = 25;
  } else if (t < 22.4) {
    eye = c + V{42, -56, -30};
    aim -= Z * 15;
    fov = 25;
  } else if (t >= 23.7 && t < 25.7) {
    eye = V{81, -107, 49};
    aim = V{-6, 0, 109} - Z * (t - 23.7f);
    fov = 34;
  } else if (t < 28) {
    eye = V{-12, -15, 144};
    aim = V{0, 0, 131} + Z * fminf(4, (base(t) - 88.5) * .44);
    fov = 79;
  } else {
    eye = V{-146, -192, 151} + (X * 9 + Y * 6) * (t - 28);
    aim = V{-12, 0, 94};
    fov = 33;
  }
  aim += (X * sinf(t * 18) + Y * sinf(t * 22) + Z * cosf(t * 25)) * (.014f + j * .053f);
  V f = normalize(aim - eye);
  if (!scripted && viewpoint) {
    if(viewpoint==1) eye=c+rangeM*(radial(azimuth)*cosf(elevation)+Z*sinf(elevation));
    else if(viewpoint==2) eye=V{-15,-7.85,141.65};
    else {
      float theta=-.53f*(1-smooth(20,23.94,t));
      eye=V{-16,-5,128.66}+radial(theta)*9.f-1.55f*radial(theta+PI/2);
    }
    f=normalize(c-eye);
    if(viewpoint>1)f=radial(atan2f(f.y,f.x)+azimuth)*cosf(fminf(1.55,fmaxf(-1.55,asinf(f.z)+elevation)))+Z*sinf(fminf(1.55,fmaxf(-1.55,asinf(f.z)+elevation)));
    fov=(viewpoint==1?52:86)*zoom;
  } else if (!scripted && fly) {
    eye = freePos;
    f = radial(yaw) * cosf(pitch) + Z * sinf(pitch);
    fov = 58;
  }
  V r = normalize(cross(f, Z)), u = cross(r, f);
  return {eye,
          f,
          r,
          u,
          c,
          a,
          {t, aspect, 1 / tanf(fov * PI / 360), j},
          {.53f * (1 - smooth(20, 23.94, t)), shake, 0, 0}};
}
id<MTLDevice> gpu;
id<MTLCommandQueue> queue;
id<MTLBuffer> geo;
id<MTLRenderPipelineState> sky, solid, post;
id<MTLDepthStencilState> testDepth;
id<MTLTexture> color, depth, noiseTex;
id<MTLRenderPipelineState> shadowPass;
id<MTLTexture> shadowMap;
void setup() {
  gpu = MTLCreateSystemDefaultDevice();
  if (!gpu) {
    fprintf(stderr, "Metal unavailable\n");
    exit(1);
  }
  queue = [gpu newCommandQueue];
  NSError *err = nil;
  id<MTLLibrary> lib = [gpu newLibraryWithSource:[NSString stringWithContentsOfFile:@"film.metal"
                                                                           encoding:NSUTF8StringEncoding
                                                                              error:&err]
                                         options:nil
                                           error:&err];
  if (!lib) {
    NSLog(@"%@", err);
    exit(1);
  }
  auto pipeline = [&](NSString *v, NSString *f, bool d) {
    auto p = [MTLRenderPipelineDescriptor new];
    p.vertexFunction = [lib newFunctionWithName:v];
    p.fragmentFunction = [lib newFunctionWithName:f];
    p.colorAttachments[0].pixelFormat = MTLPixelFormatBGRA8Unorm;
    if (d)
      p.depthAttachmentPixelFormat = MTLPixelFormatDepth32Float;
    NSError *e = nil;
    auto ps = [gpu newRenderPipelineStateWithDescriptor:p error:&e];
    if (!ps) {
      NSLog(@"%@", e);
      exit(1);
    }
    return ps;
  };
  auto shadowDesc = [MTLRenderPipelineDescriptor new];
  shadowDesc.vertexFunction = [lib newFunctionWithName:@"vs"];
  shadowDesc.depthAttachmentPixelFormat = MTLPixelFormatDepth32Float;
  shadowPass = [gpu newRenderPipelineStateWithDescriptor:shadowDesc error:&err];
  if (!shadowPass) {
    NSLog(@"%@", err);
    exit(1);
  }
  sky = pipeline(@"full", @"sky", true);
  solid = pipeline(@"vs", @"surface", true);
  post = pipeline(@"full", @"grade", false);
  auto ds = [MTLDepthStencilDescriptor new];
  ds.depthCompareFunction = MTLCompareFunctionLess;
  ds.depthWriteEnabled = YES;
  testDepth = [gpu newDepthStencilStateWithDescriptor:ds];
  ship();
  size_t first = mesh.size();
  tower();
  size_t last = mesh.size();
  for (size_t i = first; i < last; i++) {
    auto v = mesh[i];
    if (v.mat.z == 0) {
      v.p += Y * 305 - X * 75;
      mesh.push_back(v);
    }
  }
  pad();
  if(getenv("EXPORT_SCENE")){
    FILE *fp=fopen("geometry.bin","wb");
    fwrite(mesh.data(),sizeof(Vertex),mesh.size(),fp);fclose(fp);
    fp=fopen("motion.bin","wb");
    for(int i=0;i<1980;i++){Uniform u=frame(i/60.f,16.f/9);fwrite(&u,16,8,fp);}
    fclose(fp);exit(0);
  }
  geo = [gpu newBufferWithBytes:mesh.data()
                         length:mesh.size() * sizeof(Vertex)
                        options:MTLResourceStorageModeShared];
  auto nd = [MTLTextureDescriptor texture2DDescriptorWithPixelFormat:MTLPixelFormatR8Unorm
                                                               width:512
                                                              height:512
                                                           mipmapped:NO];
  noiseTex = [gpu newTextureWithDescriptor:nd];
  std::vector<unsigned char> n(512 * 512);
  for (auto &v : n)
    v = randf() * 255;
  [noiseTex replaceRegion:MTLRegionMake2D(0, 0, 512, 512)
              mipmapLevel:0
                withBytes:n.data()
              bytesPerRow:512];
}
id<MTLTexture> buffer(int w, int h, bool d = false) {
  auto desc = [MTLTextureDescriptor
      texture2DDescriptorWithPixelFormat:d ? MTLPixelFormatDepth32Float : MTLPixelFormatBGRA8Unorm
                                   width:w
                                  height:h
                               mipmapped:NO];
  desc.usage = MTLTextureUsageRenderTarget | MTLTextureUsageShaderRead;
  return [gpu newTextureWithDescriptor:desc];
}
#include "gauges.h"
#include "lighting.h"
id<MTLCommandBuffer> draw(id<MTLTexture> out, float t) {
  int w = out.width, h = out.height;
  if (color.width != w || color.height != h) {
    color = buffer(w, h);
    depth = buffer(w, h, true);
  }
  Uniform data = frame(t, float(w) / h);
  Uniform prior = frame(fmaxf(0, t - .00833f), float(w) / h);
  if (length(prior.eye - data.eye) > 5)
    prior = data;
  data.oldEye = prior.eye;
  data.oldF = prior.f;
  data.oldR = prior.r;
  data.oldU = prior.u;
  data.oldC = prior.center;
  data.oldA = prior.axis;
  auto cmd = [queue commandBuffer];
  id<MTLTexture> hud=gauges(t,w);
  data.env.w=displayHUD;
  Uniform ref;auto plate=lighting(t,ref);
  if (!shadowMap)
    shadowMap = buffer(4096, 4096, true);
  {
    auto pass = [MTLRenderPassDescriptor renderPassDescriptor];
    pass.depthAttachment.texture = shadowMap;
    pass.depthAttachment.loadAction = MTLLoadActionClear;
    pass.depthAttachment.clearDepth = 1;
    pass.depthAttachment.storeAction = MTLStoreActionStore;
    auto e = [cmd renderCommandEncoderWithDescriptor:pass];
    data.env.z = 1;
    [e setVertexBytes:&data length:sizeof(data) atIndex:1];
    [e setRenderPipelineState:shadowPass];
    [e setDepthStencilState:testDepth];
    [e setVertexBuffer:geo offset:0 atIndex:0];
    [e drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:mesh.size()];
    [e endEncoding];
    data.env.z = 0;
  }
  for (int i = 0; i < 2; i++) {
    auto pass = [MTLRenderPassDescriptor renderPassDescriptor];
    auto col = pass.colorAttachments[0];
    col.texture = i ? out : color;
    col.loadAction = MTLLoadActionDontCare;
    col.storeAction = MTLStoreActionStore;
    if (!i) {
      pass.depthAttachment.texture = depth;
      pass.depthAttachment.loadAction = MTLLoadActionClear;
      pass.depthAttachment.clearDepth = 1;
      pass.depthAttachment.storeAction = MTLStoreActionStore;
    }
    auto e = [cmd renderCommandEncoderWithDescriptor:pass];
    [e setVertexBytes:&data length:sizeof(data) atIndex:1];
    [e setFragmentBytes:&data length:sizeof(data) atIndex:1];
    [e setFragmentTexture:noiseTex atIndex:0];
    [e setFragmentTexture:hud atIndex:4];
    [e setFragmentTexture:plate atIndex:5];
    [e setFragmentBytes:&ref length:sizeof(ref) atIndex:2];
    [e setFragmentTexture:shadowMap atIndex:3];
    if (i) {
      [e setFragmentTexture:color atIndex:1];
      [e setFragmentTexture:depth atIndex:2];
    }
    [e setRenderPipelineState:i ? post : sky];
    [e drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:3];
    if (!i) {
      [e setRenderPipelineState:solid];
      [e setDepthStencilState:testDepth];
      [e setVertexBuffer:geo offset:0 atIndex:0];
      [e drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:mesh.size()];
    }
    [e endEncoding];
  }
  return cmd;
}
int play();
int main(int argc, char **argv) {
  @autoreleasepool {
    if (argc == 1 && [NSBundle.mainBundle.bundlePath hasSuffix:@".app"])
      [NSFileManager.defaultManager changeCurrentDirectoryPath:NSBundle.mainBundle.resourcePath];
    setup();
    if (argc == 1)
      return play();
    int w = atoi(argv[1]), h = w * 9 / 16, count = atoi(argv[3]);
    float start = atof(argv[2]), dt = argc > 4 ? atof(argv[4]) : 1.f / 60;
    std::vector<char> pixels(w * h * 4);
    id<MTLTexture> dst[3];
    id<MTLCommandBuffer> cmds[3];
    for (auto &v : dst)
      v = buffer(w, h);
    for (int i = 0; i < count + 2; i++)
      @autoreleasepool {
        if (i < count) {
          auto cmd = draw(dst[i % 3], start + i * dt);
          cmds[i % 3] = cmd;
          [cmd commit];
        }
        if (i >= 2) {
          int k = (i - 2) % 3;
          [cmds[k] waitUntilCompleted];
          if (cmds[k].error) {
            NSLog(@"%@", cmds[k].error);
            return 1;
          }
          [dst[k] getBytes:pixels.data()
               bytesPerRow:w * 4
                fromRegion:MTLRegionMake2D(0, 0, w, h)
               mipmapLevel:0];
          fwrite(pixels.data(), 1, pixels.size(), stdout);
        }
        if (i % 120 == 0)
          fprintf(stderr, "frame %d / %d\n", i, count);
      }
  }
  return 0;
}
#include "replay.h"
