// https://www.shadertoy.com/view/N3yGWc
// Glass DNA viusalizer ©2026 Orblivius [ kilja ]

#define iScale      1.0          // pinch zoom   (1 = untouched)
#define iOrigin     vec2(0.0)    // pan offset
#define uSceneRot   vec2(0.0)    // camera tilt / orbit (pitch, yaw), radians
#define uSceneRoll  0.0          // camera roll, radians
#define gAutorotate 0.0          // accumulated auto-rotate angle, radians

#define iBPM          113.0
#define iBeatNum      floor(iTime * (iBPM / 60.0))
#define iBeat         (iTime * (iBPM / 60.0))
#define iBeatDet      max(0.0, sin(fract(iTime * (iBPM / 60.0)) * 3.14159265 * 6.0))
#define gKicksPresent 1.0        // 1 = onsets arriving

#define FFT_N 256
#define _v9_TIME (iTime)
#define _v9_SIN_DENSITY 0.4
#define _v9_COLOR_DIFFERENCE 0.8
#define _v9_AUD_GAIN 0.5
#define DNA_AMP_BASE 1.20
#define DNA_AMP_SPAN 1.90
#define DNA_SIZE_BASE 0.150
#define DNA_PERSP     0.330
#define DNA_STEM_W   0.105
#define DNA_STEM_SPLIT 0.05
#define DNA_AMB      0.28
#define DNA_SPEC     0.78
#define DNA_RIM      0.35
#define DNA_LIGHT    normalize(vec3(-0.45, 0.55, 0.70))
#define DNA_INNER    1.00
#define DNA_INNER_STEM 0.00
#define DNA_INNER_K  1.15
#define DNA_INNER_FADE 0.62
#define DNA_STACK    0.32
#define DNA_CAUS     0.00
#define DNA_MOUSE    1.00
#define DNA_TILT     1.10
#define DNA_BG_RATE  0.22
#define DNA_BG_ARC   0.30
#define DNA_DIRT     0.32
#define DNA_DIRT_L   0.42
#define DNA_ABSORB   2.15
#define DNA_TIR      0.50
#define DNA_TIR_A    0.92
#define DNA_TIR_B    0.985
#define DNA_SAT      1.05
#define DNA_IOR      1.62
#define DNA_REFRACT_PX 0.34
#define DNA_GLOW_ADD 1.60
#define DNA_ENV      0.85
#define DNA_ENV_K    1.35
#define DNA_ENV_FRES 0.70
#define DNA_CAUS_F  244.0
#define DNA_CAUS_W   0.12
#define DNA_SKY_K    1.00
#define DNA_MAGNIFY  0.30
#define DNA_REFRACT  0.330
#define DNA_FADE     0.28
#define DNA_OPACITY  0.02
#define DNA_OPACITY_F 0.20
#define DNA_TINT     0.05
#define DNA_HUE_VARY 0.0
#define DNA_PHONG    0.14
#define DNA_PHONG_KD 0.60
#define DNA_PHONG_KS 120.0
#define DNA_PHONG_KR 0.80
#define DNA_COL_FLOOR 0.70
#define DNA_EDGE     0.18
#define _v9_aud(x,y) (texelFetch(iChannel0, ivec2(int(fract((x)+(y)*0.31)*float(FFT_N)),0),0).r)
#define _v9_BLEND(dest, srcCol, srcDepth, srcAlpha) dest = mix(dest, (srcCol) * (srcDepth), (srcAlpha))
#define SD_DUNE_SCROLL 0.0
#define SD_PITCH   0.92
#define SD_TWIST   0.62
#define SD_HELIXR  1.05
#define SD_HELIXA  0.95
#define SD_BALL    0.20
#define SD_BALLA   0.26
#define SD_STEM    0.085
#define SD_BACK    0.105
#define SD_FILLET  0.018
#define SD_IOR     0.62
#define SD_ABSORB  1.55
#define SD_GLOW    0.80
#define SD_SPIN    0.80
#define SD_ROLL    0.0
#define SD_CELLS   3
#define SD_STEPS   64
#define SD_MAXD    34.0
#define SD_FOV     1.7
#define SD_DIST    10.2
#define SD_ROLL0   -0.8
#define SD_CAM_X   300
#define SD_BAND_P  1.05
#define SD_BAND_LO 0.06
#define SD_BAND_HI 0.62
#define SD_VIB_RATE 17.0
#define SD_VIB_AMT  0.10
#define SD_VIB_K    2.1
#define SD_W_AMT    0.14
#define SD_W_BASS   0.30
#define SD_W_K      0.85
#define SD_W_FREQ   3.4
#define SD_W_RATE   0.30
#define SD_W_SPAN   9.0
#define SD_W_INVW2  0.148
#define SD_C_AMT   0.34
#define SD_C_BASS  0.45
#define SD_C_W     1.7
#define SD_C_INVW2 0.346
#define SD_C_SPEED 17.0
#define SD_C_SPAN  30.0
#define SD_RMAX       2.95
#define SD_BOUND_SKIP 0.25
#define DNA_BG_BEATS 4.0
#define DNA_BG_JUMP  0.42
#define SD_TWIST_C  0.8138785
#define SD_TWIST_S  0.5810352
#define SD_W_K_C    0.6599831
#define SD_W_K_S    0.7512804
#define SD_VIB_K_C (-0.5048461)
#define SD_VIB_K_S  0.8632094
#define SD_HUE_RATE  0.17
#define SD_HUE_ARC   0.55
#define SD_HUE_CYCLE 0
#define SD_STATE_X   301
#define SD_MARCH_WRAP 64.0
#define SD_BEATS_FROM_BPM 1
#define SD_BEAT_SHIFT 1.0
#define SD_BEAT_STEP 0.0
#define SD_BEAT_JERK 4.5
    #define SD_BAND_TRIM vec4(0.55, 1.00, 1.60, 2.60)
    #define SD_C_BEATS 1.0
    #define SD_C_PHASE 0.5
    #define SD_C_RANDOM 1
#define SD_HUE_X 301
#define SD_REFR_TUN 1
#define SD_REFR_DZ  0.4
#define SD_DRAG_YAW   7.0
#define SD_DRAG_PITCH 3.0
#define DNA_ATTACK   0.995
#define DNA_RELEASE  0.80
#define DNA_AUD_GAIN 0.5
#define DNA_REL_CURVE 1.90
#define DNA_REL_FLOOR 0.22
