/* Image  |  0: Buffer D. Mipmap / Clamp gives the widest glow.
   Linear and Nearest use a compact glow computed from the original pixels. */
#ifndef LOCAL_PLAYER
bool hasFilteredLevels() {
    // Buffer D puts a known signature at (0,0). With a non-mip sampler,
    // even a high explicit LOD still reads that same sharp texel.
    vec3 tag=texelFetch(iChannel0,ivec2(0),0).rgb;
    vec3 sample3=textureLod(iChannel0,.5/iResolution.xy,3.).rgb;
    vec3 diff=abs(sample3-tag);
    return max(diff.x,max(diff.y,diff.z))>.0001 && dot(sample3,vec3(1.))>.0001;
}
vec3 compactGlow(ivec2 pixel) {
    // Two overlapping Gaussian profiles. Sample every texel under the
    // kernel, so a bright one-pixel fiber cannot leave detached copies.
    ivec2 end=ivec2(iResolution.xy)-1;
    vec3 sum=vec3(0.);
    for(int y=-7;y<=7;y++) for(int x=-7;x<=7;x++) {
        float r2=float(x*x+y*y);
        if(r2>60.) continue;
        float weight=.023*exp2(-.24*r2)+.0086*exp2(-.043*r2)*(1.-smoothstep(29.,61.,r2));
        sum+=texelFetch(iChannel0,clamp(pixel+ivec2(x,y),ivec2(0),end),0).rgb*weight;
    }
    return sum;
}
#endif
vec3 diffuse(vec2 uv, float level) {
    // A central tap and two rings avoid the four lobes of a diagonal box.
    vec2 d=exp2(level)/iResolution.xy;
#ifndef LOCAL_PLAYER
    // Shadertoy can default to Repeat. Keep the coarser level of the
    // trilinear pair inside the image even for a non-power-of-two frame.
    vec2 border=.5/max(vec2(1.),floor(iResolution.xy*exp2(-ceil(level))));
    vec2 center=clamp(uv,border,1.-border);
#else
    vec2 center=uv;
#endif
    vec3 sum=textureLod(iChannel0,center,level).rgb*2.;
    vec2 direction=vec2(.8660254,.5);
    for(int i=0;i<12;i++) {
        vec2 tap=direction*d*(i<6 ? .78 : 1.53);
        vec2 pos=uv+tap;
#ifndef LOCAL_PLAYER
        pos=clamp(pos,border,1.-border);
#endif
        sum+=textureLod(iChannel0,pos,level).rgb*(i<6 ? 1. : .42);
        direction=mat2(.5,.8660254,-.8660254,.5)*direction;
        if(i==5) direction=vec2(1.,0.);
    }
    return sum/10.52;
}
vec3 grade(vec3 c, float theme) {
    if(theme==1.) return vec3(c.r*.62+c.b*.56,c.g*.31+c.r*.17,c.b*1.23+c.r*.58);
    if(theme==2.) return vec3(c.b*.88+c.r*.35,c.g*.45+c.r*.4,c.b*.18+c.r*.055);
    return c;
}
// A continuous grade on one exposure. Bright fibers begin to change
// before the surrounding haze. Integer endpoints reproduce the still looks.
vec3 develop(vec3 c, vec3 glow) {
    float phase=mod(palette,3.);
    float t=fract(phase);
    float base=floor(phase);
    vec3 a=grade(c,base);
    if(t==0.) return a;
    vec3 b=grade(c,mod(base+1.,3.));
    float light=smoothstep(.004,.102,dot(glow,vec3(.25,.5,.25)));
    t=smoothstep(0.,1.,t+(.88*light-.44)*t*(1.-t));
    return sqrt(mix(a*a,b*b,t));
}
#ifndef LOCAL_PLAYER
// A short pixel-font message names the tab, input number and expected source.
int glyph(int code,int i) {
    if(code==1) return int[9](27566,23407,31140,0,11245,0,31599,3640,11245)[i]; // BUF A 0=A
    if(code==2) return int[9](27566,23407,31140,0,27566,0,31599,3640,11245)[i]; // BUF B 0=A
    if(code==3) return int[9](27566,23407,31140,0,31015,0,31599,3640,11245)[i]; // BUF C 0=A
    if(code==4) return int[9](27566,23407,31140,0,31015,0,11415,3640,27566)[i]; // BUF C 1=B
    if(code==5) return int[9](27566,23407,31140,0,27502,0,31599,3640,11245)[i]; // BUF D 0=A
    if(code==6) return int[9](27566,23407,31140,0,27502,0,11415,3640,31015)[i]; // BUF D 1=C
    if(code==7) return int[9](29847,24557,31023,0,0,0,31599,3640,27502)[i]; // IMG   0=D
    if(code==9) return int[9](0,0,31140,31716,29647,29671,0,0,0)[i]; //   FP32   
    return 0;
}
vec3 showFault(vec2 coord, int code) {
    float unit=max(1.,floor(min(iResolution.x/49.,iResolution.y/16.)));
    vec2 q=(coord-.5*iResolution.xy)/unit;
    ivec2 p=ivec2(floor(vec2(q.x,-q.y)+vec2(17.5,2.5)));
    if(p.x>=0 && p.x<36 && p.y>=0 && p.y<5 && p.x%4<3) {
        int k=14-p.y*3-p.x%4;
        if(((glyph(code,p.x/4)>>k)&1)==1) return vec3(.6,.95,1.);
    }
    return vec3(.024,.056,.10)+vec3(.03,.08,.1)*exp(-.023*dot(q,q));
}
int setupFault() {
    if(any(notEqual(textureSize(iChannel0,0),ivec2(iResolution.xy)))) return 7;
    vec3 flag=texelFetch(iChannel0,ivec2(0),0).rgb*4096.;
    if(any(greaterThan(abs(flag.xy-vec2(3.,7.)),vec2(.1)))) return 7;
    return int(flag.z+.5)-1;
}
#endif
void mainImage(out vec4 color, in vec2 coord) {
#ifndef LOCAL_PLAYER
    int fault=setupFault();
    if(fault!=0) {
        color=vec4(showFault(coord,fault),1.);
        return;
    }
#endif
    vec2 uv=coord/iResolution.xy;
    float l=max(0.,log2(iResolution.y/780.));
    vec3 base=textureLod(iChannel0,uv,0.).rgb;
    vec3 light;
#ifndef LOCAL_PLAYER
    if(!hasFilteredLevels()) light=compactGlow(ivec2(coord));
    else
#endif
    {
        light=diffuse(uv,l+1.)*.39+diffuse(uv,l+2.25)*.34+
              diffuse(uv,l+3.5)*.33+diffuse(uv,l+4.75)*.39+diffuse(uv,l+6.)*.39;
    }
    vec3 c=develop(base+.91*light,light);
    c*=.76*(1.-1.15*dot(uv-.5,uv-.5));
    c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);
    c=pow(c,vec3(.48));
    float grain=fract(52.982*fract(dot(coord,vec2(.06711056,.00583715))));
    color=vec4(c+.012*(grain-.5),1.);
}
