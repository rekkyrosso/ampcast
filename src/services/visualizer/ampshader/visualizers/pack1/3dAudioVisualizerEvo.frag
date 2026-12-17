// https://www.shadertoy.com/view/73y3zy
/* "3D Audio Visualizer Evo" by Visualboy - 2026 

    Original shader by "3D Audio Visualizer" by @kishimisu - 2022 (https://www.shadertoy.com/view/dtl3Dr)
    
    This work is licensed under a Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International License (https://creativecommons.org/licenses/by-nc-sa/4.0/deed.en)

    Audio-reactive light box extrusion & audio-driven camera dynamics modified.
*/

#define SPEED      4.0
#define BEAT_ZOOM  2.0
#define AUDIO_GAIN 1.3

#define USE_MIC    0     // 1 = Microphone , 0 = Audio Track File
#define MIC_BOOST  1.4   // Additional gain multiplier for unmastered mic input

#define st(t1, t2, v1, v2) mix(v1, v2, smoothstep(t1, t2, iTime * SPEED))
#define light(d, att) 1. / (1.+pow(abs(d*att), 1.3))

/* Audio-related functions */
#if USE_MIC
    #define getLevel(x) (texelFetch(iChannel0, ivec2(int(x*512.), 0), 0).r * AUDIO_GAIN * MIC_BOOST)
#else
    #define getLevel(x) (texelFetch(iChannel0, ivec2(int(x*512.), 0), 0).r * AUDIO_GAIN)
#endif

#define logX(x,a,c) (1./(exp(-a*(x-c))+1.))

float logisticAmp(float amp){
   float c = st(0., 10., .8, 1.), a = 20.;  
   return (logX(amp, a, c) - logX(0.0, a, c)) / (logX(1.0, a, c) - logX(0.0, a, c));
}
float getPitch(float freq, float octave){
   freq = pow(2., freq)   * 261.;
   freq = pow(2., octave) * freq / 12000.;
   return logisticAmp(getLevel(freq));
}
float getVol(float samples) {
    float avg = 0.;
    for (float i = 0.; i < samples; i++) avg += getLevel(i/samples);
    return avg / samples;
}
/* ----------------------- */

float sdBox( vec3 p, vec3 b ) {
  vec3 q = abs(p) - b;
  return length(max(q,0.0)) + min(max(q.x,max(q.y,q.z)),0.0);
}

float hash13(vec3 p3) {
	p3  = fract(p3 * .1031);
    p3 += dot(p3, p3.zyx + 31.32);
    return fract((p3.x + p3.y) * p3.z);
}

void mainImage( out vec4 fragColor, in vec2 fragCoord ) {
    float time = iTime * SPEED;
    vec2 uv    = (2.*fragCoord-iResolution.xy)/iResolution.y;
    vec3 col   = vec3(0.);
    
    // Audio feature extraction
    float vol    = getVol(8.);
    float bass   = getLevel(0.02);
    float treble = getLevel(0.75);
    
    float hasSound = 1.0;
#if !USE_MIC
    if (iChannelTime[0] <= 0.) hasSound = 0.0;
#endif

    // --- 1. BOUNDED CINEMATIC CAMERA SEQUENCER ---
    // Camera positions restricted within the bounding container
    float camT = time * 0.25;
    int seqIndex = int(floor(iTime / 12.0)) % 3; // Switch view mode every 12 seconds
    
    vec3 ro, ta;
    float roll = 0.0;

    if (seqIndex == 0) {
        // Frontal view with smooth bounded oscillation along Z
        ro = vec3(sin(camT * 1.5) * 2.0, cos(camT * 1.2) * 1.5, sin(camT * 0.8) * 5.0);
        ta = vec3(0.0, 0.0, ro.z + 5.0);
        roll = sin(camT) * 0.15;
    } else if (seqIndex == 1) {
        // Low-angle perspective looking upward
        ro = vec3(sin(camT * 1.8) * 3.0, -2.5, sin(camT * 0.7) * 6.0);
        ta = ro + vec3(-sin(camT) * 1.0, 1.8, 4.0);
        roll = sin(camT * 1.5) * 0.2;
    } else {
        // Dynamic perspective angle
        ro = vec3(cos(camT * 1.2) * 3.5, sin(camT * 1.5) * 2.0, -sin(camT * 0.9) * 5.0);
        ro.z  += vol * BEAT_ZOOM * hasSound;
        ta = vec3(sin(camT) * 1.5, 0.0, 0.0);
        roll = -cos(camT) * 0.3;
    }

    // Audio-driven camera displacement + Beat zoom along Z axis
    ro.xy += vec2((bass - 0.5) * 1.2, (vol - 0.5) * 0.8) * hasSound;
    ro.z  -= vol * BEAT_ZOOM * hasSound;

    // --- 2. LOOK-AT SYSTEM & OPTICAL PUMPING ---
    vec3 up = vec3(sin(roll), cos(roll), 0.0);
    vec3 ww = normalize(ta - ro);
    vec3 uu = normalize(cross(ww, up));
    vec3 vv = normalize(cross(uu, ww));

    // FOV pulses on bass kick
    float opticalPump = 1.3 - (bass * 0.35 * hasSound);
    vec3 rd = normalize(uv.x * uu + uv.y * vv + opticalPump * ww);

    // --- 3. LIGHT FLARE & STROBE ---
    float lightFlare = 1.0 + smoothstep(0.4, 1.0, bass) * 2.0 * hasSound;
    if (treble > 0.6 && hasSound > 0.5) {
        lightFlare *= mix(1.0, 1.8, step(0.5, fract(time * 6.0))); 
    }

    // --- RAYMARCHING CORE ---
    for (float i = 0., t = 0.; i < 30.; i++) {
        vec3 p  = ro + t * rd;        
        
        vec3 id = floor(abs(p));
        vec3 q  = fract(p) - .5;
        
        float freq  = smoothstep(16., 0., id.z)*3.*hasSound + hash13(id)*3.5;
        float pitch = getPitch(freq, 1.);

        vec3 boxExt = vec3(.12) + vec3(.08, .35 * pitch, .15 * pitch);
        
        float boxRep = sdBox(q, boxExt);
        float boxCtn = sdBox(p, vec3(7.5, 6.5, 16.5));

        float dst = max(boxRep, abs(boxCtn) - vol*.2);     
       
        col += vec3(.8,.6,1) * (cos(id*.4 + vec3(0,1,2) + time) + 2.) 
             * light(dst * -1.0, 10. - vol) 
             * pitch * lightFlare;
        
        t += dst;
    }
    
    fragColor = vec4(col,1.0);   
}