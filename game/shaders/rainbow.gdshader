shader_type spatial;
render_mode unshaded, cull_disabled, fog_disabled, depth_draw_never, shadows_disabled;
void fragment() { float r = length((UV - vec2(0.5, 1.0)) * vec2(2.0, 1.0)), k = (r - 0.78) / 0.2; vec3 c = clamp(abs(fract(vec3(0.0, 0.667, 0.333) + (1.0 - k) * 0.78) * 6.0 - 3.0) - 1.0, 0.0, 1.0); ALBEDO = mix(vec3(1.0), c, 0.8); ALPHA = smoothstep(0.0, 0.18, k) * smoothstep(1.0, 0.82, k) * 0.42 * smoothstep(1.0, 0.85, UV.y); }
