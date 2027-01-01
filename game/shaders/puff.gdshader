// 粒子：0 柔光、1 煙塵、2 拖尾火花、3 火焰、4 地面衝擊波、5 星芒。發光的用疊加，煙塵用一般透明
shader_type spatial;
render_mode unshaded, blend_premul_alpha, depth_draw_never, cull_disabled, shadows_disabled, fog_disabled;
varying flat vec4 info;
void vertex() {
	info = INSTANCE_CUSTOM; vec3 c = MODEL_MATRIX[3].xyz, r = INV_VIEW_MATRIX[0].xyz, u = INV_VIEW_MATRIX[1].xyz; float s = length(MODEL_MATRIX[0].xyz), a = info.z * 6.283 + info.y * (info.z - 0.5) * 4.0;
	if (info.x > 1.5 && info.x < 2.5) { u = MODEL_MATRIX[1].xyz; r = normalize(cross(u, INV_VIEW_MATRIX[3].xyz - c)) * s; }
	else if (info.x > 3.5 && info.x < 4.5) { r = vec3(s, 0.0, 0.0); u = vec3(0.0, 0.0, s); }
	else { vec3 q = r; r = (q * cos(a) + u * sin(a)) * s; u = (u * cos(a) - q * sin(a)) * s; }
	VERTEX = (VIEW_MATRIX * vec4(c + r * VERTEX.x + u * VERTEX.y, 1.0)).xyz; MODELVIEW_MATRIX = mat4(1.0);
}
float h(vec2 p) { return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.5); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void fragment() {
	vec2 p = (UV - 0.5) * 2.0; float d = length(p), fade = COLOR.a, k = clamp(1.0 - d, 0.0, 1.0), seed = info.z * 37.0, n = n2(p * 2.2 + seed) * 0.6 + n2(p * 5.0 + seed + info.y) * 0.4; vec3 c = COLOR.rgb; float glow = 0.0, solid = 0.0;
	if (info.x < 0.5) { glow = smoothstep(0.0, 0.8, k); c += k * k * 0.5; solid = 0.25; }
	else if (info.x < 1.5) { glow = smoothstep(0.05, 0.75, k + (n - 0.5) * 0.8) * 0.55; c *= 0.55 + n * 0.5 - p.y * 0.14; solid = 1.0; }
	else if (info.x < 2.5) { glow = smoothstep(1.0, 0.0, abs(p.x)) * smoothstep(1.0, 0.2, abs(p.y)); c = mix(c * 1.6, vec3(2.2, 2.0, 1.6), glow * glow); }
	else if (info.x < 3.5) { glow = smoothstep(0.1, 0.6, k + (n - 0.55) * 0.9 - info.y * 0.25); c = mix(c * vec3(1.1, 0.5, 0.25), vec3(2.0, 1.5, 0.7), smoothstep(0.35, 0.95, k * (1.25 - info.y))); solid = 0.15; }
	else if (info.x < 4.5) { glow = smoothstep(0.62, 0.9, d) * smoothstep(1.0, 0.92, d) + smoothstep(0.3, 0.9, d) * smoothstep(1.0, 0.95, d) * 0.25 * n; c *= 1.3; }
	else { float a = abs(p.x * p.y); glow = clamp(k * 0.05 / (a * 9.0 + 0.03), 0.0, 1.0) * smoothstep(0.0, 0.5, k) + pow(k, 5.0); c = mix(c * 1.5, vec3(2.0), pow(k, 3.0)); }
	float a = clamp(glow, 0.0, 1.0) * fade; ALBEDO = c; PREMUL_ALPHA_FACTOR = a; ALPHA = a * solid;
}
