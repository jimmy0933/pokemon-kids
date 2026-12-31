shader_type spatial;
render_mode unshaded, depth_draw_never, cull_disabled, shadows_disabled, fog_disabled;
void vertex() { MODELVIEW_MATRIX = VIEW_MATRIX * mat4(INV_VIEW_MATRIX[0] * length(MODEL_MATRIX[0].xyz), INV_VIEW_MATRIX[1] * length(MODEL_MATRIX[0].xyz), INV_VIEW_MATRIX[2], MODEL_MATRIX[3]); }
void fragment() { float k = 1.0 - length(UV - 0.5) * 2.0; ALBEDO = COLOR.rgb + k * k * 0.4; ALPHA = COLOR.a * smoothstep(0.0, 0.75, k); }
