// The planet and the stars round it, one full-frame fragment shader: Terra Dusk by Originkit (originkit.dev).
// Changed here: every map is its own texture, all of them are there before the first frame, and the planet is worked
// out only where it is.

export const VERT = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`

export const FRAG = `
#ifdef GL_OES_standard_derivatives
#extension GL_OES_standard_derivatives : enable
#endif
precision highp float;
uniform vec2 uCenter;      // globe centre, device px (y up)
uniform float uRadius;     // globe radius, device px
uniform float uDpr;
uniform mat3 uRot;         // view -> globe
uniform float uCloudRot;   // clouds' drift against the ground, radians
uniform vec3 uLight;       // toward the sun, view space
uniform vec3 uAtmo;        // linear
uniform float uStars;      // 0..1
uniform float uTime;
uniform vec2 uStarShift;   // device px
uniform sampler2D uDay;
uniform sampler2D uNight;
uniform sampler2D uWater;
uniform sampler2D uRelief;
uniform sampler2D uCloud;

const float PI = 3.14159265;
const float TAU = 6.28318531;
const float GLOW = 0.07;         // halo outside the limb, in radii
const float BUMP = 2.2;          // relief strength
const float SHADOW_REACH = 0.012;// how far toward the sun a cloud's shadow falls
const float EXPOSURE = 1.7;
const vec3 MOON = vec3(0.008, 0.012, 0.024);  // moonlight on the night side, linear
const float STAR_CELL = 7.0;     // CSS px per star cell
const float STAR_SHARE = 0.16;   // share of cells holding a star at full Stars

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

// Equirectangular lookup without the date-line seam (Tarini 2012): of two
// parameterisations whose wraps sit half a turn apart, use whichever is
// continuous across this pixel quad, so the mip level never jumps.
vec2 equi(vec3 q, float shift) {
    float u1 = fract(atan(q.x, q.z) / TAU + 0.5 + shift);
    float u2 = fract(u1 + 0.5) - 0.5;
#ifdef GL_OES_standard_derivatives
    float u = fwidth(u1) < fwidth(u2) - 0.001 ? u1 : u2;
#else
    float u = u1;
#endif
    return vec2(u, acos(clamp(q.y, -1.0, 1.0)) / PI);
}

