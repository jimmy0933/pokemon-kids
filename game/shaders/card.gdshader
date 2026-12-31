// 圓角漸層卡片
shader_type canvas_item;
uniform vec2 size = vec2(100.0);
uniform vec4 c1 : source_color; uniform vec4 c2 : source_color; uniform vec4 c3 : source_color; uniform vec4 c4 : source_color;
uniform float cut = 0.48;
uniform float radius = 24.0;
uniform float border = 4.0;
uniform vec4 ink : source_color = vec4(0.165, 0.13, 0.25, 1.0);
uniform float ring = 0.0;
void fragment() {
	vec2 p = UV * size, q = abs(p - size * 0.5) - size * 0.5 + radius + 5.0; float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius, w = fwidth(d); // 外圍留 5 給選取框
	vec4 c = UV.y < cut ? mix(c1, c2, UV.y / cut) : mix(c3, c4, (UV.y - cut) / (1.0 - cut)); c = mix(c, ink, smoothstep(-border - w, -border, d)); float a = 1.0 - smoothstep(-w, 0.0, d);
	float o = ring * (1.0 - smoothstep(4.0, 4.0 + w, d)); COLOR = mix(vec4(1.0, 0.79, 0.12, o), vec4(c.rgb, 1.0), a);
}
