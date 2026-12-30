uniform vec3 uGreenTint;
uniform float uGreenGold; // autumn, 0 to 1
uniform float uGreenFrost; // winter, 0 to 1
uniform float uGreenStain; // share for green stain painted over stone and wood

// leaves and moss only: green clearly above red and blue
float plantShare(vec3 color) {
  float green = max(color.g, 0.001);
  float share = smoothstep(0.05, 0.2, (green - color.r) / green);
  return share * smoothstep(0.3, 0.55, (green - color.b) / green);
}
