// https://www.shadertoy.com/view/M33XRN
// Crossing storms, by ukeshet
// Based on https://twitter.com/zozuar/status/1441384708441456651, with added periodic darkening + lightening.
// As mentioned in comments: the @zozuar tweet is apparently based on nimitz (twitter: @stormoid) https://www.shadertoy.com/view/3l23Rh

float rs = 0.;
float hash21(vec2 x) {
    return fract(cos(mod(dot(x, vec2(13.9898, 8.141)), 3.14)) * 43758.5453);
}


float perlinNoise(vec2 uv)
{
    vec2 iuv = floor(uv);
    vec2 fuv = fract(uv);
    vec2 blur = smoothstep(.0, 1., fuv);
    vec2 bl = vec2(.0, .0);
    vec2 br = vec2(1., .0);
    vec2 tl = vec2(.0, 1.);
    vec2 tr = vec2(1., 1.);
    vec2 bln = hash22(iuv + bl);
    vec2 brn = hash22(iuv + br);
    vec2 tln = hash22(iuv + tl);
    vec2 trn = hash22(iuv + tr);
    float b  = mix(dot(bln, fuv - bl), dot(brn, fuv - br), blur.x);
    float t  = mix(dot(tln, fuv - tl), dot(trn, fuv - tr), blur.x);
    float c = mix(b, t, blur.y);
   
       
    return (c);
}

float fbm(vec2 uv, int octaves)
{
    float value = 0.;
    float ampitude  = 2.;
    float freq = 2. ;
   

    
    for(int i = 0; i < octaves; i++)
    {  
      value += perlinNoise(uv) * ampitude;
        uv *= freq;
        ampitude *= .15+rs*.3;
    }
    return value;
}


mat2 R(float q){return mat2(cos(q),sin(q),-sin(q),cos(q));}
void mainImage(out vec4 Col,in vec2 FC) 
{
    vec2 uvv = (FC - 0.5 * iResolution.xy)/iResolution.y;
      rs = 2.*texture(iChannel0, vec2(abs(FC.x/iResolution.x-0.5),0.15)).r;
    vec3 col1, col2; 
    uvv.y = 0.2*uvv.y + fbm(uvv.yx + (.3*iTime) , 10);
    float dist1 = abs(uvv.y);
    
    dist1 = hash21(vec2(sin(iTime))) / dist1;
    col1 = mix(vec3(0.), vec3(.02), dist1);
 
    
    
    Col = vec4(col1,dist1);
   
   
}
