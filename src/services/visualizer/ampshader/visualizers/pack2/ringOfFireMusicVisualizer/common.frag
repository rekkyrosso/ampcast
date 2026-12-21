// https://www.shadertoy.com/view/M33XRN
#define saturate(x) clamp(x, 0.0, 1.0)
#define BPM 120.0
#define PI 3.14159265359
#define PI2 6.28318530718
#define EPS 0.0001
#define _beat (iTime * BPM / 60.0)
#define beat (mod(_beat, 32.0))
#define TAU 6.283184

bool between(float x, float from, float to) {
    return from <= x && x < to;
}

// primitives
float sdCircle(vec2 p, float r) {
	return length(p) - r;
}

float sdRect(vec2 p, vec2 b) {
    vec2 d = abs(p) - b;
    return max(d.x, d.y) + min(max(d.x, d.y), 0.0);
}

float sdTriangle(vec2 p, float size) {
    vec2 s = size * vec2(0.25, 0.43301270189);
    p.y -= size * 0.14433756729;// sqrt(3) / 12
	return sdRect(p, vec2(s.x - p.y * s.x / s.y, s.y));
}

// operations
float opSubtraction(float d1, float d2) {
    return max(-d1,d2);
}

vec2 opRep(vec2 p, vec2 c) {
	return mod(p, c) - 0.5 * c;
}

float opRep(float p, float c) {
	return mod(p, c) - 0.5 * c;
}

mat2 rot(float x)
{
    return mat2(cos(x), sin(x), -sin(x), cos(x));
}

// color
vec3 hsv2rgb(vec3 c) {
	vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
	vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
	return c.z * mix(K.xxx, saturate(p - K.xxx), c.y);
}

// https://www.shadertoy.com/view/4djSRW
vec2 hash22(vec2 p)
{
	vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973));
    p3 += dot(p3, p3.yzx+19.19);
    return fract((p3.xx+p3.yz)*p3.zy);
}

// https://www.shadertoy.com/view/3tX3R4
float remap(float val, float im, float ix, float om, float ox)
{
    return clamp(om + (val - im) * (ox - om) / (ix - im), om, ox);
}

// https://gist.github.com/mattatz/d7b8decb481947d2e37eab98aff2d0ad
// https://neort.io/art/bj2225k3p9f9psc9ovf0?index=0&origin=my_profile
float ease_in_quad(float x) {
	float t=x; float b=0.; float c=1.; float d=1.;
	return c*(t/=d)*t + b;
}
vec3 aces(vec3 x) {
    return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
    }
    
    
    
    
vec2 rotateUV(vec2 uv, float angle) 
{
    angle = angle*TAU;
    mat2 matrix = mat2(cos(angle), -sin(angle), sin(angle), cos(angle));
    
    return matrix * uv;
}


vec3 hueShift(vec3 col, float shift){
vec3 m = vec3(cos(shift), -sin(shift) * .57735, 0);
m = vec3(m.xy, -m.y) + (1. - m.x) * .33333;
return mat3(m, m.zxy, m.yzx) * col;
}

float ease_out_quad(float x) {
	float t=x; float b=0.; float c=1.; float d=1.;
	return -c *(t/=d)*(t-2.) + b;
}

float ease_in_out_quad(float x) {
	float t=x; float b=0.; float c=1.; float d=1.;
	if ((t/=d/2.)<1.) return c/2.*t*t + b;
	return -c/2. * ((--t)*(t-2.) - 1.) + b;
}

float ease_in_cubic(float x) {
	float t=x; float b=0.; float c=1.; float d=1.;
	return c*(t/=d)*t*t + b;
}