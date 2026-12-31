// https://www.shadertoy.com/view/sctXDM
#define A(x,y) a=min(x-y,0.);x-=a;y+=a;
float band(float lo, float hi){
    float s = 0.;
    for (int i=0;i<8;i++) s += texture(iChannel0, vec2(mix(lo,hi,(float(i)+.5)/8.), .25)).x;
    return s*.125;
}

    
void mainImage(out vec4 O, vec2 I){

    float bass = pow(band(.004,.055), 1.8);
    float mid  = pow(band(.075,.28 ), 1.4);
    float high = pow(band(.32 ,.70 ), 1.2);

    float i,t,v,n,D,a;
    for(O*=i;i++<70.;t+=v*min(D,1.)){

        vec3 p = t*normalize(vec3(I+I,0)-iResolution.xyy) + vec3(0,-0.12,1.6);

        // Rotate and mirror
        p.xz = -abs(p.xz*mat2(cos(iTime*0.3 + vec4(0,11,33,0))));

        // Spherical inversion
        D = dot(p,p);
        p /= D;

        // Accumulate smooth fold influence instead of huge raw values
        vec3 foldCol = vec3(0.0);

        for(n=0.; n<9.; n++){

            // Box fold
            p = clamp(p,-.2,.2)*2. - p;
            foldCol += vec3(1.4, 0.0, 0.2) * (0.12 + abs(p.x+bass*0.1));

            // First planar fold
            A(p.x,p.y);
            foldCol += vec3(0.1, 0.8, -1.7) * (0.1 + abs(p.y+high*1.9));

            // Second planar fold
            A(p.x,p.z);
            foldCol += vec3(0.1, -1.9, 1.0) * (0.1 + abs(p.z+bass*0.3));

            // Third planar fold — gold accent
            A(p.y,p.z);
            foldCol += vec3(-2.1, 0.8, 0.2) * (0.1 + length(p.yz));

            // Scale, translate, rotate
            p = p*2.5 + vec3(-2.2,-0.5+bass*0.1,0.0+mid*0.14);
            p.yz = vec2(p.z,-p.y);
        }

        v = abs(length(p)/4e3) + 1e-4;

        // Smoothly map fold values to a 0..1 range
        vec3 foldMapped = atan(foldCol) / 3.14159265 + 0.5;

        // Create color from the different fold types
        float hue = dot(foldMapped, vec3(0.6, 0.4, 0.2));
        vec3 col = 0.5 + 0.5*cos(6.2831853 * hue * 2.8 + vec3(0.0, 2.094, 4.188));

        // Strong saturation and slight glow
        col = pow(col, vec3(0.8));

        O += vec4(col, 0.0) * exp(sin(i*0.10 + t*13.0)) / sqrt(v);
    }

    O = tanh(O/2e3);
    O *= O;
    // ---- Audio bands for the Image pass ----
    // Store bass/mid/high in the alpha of three corner pixels of this
    // buffer: pixel (0,0).a = bass, (0,1).a = mid, (0,2).a = high.
    // RGB is untouched, so the fractal is unaffected; the final Image
    // pass reads these back into bass/mid/high variables.
    if (I.x < 1.0 && I.y < 3.0) {
        O.a = I.y < 0.5 ? bass : (I.y < 1.5 ? mid : high);
    }
}