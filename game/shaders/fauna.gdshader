// 小動物：位置與拍翅都在顯示卡上算
shader_type spatial;
#include "lit.gdshaderinc"
uniform float flap = 0.0;
uniform float slow = 1.0;
uniform float fish = 0.0;
uniform float tilt = 0.0;
varying vec3 base;
void vertex() {
	float f = INSTANCE_CUSTOM.x, r = INSTANCE_CUSTOM.y, g = TIME * INSTANCE_CUSTOM.z * slow + f, sz = INSTANCE_CUSTOM.w; base = to_linear(COLOR.rgb) ;
	vec3 v = VERTEX * sz; if (flap > 0.0) { float a = sin(TIME * flap + f) * 0.7 * smoothstep(0.1, 0.5, abs(VERTEX.x)); v.y += abs(v.x) * a; }
	v.x += fish * sin(TIME * 8.0 + f + VERTEX.z * 3.0) * 0.16 * (0.5 - VERTEX.z);
	float roll = tilt * sin(TIME * 2.0 + f); v.xy = mat2(vec2(cos(roll), sin(roll)), vec2(-sin(roll), cos(roll))) * v.xy;
	float a = -g; mat3 m = mat3(vec3(cos(a), 0.0, -sin(a)), vec3(0.0, 1.0, 0.0), vec3(sin(a), 0.0, cos(a)));
	VERTEX = m * v + vec3(cos(g) * r, sin(g * 2.3) * 0.8, sin(g) * r); NORMAL = m * NORMAL;
}
void fragment() { ALBEDO = base; ROUGHNESS = 0.5; EMISSION = base * (hemi(NORMAL, INV_VIEW_MATRIX) + max(COLOR.a * 8.0 - 1.0, 0.0)); }
