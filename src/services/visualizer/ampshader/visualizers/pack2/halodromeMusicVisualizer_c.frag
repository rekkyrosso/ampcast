// https://www.shadertoy.com/view/l3dSRf
const  int octaves = 12;
float rs = 0.;

mat2 R(float q){return mat2(cos(q),sin(q),-sin(q),cos(q));}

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
   
    return (c*c);
}

float fbm(vec2 uu, vec2 uv)
{
    float value = 0.;
    float ampitude  = .7;         
    float rs = texture(iChannel1, vec2(uu.x,1.)).r;
   
    float y1 = 1.*rs*sin(uu.x*PI);
  
    for(int i = 0; i < octaves; i++)
    {  
        value +=  perlinNoise(uv*(1.)) * ampitude;
        uv *= 1.;
        ampitude *= .9;
    }
    return (.35 * value) * y1 + rs * .08 - 0.035;
}


void mainImage(out vec4 Col,in vec2 FC) 
{
    vec2 uvv = (FC - 0.5 * iResolution.xy)/iResolution.y;
    vec2 uu = FC.xy/iResolution.xy;
    
    if (FC.y < 1.) {
        Col =  texture(iChannel1, uu.xy);
        return;
    } else 
       Col = texture(iChannel0, vec2(uu.x,0.));
    rs = texture(iChannel1, uu).r;
    vec3 col1, col2; 
    uvv.y = 0.5*uvv.y + fbm(uu, uvv.yx + sin(iTime));
    float dist1 = abs(uvv.y);

    dist1 = hash21(vec2(sin(uvv.y))) / dist1;
   
    float v = pow(max(.05,pow(dist1,.09)),5.);
    col1 += (vec3(0.,.35,.5) * max(1.-v,.2) + vec3(.0,.7,.15) * max(v,.025));
 
    Col += vec4(col1,dist1);
     
   
}