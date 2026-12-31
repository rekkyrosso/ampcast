/* Buffer B  |  0: Buffer A
   One 96-bit visibility mask per arbor and coarse tile.
   24-bit words are exactly representable in RGBA32F. */
void mainImage(out vec4 color, in vec2 coord) {
    initLayout();
    ivec2 xy=ivec2(coord);
#ifndef LOCAL_PLAYER
    if(tagPixel(xy)) {
        color=passTag(102.,checkInput(iChannel0,101.,2.));
        return;
    }
#endif
    ivec2 tile=xy/ivec2(16,32);
    color=vec4(0.);
    if(any(greaterThanEqual(tile*COARSE,ivec2(iResolution.xy)))) return;
    vec2 center=(vec2(tile)+.5)*float(COARSE);
    int arm=xy.x%16+(xy.y%32)*16;
    if(arm>=armCount) return;
    ivec2 pos=vertexAt(arm,0);
    ivec4 mask=ivec4(0);
    vec4 b=geometryAt(iChannel0,pos);
    for(int k=0;k<segmentLimit;k+=sampleStep) {
        int v=startAt(k);
        ivec2 q=pos+ivec2(v,0);
        vec4 a=b;
        if(k==32 || k==52 || k==68 || k==80 || k==88) a=geometryAt(iChannel0,q);
        b=geometryAt(iChannel0,q+ivec2(1,0));
        if(max(a.z,b.z)<.44 || min(a.z,b.z)>17.) continue;
        if(touches(center,a,b,float(COARSE)*.5)) mask[k/24]|=1<<(k%24);
    }
    color=vec4(mask);
}
