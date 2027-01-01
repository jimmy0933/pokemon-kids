// 樹、草、花：葉片會透光、隨風搖，遠處自動淡化避免閃爍
shader_type spatial;
render_mode cull_disabled, specular_schlick_ggx;
#include "lit.gdshaderinc"
uniform sampler2D tex : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform vec3 tint : source_color = vec3(1.0);
uniform vec3 bloom : source_color = vec3(1.0);
uniform float blossom = 0.0;
uniform float gain = 1.0;
uniform float sway = 0.0;
uniform float snow = 0.0;
uniform float small = 0.0;
varying vec3 vn;
varying vec2 gw;
varying float shade;
varying float leaf;
void vertex() {
	vec3 o = MODEL_MATRIX[3].xyz; float ph = o.x * 0.13 + o.z * 0.09, y = max(VERTEX.y, 0.0) * mix(1.0, COLOR.g, small); gw = o.xz; shade = INSTANCE_CUSTOM.r; leaf = COLOR.b;
	VERTEX.xz += vec2(sin(TIME * 1.6 + ph), cos(TIME * 1.25 + ph)) * sway * y + vec2(sin(TIME * 5.1 + VERTEX.y * 2.0 + COLOR.a * 6.3), cos(TIME * 4.3 + VERTEX.x * 2.0 + COLOR.a * 6.3)) * 0.035 * leaf * (1.0 - small);
	vn = (MODELVIEW_MATRIX * vec4(NORMAL, 0.0)).xyz;
}
void fragment() {
	vec4 t = texture(tex, UV); float lod = length(VERTEX); ALPHA = clamp(t.a * (1.0 + clamp(lod / 60.0, 0.0, 1.6)), 0.0, 1.0); ALPHA_SCISSOR_THRESHOLD = 0.5;
	vec3 c = t.rgb * tint * gain; float l = dot(c, vec3(0.3, 0.6, 0.1)); c = mix(c, bloom * (l * 3.4 + 0.04), blossom * leaf * smoothstep(0.15, 0.5, COLOR.a + COLOR.r * 0.4)); c *= mix(vec3(1.06, 1.0, 0.86), vec3(0.92, 1.0, 1.02), COLOR.a * leaf) * shade;
	NORMAL = normalize(vn); float up = (INV_VIEW_MATRIX * vec4(NORMAL, 0.0)).y, s = snow * smoothstep(0.3, 0.75, up * 0.6 + COLOR.r * 0.5 + (t.g - 0.2)) * mix(smoothstep(0.5, 0.8, up), 1.0, leaf); c = mix(c, vec3(0.84, 0.89, 0.96), s);
	ALBEDO = c * cloud(gw, TIME); ROUGHNESS = mix(0.9, 0.62, leaf); SPECULAR = mix(0.25, 0.2, leaf); AO = mix(0.12, 1.0, COLOR.r); AO_LIGHT_AFFECT = 0.7; BACKLIGHT = c * vec3(1.0, 1.05, 0.5) * leaf * 0.8;
}
