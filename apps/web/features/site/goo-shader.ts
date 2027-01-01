// The limits baked into the shader.
export const STRANDS = 7
export const POINTS = 12 // along a strand
export const SPIKES = 8

export const VERT = `attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`

/*
 * One signed distance field: the pill, a mound pulled toward the pointer, the strands (tapered capsules) and spikes, all
 * joined with a smooth minimum so every join melts into the next. It also carries a "thickness", so each part is shaded
 * with its own round profile. Normals come from that height, and the colour is lacquer reflecting a simple studio.
 */
export const FRAG = `precision highp float;
uniform vec2 uRes;      // canvas px
uniform float uDpr;
uniform vec4 uPill;     // x, y, w, h in css px
uniform vec4 uPts[${STRANDS * POINTS}]; // x, y, radius, unused
uniform vec4 uBox[${STRANDS}];      // each strand's bounds, radius included
uniform float uCount;   // strands in use
uniform vec4 uSpk[${SPIKES}];    // base x, y, tip x, y
uniform vec4 uSpkR[${SPIKES}];   // base radius, alive
uniform vec4 uMound;    // from x, y to x, y
uniform vec2 uMoundR;   // radius at base, radius at tip
uniform float uLean;
uniform vec3 uBase;     // the lacquer itself

vec2 smin(vec2 a, vec2 b, float k){
  // smooth union of (distance, thickness) pairs
  float h = clamp(0.5 + 0.5 * (b.x - a.x) / k, 0.0, 1.0);
  return vec2(mix(b.x, a.x, h) - k * h * (1.0 - h), mix(b.y, a.y, h));
}
// exact distance to a tapered capsule (a circle of radius ra at a, rb at b, joined by tangents)
float cone(vec2 p, vec2 a, vec2 b, float ra, float rb, out float r){
  vec2 pb = b - a;
  p -= a;
  float h = dot(pb, pb);
  float t = clamp(dot(p, pb) / (h + 1e-4), 0.0, 1.0);
  r = mix(ra, rb, t);
  float bb = ra - rb;
  // too short to taper: the larger circle swallows the smaller one
  if (h <= bb * bb + 1e-3) return ra > rb ? length(p) - ra : length(p - pb) - rb;
  vec2 q = vec2(dot(p, vec2(pb.y, -pb.x)), dot(p, pb)) / h;
  q.x = abs(q.x);
  vec2 c = vec2(sqrt(h - bb * bb), bb);
  float k = c.x * q.y - c.y * q.x;
  float m = dot(c, q);
  float n = dot(q, q);
  if (k < 0.0) return sqrt(h * n) - ra;
  if (k > c.x) return sqrt(h * (n + 1.0 - 2.0 * q.y)) - rb;
  return m - ra;
}
vec2 field(vec2 p){
  float rr = uPill.w * 0.5;
  vec2 c = vec2(uPill.x + uPill.z * 0.5, uPill.y + rr);
  float a = max(0.0, uPill.z * 0.5 - rr);
  vec2 q = p - c;
  vec2 body = vec2(length(q - vec2(clamp(q.x, -a, a), 0.0)) - rr, rr);
  float r;
  if (uMoundR.x > 0.01) {
    float dm = cone(p, uMound.xy, uMound.zw, uMoundR.x, uMoundR.y, r);
    body = smin(body, vec2(dm, rr), 14.0);
  }
  // strands, melted into each other a little and into the body a lot
  vec2 st = vec2(1e5, 2.0);
  for (int s = 0; s < ${STRANDS}; s++) {
    if (float(s) >= uCount) break;
    // A strand more than 20 px away cannot change anything drawn: the widest melt is 14 px.
    vec4 bx = uBox[s];
    vec2 ob = max(max(bx.xy - p, p - bx.zw), 0.0);
    if (dot(ob, ob) > 400.0) continue;
    // one strand is a hard union of its pieces (no beads at the joints)...
    vec2 one = vec2(1e5, 2.0);
    for (int i = 0; i < ${POINTS - 1}; i++) {
      vec4 A = uPts[s * ${POINTS} + i];
      vec4 B = uPts[s * ${POINTS} + i + 1];
      if (length(p - (A.xy + B.xy) * 0.5) - 0.5 * length(B.xy - A.xy) - max(A.z, B.z) > one.x) continue;
      float d = cone(p, A.xy, B.xy, A.z, B.z, r);
      if (d < one.x) one = vec2(d, r + 0.3);
    }
    // ...and neighbouring strands melt together where they touch
    st = smin(st, one, 3.5);
  }
  for (int k = 0; k < ${SPIKES}; k++) {
    if (uSpkR[k].y < 0.5) continue;
    float d = cone(p, uSpk[k].xy, uSpk[k].zw, uSpkR[k].x, 0.35, r);
    st = smin(st, vec2(d, r + 1.0), 3.0);
  }
  vec2 res = smin(body, st, 11.0);
  // deep inside the body, keep the body's round profile even where a strand root overlaps it
  res.y = max(res.y, body.y * clamp(-body.x / 6.0, 0.0, 1.0));
  return res;
}

float env(vec3 R){
  R.x += uLean * 0.18;
  float up = -R.y;
  float e = 0.015;
  e += smoothstep(0.3, 0.5, up) * smoothstep(0.75, 0.55, up) * smoothstep(0.8, 0.5, abs(R.x)) * 2.6; // softbox above
  e += smoothstep(0.8, 0.95, up) * 0.6;                                      // ceiling
  e += smoothstep(-0.5, -0.7, R.x) * smoothstep(0.5, 0.25, abs(R.y)) * 1.1;  // window, left
  e += smoothstep(0.6, 0.85, R.x) * smoothstep(0.6, 0.2, abs(R.y)) * 0.5;    // fill, right
  e += smoothstep(0.25, 0.7, R.y) * 0.5;                                     // floor
  return e;
}

void main(){
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uDpr;
  vec2 f = field(p);
  float d = f.x;
  float aa = clamp(0.5 - d * uDpr, 0.0, 1.0);
  if (aa <= 0.0) { gl_FragColor = vec4(0.0); return; }
  // round profile: a circle of radius = local thickness. The slope comes from the profile, the direction from the field.
  float B = max(f.y, 0.8);
  float s = clamp(-d, 0.0, B);
  float z = sqrt(max(1e-3, s * (2.0 * B - s)));
  float slope = min((B - s) / z, 6.0);
  float e = 0.5;
  vec2 g = vec2(field(p + vec2(e, 0.0)).x - d, field(p + vec2(0.0, e)).x - d);
  g = length(g) > 1e-6 ? normalize(g) : vec2(0.0);
  vec3 n = normalize(vec3(g * slope, 1.0));
  vec3 R = reflect(vec3(0.0, 0.0, -1.0), n);
  float fres = 0.05 + 0.95 * pow(1.0 - n.z, 3.0);
  // A bright lacquer, unlike a black one, needs its own shade to look round: darker as it turns away, most underneath.
  vec3 col = uBase * (1.0 - (1.0 - n.z) * (0.42 + 0.3 * n.y));
  col += min(env(R) * fres * 0.7, 0.8) * vec3(0.96, 0.98, 0.95);
  col += pow(max(dot(R, normalize(vec3(-0.35, -0.75, 0.56))), 0.0), 70.0) * 0.7;
  col += pow(max(dot(R, normalize(vec3(0.55, -0.35, 0.76))), 0.0), 140.0) * 0.35;
  gl_FragColor = vec4(min(col, 1.0) * aa, aa);
}`
