extends "res://game/design.gd"

const Generator := preload("res://game/board_generator.gd")
const Sound := preload("res://game/sound.gd")
const CHALLENGE_SECONDS := 480.0
const CHALLENGE_PRICE := 50
const STARTING_HINTS := 20
const TRACE_STEP := 0.31

enum Screen { LOADING, HOME, CHALLENGE, EXIT, FAILURE, SUCCESS }

var sound := Sound.new()
var board_generator := Generator.new()
var vocabulary: Array
var screen := Screen.LOADING
var energy := 1024
var hints := STARTING_HINTS
var seconds := CHALLENGE_SECONDS
var tutorial_seen := false
var reduced_motion := false
var window_focused := true
var boards: Array[Dictionary]
var board: Dictionary
var level_index := 0
var total_words := 0
var finished_words := 0
var combo := 0
var best_combo := 0
var consecutive_errors := 0
var finished_targets := {}
var removed := {}
var selection := PackedInt32Array()
var dragging := false
var pressing_keyboard := false
var cursor_index := -1
var tutorial := false
var trace := PackedInt32Array()
var trace_target := -1
var trace_clock := 0.0
var feedback := ""
var feedback_route := PackedInt32Array()
var feedback_target := -1
var feedback_clock := 0.0
var feedback_duration := 0.0
var particles := PackedVector2Array()
var combo_art: Control
var compact_clock := -1


func _ready() -> void:
	prepare_type()
	add_child(sound)
	var source: Variant = JSON.parse_string(FileAccess.get_file_as_string("res://data/words.json"))
	if source is Array:
		vocabulary = source
	reduced_motion = "--reduced-motion" in OS.get_cmdline_user_args()
	if reduced_motion:
		_home()
	else:
		draw_loading()
		await get_tree().create_timer(0.56).timeout
		_home()


func _home() -> void:
	if screen != Screen.LOADING:
		sound.play("click")
	screen = Screen.HOME
	boards.clear()
	board.clear()
	_clear_selection()
	_reset_trace()
	draw_home(_start_challenge, _toggle_sound, _select_mode, energy, sound.enabled)


func _select_mode(mode: int) -> void:
	sound.play("click")
	if mode != 0:
		show_toast("当前开放单人挑战")


func _toggle_sound() -> void:
	sound.enable(not sound.enabled)
	update_sound(sound.enabled)


func _start_challenge() -> void:
	if energy < CHALLENGE_PRICE:
		show_toast("闪电值不足")
		return
	var generated := board_generator.generate(vocabulary)
	if generated.is_empty() or generated[0].is_empty():
		show_toast("当前可用单词不足，暂时无法开始挑战")
		return
	boards = generated
	total_words = 0
	for item in boards:
		if not item.is_empty():
			total_words += item.words.size()
	energy -= CHALLENGE_PRICE
	finished_words = 0
	seconds = CHALLENGE_SECONDS
	hints = STARTING_HINTS
	combo = 0
	best_combo = 0
	consecutive_errors = 0
	level_index = 0
	_open_board()
	sound.play("start")
	show_toast("消耗 50 点闪电值")
	if not tutorial_seen:
		tutorial = true
		_start_trace(0)


func _open_board() -> void:
	board = boards[level_index]
	screen = Screen.CHALLENGE
	finished_targets.clear()
	removed.clear()
	_clear_selection()
	_reset_trace()
	feedback = ""
	cursor_index = -1
	draw_board(board, _show_exit, _use_hint, _paint_effects)
	compact_clock = -1
	_update_header()


func _process(delta: float) -> void:
	if screen != Screen.CHALLENGE or not window_focused:
		return
	if not tutorial and finished_words < total_words:
		seconds = maxf(0.0, seconds - delta)
		if seconds <= 0.0:
			_show_failure()
			return
	_update_header()
	if not trace.is_empty():
		var last_step := _trace_visible_count()
		trace_clock += delta
		if trace_clock >= _trace_duration():
			_stop_preview()
		elif last_step != _trace_visible_count():
			_refresh_cells()
		effects.queue_redraw()
	if feedback != "":
		feedback_clock += delta
		_animate_feedback()
		if feedback_clock >= feedback_duration:
			_finish_feedback()


