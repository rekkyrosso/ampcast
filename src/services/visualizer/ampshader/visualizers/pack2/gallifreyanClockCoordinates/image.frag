// https://www.shadertoy.com/view/Ncy3zd
// Modified Fork
// Original Created by Daniel Burke - burito/2014
// https://www.shadertoy.com/view/Xd2XWR
// License Creative Commons Attribution-NonCommercial-ShareAlike 3.0 Unported License.

// Inspiration from Dr Who (2005) S7E13 - The Name of the Doctor

vec2 rot(vec2 p, float a)
{
    float c = cos(a);
    float s = sin(a);
    return vec2(p.x*c + p.y*s,
                -p.x*s + p.y*c);
}

float circle(vec2 pos, float radius)
{
    return clamp(((1.0-abs(length(pos)-radius))-0.99)*100.0, 0.0, 1.0);
}

float circleFill(vec2 pos, float radius)
{
    return clamp(((1.0-(length(pos)-radius))-0.99)*100.0, 0.0, 1.0);    
}

// Thanks Iñigo Quilez!
float line( in vec2 p, in vec2 a, in vec2 b )
{
    vec2 pa = -p - a;
    vec2 ba = b - a;
    float h = clamp( dot(pa,ba)/dot(ba,ba), 0.0, 1.0 );
    float d = length( pa - ba*h );
    
    return clamp(((1.0 - d)-0.99)*100.0, 0.0, 1.0);
}

vec3 neonPalette(float t)
{
    vec3 a = vec3(0.5, 0.5, 0.5);
    vec3 b = vec3(0.5, 0.5, 0.5);
    vec3 c = vec3(1.0, 1.0, 1.0);
    vec3 d = vec3(0.67, 0.80, 0.10);
    return a + b * cos(6.28318 * (c * t + d));
}

