import { registerArchetype } from '../passes/entities.js';
import { glsl } from '../shaderlib.js';

registerArchetype({
  id: 'expedition-ride', boundY: .35, boundR: 2.95, steps: 44,
  glsl: glsl`
void entPose() {}
float entMap(vec3 p, out float mat) {
  mat = 0.0;
  if (eExtra > 1.5 && eExtra < 2.5) {
    float d = 100.0;
    for (int i = 0; i < 5; i++) {
      float k = float(i);
      vec3 center = vec3(sin(k * 0.9 + uTime * 6.0) * k * 0.075, 0.22, -k * 0.55);
      d = min(d, length((p - center) * vec3(1.0, 1.4, 1.0)) - (0.50 - k * 0.055));
    }
    return d;
  }
  if (eExtra > 2.5) {
    float wing = sdRoundBox(p - vec3(0.0, 0.12, 0.0), vec3(1.65, 0.035, 0.27), 0.04);
    float tail = sdRoundBox(p - vec3(0.0, 0.2, -0.98), vec3(0.48, 0.04, 0.14), 0.03);
    float hull = sdCapsule(p, vec3(0.0, 0.15, -0.9), vec3(0.0, 0.16, 0.92), 0.21);
    if (hull < min(wing, tail)) { mat = 1.0; return hull; }
    return min(wing, tail);
  }
  float d = sdRoundBox(p - vec3(0.0, 0.37, 0.0), vec3(0.59, 0.19, 0.98), 0.08);
  float cab = sdRoundBox(p - vec3(0.0, 0.65, -0.10), vec3(0.45, 0.16, 0.40), 0.06);
  if (cab < d) { d = cab; mat = 1.0; }
  vec3 w = vec3(abs(p.x) - 0.53, p.y - 0.19, abs(p.z) - 0.66);
  float wheels = max(length(w.yz) - 0.24, abs(w.x) - 0.125);
  if (wheels < d) { d = wheels; mat = 2.0; }
  return d;
}
void entSurf(vec3 p, float mat, inout Surf s) {
  s.albedo = mat < 0.5 ? eColA : mat < 1.5 ? eColB : P_BARK;
  s.cover = 0.8;
  s.ink = penLine(abs(fract(p.z * 3.6) - 0.5) * 0.26) * 0.42;
}
`,
});
