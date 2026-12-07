varying vec3 vLavaPosition;
varying vec2 vLavaPour; // x across the pour, -1 to 1; y m along it from the mouth
uniform float uLavaTime; // s
uniform float uLavaCell; // m, size of the rock islands and melt swirls
uniform float uLavaCrust; // 0 to 1, higher leaves fewer rock islands
uniform float uLavaFlow; // m/s the surface drifts
uniform float uLavaFall; // m/s the pours fall
uniform float uLavaRelief; // bump height of the rocks and ripples
uniform float uLavaGlowCut; // glow layer: melt brightness below this adds nothing
uniform float uLavaGlowGain; // glow layer: strength of what it adds
uniform float uLavaBoil; // rate the melt churns in place and bubbles rise
uniform vec3 uLavaHot; // melt core, linear, above 1 so it blooms
uniform vec3 uLavaWarm; // melt body
uniform vec3 uLavaRock; // rock island albedo
uniform float uLavaRim; // glow on the rock edges
uniform vec3 uLavaDeep; // cooler red melt in the troughs
