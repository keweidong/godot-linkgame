extends Control

const CANVAS := Rect2(0, 0, 2560, 1920)
const BROWN := Color("#935300")
const BLUE := Color("#0084bf")
const INK := Color("#494438")
const RoundedTexture := preload("res://game/rounded_texture.gdshader")
const TILE_LAYOUTS := {
	3: [940.0, 369.0, 454.857, 429.271, 30.0, 30.0, 65],
	4: [920.0, 350.0, 348.866, 329.243, 23.01, 23.01, 60],
	5: [913.0, 343.0, 280.98, 265.174, 18.532, 18.532, 60],
	6: [916.0, 346.0, 232.633, 219.547, 15.343, 15.343, 60],
	7: [926.0, 324.0, 198.789, 187.607, 13.111, 20.0, 51],
}

var layout: Control
var modal: Control
var effects: Control
var board_area := Rect2()
var cell_rects: Array[Rect2] = []
var cell_panels: Array[Panel] = []
var target_panels: Array[Panel] = []
var target_words: Array[Label] = []
var target_meanings: Array[Label] = []
var time_label: Label
var progress_label: Label
var difficulty_label: Label
var hint_label: Label
var hint_button: Button
var sound_button: Button
var progress_fill: Control
var toast_layer: Control
var fonts: Dictionary
var textures: Dictionary


func prepare_type() -> void:
	var face := SystemFont.new()
	face.font_names = PackedStringArray(["Microsoft YaHei", "Noto Sans CJK SC", "Arial"])
	var original := load("res://assets/fonts/AlimamaFangYuanTi.ttf") as Font if ResourceLoader.exists("res://assets/fonts/AlimamaFangYuanTi.ttf") else face
	for weight in [500, 600, 700]:
		var font := FontVariation.new()
		font.base_font = original
		font.variation_opentype = { "wght": weight }
		fonts[weight] = font


func draw_home(start: Callable, toggle: Callable, select_mode: Callable, energy: int, sound: bool) -> void:
	_reset_layout("Home")
	art(layout, "home_meadow.png", CANVAS)
	art(layout, "home_duck_body.png", Rect2(36, 570.7, 478.135, 738.297))
	art(layout, "home_case.png", Rect2(290, 24, 2057, 1653))
	art(layout, "home_basket.png", Rect2(0, 1405, 462, 469))
	art(layout, "home_flowers.png", Rect2(1353, 1599, 1217, 333))
	art(layout, "home_strawberries.png", Rect2(389, 1669, 315, 242))
	art(layout, "home_grass.png", Rect2(-7, 1701, 521, 227))
	art(layout, "home_duck_front.png", Rect2(36, 570, 478.135, 738.297))
	art(layout, "home_shelf_shadow.svg", Rect2(446.6, 1149.5, 1826.1, 174.9))
	art(layout, "home_card_single.png", Rect2(497, 598, 594, 724))
	art(layout, "home_card_local.png", Rect2(1085, 612, 561, 702))
	art(layout, "home_card_online.png", Rect2(1660, 587, 548, 729))
	var captions := ["单人", "本地双人PK", "在线双人PK"]
	for i in 3:
		var caption := Rect2([567, 1139, 1707][i], 1121 if i == 0 else 1117, 454, 139)
		rounded_art(layout, "home_card_caption.png", caption, 69.5)
		label(layout, captions[i], caption, 64, Color("#491e02"))
		click_area(layout, Rect2([497, 1076, 1640][i], 598, 588, 692), captions[i], select_mode.bind(i))

	art(layout, "home_mode_title.svg", Rect2(770, 352.5, 1021, 328), 0.12)
	art(layout, "home_title.png", Rect2(806, 141, 958.5, 471), 0.5)
	var start_rect := Rect2(972, 1416, 616, 199)
	panel(layout, start_rect.grow(-6), Color("#dfa544"), 100, Color.TRANSPARENT, 0, Color("#b774148a"), 18)
	var start_art := rounded_art(layout, "home_start.png", start_rect, 99.5)
	click_area(layout, start_rect, "开始挑战", start, start_art)
	badge(layout, Rect2(62, 61, 242, 94), str(energy))
	panel(layout, Rect2(2284, 61, 215, 94), Color("#fff5d9"), 46, Color("#ffd471"), 4)
	sound_button = click_area(layout, Rect2(2284, 61, 215, 94), "声音", toggle)
	sound_button.add_theme_color_override("font_color", BROWN)
	sound_button.add_theme_color_override("font_hover_color", BROWN)
	sound_button.add_theme_color_override("font_pressed_color", BROWN)
	sound_button.add_theme_color_override("font_focus_color", BROWN)
	sound_button.add_theme_font_override("font", fonts[700])
	sound_button.add_theme_font_size_override("font_size", 36)
	update_sound(sound)


