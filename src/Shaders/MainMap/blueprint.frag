uniform float uDpr;
uniform float uHeight;
uniform float uCell;
uniform float uMajor;
uniform vec2 uMinorOffset;
uniform vec2 uMajorOffset;
uniform vec4 uMinorColor;
uniform vec4 uMajorColor;

float onLine(float along, float offset, float spacing) {
  return step(mod(along - offset, spacing), 1.0);
}

vec4 over(vec4 below, vec4 layer, float coverage) {
  float alpha = layer.a * coverage;
  return vec4(layer.rgb * alpha + below.rgb * (1.0 - alpha), alpha + below.a * (1.0 - alpha));
}

void main() {
  vec2 pixel = vec2(gl_FragCoord.x / uDpr, uHeight - gl_FragCoord.y / uDpr);
  vec4 color = vec4(0.0);
  color = over(color, uMajorColor, onLine(pixel.x, uMajorOffset.x, uMajor));
  color = over(color, uMajorColor, onLine(pixel.y, uMajorOffset.y, uMajor));
  color = over(color, uMinorColor, onLine(pixel.x, uMinorOffset.x, uCell));
  color = over(color, uMinorColor, onLine(pixel.y, uMinorOffset.y, uCell));
  gl_FragColor = vec4(color.rgb, 1.0);
}
