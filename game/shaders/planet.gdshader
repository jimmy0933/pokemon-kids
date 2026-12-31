shader_type spatial;
render_mode unshaded, fog_disabled, shadows_disabled;
void fragment() { vec3 n = (INV_VIEW_MATRIX * vec4(NORMAL, 0.0)).xyz, c = pow(COLOR.rgb, vec3(2.2)); float l = smoothstep(-0.5, 0.8, dot(n, normalize(vec3(0.5, 0.7, 0.4)))), rim = pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 2.5); ALBEDO = c * mix(vec3(0.28, 0.22, 0.5), vec3(1.05), l) + vec3(0.4, 0.35, 0.8) * rim * 0.5; }
