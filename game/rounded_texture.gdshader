shader_type canvas_item;

uniform vec2 rect_size;
uniform float radius;
uniform vec2 source_origin = vec2(0.0);
uniform vec2 source_scale = vec2(1.0);
varying vec2 mask_uv;

void vertex() {
	mask_uv = UV;
	UV = source_origin + UV * source_scale;
}

void fragment() {
	vec2 half_size = rect_size * 0.5;
	float corner = min(radius, min(half_size.x, half_size.y));
	vec2 point = abs((mask_uv - vec2(0.5)) * rect_size) - (half_size - vec2(corner));
	float edge = length(max(point, vec2(0.0))) + min(max(point.x, point.y), 0.0) - corner;
	COLOR.a *= 1.0 - smoothstep(-2.0, 0.0, edge);
}
