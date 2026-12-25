uniform sampler2D uPath; // one row for every point along the slash, 4 texels each

attribute float aRow;
attribute float aAcross;

varying float vAcross; // 0 at the guard, 1 at the blade's tip
varying vec4 vTrace; // metres along the path, age 0 to 1, strength, metres since it began
varying float vAhead; // metres the blade has moved on since it passed here
varying vec3 vNormal;
varying vec3 vView;

const float PI = 3.14159265;

vec4 pathTexel(int column) {
  return texelFetch(uPath, ivec2(column, int(aRow)), 0);
}