void mainImage( out vec4 fragColor, in vec2 fragCoord )
{
    vec2 uv = fragCoord.xy / iResolution.xy;
    vec2 p = -1.0 + 2.0 * uv;
    p.x *= iResolution.x / iResolution.y;
    p *= 1.5;
    
    // Shared staccato/stepped time variable matching central inner hexagon mechanic
    float tt = iTime + 0.001;
    float tm = mod(tt, 1.0);
    float tmt = tt - tm;
    if (tm > 0.9) tmt += (tm - 0.9) * 10.0; // Rapid tick jump every second
    
    vec2 pSym = p;
    pSym.x = abs(pSym.x);

    float angle = atan(pSym.x, -pSym.y); // 0 at bottom, PI at top
    float audioUV = angle / 3.14159265359;

    float audioAmp = texture(iChannel0, vec2(audioUV, 0.25)).r;

    float baseRadius = 1.0;
    float ringThickness = 0.005 + audioAmp * 0.08; // Original audio reactivity
    
    float distToCenter = length(p);
    float outerRingVisualizer = clamp((1.0 - abs(distToCenter - baseRadius) / ringThickness) * 2.0, 0.0, 1.0);
    
    float c = outerRingVisualizer;

    float r = distToCenter;
    float theta = atan(p.y, p.x);
    
    float tunnelDepth = 1.0 / (r + 0.05);
    float innerSpiral1 = sin(theta * 3.0 + tunnelDepth * 1.8 - iTime * 3.5);
    float innerSpiral2 = cos(theta * 6.0 - tunnelDepth * 3.0 + iTime * 2.2);
    float innerSpiral3 = sin(theta * 12.0 + tunnelDepth * 0.5 - iTime * 5.0);
    float innerWhirl = smoothstep(-0.2, 0.85, innerSpiral1 * innerSpiral2 + innerSpiral3 * 0.2);
    
    // Preserve pristine patch structure while modulating overall intensity based on audio level
    float innerStrength = (0.35 + 0.85 * audioAmp) * smoothstep(1.05, 0.02, r);
    vec3 innerVortexColor = neonPalette(tunnelDepth * 0.09 - iTime * 0.12) * innerWhirl * innerStrength * (0.45 + audioAmp * 1.5);

    float outerRadialDist = log(r + 0.01);
    float outerSpiral1 = sin(-theta * 4.0 + outerRadialDist * 14.0 + iTime * 5.0);
    float outerSpiral2 = cos(-theta * 8.0 - outerRadialDist * 7.0 - iTime * 2.8);
    float outerRipples = sin(-theta * 16.0 + outerRadialDist * 20.0 - iTime * 6.0) * 0.25;
    float outerWhirl = smoothstep(-0.15, 0.9, outerSpiral1 * outerSpiral2 + outerRipples);
    
    float outerMask = smoothstep(0.90, 1.35, r) * (0.45 + audioAmp * 1.5);
    vec3 outerVortexColor = neonPalette(-outerRadialDist * 0.35 + iTime * 0.2 + 0.4) * outerWhirl * outerMask * (0.55 + audioAmp * 1.8);

    float corePulse = 0.03 / (r + 0.03 * (1.0 + audioAmp * 2.0));
    vec3 corePulseColor = neonPalette(iTime * 0.1) * corePulse * (0.5 + 0.5 * sin(tmt * 6.283)) * (1.0 + audioAmp * 2.0);

    vec3 vortexColor = innerVortexColor + outerVortexColor + corePulseColor;


    c += circle(p, 0.2);
    c += circle(p, 0.1);
    c += circle(p, 0.18);
    c += circleFill(p, 0.005);

    float innerCurveRot = tmt * 0.35;
    vec2 pInnerCurve = rot(p, innerCurveRot);
    if(pInnerCurve.x > 0.0) 
    {
        c += circle(pInnerCurve, 0.4 + sin(tmt * 2.0) * 0.02);
        c += circle(pInnerCurve, 0.42 + cos(tmt * 2.0) * 0.02);
    }
    
    // Dynamic rotating boundary curve & 5 dots
    float dotRotAngle = -tmt * 0.261799;
    vec2 pRotDots = rot(p, dotRotAngle);

    if(pRotDots.x < 0.0) c += circle(pRotDots, 0.47);

    c += circleFill(pRotDots + vec2(0.47, 0.0), 0.02);
    c += circleFill(pRotDots + vec2(0.84147*0.47, 0.54030*0.47), 0.02);
    c += circleFill(pRotDots + vec2(0.84147*0.47, -0.54030*0.47), 0.02);
    c += circleFill(pRotDots + vec2(0.41614*0.47, 0.90929*0.47), 0.02);
    c += circleFill(pRotDots + vec2(0.41614*0.47, -0.90929*0.47), 0.02);
    
    // Central axis line
    float axisAngle = sin(tmt * 0.8) * 0.25;
    vec2 axisA = rot(vec2(0.001, -0.5), axisAngle);
    vec2 axisB = rot(vec2(0.0001, 0.5), axisAngle);
    c += line(p, axisA, axisB);
    c += circleFill(p + axisA, 0.005);
    c += circleFill(p + axisB, 0.005);

    // Dynamic central hexagonal geometry
    float hexT = tmt;
    vec2 tangle51 = 0.17 * vec2(sin(-hexT), cos(-hexT)); hexT += 1.0471975511965976;
    vec2 tangle52 = 0.17 * vec2(sin(-hexT), cos(-hexT)); hexT += 1.0471975511965976;
    vec2 tangle53 = 0.17 * vec2(sin(-hexT), cos(-hexT));
    
    c += line(p, tangle51, -tangle53);
    c += line(p, tangle52, tangle51);
    c += line(p, tangle53, tangle52);
    c += line(p, -tangle51, tangle53);
    c += line(p, -tangle52, -tangle51);
    c += line(p, -tangle53, -tangle52);

    c += circleFill(p + tangle51, 0.01);
    c += circleFill(p + tangle52, 0.01);
    c += circleFill(p + tangle53, 0.01);
    c += circleFill(p - tangle51, 0.01);
    c += circleFill(p - tangle52, 0.01);
    c += circleFill(p - tangle53, 0.01);


    for (int i = 0; i < 12; i++)
    {
        float tickAngle = float(i) * (6.28318530718 / 12.0);
        vec2 tickPos = vec2(sin(tickAngle), cos(tickAngle)) * 1.0;
        
        if (mod(float(i), 3.0) == 0.0)
        {
            c += circle(p - tickPos, 0.045);
            c += circle(p - tickPos, 0.025);
            c += circleFill(p - tickPos, 0.01);

            float moonSpeed = 1.5 + float(i) * 0.4;
            float moonRadius = 0.07 + sin(tmt * 2.0 + float(i)) * 0.018; 
            float moonAngle = tmt * moonSpeed;
            vec2 moonPos = tickPos + vec2(sin(moonAngle), cos(moonAngle)) * moonRadius;
            
            c += circleFill(p - moonPos, 0.006);
            c += circle(p - tickPos, moonRadius);
        }
        else
        {
            c += circleFill(p - tickPos, 0.01);
            c += circle(p - tickPos, 0.022);
        }
    }

    float seconds = mod(iDate.w, 60.0);
    float minutes = mod(floor(iDate.w / 60.0), 60.0);
    float hours   = mod(floor(iDate.w / 3600.0), 12.0);

    float secAngle  = (seconds / 60.0) * 6.28318530718;
    float minAngle  = ((minutes + seconds / 60.0) / 60.0) * 6.28318530718;
    float hourAngle = ((hours + minutes / 60.0 + seconds / 3600.0) / 12.0) * 6.28318530718;

    vec2 posHour = vec2(sin(hourAngle), cos(hourAngle)) * 0.35;
    vec2 posMin  = vec2(sin(minAngle),  cos(minAngle))  * 0.65;
    vec2 posSec  = vec2(sin(secAngle),  cos(secAngle))  * 0.88;

    c += line(p, vec2(0.0), -posHour);
    c += line(p, -posHour, -posMin);
    c += line(p, -posMin, -posSec);

    float planets = 0.0;

    c += circle(p - posHour, 0.12);
    c += circle(p - posHour, 0.08);
    planets += circleFill(p - posHour, 0.025);

    c += circle(p - posMin, 0.09);
    c += circle(p - posMin, 0.06);
    planets += circleFill(p - posMin, 0.018);

    c += circle(p - posSec, 0.065);
    c += circle(p - posSec, 0.04);
    planets += circleFill(p - posSec, 0.012);

    float subT = tmt * 2.0;
    vec2 subOrb = vec2(sin(subT), cos(subT)) * 0.11;
    planets += circleFill(p - posMin - subOrb, 0.008);

    c += planets;

    float colGrad = distToCenter * 0.6 - iTime * 0.05 + audioAmp * 0.1;

    float lineMask = clamp(c * 1.5, 0.0, 1.0);
    vec3 dimmedVortex = vortexColor * (1.0 - lineMask * 0.80);

    vec3 clockColor = neonPalette(colGrad + 0.35) * 2.2;
    vec3 lineColour = clockColor * c;

    vec3 coreWhite = vec3(1.2, 1.2, 1.1) * smoothstep(0.6, 2.5, c) * 2.5;

    vec3 clockAura = neonPalette(colGrad) * pow(c, 0.5) * 0.6;

    vec3 planetAccent = vec3(1.0, 0.85, 0.4) * planets * 3.0;

    float vignette = smoothstep(2.2, 0.3, length(p));

    vec3 finalColor = (dimmedVortex + lineColour + clockAura + coreWhite + planetAccent) * vignette;
    
    fragColor = vec4(finalColor, 1.0);
}