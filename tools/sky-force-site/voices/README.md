# Radio voices

Every radio line of the game has a recording in `../game/radio/`, named by a hash of its text (`voiceOf` in the game).
A changed or new line without a recording is only shown as text.

1. `lines.cjs` opens the game in Playwright and writes `lines.json` (needs the small page opener `lib.cjs`, see the napkin).
2. Models, all MIT, from huggingface.co: `onnx-community/chatterbox-multilingual-ONNX` (q4) in `cb/`, `Phonikud/phonikud-onnx` as `nik.onnx`,
   `ivrit-ai/whisper-large-v3-turbo-ct2` in `wh/`. Python: onnxruntime tokenizers librosa soundfile phonikud-onnx faster-whisper.
3. `refs.py` makes four more voices out of the model's own default voice. No real person's voice is copied.
4. `rec.py 0 1` records what is missing, listens with speech recognition and keeps the clearest of up to six takes.
5. `radio_fx.py raw ../game/radio` adds the radio sound.
