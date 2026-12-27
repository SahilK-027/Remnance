uniform sampler2D uFaces;
uniform vec2 uFaceCells; // eyes, mouth
uniform vec4 uEyesBox; // left, top, width, height
uniform vec4 uMouthBox;
uniform vec3 uEyeTint;
uniform vec4 uFaceGlow; // colour, 1 while the face is only glowing eyes
varying vec4 vFace;

const vec2 EYES_CELL = vec2(384.0, 204.0) / 1024.0;
const vec2 MOUTH_CELL = vec2(128.0, 100.0) / 1024.0;
const float MOUTH_START = 0.75;

vec4 facePart(vec4 box, vec2 size, float start, float cell) {
  vec2 spot = vec2(vFace.x - box.x, box.y - vFace.y) / box.zw;
  vec2 corner = vec2(start + floor(cell / 5.0) * size.x, mod(cell, 5.0) * EYES_CELL.y);
  vec4 ink = texture2D(uFaces, corner + spot * size);
  vec2 inside = step(abs(spot - 0.5), vec2(0.5));
  ink.a *= inside.x * inside.y;
  return ink;
}
