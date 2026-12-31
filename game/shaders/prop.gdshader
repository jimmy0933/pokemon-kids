// 大量擺放的景物：頂端隨風搖
shader_type spatial;
#include "lit.gdshaderinc"
uniform float sway = 0.0;
uniform float shine = 0.25;
varying vec3 base;
varying vec2 gw;
void vertex() {
	vec3 o = MODEL_MATRIX[3].xyz; float ph = o.x * 0.13 + o.z * 0.09; gw = o.xz;
	VERTEX.xz += vec2(sin(TIME * 1.7 + ph), cos(TIME * 1.3 + ph)) * sway * max(VERTEX.y, 0.0);
	base = to_linear(COLOR.rgb) * INSTANCE_CUSTOM.r;
}
void fragment() {
	float ao = mix(0.3, 1.0, UV2.y), sh = cloud(gw, TIME); ALBEDO = base * mix(0.6, 1.0, UV2.y) * sh; ROUGHNESS = 0.62; SPECULAR = shine * ao;
	float rim = pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 3.0);
	EMISSION = base * (hemi(NORMAL, INV_VIEW_MATRIX) * ao * sh + rim * 0.22 * ao + max(COLOR.a * 8.0 - 1.0, 0.0) * 1.1);
	BACKLIGHT = base * step(0.001, sway) * 0.35;
}
