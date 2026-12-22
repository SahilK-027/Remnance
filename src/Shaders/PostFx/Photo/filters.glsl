struct Page {
  vec3 plain;
  vec2 uv;
  vec2 sheet; // uv with square units, 1 is the picture height
  vec2 lineStep; // uv of one picture line
  float span;
};

float sceneLight() {
  float sum = 0.0;
  for (int row = 0; row < 5; row++) {
    for (int column = 0; column < 5; column++) {
      sum += lightness(pictureAt((vec2(float(column), float(row)) + 0.5) / 5.0));
    }
  }
  return clamp(sum / 25.0, 0.04, 0.6);
}

float nightLift(float least) {
  return clamp(log(0.5) / log(sceneLight()), least, 1.0);
}

float fullRange(float light, float low, float high) {
  float middle = sceneLight();
  return clamp((light - middle * low) / (middle * (high - low)), 0.0, 1.0);
}

vec3 brushed(vec2 uv, vec2 lineStep) {
  vec3 best = vec3(0.0);
  float calmest = 100.0;
  for (int corner = 0; corner < 4; corner++) {
    vec2 side = vec2(corner == 0 || corner == 2 ? -1.0 : 1.0, corner < 2 ? -1.0 : 1.0);
    vec3 mean = vec3(0.0);
    vec3 square = vec3(0.0);
    for (int row = 0; row < 5; row++) {
      for (int column = 0; column < 5; column++) {
        vec3 color = pictureAt(uv + vec2(float(column), float(row)) * side * lineStep);
        mean += color;
        square += color * color;
      }
    }
    mean /= 25.0;
    float spread = dot(abs(square / 25.0 - mean * mean), vec3(1.0));
    if (spread < calmest) {
      calmest = spread;
      best = mean;
    }
  }
  return best;
}

float edgeAt(vec2 uv, vec2 lineStep) {
  vec3 left = pictureAt(uv - vec2(lineStep.x, 0.0));
  vec3 right = pictureAt(uv + vec2(lineStep.x, 0.0));
  vec3 below = pictureAt(uv - vec2(0.0, lineStep.y));
  vec3 above = pictureAt(uv + vec2(0.0, lineStep.y));
  return length(vec2(length(right - left), length(above - below))) * 0.6;
}

float outlineAt(vec2 uv, vec2 lineStep) {
  float own = 1.0 / spanAt(uv);
  float left = 1.0 / spanAt(uv - vec2(lineStep.x, 0.0));
  float right = 1.0 / spanAt(uv + vec2(lineStep.x, 0.0));
  float below = 1.0 / spanAt(uv - vec2(0.0, lineStep.y));
  float above = 1.0 / spanAt(uv + vec2(0.0, lineStep.y));
  float bend = abs(left + right - 2.0 * own) + abs(below + above - 2.0 * own);
  float nearest = max(own, max(max(left, right), max(below, above)));
  return smoothstep(0.1, 0.3, bend / nearest) * smoothstep(0.004, 0.02, nearest);
}

float drawnLine(vec2 uv, vec2 lineStep, float weight) {
  float shape = outlineAt(uv, lineStep * weight);
  float detail = smoothstep(0.16, 0.4, edgeAt(uv, lineStep * weight * 0.8));
  return max(shape, detail);
}

vec3 glowAround(vec2 uv, vec2 sheet, float radius, float floorLight) {
  vec3 bright = vec3(0.0);
  float start = hash(floor(sheet * uLines)) * 6.2832;
  for (int i = 0; i < uGlowSamples; i++) {
    float reach = sqrt((float(i) + 0.5) / float(uGlowSamples)) * radius;
    float turn = start + float(i) * GOLDEN_ANGLE;
    vec3 near = pictureAt(uv + vec2(cos(turn) / aspect, sin(turn)) * reach);
    bright += near * smoothstep(floorLight, 1.0, lightness(near));
  }
  return bright / float(uGlowSamples);
}

float dots(vec2 sheet, float size, float angle, float amount) {
  vec2 cell = fract(turned(sheet, angle) * uLines / size) - 0.5;
  float radius = sqrt(clamp(amount, 0.0, 1.0)) * 0.72;
  return 1.0 - smoothstep(radius - 0.1, radius + 0.1, length(cell));
}

float stroke(float across, float width) {
  float line = abs(fract(across) - 0.5) * 2.0;
  return 1.0 - smoothstep(width, width + 0.3, line);
}

