shader_type spatial;
#include "lit.gdshaderinc"
uniform sampler2D tex : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D nor : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform float caustic = 0.0;
uniform float gloss = 0.0;
varying vec3 base;
varying vec3 wp;
void vertex() { base = to_linear(COLOR.rgb); wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; }
void fragment() {
	vec2 uv = wp.xz * 0.1; vec3 a = texture(tex, uv).rgb, b = texture(tex, uv * 0.23 + 0.37).rgb; // 兩種大小疊在一起，看不出重複
	float dist = length(VERTEX); vec3 c = base * mix(a, vec3(0.84), smoothstep(40.0, 150.0, dist)) * mix(vec3(1.0), b * 1.3, 0.6) * cloud(wp.xz, TIME);
	if (caustic > 0.5) { vec2 p = wp.xz * 0.32; for (int i = 0; i < 3; i++) p += sin(p.yx * 1.5 + TIME * (0.6 + float(i) * 0.25)) * 0.55; c *= 0.92 + pow(abs(sin(p.x) * sin(p.y)), 5.0) * 1.5; }
	NORMAL_MAP = texture(nor, uv).rgb; NORMAL_MAP_DEPTH = 0.55 * (1.0 - smoothstep(15.0, 70.0, dist));
	ALBEDO = c; ROUGHNESS = mix(0.95, 0.42, gloss); SPECULAR = mix(0.1, 0.4, gloss); EMISSION = c * hemi(NORMAL, INV_VIEW_MATRIX);
}
