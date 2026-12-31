/* Buffer A  |  0: Buffer A (previous frame)   1: Music or Mic
   Full size: rows 0..127 geometry, 128..255 properties, 256..274 audio.
   Browse: paired vertex data followed by a contiguous audio history.
   The history clock runs at 50 Hz, independent of display refresh. */

#ifndef LOCAL_PLAYER
bool historyReady=false;
#endif
vec4 memory(int x, int band) {
#ifndef LOCAL_PLAYER
    if(!historyReady) return vec4(0.);
    if(compactView) {
        if(audioStart<0) return vec4(0.);
        int index=audioStart+(x>=100 ? 98*BANDS+x-100 : band*98+x);
        int w=int(iResolution.x);
        return texelFetch(iChannel0,ivec2(index%w,index/w),0);
    }
#endif
    return texelFetch(iChannel0,ivec2(x,HISTORY+band),0);
}
float amplitude(int bin) {
    if(textureSize(iChannel1,0).x<512) return 0.;
    return texelFetch(iChannel1,ivec2(bin,0),0).r;
}

// Frequency bins are in dB. Measure upward motion *before* pooling so a
// kick can break through a bass note that's already at the band's peak.
vec2 bandValue(int band) {
    float f=44100./max(iSampleRate,32000.);
    float lo=pow(1.47,float(band))*f;
    float hi=band==15 ? 512. : 1.47*lo;
    // Keep the narrow bands on the same side of each crossover as
    // their broad detector, including at non-44.1 kHz sample rates.
    if(band==4) hi=ceil(8.*f);
    if(band==5) lo=ceil(8.*f);
    if(band==11) hi=ceil(96.*f);
    if(band==12) lo=ceil(96.*f);
    if(band==16) { lo=1.; hi=ceil(8.*f); }
    if(band==17) { lo=ceil(8.*f); hi=ceil(96.*f); }
    if(band==18) { lo=ceil(96.*f); hi=512.; }
    int first=clamp(int(floor(lo)),1,511);
    int end=clamp(int(ceil(hi)),first+1,512);
    vec2 high=vec2(0.), avg=vec2(0.);
    for(int x=first;x<end;x++) {
        float a=amplitude(x);
        float reference=memory(100+x/4,0)[x%4];
        vec2 s=vec2(a, max(0.,a-reference-.019)*smoothstep(.07,.19,a));
        high=max(high,s);
        avg+=s;
    }
    avg/=float(end-first);
    float motion=band<16 ? mix(avg.y,high.y,.23) : avg.y+.125*high.y;
    return vec2(mix(avg.x,high.x,.55),motion);
}
vec4 listen(ivec2 p) {
    int band=p.y-HISTORY;
    float dt=clamp(iTimeDelta,0.,.12);
    if(p.x>=100) {
        int x=4*(p.x-100);
        vec4 spectrum=vec4(amplitude(x),amplitude(x+1),amplitude(x+2),amplitude(x+3));
        return mix(memory(p.x,0),spectrum,1.-exp(-dt*20.));
    }
    float tick=memory(97,0).x + dt*50.;
    if(p.x==97) return vec4(fract(tick),0.,0.,1.);
    if(p.x>1) return memory(max(1,p.x-int(tick)),band);

    vec4 slow=memory(0,band), prev=memory(1,band);
    vec2 measured=bandValue(band);
    float peak=max(.22,max(slow.y*exp(-dt*.13),measured.x));
    float level=sat((measured.x-.085)/(peak-.085))*smoothstep(.085,.32,measured.x);
    float mean=mix(slow.z,level,1.-exp(-dt*2.6));
    float floorFlux=mix(slow.w,measured.y,1.-exp(-dt*2.));
    if(p.x==0) return vec4(measured.x,peak,mean,floorFlux);

    float threshold=(band==16 ? .016 : band<16 ? .043 : .029)+slow.w*1.18;
    float sensitivity=mix(1.55,1.,smoothstep(.19,.42,peak));
    float rise=smoothstep(threshold,threshold+(band==16 ? .066 : .125),measured.y*sensitivity);
    // Let an attack build for 35 ms, then force a release before retriggering.
    float age=min(.5,prev.z+dt);
    float rest=band==16 ? .165 : (band==18 ? .074 : .11);
    if(prev.w>=.01 && age>.035 && age<rest) rise=0.;
    if(rise>.13 && (age>=rest || prev.w<.01)) age=0.;
    float release=band==16 ? 12.5 : (band==18 ? 24. : 16.);
    float hit=max(rise,prev.y*exp(-dt*release));
    float tone=level*(.08+.48*smoothstep(.015,.35,level-mean));
    return vec4(tone,hit,age,max(level,prev.w*exp(-dt*2.9)));
}
vec2 impulse(float delay, int band) {
    float u=clamp(1.+50.*delay-memory(97,0).x,1.,95.);
    return mix(memory(int(u),band), memory(int(u)+1,band), fract(u)).xy;
}

