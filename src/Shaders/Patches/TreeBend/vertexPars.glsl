attribute float aBendLean; // tilt at the ground
attribute float aBendTop; // tilt where the crown starts
attribute float aBendWay; // the way it leans, before the tree's own turn
uniform vec4 uBendShape; // half height of the tree, height of the crown, depth of the buried foot, foot height

bool treeIsBent() {
  return aBendLean != 0.0 || aBendTop != 0.0;
}

float bendTilt(float height) {
  return mix(aBendLean, aBendTop, clamp(height / uBendShape.y, 0.0, 1.0));
}

vec3 bendTree(vec3 point, float restY) {
  float height = point.y + uBendShape.x;
  if (restY + uBendShape.x < uBendShape.w) height -= uBendShape.z;
  float tilt = bendTilt(height);
  float rate = (aBendTop - aBendLean) / uBendShape.y;
  float along = (cos(aBendLean) - cos(tilt)) / rate;
  float up = (sin(tilt) - sin(aBendLean)) / rate;
  float over = height - clamp(height, 0.0, uBendShape.y);
  vec2 way = vec2(sin(aBendWay), cos(aBendWay));
  float ahead = dot(point.xz, way);
  float aside = point.x * way.y - point.z * way.x;
  along += sin(tilt) * over + ahead * cos(tilt);
  return vec3(
    along * way.x + aside * way.y,
    up + cos(tilt) * over - ahead * sin(tilt) - uBendShape.x,
    along * way.y - aside * way.x
  );
}

vec3 bendTreeNormal(vec3 direction, float restY) {
  float tilt = bendTilt(restY + uBendShape.x);
  vec2 way = vec2(sin(aBendWay), cos(aBendWay));
  float ahead = dot(direction.xz, way);
  float aside = direction.x * way.y - direction.z * way.x;
  float along = ahead * cos(tilt) + direction.y * sin(tilt);
  return vec3(
    along * way.x + aside * way.y,
    direction.y * cos(tilt) - ahead * sin(tilt),
    along * way.y - aside * way.x
  );
}
