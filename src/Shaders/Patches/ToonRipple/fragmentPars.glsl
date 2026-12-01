uniform sampler2D uField; // age, 0 on an outline, 1 in still water
uniform sampler2D uNoise;
uniform vec3 uColor;
uniform float uTime;
uniform float uRingCount;
uniform float uSpeed;
uniform float uRingWidth;
uniform float uBreakupThreshold;
uniform float uBreakupScale;
uniform float uOpacity;
uniform float uContactOffset;
uniform float uContactWidth;
uniform float uContactTravel;
uniform float uContactSpeed;
uniform float uContactBreak;
uniform float uFleckOpacity;
uniform vec2 uFieldTexel;
uniform vec2 uCutOrigin; // boat underway: rings behind it along -uCutDirection fade by uCutStrength
uniform vec2 uCutDirection;
uniform float uCutStrength;

varying vec2 vRippleUv;
varying vec2 vRippleWorld;

vec4 toonRippleColor() {
  vec2 texel = uFieldTexel;
  float age = texture2D(uField, vRippleUv).r * 0.28;
  age += texture2D(uField, vRippleUv + vec2(texel.x, 0.0)).r * 0.12;
  age += texture2D(uField, vRippleUv - vec2(texel.x, 0.0)).r * 0.12;
  age += texture2D(uField, vRippleUv + vec2(0.0, texel.y)).r * 0.12;
  age += texture2D(uField, vRippleUv - vec2(0.0, texel.y)).r * 0.12;
  age += texture2D(uField, vRippleUv + texel).r * 0.06;
  age += texture2D(uField, vRippleUv - texel).r * 0.06;
  age += texture2D(uField, vRippleUv + vec2(texel.x, -texel.y)).r * 0.06;
  age += texture2D(uField, vRippleUv + vec2(-texel.x, texel.y)).r * 0.06;

  if (age > 0.97) discard;
  if (age < 0.025) discard;

  float wobble = texture2D(uNoise, vRippleWorld * 0.22 + vec2(uTime * 0.03, -uTime * 0.02)).r;
  float wobbleFine = texture2D(uNoise, vRippleWorld * 0.6 - vec2(uTime * 0.02, uTime * 0.025)).r;
  float wobbleAmount = smoothstep(0.1, 0.5, age);
  float wobbledAge = age + ((wobble - 0.5) * 0.22 + (wobbleFine - 0.5) * 0.09) * wobbleAmount;

  float fleckNoise = texture2D(
    uNoise,
    vRippleWorld * uBreakupScale * 0.05 + vec2(uTime * 0.015, wobbledAge * 0.3)
  ).r;
  float strokeNoise = texture2D(
    uNoise,
    vRippleWorld * uBreakupScale * 0.11 + vec2(0.37 - uTime * 0.05, 0.61 + uTime * 0.035)
  ).r;

  float strokeTaper = smoothstep(uContactBreak - 0.1, uContactBreak + 0.2, strokeNoise);
  const float EDGE = 0.01;
  float contact = 0.0;
  for (int pulse = 0; pulse < 2; pulse++) {
    float progress = fract(uTime * uContactSpeed + wobble * 1.3 + float(pulse) * 0.5);
    float center = uContactOffset + progress * uContactTravel;
    float halfWidth = uContactWidth * 0.5 * strokeTaper * smoothstep(0.0, 0.12, progress) * (1.0 - progress);
    contact = max(
      contact,
      (1.0 - smoothstep(halfWidth, halfWidth + EDGE, abs(age - center))) * step(0.004, halfWidth)
    );
  }
  contact *= smoothstep(uContactOffset - EDGE, uContactOffset, age);

  float ring = fract(wobbledAge * uRingCount - uTime * uSpeed);
  float fleckTaper = smoothstep(uBreakupThreshold - 0.05, uBreakupThreshold + 0.2, fleckNoise);
  float life = smoothstep(1.0, 0.3, wobbledAge);
  float fleckHalfWidth = uRingWidth * 0.5 * fleckTaper * life;
  float fleck = (1.0 - smoothstep(fleckHalfWidth * 0.55, fleckHalfWidth, abs(ring - 0.5))) * step(0.012, fleckHalfWidth);
  float clearEnd = uContactOffset + uContactTravel;
  fleck *= smoothstep(clearEnd, clearEnd * 1.6, age);

  float alpha = max(contact, fleck * uFleckOpacity) * uOpacity;
  float ahead = dot(vRippleWorld - uCutOrigin, uCutDirection);
  alpha *= mix(1.0, smoothstep(-1.0, 2.0, ahead), uCutStrength);
  if (alpha < 0.02) discard;

  return vec4(uColor, alpha);
}
