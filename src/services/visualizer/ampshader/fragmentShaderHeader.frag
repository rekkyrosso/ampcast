#version 300 es
#ifdef GL_OES_standard_derivatives
#extension GL_OES_standard_derivatives : enable
#endif
#ifdef GL_ES
precision highp float;
precision highp int;
precision mediump sampler3D;
#endif
uniform vec3 iBackgroundColor;
uniform vec3 iBlackColor;
uniform vec3 iColor;
uniform vec3 iFrameColor;
uniform vec3 iResolution;
uniform float iTime;
uniform float iTimeDelta;
uniform int iFrame;
uniform float iChannelTime[4];
uniform vec3 iChannelResolution[4];
uniform vec3 iMouse;
uniform sampler2D iChannel0;
uniform sampler2D iChannel1;
uniform sampler2D iChannel2;
uniform sampler2D iChannel3;
uniform vec4 iDate;
uniform float iSampleRate; 
void mainImage(out vec4 c, in vec2 f);
out vec4 as_FragColor;
void main() {
    vec4 color = vec4(1e20);
    mainImage(color, gl_FragCoord.xy);
    as_FragColor = color;
}