func _update_header() -> void:
	var second := ceili(seconds)
	if compact_clock != second:
		compact_clock = second
		time_label.text = _time_text(second)
		var clock_color := BLUE
		if second <= 30:
			clock_color = Color("#f54b56")
		elif second <= 60:
			clock_color = Color("#ed811a")
		time_label.add_theme_color_override("font_color", clock_color)
		if second <= 60 and not reduced_motion:
			time_label.pivot_offset = time_label.size * 0.5
			time_label.rotation_degrees = -7.0 if second <= 30 else 0.0
			time_label.scale = Vector2.ONE * 1.12
			var bounce := create_tween().bind_node(time_label).set_parallel().set_trans(Tween.TRANS_BACK)
			bounce.tween_property(time_label, "rotation_degrees", 0.0, 0.22)
			bounce.tween_property(time_label, "scale", Vector2.ONE, 0.28)
	progress_label.text = "%d/%d" % [finished_words, total_words]
	progress_fill.size.x = 1107.0 * float(finished_words) / maxf(total_words, 1)
	difficulty_label.text = "难度 %d/%d" % [level_index + 1, boards.size()]
	hint_label.text = str(hints)


func _time_text(value: int) -> String:
	var mins := floori(value / 60.0)
	return "%02d:%02d" % [mins, value % 60]


func _show_exit() -> void:
	if screen != Screen.CHALLENGE:
		return
	_stop_preview()
	_clear_selection()
	_refresh_cells()
	screen = Screen.EXIT
	sound.stop_voice()
	sound.play("pause")
	draw_exit(_resume, _home, not reduced_motion)
	_set_board_buttons(false)


func _resume() -> void:
	screen = Screen.CHALLENGE
	close_modal()
	_set_board_buttons(true)
	sound.play("click")


func _set_board_buttons(enabled: bool) -> void:
	for child in layout.get_children():
		if child is Button:
			child.disabled = not enabled


func _show_failure() -> void:
	_stop_preview()
	_clear_selection()
	if feedback == "correct":
		for cell in feedback_route:
			removed[cell] = true
	if is_instance_valid(combo_art):
		combo_art.queue_free()
	feedback = ""
	_refresh_cells()
	screen = Screen.FAILURE
	_set_board_buttons(false)
	sound.stop_voice()
	sound.play("failure")
	draw_failure(finished_words, total_words, energy, _start_challenge, _home, not reduced_motion)


func _show_success() -> void:
	screen = Screen.SUCCESS
	sound.play("success")
	draw_success(finished_words, _time_text(ceili(seconds)), best_combo, _start_challenge, _home, not reduced_motion)


func _use_hint() -> void:
	if screen != Screen.CHALLENGE or feedback != "":
		return
	if hints == 0:
		sound.play("wrong")
		show_toast("提示次数已用完")
		return
	_stop_preview()
	_clear_selection()
	var target := _first_open_target()
	if target < 0:
		return
	hints -= 1
	_update_header()
	_start_trace(target)
	sound.play("hint")
	sound.say(board.words[target][0])


func _first_open_target() -> int:
	for i in board.words.size():
		if not finished_targets.has(i):
			return i
	return -1


func _start_trace(target: int, limit := -1) -> void:
	trace_target = target
	var route: PackedInt32Array = board.paths[target]
	trace = route if limit == -1 else route.slice(0, limit)
	trace_clock = 0.0
	_refresh_cells()


func _trace_visible_count() -> int:
	return trace.size() if reduced_motion else mini(trace.size(), floori(trace_clock / TRACE_STEP) + 1)


