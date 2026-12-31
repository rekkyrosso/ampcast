/* SYNAPSE · Common
   48 inner + 16 outer neurons, 8 arbors each.
   Use highp and floating point buffers. */

#ifdef GL_ES
precision highp float;
precision highp int;
precision highp sampler2D;
#endif

const int ARMS = 512;
const int ROWS = ARMS/4;
const int COARSE = 72;
const int TILE = 12;
const int BANKS = 32;
const int BANDS = 19;  // 16 pitch regions, plus bass, midrange and treble
const int HISTORY = 2*ROWS;
const float PITCH = .535;
const float SPACING = 1.12;
const float LENS = .86;
const float TAU = 6.28318530718;
#ifndef LOCAL_PLAYER
const float response = 1.0;
const float palette = 0.0;
const float speed = 1.0;
const vec3 bandMix = vec3(1.0);  // bass, midrange, treble

// Shadertoy has full-size buffers. Their unused upper-right texel carries
// the pass ID, the first wiring error and a 24-bit precision check.
bool tagPixel(ivec2 p) { return all(equal(p,ivec2(iResolution.xy)-1)); }
vec4 passTag(float id, float fault) { return vec4(id,fault,1234567.,1.); }
float checkInput(highp sampler2D src, float id, float fault) {
    ivec2 size=textureSize(src,0);
    if(any(notEqual(size,ivec2(iResolution.xy)))) return fault;
    vec3 label=texelFetch(src,size-1,0).rgb;
    if(label.x!=id) return fault;
    if(label.z!=1234567.) return 9.;
    return label.y;
}
#endif

float sat(float x) { return clamp(x, 0., 1.); }
float sq(float x) { return x*x; }
float hash1(float n) {
    uint v = uint(int(n)) * 747796405u + 2891336453u;
    v = ((v >> ((v >> 28u) + 4u)) ^ v) * 277803737u;
    return float((v >> 22u) ^ v) * (1./4294967296.);
}
vec3 hash3(float n) {
    return vec3(hash1(n), hash1(n+391.), hash1(n+797.));
}
mat2 rot(float a) {
    float c=cos(a), s=sin(a);
    return mat2(c,s,-s,c);
}
float travel() { return 5.7 + .94*iTime*speed; }
vec2 path(float z) {
    return vec2(1.5*sin(.32*z)+.7*cos(.64*z), 1.4*cos(.26*z)+.42*sin(.58*z));
}
mat3 eye(float z) {
    vec3 f=normalize(vec3(path(z+3.6)-path(z), 3.6));
    vec3 h=normalize(vec3(f.z,0.,-f.x));
    vec3 v=cross(f,h);
    float a=.12*sin(z*.42)+.08*cos(z*.26);
    return mat3(h*cos(a)+v*sin(a),v*cos(a)-h*sin(a),f);
}
// Separate ID ranges keep the original neurons and the outer pair of
// staggered rows fixed in space as the window advances along the path.
float cellID(int arm) {
    if(arm<384) return floor(travel()/PITCH)+float(arm/8)-8.;
    return -256.-(floor(travel()/SPACING)+float(arm/8-48)-11.);
}
float sideFade(int index) {
    float dz=(-cellID(index*8)-256.)*SPACING-travel();
    return smoothstep(-12.32,-9.4,dz)*(1.-smoothstep(1.35,4.48,dz));
}
// An arbor has a trunk, two lateral branches and three finer twigs.
// Each has an independent first vertex. The soma has a separate slot
// outside the branch list so a crowded tile can never clip its silhouette.
const int SOMA = 102;

