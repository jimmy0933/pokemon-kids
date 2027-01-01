// 路面：實拍柏油、石板、泥土，油漆線會磨損，路邊沾到泥沙
shader_type spatial;
#include "lit.gdshaderinc"
uniform sampler2D tex : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D nor : filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D dirt : source_color, filter_linear_mipmap, repeat_enable;
uniform vec3 tint : source_color = vec3(1.0);
uniform vec3 dtint : source_color = vec3(1.0);
uniform vec3 line : source_color = vec3(1.0);
uniform float gain = 1.0;
uniform float scale = 0.25;
uniform float paint = 1.0;
uniform float neon = 0.0;
uniform float wet = 0.0;
uniform float metal = 0.0;
uniform float gray = 0.0;
uniform float cover = 0.5;
uniform float caustic = 0.0;
varying vec3 wp;
void vertex() { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; }
void fragment() {
	float d = (UV.x - 0.5) * 16.2, s = UV.y * 14.0, dist = length(VERTEX); vec2 uv = vec2(d, s) * scale; vec3 c = texture(tex, uv).rgb, big = texture(tex, uv * 0.13 + 0.4).rgb; vec4 n = texture(nor, uv); float l = dot(c, vec3(0.33)), bl = dot(big, vec3(0.33));
	c = mix(c, vec3(l), gray); c *= tint * mix(0.78, 1.28, smoothstep(0.08, 0.4, bl)) * gain; c *= 1.0 - 0.16 * (smoothstep(0.9, 0.2, abs(abs(d) - 1.5)) + smoothstep(0.9, 0.2, abs(abs(d) - 4.6))) * (1.0 - neon); // 輪胎壓過的痕跡
	float w = fwidth(d), dash = smoothstep(0.0, fwidth(s) + 0.02, 1.7 - abs(mod(s, 7.0) - 3.5)), ln = max((1.0 - smoothstep(0.09, 0.09 + w, abs(abs(d) - 7.45))), (1.0 - smoothstep(0.08, 0.08 + w, abs(abs(d) - 2.55))) * dash), wear = smoothstep(0.1, 0.22, l + bl * 0.3); ln *= paint * mix(0.45, 1.0, wear); c = mix(c, line * mix(0.75, 1.0, l * 2.5), ln);
	vec3 g = texture(dirt, wp.xz * 0.16).rgb * dtint * gain; float e = smoothstep(0.55, 0.8, abs(d) / 8.1 * 0.72 + (dot(g, vec3(0.33)) - 0.25) * 0.5 + bl * 0.35 - 0.12 + sin(s * 0.9 + sin(s * 0.37) * 2.0) * 0.06) * cover; c = mix(c, g, e); c *= cloud(wp.xz, TIME);
	if (caustic > 0.5) { vec2 p = wp.xz * 0.42; for (int i = 0; i < 3; i++) p += sin(p.yx * 1.5 + TIME * (0.6 + float(i) * 0.25)) * 0.55; c *= 0.85 + pow(abs(sin(p.x) * sin(p.y)), 4.0) * 2.0; }
	float pud = wet * smoothstep(-0.25, 0.35, sin(wp.x * 0.17 + sin(wp.z * 0.13) * 2.0) * sin(wp.z * 0.21) + (0.3 - bl)) * (1.0 - e); NORMAL_MAP = vec3(mix(n.xy, vec2(0.5), pud * 0.92), 1.0); NORMAL_MAP_DEPTH = 1.35 * (1.0 - smoothstep(18.0, 80.0, dist)) * (1.0 - e * 0.5);
	ALBEDO = c * (1.0 - pud * 0.45); ROUGHNESS = mix(clamp(n.z * 0.95, 0.3, 1.0), 0.06, pud); SPECULAR = mix(0.35, 0.55, pud); METALLIC = metal * (1.0 - e); EMISSION = line * ln * neon;
}