func _trace_duration() -> float:
	return 0.95 if reduced_motion else (trace.size() - 1) * TRACE_STEP + 0.9


func _reset_trace() -> void:
	tutorial = false
	trace = PackedInt32Array()
	trace_target = -1
	trace_clock = 0.0


func _stop_preview() -> void:
	if trace.is_empty():
		return
	if tutorial:
		tutorial_seen = true
	_reset_trace()
	_refresh_cells()


func _notification(what: int) -> void:
	if what == NOTIFICATION_APPLICATION_FOCUS_OUT:
		window_focused = false
		if screen == Screen.CHALLENGE:
			_clear_selection()
			_refresh_cells()
			sound.stop_voice()
	elif what == NOTIFICATION_APPLICATION_FOCUS_IN:
		window_focused = true


func _input(event: InputEvent) -> void:
	if event.is_action_pressed("ui_cancel"):
		if screen == Screen.CHALLENGE:
			_show_exit()
		elif screen == Screen.EXIT:
			_resume()
		elif screen in [Screen.FAILURE, Screen.SUCCESS]:
			_home()
		get_viewport().set_input_as_handled()
		return
	if screen != Screen.CHALLENGE or feedback != "":
		return
	if event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT:
		var point: Vector2 = get_global_transform_with_canvas().affine_inverse() * event.position
		if event.pressed and board_area.has_point(point):
			var pressed_cell := _hit_cell(point)
			if pressed_cell >= 0 and not removed.has(pressed_cell):
				cursor_index = -1
				_begin_selection(pressed_cell, false)
				dragging = true
			get_viewport().set_input_as_handled()
		elif not event.pressed and dragging:
			if board_area.has_point(point):
				_select_cell(_hit_cell(point))
				_submit()
			else:
				_clear_selection()
				_refresh_cells()
			get_viewport().set_input_as_handled()
	elif event is InputEventMouseMotion and dragging:
		var point: Vector2 = get_global_transform_with_canvas().affine_inverse() * event.position
		if board_area.has_point(point):
			_select_cell(_hit_cell(point))
		else:
			_clear_selection()
			_refresh_cells()
	elif event is InputEventKey and event.pressed and not event.echo:
		_handle_keys(event)


func _handle_keys(event: InputEventKey) -> void:
	var delta := Vector2i.ZERO
	match event.keycode:
		KEY_LEFT: delta = Vector2i.LEFT
		KEY_RIGHT: delta = Vector2i.RIGHT
		KEY_UP: delta = Vector2i.UP
		KEY_DOWN: delta = Vector2i.DOWN
		KEY_ENTER, KEY_KP_ENTER, KEY_SPACE:
			if cursor_index < 0 or get_viewport().gui_get_focus_owner() is Button:
				return
			if pressing_keyboard:
				_submit()
			elif not removed.has(cursor_index):
				_begin_selection(cursor_index, true)
			get_viewport().set_input_as_handled()
			return
		_: return
	var side: int = board.side
	if cursor_index < 0:
		var focused := get_viewport().gui_get_focus_owner()
		if focused:
			focused.release_focus()
		cursor_index = 0
	else:
		var position_on_board := _coord(cursor_index) + delta
		if position_on_board.x >= 0 and position_on_board.x < side and position_on_board.y >= 0 and position_on_board.y < side:
			var next := position_on_board.y * side + position_on_board.x
			if not pressing_keyboard or _select_cell(next):
				cursor_index = next
	_refresh_cells()
	get_viewport().set_input_as_handled()


func _hit_cell(point: Vector2) -> int:
	for i in cell_rects.size():
		if cell_rects[i].has_point(point):
			return i
	return -1


func _coord(index: int) -> Vector2i:
	var side: int = board.side
	@warning_ignore("integer_division")
	return Vector2i(index % side, index / side)


func _begin_selection(index: int, keyboard: bool) -> void:
	_stop_preview()
	_clear_selection()
	pressing_keyboard = keyboard
	_select_cell(index)


