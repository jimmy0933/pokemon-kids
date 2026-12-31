// 怪獸與車子：光滑玩具、車漆、邊緣光
shader_type spatial;
#include "lit.gdshaderinc"
uniform vec3 paint : source_color = vec3(1.0);
uniform vec3 paint_dark : source_color = vec3(1.0);
uniform vec3 paint_light : source_color = vec3(1.0);
uniform float metal = 0.0;
uniform float rough = 0.34;
uniform float coat = 0.0;
uniform vec3 tint : source_color = vec3(1.0);
varying vec3 base;
void vertex() { base = to_linear(COLOR.rgb) + paint * UV.x + paint_dark * UV.y + paint_light * UV2.x; }
void fragment() {
	float ao = mix(0.35, 1.0, UV2.y); float w = clamp(UV.x + UV.y + UV2.x, 0.0, 1.0);
	vec3 c = base * tint; ALBEDO = c * mix(0.62, 1.0, UV2.y); METALLIC = metal * max(w, 0.25); ROUGHNESS = mix(rough, 0.2, metal); SPECULAR = 0.5 * ao; CLEARCOAT = coat * w; CLEARCOAT_ROUGHNESS = 0.08;
	float rim = pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 3.0);
	EMISSION = c * hemi(NORMAL, INV_VIEW_MATRIX) * ao * (1.0 - METALLIC * 0.55) + c * rim * 0.45 * ao + c * max(COLOR.a * 8.0 - 1.0, 0.0) * 1.1;
}
