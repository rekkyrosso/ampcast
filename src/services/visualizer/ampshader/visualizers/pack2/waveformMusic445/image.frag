// https://www.shadertoy.com/view/wfcGR2
/*
    "Waveform" by @XorDev
    
    I wish Soundcloud worked on ShaderToy again
*/
void mainImage(out vec4 O, vec2 I)
{
    //Raymarch iterator, step distance, depth and reflection
    float i, d, z, r;
    //Clear fragcolor and raymarch 90 steps
    for(O*= i; i++<9e1;
    //Pick color and attenuate
    O += (cos(z*.5+iTime+vec4(0,2,4,3))+1.3)/d/z)
    {
        //Raymarch sample point
        vec3 R = iResolution.xyy,
         p = z * normalize(vec3(I+I,0) - R);
        //Shift camera and get reflection coordinates
        r = max(-++p, 0.).y;
        //Mirror and music
        p.y += r+r-4.*texture(iChannel0, vec2((p.x+6.5)/15.,(-p.z-3.)*5e1/R.y)).r;
        //Step forward (reflections are softer)
        z += d = .1*(.1*r+abs(p.y)/(1.+r+r+r*r) + max(d=p.z+3.,-d*.1));
    }
    //Tanh tonemapping
    O = tanh(O/9e2);
}