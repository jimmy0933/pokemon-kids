// 掃描的岩石、木頭、物品；積雪依朝上的程度
shader_type spatial;
#include "lit.gdshaderinc"
uniform sampler2D tex : source_color, filter_linear_mipmap_anisotropic;
uniform sampler2D nor : hint_normal, filter_linear_mipmap_anisotropic;
uniform vec3 tint : source_color = vec3(1.0);
uniform float gray = 0.0;
uniform float snow = 0.0;
uniform float rough = 0.85;
uniform float lamp = 0.0;
uniform float night = 0.0;
varying vec2 gw;
varying float shade;
varying float top;
void vertex() { gw = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xz; shade = INSTANCE_CUSTOM.r; top = VERTEX.y; }
void fragment() {
	vec3 c = texture(tex, UV).rgb; c = mix(c, vec3(dot(c, vec3(0.3, 0.6, 0.1))), gray) * tint * shade; NORMAL_MAP = texture(nor, UV).rgb; NORMAL_MAP_DEPTH = 1.3;
	float up = (INV_VIEW_MATRIX * vec4(NORMAL, 0.0)).y, s = snow * smoothstep(0.35, 0.62, up + (c.g - 0.25) * 0.6); c = mix(c, vec3(0.86, 0.9, 0.96), s);
	ALBEDO = c * cloud(gw, TIME); ROUGHNESS = mix(rough, 0.7, s); SPECULAR = 0.4; AO = mix(0.2, 1.0, COLOR.r); AO_LIGHT_AFFECT = 0.3;
	float l = lamp * smoothstep(5.9, 6.1, top) * smoothstep(7.1, 6.9, top); EMISSION = vec3(1.0, 0.62, 0.26) * l * mix(0.4, 3.2, night);
}
