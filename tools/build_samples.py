"""Rebuilds snd/*.js from the CC0 recordings of VSCO 2: Community Edition.

    python3 -m venv venv && venv/bin/pip install numpy scipy lameenc
    venv/bin/python tools/build_samples.py CACHE_FOLDER

You only need this to change which recordings the game uses. Each recording is downloaded once
into CACHE_FOLDER, mixed to mono, cleaned of room rumble, trimmed to its attack, tuned, matched
in loudness, faded out and written as MP3 inside a small script. A script, not an .mp3 file, so
that the game also has its real instruments when index.html is opened with a double-click.
"""
import base64, concurrent.futures as cf, json, os, re, sys, urllib.parse, urllib.request, warnings
import numpy as np, lameenc
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, sosfiltfilt

REPO = 'https://raw.githubusercontent.com/sgossner/VSCO-2-CE/52ceb8232052f43e60090dbdccc6eff7d0252ac2/'
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'snd')
PC = {'C': 0, 'C#': 1, 'D': 2, 'F#': 6, 'E': 4, 'F': 5, 'G': 7, 'G#': 8, 'A': 9, 'A#': 10, 'B': 11}
# instrument: file pattern, notes, recordings per note, octave correction, longest second, kbps
SETS = {
    'harp': ('Strings/Harp/KSHarp_{}.wav', 'A2_mf C3_mf E3_mf G3_mf B3_mf D4_mf F4_mf A4_mf C5_mf E5_mf G5_mf B5_mf D6_mf F6_mf A6_mf', [''], 0, 4.2, 128),
    'glock': ('Percussion/Glock/glock_medium_{}.wav', 'G4 C5 G5 C6 G6', [''], 12, 3.6, 128),
    'marimba': ('Percussion/Marimba/Marimba_hit_Outrigger_{}_loud_01.wav', 'C2 G2 B2 F3 C4 G4 B4 F5', [''], 12, 2.6, 128),
    'violin': ('Strings/Violin Section/Pizz/VlnEns_Pizz_{}_v1_{}.wav', 'G2 B2 D3 F#3 A3 C4 E4 G4 B4 D5', ['rr1', 'rr2'], 12, 1.3, 128),
    'cello': ('Strings/Cello Section/pizzT/pizzT_{}_v1_{}.wav', 'C1 E1 G1 B1 D2 F2 A2 C3 E3 G3 B3', ['RR1', 'RR2'], 12, 1.9, 128),
    'bass': ('Strings/Solo Contrabass/Pizz/BKCtbss_Pizz_{}_v1_rr1.wav', 'A#0 D1 F#1', [''], 12, 2.4, 128),
    'bells': ('Percussion/TB_hit_{}.wav', 'G4_v4_rr1 C5_v4_rr1 F5_v3_rr1', [''], 12, 5.0, 128),
    'fx': ('Percussion/{}_Sum.wav', 'Triangle6-Hit_v1_rr2 BellTree_Stroke3_v1', [''], 0, 3.0, 80),
}
warnings.filterwarnings('ignore')


def fetch(cache, path):
    name = os.path.join(cache, path.replace('/', '__').replace(' ', '_'))
    if not os.path.exists(name):
        data = urllib.request.urlopen(REPO + urllib.parse.quote(path), timeout=90).read()
        assert data[:4] == b'RIFF', path
        open(name, 'wb').write(data)
    return name


def read(name):
    rate, x = wavfile.read(name)
    x = x / float(np.iinfo(x.dtype).max) if x.dtype.kind == 'i' else x.astype(float)
    assert rate == 44100
    return x.mean(1) if x.ndim == 2 else x


def tuned(x, midi, rate=44100):
    """The recording's real pitch as a MIDI number with cents, read from its own spectrum."""
    s = x[int(.03 * rate):int(.8 * rate)]
    spec, freq = np.abs(np.fft.rfft(s * np.hanning(len(s)), 1 << 18)), np.fft.rfftfreq(1 << 18, 1 / rate)
    best = None
    for harmonic in (1, 2):
        f0 = 440 * 2 ** ((midi - 69) / 12) * harmonic
        band = (freq > f0 * .973) & (freq < f0 * 1.027)
        peak, at = spec[band].max(), freq[band][spec[band].argmax()]
        if best is None or peak > best[0] * 4: best = (peak, 12 * np.log2(at / f0))
    return midi + float(np.clip(best[1], -.4, .4))


