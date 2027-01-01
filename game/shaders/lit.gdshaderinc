// 共用：色彩轉換、雲影、三向投影的表面細節（貼圖紅綠是凹凸、藍是明暗）
global uniform float cloud_shade;
vec3 to_linear(vec3 c) { return mix(pow((c + 0.055) / 1.055, vec3(2.4)), c / 12.92, lessThan(c, vec3(0.04045))); }
float cloud(vec2 p, float t) { vec2 c = p * 0.021 + vec2(t * 0.05, t * 0.03); return 1.0 - smoothstep(0.25, 0.65, sin(c.x + sin(c.y * 1.7)) * sin(c.y * 1.3 + sin(c.x * 1.2))) * cloud_shade; }
vec3 tri_weight(vec3 n) { vec3 w = pow(abs(n), vec3(4.0)); return w / (w.x + w.y + w.z); }
// 回傳：法線偏移（物件座標）與明暗
vec4 tri_detail(sampler2D t, vec3 p, vec3 n, vec3 w) {
	vec3 a = texture(t, vec2(p.z, -p.y)).xyz, b = texture(t, p.xz).xyz, c = texture(t, vec2(p.x, -p.y)).xyz; vec2 na = a.xy * 2.0 - 1.0, nb = b.xy * 2.0 - 1.0, nc = c.xy * 2.0 - 1.0;
	return vec4(vec3(0.0, na.y, na.x) * w.x + vec3(nb.x, 0.0, -nb.y) * w.y + vec3(nc.x, nc.y, 0.0) * w.z, a.z * w.x + b.z * w.y + c.z * w.z);
}
