// 毛皮：同一層外皮往外長好幾層，越外層毛越尖
shader_type spatial;
render_mode cull_back, specular_disabled;
#include "lit.gdshaderinc"
uniform float len = 0.1;
uniform float dens = 62.0;
uniform float gray = 0.0;
varying vec3 base;
varying vec3 op;
varying vec3 on;
varying float lv;
varying float mask;
void vertex() {
	lv = INSTANCE_CUSTOM.r; mask = UV.x; op = VERTEX; on = NORMAL; base = to_linear(COLOR.rgb); base = mix(base, vec3(dot(base, vec3(0.3, 0.6, 0.1))), gray);
	vec3 droop = vec3(sin(TIME * 7.0 + VERTEX.y * 6.0) * 0.12, -0.55, -0.35); VERTEX += normalize(NORMAL + droop * lv * lv) * len * lv * mask;
}
float h3(vec3 p) { p = fract(p * vec3(0.1031, 0.103, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
void fragment() {
	vec3 q = op * dens, c = floor(q), f = fract(q) - 0.5; float r = h3(c), clump = 0.5 + 0.5 * sin(op.x * 19.0 + sin(op.y * 17.0) * 2.0) * sin(op.z * 18.0 + sin(op.x * 13.0) * 2.0), tall = (0.45 + 0.55 * r) * (0.65 + 0.35 * clump) * mask;
	vec3 n = normalize(on); f -= n * dot(f, n); if (lv > tall || length(f) > 0.62 * (1.0 - lv / max(tall, 0.01) * 0.75)) discard;
	float ao = mix(0.3, 1.0, lv); ALBEDO = base * mix(0.5, 1.4, lv) * (0.8 + 0.4 * r) * mix(0.55, 1.0, UV2.y); ROUGHNESS = 1.0; AO = ao * mix(0.3, 1.0, UV2.y); AO_LIGHT_AFFECT = 0.4; BACKLIGHT = base * 0.5 * lv; RIM = 0.35; RIM_TINT = 0.7;
}
