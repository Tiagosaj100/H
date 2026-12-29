#!/usr/bin/env python3
"""Monta a narração final com pausas. A fala para no ponto indicado e entra o áudio original do trecho.

- Narração base normalizada para -14 LUFS (roteiro de edição); trechos com som em -16 LUFS, com fade de 0,3 s.
- Gera src/pauses.json (usado pelo vídeo) e public/narracao.wav (faixa final).
- A narração base fica em public/narracao_base.wav; a normalizada, em public/narracao_base_n14.wav.
"""
import json, os, subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUB = os.path.join(ROOT, 'public')
TIMING = os.path.join(ROOT, 'src', 'timing.json')
NARR_LUFS = -14
PAUSE_LUFS = -16
FADE = 0.3

# n: segundo da narração base onde a fala para (antes de cada trecho com som)
PAUSES = [
    {'n': 110.6, 'clip': 'clips/pausa_fantasia.mp4',   'label': 'Fantasia · som do programa', 'text': ''},
    {'n': 179.6, 'clip': 'clips/pausa_pilot.mp4',      'label': 'Bom Dia & Cia · abertura', 'text': 'Auê Auê, tema de abertura'},
    {'n': 428.8, 'clip': 'clips/pausa_quiz.mp4',       'label': 'Ligação ao vivo', 'text': ''},
    {'n': 496.3, 'clip': 'clips/pausa_entrevista.mp4', 'label': 'Entrevista · Programa do Ratinho', 'text': 'Jackeline fala sobre o acidente'},
]


def duration(path):
    out = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path],
                         capture_output=True, text=True, check=True).stdout
    return float(out.strip())


def loudnorm_two_pass(src, dst, target):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', src,
                        '-af', f'loudnorm=I={target}:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'],
                       capture_output=True, text=True, check=True)
    err = r.stderr
    j = json.loads(err[err.rfind('{'): err.rfind('}') + 1])
    af = (f"loudnorm=I={target}:TP=-1.5:LRA=11:measured_I={j['input_i']}:measured_TP={j['input_tp']}:"
          f"measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true")
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', src, '-af', af, '-ar', '48000', '-ac', '2',
                    '-c:a', 'pcm_s16le', dst], check=True)
    return j


def main():
    narr = json.load(open(TIMING))['duration']
    base = os.path.join(PUB, 'narracao_base.wav')
    base14 = os.path.join(PUB, 'narracao_base_n14.wav')
    measured = loudnorm_two_pass(base, base14, NARR_LUFS)
    os.makedirs(os.path.join(PUB, 'pausas'), exist_ok=True)

    wavs = []
    for i, p in enumerate(PAUSES):
        clip = os.path.join(PUB, p['clip'])
        d = round(duration(clip), 3)
        p['d'] = d
        n = round(d * 48000)
        out = os.path.join(PUB, 'pausas', f'pausa_{i}.wav')
        af = (f"loudnorm=I={PAUSE_LUFS}:TP=-1.5:LRA=11,"
              f"afade=t=in:st=0:d={FADE},afade=t=out:st={d - FADE:.3f}:d={FADE},"
              f"aresample=48000,aformat=channel_layouts=stereo,apad=whole_len={n},atrim=end_sample={n}")
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', clip, '-vn', '-af', af,
                        '-c:a', 'pcm_s16le', out], check=True)
        got = duration(out)
        assert abs(got - d) < 0.002, (out, got, d)
        wavs.append(out)

    # cortes: base -> pausa -> base -> pausa ...
    fc, labels = [], []
    seg, prev = 0, 0.0
    for i, p in enumerate(PAUSES):
        fc.append(f"[0:a]atrim=start={prev:.3f}:end={p['n']:.3f},asetpts=PTS-STARTPTS[s{seg}]")
        labels.append(f"[s{seg}]"); seg += 1
        fc.append(f"[{i + 1}:a]asetpts=PTS-STARTPTS[p{i}]")
        labels.append(f"[p{i}]")
        prev = p['n']
    fc.append(f"[0:a]atrim=start={prev:.3f},asetpts=PTS-STARTPTS[s{seg}]")
    labels.append(f"[s{seg}]")
    fc.append(''.join(labels) + f"concat=n={len(labels)}:v=0:a=1[out]")

    cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-i', base14]
    for w in wavs:
        cmd += ['-i', w]
    cmd += ['-filter_complex', ';'.join(fc), '-map', '[out]', '-c:a', 'pcm_s16le', '-ar', '48000', '-ac', '2',
            os.path.join(PUB, 'narracao.wav')]
    subprocess.run(cmd, check=True)

    total = narr + sum(p['d'] for p in PAUSES)
    json.dump({'narrationDur': narr, 'pauses': PAUSES}, open(os.path.join(ROOT, 'src', 'pauses.json'), 'w'),
              ensure_ascii=False, indent=2)
    got = duration(os.path.join(PUB, 'narracao.wav'))
    print(f"narração base {narr:.3f} s (medida {measured['input_i']} LUFS -> alvo {NARR_LUFS})")
    print(f'pausas {total - narr:.3f} s · total {total:.3f} s ({total / 60:.2f} min)')
    print(f'faixa final {got:.3f} s')


if __name__ == '__main__':
    main()
