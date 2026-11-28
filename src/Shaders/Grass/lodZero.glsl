#undef texture2D
#define texture2D(s, uv) textureLod(s, uv, 0.0)
