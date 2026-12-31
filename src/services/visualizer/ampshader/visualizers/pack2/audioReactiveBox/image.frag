// https://www.shadertoy.com/view/7fyGzw
// "audio reactive box" by wj
// "pimped up" version of mrange's "Beatboxing IIID": https://www.shadertoy.com/view/fcG3zw

// license: CC-BY-NC-SA


// License: WTFPL, author: sam hocevar, found: https://stackoverflow.com/a/17897228/418488
const vec4 hsv2rgb_K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
vec3 hsv2rgb(vec3 c) {
  vec3 p = abs(fract(c.xxx + hsv2rgb_K.xyz) * 6.0 - hsv2rgb_K.www);
  return c.z * mix(hsv2rgb_K.xxx, clamp(p - hsv2rgb_K.xxx, 0.0, 1.0), c.y);
}
// License: WTFPL, author: sam hocevar, found: https://stackoverflow.com/a/17897228/418488
//  Macro version of above to enable compile-time constants
#define HSV2RGB(c)  (c.z * mix(hsv2rgb_K.xxx, clamp(abs(fract(c.xxx + hsv2rgb_K.xyz) * 6.0 - hsv2rgb_K.www) - hsv2rgb_K.xxx, 0.0, 1.0), c.y))

//#define BLEND_COLS

float ry;
float rx;

mat2 rot(float a) { return mat2(cos(a), -sin(a), sin(a), cos(a)); }

vec3 toObjectSpace(vec3 p) {
    p.xz *= rot(ry);
    p.yz *= rot(rx);
    return p;
}

vec3 toWorldSpace(vec3 n) {
    n.yz *= rot(-rx);
    n.xz *= rot(-ry);
    return n;
}

float sdBox(vec3 p, vec3 b) {
    vec3 q = abs(p) - b;
    return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
}

float map(vec3 pObj) {
    return sdBox(pObj, vec3(1.0));
}

vec3 getBoxNormalWorld(vec3 pObj) {
    vec3 a = abs(pObj);
    vec3 nObj = vec3(0.0);
    if (a.x > a.y && a.x > a.z) {
        nObj = vec3(sign(pObj.x), 0.0, 0.0);
    } else if (a.y > a.z) {
        nObj = vec3(0.0, sign(pObj.y), 0.0);
    } else {
        nObj = vec3(0.0, 0.0, sign(pObj.z));
    }
    
    return toWorldSpace(nObj);
}

vec3 phongLight(vec3 pWorld, vec3 pObj, vec3 rd, vec3 albedo) {
    vec3 lightPos = vec3(-2., 1., -3.0);

    vec3 n = getBoxNormalWorld(pObj);
    
    vec3 lightDir = normalize(lightPos - pWorld);
    vec3 viewDir = normalize(-rd);

    float diff = max(dot(n, lightDir), 0.0);
    vec3 h = normalize(lightDir + viewDir);
    float spec = pow(max(dot(n, h), 0.0), 32.0);

    float dist = length(lightPos - pWorld);
    float atten = 1.0 / (1.0 + 0.1 * dist * dist);

    vec3 ambient = 0.5 * albedo;
    vec3 diffuse = diff * albedo;
    vec3 specular = 0.6 * spec * vec3(1.0);

    return (ambient + diffuse + specular) * atten;
}

void mainImage(out vec4 O, vec2 C) {
  float i, z, d = 9.;
  vec3 p,s, u, pWorld;
    
  ry = -iTime * 0.4;            // continuous left/right rotation
  rx = sin(iTime * 0.4) * 1.5;   // up/down swing
  
  float di = texture(iChannel0, vec2(0.8, .25)).x * .4; // z-axis displacement
  
  vec3 rayDir = normalize(vec3(C - .5 * iResolution.xy, iResolution.y));
  
  // Raymarching
  for (
      vec2 r = iResolution.xy
    ; ++i < 39. && d > 1E-3
    ; z += d = sqrt(length(p * p)) - 1.
    )
    pWorld = z * rayDir,
    pWorld.z -= 3.2 + di,
    p = toObjectSpace(pWorld);

  // tweak pattern to make it less static
   s= p;
   s.x += sin(iTime*0.3)*.41;
   s.z += cos(iTime*0.3)*.21;

  u = normalize(p * p * p); 
  
#ifdef BLEND_COLS
  u = sin(u);  // blend colors
#else
  u = u*u;   // RGB separation per side 
#endif
  float r = texture(iChannel0, vec2(0.01, .25)).x * 2.5;
  float r0 = texture(iChannel0, vec2(0.7, .25)).x * .1;
  
  if (i < 39.)
  {
      vec2 j = u.x * s.yz + u.y * s.zx + u.z * s.xy;
  
      vec3 patternColor = 1. * (r + u.xyzx).xyz 
                        * smoothstep(.4, .9-r0, texture(iChannel0, vec2(fract(length(j)), .25)).x);
                    
      O = vec4(phongLight(pWorld, p, rayDir, patternColor), 1.0);
   }
   else 
   {
      vec2 q = C / iResolution.xy, pp = -1. + 2. * q;   
      O = vec4(HSV2RGB(vec3(texture(iChannel0, vec2(0.2, .25)).x * 1.184 + .62, 0.95, .0025)) * 50., 1.)
          * smoothstep(1.7, .78, length(pp)); // Vignette background
   }
}