func update_sound(sound: bool) -> void:
	if is_instance_valid(sound_button):
		sound_button.text = "声音开" if sound else "声音关"


func draw_board(board: Dictionary, leave: Callable, hint: Callable, painter: Callable) -> void:
	_reset_layout("Challenge")
	_draw_sky(layout, true)
	art(layout, "board_target_shadow.svg", Rect2(40, 1756, 864, 122))
	# The design crops this source slightly inside the rounded panel.
	rounded_art(layout, "board_target_panel.png", Rect2(108, 251, 719, 1582), 130.0, Rect2(0.0125, 0.0, 0.979, 1.0))
	art(layout, "board_letter_shadow.svg", Rect2(799, 1756, 1748, 122))
	art(layout, "board_letter_panel.png", Rect2(843, 251, 1622, 1582))
	panel(layout, Rect2(876, 285, 1555, 1515), Color("#cc690054"), 109)
	_back_button(layout, "返回", leave)
	difficulty_label = label(layout, "", Rect2(214, 59, 167, 135), 38, BLUE)

	panel(layout, Rect2(381, 71, 1145, 111), Color("#efc78f"), 57, Color("#fce594"), 16, Color("#87603c70"), 8)
	var progress := Rect2(400, 90, 1107, 73)
	rounded_art(layout, "progress_purple.png", progress, 36.5).modulate = Color("#ded1f3")
	rounded_art(layout, "progress_stripes.svg", progress, 36.5).modulate.a = 0.63
	progress_fill = layer(layout, "ProgressFill")
	progress_fill.position = progress.position
	progress_fill.size = Vector2(0, progress.size.y)
	progress_fill.clip_contents = true
	rounded_art(progress_fill, "progress_purple.png", Rect2(Vector2.ZERO, progress.size), 36.5)
	rounded_art(progress_fill, "progress_stripes.svg", Rect2(Vector2.ZERO, progress.size), 36.5)
	progress_label = label(layout, "", Rect2(1537, 94, 165, 66), 50, BLUE)

	gradient(layout, Rect2(1980, 80, 235, 94), Color("#45c5ff"), Color("#98dfff00"), false)
	art(layout, "board_clock.png", Rect2(1927, 48, 133.44, 133.44), -6.17)
	time_label = label(layout, "", Rect2(2041, 91, 155, 68), 50, BLUE)
	gradient(layout, Rect2(2275, 78, 227, 94), Color("#45c5ff"), Color("#98dfff00"), false)
	var bulb := art(layout, "board_hint.png", Rect2(2235, 53, 130, 130))
	art(layout, "board_badge.svg", Rect2(2314, 50, 60, 61))
	hint_label = label(layout, "", Rect2(2316, 51, 54, 55), 36, Color.WHITE)
	label(layout, "提示", Rect2(2365, 89, 113, 68), 47, BLUE)
	hint_button = click_area(layout, Rect2(2224, 46, 286, 140), "提示", hint, bulb)

	target_panels.clear()
	target_words.clear()
	target_meanings.clear()
	for i in board.words.size():
		var row := Rect2(175, 329 + i * 242.6, 582, 215)
		var tile := panel(layout, row, Color("#ffd7a3"), 65, Color("#ffc778"), 4)
		var word: String = board.words[i][0]
		var word_size := fit_font(word, 80, 532)
		target_panels.append(tile)
		target_words.append(label(tile, word, Rect2(20, 29, 542, 104), word_size, BROWN))
		target_meanings.append(label(tile, str(board.words[i][1]), Rect2(20, 130, 542, 58), 42, Color("#b39976"), 600))

	cell_rects.clear()
	cell_panels.clear()
	var side: int = board.side
	var geometry: Array = TILE_LAYOUTS[side]
	var tile_size := Vector2(geometry[2], geometry[3])
	var tile_start := Vector2(geometry[0], geometry[1])
	var step := tile_size + Vector2(geometry[4], geometry[5])
	board_area = Rect2(tile_start, tile_size + (side - 1) * step).grow(14)
	for i in board.letters.size():
		@warning_ignore("integer_division")
		var rect := Rect2(tile_start + Vector2(i % side, i / side) * step, tile_size)
		var tile := panel(layout, rect, Color("#fff9f0"), geometry[6], Color("#ffd497b5"), 3, Color("#b3610159"), 10)
		var letter: String = board.letters[i]
		var glyph_size := tile_size.y * 0.978
		var glyph_rect := Rect2((tile_size - Vector2.ONE * glyph_size) * 0.5, Vector2.ONE * glyph_size)
		var letter_case := "lower" if letter == letter.to_lower() else "upper"
		art(tile, "letters/%s-%s.png" % [letter_case, letter.to_lower()], glyph_rect)
		cell_rects.append(rect)
		cell_panels.append(tile)
	effects = layer(layout, "PathAndFeedback")
	effects.draw.connect(painter)