vec3 toon(Page page) {
  vec3 color = brushed(page.uv, page.lineStep * 1.15);
  color = pow(max(color, 0.0), vec3(mix(1.0, nightLift(0.5), 0.45)));
  float light = max(lightness(color), 0.02);
  float level = light * 5.0;
  float band = (floor(level) + smoothstep(0.42, 0.58, fract(level)) + 0.35) / 5.0;
  color = saturated(color * clamp(band / light, 0.5, 1.7), 1.45);
  float line = drawnLine(page.uv, page.lineStep, 1.5);
  return mix(color, color * color * 0.18 + INK * 0.5, line);
}

vec3 comic(Page page) {
  vec3 color = brushed(page.uv, page.lineStep * 1.5);
  float light = max(lightness(color), 0.01);
  float tone = fullRange(light, 0.15, 2.3);
  float level = tone * 4.0;
  float band = (floor(level) + smoothstep(0.45, 0.55, fract(level)) + 0.55) / 4.0;
  vec3 hue = saturated(color / light, 1.55);
  vec3 flatInk = clamp(hue * mix(band * 0.92, 0.5, 0.25), 0.0, 1.0);
  flatInk = mix(flatInk, vec3(1.0, 0.95, 0.8), 0.1);
  float shade = smoothstep(0.62, 0.12, tone);
  float dotted = dots(page.sheet, 8.5, 0.52, shade * 0.8);
  color = mix(flatInk, flatInk * vec3(0.42, 0.34, 0.55), dotted);
  color = mix(color, vec3(1.0, 0.97, 0.88), dots(page.sheet, 8.5, 0.52, smoothstep(0.72, 1.0, tone) * 0.85) * 0.7);
  float line = max(drawnLine(page.uv, page.lineStep, 2.4), 1.0 - smoothstep(0.025, 0.05, tone));
  return mix(color, INK, line) * mix(vec3(1.0), PAPER, 0.7);
}

float whiteRimAt(Page page, float radius) {
  float found = 0.0;
  for (int i = 0; i < 24; i++) {
    float turn = float(i) * GOLDEN_ANGLE;
    float reach = i % 2 == 0 ? radius : radius * 0.55;
    float near = spanAt(page.uv + vec2(cos(turn) / aspect, sin(turn)) * reach);
    float isSubject = 1.0 - step(1.6, abs(near - uFocus));
    found += isSubject * step(near * 1.2 + 0.6, page.span);
  }
  return smoothstep(2.5, 4.0, found);
}

float lightAtSameSpan(Page page, float radius) {
  vec2 sum = vec2(0.0);
  for (int i = 0; i < uGlowSamples; i++) {
    float reach = sqrt((float(i) + 0.5) / float(uGlowSamples)) * radius;
    float turn = float(i) * GOLDEN_ANGLE;
    vec2 spot = page.uv + vec2(cos(turn) / aspect, sin(turn)) * reach;
    float share = 0.08 + step(abs(spanAt(spot) - page.span), page.span * 0.2 + 0.3);
    sum += vec2(lightness(pictureAt(spot)), 1.0) * share;
  }
  return sum.x / sum.y;
}

vec3 manga(Page page) {
  float isSubject = 1.0 - smoothstep(1.2, 3.0, abs(page.span - uFocus));
  float middle = mix(sceneLight(), max(lightAtSameSpan(page, mix(0.16, 0.1, isSubject)), 0.03), mix(0.4, 0.9, isSubject));
  float light = lightness(brushed(page.uv, page.lineStep * mix(0.8, 0.4, isSubject)));
  light /= light + middle;
  float hatch = stroke(turned(page.sheet, 0.72).x * uLines / 6.0, 0.35);
  float tone = mix(0.2, mix(0.66, 0.47, hatch), smoothstep(0.34, 0.35, light));
  tone = mix(tone, 0.79, smoothstep(0.455, 0.465, light));
  tone = mix(tone, 0.975, smoothstep(0.525, 0.54, light));
  tone = mix(tone, 0.985, whiteRimAt(page, 0.0085));
  float detail = edgeAt(page.uv, page.lineStep * 0.9) / (middle + 0.12);
  float faintest = mix(0.24, 0.13, isSubject);
  float line = max(outlineAt(page.uv, page.lineStep * 1.15), smoothstep(faintest, faintest * 2.1, detail));
  return vec3(mix(tone, 0.03, line));
}

