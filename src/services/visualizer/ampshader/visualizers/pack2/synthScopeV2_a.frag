// https://www.shadertoy.com/view/scXBz4
// ============================================================
//  DJ D$ colour version of OneHung's SynthScope (Shadertoy 73KGW3): the beam carries a hue that runs
//  along the trace and rotates with the song, so the phosphor stores RGB instead of one intensity.
//  Buffer A  -  beam + phosphor persistence
//  iChannel0 = audio (Music / SoundCloud / Mic)   filter: nearest
//  iChannel1 = Buffer A (itself)                    filter: linear
// ============================================================

float raw(int i){ return texelFetch(iChannel0, ivec2(clamp(i,0,511),1), 0).x*2.0-1.0; }
// 5-tap binomial smoothing: hides the 8-bit stair-stepping of Shadertoy's waveform row
float wv(int i){   // DJ D$: 9-tap binomial (hats and noise smoothed away, the 808 draws clean loops)
    return (raw(i-4)+raw(i+4) + 8.0*(raw(i-3)+raw(i+3)) + 28.0*(raw(i-2)+raw(i+2)) + 56.0*(raw(i-1)+raw(i+1)) + 70.0*raw(i))*(1.0/256.0);
}
float fftBin(int b){ return texelFetch(iChannel0, ivec2(b,0), 0).x; }

float sdSeg(vec2 p, vec2 a, vec2 b, out float L){
    vec2 pa=p-a, ba=b-a; L=length(ba);
    float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-9),0.,1.);
    return length(pa-ba*h);
}
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }

void mainImage(out vec4 O, in vec2 F){
    ivec2 ip=ivec2(F);
    vec4 st = texelFetch(iChannel1, ivec2(0,0), 0);   // x=peak y=brightness z=bass w=clock
    if (iFrame<2) st=vec4(0.3,0.45,0.8,0.0);

    // ---------- state pixel ----------
    if (ip==ivec2(0,0)){
        float pk=0.0;
        for(int i=0;i<512;i+=2) pk=max(pk,abs(raw(i)));
        float bass=0., lo=0., mid=0.;
        for(int b=1;b<8;b++)   bass+=fftBin(b);
        for(int b=8;b<24;b++)  lo  +=fftBin(b);
        for(int b=24;b<90;b++) mid +=fftBin(b);
        bass/=7.; lo/=16.; mid/=66.;
        float br = 0.6*lo + 0.4*mid;
        st.x = mix(st.x, pk, pk>st.x ? 0.25 : 0.015);   // fast attack, slow release auto-gain
        st.y = mix(st.y, br, 0.12);
        st.z = mix(st.z, bass, 0.12);
        st.w += (1.0/60.0)*(0.3 + 2.0*smoothstep(BR_LO,BR_HI,st.y)); // camera clock speeds up when bright
        O=st; return;
    }

    float R = min(iResolution.x,iResolution.y);
    vec2 p = (F-0.5*iResolution.xy)/R;

    float gain = SCALE/max(st.x,0.03);
    float hot  = smoothstep(BR_LO,BR_HI,st.y);
    float yg   = mix(YGAIN_DULL, YGAIN_HOT, hot);

    float tt = st.w;
    float yaw  = TUMBLE*sin(tt*0.41);
    float pitch= TUMBLE*0.6*sin(tt*0.27+1.3);
    float roll = TUMBLE*0.3*sin(tt*0.13+0.5);
    mat2 Ry=rot(yaw), Rp=rot(pitch), Rr=rot(roll);

    vec3 I=vec3(0.0);
    vec2 prev=vec2(0);
    for(int i=2;i<510-2*TAP;i+=STEP){
        float s0=wv(i), s1=wv(i+TAP), s2=wv(i+2*TAP);
        vec3 q = vec3( s0+s1, (s0-s1)*yg, (s1-s2)*0.8 );
        q.xz = Ry*q.xz;
        q.yz = Rp*q.yz;
        q *= gain;
        vec2 cur = Rr*(q.xy/(1.0+0.6*q.z));
        if(i>2){
            float L; float d=sdSeg(p,prev,cur,L);
            float dwell = clamp(0.004/max(L,1e-5), 0.25, 2.5);   // slow beam = brighter (CRT)
            float hue = float(i)/float(510 - 2*TAP)*1.6 + tt*0.12 + 0.35*st.z;
            vec3 hc = 0.55 + 0.45*cos(6.2831*(hue + vec3(0.0, 0.33, 0.67)));
            I += hc*dwell*( exp(-d*d/(CORE_W*CORE_W)) + 0.07*exp(-d*d/(HALO_W*HALO_W)) );
        }
        prev=cur;
    }
    I *= 0.30*float(STEP);

    vec3 old = (iFrame<2) ? vec3(0.0) : texture(iChannel1, F/iResolution.xy).rgb;
    O = vec4(old*DECAY + I, 1);
}
