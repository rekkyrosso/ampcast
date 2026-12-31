/* Buffer D  |  0: Buffer A  1: Buffer C
   Projected tapered fibers, translucent somata, suspended matter and haze.
   Output is linear HDR. Use mipmap sampling on this buffer in Image. */

float rand2(vec2 p) {
    vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
}
float noise(vec2 p) {
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(rand2(i),rand2(i+vec2(1,0)),f.x),
               mix(rand2(i+vec2(0,1)),rand2(i+1.),f.x), f.y);
}
float fbm(vec2 p) {
    return noise(p)*.56+noise(p*2.17+3.)*.27+noise(p*4.33)*.12+noise(p*9.)*.05;
}
vec3 plasma(float x) {
    vec3 cool=mix(vec3(.021,.22,1.),vec3(.08,1.,.94),smoothstep(.02,.62,x));
    vec3 warm=mix(vec3(1.,.046,.012),vec3(1.,.32,.036),smoothstep(.64,1.,x));
    return mix(cool,warm,smoothstep(.61,.67,x));
}
vec3 medium(vec3 rd, float z) {
    vec2 p=rd.xy/rd.z;
    float f=fbm(p*2.7+path(z)*.17+z*.035);
    float w=fbm(4.5*p+f*1.7+z*.052);
    float haze=pow(sat(f*.58+.78*w),3.);
    float shaft=exp(-sq((p.x-.34*p.y+.32)*1.57));
    vec3 fog=mix(vec3(.004,.011,.052),vec3(.005,.145,.23),sat(.15+.86*shaft+p.y*.44));
    fog*=.25+haze*(.6+1.2*shaft);
    fog+=vec3(.038,.012,.061)*smoothstep(.35,.9,w)*(.65+p.x);
    fog+=vec3(.012,.055,.12)*exp(-dot(p,p)*6.);
    fog*=.131;
    // Near and far motes are anchored in world space, with individual lens blur.
    float zz=z/1.15;
    for(int i=0;i<11;i++) {
        float layer=floor(zz)+float(i)+1.;
        float d=(layer-zz)*1.15;
        vec2 grid=(path(z)+p*d)*2.52+layer*31.;
        vec2 id=floor(grid);
        float h=rand2(id);
        vec2 pos=vec2(h,rand2(id+71.))*.76+.12;
        vec2 q=(fract(grid)-pos)*.341/d;
        float r=(.0013+.0041*sq(h))/d;
        float blur=.0012+.013*abs(1./d-.25);
        float scale=r*r+blur*blur;
        float mote=exp(-dot(q,q)/scale)*r*r/scale;
        mote*=smoothstep(.18,1.,d)*(1.-smoothstep(6.,12.,d));
        fog+=plasma(rand2(id+2.))*mote*(.075+1.55*pow(rand2(id-3.),5.));
    }
    return max(fog,vec3(.00021,.00031,.0015));
}

// Somata are continuous fields, independent of the tiled fiber lists.
float mergeShell(float a, float b, float width) {
    return min(a,b)-sq(max(width-abs(a-b),0.))*(.25/width);
}

