// https://www.shadertoy.com/view/4sVcz3
#define R iResolution.xy
#define T0(x) texture(iChannel0,x)
#define T1(x) texture(iChannel1,x)
#define T2(x) texture(iChannel2,x)
#define T3(x) texture(iChannel3,x)

vec2 light(in float t) {return vec2(sin(t*.1)+1.5,cos(t*.07)+1.5);}
