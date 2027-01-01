// 路緣石：上漆的水泥
shader_type spatial;
#include "lit.gdshaderinc"
uniform sampler2D det : filter_linear_mipmap_anisotropic, repeat_enable;
uniform vec3 a : source_color;
uniform vec3 b : source_color;
varying vec3 wp;
varying vec3 on;
void vertex() { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; on = NORMAL; }
void fragment() {
	float f = fract(UV.y), w = fwidth(UV.y) * 1.2, k = smoothstep(0.5 - w, 0.5 + w, f) * (1.0 - smoothstep(1.0 - w, 1.0, f)), g = smoothstep(0.012 + w, 0.004, abs(fract(UV.y * 2.0 + 0.5) - 0.5)); vec3 n = normalize(on); vec4 d = tri_detail(det, wp * 0.6, n, tri_weight(n)); vec3 c = mix(a, b, k); c = mix(c, vec3(0.3, 0.29, 0.27), smoothstep(0.42, 0.3, d.w) * 0.75) * pow(d.w * 2.0, 0.7) * mix(1.0, 0.35, g);
	NORMAL = normalize(NORMAL + (VIEW_MATRIX * vec4(d.xyz, 0.0)).xyz * 0.5); ALBEDO = c * 0.8 * cloud(wp.xz, TIME); ROUGHNESS = 0.55 + (0.5 - d.w) * 0.6; AO = mix(0.3, 1.0, smoothstep(0.0, 0.2, UV.x) * smoothstep(1.0, 0.85, UV.x));
}
