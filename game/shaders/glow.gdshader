shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_never, shadows_disabled;
uniform vec3 color : source_color;
void fragment() { ALBEDO = color * 1.35; ALPHA = 0.78; }