func _select_cell(index: int) -> bool:
	if index < 0 or removed.has(index):
		return false
	if not selection.is_empty():
		if selection.size() >= 2 and selection[-2] == index:
			selection.remove_at(selection.size() - 1)
			_refresh_cells()
			return true
		var step := (_coord(index) - _coord(selection[-1])).abs()
		if step.x + step.y != 1 or selection.has(index):
			return false
	selection.append(index)
	sound.play("cell", selection.size() - 1)
	_refresh_cells()
	return true


func _clear_selection() -> void:
	selection = PackedInt32Array()
	dragging = false
	pressing_keyboard = false


func _submit() -> void:
	var route := selection
	_clear_selection()
	if route.size() < 2:
		_refresh_cells()
		return
	for i in board.paths.size():
		if not finished_targets.has(i) and route == board.paths[i]:
			_correct(i, route)
			return
	combo = 0
	consecutive_errors += 1
	sound.play("wrong")
	_begin_feedback("wrong", route, -1, 0.32)


func _correct(target: int, route: PackedInt32Array) -> void:
	finished_targets[target] = true
	finished_words += 1
	combo += 1
	best_combo = maxi(combo, best_combo)
	consecutive_errors = 0
	_update_header()
	sound.play("correct")
	if combo >= 2:
		sound.play("fever" if combo >= 5 else "combo")
	sound.say(board.words[target][0])
	_begin_feedback("correct", route, target, 1.08)
	combo_art = draw_combo(effects, combo)


func _begin_feedback(kind: String, route: PackedInt32Array, target: int, duration: float) -> void:
	feedback = kind
	feedback_route = route
	feedback_target = target
	feedback_clock = 0.0
	feedback_duration = minf(duration, 0.28) if reduced_motion else duration
	particles.clear()
	for i in 26:
		particles.append(Vector2.from_angle(TAU * i / 26.0) * (84.0 + (i * 83) % 255))
	_refresh_cells()


func _animate_feedback() -> void:
	var progress := clampf(feedback_clock / feedback_duration, 0.0, 1.0)
	if feedback == "correct":
		for cell in feedback_route:
			cell_panels[cell].modulate.a = 1.0 - smoothstep(0.24, 0.88, progress)
		if is_instance_valid(combo_art):
			combo_art.modulate.a = 1.0 - smoothstep(0.64, 1.0, progress)
		if is_instance_valid(target_panels[feedback_target]) and not reduced_motion:
			var target := target_panels[feedback_target]
			target.pivot_offset = target.size * 0.5
			target.scale = Vector2.ONE * (1.0 + 0.055 * sin(PI * smoothstep(0.53, 0.93, progress)))
	elif not reduced_motion:
		for cell in feedback_route:
			cell_panels[cell].position.x = cell_rects[cell].position.x + 13.0 * sin(progress * TAU * 3.0) * (1.0 - progress)
	effects.queue_redraw()


func _finish_feedback() -> void:
	var correct := feedback == "correct"
	for cell in feedback_route:
		cell_panels[cell].position = cell_rects[cell].position
		if correct:
			removed[cell] = true
	if correct:
		target_panels[feedback_target].scale = Vector2.ONE
	feedback = ""
	if is_instance_valid(combo_art):
		combo_art.queue_free()
	_refresh_cells()
	if not correct and consecutive_errors >= 2:
		var next := _first_open_target()
		if next >= 0:
			_start_trace(next, 1 if consecutive_errors == 2 else 2)
	if correct and finished_targets.size() == board.words.size():
		_advance()


func _advance() -> void:
	if level_index + 1 >= boards.size():
		_show_success()
	elif boards[level_index + 1].is_empty():
		_show_failure()
	else:
		level_index += 1
		_open_board()
		sound.play("advance")


