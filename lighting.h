// Reproject the offline lighting onto the same rigid bodies at display rate.
id<MTLTexture> lighting(float t,Uniform &ref){
 int k=t<5?140:t<7.8?384:t<10?510:t<12.6?690:t<15.6?820:t<20?1050:t<22.4?1260:t<23.7?1390:t<25.7?1480:t<28?1560:t<29.7?1730:t<31.6?1830:1950;
 static int last=-1;static id<MTLTexture> plate;
 if(last!=k){
  NSString *path=[NSString stringWithFormat:@"plates/%d.jpg",k];
  auto url=[NSURL fileURLWithPath:path];
  NSError *err=nil;
  plate=[[[MTKTextureLoader alloc] initWithDevice:gpu] newTextureWithContentsOfURL:url options:@{MTKTextureLoaderOptionSRGB:@NO} error:&err];
  last=k;
 }
 scripted=true;ref=frame(k/60.f,16.f/9);scripted=false;
 ref.env.w=plate&&!fly&&!viewpoint?1:0;
 return plate?:noiseTex;
}