vec3 pencil(Page page) {
  vec2 sheet = page.sheet;
  float light = fullRange(lightness(brushed(page.uv, page.lineStep)), 0.2, 2.0);
  vec2 loose = sheet + (vec2(softNoise(sheet * 6.0), softNoise(sheet * 6.0 + 30.0)) - 0.5) * 0.007;
  float grain = softNoise(sheet * 520.0) * 0.6 + softNoise(sheet * 260.0) * 0.4;
  float press = 0.45 + 0.55 * softNoise(loose * vec2(30.0, 90.0));
  float dark = 1.0 - light;
  float lead = stroke((loose.x + loose.y * 0.9) * 150.0, 0.25) * smoothstep(0.3, 0.65, dark) * 0.62;
  lead += stroke((loose.x * 0.8 - loose.y) * 140.0, 0.25) * smoothstep(0.55, 0.9, dark) * 0.45;
  lead += stroke((loose.x * 0.15 + loose.y) * 170.0, 0.3) * smoothstep(0.72, 1.0, dark) * 0.45;
  lead = lead * press + smoothstep(0.2, 1.0, dark) * 0.62;
  vec2 shake = (vec2(softNoise(sheet * 45.0), softNoise(sheet * 45.0 + 9.0)) - 0.5) * page.lineStep * 5.0;
  float line = drawnLine(page.uv + shake, page.lineStep, 1.2);
  line = max(line, drawnLine(page.uv - shake * 1.2 + page.lineStep, page.lineStep, 1.1) * 0.55);
  lead = max(lead * smoothstep(0.1, 0.75, grain + lead * 0.5), line * (0.6 + 0.4 * grain));
  vec3 paper = vec3(0.95, 0.935, 0.9) * (0.97 + 0.04 * grain);
  return mix(paper, vec3(0.17, 0.17, 0.2), clamp(lead, 0.0, 0.94));
}

float lightEdgeAt(vec2 uv, vec2 lineStep) {
  float left = lightness(pictureAt(uv - vec2(lineStep.x, 0.0)));
  float right = lightness(pictureAt(uv + vec2(lineStep.x, 0.0)));
  float below = lightness(pictureAt(uv - vec2(0.0, lineStep.y)));
  float above = lightness(pictureAt(uv + vec2(0.0, lineStep.y)));
  return length(vec2(right - left, above - below));
}

vec3 waterPaint(Page page) {
  vec2 sheet = page.sheet;
  vec2 wobble = (vec2(softNoise(sheet * 60.0), softNoise(sheet * 60.0 + 40.0)) - 0.5) * page.lineStep * 5.0;
  vec3 color = saturated(brushed(page.uv + wobble, page.lineStep * 1.5), 1.2);
  color = mix(pow(color, vec3(0.85)), vec3(1.0), 0.1);
  float pool = softNoise(sheet * 9.0) * 0.6 + softNoise(sheet * 23.0) * 0.4;
  color = mix(color, PAPER, clamp((pool - 0.4) * 0.3, 0.0, 1.0));
  color *= 1.0 - 0.35 * smoothstep(0.05, 0.3, lightEdgeAt(page.uv + wobble, page.lineStep * 1.5));
  return color * (0.95 + 0.07 * softNoise(sheet * 420.0));
}

struct Paint {
  vec3 color;
  float relief; // raised paint catches light above 0 and shades below it
};

vec2 strokeWay(vec2 uv, vec2 sheet, vec2 reach) {
  float across = lightness(pictureAt(uv + vec2(reach.x, 0.0))) - lightness(pictureAt(uv - vec2(reach.x, 0.0)));
  float up = lightness(pictureAt(uv + vec2(0.0, reach.y))) - lightness(pictureAt(uv - vec2(0.0, reach.y)));
  float turn = 0.5 + (softNoise(sheet * 5.0) - 0.5) * 2.6;
  vec2 way = vec2(-up, across);
  vec2 loose = vec2(cos(turn), sin(turn));
  way *= dot(way, loose) < 0.0 ? -1.0 : 1.0;
  return normalize(way + loose * 0.035);
}

