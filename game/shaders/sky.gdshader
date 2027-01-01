// 實拍天空，地平線融進霧色；夜晚加月亮
shader_type spatial;
render_mode unshaded, cull_front, fog_disabled, depth_draw_never, shadows_disabled;
uniform sampler2D pano : source_color, filter_linear, repeat_enable;
uniform vec3 tint : source_color = vec3(1.0);
uniform vec3 haze : source_color = vec3(0.6);
uniform float gain = 1.0;
uniform float night = 0.0;
varying vec3 dir;
void vertex() { dir = VERTEX; }
float h(vec2 p) { return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.5); }
void fragment() {
	vec3 n = normalize(dir); vec2 uv = vec2(atan(n.x, -n.z) / TAU + 0.5, acos(clamp(n.y, -1.0, 1.0)) / PI); vec3 c = textureLod(pano, uv, 0.0).rgb * tint * gain;
	if (night > 0.0) { vec2 q = vec2(uv.x * 300.0, n.y * 90.0); c += step(0.975, h(floor(q))) * smoothstep(0.32, 0.0, length(fract(q) - 0.5)) * smoothstep(0.15, 0.5, n.y) * 0.9; vec3 m = normalize(vec3(-0.35, 0.5, -0.7)); float md = dot(n, m); float cr = sin(n.x * 90.0) * sin(n.y * 70.0 + 1.0) * 0.06 + sin(n.x * 47.0 + n.y * 60.0) * 0.08; c += smoothstep(0.9982, 0.9985, md) * (vec3(1.5, 1.42, 1.2) * (1.0 - abs(cr) * 2.5)) + pow(max(md, 0.0), 220.0) * vec3(0.25, 0.26, 0.32); }
	c = mix(haze, c, smoothstep(-0.01, 0.16, n.y)); ALBEDO = c + (h(SCREEN_UV * 900.0) - 0.5) / 220.0;
}