vec3 cell(float id) {
    vec3 h=hash3(id*17.+681.);
    if(id < -128.) {
        // Place the cell relative to a fixed point on the flight path.
        // The tangent there anticipates bends while retaining real parallax.
        float key=-id-256.;
        float anchor=key*SPACING;
        float side=mod(key,2.)*2.-1.;
        float height=mod(floor(key*.5),2.)*2.-1.;
        vec3 pos=vec3(path(anchor),anchor)+eye(anchor)*
            vec3(side*(3.85+1.12*h.x),height*(.25+2.53*h.y),5.08+1.06*h.z);
        vec2 radial=pos.xy-path(pos.z);
        pos.xy+=radial*max(0.,2.52/max(.001,length(radial))-1.);
        return pos;
    }
    float z=(id+.7*h.z)*PITCH;
    float a=id*2.39996+1.55*(h.x-.5);
    float r=1.13+3.25*pow(h.y,1.52);
    return vec3(path(z)+r*vec2(cos(a),sin(a)),z);
}
float cellSize(float id) { return .158+.118*hash1(id*57.+109.); }

vec3 branchNoise(float t,float seed) {
    float n=floor(t);
    return mix(hash3(n+seed),hash3(n+1.+seed),smoothstep(0.,1.,fract(t)))-.5;
}
// Roughness falls off at successively smaller scales. The two ends are pinned
// so outgoing axons can meet the next cell without seams.
vec3 grow(vec3 a, vec3 b, float t, float seed) {
    float bend=4.*t*(1.-t);
    vec3 wiggle=.27*branchNoise(t*2.1,seed+101.)
               +.07*branchNoise(t*4.6,seed+135.)
               +.018*branchNoise(t*9.,seed+172.)
               +.004*branchNoise(t*16.,seed+210.);
    vec3 bow=hash3(seed+70.)-.5;
    return mix(a,b,t)+length(b-a)*(.50*bow*bend+wiggle*(1.-sq(1.-bend)));
}
vec3 forkEnd(vec3 root, vec3 end, float seed, float extent) {
    vec3 d=normalize(end-root);
    vec3 side=normalize(cross(d,hash3(seed)-.5));
    return root+normalize(d*1.17 + side*(.49+hash1(seed+6.)))*extent;
}