vec3 somaLight(int cell, vec2 uv, vec4 center, vec4 info, float blur, out float cover) {
    float seed=info.y;
    float heat=min(1.75,info.x);
    float radius=center.w;
    float detail=smoothstep(8.,38.,radius)*(1.-smoothstep(.04,.16,blur));
    vec3 hue=plasma(seed);
    // A flattened, asymmetric soma. Blend the actual first sections of the
    // projected dendrites into its membrane, including their exit directions.
    vec2 p=rot(seed*49.)*uv;
    p*=vec2(.97,1.18+.19*sin(seed*31.));
    float n=fbm(p*2.25+seed*44.);
    float d=length(p)-.87+.36*(n-.5)+.095*p.y*sin(4.1*p.x+seed*13.);
    float exitLight=0.;
    for(int j=0;j<8;j++) {
        vec4 end=geometryAt(iChannel0,vertexAt(cell*8+j,max(1,3>>sampleShift)));
        vec2 branch=(end.xy-center.xy)/radius;
        float len=length(branch);
        branch*=min(1.,1.67/max(.001,len));
        float t=sat(dot(uv,branch)/max(.001,dot(branch,branch)));
        float lateral=length(uv-branch*t);
        float root=lateral-mix(.44,.064,sqrt(t));
        d=mergeShell(d,root,.27);
        exitLight=max(exitLight,exp(-lateral*12.)*t);
    }
    float feather=max(.013,blur);
    cover=(1.-smoothstep(-feather,feather,d))*(1.-smoothstep(1.14,1.66,length(uv)));
    if(cover<=.0001) return vec3(0.);

    vec2 inside=p+vec2(.094*cos(81.*seed),.14*sin(seed*142.));
    float tissue=fbm(inside*10.+n*3.+seed*73.);
    float fine=noise(inside*38.+tissue*2.3+seed*157.);
    float grain=mix(.5,.32*fine+.68*tissue,detail);
    float rim=exp(-abs(d+.035)*mix(11.,30.,detail));
    float lip=exp(-abs(d+.11)*17.);
    float height=sqrt(sat(-1.7*d));
    vec3 normal=normalize(vec3(uv+.18*(grain-.5),height+.07));
    float key=sat(dot(normal,vec3(-.63,.68,.38)));
    float shine=pow(key,17.);
    float ducts=pow(.5+.5*cos(51.*n+18.*tissue+8.*length(p)),7.);
    float granules=detail*pow(smoothstep(.64,.99,fine),2.);
    float vesicles=detail*smoothstep(.77,.9,noise(inside*15.+n));
    float transmission=(.08+.43*height)*(.28+1.86*grain*grain);
    float fibrils=.18*ducts*detail+.67*granules+.22*vesicles;
    vec3 membrane=hue*(transmission*(.12+heat*.46)+fibrils*(.25+heat*.43)
                  +rim*(.13+.43*key)+.06*lip+.25*exitLight*(.52+heat));
    membrane+=vec3(.36,.57,.71)*(.20*shine+.19*rim*key);

    // Offset nucleus and nucleolus, with an emitting boundary. The center
    // stays translucent so its internal structure survives strong notes.
    vec2 nu=inside*vec2(1.14,.96)+.136*(n-.5)+.045*(tissue-.5);
    float r=length(nu);
    float shell=r-.369+.065*(tissue-.5)*detail;
    float nuclear=1.-smoothstep(-.056-feather,.03+feather,shell);
    float ring=exp(-abs(shell)*mix(15.,40.,detail));
    float dotLight=exp(-sq(length(nu-vec2(.084,-.053))/.107));
    float chromatin=pow(sat(.5+.43*cos(31.*tissue+13.*n)),3.)*detail;
    vec3 interior=hue*(.034+.086*chromatin+.13*grain)*(.71+heat);
    vec3 body=mix(membrane,interior,nuclear*.91)+hue*ring*(.19+.33*grain);
    float flash=heat*(.54+.84*heat);
    float energy=(.06+flash)*(.46*ring+.58*exp(-r*r*4.)+.33*exitLight);
    energy+=(.29+1.28*flash)*dotLight;
    return body+hue*energy+vec3(1.,.87,.68)*energy*.14*min(energy,2.2);
}

