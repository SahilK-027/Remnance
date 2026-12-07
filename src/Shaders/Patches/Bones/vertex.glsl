vBoneWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
vBoneHeight = transformed.y;
vBoneAo = color.r;
vBoneLeaf = color.g;
vBoneLeafShade = color.b;
