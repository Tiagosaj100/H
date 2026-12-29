#!/usr/bin/env python3
"""Monta a narração final com pausas. A fala para no ponto indicado e entra o áudio original do trecho.

Gera src/pauses.json (usado pelo vídeo) e public/narracao.wav (faixa final).
A narração base fica em public/narracao_base.wav.
"""
import json, os, subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUB = os.path.join(ROOT, 'public')
TIMING = os.path.join(ROOT, 'src', 'timing.json')

# p: parágrafo que começa depois da pausa; n: segundo da narração base onde a fala para
PAUSES = [
    {'p': 7,  'n': 110.35, 'clip': 'clips/pausa_fantasia.mp4',    'label': 'Fantasia · som do programa', 'text': ''},
    {'p': 11, 'n': 197.71, 'clip': 'clips/pausa_pilot.mp4',       'label': 'Bom Dia & Cia · abertura',  'text': ''},
    {'p': 20, 'n': 428.72, 'clip': 'clips/pausa_quiz.mp4',        'label': 'Ligação ao vivo',           'text': ''},
    {'p': 22, 'n': 495.72, 'clip': 'clips/pausa_entrevista.mp4',  'label': 'Entrevista · Programa do Ratinho', 'text': 'Jackeline fala sobre o acidente'},
]


def duration(path):
    out = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path],
                         capture_output=True, text=True, check=True).stdout
    return float(out.strip())


def main():
    narr = json.load(open(TIMING))['duration']
    base = os.path.join(PUB, 'narracao_base.wav')
    os.makedirs(os.path.join(PUB, 'pausas'), exist_ok=True)

    wavs = []
    for i, p in enumerate(PAUSES):
        p['d'] = round(duration(os.path.join(PUB, p['clip'])), 3)
        out = os.path.join(PUB, 'pausas', f'pausa_{i}.wav')
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', os.path.join(PUB, p['clip']), '-vn',
                        '-af', f"loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000,aformat=channel_layouts=stereo,apad=whole_len={round(p['d'] * 48000)},atrim=end_sample={round(p['d'] * 48000)}",
                        '-c:a', 'pcm_s16le', out], check=True)
        got = duration(out)
        assert abs(got - p['d']) < 0.002, (out, got, p['d'])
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

    cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-i', base]
    for w in wavs:
        cmd += ['-i', w]
    cmd += ['-filter_complex', ';'.join(fc), '-map', '[out]', '-c:a', 'pcm_s16le', '-ar', '48000', '-ac', '2',
            os.path.join(PUB, 'narracao.wav')]
    subprocess.run(cmd, check=True)

    total = narr + sum(p['d'] for p in PAUSES)
    json.dump({'narrationDur': narr, 'pauses': PAUSES}, open(os.path.join(ROOT, 'src', 'pauses.json'), 'w'),
              ensure_ascii=False, indent=2)
    got = duration(os.path.join(PUB, 'narracao.wav'))
    print(f'narração base {narr:.3f} s + pausas {total - narr:.3f} s = {total:.3f} s ({total / 60:.2f} min)')
    print(f'faixa final {got:.3f} s')


if __name__ == '__main__':
    main()