func apply_cell_state(index: int, state: String) -> void:
	var tile := cell_panels[index]
	if tile.get_meta("visual_state", "") == state:
		return
	tile.set_meta("visual_state", state)
	var new_style := tile.get_theme_stylebox("panel").duplicate() as StyleBoxFlat
	new_style.bg_color = Color("#fff9f0")
	match state:
		"active":
			new_style.border_color = Color("#25c3fa")
			new_style.set_border_width_all(12)
		"wrong":
			new_style.bg_color = Color("#ffd9d2")
			new_style.border_color = Color("#f96557")
			new_style.set_border_width_all(18)
		"correct":
			new_style.bg_color = Color("#e4ffc4")
			new_style.border_color = Color("#76f47e")
			new_style.set_border_width_all(18)
		"cursor":
			new_style.border_color = Color("#8870e5")
			new_style.set_border_width_all(7)
		_:
			new_style.border_color = Color("#ffd497b5")
			new_style.set_border_width_all(3)
	tile.add_theme_stylebox_override("panel", new_style)


func apply_target_state(index: int, complete: bool, previewing: bool) -> void:
	var target := target_panels[index]
	var state := int(complete) + 2 * int(previewing)
	if target.get_meta("visual_state", -1) == state:
		return
	target.set_meta("visual_state", state)
	var style := target.get_theme_stylebox("panel").duplicate() as StyleBoxFlat
	style.bg_color = Color("#b5f3b5") if complete else Color("#ffd7a3")
	style.border_color = Color("#a2dca6") if complete else Color("#ffc778")
	if previewing:
		style.border_color = Color("#43c4fa")
		style.set_border_width_all(8)
	else:
		style.set_border_width_all(4)
	target.add_theme_stylebox_override("panel", style)
	target_words[index].add_theme_color_override("font_color", Color("#76b76e") if complete else BROWN)
	target_meanings[index].text = target_meanings[index].get_meta("meaning", target_meanings[index].text)
	target_meanings[index].set_meta("meaning", target_meanings[index].text)
	if complete:
		target_meanings[index].text += "  ·  已找到"
	target_meanings[index].add_theme_color_override("font_color", Color("#7fbd77") if complete else Color("#b39976"))


func draw_combo(parent: Control, count: int) -> Control:
	var banner := layer(parent, "Combo")
	art(banner, "combo.png", Rect2(1124, 850, 925.18, 324.47), -8.42)
	var digits := str(count)
	var x := 1588.0 - 65.0 * (digits.length() + 1)
	art(banner, "combo/times.png", Rect2(x, 1190, 126, 124), -8.42)
	for digit in digits:
		x += 128.0
		art(banner, "combo/%s.png" % digit, Rect2(x, 1134, 129, 166), -8.42)
	return banner


func draw_exit(resume: Callable, quit_challenge: Callable, motion: bool) -> void:
	_open_modal("ExitConfirmation", motion)
	art(modal, "dialog_panel.png", Rect2(722, 671, 1130, 578))
	label(modal, "要退出单词连连看吗？", Rect2(895, 785, 770, 87), 50, INK)
	label(modal, "退出再回来，要消耗闪电值哦", Rect2(855, 875, 850, 76), 50, Color("#837b6c"), 500)
	action(modal, Rect2(823, 1019, 435, 134), "dialog_neutral.png", "继续挑战", resume, BROWN).grab_focus()
	action(modal, Rect2(1313, 1019, 435, 132), "dialog_primary.png", "退出", quit_challenge)


