shader_type spatial;
render_mode unshaded, fog_disabled, shadows_disabled, depth_prepass_alpha;
uniform vec3 low : source_color;
uniform vec3 high : source_color;
uniform float alpha = 1.0;
void fragment() {
	vec3 n = (INV_VIEW_MATRIX * vec4(NORMAL, 0.0)).xyz; float l = clamp(dot(n, vec3(0.45, 0.8, 0.3)) * 0.6 + 0.45, 0.0, 1.0), rim = pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 2.0);
	ALBEDO = mix(low, high, l) * mix(0.82, 1.0, UV2.y) + high * rim * 0.12; ALPHA = alpha;
}
