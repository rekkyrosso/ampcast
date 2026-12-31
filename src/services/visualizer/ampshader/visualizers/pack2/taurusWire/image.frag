// https://www.shadertoy.com/view/3tVBDW
//Thanks Rémi and Florine (ATI), and my mom
//wireframes method was adapted from this pjkarlik's code :
//https://www.shadertoy.com/view/WsVyRc (so thanks too)
//please spam play in buffer A sound channel if the sound doesn't load
//change MO value to true for mirror version
#define MO          false

#define R           iResolution
#define M           iMouse
#define T           iTime
#define PI          3.1415926
#define TAU         6.2831853

#define dt(speed) fract(iTime*speed)
#define looptime(speed) abs(-1.+2.*dt(speed))

#define MINDIST     .001
#define MAXDIST     20.

#define r2(a) mat2(cos(a),sin(a),-sin(a),cos(a))

const float ns = 3.;//nombre de spheres dans le taurus
const float cs = 0.6;//circles speed

//change MO value at line 6 to use it
void mo (inout vec2 p, vec2 d){
    p = abs(p)-d;
    if(p.y>p.x)p=p.yx;
}

//cercle 2D
float easeInOutExpo(float x){
return x == 0.0
  ? 0.0
  : x == 1.0
  ? 1.0
  : x < 0.5 ? pow(2.0, 20.0 * x - 10.0) / 2.0
  : (2.0 - pow(2.0, -20.0 * x + 10.0)) / 2.0;

}

float procedural_2d(vec2 uv, float r){
    const float hw = .05;
    const float s = .01;
    float size = r;
    float circle = smoothstep(hw-s,hw,
                        abs(length(uv)-size)
                        );
    return circle;
}

//formes 3D
float sdSphere( vec3 p, float s )
{
  return length(p)-s;
}

float sdTorus( vec3 p, vec2 t )
{
  vec2 q = vec2(length(p.xz)-t.x,p.y);
  return length(q)-t.y;
}

//opérateur 3D

float opSmoothUnion( float d1, float d2, float k ) {
    float h = clamp( 0.5 + 0.5*(d2-d1)/k, 0.0, 1.0 );
    return mix( d2, d1, h ) - k*h*(1.0-h); }

//globals//
float glow;

float map(vec3 p){
    float spec = texelFetch( iChannel0, ivec2(iResolution.x-1.,iResolution.y-1.), 0 ).x;
    float s = 0.6+spec;
    
    float d = p.z+4.;
    float res = d;
    
    p.xz *= r2(iTime);
    if(MO){
        mo(p.xz,vec2(0.5));
    }
    p.xy *= r2(iTime);
    
    
    //strange taurus
    d = sdTorus(p/s, vec2(2.0,0.7))*s;
    d = min(d, sdSphere(p+vec3(0.0,sin(dt(cs/2.)*TAU)*2.,0.0),0.3));
    for(float i = 0.;i<ns;++i){
        float a = i*TAU/ns;
        d = opSmoothUnion(d, sdSphere((p+2.0*s*vec3(sin(a),0.0,cos(a)))/s,.9+cos(a+iTime*3.)*.4)*s,.5);
    }

    glow += (.00095)/(.000015+pow(d,2.));
    //res = d;
    return d;
}

void ray(vec3 ro, vec3 rd,  int maxstep){
        float d =  .0;
        int i = 0;
        for(i=0;i<maxstep;i++){
            vec3 p = ro + rd * d;
            float t = map(p);
            if(abs(t)<d*MINDIST||d>MAXDIST)break;
            d += (1.1+(sin(iTime)*0.4));
        }
}

//camera setup
vec3 camera(vec3 lp, vec3 ro, vec2 uv) {
    vec3 f=normalize(lp-ro),
         r=normalize(cross(vec3(0,1,0),f)),
         u=normalize(cross(f,r)),
         c=ro+f*.75,
         i=c+uv.x*r+uv.y*u,
         rd=i-ro;
    return rd;
}

void mainImage( out vec4 O, in vec2 F ) {
    // pixel screen coordinates
    vec2 uv = (F.xy - R.xy*0.5)/R.y;
    vec3 C = vec3(0.);

    vec3 lp = vec3(0.,0.,0.);
    vec3 ro = lp + vec3(0.,0.,5.5);

    vec3 rd = camera(lp,ro,uv);
    
    ray(ro,rd, 250);
    
    C = vec3(glow*0.4); 
    C = mix(1.-C,C,procedural_2d(uv,easeInOutExpo(looptime(cs))*0.4));
    O = vec4(vec3(sqrt(C)),1.0);
}