Paint coated(Paint paint, Page page, float size, float seed, float leastDetail) {
  vec2 home = floor(page.sheet / size);
  float top = -1.0;
  Paint stroke = paint;
  float cover = 0.0;
  for (int row = -1; row <= 1; row++) {
    for (int column = -1; column <= 1; column++) {
      vec2 cell = home + vec2(float(column), float(row));
      float order = hash(cell + seed);
      if (order < top) continue;
      vec2 shift = vec2(hash(cell + seed + 11.0), hash(cell + seed + 23.0)) - 0.5;
      vec2 middle = (cell + 0.5 + shift * 0.6) * size;
      vec2 uv = middle / vec2(aspect, 1.0);
      vec2 reach = vec2(size / aspect, size) * 0.45;
      if (leastDetail > 0.0) {
        float near = 1.0 - smoothstep(1.2, 3.0, abs(spanAt(uv) - uFocus));
        if (edgeAt(uv, reach) < leastDetail * (1.0 - 0.6 * near)) continue;
      }
      vec2 way = strokeWay(uv, middle, reach);
      vec2 away = (page.sheet - middle) / size;
      vec2 along = vec2(dot(away, way), dot(away, vec2(-way.y, way.x)));
      float hair = softNoise(vec2(along.x * 1.3, along.y * 13.0) + order * 90.0);
      float end = 1.08 - hair * 0.4;
      float side = 0.5 - 0.1 * softNoise(vec2(along.x * 3.0, order * 50.0));
      float soft = 1.5 / (size * uLines);
      float shape = 1.0 - smoothstep(-soft, soft, max(abs(along.x) - end, abs(along.y) - side));
      if (shape <= 0.01) continue;
      top = order;
      cover = shape;
      float beside = softNoise(vec2(along.x * 1.3, along.y * 13.0 + 0.5) + order * 90.0);
      float rim = smoothstep(side - 0.14, side, abs(along.y)) * sign(dot(vec2(-way.y, way.x), vec2(-0.6, 0.8)) * along.y);
      stroke.color = pictureAt(uv) * (0.94 + 0.12 * hash(cell + seed + 37.0));
      stroke.relief = (hair - beside) * 0.55 + rim * 0.5;
    }
  }
  return Paint(mix(paint.color, stroke.color, cover), mix(paint.relief, stroke.relief, cover));
}

vec3 oilPaint(Page page) {
  Paint paint = Paint(brushed(page.uv, page.lineStep * 3.0), 0.0);
  paint = coated(paint, page, 0.034, 3.0, 0.0);
  paint = coated(paint, page, 0.026, 71.0, 0.0);
  paint = coated(paint, page, 0.014, 139.0, 0.07);
  paint = coated(paint, page, 0.0075, 211.0, 0.1);
  paint = coated(paint, page, 0.0042, 307.0, 0.13);
  float near = 1.0 - smoothstep(1.2, 3.0, abs(page.span - uFocus));
  paint.color = mix(paint.color, brushed(page.uv, page.lineStep * 0.9), 0.6 * near);
  vec3 color = pow(paint.color, vec3(mix(1.0, nightLift(0.6), 0.3)));
  color = saturated(color, 1.3);
  color = mix(color, color * color * (3.0 - 2.0 * color), 0.25);
  return color * (1.0 + paint.relief * 0.2);
}

float steadier(float before, float after) {
  return abs(before) < abs(after) ? before : after;
}

vec2 slopeAt(vec2 uv, float span, vec2 lineStep) {
  float left = span - spanAt(uv - vec2(lineStep.x, 0.0));
  float right = spanAt(uv + vec2(lineStep.x, 0.0)) - span;
  float below = span - spanAt(uv - vec2(0.0, lineStep.y));
  float above = spanAt(uv + vec2(0.0, lineStep.y)) - span;
  return vec2(steadier(left, right), steadier(below, above)) * uLines / (span * uView);
}

