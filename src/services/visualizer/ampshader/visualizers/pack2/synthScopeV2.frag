// https://www.shadertoy.com/view/scXBz4
// ============================================================
//  DJ D$ colour version of OneHung's SynthScope (Shadertoy 73KGW3)
//  Image  -  RGB phosphor, strong chromatic split on the bass, bloom, grain
//  iChannel0 = Buffer A   filter: mipmap (for bloom)  wrap: clamp
// ============================================================

vec3 I3(vec2 uv){ return texture(iChannel0, uv).rgb; }
vec3 B3(vec2 uv){ return textureLod(iChannel0, uv, 2.5).rgb*0.5 + textureLod(iChannel0, uv, 4.5).rgb*0.6; }
float hash(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*45758.5); }

void mainImage(out vec4 O, in vec2 F){
    vec2 uv = F/iResolution.xy;
    vec4 st = texelFetch(iChannel0, ivec2(0,0), 0);
    float hot = smoothstep(BR_LO, BR_HI, st.y);
    float bass = smoothstep(0.35, 0.9, st.z);
    vec2 c = uv-0.5;

    // RGB split: radial (lens) + a horizontal shove that kicks with the bass
    float ca = 0.004 + 0.006*hot + 0.010*bass;
    vec2 sh = vec2(0.006*bass, 0.0);
    vec3 e = vec3( I3(0.5+c*(1.0+ca) + sh).r, I3(0.5+c).g, I3(0.5+c*(1.0-ca) - sh).b );
    vec3 b = vec3( B3(0.5+c*(1.0+ca*2.) + sh).r, B3(0.5+c).g, B3(0.5+c*(1.0-ca*2.) - sh).b );
    if (F.x<2.0 && F.y<2.0){ e=vec3(0); b=vec3(0); }

    // phosphor: saturated colour where thin, white-hot where dense
    vec3 col = 1.0-exp(-e*2.2);
    float dens = dot(e, vec3(0.33));
    col = mix(col, vec3(1.0), smoothstep(0.6, 1.8, dens)*0.8);
    col += b*0.85;
    col *= 1.0-0.6*dot(c,c);
    col += (hash(F+fract(iTime)*91.)-0.5)*0.01;
    O = vec4(max(col,0.0),1.0);
}
