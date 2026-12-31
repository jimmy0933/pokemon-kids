shader_type spatial;
#include "lit.gdshaderinc"
uniform vec3 a : source_color;
uniform vec3 b : source_color;
void fragment() {
	float f = fract(UV.y), w = fwidth(UV.y) * 1.2; float k = smoothstep(0.5 - w, 0.5 + w, f) * (1.0 - smoothstep(1.0 - w, 1.0, f)); vec3 c = mix(a, b, k) * mix(0.72, 1.0, smoothstep(0.0, 0.2, UV.x) * smoothstep(1.0, 0.85, UV.x));
	ALBEDO = c; ROUGHNESS = 0.4; EMISSION = c * hemi(NORMAL, INV_VIEW_MATRIX);
}
