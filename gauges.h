bool displayHUD=true;
id<MTLTexture> gauges(float t,int w){
 id<MTLTexture> tex=nil;
 int h=w/8;
 if(tex.width!=w){
 auto d=[MTLTextureDescriptor texture2DDescriptorWithPixelFormat:MTLPixelFormatBGRA8Unorm width:w height:h mipmapped:NO];
 tex=[gpu newTextureWithDescriptor:d];}
 std::vector<unsigned char> bytes(w*h*4);
 auto cs=CGColorSpaceCreateDeviceRGB();
 auto g=CGBitmapContextCreate(bytes.data(),w,h,8,w*4,cs,kCGImageAlphaPremultipliedFirst|kCGBitmapByteOrder32Little);
 CGColorSpaceRelease(cs);
 CGContextScaleCTM(g,w/1920.,w/1920.);
 [NSGraphicsContext saveGraphicsState];
 NSGraphicsContext.currentContext=[NSGraphicsContext graphicsContextWithCGContext:g flipped:NO];
 auto label=[&](NSString*str,float x,float y,float size,float a){
 auto font=[NSFont fontWithName:@"DINAlternate-Bold" size:size]?:[NSFont monospacedDigitSystemFontOfSize:size weight:NSFontWeightMedium];
 NSDictionary*style=@{NSFontAttributeName:font,NSForegroundColorAttributeName:[NSColor colorWithWhite:1 alpha:a],NSKernAttributeName:@(size*.035)};
 [str drawAtPoint:NSMakePoint(x-[str sizeWithAttributes:style].width/2,y) withAttributes:style];};
 auto dial=[&](float x,NSString*name,NSString*value,NSString*unit,float ratio){
 for(int i=0;i<2;i++){
 CGContextSetRGBStrokeColor(g,1,1,1,i?.96:.24);CGContextSetLineWidth(g,4);
 CGContextAddArc(g,x,96,68,3.7,3.7-4.27*(i?fminf(1,ratio):1),1);CGContextStrokePath(g);}
 label(name,x,119,15,.78);label(value,x,73,39,1);label(unit,x,56,15,.73);};
 float vz=(base(t+.01)-base(t-.01))*50,xv=-68*(smooth(11,23,t+.01)-smooth(11,23,t-.01))*50;
 float kmh=hypotf(vz,xv)*3.6f,alt=base(t),gload=1+(smooth(13.85,14.15,t)-smooth(23.85,24.15,t))*.703;
 if(displayHUD){
 dial(156,@"SPEED",[NSString stringWithFormat:@"%.0f",kmh],@"KM/H",kmh/400);
 dial(322,@"ALTITUDE",[NSString stringWithFormat:@"%.0f",alt],@"M",alt/1500);
 dial(1764,@"G-FORCE",[NSString stringWithFormat:@"%.1f",gload],@"G",gload/3);
 int sec=10+int(t);
 label([NSString stringWithFormat:@"T+ 22:32:%02d",sec],960,70,44,1);
 label(@"STARSHIP FLIGHT 15",960,51,16,.8);
 label(@"SIMULATION",960,26,11,.63);
 CGContextSetRGBStrokeColor(g,1,1,1,.44);CGContextSetLineWidth(g,1);
 CGContextMoveToPoint(g,442,149);CGContextAddLineToPoint(g,1478,149);CGContextStrokePath(g);
 CGContextSetRGBStrokeColor(g,1,1,1,.96);CGContextSetLineWidth(g,2);
 CGContextMoveToPoint(g,442,149);CGContextAddLineToPoint(g,442+1036*t/33,149);CGContextStrokePath(g);
 CGContextAddArc(g,1600,96,65,0,6.284,0);CGContextSetRGBStrokeColor(g,1,1,1,.3);CGContextStrokePath(g);
 CGContextStrokeEllipseInRect(g,CGRectMake(1535,78,130,36));
 CGContextTranslateCTM(g,1600,96);CGContextRotateCTM(g,-1.48*(1-smooth(6,12.6,t)));
 CGContextSetRGBFillColor(g,.88,.9,.93,1);
 CGContextMoveToPoint(g,0,48);for(auto p:{CGPointMake(9,31),CGPointMake(9,-20),CGPointMake(16,-39),CGPointMake(-16,-39),CGPointMake(-9,-20),CGPointMake(-9,31)})CGContextAddLineToPoint(g,p.x,p.y);CGContextFillPath(g);
 }
 [NSGraphicsContext restoreGraphicsState];CGContextRelease(g);
 [tex replaceRegion:MTLRegionMake2D(0,0,w,h) mipmapLevel:0 withBytes:bytes.data() bytesPerRow:w*4];return tex;
}
