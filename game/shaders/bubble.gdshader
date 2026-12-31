shader_type spatial;
render_mode depth_draw_never, shadows_disabled;
uniform vec3 color : source_color;
uniform float solid = 0.2;
void fragment() { float r = pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 2.2); ALBEDO = color; ROUGHNESS = 0.05; EMISSION = color * (0.35 + r); ALPHA = clamp(solid + r * 0.8, 0.0, 1.0); }
