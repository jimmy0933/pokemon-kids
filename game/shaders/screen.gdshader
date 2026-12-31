// 暗角與衝刺速度線
shader_type canvas_item;
uniform float rush = 0.0;
float h(float n) { return fract(sin(n * 91.7) * 4375.5); }
void fragment() {
	vec2 p = UV - vec2(0.5, 0.56); float r = length(p), k = floor(atan(p.x, p.y) * 22.0), ln = step(0.72, h(k + floor(TIME * 16.0))) * smoothstep(0.3 + 0.2 * h(k), 0.75, r) * rush * 0.4, v = smoothstep(0.4, 0.9, r) * 0.22;
	COLOR = vec4(mix(vec3(0.08, 0.05, 0.16), vec3(1.0), ln / max(ln + v, 0.001)), clamp(ln + v, 0.0, 1.0));
}