vec3 somata(vec2 coord, out vec3 cellLight, out float opacity, out float depth) {
    vec3 haze=vec3(0.);
    cellLight=vec3(0.);
    opacity=0.;
    depth=40.;
    ivec4 mask=ivec4(texelFetch(iChannel1,ivec2(coord)/TILE+ivec2(0,somaRow()),0));
    int slot=0;
    for(int hit=0;hit<64;hit++) {
        while(slot<4 && mask[slot]==0) slot++;
        if(slot>=4) break;
        int bit=mask[slot]&(-mask[slot]);
        mask[slot]^=bit;
        int i=16*slot+int(log2(float(bit))+.5);
        ivec2 q=vertexAt(i*8,SOMA);
        vec4 p=geometryAt(iChannel0,q);
        float z=p.z;
        if(z<.46 || z>=14.) continue;
        vec2 uv=(coord-p.xy)/p.w;
        float r2=dot(uv,uv);
        if(r2>100.) continue;
        vec4 s=lightAt(iChannel0,q);
        float fade=smoothstep(.46,1.55,z)*(1.-smoothstep(10.,14.,z));
        if(i>=48) fade*=sideFade(i);
        float distant=smoothstep(3.1,9.8,z);
        float transmission=exp(-.026*z*z)*fade;
        float energy=min(1.68,s.x);
        float glow=.12*exp(-.68*r2)+.036*exp(-.077*r2);
        haze+=plasma(s.y)*glow*(.064+energy*(.46+energy))*transmission*(1.-.94*distant);
        if(r2>2.76) continue;
        float blur=(.87+defocus(z))/p.w;
        float cover;
        // Distance attenuates emission before tone mapping and removes fine
        // hot spots before they can alias into a large defocused highlight.
        s.x*=1.-.83*distant;
        vec3 lit=somaLight(i,uv,p,s,min(blur,.48),cover);
        float fog=transmission*(1.-.76*distant);
        lit=mix(lit,vec3(.045,.12,.19),distant*.50)*fog;
        cover*=fade*(1.-.87*distant);
        if(cover<.001) continue;
        if(z<depth) {
            cellLight=mix(cellLight,lit,cover);
            depth=z;
        } else {
            cellLight+=lit*(1.-opacity)*cover;
        }
        opacity+=cover*(1.-opacity);
    }
    return haze;
}

// Match the derivative on either side of an internal joint. Keeping each
// interval's endpoints fixed preserves the positions of branching points.
vec2 turn(vec2 edge, vec2 neighbor) {
    vec2 diff=neighbor*sqrt(dot(edge,edge)/max(.00001,dot(neighbor,neighbor)))-edge;
    return diff*min(.50,.64*sqrt(dot(edge,edge)/max(.00001,dot(diff,diff))));
}
vec2 curve(vec2 a, vec2 edge, vec2 m, vec2 n, float t) {
    return a+t*edge+t*(1.-t)*mix(m,-n,t);
}
vec2 derivative(vec2 edge, vec2 m, vec2 n, float t) {
    return edge+m*((1.-t)*(1.-3.*t))+n*(t*(3.*t-2.));
}

