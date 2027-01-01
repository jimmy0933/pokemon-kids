// 水面：反射天空，近岸較淺；岩漿：黑色硬殼加發光裂縫
shader_type spatial;
render_mode specular_schlick_ggx;
#include "lit.gdshaderinc"
uniform sampler2D det : filter_linear_mipmap, repeat_enable;
uniform vec3 color : source_color;
uniform float lava = 0.0;
varying vec3 wp;
void vertex() { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; }
void fragment() {
	float far = smoothstep(50.0, 320.0, length(VERTEX));
	if (lava > 0.5) { vec2 p = wp.xz * 0.05, q = p + vec2(TIME * 0.006, 0.0); float a = texture(det, q).z, b = texture(det, q * 2.7 - TIME * 0.008).z, k = smoothstep(0.5, 0.36, a * 0.6 + b * 0.4 + sin(p.x * 2.0 + sin(p.y * 1.7)) * 0.05); ALBEDO = vec3(0.025, 0.02, 0.02); ROUGHNESS = 0.85; EMISSION = mix(vec3(0.05, 0.005, 0.0), mix(vec3(1.8, 0.28, 0.02), vec3(3.4, 1.7, 0.35), k), k) * 1.25; }
	else { vec2 g = vec2(0.0), p = wp.xz; for (int i = 0; i < 5; i++) { float f = 0.22 * pow(1.75, float(i)), an = float(i) * 2.1 + 0.6; vec2 d = vec2(cos(an), sin(an)); g += d * cos(dot(p, d) * f + TIME * (0.9 + f * 1.3) + sin(dot(p, d.yx) * f * 0.6)) * 0.085; } g *= 1.0 - far * 0.85; vec3 n = normalize(vec3(g.x, 1.0, g.y)); NORMAL = normalize((VIEW_MATRIX * vec4(n, 0.0)).xyz);
		float fr = pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 3.0); ALBEDO = mix(color * 0.55, color * color * 0.3, fr); ROUGHNESS = 0.05 + far * 0.2; SPECULAR = 0.75; EMISSION = color * 0.05; }
}
