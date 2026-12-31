// 天光：上方偏天空色、下方偏地面色，再乘上事先算好的環境遮蔽
global uniform vec4 hemi_sky : source_color;
global uniform vec4 hemi_ground : source_color;
global uniform float hemi_power;
global uniform float cloud_shade;
vec3 to_linear(vec3 c) { return mix(pow((c + 0.055) / 1.055, vec3(2.4)), c / 12.92, lessThan(c, vec3(0.04045))); }
vec3 hemi(vec3 n_view, mat4 inv_view) { float y = (inv_view * vec4(n_view, 0.0)).y; return mix(hemi_ground.rgb, hemi_sky.rgb, y * 0.5 + 0.5) * hemi_power; }
float cloud(vec2 p, float t) { vec2 c = p * 0.021 + vec2(t * 0.05, t * 0.03); return 1.0 - smoothstep(0.25, 0.65, sin(c.x + sin(c.y * 1.7)) * sin(c.y * 1.3 + sin(c.x * 1.2))) * cloud_shade; }
