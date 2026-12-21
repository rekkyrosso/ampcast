// https://www.shadertoy.com/view/NcjcWd
// =====================================================================
// NEON GLASS BOUQUET - Cubemap A: the studio as the glass sees it
// iChannel0 = Buffer A. Image samples this (filter: mipmap) for reflections and refractions,
// so the cube shows softboxes, neon tubes, the dripping wall and the floor ring bent through it.
// =====================================================================

void mainCubemap(out vec4 fragColor, in vec2 fragCoord, in vec3 rayOri, in vec3 rayDir) {
    Aud A;
#if AUDIO_REACTIVE
    vec4 A0 = texelFetch(iChannel0, ivec2(0, 0), 0);
    vec4 A1 = texelFetch(iChannel0, ivec2(1, 0), 0);
    vec4 A3 = texelFetch(iChannel0, ivec2(3, 0), 0);
    A.T = A1.x; A.hueK = A1.y; A.bass = A0.x; A.kick = A0.w; A.tk = A3.z;
#else
    A.T = iTime; A.hueK = 0.0; A.bass = 0.0; A.kick = 0.0; A.tk = 10.0;
#endif
    fragColor = vec4(studio(vec3(0.0), normalize(rayDir), A, 1.0 / 512.0, iChannel0, true), 1.0);
}
