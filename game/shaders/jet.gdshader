// 排氣管噴出的火焰：一圈圈的亮環往後跑
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, cull_disabled, shadows_disabled, fog_disabled;
uniform float power = 0.0;
uniform vec3 color : source_color = vec3(1.0, 0.45, 0.1);
float h(vec2 p) { return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.5); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
varying float y;
void vertex() { y = 0.5 - VERTEX.y; VERTEX.xz *= 0.85 + 0.15 * sin(TIME * 47.0 + y * 9.0); VERTEX.y = 0.5 - y * power * (0.9 + 0.12 * sin(TIME * 61.0)); }
void fragment() {
	float f = pow(clamp(abs(dot(NORMAL, VIEW)), 0.0, 1.0), 1.3), n = n2(vec2(UV.x * 10.0, y * 5.0 - TIME * 16.0)), ring = 0.75 + 0.25 * sin(y * 30.0 - TIME * 40.0), a = f * smoothstep(1.0, 0.25, y + (n - 0.5) * 0.55) * ring;
	ALBEDO = mix(color * 1.3, mix(vec3(1.5, 1.2, 0.7), vec3(0.5, 0.75, 1.6), smoothstep(0.3, 0.0, y)), smoothstep(0.75, 0.0, y)) * a * step(0.02, power); ALPHA = 1.0;
}
