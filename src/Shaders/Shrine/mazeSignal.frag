uniform float uSignal; // 0 at the terminal, 1 at the gate, above 1 it cools away
uniform float uTime;
uniform vec3 uColor;
uniform vec3 uHot;
uniform vec2 uBand; // width and length in metres
uniform float uFoot; // 1 for the strip along the gate
varying vec2 vUv;
#include ../Chunks/planeNoise.glsl;
#include ../Chunks/hexCell.glsl;

void main() {
  float across = (vUv.x - 0.5) * uBand.x;
  float along = vUv.y * uBand.y;
  float cool = 1.0 - smoothstep(1.15, 1.9, uSignal);
  vec3 color;
  if (uFoot > 0.5) {
    float reach = smoothstep(0.92, 1.35, uSignal) * (uBand.x * 0.5 + 0.6);
    float behind = reach - abs(across);
    float on = smoothstep(0.0, 0.5, behind);
    float tip = exp(-behind * behind * 5.0) * smoothstep(0.92, 1.0, uSignal);
    float back = uBand.y - along;
    float torn = 0.7 + 0.6 * planeFbm(vec2(across * 1.4, along * 2.0 - uTime * 0.5));
    float ends = smoothstep(uBand.x * 0.5, uBand.x * 0.5 - 0.25, abs(across)) * smoothstep(0.0, 0.5, along);
    float glow = exp(-back * 3.4) * 0.6 * torn + exp(-back * 22.0) * 0.8;
    color = mix(uColor, uHot, exp(-back * 16.0) * 0.6) * glow * (on * 0.8 + tip * 0.7) * ends * cool;
  } else {
    float head = uSignal * (uBand.y + 0.8);
    float pixel = max(fwidth(across), 0.002);
    float behind = head - along;
    float woken = smoothstep(0.0, 0.35, behind);
    float trail = woken * (0.3 + 0.7 * exp(-max(behind, 0.0) * 0.45));
    float tip = exp(-behind * behind * 3.2);
    float off = abs(across);
    float rail = smoothstep(0.014 + pixel, 0.004, abs(off - 0.27));

    const float SIZE = 0.155;
    vec3 hex = hexCell(vec2(across, along) / SIZE);
    vec2 middle = hex.yz * SIZE;
    float random = planeHash(hex.yz + 7.3);
    float late = head - middle.y - random * 0.35;
    float wake = smoothstep(0.0, 0.3, late);
    float flash = exp(-pow((late - 0.3) * 2.2, 2.0));
    float edge = hex.x / 0.5;
    float soft = max(pixel / SIZE * 2.0, 0.05);
    float size = 0.84 * wake;
    float cell = smoothstep(size, size - soft, edge) * step(0.01, wake) * smoothstep(0.225, 0.215, abs(middle.x));
    float rim = cell * smoothstep(size - 0.36, size, edge);
    float cells = (cell * 0.16 + rim * 0.5) * wake * (0.25 + 0.75 * exp(-max(late, 0.0) * 0.55)) + cell * flash * 0.75;

    float haze = exp(-max(off - 0.2, 0.0) * 5.5) * (0.6 + 0.8 * planeFbm(vec2(across * 2.2, along * 1.1 - uTime * 0.4)));
    haze *= smoothstep(uBand.x * 0.5, uBand.x * 0.3, off);
    float ends = smoothstep(0.0, 0.25, along) * smoothstep(0.0, 0.1, uBand.y - along);
    float light = rail * (trail * 0.75 + tip * 0.8) + cells + haze * (trail * 0.16 + tip * 0.42);
    color = mix(uColor, uHot, clamp(flash * cell * 0.75 + rail * (0.25 + tip * 0.5), 0.0, 0.85)) * light * ends * cool;
  }
  if (max(color.r, color.g) < 0.003) discard;
  gl_FragColor = vec4(color, 0.0);
  #include <colorspace_fragment>
}
