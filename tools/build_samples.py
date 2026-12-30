"""Rebuilds snd/*.js from two CC0 collections by Versilian Studios: VSCO 2 Community Edition and VCSL.

    python3 -m venv venv && venv/bin/pip install numpy scipy lameenc
    venv/bin/python tools/build_samples.py CACHE_FOLDER [instrument ...]

You only need this to change which recordings the game uses. Each recording is downloaded once
into CACHE_FOLDER, mixed to mono, cleaned of room rumble, trimmed to its attack, tuned, matched
in loudness, faded out and written as MP3 inside a small script. A script, not an .mp3 file, so
that the game also has its real instruments when index.html is opened with a double-click.
Long bowed notes are cut into a loop without a seam instead of being faded out.
"""
import base64, concurrent.futures as cf, json, os, re, sys, urllib.parse, urllib.request, warnings
import numpy as np, lameenc
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, sosfiltfilt

RAW = 'https://raw.githubusercontent.com/sgossner/'
VSCO, VCSL = RAW + 'VSCO-2-CE/52ceb8232052f43e60090dbdccc6eff7d0252ac2/', RAW + 'VCSL/7f9e4b50cf48d03092cbcb8091c77bc67cd81409/'
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'snd')
PC = {'C': 0, 'C#': 1, 'D': 2, 'D#': 3, 'E': 4, 'F': 5, 'F#': 6, 'G': 7, 'G#': 8, 'A': 9, 'A#': 10, 'B': 11}
# instrument: list of (collection, file pattern, notes, takes per note, octave correction), longest second, kbps, low-pass
SETS = {
    'harp': ([(VSCO, 'Strings/Harp/KSHarp_{}.wav', 'A2_mf C3_mf E3_mf G3_mf B3_mf D4_mf F4_mf A4_mf C5_mf E5_mf G5_mf B5_mf D6_mf F6_mf A6_mf', [''], 0)], 4.2, 128, 0),
    'glock': ([(VSCO, 'Percussion/Glock/glock_medium_{}.wav', 'G4 C5 G5 C6 G6', [''], 12)], 3.6, 128, 7000),
    'marimba': ([(VSCO, 'Percussion/Marimba/Marimba_hit_Outrigger_{}_loud_01.wav', 'C2 G2 B2 F3 C4 G4 B4 F5', [''], 12)], 2.6, 128, 6500),
    'violin': ([(VSCO, 'Strings/Violin Section/Pizz/VlnEns_Pizz_{}_v1_{}.wav', 'G2 B2 D3 F#3 A3 C4 E4 G4 B4 D5', ['rr1', 'rr2'], 12)], 1.3, 128, 0),
    'cello': ([(VSCO, 'Strings/Cello Section/pizzT/pizzT_{}_v1_{}.wav', 'C1 E1 G1 B1 D2 F2 A2 C3 E3 G3 B3', ['RR1', 'RR2'], 12)], 1.9, 128, 0),
    'bass': ([(VSCO, 'Strings/Solo Contrabass/Pizz/BKCtbss_Pizz_{}_v1_rr1.wav', 'A#0 D1 F#1', [''], 12)], 2.4, 128, 0),
    'chime': ([(VCSL, 'Idiophones/Struck Idiophones/Hand Chimes/sus_{}_r01_main.wav', 'E3 G#3 A#3 D4 F#4 A4 C5 E5 G#5 C6', [''], 12)], 5.0, 96, 0),
    # the quietest layer of the bowed sections, looped: a long soft chord under everything
    'strings': ([(VSCO, 'Strings/Cello Section/susvib/susvib_{}_v1_1.wav', 'C1 E1 G1 B1', [''], 12),
                 (VSCO, 'Strings/Viola Section/susvib/ViolaEns_susvib_{}_v1_1.wav', 'D2 G2 B2 D3 F3 A3 C4 E4 G4 B4', [''], 12)], -4.2, 96, 5200),
}
warnings.filterwarnings('ignore')


def fetch(cache, repo, path):
    name = os.path.join(cache, path.replace('/', '__').replace(' ', '_'))
    if not os.path.exists(name):
        data = urllib.request.urlopen(repo + urllib.parse.quote(path), timeout=90).read()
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