#ifndef LOCAL_PLAYER
int originalVertex(int slot) {
    if(slot==slots-1) return SOMA;
    // The first point of each branch remains independent of its parent.
    int branch=int(slot>=(32>>sampleShift)+1)+int(slot>=(52>>sampleShift)+2)
              +int(slot>=(68>>sampleShift)+3)+int(slot>=(80>>sampleShift)+4)
              +int(slot>=(88>>sampleShift)+5);
    return (slot-branch)*sampleStep+branch;
}
vec4 packVertex(vec4 point, vec4 info) {
    info+=INFO_BIAS;
    return uintBitsToFloat(uvec4(packHalf2x16(vec2(point.x,info.x)),
        packHalf2x16(vec2(point.y,info.y)),packHalf2x16(vec2(point.z,info.z)),
        packHalf2x16(vec2(point.w,info.w))));
}
#endif
void mainImage(out vec4 color, in vec2 coord) {
    ivec2 p=ivec2(coord);
    initLayout();
    color=vec4(0.);
    int arm, v;
#ifndef LOCAL_PLAYER
    if(!compactView && (p.y>=HISTORY+BANDS || p.x>=416) && !tagPixel(p)) return;
    // The first frame after a resize may contain a blank buffer or a
    // cropped copy of the old one. Never interpret that geometry as sound.
    ivec2 sizeNow=ivec2(iResolution.xy);
    bool sameSize=all(equal(textureSize(iChannel0,0),sizeNow));
    vec3 stamp=sameSize ? texelFetch(iChannel0,sizeNow-1,0).rgb : vec3(0.);
    historyReady=stamp.x==101. && stamp.z==1234567.;
    if(tagPixel(p)) {
        // Keep the diagnostics for missing inputs and the other three
        // passes, but allow an unstamped feedback buffer to initialize.
        bool wrong=!sameSize;
        if(sameSize && !historyReady) {
            vec2 origin=texelFetch(iChannel0,ivec2(0),0).rg*4096.;
            wrong=stamp.x==102. || stamp.x==103. || all(equal(origin,vec2(3.,7.)));
        }
        color=passTag(101.,wrong && iFrame>0 ? 1. : 0.);
        return;
    }
    if(compactView) {
        int i=p.y*int(iResolution.x)+p.x-audioStart;
        if(audioStart>=0 && i>=0) {
            ivec2 pos=i<98*BANDS ? ivec2(i%98,i/98) : ivec2(100+i-98*BANDS,0);
            color=listen(pos+ivec2(0,HISTORY));
            return;
        }
        arm=p.y*columns+p.x/slots;
        if(arm>=armCount || p.x>=columns*slots) return;
        v=originalVertex(p.x%slots);
    } else
#endif
    {
        if(p.y>=HISTORY) {
            if((p.y<HISTORY+BANDS && p.x<=97) ||
               (p.y==HISTORY && p.x>=100 && p.x<228)) color=listen(p);
            return;
        }
        if(p.x>=416) return;
        arm=(p.y%ROWS)*4+p.x/104;
        v=p.x%104;
    }
    int axis=arm%8;
    float id=cellID(arm);
    float seed=id*83.+float(axis)*627.+1719.;
    float size=cellSize(id);
    vec3 root=cell(id);
    float k=float(axis);
    float az=k*2.39996+TAU*hash1(id*267.+27.);
    float lat=(k-3.5)*.238+.21*(hash1(seed+5.)-.5);
    vec3 dir=vec3(vec2(cos(az),sin(az))*sqrt(1.-lat*lat),lat);
    dir.yz=rot(TAU*hash1(id*31.+33.))*dir.yz;
    dir.xz=rot(TAU*hash1(id*51.+89.))*dir.xz;
    // Some cells grow a long dominant process with a fan of shorter dendrites.
    float dominant=hash1(id*141.+37.);
    dir.y+=dominant*.36;
    vec3 end=root+dir*(1.84+2.12*hash1(seed+11.)+(axis==4 ? dominant*1.07 : 0.));
    if(axis==2) end=cell(id+3.);
    if(axis==6) end=cell(id+5.);
    if(arm>=384) {
        if(axis==2) end=cell(floor(root.z/PITCH)+1.);
        if(axis==6) end=cell(id-2.);
    }

    bool soma=axis==0 && v==SOMA;
    int twig=v<33 ? 0 : v<54 ? 1 : v<71 ? 2 : v<84 ? 3 : v<93 ? 4 : 5;
    int base=twig==0 ? 0 : twig==1 ? 33 : twig==2 ? 54 : twig==3 ? 71 : twig==4 ? 84 : 93;
    int count=twig==0 ? 32 : twig==1 ? 20 : twig==2 ? 16 : twig==3 ? 12 : 8;
    float t=sat(float(v-base)/float(count));
    vec3 a=root;
    float distanceAlong=0.;
    float branchSeed=seed;
    if(twig>0) {
        float side=twig==1 || twig==4 ? 1. : twig==2 || twig==5 ? 2. : 3.;
        branchSeed=seed+340.*side;
        float split=floor(1.+side*5.+hash1(branchSeed+49.)*6.)/32.;
        a=grow(root,end,split,seed);
        distanceAlong=split*length(end-root);
        end=forkEnd(a,end,branchSeed+41.,(.96+hash1(branchSeed+3.))*(1.37-.16*side));
        if(twig>=4) {
            float steps=side==1. ? 20. : 16.;
            float cut=floor((.28+.42*hash1(branchSeed+8.))*steps)/steps;
            vec3 b=grow(a,end,cut,branchSeed);
            distanceAlong+=cut*length(end-a);
            branchSeed+=1649.;
            end=forkEnd(b,end,branchSeed+41.,.59+.55*hash1(branchSeed+17.));
            a=b;
        }
    }
    vec3 world=grow(a,end,t,branchSeed);
    distanceAlong+=t*length(end-a);
    float u=hash1(branchSeed+float(v)+3005.);
    float small=twig>=4 ? .58 : 1.;
    float width=.0105*(1.15-.78*t)*small;
    if(twig==0) {
        width=.016*(1.27-.91*t)+size*.39*exp(-distanceAlong*5.67);
        if(axis==2 || axis==6) width+=.004+.043*exp(-length(world-end)*6.);
    }
    float bead=smoothstep(.78,1.,u);
    float bulge=.86+bead*.32+.13*u;
    if(twig!=0 || (axis!=2 && axis!=6)) {
        bulge*=mix(1.,.23+.84*bead,smoothstep(.82,1.,t));
    }
    width*=mix(1.,bulge,smoothstep(.15,.42,distanceAlong))*(.79+.35*hash1(branchSeed+92.));
    if(soma) {
        world=root;
        distanceAlong=0.;
        width=size;
    }

    if(compactView || p.y<ROWS) {
        float z=travel();
        vec3 cam=(world-vec3(path(z),z))*eye(z);
        float project=iResolution.y*LENS/max(.36,cam.z);
        color=vec4(.5*iResolution.xy+project*cam.xy,cam.z,width*project);
    }
    if(compactView || p.y>=ROWS) {
        float rnd=hash1(id*113.+706.);
        int band=min(15,int(rnd*16.));
        float delay=distanceAlong*(.105+.108*hash1(seed+77.));
        float gain=band<5 ? bandMix.x : band<12 ? bandMix.y : bandMix.z;
        vec2 note=impulse(delay,band)*gain;
        vec2 bass=impulse(delay*.62,16)*bandMix.x;
        vec2 mids=impulse(delay,17)*bandMix.y;
        vec2 air=impulse(.012*distanceAlong,18)*bandMix.z;
        float rhythm=memory(1,16).y*bandMix.x;
        vec3 levels=vec3(memory(1,16).w,memory(1,17).w,memory(1,18).w)*bandMix;
        float ensemble=max(levels.x,max(levels.y,levels.z));
        float role=hash1(seed+42.);
        float tint=hash1(id*131.+552.);
        // A brief pulse at the soma is followed by a
        // separate outbound packet. Melodic notes select a subset of fibers.
        float rootPulse=exp(-2.9*distanceAlong);
        float kick=rhythm*rootPulse*(.87+.54*rnd);
        float axon=(axis==2 || axis==6) ? .98 : .08+.41*role;
        float impulseTrain=bass.y*axon*(1.-rootPulse);
        float melody=(note.x*.58+note.y*.95)*(.25+.75*role);
        // Different pitches can follow separate routes through the same cell.
        int pitch=5+int(mod(id*3.+k,7.));
        vec2 partial=impulse(delay,pitch)*bandMix.y;
        melody=max(melody,.53*partial.y+.38*partial.x);
        float snare=mids.y*(.04+.58*smoothstep(.52,.88,role));
        if(soma) {
            melody=.16*note.x+.38*note.y;
            snare=mids.y*(.12+.39*smoothstep(.36,.86,rnd));
        }
        // Cymbals reach distal swellings immediately. Sharply gate their
        // blue-white highlights to avoid keeping entire branches lit.
        float sparkle=bead*air.y*smoothstep(.16,.55,distanceAlong)*(.5+.5*role);
        float clock=iTime*.23+hash1(id*773.+45.)-.30*delay;
        float wave=pow(.5+.5*cos(TAU*clock),15.);
        float idle=.049+.071*hash1(id*633.+51.)+.54*wave*(1.-.88*sat(ensemble*response));
        float heat=idle+response*(kick+impulseTrain+melody+snare);
        vec4 info=vec4(heat,tint,soma ? -1. : distanceAlong,bead*.25+response*sparkle);
#ifndef LOCAL_PLAYER
        if(compactView) { color=packVertex(color,info); return; }
#endif
        color=info;
    }
}