func draw_failure(done: int, total: int, energy: int, retry: Callable, home: Callable, motion: bool) -> void:
	_open_modal("Failure", motion)
	badge(modal, Rect2(2055, 59, 290, 85), str(energy))
	art(modal, "dialog_panel.png", Rect2(704, 715, 1152, 598))
	art(modal, "fail_title.png", Rect2(953, 510, 641, 387))
	label(modal, "已完成%d/%d个单词" % [done, total], Rect2(830, 924, 900, 88), 50, INK)
	action(modal, Rect2(817, 1072, 435, 134), "dialog_neutral.png", "返回首页", home, BROWN)
	action(modal, Rect2(1307, 1072, 435, 132), "dialog_primary.png", "重新挑战", retry, Color.WHITE, true).grab_focus()


func draw_success(done: int, left: String, combo: int, retry: Callable, home: Callable, motion: bool) -> void:
	_reset_layout("Success")
	_draw_sky(layout, false)
	var decorations: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://data/victory_art.json"))
	var candy := _draw_decoration("Candy", decorations.candy)
	var fireworks := _draw_decoration("Fireworks", decorations.firework)
	if motion:
		candy.modulate.a = 0
		fireworks.modulate.a = 0
		var reveal := create_tween().set_parallel()
		reveal.tween_property(candy, "modulate:a", 1.0, 0.5)
		reveal.tween_property(fireworks, "modulate:a", 1.0, 0.8)
	_back_button(layout, "返回首页", home)
	art(layout, "win_shadow.svg", Rect2(517, 1694, 1503, 75))
	art(layout, "win_panel.png", Rect2(528, 607, 1479, 1125))
	art(layout, "win_title.png", Rect2(680, 321, 1175, 611), 2.58)
	art(layout, "win_spark_big.svg", Rect2(660, 283, 356, 356))
	art(layout, "win_spark_top.svg", Rect2(1362, 209, 199, 196))
	art(layout, "win_spark_right.svg", Rect2(1746, 605, 132, 131))
	art(layout, "win_spark_left.svg", Rect2(881, 275, 132, 130))
	label(layout, "已完成%d个单词" % done, Rect2(630, 930, 1274, 86), 50, INK)
	var stats := ["完成单词", "剩余时间", "最高连击"]
	var numbers := [str(done), left, "×%d" % combo]
	for i in 3:
		var card := panel(layout, Rect2(612 + 446.26 * i, 1090, 418.65, 395.1), Color("#ffd7a3"), 65, Color("#ffc778"), 4)
		label(card, stats[i], Rect2(0, 30, 418.65, 90), 50, BROWN)
		label(card, numbers[i], Rect2(0, 130, 418.65, 210), 128, BROWN)
	action(layout, Rect2(805, 1517, 435, 130), "dialog_neutral.png", "返回首页", home, BROWN)
	action(layout, Rect2(1295, 1517, 435, 130), "win_retry.png", "再来一次", retry, Color.WHITE, true).grab_focus()


func _draw_decoration(node_name: String, pieces: Array) -> Control:
	var group := layer(layout, node_name)
	for piece in pieces:
		var bounds := Rect2(piece[1], piece[2], piece[3], piece[4])
		var element := art(group, piece[0], bounds, piece[5])
		element.modulate.a = piece[6]
		element.flip_v = piece[7]
	return group


func _back_button(parent: Control, title: String, handler: Callable) -> void:
	art(parent, "board_arrow.svg", Rect2(67.6, 76, 119.3, 106.5))
	panel(parent, Rect2(75.5, 99.25, 13.125, 14), Color.BLACK, 8, Color("#ffe55b"), 4)
	panel(parent, Rect2(93.9, 97.5, 13.125, 14), Color.BLACK, 8, Color("#ffe55b"), 4)
	click_area(parent, Rect2(48, 46, 160, 160), title, handler)


