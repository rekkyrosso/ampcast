// https://www.shadertoy.com/view/7XXXzB
// Forked from Energy orbs by frostbyte
#define C_SMALL 0.000001
#define C_NUM_SPHERES 3
#define C_SPHERE_RADIUS 15.0
#define C_ENERGY_COLOR vec3(0.2, 0.65, 1.0)

#define PI 3.14159265359

#define TONEMAP_GAMMA 2.2

const vec3 g_cameraPosition = vec3(0,5,-10);
vec3 g_spherePositions[C_NUM_SPHERES];
#define FFT(a) pow(texelFetch(iChannel2, ivec2(a, 0), 0).x, 5.)

float sphere(vec3 ray, vec3 dir, vec3 center, float radius)
{
	vec3 rc = ray-center;
	float c = dot(rc, rc) - (radius*radius);
	float b = dot(dir, rc);
	float d = b*b - c;
	float t = -b - sqrt(abs(d));
	float st = step(0.0, min(t,d));
	return mix(-1.0, t, st);
}

float luminance(vec3 color)
{
	return dot(vec3(0.299, 0.587, 0.114), color);
}

vec3 tonemap_reinhard(vec3 color)
{
   color *= 16.0;
   color = color / (1.0+color);   
   return pow(color, vec3(TONEMAP_GAMMA));
}

float schlick(float F0, vec3 dir, vec3 normal)
{
	return F0 + (1.0 - F0) * pow( (1.0 - max(0.0, dot(dir, normal))), 5.0);
}

// Optimized 3D Hash for dense distribution
float hash(vec3 p)
{
    p = fract(p * vec3(443.8975, 397.2973, 491.1871));
    p += dot(p.xyz, p.yzx + 19.19);
    return fract(p.x * p.y * p.z);
}

// Rebuilt, high-density audio reactive starfield
vec3 getStars(vec3 dir, float audio)
{
    vec3 color = vec3(0.0);
    
    // Create layered star grids for depth (foreground/background)
    for(float i = 1.0; i <= 2.0; i++) 
    {
        vec3 p = dir * (80.0 * i); // Grid scale per layer
        vec3 ip = floor(p);
        vec3 fp = fract(p);
        
        float h = hash(ip);
        
        // Isolate a star position within the cell block
        if (h > 0.85) // Generates a massive volume of stars
        {
            // Calculate a localized center offset per cell block
            vec3 offset = vec3(hash(ip+1.0), hash(ip+2.0), hash(ip+3.0)) * 0.5;
            float dist = length(fp - 0.5 - offset);
            
            // Audio expands star radius size dynamically and increases flash power
            float size = 0.04 + (audio * 0.18) * (h * 0.5 + 0.5);
            float starGlow = smoothstep(size, 0.0, dist);
            
            // Speed up the twinkle animation exponentially relative to audio thresholds
            float twinkle = sin(iTime * (2.0 + h * 5.0) + audio * 15.0) * 0.5 + 0.5;
            
            // Brightness scaling: Base ambient glow + heavy audio burst factor
            float brightness = (0.2 + twinkle * 0.8) * (1.0 + audio * 5.0);
            
            color += vec3(starGlow * brightness);
        }
    }
    
    return color;
}

vec4 traceSphere(vec3 ray, vec3 dir, vec3 center, out bool hit)
{
	vec4 result = vec4(0.0);
    hit = false;
    
    float t = sphere(ray, dir, center, C_SPHERE_RADIUS);
    if (t >= 0.0)
    {
        hit = true;
        vec3 wpos = ray + dir * t;        
        vec3 N = normalize(center - wpos);
        vec3 R = reflect(-N, dir);
        
        // Create a horizontal rotation angle over time for the inner view
        float angle = iTime * 0.25; 
        float cosA = cos(angle);
        float sinA = sin(angle);
        
        // Rotate the reflection lookup vector around the Y-axis
        vec3 rotatedR = vec3(
            R.x * cosA - R.z * sinA,
            R.y,
            R.x * sinA + R.z * cosA
        );
        
        float rimVal = max(0.5, (1.0 - max(0.0, dot(dir, N)) ) );
        vec3 rim = C_ENERGY_COLOR * rimVal;
        
        // Increased multiplier from 0.25 to 2.0 to make the internal cubemap significantly brighter
        vec3 reflection = texture(iChannel3, rotatedR).xyz * 2.0;
        
        // Make it a bit stronger at rim
        float rimMultiplier = smoothstep(0.2, 1.0, rimVal * rimVal) * 16.0;
        
        // Inv rim
        float darkRim = pow(1.0 - rimVal, 1.5);
        
    	result = vec4(darkRim * (rim * rimMultiplier + reflection * rim), 1.0);
    }
    
    return result;
}

