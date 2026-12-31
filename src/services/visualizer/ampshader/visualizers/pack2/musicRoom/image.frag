// https://www.shadertoy.com/view/73SSWz
// ================= IMAGE (v5) =================
// iChannel0 = audio input (music/mic)
// iChannel1 = Buffer A (unchanged - peak caps)
// iChannel2 = wallpaper texture (assign in THIS tab; built-in Textures only)

// ================================================================
//                    ALL TUNABLE CONSTANTS
// ================================================================

// --- EQUALIZER ---
#define NUM_BARS   32.0   // frequency bars per wall
#define NUM_LEDS   12.0   // LED rows per bar
#define EQ_BOTTOM  0.03   // band starts at 3% of wall height
#define EQ_TOP     0.34   // band ends at 34% (lower third)
#define EQ_BRIGHT  4.2    // brightness of lit LEDs
#define EQ_GLOW    0.25   // colored bloom the bars cast on the wall
#define EQ_GAP 0.04 

// --- ROOM DIMENSIONS ---
#define ROOM_W     8.0    // half-width of the room
#define ROOM_H     6.0    // ceiling height

// --- CAMERA (fixed) ---
#define CAM_H      1.2    // eye height above the floor
#define CAM_PITCH  0.0   // base upward tilt (radians)
#define FOV        0.85   // larger = narrower field of view

// --- ROOM MOTION ---
#define ROT_SPEED  0.40   // continuous rotation speed (rad/sec)
#define BOB_AMT    0.17   // amplitude of the up/down tilt wave (radians)
#define BOB_SPEED  0.25   // speed of the up/down tilt wave
#define CAM_BOB    0.08   // vertical camera bob in units (0 = off)

// --- LIGHTING ---
#define LAMP_INTENSITY  1.1  // overall diffuse light power
#define LAMP_BASS_PULSE 0.6   // lamp pulse with bass (0 = off)
#define AMBIENT         0.5  // minimum light level
#define LAMP_COLOR vec3(0.33, 0.33, 1.00)  // one tone for all lamps (cyan here)


// --- CEILING PANELS (rectangular light fixtures) ---
#define PANEL_LONG   5.5   // half-length: strips span most of the ceiling
#define PANEL_SHORT  0.80  // half-width: slim strip profile
#define PANEL_BRIGHT 1.4   // panel surface brightness
#define PANEL_EDGE   0.05  // softness of the panel's edge

// --- LIGHT BEAMS (projected light under the panels) ---
#define CONE_STEPS    16    // raymarch samples (perf knob)
#define CONE_STRENGTH 0.16  // beam brightness
#define CONE_SPREAD   0.30  // how much the beam widens per unit downward

// --- FLOOR ---
#define FLOOR_REFLECT 0.05  // mirror strength (0 = dull, 1 = full mirror)
#define FLOOR_TILE    0.06  // floor texture tiling
#define POOL_STRENGTH 0.8   // bright light pools under the panels

// --- ATMOSPHERE ---
#define FOG        0.016   // distance fog density
#define VIGNETTE   0.45    // corner darkening
#define EXPOSURE 0.45   // master brightness: 1.0 = current, lower = dimmer room

#define FLOOR_TILE_SIZE 2.4    // world size of one dark tile (fallback mode)
#define GROUT_WIDTH     0.035  // thickness of the grout lines

// --- WALLS ---
#define WALL_COLOR vec3(0.0, 0.0, 0.0)  // paint color when no image is bound  


// --- ROOM EDGES (trim lines where surfaces meet) ---
#define EDGE_COLOR vec3(0.0)   // trim color (black; try vec3(0.05,0.04,0.03) for soft charcoal)
#define EDGE_WIDTH 0.02        // trim thickness in world units
#define EDGE_SOFT  0.02        // how softly the trim fades into the surface


#define ROOM_TILT   0.12  // how far the room's spin axis leans off vertical (radians)
#define TILT_WOBBLE 0.04  // slow breathing of the tilt amount (0 = rigid wobble)
#define TILT_SPEED  0.18  // speed of that breathing

// ================================================================

mat2 rot(float a) {
    float s = sin(a), c = cos(a);
    return mat2(c, -s, s, c);
}


// 0 at an edge, 1 away from it
float edgeMask(float distToEdge) {
    return smoothstep(EDGE_WIDTH, EDGE_WIDTH + EDGE_SOFT, distToEdge);
}