func draw_loading() -> void:
	_reset_layout("Loading")
	art(layout, "loading_sky.png", CANVAS)
	art(layout, "loading_characters.png", CANVAS)
	art(layout, "loading_title.png", Rect2(164, 261, 1188, 459), -1.77)
	panel(layout, Rect2(0, 1740, 2560, 180), Color("#00000099"), 0)
	panel(layout, Rect2(0, 1740, 2560, 30), Color("#00000066"), 0)
	label(layout, "等等我，马上就好啦", Rect2(0, 1789, 2560, 111), 50, Color.WHITE, 600)
	var fill := art(layout, "loading_fill.svg", Rect2(0, 1740, 1097, 30))
	var pointer := art(layout, "loading_badge.svg", Rect2(873, 1689, 287, 126))
	var grow := create_tween().set_parallel().set_trans(Tween.TRANS_CUBIC)
	grow.tween_property(fill, "size:x", 2560.0, 0.52)
	grow.tween_property(pointer, "position:x", 2250.0, 0.52)


func show_toast(message: String) -> void:
	if is_instance_valid(toast_layer):
		toast_layer.queue_free()
	toast_layer = layer(self, "Toast")
	var bubble := panel(toast_layer, Rect2(680, 198, 1200, 118), Color("#34274be9"), 60)
	label(bubble, message, Rect2(25, 0, 1150, 118), 44, Color.WHITE)
	var fading := create_tween().bind_node(toast_layer)
	fading.tween_interval(1.35)
	fading.tween_property(toast_layer, "modulate:a", 0.0, 0.22)
	fading.tween_callback(toast_layer.queue_free)


func close_modal() -> void:
	if is_instance_valid(modal):
		modal.queue_free()
		modal = null


func _open_modal(node_name: String, motion: bool) -> void:
	close_modal()
	if is_instance_valid(toast_layer):
		toast_layer.queue_free()
	modal = layer(self, node_name)
	modal.mouse_filter = Control.MOUSE_FILTER_STOP
	panel(modal, CANVAS, Color("#00000099"), 0)
	if motion:
		modal.modulate.a = 0.0
		create_tween().bind_node(modal).tween_property(modal, "modulate:a", 1.0, 0.2)


func _reset_layout(node_name: String) -> void:
	close_modal()
	if is_instance_valid(layout):
		remove_child(layout)
		layout.queue_free()
	if is_instance_valid(toast_layer):
		toast_layer.queue_free()
	layout = layer(self, node_name)
	layout.clip_contents = true


func _draw_sky(parent: Control, soft: bool) -> void:
	art(parent, "board_sky.png", CANVAS)
	if soft:
		gradient(parent, Rect2(0, 0, 2560, 1499), Color("#b8f0ff"), Color("#c9e1ff00"), true)


func gradient(parent: Control, bounds: Rect2, first: Color, last: Color, vertical: bool) -> void:
	var colors := Gradient.new()
	colors.colors = PackedColorArray([first, last])
	var fill := GradientTexture2D.new()
	fill.gradient = colors
	fill.fill_to = Vector2.DOWN if vertical else Vector2.RIGHT
	var node := TextureRect.new()
	node.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	node.texture = fill
	place(parent, node, bounds)


func fit_font(value: String, preferred: int, width: float) -> int:
	var font: Font = fonts[700]
	var measured := font.get_string_size(value, HORIZONTAL_ALIGNMENT_LEFT, -1, preferred).x
	return maxi(13, floori(preferred * minf(1.0, width / maxf(1.0, measured))))


func texture(file_name: String) -> Texture2D:
	if not textures.has(file_name):
		textures[file_name] = load("res://assets/figma/" + file_name)
	return textures[file_name]


func art(parent: Control, file_name: String, bounds: Rect2, rotation_degrees_value := 0.0) -> TextureRect:
	var image := TextureRect.new()
	image.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	image.texture = texture(file_name)
	place(parent, image, bounds)
	image.pivot_offset = bounds.size * 0.5
	image.rotation_degrees = rotation_degrees_value
	return image


func rounded_art(parent: Control, file_name: String, bounds: Rect2, radius: float, source := Rect2(0, 0, 1, 1)) -> TextureRect:
	var image := art(parent, file_name, bounds)
	var clip := ShaderMaterial.new()
	clip.shader = RoundedTexture
	clip.set_shader_parameter("rect_size", bounds.size)
	clip.set_shader_parameter("radius", radius)
	clip.set_shader_parameter("source_origin", source.position)
	clip.set_shader_parameter("source_scale", source.size)
	image.material = clip
	return image


