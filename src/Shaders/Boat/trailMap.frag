uniform sampler2D uPrevious;
uniform vec2 uShift; // uv offset into the previous map after the region moved
uniform vec2 uTexel;
uniform float uDecay; // exp(-dt / fadeTime) on the opacity channel
uniform float uFadeSub; // linear subtract so the tail reaches zero
uniform float uDiffusion; // blur share on the opacity channel
uniform float uExpand; // texels the shape channel dilates this frame
uniform vec2 uStampPosition; // current stern, region uv
uniform vec2 uStampPrevious; // previous stern, region uv
uniform float uStampRadius; // uv units
uniform float uStampStrength;

varying vec2 vUv;

float segmentDistance(vec2 point, vec2 start, vec2 end) {
  vec2 toPoint = point - start;
  vec2 segment = end - start;
  float along = clamp(dot(toPoint, segment) / max(dot(segment, segment), 1e-8), 0.0, 1.0);
  return length(toPoint - segment * along);
}

void main() {
  vec2 previousUv = vUv + uShift;
  vec2 centre = texture2D(uPrevious, previousUv).rg;

  float blur = texture2D(uPrevious, previousUv + vec2(uTexel.x, 0.0)).r
             + texture2D(uPrevious, previousUv - vec2(uTexel.x, 0.0)).r
             + texture2D(uPrevious, previousUv + vec2(0.0, uTexel.y)).r
             + texture2D(uPrevious, previousUv - vec2(0.0, uTexel.y)).r;
  float intensity = mix(centre.r, blur * 0.25, uDiffusion);

  vec2 expand = uTexel * uExpand;
  float dilated = max(
    max(texture2D(uPrevious, previousUv + vec2(expand.x, 0.0)).g,
        texture2D(uPrevious, previousUv - vec2(expand.x, 0.0)).g),
    max(texture2D(uPrevious, previousUv + vec2(0.0, expand.y)).g,
        texture2D(uPrevious, previousUv - vec2(0.0, expand.y)).g));
  float shape = max(centre.g, dilated);

  float inside = step(0.0, previousUv.x) * step(previousUv.x, 1.0)
               * step(0.0, previousUv.y) * step(previousUv.y, 1.0);
  intensity *= inside;
  shape *= inside;

  intensity = max(intensity * uDecay - uFadeSub, 0.0);

  float distance = segmentDistance(vUv, uStampPrevious, uStampPosition);
  float stamp = 1.0 - smoothstep(uStampRadius * 0.55, uStampRadius, distance);
  intensity = max(intensity, stamp * uStampStrength);
  shape = max(shape, stamp * step(0.001, uStampStrength));

  gl_FragColor = vec4(intensity, shape, 0.0, 1.0);
}