vec3 lampColor(int i) {
    //if (i == 0) return vec3(1.00, 0.30, 0.45); // pink/red
    //if (i == 1) return vec3(0.30, 0.85, 1.00); // cyan
    //if (i == 2) return vec3(1.00, 0.75, 0.30); // amber
    //return vec3(0.60, 0.35, 1.00);             // violet
    return LAMP_COLOR;
}






vec3 lampPos(int i) {
    float z = (float(i) - 1.5) * ROOM_W * 0.4; // -0.6W, -0.2W, +0.2W, +0.6W
    return vec3(0.0, ROOM_H - 0.05, z);
}

// Panel half-extents in xz: long side runs parallel to the panel's wall
vec2 panelHalf(int i) {
    return vec2(PANEL_LONG, PANEL_SHORT);
}

// Signed distance from point q to a rectangle with half-extents h (2D box SDF)
float sdBox2(vec2 q, vec2 h) {
    vec2 d = abs(q) - h;
    return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

vec3 lightAt(vec3 p, vec3 n, float bass) {
    vec3 acc = vec3(0.0);
    for (int i = 0; i < 4; i++) {
        vec3 lp = lampPos(i);
        lp.z = clamp(p.z, lp.z - PANEL_LONG, lp.z + PANEL_LONG); // nearest point on the strip
        vec3 ld = lp - p;
        float d = length(ld);
        float diff = max(dot(n, ld / d), 0.0);
        float atten = LAMP_INTENSITY / (4.0 + d * d * 0.30);
        acc += lampColor(i) * diff * atten * (0.85 + bass * LAMP_BASS_PULSE);
    }
    return acc + vec3(AMBIENT);
}

// Floor material: iChannel3 image if bound, else large dark tiles
vec3 floorMaterial(vec2 xz, float useFloorTex) {
    vec3 tex = texture(iChannel3, xz * FLOOR_TILE).rgb * 0.35;

    // --- Fallback: big dark tiles ---
    vec2 tileUV = xz / FLOOR_TILE_SIZE;
    vec2 tileID = floor(tileUV);
    vec2 f = fract(tileUV);

    // Grout lines
    float grout = smoothstep(0.0, GROUT_WIDTH, f.x) * smoothstep(1.0, 1.0 - GROUT_WIDTH, f.x)
                * smoothstep(0.0, GROUT_WIDTH, f.y) * smoothstep(1.0, 1.0 - GROUT_WIDTH, f.y);

    // Subtle per-tile brightness variation so it doesn't look synthetic
    float h = fract(sin(dot(tileID, vec2(127.1, 311.7))) * 43758.5453);
    vec3 tile = vec3(0.055, 0.055, 0.065) * (0.8 + h * 0.4);

    vec3 proc = mix(vec3(0.02), tile, grout); // dark grout between tiles

    return mix(proc, tex, useFloorTex);
}


vec3 wallpaper(vec2 wuv, float useTex) {
    vec3 tex = texture(iChannel2, wuv).rgb;
    // Fallback: solid paint with a whisper of large-scale variation
    // so the lighting has something to catch (pure flat reads as fake)
    float m = sin(wuv.x * 5.1) * sin(wuv.y * 3.7);
    vec3 proc = WALL_COLOR * (1.0 + m * 0.03);
    return mix(proc, tex, useTex);
}


vec3 shadeWall(vec3 p, int wallID, vec3 n, float bass, float useTex) {
    float u = (wallID < 2) ? p.z : p.x;
    float localU = (u / ROOM_W) * 0.5 + 0.5;
    float v = p.y / ROOM_H;

    vec3 paper = wallpaper(vec2(localU * 2.5, 1.0 - v * 0.95), useTex);
    vec3 col = paper * lightAt(p, n, bass) * 0.55;

    if (v > EQ_BOTTOM && v < EQ_TOP) {
        float vv = (v - EQ_BOTTOM) / (EQ_TOP - EQ_BOTTOM);

        float barIndex = floor(localU * NUM_BARS);
        float freqX = barIndex / NUM_BARS;
        float samplePos = fract(freqX + float(wallID) * 0.25);

        float audio = textureLod(iChannel0, vec2(samplePos, 0.25), 0.0).x;
        if (audio < 0.01) audio = (sin(iTime*4.0 + freqX*10.0 + float(wallID))*0.5+0.5)*0.3;
        audio = audio * audio * 1.5;

        float peak = texelFetch(iChannel1, ivec2(int(barIndex), wallID), 0).r;

        vec3 eqColor = lampColor(wallID);

        float ledRaw = vv * NUM_LEDS;
        float ledIndex = floor(ledRaw);
        float isLit = step(ledIndex, audio * NUM_LEDS);

        vec2 gridUV = fract(vec2(localU * NUM_BARS, ledRaw));
        float blockMask = step(EQ_GAP, gridUV.x) * step(gridUV.x, 1.0 - EQ_GAP) *
                  step(EQ_GAP, gridUV.y) * step(gridUV.y, 1.0 - EQ_GAP);

        vec3 ledColor = mix(eqColor, vec3(1.0), ledIndex / NUM_LEDS * 0.8);
        vec3 leds = ledColor * EQ_BRIGHT * isLit;

        float capIndex = clamp(floor(peak * NUM_LEDS), 0.0, NUM_LEDS - 1.0);
        float isCap = 1.0 - min(abs(ledIndex - capIndex), 1.0);
        isCap *= step(audio * NUM_LEDS, capIndex + 1.0);
        isCap *= smoothstep(0.06, 0.14, peak);                  // <-- add: hide cap at idle
        vec3 capColor = mix(eqColor, vec3(1.0), 0.45) * 1.8;    // <-- tone-tinted, not near-white
        leds = mix(leds, capColor, isCap);

        col += leds * blockMask;

        float litRegion = smoothstep(audio + 0.08, audio - 0.05, vv);
        col += eqColor * litRegion * EQ_GLOW * (0.5 + audio);
    }
    
    // Trim: vertical corners where walls meet, plus floor & ceiling junctions
float dCorner = ROOM_W - abs(u);                 // distance to the nearest wall-wall corner
float dHoriz  = min(p.y, ROOM_H - p.y);          // distance to floor/ceiling junction
col = mix(EDGE_COLOR, col, edgeMask(min(dCorner, dHoriz)));
    return col;
}

vec3 shadeCeiling(vec3 p, float bass) {
    vec3 col = vec3(0.028, 0.028, 0.035);
    for (int i = 0; i < 4; i++) {
        float d = sdBox2(p.xz - lampPos(i).xz, panelHalf(i));
        // Panel face: bright flat rectangle with a soft edge
        float panel = smoothstep(PANEL_EDGE, -PANEL_EDGE, d);
        // Slight hot center so the panel doesn't look totally flat
        float core = smoothstep(0.0, -min(PANEL_SHORT, PANEL_LONG) * 0.8, d);
        // Halo bleeding onto the ceiling around the fixture
        float glow = 0.30 / (0.3 + max(d, 0.0) * max(d, 0.0) * 2.5);
        col += lampColor(i) * (panel * (PANEL_BRIGHT + bass * 2.5)
                             + core * 0.8
                             + glow * (0.45 + bass));
    }
    float dWall = ROOM_W - max(abs(p.x), abs(p.z));
    col = mix(EDGE_COLOR, col, edgeMask(dWall));
    return col;
}

vec3 shadeFloorBase(vec3 p, float bass,  float useFloorTex) {
   vec3 n = vec3(0.0, 1.0, 0.0);
    vec3 alb = floorMaterial(p.xz, useFloorTex);
    vec3 col = alb * lightAt(p, n, bass);

    // Rectangular light pools matching the panel footprint (widened by spread)
    for (int i = 0; i < 4; i++) {
        float spread = ROOM_H * CONE_SPREAD;
        float d = sdBox2(p.xz - lampPos(i).xz, panelHalf(i));
        float pool = smoothstep(spread, spread * 0.15, d);
        col += lampColor(i) * pool * POOL_STRENGTH * (0.7 + bass);
    }
    return col;
}

float roomHit(vec3 ro, vec3 rd, out int face) {
    float tx = ((rd.x > 0.0 ? ROOM_W : -ROOM_W) - ro.x) / rd.x;
    float tz = ((rd.z > 0.0 ? ROOM_W : -ROOM_W) - ro.z) / rd.z;
    float ty = ((rd.y > 0.0 ? ROOM_H : 0.0)     - ro.y) / rd.y;
    if (tx < tz && tx < ty) { face = 0; return tx; }
    if (tz < ty)            { face = 1; return tz; }
    face = 2; return ty;
}

void mainImage( out vec4 fragColor, in vec2 fragCoord ) {
    vec2 uv = (fragCoord - 0.5 * iResolution.xy) / iResolution.y;

    float bass = textureLod(iChannel0, vec2(0.05, 0.25), 0.0).x;
    if (bass < 0.01) bass = (sin(iTime*2.0)*0.5+0.5)*0.2;
    bass *= bass;

    float floorSum = dot(texture(iChannel3, vec2(0.5)).rgb, vec3(1.0))
               + dot(texture(iChannel3, vec2(0.2, 0.7)).rgb, vec3(1.0))
               + dot(texture(iChannel3, vec2(0.8, 0.3)).rgb, vec3(1.0));
   
   
    float useFloorTex = step(0.02, floorSum);
 
    float texSum = dot(texture(iChannel2, vec2(0.5)).rgb, vec3(1.0))
                 + dot(texture(iChannel2, vec2(0.2, 0.7)).rgb, vec3(1.0))
                 + dot(texture(iChannel2, vec2(0.8, 0.3)).rgb, vec3(1.0));
    float useTex = step(0.02, texSum);

    vec3 ro = vec3(0.0, CAM_H, 0.0);
    vec3 rd = normalize(vec3(uv, FOV));
    rd.yz *= rot(-CAM_PITCH);            // camera's own fixed lean (screen-space)3
    rd.xz *= rot(iTime * ROT_SPEED);

      float tilt = ROOM_TILT + sin(iTime * TILT_SPEED) * TILT_WOBBLE;
    rd.yz *= rot(tilt);
    rd.xz *= rot(iTime * ROT_SPEED);

    vec3 col = vec3(0.0);
    float weight = 1.0;
    float firstT = 0.0;
    vec3 o = ro, d = rd;
    



    for (int bounce = 0; bounce < 2; bounce++) {
        int face;
        float t = roomHit(o, d, face);
        vec3 p = o + d * t;
        if (bounce == 0) firstT = t;

        if (face == 2 && d.y > 0.0) {
            col += weight * shadeCeiling(p, bass);
            break;
        }
        else if (face == 2) {
            col += weight * shadeFloorBase(p, bass, useFloorTex);
            if (bounce == 0 && FLOOR_REFLECT > 0.0) {
                weight *= FLOOR_REFLECT;
                o = p + vec3(0.0, 0.001, 0.0);
                d = reflect(d, vec3(0.0, 1.0, 0.0));
                continue;
            }
            break;
        }
        else {
            int wallID; vec3 n;
            if (face == 0) {
                wallID = d.x > 0.0 ? 0 : 1;
                n = vec3(d.x > 0.0 ? -1.0 : 1.0, 0.0, 0.0);
            } else {
                wallID = d.z > 0.0 ? 2 : 3;
                n = vec3(0.0, 0.0, d.z > 0.0 ? -1.0 : 1.0);
            }
            col += weight * shadeWall(p, wallID, n, bass, useTex);
            break;
        }
    }

    // Volumetric light shafts under the panels (rectangular footprint,
    // widening toward the floor)
    for (int s = 0; s < CONE_STEPS; s++) {
        float ts = firstT * (float(s) + 0.5) / float(CONE_STEPS);
        vec3 q = ro + rd * ts;
        for (int i = 0; i < 4; i++) {
            vec3 lp = lampPos(i);
            float widen = (lp.y - q.y) * CONE_SPREAD;
            float dR = sdBox2(q.xz - lp.xz, panelHalf(i)) - widen;
            float dens = smoothstep(0.0, -0.35, dR);
            dens *= smoothstep(0.0, 0.5, q.y) * (q.y / ROOM_H);
            col += lampColor(i) * dens * CONE_STRENGTH * (firstT / float(CONE_STEPS))
                   * (0.7 + bass * LAMP_BASS_PULSE);
        }
    }

    col *= EXPOSURE;
    col *= exp(-firstT * FOG);
    col *= 1.0 - dot(uv, uv) * VIGNETTE;
    fragColor = vec4(sqrt(max(col, 0.0)), 1.0);
}
