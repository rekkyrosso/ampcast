// https://www.shadertoy.com/view/NXcSDf
struct CameraState {
    vec3 ro;
    vec3 ta;
    float roll;
    float fov;
    float bass;
    float mid;
    float treble;
    float kickEnv;
};


CameraState loadCameraState(sampler2D stateTex) {
    vec4 p0 = texelFetch(stateTex, ivec2(0, 0), 0);
    vec4 p1 = texelFetch(stateTex, ivec2(1, 0), 0);
    vec4 p2 = texelFetch(stateTex, ivec2(2, 0), 0);

    CameraState c;
    c.ro      = p0.xyz;
    c.roll    = p0.w;
    c.ta      = p1.xyz;
    c.fov     = p1.w;
    c.bass    = p2.x;
    c.mid     = p2.y;
    c.treble  = p2.z;
    c.kickEnv = p2.w;
    return c;
}
