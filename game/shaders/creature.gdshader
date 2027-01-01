// 怪獸：整塊雕塑的身體加上真實皮膚（鱗片、岩石、羽毛、冰、膠質…）與濕潤的眼睛
shader_type spatial;
render_mode specular_schlick_ggx;
#include "lit.gdshaderinc"
uniform sampler2D det : filter_linear_mipmap_anisotropic, repeat_enable;
uniform float dscale = 1.0;
uniform float bump = 1.0;
uniform float stain = 1.0;
uniform float rough = 0.6;
uniform float coat = 0.0;
uniform float soft = 0.3; // 透光
uniform float jelly = 0.0;
uniform float lava = 0.0;
uniform float moss = 0.0;
uniform float gray = 0.15;
varying vec3 base;
varying vec3 op;
varying vec3 on;
void vertex() { op = VERTEX; on = NORMAL; base = to_linear(COLOR.rgb); base = mix(base, vec3(dot(base, vec3(0.3, 0.6, 0.1))), gray * (1.0 - step(0.45, UV2.x))); }
void fragment() {
	float ao = mix(0.2, 1.0, UV2.y), em = max(COLOR.a * 8.0 - 1.0, 0.0); vec3 n = normalize(on);
	if (UV2.x > 0.45) { // 眼睛：眼白、虹膜紋理、瞳孔、角膜反光
		vec2 q = (UV - 0.5) * 2.0; float r = length(q), a = atan(q.y, q.x), iris = 0.66, pupil = 0.34, front = smoothstep(0.6, 0.9, UV2.x);
		float fib = 0.5 + 0.5 * sin(a * 34.0 + sin(a * 11.0) * 3.0 + r * 9.0) * sin(a * 21.0 + r * 5.0); vec3 ic = base * mix(0.55, 1.9, smoothstep(pupil, iris, r) * 0.55 + fib * 0.4) + base.brg * 0.06; ic *= 0.75 + 0.9 * smoothstep(0.35, -0.6, q.y) * smoothstep(pupil, iris, r); ic *= smoothstep(iris + 0.02, iris - 0.14, r) * 0.85 + 0.15;
		vec3 wht = mix(vec3(0.86, 0.84, 0.8), vec3(0.72, 0.42, 0.38), smoothstep(0.75, 1.1, r) * 0.55); vec3 c = mix(ic, wht, smoothstep(iris - 0.015, iris + 0.03, r)); c = mix(vec3(0.006), c, smoothstep(pupil - 0.02, pupil + 0.03, r)); c = mix(wht, c, front);
		ALBEDO = c * mix(0.35, 1.0, UV2.y) * mix(0.5, 1.0, smoothstep(0.75, 0.1, q.y)); ROUGHNESS = 0.05; SPECULAR = 0.7; CLEARCOAT = 1.0; CLEARCOAT_ROUGHNESS = 0.02; AO = ao; AO_LIGHT_AFFECT = 0.5;
		vec2 h = q - vec2(-0.24, 0.3); EMISSION = vec3(1.0) * smoothstep(0.15, 0.09, length(h)) * front * 0.9;
	} else {
		vec3 w = tri_weight(n); vec4 d = tri_detail(det, op * dscale, n, w), f = tri_detail(det, op * dscale * 2.7 + 0.3, n, w); float k = UV.x; vec3 dn = (d.xyz + f.xyz * 0.45) * bump * k; float cav = mix(0.5, d.w * 0.75 + f.w * 0.25, k);
		vec3 c = base * pow(max(cav * 2.0, 0.02), stain * 1.3); float big = sin(op.x * 7.0 + sin(op.y * 5.0) * 2.0) * sin(op.z * 6.0 + sin(op.x * 4.0) * 2.0); c *= 1.0 + big * 0.09 * k;
		if (moss > 0.0) { float m = moss * k * smoothstep(0.35, 0.75, n.y + (0.5 - d.w) * 0.9 + big * 0.18); c = mix(c, vec3(0.07, 0.13, 0.025) * (0.5 + d.w), m); }
		vec3 wn = normalize(NORMAL + (VIEW_MATRIX * vec4(MODEL_NORMAL_MATRIX * dn, 0.0)).xyz); NORMAL = wn; float fr = pow(1.0 - clamp(dot(wn, VIEW), 0.0, 1.0), 2.5);
		ALBEDO = c * mix(0.55, 1.0, UV2.y); ROUGHNESS = clamp(mix(rough + (0.5 - cav) * 0.5, 0.12, UV.y * (1.0 - k * 0.6)), 0.05, 1.0); SPECULAR = 0.45 * ao; CLEARCOAT = max(coat * k, UV.y * (1.0 - k)); CLEARCOAT_ROUGHNESS = 0.14; AO = ao; AO_LIGHT_AFFECT = 0.45; BACKLIGHT = base * soft;
		EMISSION = base * em * 1.3 + jelly * k * (base * 0.22 * UV2.y + mix(base, vec3(0.8, 0.95, 1.0), 0.6) * fr * 0.4);
		if (lava > 0.0) { float g = smoothstep(0.34, 0.16, d.w) * (0.75 + 0.25 * sin(TIME * 2.3 + op.y * 5.0)); EMISSION += mix(vec3(1.6, 0.16, 0.01), vec3(3.0, 1.2, 0.2), g) * g * lava * k; }
	}
}
