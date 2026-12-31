shader_type spatial;
render_mode unshaded, cull_front, shadows_disabled;
uniform vec3 ink : source_color = vec3(0.165, 0.13, 0.25);
void vertex() { VERTEX += NORMAL * 0.024; }
void fragment() { ALBEDO = ink; }