// The globe and its glow at p, a distance r from the centre: linear light.
vec3 planet(vec2 p, float r, float ia, float halo) {
    vec2 s = r > 0.999 ? p / r * 0.999 : p;
    vec3 n = vec3(s, sqrt(max(0.0, 1.0 - dot(s, s))));   // view space
    vec3 q = uRot * n;                                     // globe space
    vec3 L = uRot * uLight;
    vec3 H = uRot * normalize(uLight + vec3(0.0, 0.0, 1.0));
    float cl = max(length(q.xz), 1e-4);
    vec3 east = vec3(q.z, 0.0, -q.x) / cl;
    vec3 north = cross(q, east);

    // Every lookup happens up here, before any branch, so the implicit
    // derivatives that pick mip levels are well defined.
    vec2 uv = equi(q, 0.0);
    vec2 uvc = equi(q, -uCloudRot / TAU);
    vec3 day = texture2D(uDay, uv).rgb;
    float night = texture2D(uNight, uv).r;
    float nightGlow = texture2D(uNight, uv, 3.0).r;   // a few mips down: the same lights, blurred
    float water = texture2D(uWater, uv).r;
    float h = texture2D(uRelief, uv).r;
    float hE = texture2D(uRelief, uv + vec2(1.5 / 2048.0, 0.0)).r;
    float hN = texture2D(uRelief, uv - vec2(0.0, 1.5 / 1024.0)).r;
    vec2 toSun = vec2(dot(L, east) / (TAU * cl), -dot(L, north) / PI) * SHADOW_REACH;
    float cov = texture2D(uCloud, uvc).r;
    float shade = texture2D(uCloud, uvc + toSun).r;

    vec3 nb = normalize(q - BUMP * (1.0 - water) * ((hE - h) * east + (hN - h) * north));
    float ndlS = dot(q, L);            // smooth sphere: the terminator
    float ndl = dot(nb, L);            // with relief: the land's own slopes
    float mu = n.z;
    // The sun reddens as it grazes the terminator.
    vec3 sun = mix(vec3(1.0, 0.45, 0.22), vec3(1.0), smoothstep(0.0, 0.3, ndlS));

    vec3 alb = pow(day, vec3(2.2));
    float diff = max(ndl, 0.0) * smoothstep(-0.08, 0.12, ndlS);
    vec3 col = alb * sun * diff;

    // Glint on open water: a tight core and a broad sheen.
    float nh = max(dot(q, H), 0.0);
    col += sun * water * (pow(nh, 240.0) * 0.22 + pow(nh, 24.0) * 0.025) * smoothstep(0.0, 0.25, ndlS);
    col *= 1.0 - 0.55 * shade;

    // Moonlight: the night side is never quite black from orbit.
    float dark = 1.0 - smoothstep(-0.16, 0.06, ndlS);
    col += alb * MOON * dark;

    // City lights, read as brightness: suburbs fade into the dark, sparse towns burn sodium orange, and only the
    // dense cores whiten. A blurred copy adds the haze in the air above; the long path near the limb dims the lot.
    float li = clamp((night - 0.035) / 0.40, 0.0, 1.0);
    float lg = clamp((nightGlow - 0.035) / 0.40, 0.0, 1.0);
    vec3 lamp = mix(vec3(1.0, 0.46, 0.13), vec3(1.0, 0.84, 0.62), smoothstep(0.35, 0.9, li));
    vec3 city = lamp * li * li * 2.4 + vec3(1.0, 0.42, 0.12) * lg * 0.45;
    col += city * dark * (1.0 - 0.85 * cov) * (0.35 + 0.65 * mu);

    float cdiff = smoothstep(-0.12, 0.25, ndlS) * (0.2 + 0.8 * max(ndlS, 0.0));
    col = mix(col, vec3(0.92, 0.94, 0.97) * (sun * cdiff + MOON * dark), cov);

    // Atmosphere: haze thickens toward the limb, a bright limb line on the
    // lit side, and an orange band where the terminator meets the edge.
    float lit = smoothstep(-0.35, 0.5, ndlS);
    float rim = 1.0 - mu;
    col = mix(col, uAtmo * 0.35 * lit, pow(rim, 3.0) * 0.55);
    col += uAtmo * (pow(rim, 1.6) * 0.05 + pow(rim, 6.0) * 0.8) * lit;
    col += vec3(1.0, 0.38, 0.12) * pow(rim, 3.0) * exp(-ndlS * ndlS / 0.012) * 0.22;

    float hl = smoothstep(-0.5, 0.7, dot(vec3(p / max(r, 1e-4), 0.0), uLight));
    return col * ia + uAtmo * halo * hl * 0.9 * (1.0 - ia);
}

void main() {
    vec2 frag = gl_FragCoord.xy;
    vec2 p = (frag - uCenter) / uRadius;
    float r = length(p);
    float ia = clamp((1.0 - r) * uRadius + 0.5, 0.0, 1.0);
    float t = max(r - 1.0, 0.0) / GLOW;
    float halo = exp(-t * 3.5) * (1.0 - smoothstep(0.0, 1.0, t));
    // Most of the frame is only stars: the planet is not worked out there.
    vec3 lin = t < 1.0 ? planet(p, r, ia, halo) : vec3(0.0);

    // ACES filmic roll-off, then display gamma.
    vec3 x = lin * EXPOSURE;
    vec3 rgb = pow(clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0), vec3(1.0 / 2.2));

    if (uStars > 0.0) {
        vec2 sp = (frag + uStarShift) / (STAR_CELL * uDpr);
        vec2 id = floor(sp);
        float h0 = hash(id);
        if (h0 < uStars * STAR_SHARE) {
            vec2 pos = vec2(hash(id + 17.3), hash(id + 41.9)) * 0.7 + 0.15;
            float d = length(fract(sp) - pos) * STAR_CELL;
            float mag = pow(hash(id + 7.1), 5.0);
            float tw = 0.7 + 0.3 * sin(uTime * (0.6 + 2.0 * hash(id + 3.3)) + h0 * 80.0);
            float star = exp(-d * d / (0.25 + 0.6 * mag)) * (0.15 + 0.85 * mag) * tw;
            rgb += vec3(star) * (1.0 - ia) * (1.0 - clamp(halo * 1.5, 0.0, 1.0));
        }
    }
    // Premultiplied: glow and stars add over whatever is behind.
    gl_FragColor = vec4(rgb, max(ia, max(rgb.r, max(rgb.g, rgb.b))));
}`
