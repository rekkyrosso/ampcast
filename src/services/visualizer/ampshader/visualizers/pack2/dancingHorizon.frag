// https://www.shadertoy.com/view/XfdGD4
float rand(vec2 co) {
    return fract(fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453));
}

float interpolate(float a, float b, float x) {
    return mix(a, b, smoothstep(0.0, 1.0, x));
}

float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);

    float a = rand(i);
    float b = rand(i + vec2(1.0, 0.0));
    float c = rand(i + vec2(0.0, 1.0));
    float d = rand(i + vec2(1.0, 1.0));

    // Interpolate along x
    float ab = interpolate(a, b, f.x);
    float cd = interpolate(c, d, f.x);

    // Interpolate along y
    return interpolate(ab, cd, f.y);
}

float fbm(vec2 position) {
    float total = 0.0;
    float persistence = 0.5;
    float frequency = 1.0;
    float amplitude = 1.0;

    for (int i = 0; i < 4; i++) {
        total += valueNoise(position * frequency) * amplitude;
        frequency *= 2.0;
        amplitude *= persistence;
    }

    return clamp(total, 0.0, 1.0);
}
float waveEffect(vec2 uv, float time)
{
    float wave = sin(uv.x + time) * 0.5 + 0.5;
    return wave * cos(uv.y + time) * 0.5 + 0.5;
}
float hash(float n) {
    return fract(sin(n) * 43758.5453123);
}
float starIntensity(vec2 st) {
    float intensity = 0.0;
    float pixelSize = 1920.0; 
    vec2 uv = floor(st * pixelSize) / pixelSize;
    float seed = hash(uv.x * 4321.0 + uv.y * 6789.0);

    if (seed > 0.999) {
        intensity = smoothstep(0.0, 1.0, hash(seed));
    }
    return intensity;
}
vec3 circle(vec3 backColor, vec3 circleColor, vec2 pos, vec2 uvCoords, float size, float audioValue, float waveValue) {
    float maxDist = size + audioValue;
    float dist = distance(uvCoords, pos + waveValue);

    if (dist < maxDist)
    {
        return mix(backColor, circleColor, 1.0 - smoothstep(maxDist - size / 3.0, maxDist, dist));
    }
    return backColor;
}
vec3 illumination(vec3 color, vec2 pos, vec2 uvCoords, float gain, float dayNightValue) {
 return (1.0 - smoothstep(0.0, 2.0, distance(uvCoords, pos))) * smoothstep(0.45, 0.55, dayNightValue) * color * gain;
}

const float PI = 3.141592653589793;

