// https://www.shadertoy.com/view/XdGfD3
// row 0 = frequency
// row 1 = waveform
float Sample( float u, int row, int range )
{
    float f = 0.;
    for ( int i=0; i < 128; i++ )
    {
        if ( i >= range ) break;
        
        float g = texelFetch(iChannel0,ivec2((int(u*iChannelResolution[0].x)+i-range/2)&int(iChannelResolution[0].x-1.),row),0).r;
        
	    // gamma correct (convert to linear, before we do any blending with other samples)
        // (source texture isn't strictly an image, so this is just a cosmetic tweak)
    	f += pow( g, 2.2 );
    }
    return f/float(range);
}


vec3 Vis( in vec2 uv )
{
    float l = uv.y;// *1.5;
    float a = uv.x;
    
    float A = .25;
    float B = .5;
    if ( iMouse.z > 0. )
    {
        A = iMouse.x / iResolution.x; // strength of chromatic dispersion
        B = iMouse.y / iResolution.y; // strength of waveform
    }
    A *= A; // apply a curve so mouse movements feel better
    B *= B;
    
    vec3 o;
    o.r = Sample(pow(mix(mix(l,.0,A),    Sample(a,1,1) ,B),2.), 0, 20);
    o.g = Sample(pow(mix(mix(l,.5,A),(1.-Sample(a,1,64)),B),2.), 0, 8);
    o.b = Sample(pow(mix(mix(l,1.,A),    Sample(a,1,128) ,B),2.), 0, 1);
    
    // tweak the contrast
//    fragColour.rgb = smoothstep(vec3(.3,.2,.4),vec3(.9,1,.8),fragColour.rgb+.2*l);
    o = 15.*smoothstep(vec3(.3,.2,.4),vec3(1.9,2,1.8),o+.2*l);
    
    return o;
}


void mainImage( out vec4 fragColour, in vec2 fragCoord )
{
    vec2 uv = fragCoord/iResolution.xy; // map the whole region so we get best resolution

    fragColour.rgb = Vis(uv);
    
	// motion blur/trails (use different rates for each component for a nice effect!)
	fragColour.rgb = mix( texelFetch(iChannel3,ivec2(fragCoord),0).rgb, fragColour.rgb, vec3(.2,.6,.1) );

    fragColour.a = 1.;
}