def loudness(x, rate=44100):
    """Loudest 0.3 s, weighted roughly the way ears hear it."""
    w = sosfilt(butter(1, [110, 6500], 'bandpass', fs=rate, output='sos'), x)
    n = int(.3 * rate)
    e = np.convolve(w ** 2, np.ones(n) / n, 'valid') if len(w) > n else np.array([np.mean(w ** 2)])
    return np.sqrt(e.max())


def prepare(x, midi, longest, soft, rate=44100):
    if midi:
        f0 = 440 * 2 ** ((midi - 69) / 12)
        x = sosfiltfilt(butter(3, f0 * .72, 'highpass', fs=rate, output='sos'), x)
    else:
        x = sosfiltfilt(butter(2, 300, 'highpass', fs=rate, output='sos'), x)
    if soft: x = sosfilt(butter(1, soft, 'lowpass', fs=rate, output='sos'), x)
    start = max(0, int(np.argmax(np.abs(x) > np.abs(x).max() * .06)) - int(.004 * rate))
    x = x[start:start + int(longest * rate)].copy()
    w = int(.03 * rate)
    env = np.sqrt(np.convolve(x ** 2, np.ones(w) / w, 'same'))
    quiet = np.nonzero(env > env.max() * .0025)[0][-1]          # stop where only the room is left
    x = x[:min(len(x), quiet + w)]
    fade = min(len(x) // 2, int(.5 * rate))
    x[-fade:] *= np.cos(np.linspace(0, np.pi / 2, fade)) ** 2
    x[:int(.002 * rate)] *= np.linspace(0, 1, int(.002 * rate))
    return x


def mp3(x, kbps):
    e = lameenc.Encoder()
    e.set_bit_rate(kbps); e.set_in_sample_rate(44100); e.set_channels(1); e.set_quality(2); e.silence()
    pcm = (np.clip(x, -1, 1) * 32767).astype('<i2')
    return bytes(e.encode(pcm.tobytes()) + e.flush())


def instrument(job):
    key, cache = job
    pattern, notes, takes, octave, longest, kbps = SETS[key]
    rows = []
    for note in notes.split():
        for take in takes:
            x = read(fetch(cache, pattern.format(note, take) if take else pattern.format(note)))
            m = re.match(r'([A-G]#?)(\d)', note)
            midi = PC[m[1]] + 12 * (int(m[2]) + 1) + octave if m else 0
            y = prepare(x, midi, longest, {'glock': 7000, 'marimba': 6500, 'fx': 7500, 'bells': 5000}.get(key))
            y *= .1 / loudness(y)
            rows.append([round(tuned(y, midi), 2) if m else note.split('_')[0].split('-')[0], y])
    # one gain for the whole instrument, so its notes stay matched and nothing clips
    top = max(np.abs(y).max() for _, y in rows)
    g = min(1, .89 / top)
    out, seconds = [], 0
    for name, y in rows:
        seconds += len(y) / 44100
        out.append([name, base64.b64encode(mp3(y * g, kbps)).decode()])
    with open(os.path.join(OUT, key + '.js'), 'w') as f:
        f.write('// VSCO 2: Community Edition, CC0. Built by tools/build_samples.py\n(window.SND=window.SND||{}).%s={gain:%.3f,notes:%s};\n' % (key, 1 / g, json.dumps(out, separators=(',', ':'))))
    return key, len(out), round(seconds, 1), round(1 / g, 2), os.path.getsize(f.name), [n for n, _ in rows]


if __name__ == '__main__':
    os.makedirs(sys.argv[1], exist_ok=True); os.makedirs(OUT, exist_ok=True)
    with cf.ProcessPoolExecutor(min(6, os.cpu_count())) as ex:
        total = 0
        for r in ex.map(instrument, [(k, sys.argv[1]) for k in SETS]):
            total += r[4]; print(*r)
        print('total %.2f MB as scripts' % (total / 1e6))