// Shadertoy uses the viewport size for every pass. Only small viewports
// need a different layout. Keep whole arbors together so neighbor reads
// never wrap across a scanline. The local player allocates A independently.
#ifdef LOCAL_PLAYER
const bool compactView=false;
const int sampleStep=1, sampleShift=0, segmentLimit=96, armCount=ARMS;
void initLayout() {}
#else
bool compactView=false;
int sampleStep=1, sampleShift=0, segmentLimit=96, slots=104, columns=4;
const int AUDIO_TEXELS=98*BANDS+128;
int audioStart=0, armCount=ARMS;
float invCols=.25;
void initLayout() {
    ivec2 size=ivec2(iResolution.xy);
    compactView=size.x<416 || size.y<276;
    if(!compactView) return;
    // Leave the very last pixel free for the wiring check.
    audioStart=size.x*size.y-1-AUDIO_TEXELS;
    int rows=max(0,audioStart/size.x);
    // Slots = segment endpoints + one start per twig + one soma.
    // 320x180 and larger landscape previews keep every vertex.
    if((size.x/103)*rows>=ARMS) slots=103;
    else if((size.x/55)*rows>=ARMS) { slots=55; sampleShift=1; }
    else if((size.x/31)*rows>=ARMS) { slots=31; sampleShift=2; }
    else if((size.x/21)*rows>=ARMS) { slots=21; sampleShift=2; segmentLimit=68; }
    else {
        segmentLimit=32;
        sampleShift=2;
        if((size.x/10)*rows<ARMS) sampleShift=3;
        if((size.x/6)*rows<ARMS) sampleShift=4;
        if((size.x/4)*rows<ARMS) sampleShift=5;
        slots=(32>>sampleShift)+2;
        // At icon sizes, prioritize the flight over audio history.
        if((size.x/slots)*rows<ARMS) audioStart=-1;
    }
    sampleStep=1<<sampleShift;
    columns=max(1,size.x/slots);
    invCols=1./float(columns);
    // Only icon-sized targets can run out of space for whole cells.
    if(audioStart<0) armCount=min(ARMS,(columns*(size.y-1)/8)*8);
}

// Each compact texel holds four pairs of half floats. Put lighting in
// the high half, biased away from zero so the transport float stays normal.
const float INFO_BIAS=.015625;
vec4 unpackVertex(vec4 data, bool lighting) {
    uvec4 u=floatBitsToUint(data);
    vec2 x=unpackHalf2x16(u.x), y=unpackHalf2x16(u.y);
    vec2 z=unpackHalf2x16(u.z), w=unpackHalf2x16(u.w);
    return lighting ? vec4(x.y,y.y,z.y,w.y)-INFO_BIAS : vec4(x.x,y.x,z.x,w.x);
}
#endif
ivec2 vertexAt(int arm, int v) {
#ifndef LOCAL_PLAYER
    // Compute the stride once per fragment. Half an index keeps division
    // rounding away from row boundaries. The soma fits the last compact slot.
    int row=int((float(arm)+.5)*invCols);
    return ivec2((arm-row*columns)*slots+min(v,slots-1),row);
#else
    return ivec2((arm%4)*104 + v, arm/4);
#endif
}
vec4 geometryAt(highp sampler2D src, ivec2 q) {
    vec4 data=texelFetch(src,q,0);
#ifndef LOCAL_PLAYER
    if(compactView) data=unpackVertex(data,false);
#endif
    return data;
}
vec4 lightAt(highp sampler2D src, ivec2 q) {
    vec4 data=texelFetch(src,q+ivec2(0,compactView?0:ROWS),0);
#ifndef LOCAL_PLAYER
    if(compactView) data=unpackVertex(data,true);
#endif
    return data;
}
int startAt(int k) {
    return (k>>sampleShift) + int(k>=32)+int(k>=52)+int(k>=68)+int(k>=80)+int(k>=88);
}
ivec2 coarseAt(ivec2 tile, int arm) { return tile*ivec2(16,32)+ivec2(arm%16,arm/16); }
ivec2 fineAt(ivec2 tile, int bank) { return tile*ivec2(8,4)+ivec2(bank%8,bank/8); }
int somaRow() { return 4*((int(iResolution.y)+TILE-1)/TILE); }

float defocus(float z) {
    return iResolution.y * min(.022, .011*max(0., abs(1./max(.2,z)-.225)-.065));
}
float padding(vec4 p) {
    return p.w*1.34 + 1.22 + defocus(p.z)*1.55;
}
bool touches(vec2 tile, vec4 a, vec4 b, float halfSize) {
    vec2 p=tile-a.xy, v=b.xy-a.xy;
    // Bound both the cubic curve's excursion and lateral spines.
    float w=max(padding(a),padding(b))+.17*length(v)+min(.22*length(v),1.85*max(a.w,b.w));
    if (any(greaterThan(abs(p-.5*v), .5*abs(v)+halfSize+w))) return false;
    return abs(p.x*v.y-p.y*v.x) <= halfSize*(abs(v.x)+abs(v.y)) + w*length(v);
}
