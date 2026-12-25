uniform vec2 uSize;
uniform float uBorder;
uniform float uGap;
uniform vec3 uMarkSize; // hunting, nearest, locked
uniform float uTime;
uniform vec3 uFill;
uniform vec3 uTrail;
uniform vec3 uTrack;
uniform vec3 uGold;
uniform float uTrackOpacity;
varying vec2 vPoint;
varying vec4 vBar;
varying float vMark;

float capsule(vec2 point, float width, float height) {
  float reach = max((width - height) * 0.5, 0.0);
  return length(vec2(max(abs(point.x) - reach, 0.0), point.y)) - height * 0.5;
}

float triangle(vec2 point, vec2 base) {
  point.x = abs(point.x);
  vec2 toSide = point - base * clamp(dot(point, base) / dot(base, base), 0.0, 1.0);
  vec2 toTop = point - base * vec2(clamp(point.x / base.x, 0.0, 1.0), 1.0);
  float inside = min(point.y * base.x - point.x * base.y, base.y - point.y);
  float away = sqrt(min(dot(toSide, toSide), dot(toTop, toTop)));
  return inside > 0.0 ? -away : away;
}

float box(vec2 point, vec2 center, vec2 reach) {
  vec2 away = abs(point - center) - reach;
  return length(max(away, 0.0)) + min(max(away.x, away.y), 0.0);
}

// an arrow with its shaft broken into two pieces at the top
float lockArrow(vec2 point) {
  float head = triangle(point, vec2(0.42, 0.58)) - 0.05;
  float shaft = box(point, vec2(0.0, 0.7), vec2(0.15, 0.32)) - 0.035;
  float piece = box(point, vec2(0.0, 1.25), vec2(0.15, 0.09)) - 0.035;
  float tip = box(point, vec2(0.0, 1.52), vec2(0.15, 0.05)) - 0.035;
  return min(min(head, shaft), min(piece, tip));
}

vec4 over(vec4 below, vec3 tone, float alpha) {
  float total = alpha + below.a * (1.0 - alpha);
  vec3 mixed = tone * alpha + below.rgb * below.a * (1.0 - alpha);
  return vec4(mixed / max(total, 1e-4), total);
}

void main() {
  float pixel = max(fwidth(vPoint.x), 1e-5);
  float outer = capsule(vPoint, uSize.x + uBorder * 2.0, uSize.y + uBorder * 2.0);
  float inner = capsule(vPoint, uSize.x, uSize.y);
  float inside = clamp(0.5 - inner / pixel, 0.0, 1.0);
  float along = vPoint.x + uSize.x * 0.5;
  float fill = inside * clamp(0.5 + (vBar.x * uSize.x - along) / pixel, 0.0, 1.0) * step(0.001, vBar.x);
  float trail = inside * clamp(0.5 + (vBar.y * uSize.x - along) / pixel, 0.0, 1.0) * step(0.001, vBar.y);
  trail *= step(vBar.x * uSize.x - pixel, along);
  float light = mix(0.72, 1.12, smoothstep(-0.5, 0.35, vPoint.y / uSize.y));

  vec4 color = vec4(uTrack, uTrackOpacity * clamp(0.5 - outer / pixel, 0.0, 1.0));
  color = over(color, uTrail, trail);
  color = over(color, mix(uFill * light, uTrail, vBar.z * 0.7), fill);

  if (vMark > 0.5) {
    bool isTarget = vMark > 1.5;
    bool isLocked = vMark > 2.5;
    float size = isLocked ? uMarkSize.z : isTarget ? uMarkSize.y : uMarkSize.x;
    float bob = isTarget ? 0.14 * (0.5 + 0.5 * sin(uTime * 4.4)) : 0.0;
    vec2 point = vec2(vPoint.x, vPoint.y - uSize.y * 0.5 - uGap) / size;
    point.y -= 0.12 + bob;
    float shape = isLocked ? lockArrow(point) : triangle(point, vec2(0.46, 0.62)) - 0.07;
    float unit = pixel / size;
    float body = clamp(0.5 - shape / unit, 0.0, 1.0);
    float glow = 0.4 * exp(-max(shape, 0.0) * 14.0) * (1.0 - smoothstep(0.15, 0.24, shape));
    color = over(color, uTrack, glow);
    if (isLocked) {
      float core = clamp(0.5 - (shape + 0.055) / unit, 0.0, 1.0);
      color = over(color, mix(uGold, uFill, core), body);
    } else if (isTarget) color = over(color, uGold, body);
    else {
      float core = clamp(0.5 - (shape + 0.13) / unit, 0.0, 1.0);
      color = over(color, mix(uGold, uTrack, core), body * mix(1.0, 0.75, core));
    }
  }

  color.a *= vBar.w;
  if (color.a < 0.01) discard;
  gl_FragColor = color;
  #include <colorspace_fragment>
}
