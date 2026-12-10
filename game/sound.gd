extends Node

const RATE := 22050
const SOUNDS := {
	"click": [520.0],
	"start": [294.0, 440.0, 659.0],
	"hint": [620.0, 780.0],
	"wrong": [330.0, 247.0],
	"correct": [523.0, 659.0, 784.0, 1047.0],
	"combo": [659.0, 880.0, 1319.0],
	"fever": [392.0, 523.0, 659.0, 784.0, 1047.0, 1319.0],
	"pause": [280.0],
	"advance": [440.0, 554.0, 659.0, 880.0],
	"failure": [392.0, 330.0, 261.6],
	"success": [523.0, 660.0, 784.0, 1047.0, 1319.0],
}

var enabled := true
var music := AudioStreamPlayer.new()
var player := AudioStreamPlayer.new()
var streams: Dictionary
var english_voice := ""


func _ready() -> void:
	var track := load("res://assets/audio/garden.mp3") as AudioStreamMP3
	track.loop = true
	music.stream = track
	music.volume_db = -7.0
	player.max_polyphony = 14
	add_child(music)
	add_child(player)
	if DisplayServer.has_feature(DisplayServer.FEATURE_TEXT_TO_SPEECH):
		var voices := DisplayServer.tts_get_voices_for_language("en")
		if not voices.is_empty():
			english_voice = voices[0]


func enable(value: bool) -> void:
	enabled = value
	if enabled:
		play("click")
	else:
		player.stop()
		music.stop()
		stop_voice()


func play(effect: String, step := 0) -> void:
	if not enabled:
		return
	if not music.playing:
		music.play()
	var key := effect + str(mini(step, 12)) if effect == "cell" else effect
	if not streams.has(key):
		var notes: Array = [390.0 + mini(step, 12) * 28.0] if effect == "cell" else SOUNDS[effect]
		var duration := 0.09 if effect in ["cell", "click"] else 0.24
		streams[key] = _make_sample(notes, duration)
	player.stream = streams[key]
	player.play()


func say(word: String) -> void:
	if enabled and not english_voice.is_empty():
		DisplayServer.tts_speak(word, english_voice, 72, 1.0, 0.88, 0, true)


func stop_voice() -> void:
	if not english_voice.is_empty():
		DisplayServer.tts_stop()


func _make_sample(notes: Array, duration: float) -> AudioStreamWAV:
	var spacing := 0.055
	var length := ceili(RATE * (duration + spacing * (notes.size() - 1)))
	var sample := PackedByteArray()
	sample.resize(length * 2)
	for i in length:
		var clock := float(i) / RATE
		var value := 0.0
		for j in notes.size():
			var t := clock - spacing * j
			if t < 0.0 or t >= duration:
				continue
			var envelope := minf(t / 0.009, 1.0) * pow(1.0 - t / duration, 2.4)
			value += sin(TAU * notes[j] * t) * envelope
		sample.encode_s16(i * 2, clampi(roundi(value * 5300), -32767, 32767))
	var stream := AudioStreamWAV.new()
	stream.format = AudioStreamWAV.FORMAT_16_BITS
	stream.mix_rate = RATE
	stream.data = sample
	return stream
