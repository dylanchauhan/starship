// AppKit playback. Draw and audio clocks remain independent of the display rate.
@interface Player : MTKView <MTKViewDelegate, NSWindowDelegate>
@end
@implementation Player {
  AVAudioPlayer *audio;
  bool held[128], paused, tracking;
  double last;
  float timecode;
}
- (BOOL)acceptsFirstResponder {
  return YES;
}
- (void)start {
  NSError *error = nil;
  audio = [[AVAudioPlayer alloc] initWithContentsOfURL:[NSURL fileURLWithPath:@"sound.wav"]
                                                 error:&error];
  if (!audio)
    NSLog(@"%@", error);
  if (getenv("FLIGHT_TEST"))
    audio.volume = 0;
  [audio prepareToPlay];
  [audio play];
  self.delegate = self;
  self.preferredFramesPerSecond = 60;
  self.colorPixelFormat = MTLPixelFormatBGRA8Unorm;
  last = CACurrentMediaTime();
}
- (void)windowWillClose:(NSNotification *)note {
  [NSApp terminate:nil];
}
- (void)windowDidResignKey:(NSNotification *)note {
  memset(held, 0, sizeof held);
}
- (void)mtkView:(MTKView *)v drawableSizeWillChange:(CGSize)size {
}
- (void)seek:(float)seconds {
  timecode = fmodf(seconds + 33, 33);
  audio.currentTime = timecode;
  if (!paused)
    [audio play];
}
- (void)unlockCamera {
  if (fly)
    return;
  Uniform u = frame(timecode, 1.77778f);
  freePos = u.eye;
  yaw = atan2f(u.f.y, u.f.x);
  pitch = asinf(u.f.z);
  viewpoint=0;fly = true;
}
- (void)keyDown:(NSEvent *)e {
  int k = e.keyCode;
  if (k >= 128)
    return;
  held[k] = true;
  if (e.isARepeat)
    return;
  switch (k) {
  case 18: case 19: case 20: case 21:
    fly=tracking=false;viewpoint=k-18;zoom=1;
    azimuth=viewpoint==1?-1.95:0;elevation=viewpoint==1?.18:0;rangeM=77;break;
  case 4:displayHUD=!displayHUD;break;
  case 49:
    paused = !paused;
    if (paused)
      [audio pause];
    else
      [audio play];
    break;
  case 15:
    viewpoint=0;fly = tracking = false;
    [self seek:0];
    break;
  case 3:
    if (fly||viewpoint){viewpoint=0;fly = tracking = false;}
    else
      [self unlockCamera];
    break;
  case 17:
    [self unlockCamera];
    tracking = !tracking;
    break;
  case 46:
    audio.volume = audio.volume > 0 ? 0 : 1;
    break;
  case 123:
    [self seek:timecode - 1];
    break;
  case 124:
    [self seek:timecode + 1];
    break;
  case 53:
    [self.window close];
    break;
  case 0:
  case 1:
  case 2:
  case 13:
  case 12:
  case 14:
    [self unlockCamera];
    break;
  }
}
- (void)keyUp:(NSEvent *)e {
  if (e.keyCode < 128)
    held[e.keyCode] = false;
}
- (void)mouseDragged:(NSEvent *)e {
  if(!fly){
    if(!viewpoint){viewpoint=1;azimuth=-1.95;elevation=.18;zoom=1;}
    azimuth-=e.deltaX*.006;elevation=fmin(1.52,fmax(-1.52,elevation+e.deltaY*(viewpoint==1?.006:-.006)));return;
  }
  [self unlockCamera];
  yaw -= e.deltaX * .004;
  pitch = fmin(1.55, fmax(-1.55, pitch - e.deltaY * .004));
}
- (void)scrollWheel:(NSEvent *)e {
  if(!fly){
    if(!viewpoint){viewpoint=1;azimuth=-1.95;elevation=.18;zoom=1;}
    float d=expf(-.026*e.scrollingDeltaY);
    if(viewpoint==1)rangeM=fmin(900,fmax(8,rangeM*d));else zoom=fmin(1.32,fmax(.12,zoom*d));return;
  }
  [self unlockCamera];
  freePos += (radial(yaw) * cosf(pitch) + Z * sinf(pitch)) * float(e.scrollingDeltaY * .55);
}
- (void)drawInMTKView:(MTKView *)v {
  @autoreleasepool {
    double now = CACurrentMediaTime();
    float dt = fmin(.1, now - last);
    last = now;
    float prior = timecode;
    if (!paused) {
      timecode = audio.isPlaying ? audio.currentTime : timecode + dt;
      if (timecode >= 33) {
        viewpoint=0;fly = tracking = false;
        [self seek:0];
      }
    }
    if (fly) {
      if (tracking)
        freePos += frame(timecode, 1).center - frame(prior, 1).center;
      V forward = radial(yaw) * cosf(pitch) + Z * sinf(pitch);
      float speed = ([NSEvent modifierFlags] & NSEventModifierFlagShift) ? 106 : 17;
      freePos += dt * speed *
                 ((held[13] - held[1]) * forward + (held[2] - held[0]) * normalize(cross(forward, Z)) +
                  (held[14] - held[12]) * Z);
      freePos.z = fmaxf(1.2, freePos.z);
    }
    auto d = self.currentDrawable;
    if (!d)
      return;
    auto cmd = draw(d.texture, timecode);
    [cmd presentDrawable:d];
    [cmd commit];
  }
}
@end
int play() {
  [NSApplication sharedApplication];
  [NSApp setActivationPolicy:NSApplicationActivationPolicyRegular];
  NSRect rect = NSMakeRect(0, 0, 1152, 648);
  NSWindow *window =
      [[NSWindow alloc] initWithContentRect:rect
                                  styleMask:NSWindowStyleMaskTitled | NSWindowStyleMaskClosable |
                                            NSWindowStyleMaskMiniaturizable | NSWindowStyleMaskResizable
                                    backing:NSBackingStoreBuffered
                                      defer:NO];
  window.releasedWhenClosed = NO;
  Player *player = [[Player alloc] initWithFrame:rect device:gpu];
  window.contentView = player;
  window.delegate = player;
  window.title = @"Flight 15   /   Ship 42";
  [window center];
  [window makeKeyAndOrderFront:nil];
  [window makeFirstResponder:player];
  [NSApp activateIgnoringOtherApps:YES];
  [player start];
  if (getenv("FLIGHT_TEST")) {
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 2 * NSEC_PER_SEC), dispatch_get_main_queue(), ^{
      auto key = ^(int k) {
        NSEvent *ev = [NSEvent keyEventWithType:NSEventTypeKeyDown
                                       location:NSZeroPoint
                                  modifierFlags:0
                                      timestamp:0
                                   windowNumber:window.windowNumber
                                        context:nil
                                     characters:@" "
                    charactersIgnoringModifiers:@" "
                                      isARepeat:NO
                                        keyCode:k];
        [player keyDown:ev];
      };
      key(49);
      [player seek:23.9];
      key(19);
      auto u=frame(23.9,1.777);
      if(fabs(length(u.eye-u.center)-77)>.01)exit(4);
      key(20);if(frame(23.9,1.777).eye.z<140)exit(5);
      key(21);if(fabs(frame(23.9,1.777).eye.z-128.66)>.1)exit(6);
      key(18);
      key(3);
      key(17);
      key(13);
      V initial = freePos;
      dispatch_after(dispatch_time(DISPATCH_TIME_NOW, NSEC_PER_SEC), dispatch_get_main_queue(), ^{
        float moved = length(initial - freePos);
        fprintf(stderr, "free flight %.3f m\n", moved);
        if (!fly || moved < .001)
          exit(2);
        key(15);
        if (fly)
          exit(3);
        [NSApp terminate:nil];
      });
    });
  }
  [NSApp run];
  return 0;
}
