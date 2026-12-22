struct Bit {
  vec3 color;
  float cover;
  vec3 glow;
};

float leafShape(vec2 spot, float slim, float soft) {
  float bow = length(vec2(abs(spot.x) + slim, spot.y)) - sqrt(1.0 + slim * slim);
  return 1.0 - smoothstep(-soft, soft, bow);
}

float batShape(vec2 spot, float soft) {
  float x = abs(spot.x);
  float top = 0.34 * sin(min(x, 1.0) * 2.7) - 0.02;
  float scallop = abs(sin(x * 9.4)) * 0.2 * (1.1 - x);
  float low = -0.16 + scallop + 0.36 * x * x;
  float wing = smoothstep(-soft, soft, top - spot.y) * smoothstep(-soft, soft, spot.y - low) * smoothstep(1.02, 0.98 - soft, x);
  float body = 1.0 - smoothstep(0.15 - soft, 0.15 + soft, length(spot * vec2(1.2, 0.7) - vec2(0.0, 0.03)));
  float ear = smoothstep(soft, -soft, abs(x - 0.09) * 2.0 + spot.y - 0.38) * step(0.1, spot.y);
  return max(max(wing, body), ear);
}

Bit bitAt(vec2 spot, vec2 dice, float soft) {
  Bit bit = Bit(vec3(1.0), 0.0, vec3(0.0));
  float far = length(spot);
  if (uParticle == 1) {
    vec2 petal = turned(spot, dice.x * 6.2832) / vec2(0.5 + 0.45 * dice.y, 0.8);
    bit.cover = leafShape(petal, 0.35, soft);
    bit.color = mix(vec3(1.0, 0.9, 0.93), vec3(0.96, 0.52, 0.66), clamp(0.45 - petal.y * 0.5 + dice.y * 0.2, 0.0, 1.0));
  } else if (uParticle == 2) {
    vec2 leaf = turned(spot, dice.x * 6.2832) / vec2(0.6 + 0.4 * dice.y, 0.95);
    bit.cover = leafShape(leaf, 0.75, soft);
    bit.color = mix(vec3(0.75, 0.2, 0.08), vec3(0.98, 0.7, 0.16), dice.y);
    bit.color *= 1.0 - 0.3 * smoothstep(0.07, 0.0, abs(leaf.x));
  } else if (uParticle == 3) {
    bit.cover = smoothstep(0.45, 0.45 - 0.25 - soft, far) * 0.92;
  } else if (uParticle == 4) {
    bit.glow = vec3(0.85, 1.0, 0.35) * (exp(-far * far * 60.0) * 1.6 + exp(-far * 5.5) * 0.55);
    bit.glow *= smoothstep(1.0, 0.6, far);
  } else if (uParticle == 5) {
    vec2 spark = turned(spot, 0.5 + dice.x * 0.8) * vec2(1.0, 0.32 + dice.y * 0.4);
    float heat = length(spark);
    bit.glow = vec3(1.0, 0.42, 0.08) * exp(-heat * heat * 130.0) * 1.8 + vec3(0.9, 0.2, 0.02) * exp(-far * 7.0) * 0.4;
    bit.glow += vec3(1.0, 0.8, 0.4) * exp(-heat * heat * 420.0);
    bit.glow *= smoothstep(1.0, 0.6, far);
  } else if (uParticle == 6) {
    bit.cover = batShape(turned(spot, (dice.x - 0.5) * 0.9) * vec2(1.0, 1.15), soft * 0.6);
    bit.color = vec3(0.035, 0.02, 0.055);
  } else if (uParticle == 7) {
    float ring = exp(-pow((far - 0.62) * 13.0, 2.0));
    vec3 sheen = 0.6 + 0.4 * cos(vec3(0.0, 2.1, 4.2) + spot.y * 5.0 + dice.x * 6.0);
    bit.glow = sheen * ring * 0.6 + vec3(0.9) * exp(-dot(spot - vec2(-0.25, 0.3), spot - vec2(-0.25, 0.3)) * 90.0);
    bit.glow += sheen * 0.07 * smoothstep(0.62, 0.3, far);
  } else {
    float star = exp(-abs(spot.x) * abs(spot.y) * 160.0) * exp(-far * 5.0);
    bit.glow = mix(vec3(1.0, 0.85, 0.5), vec3(0.8, 0.92, 1.0), dice.y) * (star * 1.5 + exp(-far * far * 220.0));
    bit.glow *= smoothstep(1.0, 0.6, far);
  }
  return bit;
}

vec3 speedLines(vec3 color, vec2 sheet) {
  vec2 out_ = sheet - vec2(aspect, 1.0) * 0.5;
  float slice = (atan(out_.y, out_.x) / 6.2832 + 0.5) * 150.0;
  float dice = hash(vec2(floor(slice), uSeed));
  float start = mix(0.36, 0.62, hash(vec2(floor(slice), uSeed + 5.0)));
  float inside = abs(fract(slice) - 0.5) * 2.0;
  float far = length(out_ / vec2(aspect, 1.0)) * 1.25;
  float line = step(1.0 - uAmount * 0.9, dice) * smoothstep(start, start + 0.35, far) * smoothstep(1.0, 0.7, inside + 0.35);
  bool isDrawing = uKind >= 2 && uKind <= 4;
  return mix(color, isDrawing ? INK : vec3(1.0), line * 0.9);
}

vec3 withParticles(vec3 color, vec2 sheet, float span) {
  if (uParticle == 9) return speedLines(color, sheet);
  float share = max(uAmount * uAmount * 0.6, 0.004);
  for (int layer = 0; layer < 3; layer++) {
    float index = float(layer);
    float across = uParticle == 6 ? 4.0 + index * 2.5 : 4.0 + index * index * 2.5 + index * 2.0;
    float layerSpan = uParticle == 6 ? uFocus * (1.4 + index) : uFocus * (0.5 + index * 0.8);
    float isShown = smoothstep(layerSpan * 0.92, layerSpan, span);
    float soft = layer == 0 && uParticle != 6 ? 0.35 : 0.08;
    vec2 place = sheet * across + vec2(uSeed * 7.3 + index * 19.7, uSeed * 3.1 + index * 5.3);
    vec2 home = floor(place);
    for (int row = -1; row <= 1; row++) {
      for (int column = -1; column <= 1; column++) {
        vec2 cell = home + vec2(float(column), float(row));
        float chance = hash(cell + 0.5);
        if (chance > share) continue;
        vec2 dice = vec2(hash(cell + 11.0), hash(cell + 23.0));
        vec2 middle = cell + 0.2 + 0.6 * dice;
        float size = mix(0.2, 0.46, hash(cell + 31.0)) * uSize;
        if (uParticle <= 3) size *= 0.42;
        else if (uParticle >= 7) size *= 0.75;
        Bit bit = bitAt((place - middle) / size, vec2(hash(cell + 41.0), hash(cell + 53.0)), soft);
        color = mix(color, bit.color, bit.cover * isShown * (layer == 0 ? 0.85 : 1.0));
        color = 1.0 - (1.0 - clamp(color, 0.0, 1.0)) * (1.0 - clamp(bit.glow * isShown, 0.0, 1.0));
      }
    }
  }
  return color;
}
