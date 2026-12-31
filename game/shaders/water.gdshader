shader_type spatial;
render_mode specular_schlick_ggx;
#include "lit.gdshaderinc"
uniform vec3 color : source_color;
uniform float lava = 0.0;
varying vec3 wp;
void vertex() { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; }
void fragment() {
	vec2 p = wp.xz * 0.16; float a = 0.0; vec2 g = vec2(0.0);
	for (int i = 0; i < 3; i++) { p += sin(p.yx * 1.4 + TIME * (0.5 + float(i) * 0.2)) * 0.6; a += sin(p.x * 1.7 + p.y) * 0.33; g += vec2(cos(p.x * 1.7 + p.y), cos(p.y * 1.5 - p.x)) * 0.33; }
	float s = smoothstep(0.55, 0.75, abs(a)), far = smoothstep(60.0, 260.0, length(VERTEX)); vec3 n = normalize(vec3(g.x * 0.16 * (1.0 - far), 1.0, g.y * 0.16 * (1.0 - far)));
	NORMAL = normalize((VIEW_MATRIX * vec4(n, 0.0)).xyz);
	if (lava > 0.5) { ALBEDO = vec3(0.0); ROUGHNESS = 0.9; EMISSION = mix(color * 1.15, vec3(1.9, 1.15, 0.28), s); }
	else { vec3 c = mix(color, vec3(1.0), s * 0.5); ALBEDO = c * 0.8; ROUGHNESS = 0.08; SPECULAR = 0.6; EMISSION = c * hemi(NORMAL, INV_VIEW_MATRIX) * 0.95; }
}
