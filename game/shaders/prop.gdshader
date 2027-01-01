// 造型景物：頂點顏色加上實拍表面細節
shader_type spatial;
#include "lit.gdshaderinc"
uniform sampler2D det : filter_linear_mipmap_anisotropic, repeat_enable;
uniform float dscale = 0.5;
uniform float bump = 0.8;
uniform float stain = 0.9;
uniform float rough = 0.75;
uniform float metal = 0.0;
uniform float coat = 0.0;
uniform float sway = 0.0;
uniform float gray = 0.25;
uniform float trans = 0.0;
varying vec3 base;
varying vec3 op;
varying vec3 on;
varying vec2 gw;
void vertex() {
	vec3 o = MODEL_MATRIX[3].xyz; float ph = o.x * 0.13 + o.z * 0.09; gw = o.xz; op = VERTEX * dscale + fract(o.xzx * 0.37); on = NORMAL;
	VERTEX.xz += vec2(sin(TIME * 1.7 + ph), cos(TIME * 1.3 + ph)) * sway * max(VERTEX.y, 0.0);
	base = to_linear(COLOR.rgb) * INSTANCE_CUSTOM.r; base = mix(base, vec3(dot(base, vec3(0.3, 0.6, 0.1))), gray);
}
void fragment() {
	vec3 n = normalize(on); vec4 d = tri_detail(det, op, n, tri_weight(n)); float em = max(COLOR.a * 8.0 - 1.0, 0.0), ao = mix(0.25, 1.0, UV2.y); vec3 c = base * mix(1.0, pow(d.w * 2.0, 1.4), stain);
	NORMAL = normalize(NORMAL + (VIEW_MATRIX * vec4(MODEL_NORMAL_MATRIX * d.xyz, 0.0)).xyz * bump * step(em, 0.01));
	ALBEDO = c * cloud(gw, TIME) * mix(0.75, 1.0, UV2.y); ROUGHNESS = clamp(rough + (0.5 - d.w) * 0.35, 0.05, 1.0); METALLIC = metal; SPECULAR = 0.5; CLEARCOAT = coat; CLEARCOAT_ROUGHNESS = 0.12; AO = ao; AO_LIGHT_AFFECT = 0.25;
	EMISSION = base * em * 1.3; BACKLIGHT = base * trans;
}
