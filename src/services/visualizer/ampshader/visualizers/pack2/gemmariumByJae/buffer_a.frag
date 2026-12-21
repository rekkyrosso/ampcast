// https://www.shadertoy.com/view/tXVyRc
// ============================================================
// Buffer A: Shadertoy-audio-compatible + Beat/State Extras
// ------------------------------------------------------------
// iChannel0 = Music
// iChannel1 = This buffer (feedback)
//
// Drop-in goal:
//   - Optionally copy FFT (row y=0) and waveform (row y=1) exactly like Shadertoy Music.
//   - Write extra beat/state data on the next available row after the copied audio rows.
//
// Shadertoy Music convention:
//   y=0: spectrum (FFT)
//   y=1: waveform
// ============================================================

#define FFT_BINS 512

// --------- OPTIONAL AUDIO COPIES ---------
// 1 = forward that row exactly like the Music texture.
// 0 = leave that row black (you can still bind Music separately if you want).
#define COPY_FFT_ROW   1
#define COPY_WAVE_ROW  0

// Fixed Shadertoy row indices
#define FFT_ROW_Y   0
#define WAVE_ROW_Y  1
#define EXTRAS_Y 2

// --------- EXTRAS LAYOUT (row y=EXTRAS_Y) ---------
// Only x=0..4 are used:
//   (0,EXTRAS_Y): state/output: R=flash, G=silence, B=thresh, A=hit (1 frame)
//   (1,EXTRAS_Y): smoothed bass energy: R=smB
//   (4,EXTRAS_Y): bass band descriptor: R=start, G=end (exclusive)

// --------- MANUAL BASS BAND SETTINGS (edit these) ---------
// Different songs can need different settings.  Beeing as tight as possible can really help, like bass end being below 11.
// Setting bass start to something 2 and above can avoid some low bass junk.
#define BASS_START  3
#define BASS_END    15

// Detector settings
#define BASS_GAIN          0.9
#define THRESHOLD_DECAY    5.0
#define THRESHOLD_MIN      0.20 // really usefull.  Lower is more sensitve.
#define REFRACTORY_JUMP    0.70
#define MIN_BEAT_INTERVAL  0.14
#define TOOSOON_RAISE      0.95

// Smoothing
#define SMOOTH_HZ_BASS     12.0

// Flash shaping
#define FLASH_GAIN         1.2
#define FLASH_DECAY        8.0

float alphaHz(float hz, float dt)
{
    return 1.0 - exp(-hz * dt);
}

float musicFFT(int i)
{
    return texelFetch(iChannel0, ivec2(i, 0), 0).x;
}

float musicWave(int i)
{
    return texelFetch(iChannel0, ivec2(i, 1), 0).x;
}

float bandAvgMusic(int startBin, int width)
{
    float s = 0.0;
    for (int k = 0; k < FFT_BINS; k++)
    {
        if (k >= width) break;
        s += musicFFT(startBin + k);
    }
    return s / float(width);
}

void mainImage(out vec4 fragColor, in vec2 fragCoord)
{
    ivec2 p = ivec2(fragCoord);

    // --------------------------------------------------------
    // Shadertoy-compatible audio rows
    // --------------------------------------------------------
#if COPY_FFT_ROW
    if (p.y == FFT_ROW_Y && p.x >= 0 && p.x < FFT_BINS)
    {
        fragColor = vec4(musicFFT(p.x), 0.0, 0.0, 1.0);
        return;
    }
#endif

#if COPY_WAVE_ROW
    if (p.y == WAVE_ROW_Y && p.x >= 0 && p.x < FFT_BINS)
    {
        fragColor = vec4(musicWave(p.x), 0.0, 0.0, 1.0);
        return;
    }
#endif

    // --------------------------------------------------------
    // Extras row only uses a handful of pixels
    // --------------------------------------------------------
    if (p.y != EXTRAS_Y || p.x > 4)
    {
        fragColor = vec4(0.0);
        return;
    }

    float dt = max(iTimeDelta, 1e-6);

    int wB = BASS_END - BASS_START;
    int sB = BASS_START;

    // (4, EXTRAS_Y): bass band descriptor
    if (p.x == 4)
    {
        fragColor = vec4(float(sB), float(sB + wB), 1.0, 1.0);
        return;
    }

    // (1, EXTRAS_Y): smoothed bass energy
    if (p.x == 1)
    {
        float eB = bandAvgMusic(sB, wB);
        if (iFrame == 0)
        {
            fragColor = vec4(eB, 0.0, 0.0, 1.0);
            return;
        }

        vec4 prev = texelFetch(iChannel1, ivec2(1, EXTRAS_Y), 0);
        float smB = mix(prev.r, eB, alphaHz(SMOOTH_HZ_BASS, dt));
        fragColor = vec4(smB, 0.0, 0.0, 1.0);
        return;
    }

    // (0, EXTRAS_Y): detector state + outputs
    if (p.x == 0)
    {
        if (iFrame == 0)
        {
            fragColor = vec4(0.0, 1e9, 0.5, 0.0);
            return;
        }

        vec4 st = texelFetch(iChannel1, ivec2(0, EXTRAS_Y), 0);
        float flash   = st.r;
        float silence = st.g;
        float thresh  = st.b;

        flash *= exp(-FLASH_DECAY * dt);

        float prevBass = texelFetch(iChannel1, ivec2(1, EXTRAS_Y), 0).r;

        float eB  = bandAvgMusic(sB, wB);
        float smB = mix(prevBass, eB, alphaHz(SMOOTH_HZ_BASS, dt));

        float fluxB = max(0.0, smB - prevBass) / dt;
        float combinedFlux = fluxB * BASS_GAIN;

        thresh = max(THRESHOLD_MIN, thresh * exp(-THRESHOLD_DECAY * dt));
        silence += dt;

        float hit = 0.0;

        if (combinedFlux > thresh)
        {
            bool tooSoon = (silence < MIN_BEAT_INTERVAL);

            if (tooSoon)
            {
                thresh = max(thresh, combinedFlux * TOOSOON_RAISE);
            }
            else
            {
                silence = 0.0;
                thresh  = max(thresh, combinedFlux * REFRACTORY_JUMP);

                float strength = combinedFlux;
                flash = max(flash, clamp(strength * FLASH_GAIN, 0.0, 1.0));
                hit = 1.0;
            }
        }

        fragColor = vec4(flash, silence, thresh, hit);
        return;
    }

    fragColor = vec4(0.0);
}

