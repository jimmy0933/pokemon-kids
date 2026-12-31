shader_type spatial;
#include "lit.gdshaderinc"
uniform sampler2D tex : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D nor : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform float wet = 0.0;
uniform float caustic = 0.0;
varying vec3 wp;
void vertex() { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; }
void fragment() {
	vec3 c = texture(tex, UV).rgb * cloud(wp.xz, TIME); float dist = length(VERTEX);
	if (caustic > 0.5) { vec2 p = wp.xz * 0.32; for (int i = 0; i < 3; i++) p += sin(p.yx * 1.5 + TIME * (0.6 + float(i) * 0.25)) * 0.55; c *= 0.94 + pow(abs(sin(p.x) * sin(p.y)), 5.0) * 1.1; }
	NORMAL_MAP = texture(nor, UV).rgb; NORMAL_MAP_DEPTH = 1.1 * (1.0 - smoothstep(12.0, 60.0, dist));
	float puddle = wet * smoothstep(-0.2, 0.5, sin(wp.x * 0.17 + sin(wp.z * 0.13) * 2.0) * sin(wp.z * 0.21)); // 濕路面有深有淺
	ALBEDO = c * (1.0 - puddle * 0.18); ROUGHNESS = mix(0.62, 0.16, max(puddle, wet * 0.45)); SPECULAR = mix(0.35, 0.6, wet); EMISSION = c * hemi(NORMAL, INV_VIEW_MATRIX);
}