def clean(x, midi, soft, rate=44100):
    f0 = 440 * 2 ** ((midi - 69) / 12)
    x = sosfiltfilt(butter(3, f0 * .72, 'highpass', fs=rate, output='sos'), x)
    return sosfilt(butter(1, soft, 'lowpass', fs=rate, output='sos'), x) if soft else x


def prepare(x, midi, longest, soft, rate=44100):
    x = clean(x, midi, soft)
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


def loop(x, midi, seconds, soft, rate=44100):
    """The steadiest stretch of a held note, joined to itself. Returned a little longer than one round,
    so that the player can loop inside it whatever silence the MP3 adds at the ends."""
    x = clean(x, midi, soft)
    w = int(.25 * rate); env = np.sqrt(np.convolve(x ** 2, np.ones(w) / w, 'same')); n, cross = int(seconds * rate), int(rate)
    best = None
    for at in range(int(.8 * rate), len(x) - n - cross - int(.6 * rate), int(.1 * rate)):
        e = env[at:at + n + cross]; score = e.std() / e.mean() + (.5 if e.mean() < env.max() * .4 else 0)
        if best is None or score < best[0]: best = (score, at)
    at = best[1]; body = x[at:at + n].copy(); more = x[at + n:at + n + cross]
    flat = np.sqrt(np.convolve(np.pad(np.r_[body, more] ** 2, w, 'edge'), np.ones(2 * w) / (2 * w), 'same'))[w:-w]; flat = flat.mean() / np.maximum(flat, flat.mean() * .4)
    body *= flat[:n] ** .8; more = more * flat[n:n + cross] ** .8                        # even out slow swells, so the loop does not pump
    t = np.linspace(0, np.pi / 2, cross); body[:cross] = body[:cross] * np.sin(t) + more * np.cos(t)
    return np.r_[body, body[:int(.3 * rate)]], round(best[0], 2)


def mp3(x, kbps):
    e = lameenc.Encoder()
    e.set_bit_rate(kbps); e.set_in_sample_rate(44100); e.set_channels(1); e.set_quality(2); e.silence()
    pcm = (np.clip(x, -1, 1) * 32767).astype('<i2')
    return bytes(e.encode(pcm.tobytes()) + e.flush())


def instrument(job):
    key, cache = job
    sources, longest, kbps, soft = SETS[key]
    rows, wobble = [], []
    for repo, pattern, notes, takes, octave in sources:
        for note in notes.split():
            for take in takes:
                x = read(fetch(cache, repo, pattern.format(note, take) if take else pattern.format(note)))
                m = re.match(r'([A-G]#?)(\d)', note)
                midi = PC[m[1]] + 12 * (int(m[2]) + 1) + octave
                if longest < 0: y, z = loop(x, midi, -longest, soft); wobble.append(z)
                else: y = prepare(x, midi, longest, soft)
                y = y * .1 / loudness(y)
                rows.append([round(tuned(y, midi), 2), y])
    # one gain for the whole instrument, so its notes stay matched and nothing clips
    g = min(1, .89 / max(np.abs(y).max() for _, y in rows))
    out = [[name, base64.b64encode(mp3(y * g, kbps)).decode()] for name, y in rows]
    held = ',loop:%.1f' % -longest if longest < 0 else ''
    with open(os.path.join(OUT, key + '.js'), 'w') as f:
        f.write('// %s, CC0. Built by tools/build_samples.py\n(window.SND=window.SND||{}).%s={gain:%.3f%s,notes:%s};\n' % ('VCSL' if sources[0][0] == VCSL else 'VSCO 2: Community Edition', key, 1 / g, held, json.dumps(out, separators=(',', ':'))))
    return key, len(out), round(sum(len(y) for _, y in rows) / 44100, 1), round(1 / g, 2), os.path.getsize(f.name), [n for n, _ in rows], wobble


if __name__ == '__main__':
    os.makedirs(sys.argv[1], exist_ok=True); os.makedirs(OUT, exist_ok=True)
    with cf.ProcessPoolExecutor(min(6, os.cpu_count())) as ex:
        total = 0
        for r in ex.map(instrument, [(k, sys.argv[1]) for k in SETS if len(sys.argv) < 3 or k in sys.argv[2:]]):
            total += r[4]; print(*r)
        print('total %.2f MB as scripts' % (total / 1e6))
