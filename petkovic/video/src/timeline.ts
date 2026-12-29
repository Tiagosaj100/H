import timing from './timing.json';
import pausesFile from './pauses.json';

export type Pause = {p: number; n: number; d: number; clip: string; label: string; text: string};

// Pausas ordenadas pela posição na narração. Em cada pausa a fala para e entra o áudio original do trecho.
export const PAUSES: Pause[] = [...(pausesFile.pauses as Pause[])].sort((a, b) => a.n - b.n);
export const NARR_DUR: number = timing.duration;
export const TOTAL_SEC: number = NARR_DUR + PAUSES.reduce((s, q) => s + q.d, 0);
export const TOTAL_FRAMES: number = Math.ceil(TOTAL_SEC * 30);

// Segundo da narração -> segundo do vídeo (depois de cada pausa, o tempo avança).
export function vOf(nt: number): number {
  let v = nt;
  for (const q of PAUSES) if (q.n <= nt) v += q.d;
  return v;
}

// Início da pausa no vídeo.
export function pauseStartV(q: Pause): number {
  return q.n + PAUSES.filter((o) => o.n < q.n).reduce((s, o) => s + o.d, 0);
}

// Segundo do vídeo -> segundo da narração. Devolve null durante uma pausa (sem legenda).
export function nOf(vt: number): number | null {
  let off = 0;
  for (const q of PAUSES) {
    const vs = q.n + off;
    if (vt < vs) break;
    if (vt < vs + q.d) return null;
    off += q.d;
  }
  return vt - off;
}

// Início de um parágrafo na narração. Se há pausa antes dele, a cena começa no ponto da pausa.
export function paraStartN(p: number, paraS: number): number {
  const q = PAUSES.find((o) => o.p === p);
  return q ? q.n : paraS - 0.3;
}
