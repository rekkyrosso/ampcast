// https://www.shadertoy.com/view/md3Sz4
// Fork of "Julie's Dunes study" by morisil. https://shadertoy.com/view/dllSWj
// 2023-03-21 23:14:02

// NOTE: audio on shadertoy works only if you interact ith the
// webpage while AudioContext is being created and then SoundCloud
// track is autoplayed. This visual does not exist without sound,
// pleese keep it in mind if you see a black screen. In such a case
// you can reload the page while interacting with it.

// Copyright Kazimierz Pogoda, 2023 - https://xemantic.com/
// I am the sole copyright owner of this Work.
// You cannot host, display, distribute or share this Work in any form,
// including physical and digital. You cannot use this Work in any
// commercial or non-commercial product, website or project. You cannot
// sell this Work and you cannot mint an NFTs of it.
// I share this Work for educational purposes, and you can link to it,
// through an URL, proper attribution and unmodified screenshot, as part
// of your educational material. If these conditions are too restrictive
// please contact me and we'll definitely work it out.

// copyright statement borrowed from Inigo Quilez

// Music by Julie Amouzegar Kim:
// https://soundcloud.com/julie-amouzegar/dunes-piano-version

// The music was composed by Julie, my dearest collaborator and
// cerebral sibling. This sequence of progressions appeared in
// Julie’s dream, and I was there as well. So even though I heard
// it already in her dream conceptually, I had to wait until she
// expressed it so I could perceive it. And I like it a lot,
// especially while listening to it on loop, while working on
// visuals driven by this music.

// See also Dunes - piano, study:
// https://www.shadertoy.com/view/cllSWM

// See also Generative Art Deco 4:
// https://www.shadertoy.com/view/mds3DX

const float SHAPE_SIZE = .618;
const float CHROMATIC_ABBERATION = .02;
const float ITERATIONS = 7.;
const float INITIAL_LUMA = .6;


float getColorComponent(in vec2 st, in float modScale, in float blur) {
    vec2 modSt = mod(st, 1. / modScale) * modScale * 2. - 1.;
    float dist = length(modSt);
    float angle = atan(modSt.x, modSt.y) + sin(iTime * .08) * 9.0;
    float shapeMap = smoothstep(SHAPE_SIZE + blur, SHAPE_SIZE - blur, sin(dist * 3.0) * .5 + .5);
    return shapeMap;
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = fragCoord / iResolution.xy;
    vec4 feedback = texture(iChannel0, uv);
    float blur = .4 + sin(iTime * .52) * .2;

    vec2 st =
        (2.* fragCoord - iResolution.xy)
        / min(iResolution.x, iResolution.y);
    vec2 origSt = st;

    st -= (feedback.r + feedback.g + feedback.b) * st * .3;

    st *= rotate2d(sin(iTime * .14) * .3);
    st *= (sin(iTime * .15) + 2.) * .3;
    
    st *= log(length(st * .428)) * 1.3;


    float modScale = 1.;

    vec3 color = vec3(0);
    float luma = INITIAL_LUMA;
    for (float i = 0.; i < ITERATIONS; i++) {
        vec2 center = st + vec2(sin(iTime * .12), cos(iTime * .13)) * 1.5;
        float fft = texture(iChannel0, vec2(length(center), .25)).r;
        
        vec3 shapeColor = vec3(
            getColorComponent(center - st * CHROMATIC_ABBERATION, modScale, blur),
            getColorComponent(center, modScale, blur),
            getColorComponent(center + st * CHROMATIC_ABBERATION, modScale, blur)        
        ) * luma;
        st *= 1.1 + getColorComponent(center, modScale, .04) * 1.2;
        st *= rotate2d(sin(iTime  * .05) * 1.33);
        color += shapeColor;
        color = clamp(color, 0., 1.);
        luma *= .6;
        blur *= .63;
    }

    float origDist = length(origSt);
    float zucconiDomain = ZUCCONI_OFFSET - origDist;
    vec3 audioColor = spectral_zucconi6(zucconiDomain) * feedback.a * .4;
    color *= feedback.rgb;
    color += audioColor;
    fragColor = vec4(color, 1.0);
}