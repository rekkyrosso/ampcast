// https://www.shadertoy.com/view/wsdXDN
// Shader License: CC BY 3.0
// Author: Jan Mróz (jaszunio15) 

/*
	Thanks to Inigo Quilez, I leant a lot about SDF's from his articles:
	https://iquilezles.org/articles/distfunctions
	https://iquilezles.org/articles/smin
*/


float colorBrightness(vec3 col)
{
	return col.r + col.b + col.g;
}

vec2 uvFromCoord(vec2 coord)
{
	return coord / iResolution.xy;
}

void mainImage( out vec4 fragColor, in vec2 fragCoord )
{
    vec2 uv = fragCoord / iResolution.xy;
#ifdef DENOISE
    vec4 colors[9];
    int operationIndex = 0;
    float operationBrightness = 0.0;
    int beginIndex = 0;
    int endIndex = 8;
    
    float minBrightness = 10.0;
    int minIndex = 0;
    float maxBrightness = 0.0;
    int maxIndex = -1;
    
    for (float y = -1.0; y <= 1.0; y++)
    {
     	for (float x = -1.0; x <= 1.0; x++)
        {
            colors[operationIndex].xyz = texture(iChannel0, uvFromCoord(fragCoord + vec2(x,y))).xyz;
            colors[operationIndex].w = colorBrightness(colors[operationIndex].xyz);
            operationIndex++;
        }
    }
    
    for (int i = 0; i < 4; i++)
    {
        minBrightness = 10.0;
    	maxBrightness = 0.0;
        minIndex = -1;
        maxIndex = -1;
    	for (int j = i; j < 9-i; j++)
        {
			vec4 col = colors[j];
            if (col.w < minBrightness)
            {
             	minBrightness = col.w;
                minIndex = j;
            }
            
            if (col.w > maxBrightness)
            {
             	maxBrightness = col.w;
                maxIndex = j;
            }
        }
        
        vec4 p = colors[beginIndex];
        colors[beginIndex] = colors[minIndex];
        colors[minIndex] = p;
        
        p = colors[endIndex];
        colors[endIndex] = colors[maxIndex];
        colors[maxIndex] = p;
        
        beginIndex++;
        endIndex--;
    }

    vec4 col = (colors[4] * DENOISE_STRENGTH + texture(iChannel0, uv) * (1.0 - DENOISE_STRENGTH));
#else
    vec4 col = texture(iChannel0, uv);
#endif
    col = smoothstep(-0.05, 0.8, sqrt(col));
    fragColor = col;
}