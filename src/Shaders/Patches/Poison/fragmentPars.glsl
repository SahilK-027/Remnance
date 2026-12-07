varying vec3 vPoisonPosition;
varying vec2 vPoisonEdge; // -1 to 1 across a pool plane, zero on the moat
uniform float uPoisonTime; // s
uniform float uPoisonCell; // m, size of the swirls and scum patches
uniform float uPoisonFlow; // m/s the surface drifts
uniform float uPoisonBoil; // rate the liquid churns
uniform float uPoisonScum; // 0 to 1, higher leaves less scum floating on the liquid
uniform float uPoisonRoughness; // the open liquid
uniform float uPoisonScumRoughness; // scum and splatter
uniform float uPoisonRelief; // bump height
uniform float uPoisonBlob; // pool reach before it breaks into specks, 0 to 1 of its half size
uniform float uPoisonSpecks; // 0 to 1 speck cover next to the puddle
uniform float uPoisonSpeckScale; // specks per m
uniform vec3 uPoisonDeep;
uniform vec3 uPoisonBody;
uniform vec3 uPoisonScumColor; // floating scum albedo
uniform vec3 uPoisonGlow; // faint glow from deep in the liquid, linear
