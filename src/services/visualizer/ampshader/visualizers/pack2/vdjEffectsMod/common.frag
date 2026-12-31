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

// #define DISABLE_FLASH


// Buffer A tracks various "beat detection" related infos derived from the original
// frequency spectrum. Below utils are used to access respective information.

float spectrum(sampler2D i, vec2 r, float x) {
  return texelFetch(i, ivec2(x*r.x,0.), 0).x;
}

float bass_thump(sampler2D i) {
  return texelFetch(i, ivec2(0.,2.), 0).x;
}

float level(sampler2D i) {
  return texelFetch(i, ivec2(0.,4.), 0).x;
}

float linger(sampler2D i) {
  return texelFetch(i, ivec2(0.,6.), 0).x;
}


float L4(vec2 p) {
  return sqrt(length(p*p));
}

// keep for use in "Attempt at VDJ effects" impl
float spectrum0(sampler2D i, vec2 r, float x) {
  return texelFetch(i, ivec2(x*r.x,9.), 0).x;
}

