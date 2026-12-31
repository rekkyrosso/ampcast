const int MAX_MARCHING_STEPS = 128;
const float EPSILON = 0.001; //small amt

//SDFs
float sphereSDF(vec3 p, float s) {
  return length(p) - s;
}

float displacement(vec3 p, float a) {
  float angle = iTime;
  float fp_dist = 8.0;
  vec3 fp = vec3(fp_dist*sin(angle),fp_dist*cos(angle),0.0); //focus point
  float diff = length(p-fp);
  diff *= 0.1;
  
  float d = (a*0.7)*(diff*sin(p.x) + diff*sin(p.y) + diff*0.4*sin(p.z));
  return d;
}

float sceneSDF(vec3 p, float freq) {
  float s = sphereSDF(p,8.0);
  
  float d = displacement(p, freq);
  return s+d;
}

//Ray marching + Lighting
vec3 calcNorm(vec3 p, float freq) {
  return normalize(
    vec3(
      sceneSDF(vec3(p.x+EPSILON,p.y,p.z), freq)-sceneSDF(vec3(p.x-EPSILON,p.y,p.z), freq),
      sceneSDF(vec3(p.x,p.y+EPSILON,p.z), freq)-sceneSDF(vec3(p.x,p.y-EPSILON,p.z), freq),
      sceneSDF(vec3(p.x,p.y,p.z+EPSILON), freq)-sceneSDF(vec3(p.z,p.y,p.z-EPSILON), freq)
    )
  );
}

float raymarch(in vec3 eye, in vec3 dir, in float freq, in float start, in float end) {
  float t = start;

  for(int i=0; i<MAX_MARCHING_STEPS; i++) {
    float d = sceneSDF(eye+t*dir, freq);
    if(d<EPSILON) {
      return t; //inside sdf
    }
    t += d;
    if(t>=end){
      return end;
    }
  }
      return end;
}

vec3 rayDirection(float fov, vec2 size, vec2 pixelCoord) {
  vec2 xy = pixelCoord - size*0.5;     //map to -1,1
  float z = size.y * 0.5 * tan(radians(fov)*0.5);
  return normalize(vec3(xy, -z));
}

vec3 lighting(in vec3 p, in vec3 normal, in vec3 lightp) {
  vec3 lightDir = normalize(lightp - p);
  float intensity = max(0.0, dot(lightDir,normalize(normal)));
  
  vec3 colour = vec3(1.0,0.0,1.0);
  int steps = 2;
  colour *= max(ceil(intensity*float(steps))/(float(steps)),0.0);
  return colour;
}

vec3 background_rings(vec2 st, float freq) {
  vec3 colour = vec3(0.0);
  float r = 0.5;
  float dist = length(st) - r;
  dist += 1.5*(sin(0.1*freq*st.x)+sin(0.1*freq*st.y));


  float speed = iTime+(15.0*freq);
  colour.b += step(cos(dist*0.2-speed)+1.2, 0.5); 
  return colour;
}

void mainImage( out vec4 fragColor, in vec2 fragCoord ) {//main
  vec2 st = fragCoord;
  vec3 dir = rayDirection(45.0, iResolution.xy, st);
  vec3 eye = vec3(0.0,0.0,12.0);
  float low_freq = texture(iChannel0, vec2(0.0, 0.1)).r;
  
  float dist = raymarch(eye, dir, low_freq, 0.0, 100.0);
  vec3 p = eye + dist*dir;
  vec3 n = calcNorm(p, low_freq);
  float angle = 0.7*iTime;
  vec3 light_p = vec3(12.0*cos(angle),12.0*sin(angle),0.1); //focus point

  vec3 c1 = background_rings(st, low_freq);

  vec3 colour = c1; //bg
  if(dist < (100.0-EPSILON)) {
    colour = lighting(p,n,light_p);
  }
  fragColor = vec4(colour,1.0);
}
