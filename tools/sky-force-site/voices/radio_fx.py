"""Raw recordings -> what a pilot hears: narrow band, a little grit, hiss, and the clicks of the push-to-talk key.
Usage: python3 radio_fx.py <folder with .wav> <out folder>"""
import pathlib, subprocess, sys
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, resample_poly
SR = 24000; src, out = map(pathlib.Path, sys.argv[1:3]); out.mkdir(parents=True, exist_ok=True)
band = lambda x, lo, hi, o=4: sosfilt(butter(o, [lo / (SR / 2), hi / (SR / 2)], 'band', output='sos'), x)
for f in sorted(src.glob('*.wav')):
    sr, a = wavfile.read(f); a = a.astype(np.float64); a /= np.abs(a).max() + 1e-9; assert sr == SR
    rng = np.random.default_rng(len(a)); a = band(a, 330, 3500)
    e = np.sqrt(sosfilt(butter(1, 12 / (SR / 2), output='sos'), a ** 2).clip(1e-6)); a = a / (e + .06) * .32  # even loudness
    a = np.tanh(a * 1.9) * .62                                                                              # overdriven set
    pre, post = int(.07 * SR), int(.13 * SR); x = np.concatenate([np.zeros(pre), a, np.zeros(post)])
    x += band(rng.normal(0, 1, len(x)), 500, 3600, 2) * .02
    def click(at, n, g): w = band(rng.normal(0, 1, n), 700, 3400, 2) * np.exp(-np.arange(n) / n * 4) * g; x[at:at + n] += w[:len(x) - at]
    click(0, int(.045 * SR), .30); click(len(x) - int(.11 * SR), int(.10 * SR), .34)
    x[-200:] *= np.linspace(1, 0, 200); x = (x / np.abs(x).max() * .82 * 32767).astype(np.int16)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '40k', str(out / (f.stem + '.mp3'))], input=x.tobytes(), check=True)
print(len(list(out.glob('*.mp3'))), 'files')
