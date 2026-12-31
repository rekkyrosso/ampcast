/* Buffer C  |  0: Buffer A   1: Buffer B
   Subdivide into 12-pixel tiles. Distribute each cell's branches across
   banks to keep the busiest junctions from competing for the same slots. */
int arbor(int bank,int group) { return bank+group*BANKS; }
// Reject distant somata once per 12x12 tile. A set bit includes the
// full halo, even when the cell center is off screen.
vec4 somaMask(ivec2 tile) {
    vec2 c=(vec2(tile)+.5)*float(TILE);
    ivec4 mask=ivec4(0);
    for(int i=0;i<armCount/8;i++) {
        vec4 p=geometryAt(iChannel0,vertexAt(i*8,SOMA));
        if(p.z<.46 || p.z>=14.) continue;
        vec2 d=max(abs(c-p.xy)-.5*float(TILE),0.);
        if(dot(d,d)<=100.*p.w*p.w) mask[i/16]|=1<<(i%16);
    }
    return vec4(mask);
}
void mainImage(out vec4 color, in vec2 coord) {
    initLayout();
    ivec2 xy=ivec2(coord);
#ifndef LOCAL_PLAYER
    if(tagPixel(xy)) {
        float fault=checkInput(iChannel0,101.,3.);
        color=passTag(103.,fault!=0. ? fault : checkInput(iChannel1,102.,4.));
        return;
    }
#endif
    color=vec4(0.);
    if(xy.y>=somaRow()) {
        ivec2 t=xy-ivec2(0,somaRow());
        if(all(lessThan(t*TILE,ivec2(iResolution.xy)))) color=somaMask(t);
        return;
    }
    ivec2 tile=xy/ivec2(8,4);
    if(any(greaterThanEqual(tile*TILE,ivec2(iResolution.xy)))) return;
    int bank=xy.x%8+8*(xy.y%4);
    vec2 center=(vec2(tile)+.5)*float(TILE);
    ivec2 coarse=tile/(COARSE/TILE);
    ivec4 list=ivec4(0), ranges=ivec4(0);
    int used=0, last=-1;
    for(int g=0;g<ARMS/BANKS;g++) {
        int arm=arbor(bank,g);
        ivec4 mask=ivec4(texelFetch(iChannel1,coarseAt(coarse,arm),0));
        if(all(equal(mask,ivec4(0)))) continue;
        for(int word=0;word<4;word++) {
            int bits=mask[word];
            if(bits==0) continue;
            for(int j=0;j<24;j++) {
                if(bits==0) break;
                int yes=bits&1;
                bits>>=1;
                if(yes==0) continue;
                int k=word*24+j;
                ivec2 q=vertexAt(arm,startAt(k));
                vec4 a=geometryAt(iChannel0,q);
                vec4 b=geometryAt(iChannel0,q+ivec2(1,0));
                if(!touches(center,a,b,.5*float(TILE))) continue;
                // If the exact list fills, use 96 bits for 96 ranges of 16
                // segments. All touched segments are retained in either form.
                int block=g*6+k/16;
                ranges[block/24]|=1<<(block%24);
                if(used>8) continue;
                // A 9-bit triple index and a 3-bit mask fit in a 12-bit slot.
                int triple=g*32+k/3;
                if(triple!=last) {
                    if(used==8) { used=9; continue; }
                    last=triple;
                    used++;
                }
                int slot=used-1;
                list[slot/2]|=(triple*8+(1<<(k%3)))<<((slot%2)*12);
            }
        }
    }
    color=used>8 ? vec4(-ranges-1) : vec4(list);
}
