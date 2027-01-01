// 暗角、衝刺速度線與加速瞬間的閃光
shader_type canvas_item;
uniform float rush = 0.0;
uniform float flash = 0.0;
uniform vec3 tint : source_color = vec3(1.0, 0.8, 0.4);
float h(float n) { return fract(sin(n * 91.7) * 4375.5); }
void fragment() {
	vec2 p = UV - vec2(0.5, 0.46); p.x *= 0.72; float r = length(p), a = atan(p.x, p.y), ln = 0.0;
	for (int i = 0; i < 2; i++) { float q = a * (34.0 + float(i) * 23.0), k = floor(q), f = abs(fract(q) - 0.5) * 2.0, run = fract(h(k) + TIME * (1.6 + h(k + 5.0) * 1.8)); ln += step(0.6, h(k + 31.0 * float(i))) * smoothstep(1.0, 0.1, f) * smoothstep(0.16, 0.0, abs(r - 0.2 - run * 0.55)) * smoothstep(0.24, 0.5, r); }
	ln *= rush * 0.55; float v = smoothstep(0.4, 0.9, r) * 0.22, g = smoothstep(0.25, 0.75, r) * flash * 0.75; float s = ln + g;
	COLOR = vec4(mix(vec3(0.08, 0.05, 0.16), mix(vec3(1.0), tint, g / max(s, 0.001)), s / max(s + v, 0.001)), clamp(s + v, 0.0, 1.0));
}
