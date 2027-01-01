// 地面：兩種實拍地表交錯，陡坡露出岩石
shader_type spatial;
#include "lit.gdshaderinc"
uniform sampler2D a : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D an : filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D b : source_color, filter_linear_mipmap, repeat_enable;
uniform sampler2D r : source_color, filter_linear_mipmap, repeat_enable;
uniform vec3 ta : source_color = vec3(1.0);
uniform vec3 tb : source_color = vec3(1.0);
uniform vec3 tr : source_color = vec3(1.0);
uniform float gain = 1.0;
uniform float caustic = 0.0;
uniform float gloss = 0.0;
uniform float bump = 1.0;
varying vec3 wp;
varying vec3 wn;
void vertex() { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; wn = NORMAL; }
void fragment() {
	vec2 uv = wp.xz * 0.16; float dist = length(VERTEX), far = smoothstep(25.0, 120.0, dist); vec3 big = texture(a, wp.xz * 0.017).rgb; vec4 n = texture(an, uv); vec3 ca = mix(texture(a, uv).rgb, texture(a, uv * 0.21).rgb, far * 0.8) * ta, cb = texture(b, uv * 0.8 + 0.3).rgb * tb;
	float m = sin(wp.x * 0.11 + sin(wp.z * 0.07) * 2.0) * cos(wp.z * 0.13 + sin(wp.x * 0.05) * 2.0) * 0.5 + 0.5; m = smoothstep(0.52, 0.72, m + (dot(ca, vec3(0.33)) - 0.2) * 0.8 + (big.g - 0.3) * 0.5);
	vec3 c = mix(ca, cb, m); c *= mix(0.72, 1.3, smoothstep(0.1, 0.5, big.g)); float steep = smoothstep(0.1, 0.26, 1.0 - normalize(wn).y + (dot(big, vec3(0.33)) - 0.25) * 0.2); vec3 w = tri_weight(wn); vec3 cr = (texture(r, vec2(wp.z, -wp.y) * 0.05).rgb * (w.x + w.y * 0.5) + texture(r, vec2(wp.x, -wp.y) * 0.05).rgb * (w.z + w.y * 0.5)) * tr; c = mix(c, cr, steep) * gain * cloud(wp.xz, TIME);
	if (caustic > 0.5) { vec2 p = wp.xz * 0.42; for (int i = 0; i < 3; i++) p += sin(p.yx * 1.5 + TIME * (0.6 + float(i) * 0.25)) * 0.55; c *= 0.85 + pow(abs(sin(p.x) * sin(p.y)), 4.0) * 2.4; }
	NORMAL_MAP = vec3(n.xy, 1.0); NORMAL_MAP_DEPTH = 1.5 * bump * (1.0 - steep) * (1.0 - smoothstep(20.0, 90.0, dist));
	ALBEDO = c; ROUGHNESS = mix(mix(0.75, 1.0, n.z), 0.38 + n.z * 0.3, gloss); SPECULAR = mix(0.25, 0.5, gloss);
}