vec3 hologram(Page page) {
  vec2 sheet = page.sheet;
  float row = floor(sheet.y * 34.0);
  float slide = (hash(vec2(row, 8.0)) - 0.5) * 0.03 * step(0.9, hash(vec2(row, 3.0)));
  vec2 uv = page.uv + vec2(slide, 0.0);
  float span = spanAt(uv);
  float body = 1.0 - smoothstep(1.2, 5.0, abs(span - uFocus));
  float lift = nightLift(0.6);
  float light = pow(lightness(pictureAt(uv)), lift);
  float edge = max(outlineAt(uv, page.lineStep * 1.6), smoothstep(0.12, 0.4, edgeAt(uv, page.lineStep * 1.4)) * 0.55);
  float scan = smoothstep(0.15, 0.75, abs(fract(sheet.y * uLines / 6.0) - 0.5) * 2.0);

  vec2 net = abs(fract(sheet * 14.0) - 0.5);
  vec3 room = vec3(0.01, 0.035, 0.09) + light * vec3(0.06, 0.2, 0.24) + vec3(0.05, 0.19, 0.22) * edge;
  room += vec3(0.0, 0.16, 0.24) * smoothstep(0.485, 0.5, max(net.x, net.y));
  room *= 0.75 + 0.25 * scan;

  vec2 slope = slopeAt(uv, span, page.lineStep * 1.5);
  float turn = 1.0 - 1.0 / sqrt(1.0 + dot(slope, slope));
  float rim = smoothstep(0.12, 0.85, turn);
  float shape = light * light * (3.0 - 2.0 * light);
  vec3 beam = mix(vec3(0.0, 0.05, 0.16), vec3(0.03, 0.42, 0.68), shape);
  beam += vec3(0.16, 0.75, 1.0) * rim * 0.75;
  vec2 mesh = abs(fract((sheet + slope * 0.006) * 46.0) - 0.5);
  beam += vec3(0.05, 0.42, 0.55) * smoothstep(0.42, 0.5, max(mesh.x, mesh.y)) * (0.25 + 0.5 * rim);
  beam *= 0.38 + 0.62 * scan;
  float sweep = fract(sheet.y * 1.7 + 0.35);
  beam *= 0.85 + 0.6 * smoothstep(0.9, 1.0, sweep);
  float red = max(outlineAt(uv + vec2(0.0045, 0.0), page.lineStep * 1.6), outlineAt(uv - vec2(0.0045, 0.0), page.lineStep * 1.6));
  beam += vec3(0.85, 0.05, 0.4) * red * 0.45 * (1.0 - edge);
  beam += vec3(0.55, 1.0, 1.0) * edge;
  beam += glowAround(uv, sheet, 0.03, 0.35) * vec3(0.0, 0.2, 0.32);

  vec3 color = mix(room, room * 0.35 + beam, body);
  color += speckle(sheet) * 0.05 * body;
  return color * corners(page.uv, 0.45);
}

vec3 halloween(Page page) {
  vec3 color = page.plain;
  float light = pow(lightness(color), mix(1.0, nightLift(0.6), 0.6));
  float curve = light * light * (3.0 - 2.0 * light);
  vec3 dusk = mix(vec3(0.045, 0.01, 0.09), vec3(0.4, 0.1, 0.5), smoothstep(0.0, 0.45, curve));
  dusk = mix(dusk, vec3(1.0, 0.46, 0.08), smoothstep(0.3, 0.72, curve));
  dusk = mix(dusk, vec3(1.0, 0.9, 0.62), smoothstep(0.75, 1.0, curve));
  float hot = smoothstep(0.12, 0.5, color.r - color.b);
  dusk = mix(dusk, color * vec3(1.2, 0.8, 0.45), hot * 0.45);
  float drift = softNoise(page.sheet * vec2(3.0, 7.0)) * 0.6 + softNoise(page.sheet * vec2(7.0, 16.0)) * 0.4;
  float away = smoothstep(uFocus * 1.3, uFocus * 1.3 + 45.0, page.span);
  float low = smoothstep(0.75, 0.1, page.uv.y);
  dusk = mix(dusk, vec3(0.5, 0.2, 0.42), away * low * drift * 0.75);
  dusk += glowAround(page.uv, page.sheet, 0.045, 0.45) * vec3(0.9, 0.4, 0.1) * 0.55;
  return dusk * corners(page.uv, 0.72);
}

vec3 goldenHour(Page page) {
  vec3 color = page.plain;
  float light = lightness(color);
  color = mix(color, color * color * (3.0 - 2.0 * color), 0.45);
  color *= mix(vec3(0.84, 0.98, 1.12), vec3(1.16, 1.0, 0.74), smoothstep(0.1, 0.6, light));
  color += glowAround(page.uv, page.sheet, 0.05, 0.5) * vec3(0.75, 0.36, 0.12) * 0.6;
  float sunrise = smoothstep(1.15, 0.0, length((page.uv - vec2(1.02, 1.05)) * vec2(0.9, 1.0)));
  color = 1.0 - (1.0 - clamp(color, 0.0, 1.0)) * (1.0 - vec3(1.0, 0.55, 0.2) * sunrise * 0.42);
  return (color + speckle(page.sheet) * 0.03) * corners(page.uv, 0.2);
}