vec4 traceFloor(vec3 ray, vec3 dir, out bool hit, out float outT)
{
    vec4 result = vec4(0.0);
    hit = false;
    outT = -1.0;
    
    const vec3 N = vec3(0,1,0);
    const vec3 P = vec3(0,0,0);
    
    float d = dot(N, dir);
    
    float t = dot(P - ray, N) / d;
    if (t >= 0.0)
    {
        hit = true;
        outT = t;
        vec3 wpos = ray + t * dir;
        vec2 floorUv = wpos.xz / 16.0;
        
        vec3 reflectionVector = reflect(dir, N);
        vec4 floorTexture = texture(iChannel0, floorUv);
        vec3 floorAlbedo = floorTexture.rgb;
                                        
        // reflection                
        float floorReflectivity = pow(floorAlbedo.r, 16.0);
        float F = schlick(floorReflectivity, normalize(ray - wpos), N);
        vec3 floorReflection = texture(iChannel1, reflectionVector).rgb;
        
        // calculate normal map
        const vec2 texelSize = vec2(1.0 / 512.0, 1.0 / 512.0);
        
        float n = luminance(texture(iChannel0,vec2(floorUv.x,floorUv.y+texelSize.y)).xyz);
        float s = luminance(texture(iChannel0,vec2(floorUv.x,floorUv.y-texelSize.y)).xyz);
        float e = luminance(texture(iChannel0,vec2(floorUv.x+texelSize.x,floorUv.y)).xyz);
        float w = luminance(texture(iChannel0,vec2(floorUv.x-texelSize.x,floorUv.y)).xyz);         
        vec3 tanZ = vec3(0.0, (n-s), 1.0);
		vec3 tanX = vec3(1.0, (e-w), 0.0);
        vec3 floorNormal = normalize(cross(tanZ, tanX));
        
        // lambertian
        vec3 totalLighting = vec3(0.0);
        for (int i=0; i<C_NUM_SPHERES; i++)
        {
        	vec3 L = normalize(g_spherePositions[i] - wpos);
            float D = distance(g_spherePositions[i], wpos);
            float NdotL = max(0.0, dot(L, floorNormal));
            float attenuation = 1.0 - clamp(D / (C_SPHERE_RADIUS * 1.45), 0.0, 1.0);
            
            totalLighting += attenuation * NdotL * C_ENERGY_COLOR;
        }
        totalLighting/=4.;
        result.rgb = floorAlbedo * totalLighting + F * totalLighting * (0.13+ FFT(25.)*1.3);
    }
    
    return result;
}