float horizonLine = 0.4;
const vec3 horizonColorNight = vec3(0.9, 0.8, 1.0);
const vec3 horizonColorDay = vec3(1.0, 0.3, 0.0);
const vec3 skyColorNight = vec3(0.051, 0.067, 0.090);
const vec3 skyColorDay = vec3(0.051, 0.04, 0.090) * 7.0;
const vec3 oceanColorNight = vec3(0.02, 0.05, 0.1);
const vec3 oceanColorDay = vec3(0.02, 0.05, 0.1) * 5.0;
const vec3 moonColor = vec3(1.0, 0.98, 0.85);
const vec3 sunColor = vec3(1.0, 0.95, 0.45);
const float timeGain = 0.1;
const float noiseGain = 0.1;
const float cloudGain = 0.2;
const float cloudDensity = 6.0;
void mainImage( out vec4 fragColor, in vec2 fragCoord )
{
    // Day/nigth cycle
    float timeGainer = iTime * timeGain; 

    float dayNigthCycle = smoothstep(-1.0, 1.0, sin(timeGainer));

    // Coords
    vec2 uv = fragCoord/iResolution.xy;
    float pixelSize = 256.0; // Increase for more pixelation
    //uv = floor(uv * pixelSize) / pixelSize;
    vec2 centeredCoords = uv * 2.0 - 1.0;

    // Colors
    float dayNightValue = smoothstep(0.4, 0.6, dayNigthCycle);
    float starValue = starIntensity(uv);
    vec3 nightSkyColor = mix(skyColorNight, vec3(1.0), starValue * smoothstep(horizonLine, horizonLine + 0.1, uv.y));
    vec3 colorOceanNigth = mix(oceanColorNight, vec3(1.0), starValue * 0.15);

    vec3 colorMoon = moonColor;
    vec3 colorSun = sunColor;
    vec3 skyColor = mix(nightSkyColor, skyColorDay, dayNigthCycle);
    vec3 oceanColor  = mix(colorOceanNigth, oceanColorDay, dayNigthCycle);
    vec3 horizonColor = mix(horizonColorNight, horizonColorDay, dayNightValue);   

    // Audio animation
    float audioValue = texture(iChannel0, vec2(uv.x, 0.0)).x;



    float wave = waveEffect(centeredCoords * vec2(90.0, 67.0), dayNigthCycle);
    float reflectWave = waveEffect(centeredCoords * vec2(40.0), dayNigthCycle * 2.0);

    // Moon
    float moonSize = 0.15;
    vec2 moonPos = vec2(-cos(timeGainer + PI), sin(timeGainer + PI));
    float diminishMoonGain = 1.0 - smoothstep(0.4, 1.0, moonPos.y) * 0.3;
    float moonReflectSize = moonSize * diminishMoonGain;
    moonPos.y += horizonLine - 0.5;
    vec2 moonReflectPos = moonPos;
    moonReflectPos.y = -(0.5 - horizonLine) * 4.0 - moonPos.y;
    moonReflectPos.y *= diminishMoonGain;


    skyColor = circle(skyColor, colorMoon, moonPos, centeredCoords, moonSize, audioValue * 0.05,  wave * 0.012);
    oceanColor = mix(oceanColor, circle(oceanColor, colorMoon, moonReflectPos, centeredCoords, moonReflectSize, audioValue * 0.05,  reflectWave * 0.012), 0.2);


    // Sun
    float sunSize = 0.2;
    vec2 sunPos = vec2(-cos(timeGainer) * 1.0, sin(timeGainer));
    float diminishSunGain = 1.0 - smoothstep(0.4, 1.0, sunPos.y) * 0.3;
    float sunReflectSize = sunSize * diminishSunGain;
    sunPos.y -= (0.5 - horizonLine) * 2.0;
    vec2 sunReflectPos = sunPos;
    sunReflectPos.y = -(0.5 - horizonLine) * 4.0 - sunPos.y;
    sunReflectPos.y *= diminishSunGain;

    skyColor = circle(skyColor, colorSun, sunPos, centeredCoords, sunSize, audioValue * 0.05,  wave * 0.012);
    oceanColor = mix(oceanColor, circle(oceanColor, colorSun, sunReflectPos, centeredCoords, sunReflectSize , audioValue * 0.05,  reflectWave * 0.012), 0.2);

    // Illumination
    skyColor += illumination(colorSun, sunPos, centeredCoords, 0.25, dayNigthCycle);
    oceanColor += illumination(colorSun, sunReflectPos, centeredCoords, 0.25, dayNigthCycle);
    skyColor += illumination(colorMoon, moonPos, centeredCoords, 0.15, 1.0 - dayNigthCycle);
    oceanColor += illumination(colorMoon, moonReflectPos, centeredCoords, 0.15, 1.0 - dayNigthCycle);


    // Clouds
    vec2 pos = fragCoord/iResolution.xy;
    pos.x += iTime * 0.03;
    pos.y = pos.y * 2.0 + iTime * 0.01;
    float n = fbm(pos * cloudDensity); 
    skyColor = mix(skyColor, vec3(1.0), n * cloudGain);
    oceanColor = mix(oceanColor, vec3(1.0), n * cloudGain * 0.33);

    // Horizon
    float audioGain = audioValue * 0.2;
    float horizonCurve = sin(uv.x * PI) * 0.015;
    float horizonAudio = audioGain + horizonCurve ;
    float horizonReflectAudio = -audioGain + horizonCurve;
    vec3 skyBlend = mix(horizonColor, skyColor, smoothstep(horizonLine + horizonCurve, horizonLine*1.01 + horizonCurve, uv.y));
    vec3 oceanBlend = mix(oceanColor, horizonColor, smoothstep(horizonLine*0.99 + horizonCurve, horizonLine + horizonCurve, uv.y));
    vec3 color = mix(oceanBlend, skyBlend, smoothstep(horizonLine*0.99 + horizonReflectAudio, horizonLine*1.01 + horizonAudio, uv.y));   


    // Audio flicker
    color = mix(color, horizonColor, audioValue * sin(uv.y * 2.0 + timeGainer * 10.0) * noiseGain * 0.5);

    fragColor = vec4(color, 1.0);
}
