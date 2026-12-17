// https://www.shadertoy.com/view/7f3XWS
// Snare-driven camera roll feedback buffer.
// Adapted from scd3Rn (https://www.shadertoy.com/view/scd3Rn) by diatribes.
// Stores a single float at pixel (0,0): a persistent, exponentially-decaying
// roll value that strikes on snare hits and alternates direction so the
// camera doesn't lean one way. The coral scene buffer reads it back and
// adds it to the camera roll for the same "tracking tilt" reaction.

#define SNARE_THRESHOLD  0.4   // Minimum volume to trigger 0.45 is also a good value
#define SNARE_SENSITIVITY 1.9805  // Response multiplier
#define DECAY_RATE       0.42   // Lower = snappier return, Higher = longer roll hold

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    // Only use the bottom-left pixel to store data
    if (floor(fragCoord) == vec2(0.0)) {

        // 1. Read the previous frame's roll value from itself
        float lastRoll = texture(iChannel1, vec2(0.5) / iResolution.xy).r;

        // 2. Smoothly decay the last roll back toward 0.0
        lastRoll *= DECAY_RATE;

        // 3. Sample real-time snare data (same band as scd3Rn: x = 0.55)
        float snareAudio = texture(iChannel0, vec2(0.55, 0.0)).r;

        // 4. Threshold check
        if (snareAudio > SNARE_THRESHOLD) {
            float strikeIntensity = (snareAudio - SNARE_THRESHOLD) * SNARE_SENSITIVITY;

            // Alternating directions based on time so it doesn't just lean one way
            float currentStrike = strikeIntensity * sin(iTime * 8.0);

            // Take the largest movement (prevents sudden cancels if audio fluctuates)
            if (abs(currentStrike) > abs(lastRoll)) {
                lastRoll = currentStrike;
            }
        }

        // Save the value into the Red channel
        fragColor = vec4(lastRoll, 0.0, 0.0, 1.0);
    } else {
        discard;
    }
}