void mainImage(out vec4 color, in vec2 coord) {
    initLayout();
#ifndef LOCAL_PLAYER
    // A tiny signature in one corner lets Image distinguish a missing D
    // from a correctly connected dark frame without relying on alpha.
    if(all(equal(ivec2(coord),ivec2(0)))) {
        float fault=checkInput(iChannel0,101.,5.);
        if(fault==0.) fault=checkInput(iChannel1,103.,6.);
        color=vec4(vec3(3.,7.,fault+1.)/4096.,1.);
        return;
    }
#endif
    vec2 uv=(coord-.5*iResolution.xy)/iResolution.y;
    vec3 rd=eye(travel())*vec3(uv/LENS,1.);
    vec3 cellLight;
    float opacity, cellDepth;
    vec3 bg=medium(rd,travel())+somata(coord,cellLight,opacity,cellDepth);
    ivec2 tile=ivec2(coord)/TILE;
    vec3 strands=vec3(0.);
    float density=0.;
    float nearest=40.;
    vec3 surface=vec3(0.);
    float solid=0.;
    for(int bank=0;bank<BANKS;bank++) {
        ivec4 list=ivec4(texelFetch(iChannel1,fineAt(tile,bank),0));
        if(list.x==0) continue;
        vec3 best=vec3(0.);
        float weightMax=0.;
        bool dense=list.x<0;
        if(dense) list=-list-1;
        int slot=0, bits=0, run=0;
        while(true) {
            int index;
            if(dense) {
                // A range can include extra candidates, rejected below by
                // the same curve coverage tests as the compact path.
                if(bits==0) {
                    while(slot<4 && list[slot]==0) slot++;
                    if(slot>=4) break;
                    int firstBit=list[slot]&(-list[slot]);
                    list[slot]^=firstBit;
                    run=16*(slot*24+int(log2(float(firstBit))+.5));
                    bits=16;
                }
                index=run++;
                bits--;
                // Only dense lists include skipped segments. The 96 indices
                // per arm are a multiple of every supported sample step.
                if(index%96>=segmentLimit || (index & (sampleStep-1))!=0) continue;
            } else {
                if((bits&7)==0) {
                    if(slot>=8) break;
                    bits=(list[slot/2]>>((slot%2)*12))&4095;
                    if(bits==0) break;
                    slot++;
                }
                int part=(bits&1)!=0 ? 0 : (bits&2)!=0 ? 1 : 2;
                index=(bits/8)*3+part;
                bits&=bits-1;
            }
            int arm=bank+(index/96)*BANKS;
            int k=index%96;
            ivec2 q=vertexAt(arm,startAt(k));
            vec4 a=geometryAt(iChannel0,q);
            vec4 b=geometryAt(iChannel0,q+ivec2(1,0));
            vec2 v=b.xy-a.xy;
            float span=length(v);
            float t=sat(dot(coord-a.xy,v)/max(.00001,dot(v,v)));
            if(length(coord-a.xy-t*v)>max(padding(a),padding(b))+.39*span) continue;
            bool first=k==0 || k==32 || k==52 || k==68 || k==80 || k==88;
            int next=k+sampleStep;
            bool last=next==32 || next==52 || next==68 || next==80 || next==88 || next==96;
            vec2 m=vec2(0.), n=vec2(0.);
            if(!first) m=turn(v,a.xy-geometryAt(iChannel0,q-ivec2(1,0)).xy);
            if(!last) n=turn(v,geometryAt(iChannel0,q+ivec2(2,0)).xy-b.xy);
            for(int stepIndex=0;stepIndex<2;stepIndex++) {
                vec2 dir=derivative(v,m,n,t);
                vec2 off=coord-curve(a.xy,v,m,n,t);
                t=sat(t+dot(off,dir)/max(.0001,dot(dir,dir)));
            }
            vec4 p=mix(a,b,t);
            vec2 delta=coord-curve(a.xy,v,m,n,t);
            float r=mix(a.w,b.w,mix(t,t*t*(3.-2.*t),.63));
            float lens=defocus(p.z);
            float blur=.78+lens;
            float d=length(delta);
            if(d>r+blur+min(1.85*r,.22*span) || p.z<.44 || p.z>=17.) continue;
            vec2 tangent=derivative(v,m,n,t);
            tangent/=max(.0001,length(tangent));
            // Only the last vertex has a rounded end. Suppressing internal
            // end caps avoids a row of little reflective rings in close-up.
            float axial=dot(delta,tangent);
            float joint=1.;
            if((!first && t<=.00001) || (!last && t>=.99999)) {
                joint=1.-smoothstep(.02,blur+.23*r,abs(axial));
                delta-=axial*tangent;
            }
            vec4 h0=lightAt(iChannel0,q);
            vec4 h1=lightAt(iChannel0,q+ivec2(1,0));
            vec4 info=mix(h0,h1,t);
            float z=p.z;
            float fog=exp(-.025*z*z)*(1.-smoothstep(12.,17.,z))*smoothstep(.44,1.53,z);
            if(arm>=384) fog*=sideFade(arm/8);
            float depthFade=1.-.85*smoothstep(4.1,9.8,z);
            float focus=r/(r+lens);
            float taper=sat(r/blur);
            float cover=(1.-smoothstep(r-blur,r+blur,d))*taper*joint;
            // Short protrusions on dendrites. Each includes a narrow neck
            // and a rounded head that catches upper-frequency transients.
            float head=0.;
            if(k>=4 && k<68 && arm%8!=2 && arm%8!=6 && span>2. && r>.35) {
                float seed=cellID(arm)*1021.+float((arm%8)*96+k);
                float side=hash1(seed+79.)<.5 ? -1. : 1.;
                float bud=smoothstep(.41,.74,hash1(seed));
                float root=.22+.56*hash1(seed+640.);
                float rad=mix(a.w,b.w,root);
                float ext=min(.19*span,rad*1.42);
                vec2 base=curve(a.xy,v,m,n,root);
                vec2 axis=derivative(v,m,n,root);
                axis/=max(.001,length(axis));
                vec2 outDir=vec2(-axis.y,axis.x)*side;
                vec2 foot=base+outDir*rad*.71;
                vec2 top=base+outDir*(rad+ext)+axis*(hash1(seed+372.)-.5)*ext;
                vec2 stem=top-foot;
                float along=sat(dot(coord-foot,stem)/max(.0001,dot(stem,stem)));
                float neck=length(coord-mix(foot,top,along));
                float bulb=length(coord-top);
                float neckRad=min(.25*rad,.28*ext);
                float headRad=min(.41*rad,.4*ext);
                float visible=bud*smoothstep(.32,1.4,r/blur);
                head=(1.-smoothstep(headRad-blur,headRad+blur,bulb))*visible*sat(headRad/blur);
                float fineStem=(1.-smoothstep(neckRad-blur,neckRad+blur,neck))*visible*sat(neckRad/blur);
                cover=max(cover,max(head,fineStem));
            }
            if(cover<=.001) continue;
            float u=length(delta)/max(r,blur*1.28);
            float rim=exp(-abs(.87-u)*13.);
            float light=sat(.5+.5*dot(delta,vec2(-.6,.8))/r);
            float resolved=smoothstep(.46,2.8,r/blur);
            float spine=mix(.32,exp(-13.*u*u),resolved);
            rim=mix(.21,rim,resolved);
            light=mix(.51,light,resolved);
            vec2 tc=vec2(info.z*52.,light*7.+info.y*719.);
            float thread=noise(tc*vec2(.10,2.85));
            float grain=.22+.78*noise(tc)+.24*thread;
            grain=mix(.74,grain,resolved);
            float spark=pow(noise(tc*.39),7.)*(.45+.55*resolved);
            float flash=min(1.78,info.x)*depthFade;
            float charge=sq(flash);
            vec3 hue=plasma(info.y);
            vec3 membrane=mix(vec3(.003,.032,.069),hue,.125+.43*rim*light);
            membrane*=grain*(.14+.79*rim+light*.49);
            // Axoplasmic strands carry a moving crest. Fast upper-register
            // events light up only the small swellings between junctions.
            float accent=smoothstep(.29,1.06,info.w)*depthFade;
            float current=flash*(.061+.38*spine)+charge*(.29+spine)+spark*(.29+1.84*flash);
            current+=.46*pow(thread,7.)*(.31+flash);
            vec3 fire=hue*current+vec3(.84,.91,1.)*.106*sq(current);
            fire+=mix(hue,vec3(.62,.89,1.),.68)*accent*(.92+3.5*spine);
            vec3 lit=membrane+fire*grain;
            lit+=head*(.19+.63*flash+accent)*mix(hue,vec3(.69,.94,1.),.19);
            float weight=cover*fog;
            best=max(best,lit*weight);
            weightMax=max(weightMax,weight);
            if(z<nearest && cover>.36) {
                nearest=z;
                surface=lit*fog;
                solid=smoothstep(.36,1.,cover)*focus*fog;
            }
        }
        strands+=best;
        density+=weightMax;
    }
    strands/=max(1.,pow(density,.66));
    vec3 col=bg*exp(-.69*density)+strands;
    col=mix(col,surface,solid*.67);
    float foreground=solid*smoothstep(.12,.58,cellDepth-nearest);
    col=mix(col*(1.-.96*opacity)+cellLight,col,foreground);
    color=vec4(min(col,vec3(24.)),1.);
}
