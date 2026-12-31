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

vec4 copy_spectrum(float x) {// workaround for ShaderToy stupidities with regard to "shared" music input
  return texture(iChannel0, vec2(x,.25));
}

float calc_spectrum(float x) {
  float  
    f=max(0.,textureLod(iChannel0,vec2(x,.25),0.).x-.3);
  f*=f;
  f*=3.;
  
  return f;
}

float calc_bass_thump() {
  float 
    e = 0.
  , p = bass_thump(iChannel2)
  ;
  for(float j=0.02;j<0.125;j+=0.025) {
    e = max(e,calc_spectrum(j)/(1.-j));
  }
  return max(.98*p,e);
}

float calc_level() {
  float 
    e = 0.
  , p =level(iChannel2)
  , c = 0.
  ;
  for(float j=0.02;j<0.8;j+=0.025,++c) {
    e += textureLod(iChannel0,vec2(j,.25),0.).x/(1.1-j);
  }
  e/=c;
  if(e>.75) e=.82;
  return max(.995*p,e);
}


float calc_linger() {
  float 
    e = level(iChannel2)
  , p = linger(iChannel2)
  ;
  return max(.998*p,e);
}


void mainImage(out vec4 O, vec2 C) {
  vec2
    r=iResolution.xy
  , q=C/r
  ;

  if(C.y<2.)
    O=vec4(calc_spectrum(q.x),0,0,1);
  else if (C.x<2.&&C.y<4.)
    O=vec4(calc_bass_thump(),0,0,1);
  else if (C.x<2.&&C.y<6.)
    O=vec4(calc_level(),0,0,1);
  else if (C.x<2.&&C.y<8.)
    O=vec4(calc_linger(),0,0,1);
  else if (C.y>=8.&&C.y<10.)// added: keep original spectrum data
    O=copy_spectrum(q.x);
  else 
    O=vec4(bass_thump(iChannel2),0,0,1)
  ;
  
  
}