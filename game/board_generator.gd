extends RefCounted

const MAX_ATTEMPTS := 5000
const LETTERS := "abcdefghijklmnopqrstuvwxyz"
const DIRECTIONS := [Vector2i.RIGHT, Vector2i.LEFT, Vector2i.DOWN, Vector2i.UP]
const LEVELS := [
	[3, 3, 3, 3, 0, 0, "horizontal"],
	[3, 3, 3, 3, 0, 0, "vertical"],
	[4, 4, 3, 4, 1, 1, ""],
	[4, 4, 3, 4, 1, 1, ""],
	[5, 4, 4, 5, 2, 2, ""],
	[5, 5, 4, 5, 2, 2, ""],
	[6, 5, 5, 6, 3, 3, ""],
	[6, 6, 5, 6, 3, 3, ""],
	[7, 6, 5, 0, 2, 4, ""],
	[7, 6, 5, 0, 1, 4, ""],
]


func generate(bank: Array) -> Array[Dictionary]:
	var available: Array = []
	var unique := {}
	for entry in bank:
		if not entry is Array or entry.size() < 2 or not entry[0] is String:
			continue
		var word: String = entry[0]
		if not _is_english_word(word) or unique.has(word):
			continue
		unique[word] = true
		available.append(entry)

	var boards: Array[Dictionary] = []
	for rule in LEVELS:
		var eligible: Array = []
		for entry in available:
			var length: int = entry[0].length()
			if length >= rule[2] and (rule[3] == 0 or length <= rule[3]):
				eligible.append(entry)
		if eligible.size() < rule[1]:
			break
		eligible.shuffle()
		# Leave words with more eligible future difficulties in the pool.
		eligible.sort_custom(func(a, b): return a[0].length() < b[0].length())
		var chosen := eligible.slice(0, rule[1])
		for entry in chosen:
			available.erase(entry)
		var board := _generate_level(rule, chosen)
		if board.is_empty():
			# The selected group was complete, but no valid word survived layout.
			boards.append({})
			break
		boards.append(board)
	return boards


func _is_english_word(word: String) -> bool:
	if word.is_empty():
		return false
	for letter in word:
		if not LETTERS.contains(letter.to_lower()):
			return false
	return true


func _generate_level(rule: Array, words: Array) -> Dictionary:
	var side: int = rule[0]
	var limit := 42 if side == 7 else side * side
	words.sort_custom(func(a, b): return a[0].length() < b[0].length())
	while _letter_count(words) > limit:
		words.pop_back()
	var headings := DIRECTIONS
	match rule[6]:
		"horizontal": headings = DIRECTIONS.slice(0, 2)
		"vertical": headings = DIRECTIONS.slice(2)
	while not words.is_empty():
		for attempt in MAX_ATTEMPTS:
			var paths: Array[PackedInt32Array] = []
			var occupied := 0
			for word_index in range(words.size() - 1, -1, -1):
				var length: int = words[word_index][0].length()
				var path := _find_path(side, length, rule[4], mini(rule[5], length - 2), occupied, headings)
				if path.is_empty():
					break
				for cell in path:
					occupied |= 1 << cell
				paths.push_front(path)
			if paths.size() == words.size():
				return _build_board(side, words, paths)
		if words.size() == 1:
			return _build_board(side, words, [_fallback(side, words[0][0].length())])
		words.pop_back()
	return {}


func _letter_count(words: Array) -> int:
	var total := 0
	for entry in words:
		total += entry[0].length()
	return total


func _find_path(side: int, length: int, min_turns: int, max_turns: int, occupied: int, headings: Array) -> PackedInt32Array:
	if length > 1 + (max_turns + 1) * (side - 1):
		return PackedInt32Array()
	var starts := range(side * side)
	starts.shuffle()
	for cell in starts:
		var initial := 1 << int(cell)
		if occupied & initial:
			continue
		var path := PackedInt32Array([cell])
		if _walk(side, length, min_turns, max_turns, headings, occupied | initial, -1, 0, path):
			return path
	return PackedInt32Array()


func _walk(side: int, length: int, min_turns: int, max_turns: int, headings: Array, occupied: int, previous: int, turns: int, path: PackedInt32Array) -> bool:
	var remaining := length - path.size()
	if turns > max_turns or turns + remaining < min_turns:
		return false
	if remaining == 0:
		return true
	var last := path[-1]
	@warning_ignore("integer_division")
	var point := Vector2i(last % side, last / side)
	var first := randi_range(0, headings.size() - 1)
	for offset in headings.size():
		var heading := (first + offset) % headings.size()
		var next: Vector2i = point + headings[heading]
		if next.x < 0 or next.y < 0 or next.x >= side or next.y >= side:
			continue
		var cell := next.y * side + next.x
		var bit := 1 << cell
		if occupied & bit:
			continue
		var next_turns := turns + int(previous >= 0 and previous != heading)
		path.append(cell)
		if _walk(side, length, min_turns, max_turns, headings, occupied | bit, heading, next_turns, path):
			return true
		path.remove_at(path.size() - 1)
	return false


func _fallback(side: int, length: int) -> PackedInt32Array:
	var path := PackedInt32Array()
	var flip_x := bool(randi() % 2)
	var flip_y := bool(randi() % 2)
	for row in side:
		for col in side:
			var x := col if (row % 2 == 0) != flip_x else side - 1 - col
			var y := side - 1 - row if flip_y else row
			path.append(y * side + x)
	return path.slice(0, length)


func _build_board(side: int, words: Array, paths: Array) -> Dictionary:
	var letters := PackedStringArray()
	for _cell in side * side:
		letters.append(LETTERS[randi_range(0, LETTERS.length() - 1)])
	for index in words.size():
		var word: String = words[index][0]
		for letter in word.length():
			letters[paths[index][letter]] = word[letter]
	return {"side": side, "words": words, "paths": paths, "letters": letters}
