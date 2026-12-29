float subjectAt(vec2 uv, float span) {
  vec3 place = vec3((uv * 2.0 - 1.0) * vec2(aspect, 1.0) * uView * 0.5, -1.0) * span;
  float standing = smoothstep(0.06, 0.3, dot(place, uUp) - uGround);
  return (1.0 - smoothstep(1.2, 3.0, abs(span - uFocus))) * standing;
}

float inkedLine(Page page, float weight) {
  float near = subjectAt(page.uv, page.span);
  float middle = mix(sceneLight(), max(lightAtSameSpan(page, 0.1), 0.03), near);
  float detail = edgeAt(page.uv, page.lineStep * weight * 0.8) / (middle + 0.12);
  float faintest = mix(0.26, 0.13, near);
  return max(outlineAt(page.uv, page.lineStep * weight), smoothstep(faintest, faintest * 2.1, detail));
}

vec3 smoothPictureAt(vec2 uv, float radius) {
  vec3 sum = pictureAt(uv);
  for (int i = 0; i < 12; i++) {
    float turn = float(i) * GOLDEN_ANGLE;
    sum += pictureAt(uv + vec2(cos(turn) / aspect, sin(turn)) * radius * sqrt((float(i) + 0.5) / 12.0));
  }
  return sum / 13.0;
}

const vec3 WOODBLOCK_INKS[11] = vec3[](
  vec3(0.08, 0.13, 0.27), vec3(0.17, 0.33, 0.52), vec3(0.45, 0.63, 0.7),
  vec3(0.95, 0.89, 0.76), vec3(0.78, 0.33, 0.25), vec3(0.93, 0.66, 0.56),
  vec3(0.2, 0.34, 0.27), vec3(0.52, 0.61, 0.38), vec3(0.8, 0.6, 0.35),
  vec3(0.78, 0.75, 0.7), vec3(0.34, 0.3, 0.32)
);

vec3 nearestInk(vec3 color, int count) {
  float light = lightness(color);
  vec3 best = WOODBLOCK_INKS[0];
  float closest = 100.0;
  for (int i = 0; i < count; i++) {
    vec3 ink = WOODBLOCK_INKS[i];
    float inkLight = lightness(ink);
    vec3 hue = (color - light) - (ink - inkLight);
    float gap = dot(hue, hue) * 2.6 + (light - inkLight) * (light - inkLight);
    if (gap < closest) {
      closest = gap;
      best = ink;
    }
  }
  return best;
}

vec3 woodblock(Page page) {
  vec2 sheet = page.sheet;
  float lift = nightLift(0.45);
  float near = subjectAt(page.uv, page.span);
  vec3 color = saturated(pow(brushed(page.uv, page.lineStep * mix(2.0, 0.9, near)), vec3(lift)), 1.5);
  vec3 ink = nearestInk(color, near > 0.5 ? 11 : 9);
  float light = lightness(color);
  ink = mix(ink, ink * clamp(light / max(lightness(ink), 0.05), 0.6, 1.3), 0.45);
  ink = mix(ink, color, near * 0.3);

  float height = page.uv.y;
  vec3 sky = mix(vec3(0.94, 0.72, 0.58), vec3(0.95, 0.89, 0.76), smoothstep(0.45, 0.68, height));
  sky = mix(sky, WOODBLOCK_INKS[2], smoothstep(0.68, 0.86, height));
  sky = mix(sky, WOODBLOCK_INKS[1], smoothstep(0.86, 1.02, height));
  float isSky = step(1500.0, page.span);
  ink = mix(ink, sky, isSky * 0.9);
  float mist = smoothstep(60.0, 300.0, page.span) * (1.0 - isSky);
  ink = mix(ink, vec3(0.93, 0.84, 0.72), mist * 0.35);

  float ring = softNoise(vec2(sheet.x * 1.5, sheet.y * 9.0)) * 7.0;
  float grain = softNoise(vec2(sheet.x * 7.0, sheet.y * 210.0 + ring * 6.0));
  ink *= 0.9 + 0.13 * grain;
  ink = mix(ink, PAPER, smoothstep(0.66, 0.9, softNoise(sheet * vec2(150.0, 420.0))) * 0.22);
  float line = inkedLine(page, 1.25);
  return mix(ink, vec3(0.09, 0.1, 0.18), line * 0.88);
}

float paperBand(vec2 uv) {
  float tone = lightness(smoothPictureAt(uv, 0.007)) / (sceneLight() + 0.05);
  return floor(clamp(tone * 1.7, 0.0, 3.99));
}

float paperAbove(Page page, float band, vec2 spot) {
  float nearer = smoothstep(1.08, 1.4, page.span / distanceAt(spot));
  float farther = smoothstep(1.08, 1.4, distanceAt(spot) / page.span);
  return nearer - farther + clamp(paperBand(spot) - band, -1.0, 1.0) * 0.3 * (1.0 - nearer) * (1.0 - farther);
}

