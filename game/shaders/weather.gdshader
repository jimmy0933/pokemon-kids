shader_type spatial;
render_mode unshaded, depth_draw_never, cull_disabled, shadows_disabled, fog_disabled;
uniform vec3 color : source_color;
uniform float size = 0.4;
uniform float fall = 1.0;
void vertex() {
	vec3 b = vec3(60.0, 34.0, 60.0), cam = CAMERA_POSITION_WORLD; float r = INSTANCE_CUSTOM.w, t = TIME;
	vec3 p = INSTANCE_CUSTOM.xyz * b + vec3(sin(t + r * 20.0) * 1.5 + t * 1.2, -t * fall * (0.7 + r * 0.6), cos(t * 0.8 + r * 30.0)); p = mod(p - cam + b * 0.5, b) - b * 0.5;
	float near = smoothstep(3.5, 9.0, length(p)); // 太靠近鏡頭的不畫，避免擋路
	p += cam + (INV_VIEW_MATRIX[0].xyz * VERTEX.x + INV_VIEW_MATRIX[1].xyz * VERTEX.y) * size * (0.6 + r) * near; POSITION = PROJECTION_MATRIX * VIEW_MATRIX * vec4(p, 1.0);
}
void fragment() { ALBEDO = color; ALPHA = smoothstep(0.5, 0.2, length(UV - 0.5)) * 0.8; }