func _refresh_cells() -> void:
	var visible_trace := trace.slice(0, _trace_visible_count())
	for i in cell_panels.size():
		cell_panels[i].visible = not removed.has(i)
		var state := "idle"
		if feedback != "" and feedback_route.has(i):
			state = feedback
		elif selection.has(i) or visible_trace.has(i):
			state = "active"
		elif cursor_index == i:
			state = "cursor"
		apply_cell_state(i, state)
	for i in target_panels.size():
		apply_target_state(i, finished_targets.has(i), trace_target == i)
	if is_instance_valid(effects):
		effects.queue_redraw()


func _paint_effects() -> void:
	if not selection.is_empty():
		_paint_path(selection, Color("#1fbbfbad"), 1.0, false)
	if not trace.is_empty():
		var visible := trace.slice(0, _trace_visible_count())
		var fade := 1.0 - smoothstep(_trace_duration() - 0.32, _trace_duration(), trace_clock)
		_paint_path(visible, Color("#1fc6ff"), fade * 0.72, true)
	if feedback == "":
		return
	var t := clampf(feedback_clock / feedback_duration, 0.0, 1.0)
	_paint_path(feedback_route, Color("#67efb5") if feedback == "correct" else Color("#f95870"), 1.0 - t, false)
	if feedback == "correct" and not reduced_motion:
		_paint_correct(t)


func _paint_path(cells: PackedInt32Array, color: Color, opacity: float, preview: bool) -> void:
	if cells.is_empty():
		return
	var points := PackedVector2Array()
	for cell in cells:
		points.append(cell_rects[cell].get_center())
	if preview and cells.size() < trace.size():
		var partial := fmod(trace_clock, TRACE_STEP) / TRACE_STEP
		points.append(points[-1].lerp(cell_rects[trace[cells.size()]].get_center(), partial))
	var width := cell_rects[0].size.x * 0.10
	var tint := Color(color, color.a * opacity)
	if points.size() > 1:
		effects.draw_polyline(points, tint, width, true)
	for point in points:
		effects.draw_circle(point, width / 2.0, tint, true, -1.0, true)
	if preview and tutorial:
		effects.draw_texture_rect(texture("board_hand.png"), Rect2(points[-1] + Vector2(-30, -27), Vector2.ONE * 384), false, Color(1, 1, 1, opacity))


func _paint_correct(t: float) -> void:
	var origin := cell_rects[feedback_route[-1]].get_center()
	var destination := target_panels[feedback_target].get_rect().get_center()
	var orb := origin.lerp(destination, smoothstep(0.03, 0.73, t))
	if t < 0.8:
		effects.draw_circle(orb, 58.0 * (1.0 - t), Color("#8cffd6ad"), true, -1.0, true)
		effects.draw_circle(orb, 27.0 * (1.0 - t), Color("#ffffffdd"), true, -1.0, true)
	var palette := [Color("#f5de60"), Color("#f878af"), Color("#97e985"), Color("#6fdcf6")]
	var impact := smoothstep(0.36, 1.0, t)
	for i in mini(particles.size(), 10 + combo * 3):
		var position_of_particle := destination + particles[i] * impact
		effects.draw_circle(position_of_particle, 11.0 * (1.0 - impact), Color(palette[i % 4], 1.0 - impact), true, -1.0, true)
	if combo >= 3:
		var shine := smoothstep(0.03, 0.29, t)
		if t < 0.55:
			effects.draw_rect(CANVAS, Color(1.0, 0.92, 0.69, (1.0 - shine) * 0.18))
		var x := lerpf(840.0, 2410.0, t)
		var sweep := PackedVector2Array([Vector2(x, 303), Vector2(x + 55, 303), Vector2(x - 130, 1785), Vector2(x - 185, 1785)])
		var glow := Color(palette[combo % 4], 0.16) if combo >= 5 else Color(1.0, 1.0, 1.0, 0.18)
		effects.draw_colored_polygon(sweep, glow)