void mainImage( out vec4 fragColor, in vec2 fragCoord )
{
    float zoomFactor = 0.7; 
    vec2 uv = (fragCoord.xy / iResolution.xy * 2.0 - 1.0) * vec2(iResolution.x/iResolution.y, 1.0) * zoomFactor;
    
    // Sample the bass/low frequency audio row data heavily
    float lowFreqAudio = texture(iChannel2, vec2(0.08, 0.25)).x;
    
    g_spherePositions[0] = vec3(5.0 * cos(iTime/3.0), 6.0 + sin(iTime), 15.0 + 5.0 * cos(iTime/5.0 + PI));
    g_spherePositions[1] = vec3(6.0 * sin(iTime/4.0 + PI*0.5), 6.0 - sin(iTime * 2.0 + PI/2.0), 40.0 + 4.0 * sin(iTime/4.0));
    g_spherePositions[2] = vec3(4.0 * cos(iTime/2.0 - PI*0.5), 6.0 + cos(iTime / 2.0 - PI*2.0), 100.0 + 6.0 * cos(iTime/2.0));
    
    vec2 mouse = iMouse.xy / iResolution.xy;
    if (iMouse.z <= 0.0) {
        mouse = vec2(0.5, 0.5);
    }
    
    float yaw = (mouse.x - 0.5) * PI * 2.0;
    float pitch = (mouse.y - 0.5) * PI * 0.5;
    
    vec3 camForward = vec3(sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch));
    vec3 camRight   = normalize(cross(vec3(0.0, 1.0, 0.0), camForward));
    vec3 camUp      = cross(camForward, camRight);
    
    vec3 rayOrigin = g_cameraPosition;
    vec3 rayDir = normalize(uv.x * camRight + uv.y * camUp + camForward);
    
    // Start with a blank canvas so we can lay elements down additively / structurally
    vec4 color = vec4(0.0);
    
    bool hitFloor = false;
    float floorDist = 0.0;
    vec4 floorColor = traceFloor(rayOrigin, rayDir, hitFloor, floorDist);
    
    if (hitFloor)
    {
        // Draw the floor, but let it blend into the background based on distance
        float floorFade = smoothstep(80.0, 150.0, floorDist);
        color.rgb = mix(floorColor.rgb, vec3(0.0), floorFade);
    }
    
    // Generate the starfield environment map
    vec3 starBackground = getStars(rayDir, lowFreqAudio);
    
    // Apply starfield to any areas that aren't completely occluded by the foreground floor
    if (!hitFloor)
    {
        color.rgb = starBackground;
    }
    else
    {
        float floorFade = smoothstep(80.0, 150.0, floorDist);
        color.rgb = mix(color.rgb, starBackground, floorFade);
    }
    
    for (int i=0; i<C_NUM_SPHERES; i++)
    {
        // Vector pointing directly from the camera to the center of the current sphere
        vec3 toSphere = normalize(g_spherePositions[i] - rayOrigin);
        
        // project screen position space relative to the sphere's local facing position
        vec3 localProj = rayDir - toSphere * dot(rayDir, toSphere);
        
        // Calculate the polar angle (0 to 1) wrapping perfectly around the sphere
        float angle = atan(dot(localProj, camUp), dot(localProj, camRight));
        float radialUv = (angle + PI) / (2.0 * PI);
        
        radialUv = abs(radialUv * 2.0 - 1.0);
        
        // Extract full audio waveform data wrapped around the calculated sphere angle
        float wave = texture(iChannel2, vec2(radialUv, 0.75)).x - 0.5;
        float freq = texture(iChannel2, vec2(radialUv, 0.25)).x;
        
        // Construct localized radial audio noise vector
        vec3 audioNoise = localProj * wave * 0.4 + (toSphere * freq * 0.05);
        
        // Apply the circular distortion directly to the camera's looking ray vector
        vec3 sphereRayDir = normalize(rayDir + audioNoise);
        
        bool hitSphere = false;
        vec4 sphereColor = traceSphere(rayOrigin, sphereRayDir, g_spherePositions[i], hitSphere);
        
        if (hitSphere)
        {
            // Mask out background pixels/stars inside the portal profile 
            float maskStrength = sphereColor.a;
            if (hitFloor) {
                // Keep the structural look over the nearby floor grids
                maskStrength *= smoothstep(20.0, 90.0, floorDist);
            }
            
            color.rgb = mix(color.rgb, vec3(0.0), maskStrength);
            color.rgb += sphereColor.rgb;        
        }
    }
    
    //  Out-of-bounds stars
    if(luminance(color.rgb) < 0.01) {
        color.rgb = starBackground;
    }
   
    color.rgb = tonemap_reinhard(color.rgb);
    fragColor = color;
}