func panel(parent: Control, bounds: Rect2, color: Color, radius: int, border := Color.TRANSPARENT, border_width := 0, shadow := Color.TRANSPARENT, shadow_size := 0) -> Panel:
	var node := Panel.new()
	var style := StyleBoxFlat.new()
	style.bg_color = color
	style.set_corner_radius_all(radius)
	style.border_color = border
	style.set_border_width_all(border_width)
	style.shadow_color = shadow
	style.shadow_size = shadow_size
	style.shadow_offset = Vector2(0, shadow_size * 0.65)
	node.add_theme_stylebox_override("panel", style)
	place(parent, node, bounds)
	return node


func label(parent: Control, value: String, bounds: Rect2, font_size: int, color: Color, weight := 700) -> Label:
	var caption := Label.new()
	caption.text = value
	caption.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	caption.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	caption.add_theme_font_override("font", fonts[weight])
	caption.add_theme_font_size_override("font_size", font_size)
	caption.add_theme_color_override("font_color", color)
	place(parent, caption, bounds)
	return caption


func badge(parent: Control, bounds: Rect2, title: String) -> void:
	panel(parent, bounds, Color("#fff4d8"), 48, Color("#f7cf67"), 4, Color("#8a55163d"), 8)
	art(parent, "lightning.svg", Rect2(bounds.position + Vector2(20, 14), Vector2(48, 64)))
	label(parent, title, Rect2(bounds.position + Vector2(65, 0), bounds.size - Vector2(73, 0)), 50, BROWN)


func action(parent: Control, bounds: Rect2, image: String, title: String, handler: Callable, color := Color.WHITE, costs_energy := false) -> Button:
	panel(parent, bounds.grow(-7), Color("#e4b77e"), 46, Color.TRANSPARENT, 0, Color("#af5d006b"), 18)
	var image_node := rounded_art(parent, image, bounds, 46)
	if costs_energy:
		label(parent, title, Rect2(bounds.position + Vector2(36, 0), Vector2(219, bounds.size.y)), 50, color)
		art(parent, "lightning.svg", Rect2(bounds.position + Vector2(270, 34), Vector2(45, 60)))
		label(parent, "50", Rect2(bounds.position + Vector2(308, 0), Vector2(98, bounds.size.y)), 46, color)
	else:
		label(parent, title, bounds, 50, color)
	return click_area(parent, bounds, title, handler, image_node)


func click_area(parent: Control, bounds: Rect2, title: String, handler: Callable, image_node: TextureRect = null) -> Button:
	var button := Button.new()
	button.name = title
	button.tooltip_text = title
	button.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	button.flat = true
	var empty := StyleBoxEmpty.new()
	for state in ["normal", "hover", "pressed", "disabled"]:
		button.add_theme_stylebox_override(state, empty)
	var focus_ring := StyleBoxFlat.new()
	focus_ring.draw_center = false
	focus_ring.border_color = Color("#ffffffa0")
	focus_ring.set_border_width_all(4)
	focus_ring.set_corner_radius_all(roundi(minf(bounds.size.y * 0.33, 80.0)))
	button.add_theme_stylebox_override("focus", focus_ring)
	place(parent, button, bounds)
	button.mouse_filter = Control.MOUSE_FILTER_STOP
	button.pressed.connect(handler)
	if image_node != null:
		button.mouse_entered.connect(func(): image_node.modulate = Color(1.10, 1.08, 1.04))
		button.mouse_exited.connect(func(): image_node.modulate = Color.WHITE)
		button.button_down.connect(func(): image_node.scale = Vector2.ONE * 0.97)
		button.button_up.connect(func(): image_node.scale = Vector2.ONE)
	return button


func layer(parent: Control, node_name: String) -> Control:
	var node := Control.new()
	node.name = node_name
	place(parent, node, CANVAS)
	return node


func place(parent: Control, node: Control, bounds: Rect2) -> void:
	node.mouse_filter = Control.MOUSE_FILTER_IGNORE
	parent.add_child(node)
	node.position = bounds.position
	node.size = bounds.size