vec3 paperCut(Page page) {
  float band = paperBand(page.uv);
  vec2 lamp = vec2(-0.6 / aspect, 0.8);
  float shadow = 0.0;
  for (int i = 1; i <= 5; i++) {
    float over = paperAbove(page, band, page.uv + lamp * float(i) * 0.0032);
    shadow += clamp(over, 0.0, 1.0) * (1.2 - float(i) * 0.16);
  }
  float edge = clamp(-paperAbove(page, band, page.uv + lamp * 0.0022), 0.0, 1.0);
  vec3 color = pow(smoothPictureAt(page.uv, 0.012), vec3(nightLift(0.55)));
  float light = max(lightness(color), 0.02);
  float level = (floor(light * 5.0) + 0.7) / 5.0;
  color = saturated(color * level / light, 1.45);
  color = mix(color, vec3(1.0, 0.95, 0.86), 0.12);
  float fibre = softNoise(page.sheet * vec2(300.0, 90.0)) * 0.5 + softNoise(page.sheet * 520.0) * 0.5;
  color *= 0.93 + 0.11 * fibre;
  color *= 1.0 - min(shadow * 0.2, 0.62);
  return mix(color, vec3(1.0, 0.98, 0.93), edge * 0.5);
}

vec3 stainedGlass(Page page) {
  float near = step(0.5, subjectAt(page.uv, page.span));
  float size = mix(0.042, 0.024, near);
  vec2 spot = page.sheet / size;
  vec2 home = floor(spot);
  vec2 closest = vec2(0.0);
  vec2 piece = vec2(0.0);
  float shortest = 100.0;
  for (int row = -1; row <= 1; row++) {
    for (int column = -1; column <= 1; column++) {
      vec2 cell = home + vec2(float(column), float(row));
      vec2 middle = cell + 0.5 + (vec2(hash(cell + 3.0), hash(cell + 19.0)) - 0.5) * 0.85;
      vec2 away = middle - spot;
      if (dot(away, away) < shortest) {
        shortest = dot(away, away);
        closest = away;
        piece = middle;
      }
    }
  }
  float seam = 100.0;
  for (int row = -2; row <= 2; row++) {
    for (int column = -2; column <= 2; column++) {
      vec2 cell = home + vec2(float(column), float(row));
      vec2 middle = cell + 0.5 + (vec2(hash(cell + 3.0), hash(cell + 19.0)) - 0.5) * 0.85;
      vec2 away = middle - spot;
      vec2 apart = away - closest;
      if (dot(apart, apart) > 0.0001) seam = min(seam, dot((away + closest) * 0.5, normalize(apart)));
    }
  }
  vec3 color = smoothPictureAt(piece * size / vec2(aspect, 1.0), size * 0.3);
  color = mix(color, pictureAt(page.uv), 0.18);
  color = saturated(pow(color, vec3(nightLift(0.4) * 0.85)), 1.9);
  color *= 0.85 + 0.4 * hash(floor(piece * 7.0));
  color *= 1.2 - 0.45 * smoothstep(0.0, 0.8, shortest);
  color *= 0.9 + 0.22 * softNoise(page.sheet * vec2(60.0, 170.0));
  float lead = 1.0 - smoothstep(0.0, 1.0, (seam * size - 0.0013) * uLines * 0.7);
  float outline = outlineAt(page.uv, page.lineStep * 3.2);
  vec3 metal = vec3(0.045, 0.045, 0.06) + 0.1 * smoothstep(0.0016, 0.0, seam * size);
  return mix(color, metal, max(lead, outline)) * corners(page.uv, 0.2);
}

vec3 blueprint(Page page) {
  vec2 sheet = page.sheet;
  float light = fullRange(lightness(brushed(page.uv, page.lineStep)), 0.25, 1.9);
  vec3 paper = vec3(0.055, 0.2, 0.46) * (0.88 + 0.2 * softNoise(sheet * 5.0));
  vec2 fine = abs(fract(sheet * 40.0) - 0.5);
  vec2 wide = abs(fract(sheet * 8.0) - 0.5);
  float line = smoothstep(0.47, 0.5, max(fine.x, fine.y)) * 0.1;
  line = max(line, smoothstep(0.491, 0.5, max(wide.x, wide.y)) * 0.3);
  line = max(line, stroke((sheet.x + sheet.y) * 110.0, 0.05) * smoothstep(0.62, 0.8, light) * 0.32);
  line = max(line, smoothstep(0.3, 1.0, light) * 0.3);
  line = max(line, inkedLine(page, 1.2) * 0.95);
  return mix(paper, vec3(0.9, 0.96, 1.0), line);
}
