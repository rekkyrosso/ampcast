// https://www.shadertoy.com/view/f3jSDy
// CC0: Another slayradio attempt
//  Trying to do something with slayradio logo
//  This is audio reactive so get the music working by fiddling with start/stop controls

// This file is released under CC0 1.0 Universal (Public Domain Dedication).
// To the extent possible under law, mrange has waived all copyright
// and related or neighboring rights to this work.
// See <https://creativecommons.org/publicdomain/zero/1.0/> for details.

// License: Unknown, author: Matt Taylor (https://github.com/64), found: https://64.github.io/tonemapping/

// This is a multipass shader:
//  Common   - Some shared functions across passes
//  Buffer A - Audio preprocessing stage
//  Buffer B - Main effect
//  Image    - Post processing

// If you don't like the flashing effect uncomment #define DISABLE_FLASH in Common

#define ROT(a)      mat2(cos(a), sin(a), -sin(a), cos(a))

const int 
  max_iter= 77
;
const float 
  MaxDistance=4.
, MinA       =.02
, ColorOffset=2.
, PI         =3.141592654
, TAU        =2.*PI
;

const vec3 
  LightDir =normalize(vec3(1,-2,-1))
//, ColorBase=9.+vec3(3,1,0)
//, BackCol  =ColorOffset+sin(ColorBase)
;

const vec4 
, ColorBase=9.+vec4(3,1,0,0)
, BackCol  =ColorOffset+sin(ColorBase);



float L4(vec3 p) {
  return sqrt(length(p*p));
}

float L8(vec3 p) {
  p*=p;
  return sqrt(sqrt(length(p*p)));
}

// License: MIT, author: Inigo Quilez, https://iquilezles.org/articles/intersectors/
float ray_issphere4(vec3 ro, vec3 rd, float ra) {
  // Tweaked to return the inner surface
  float 
    r2 = ra*ra
  ;

  vec3
    d2 = rd*rd
  , d3 = d2*rd
  , o2 = ro*ro
  , o3 = o2*ro
  ;

  float 
    ka = 1./dot(d2,d2)
  , k3 = ka* dot(ro,d3)
  , k2 = ka* dot(o2,d2)
  , k1 = ka* dot(o3,rd)
  , k0 = ka*(dot(o2,o2) - r2*r2)
  , c2 = k2 - k3*k3
  , c1 = k1 + 2.*k3*k3*k3 - 3.*k3*k2
  , c0 = k0 - 3.*k3*k3*k3*k3 + 6.*k3*k3*k2 - 4.*k3*k1
  , p = c2*c2 + c0/3.
  , q = c2*c2*c2 - c2*c0 + c1*c1
  , h = q*q - p*p*p
  ;

  if (h<0.) return -1.;

  float 
    sh= sqrt(h)
  , s = sign(q+sh)*pow(abs(q+sh),1./3.)
  , t = sign(q-sh)*pow(abs(q-sh),1./3.)
  ;

  vec2  
    w = vec2( s+t,s-t )
  , v = vec2( w.x+c2*4.0, w.y*sqrt(3.0) )*0.5
  ;

  float 
    r = length(v)
  ;

  return abs(v.y)/sqrt(r+v.x) - c1/r - k3;
}

// License: MIT, author: Inigo Quilez, https://iquilezles.org/articles/distfunctions2d/
float box(vec2 p, vec2 b) {
  vec2 d = abs(p)-b;
  return L4(max(d,0.0)) + min(max(d.x,d.y),0.0);
}

// License: MIT, author: Inigo Quilez, https://iquilezles.org/articles/distfunctions2d/
float ring(vec2 p, vec2 n, float r, float th) {
  p.x = abs(p.x);
  p = mat2(n.x,n.y,-n.y,n.x)*p;
  return max( abs(length(p)-r)-th*.5,
              length(vec2(p.x,max(.0,abs(r-p.y)-th*.5)))*sign(p.x));
}

float slayradio(vec2 p, float r) {
  const float R  = .4;
  
  p = abs(p);
  float 
    d1 = abs(box(p,vec2(.45,.34)-R)-R)-(.06-r)
  , d2 = ring(p.yx, cos(.95+vec2(11,0)), .25, .1-r)
  , d=d1;
  
  d = min(d, d2);
  return d;
}

float slayradio(vec3 p, float h, float r) {
  float d=slayradio(p.xy,r);
  vec2  w=vec2(d,abs(p.z)-h);

  return min(max(w.x,w.y),0.) + L4(max(w,0.))-r;
}

float g_b;
float g_gd;