vec3 noir(Page page) {
  float light = dot(page.plain, vec3(0.42, 0.46, 0.12));
  light = fullRange(light, 0.35, 2.1);
  light = mix(light, light * light * (3.0 - 2.0 * light), 0.6);
  light += lightness(glowAround(page.uv, page.sheet, 0.03, 0.6)) * 0.3;
  light += speckle(page.sheet) * 0.085;
  return mix(vec3(0.015, 0.016, 0.022), vec3(0.98, 0.97, 0.94), clamp(light, 0.0, 1.0)) * corners(page.uv, 0.55);
}

vec3 vintage(Page page) {
  vec2 uv = page.uv;
  vec3 color = page.plain;
  float light = lightness(color);
  color = saturated(color, 0.62);
  color += mix(vec3(-0.02, 0.045, 0.05), vec3(0.09, 0.03, -0.08), light);
  color = mix(vec3(0.17, 0.13, 0.14), vec3(0.98, 0.91, 0.76), clamp(color, 0.0, 1.0));
  float wave = softNoise(vec2(uv.y * 3.0, 4.0)) * 0.12;
  float leak = smoothstep(0.17 + wave, 0.0, uv.x) * (0.5 + 0.5 * softNoise(vec2(uv.y * 2.0, 1.0)));
  color = 1.0 - (1.0 - color) * (1.0 - vec3(1.0, 0.34, 0.12) * leak * 0.62);
  vec2 scratch = vec2(floor(page.sheet.x * 420.0), floor(page.sheet.y * 5.0 + page.sheet.x * 3.0));
  color += step(0.9982, hash(scratch)) * 0.2 * softNoise(page.sheet * 30.0);
  float dust = softNoise(page.sheet * 95.0) * softNoise(page.sheet * 37.0 + 5.0);
  color += smoothstep(0.86, 0.92, dust) * 0.35;
  return (color + speckle(page.sheet) * 0.06) * corners(uv, 0.35);
}

vec3 dream(Page page) {
  vec3 color = page.plain;
  vec3 halo = glowAround(page.uv, page.sheet, 0.06, 0.2);
  color = 1.0 - (1.0 - color) * (1.0 - clamp(halo * vec3(1.15, 0.85, 1.1), 0.0, 1.0));
  float light = lightness(color);
  vec3 candy = mix(vec3(0.3, 0.2, 0.5), vec3(1.0, 0.72, 0.84), smoothstep(0.05, 0.7, light));
  candy = mix(candy, vec3(1.0, 0.97, 0.9), smoothstep(0.65, 1.0, light));
  color = mix(saturated(color, 1.15), candy, 0.42);
  color = mix(vec3(0.17, 0.11, 0.24), vec3(1.0), clamp(color, 0.0, 1.0));
  float mist = smoothstep(0.35, 0.95, length((page.uv - 0.5) * vec2(1.25, 1.1)));
  return mix(color, vec3(0.98, 0.85, 0.94), mist * 0.5);
}

vec3 pixelArt(Page page) {
  vec2 cell = floor(page.sheet * 190.0);
  vec2 middle = (cell + 0.5) / 190.0 / vec2(aspect, 1.0);
  vec2 quarter = vec2(0.25 / aspect, 0.25) / 190.0;
  vec3 color = pictureAt(middle + quarter) + pictureAt(middle - quarter);
  color += pictureAt(middle + quarter * vec2(1.0, -1.0)) + pictureAt(middle - quarter * vec2(1.0, -1.0));
  color = saturated(pow(color / 4.0, vec3(mix(1.0, nightLift(0.5), 0.5))), 1.4);
  vec2 even = mod(cell, 2.0);
  float weave = (even.x * 2.0 + even.y * 3.0 - 4.0 * even.x * even.y) / 4.0 - 0.375;
  color = floor(clamp(color + weave * 0.12, 0.0, 1.0) * 6.0 + 0.5) / 6.0;
  float line = outlineAt(middle, vec2(1.0 / aspect, 1.0) / 190.0);
  return mix(color, color * 0.3, line);
}

vec3 filtered(Page page) {
  if (uKind == 1) return toon(page);
  if (uKind == 2) return comic(page);
  if (uKind == 3) return manga(page);
  if (uKind == 4) return pencil(page);
  if (uKind == 5) return waterPaint(page);
  if (uKind == 6) return oilPaint(page);
  if (uKind == 7) return hologram(page);
  if (uKind == 8) return halloween(page);
  if (uKind == 9) return goldenHour(page);
  if (uKind == 10) return noir(page);
  if (uKind == 11) return vintage(page);
  if (uKind == 12) return dream(page);
  if (uKind == 13) return pixelArt(page);
  return page.plain;
}
