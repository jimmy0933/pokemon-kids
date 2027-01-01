// 車子：烤漆、鍍鉻、橡膠、塑膠，依零件顏色判斷材質
shader_type spatial;
render_mode specular_schlick_ggx;
#include "lit.gdshaderinc"
uniform sampler2D det : filter_linear_mipmap_anisotropic, repeat_enable;
uniform vec3 paint : source_color = vec3(1.0);
uniform vec3 paint_dark : source_color = vec3(1.0);
uniform vec3 paint_light : source_color = vec3(1.0);
uniform float metal = 0.0;
uniform float tyre = 0.0;
varying vec3 base;
varying vec3 op;
varying vec3 on;
void vertex() { base = to_linear(COLOR.rgb) + paint * UV.x + paint_dark * UV.y + paint_light * UV2.x; op = VERTEX; on = NORMAL; }
void fragment() {
	float w = clamp(UV.x + UV.y + UV2.x, 0.0, 1.0), em = max(COLOR.a * 8.0 - 1.0, 0.0), ao = mix(0.2, 1.0, UV2.y); vec3 n = normalize(on); vec4 d = tri_detail(det, op * 1.3, n, tri_weight(n)); vec3 c = base;
	float hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b)), sat = (hi - lo) / max(hi, 0.001), rub = (1.0 - w) * smoothstep(0.13, 0.07, hi), chrome = (1.0 - w) * (1.0 - rub) * smoothstep(0.34, 0.2, sat) * smoothstep(0.84, 0.74, hi) * step(em, 0.01);
	if (tyre > 0.5) { float t = smoothstep(0.325, 0.345, length(op.yz)); rub = max(rub, t); chrome *= 1.0 - t; c = mix(c, vec3(0.02), t); }
	float dust = smoothstep(0.62, 0.3, d.w + op.y * 0.35) * (1.0 - tyre) * 0.4; c = mix(c, vec3(0.16, 0.12, 0.08), dust * (1.0 - em)); c = mix(c, vec3(0.62, 0.65, 0.7), chrome * 0.7);
	float flake = fract(sin(dot(floor(op * 190.0), vec3(12.98, 78.23, 37.7))) * 43758.5) * w; ALBEDO = c * mix(0.5, 1.0, UV2.y) * (1.0 + (flake - 0.4) * 0.18);
	METALLIC = max(chrome * 0.95, w * mix(0.28, 0.9, metal)); ROUGHNESS = clamp(mix(mix(0.42, 0.85, rub), 0.2, chrome) * (1.0 - w) + w * mix(0.38, 0.24, metal) + (0.5 - d.w) * 0.3 + dust * 0.6, 0.06, 1.0); CLEARCOAT = w * (1.0 - dust); CLEARCOAT_ROUGHNESS = 0.05;
	SPECULAR = mix(0.5, 0.3, rub) * ao; AO = ao; AO_LIGHT_AFFECT = 0.4; EMISSION = base * em * 1.3; NORMAL = normalize(NORMAL + (VIEW_MATRIX * vec4(MODEL_NORMAL_MATRIX * d.xyz, 0.0)).xyz * mix(0.04, 0.3, rub));
}