float df(vec3 p) {
  p.yz*=ROT(radians(30.));
  float
    d0=slayradio(p,.02,.05)
  , d1=length(p)-.10-.05*g_b
  , d
  , s=.5+.5*cos(TAU*40.*length(p.yz))
  , z=s
  ;
  z*=z; z*=z; z*=z; z*=z;
  d0+=2e-4*z;
  d=d0;
  g_gd=min(g_gd,d1);
  d=min(d,d1);
  return d;
}

vec3 normal(vec3 p) {
  vec2 e=vec2(1e-3,-1e-3);
  return normalize(
    e.xyy*df(p+e.xyy)
  + e.yyx*df(p+e.yyx)
  + e.yxy*df(p+e.yxy)
  + e.xxx*df(p+e.xxx)
  );
}

float march(vec3 P, vec3 I) {
  float 
    d
  , z=0.
  , nz=0.
  , nd=1e3
  ;
  
  int i;
  
  for(i=0;i<max_iter;++i) {
    d=df(z*I+P);
    if(d<nd) {
      nd=d;
      nz=z;
    }
    if(d<1e-3||z>MaxDistance) break;
    z+=d;
  }
  
  if(i==max_iter) {
    z=nz;
  }
  
  return z;
}

//vec3 render_inner_reflections(float A, vec3 RO, vec3 RD) {
vec4 render_inner_reflections(float A, vec3 RO, vec3 RD) {
  float
    f
  , i
  , z
  ;
  
  vec3
    n
  , p
  , r
//  , O=vec3(0)
  ;
  vec4
    O=vec4(0);
  
  
  
  for(i=0.;i<3.&&A>MinA;++i) {
    z=ray_issphere4(RO,RD,5.);
    p=z*RD+RO;
    n=-normalize(p*p*p);
    r=reflect(RD,n);
    f=1.+dot(n,RD);
    f*=f;
    if (z>0.) {
      O+=A*pow(max(0.,dot(n,LightDir)),9.)*(ColorOffset+sin(-f+ColorBase));
          O.w = 1.;// 
    } else {
      break;
    }
    A*=mix(.3,.7,f);
    RD=r;
    RO=p+2e-3*n;
  }
  
  return O;
}


//vec3 render(vec2 p2, vec3 RO, vec3 RD) {
vec4 render(vec2 p2, vec3 RO, vec3 RD) {
  float
    i
  , f
  , A=1.
  , z
  , gd
  , l=smoothstep(0.75,.80,level(iChannel1))
  ;
  vec3 
  //  o=vec3(0)
  , p
  , n
  , r
  , P=RO
//  , gcol=l*4e-5*vec3(1,2,9) // blue flash color from original shader
  ;
  
 vec4 o=vec4(0); // use transparency for later overlay  
 vec4 gcol=l*4e-5*vec4(10,6,5,0);


  const float 
    max_bounce=4.
  ;

  for(i=0.;i<max_bounce&&A>MinA;++i) {
    g_gd=1e3;
    z=march(P,RD);
    gd=g_gd*g_gd;
    if(z>=MaxDistance) break;
    p=z*RD+P;
    n=normal(p);
    r=reflect(RD,n);
    f=1.+dot(n,RD);
    f*=f;
#ifndef DISABLE_FLASH
    o+=9.*A/max(gd,1e-4)*gcol;
    o.w =1.;
#endif
    A*=mix(.3,.7,f);
    RD=r;
    P=p+.015*(n);
  }
#ifndef DISABLE_FLASH
  o+=9.*A/max(gd,1e-4)*gcol;
#endif
  
  if(i>0.&&i<max_bounce&&A>MinA)  {
    o+=render_inner_reflections(A,P,RD);
  } else if(i==0.) {
    o+=6e-4/dot(p2,p2)*BackCol;
  }
  return o;
}

void mainImage(out vec4 O, vec2 C) {
  float
    T=iTime
  ;
 
  g_b=bass_thump(iChannel1);

  vec2
    R=iResolution.xy
  , p2=(-R+2.*C)/R.y
  , t2=.13*T*vec2(sqrt(2.),1.) // rotation speed
  ;

  float s= 1.1; //  size of the assembly

  vec3 
 //   o
  , RO=normalize(vec3(.4*sin(t2),-1))
  , LA=vec3(0)
  , Z =normalize(LA-RO)
  , X =normalize(cross(Z,vec3(.2*cos(t2)+vec2(0,1.),0)))
  , Y =cross(X,Z)
  , RD=normalize(s*Z+p2.y*Y-p2.x*X)
  ;
  
  vec4 o=render(p2, RO,RD);

  o.xyz*=11.;
  
  

//  O = vec4(o,1);
  O = o;
}
