// 天空：0 晴天、1 極光、2 星空、3 海底
shader_type spatial;
render_mode unshaded, cull_front, fog_disabled, depth_draw_never, shadows_disabled;
uniform vec3 top : source_color;
uniform vec3 low : source_color;
uniform float mode = 0.0;
uniform float moon = 0.0;
varying vec3 dir;
void vertex() { dir = VERTEX; }
float h(vec2 p) { return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.5); }
float h3(vec3 p) { p = fract(p * vec3(0.1031, 0.103, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float noise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float fbm(vec3 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.1 + 7.0; a *= 0.5; } return v; }
void fragment() {
	vec3 n = normalize(dir); float y = clamp(n.y, 0.0, 1.0), x = atan(n.x, n.z), t = mod(TIME, 1000.0); vec3 c = mix(low, top, pow(smoothstep(0.0, 0.62, y), 0.75)); float sd = max(dot(n, normalize(vec3(38.0, 46.0, 24.0))), 0.0);
	if (mode < 0.5) c += vec3(1.0, 0.86, 0.6) * (pow(sd, 900.0) * 4.0 + pow(sd, 40.0) * 0.3 + pow(sd, 7.0) * 0.12);
	else if (mode < 1.5) {
		for (int i = 0; i < 3; i++) { float f = float(i), w = 0.24 + f * 0.13 + sin(x * (2.0 + f) + t * 0.25 + f * 2.0) * 0.07, d = y - w; c += mix(vec3(0.15, 1.0, 0.6), vec3(0.75, 0.3, 1.0), f * 0.45) * exp(-max(d, 0.0) * 9.0) * smoothstep(-0.02, 0.02, d) * 0.5 * (0.65 + 0.35 * sin(x * 22.0 + t + f * 3.0)); }
		vec2 q = vec2(x * 70.0, n.y * 90.0); c += step(0.985, h(floor(q))) * smoothstep(0.35, 0.0, length(fract(q) - 0.5)) * smoothstep(0.2, 0.5, y) * 1.5;
	} else if (mode < 2.5) {
		vec2 q = vec2(x * 60.0, n.y * 75.0), g = floor(q); float k = h(g); c += step(0.93, k) * smoothstep(0.3, 0.0, length(fract(q) - 0.5)) * smoothstep(0.04, 0.25, n.y) * (0.6 + 0.6 * sin(t * 2.0 + k * 90.0)) * mix(vec3(1.0, 0.8, 0.6), vec3(0.7, 0.9, 1.0), h(g + 3.0)) * 1.7;
		vec3 a = normalize(vec3(0.35, 0.8, 0.3)); float b = dot(n, a) - 0.28, f1 = fbm(n * 3.0 + 20.0), f2 = fbm(n * 6.5 + 40.0), band = exp(-b * b * 14.0); // 銀河：亮帶、暗塵、紅藍星雲
		c += band * (vec3(0.34, 0.3, 0.42) * f1 * 1.5 + vec3(0.9, 0.3, 0.45) * pow(f2, 3.0) * 1.3 + vec3(0.2, 0.45, 0.95) * pow(f1, 3.0) * 1.6) * (1.0 - smoothstep(0.42, 0.62, fbm(n * 4.5 + 60.0)) * 0.75);
		vec2 q2 = vec2(x * 160.0, n.y * 190.0); c += step(0.975, h(floor(q2) + 7.0)) * smoothstep(0.3, 0.0, length(fract(q2) - 0.5)) * (0.2 + band * 0.6);
		float md = max(dot(n, normalize(vec3(-0.35, 0.62, -0.7))), 0.0); c += moon * (smoothstep(0.9965, 0.9972, md) * vec3(1.35, 1.25, 0.95) + pow(md, 60.0) * vec3(0.5, 0.45, 0.3));
	} else { float r = pow(max(0.0, sin(x * 9.0 + t * 0.18) * 0.5 + sin(x * 17.0 - t * 0.24) * 0.5), 2.0); c += vec3(0.55, 0.95, 0.9) * r * smoothstep(0.05, 0.7, y) * 0.42 + vec3(0.8, 1.0, 1.0) * pow(y, 5.0) * 0.7; }
	ALBEDO = c + (h(SCREEN_UV * 900.0) - 0.5) / 180.0; // 加一點雜訊，漸層不會出現色帶
}
