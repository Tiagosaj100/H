import type {CSSProperties, ReactNode} from 'react';
import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Easing,
  Img,
  OffthreadVideo,
  Sequence,
  continueRender,
  delayRender,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import timing from './timing.json';
import {PAUSES, vOf, pauseStartV, nOf, paraStartN} from './timeline';

// Paleta do canal (medida na capa)
const PLUM = '#28012B';
const WINE = '#4B1C32';
const ORANGE = '#FE5B04';
const CREAM = '#FFF9B5';
const MINT = '#74F98E';
const SEPIA = '#C19965';
const FONT = 'PetkovicSans';

const fontHandle = delayRender('carregando fonte');
const fontFace = new FontFace(FONT, `url(${staticFile('fonts/Nunito.ttf')})`, {weight: '200 1000'});
fontFace
  .load()
  .then((f) => {
    (document.fonts as unknown as {add: (x: FontFace) => void}).add(f);
    continueRender(fontHandle);
  })
  .catch((e) => {
    console.error(e);
    continueRender(fontHandle);
  });

type Word = {w: string; s: number; e: number; p: number};
type Para = {p: number; s: number; e: number; n: number; text: string};

const WORDS = timing.words as Word[];
const PARAS = timing.paras as Para[];
const DUR = timing.duration;

// Frases de legenda: quebra em pontuação ou a cada 7 palavras
const PHRASES: {s: number; e: number; idx: number[]}[] = [];
{
  let cur: number[] = [];
  WORDS.forEach((w, i) => {
    cur.push(i);
    const last = i === WORDS.length - 1;
    const sentence = /[.?!]$/.test(w.w);
    const clause = /[,;:]$/.test(w.w);
    if (cur.length >= 7 || sentence || (clause && cur.length >= 4) || last) {
      PHRASES.push({s: WORDS[cur[0]].s, e: w.e, idx: cur});
      cur = [];
    }
  });
}

type Timing = {p?: number; off?: number; at?: number; len?: number};
type Body =
  | {k: 'cover'; title: string; sub: string; mode: 'full' | 'corner'}
  | {k: 'clip'; src: string; label: string; text: string; sound?: boolean}
  | {k: 'photo'; src: string; label: string; caption: string; credit: string; fit?: 'cover' | 'contain'; blur?: boolean}
  | {k: 'hero'; src: string; title: string; sub: string}
  | {k: 'year'; year: string; title: string; sub: string}
  | {k: 'count'; year: string; to: number; label: string; sub: string}
  | {k: 'list'; label: string; title: string; items: string[]}
  | {k: 'timeline'; label: string; title: string; items: [string, string][]}
  | {k: 'albums'; label: string}
  | {k: 'scramble'; src: string; label: string; word: string}
  | {k: 'ctaStart'}
  | {k: 'ctaMid'}
  | {k: 'ctaEnd'};
type Scene = Timing & Body;

// Roteiro visual: 'p' = parágrafo da narração; 'at' = segundo absoluto; 'off' = deslocamento dentro do parágrafo.
const SCENES: Scene[] = [
  // Abertura: sem vinheta de capa. TV, depois a foto dela, com o nome sobre a foto.
  {at: 0, len: 3.2, k: 'clip', src: 'clips/bdc_logo.mp4', label: 'Bom Dia & Cia', text: 'A manhã do SBT, com a Jacky'},
  {at: 3.2, len: 3.2, k: 'clip', src: 'clips/forme_palavra.mp4', label: 'Jogos por telefone', text: 'Palavras embaralhadas na TV aberta'},
  {at: 6.4, len: 3.9, k: 'hero', src: 'photos/selfie.jpg', title: 'Jackeline Petkovic', sub: 'A Jacky'},
  {p: 1, k: 'clip', src: 'clips/bdc_jackie.mp4', label: 'Anos 90', text: 'A companhia de quem acordava cedo'},
  {p: 2, k: 'photo', src: 'photos/fantasia_25anos.jpg', label: 'Fantasia', caption: 'As apresentadoras do Fantasia, 25 anos depois', credit: 'Reprodução de matéria · recorte', fit: 'contain'},
  {p: 3, k: 'list', label: 'Nesta história', title: 'Seis capítulos', items: ['Os primeiros programas', 'As manhãs do SBT', 'A carreira na música', 'Jogos por telefone', 'Um acidente que comoveu o país', 'Trabalho social']},
  {p: 4, k: 'ctaStart'},
  {p: 5, k: 'clip', src: 'clips/fantasia_telefone.mp4', label: 'Fantasia · ligação ao vivo', text: 'Quem estava em casa podia ligar e participar'},
  {p: 6, off: 0, len: 12, k: 'count', year: '1997', to: 12000, label: 'Fantasia · estreia em 1 de dezembro', sub: 'candidatas disputaram uma vaga de apresentadora'},
  {p: 6, off: 12, len: 10, k: 'clip', src: 'clips/fantasia_logo.mp4', label: 'Fantasia · SBT', text: ''},
  {p: 7, off: 0, len: 9, k: 'clip', src: 'clips/fantasia_grupo.mp4', label: 'Fantasia · brincadeira', text: 'Ela comandava as brincadeiras com o público'},
  {p: 7, off: 9, len: 9, k: 'photo', src: 'photos/fantasia_thumb.jpg', label: 'Fantasia', caption: 'Apresentadora do Fantasia', credit: 'Reprodução · recorte', fit: 'contain'},
  {p: 8, off: 0, len: 9, k: 'clip', src: 'clips/bdc_pilot.mp4', label: 'Bom Dia & Cia', text: 'Silvio Santos chamou Jackeline para o programa'},
  {p: 8, off: 9, len: 11, k: 'year', year: '1998', title: 'Bom Dia & Cia', sub: 'Piloto gravado numa quarta · no ar em 21 de setembro'},
  {p: 9, k: 'photo', src: 'photos/eliana_umbrella.jpg', label: 'Antes de Jacky', caption: 'Eliana, apresentadora do Bom Dia & Cia antes de Jackeline', credit: 'Divulgação · recorte', fit: 'contain'},
  {p: 10, k: 'clip', src: 'clips/bdc_jackie.mp4', label: 'Tchurminha', text: 'Auê Auê virou a abertura do programa'},
  {p: 11, off: 0, len: 22, k: 'photo', src: 'photos/veja_2000.jpg', label: 'Veja · junho de 2000', caption: 'Em 2000, a Veja a colocou à frente de Angélica e Eliana', credit: 'Revista Veja, edição 1654 · recorte', fit: 'contain'},
  {p: 11, off: 22, len: 24, k: 'photo', src: 'photos/ensaio_praia.jpg', label: 'Revistas', caption: 'Ensaios de revista', credit: 'Divulgação · recorte', fit: 'contain', blur: true},
  {p: 12, off: 0, len: 11, k: 'photo', src: 'photos/logos_p12.jpg', label: 'Festolândia e Sábado Animado', caption: 'Festolândia, Sábado Animado e Bom Dia & Cia', credit: 'Logos · recorte', fit: 'contain'},
  {p: 12, off: 11, len: 11, k: 'list', label: 'Além do programa', title: 'Outras atrações', items: ['SBT Palace Hotel', 'Hebe Camargo, Dia da Criança (2001)', 'Meu Cunhado e A Praça é Nossa (2002)', 'Teatro: A Bela e a Fera, no Sérgio Cardoso']},
  {p: 12, off: 22, len: 10.6, k: 'photo', src: 'photos/tartaruga_mamae.jpg', label: 'Dublagem', caption: 'A Tartaruga Manuelita (2002) e Mamãe, Virei um Peixe (2003)', credit: 'Cartazes · recorte', fit: 'contain'},
  {p: 13, k: 'ctaMid'},
  {p: 14, k: 'photo', src: 'photos/albuns.jpg', label: 'Discografia', caption: 'Os quatro discos infantis', credit: 'Capas · recorte', fit: 'contain'},
  {p: 15, k: 'list', label: 'Quarto álbum · 2002', title: 'Na Onda da Jacky', items: ['Splish Splash', 'Pega Ladrão', 'Broto Jacaré', 'Delícia Gelada', 'Tumbalacatumba', 'Rap da Paz']},
  {p: 16, k: 'list', label: 'Produtos', title: 'Licenças e brinquedos', items: ['Contrato exclusivo com a Estrela', 'Boneca Maquiadinha da Jacky', 'Bebê no Cavalinho e kit de atividades']},
  {p: 17, k: 'clip', src: 'clips/bdc_2003.mp4', label: '31 de outubro de 2003', text: '"Foi uma decisão da emissora e não cabe questionamento."'},
  {p: 18, off: 0, len: 9, k: 'photo', src: 'photos/didi_poster.jpg', label: 'Cinema · 2003', caption: 'Didi, o Cupido Trapalhão, com Renato Aragão', credit: 'Cartaz · recorte', fit: 'contain'},
  {p: 18, off: 9, len: 4, k: 'year', year: '2003', title: 'Cursinho e Metamorphoses', sub: 'Cursinho do Leão (Band) · Metamorphoses (Record)'},
  {p: 19, k: 'clip', src: 'clips/quiz_phone_1.mp4', label: 'Insônia', text: 'Ligações do público · de 2006 a 2007'},
  {p: 20, off: 0, len: 13, k: 'photo', src: 'photos/logos_p20.jpg', label: 'Emissoras e programas', caption: 'Programas e emissoras de 2008 a 2010', credit: 'Logos · recorte', fit: 'contain'},
  {p: 20, off: 13, len: 26.6, k: 'timeline', label: 'Rádio, TV e internet', title: 'Depois da RedeTV!', items: [['2008', 'Território Livre, na Rede 21'], ['2009', 'Papo Sério, na rádio, depois Boa Tarde, Jacky'], ['2009', 'Espaço Interior, na TV Alphaville'], ['2010', 'Alphamotor, na Record'], ['2010', 'Território com Jackeline Petkovic, na ClicTV']]},
  // Acidente: foto do carro, depois a fala dela na entrevista (áudio original, trechos curtos)
  {p: 21, off: 0, len: 10, k: 'photo', src: 'photos/acidente_carro.jpg', label: '2009 · Acidente', caption: 'O carro do acidente', credit: 'Divulgação · recorte', fit: 'contain', blur: true},
  {p: 21, off: 10, len: 6, k: 'clip', src: 'clips/news_rodoanel.mp4', label: 'Notícia do acidente', text: '', sound: false},
  {p: 21, off: 16, len: 12, k: 'photo', src: 'photos/acidente_carro.jpg', label: 'Rodoanel · 25 de agosto de 2009', caption: 'Ela ficou internada na UTI', credit: 'Divulgação · recorte', fit: 'contain', blur: true},
  {p: 22, off: 0, len: 16, k: 'timeline', label: 'Carreira', title: 'Seguindo em frente', items: [['2010', 'Jurada do Festival da Música Infantil, no Raul Gil'], ['2011', 'Convite do reality A Fazenda, recusado'], ['2011', 'Super Viajante, na CNT'], ['2012', 'Alfinetadas, na CNT']]},
  {p: 22, off: 16, len: 16.3, k: 'photo', src: 'photos/logo_alfinetadas.jpg', label: 'Alfinetadas · CNT', caption: 'Alfinetadas, na CNT', credit: 'Logo · recorte', fit: 'contain'},
  {p: 23, off: 0, len: 10, k: 'photo', src: 'photos/logos_p23.jpg', label: 'Quiz TV e A Chance', caption: 'Quiz TV, na MTV, e A Chance', credit: 'Logos · recorte', fit: 'contain'},
  {p: 23, off: 10, len: 12, k: 'photo', src: 'photos/a_chance.jpg', label: 'A Chance · jogos por telefone', caption: 'O telespectador ligava e respondia ao enigma', credit: 'Recorte de TV', fit: 'contain'},
  {p: 23, off: 22, len: 13, k: 'scramble', src: 'clips/forme_palavra.mp4', label: 'A Chance · jogos por telefone', word: 'TELEFONE'},
  {p: 24, k: 'photo', src: 'photos/plantao_animal.jpg', label: 'Plantão Animal · RedeTV!', caption: 'Plantão Animal, na RedeTV!', credit: 'Divulgação · recorte', fit: 'contain'},
  {p: 25, off: 0, len: 22, k: 'list', label: 'Trabalho social', title: 'Causas', items: ['Jacky Brasil: visitas a comunidades e hospitais', 'Criança ajuda criança (2003), para o GRENDACC, em Jundiaí', 'Madrinha da campanha Amor à criança especial', 'Anjos da Moda (2013) e desfile beneficente da APAE']},
  {p: 25, off: 22, len: 24.7, k: 'photo', src: 'photos/moda_vestido.jpg', label: 'Moda', caption: 'Desfile de moda', credit: 'Foto enviada', fit: 'contain', blur: true},
  {p: 26, k: 'photo', src: 'photos/jacky_cafe.jpg', label: 'Hoje', caption: 'Quase 30 anos de carreira', credit: 'Perfil oficial no Instagram · recorte', fit: 'contain'},
  {p: 27, k: 'cover', mode: 'corner', title: 'Da garota do Fantasia à apresentadora do SBT', sub: ''},
  {p: 28, k: 'ctaEnd'},
];

const FADE = 12;

// ---------- Elementos comuns ----------

const Background: React.FC = () => (
  <AbsoluteFill>
    <AbsoluteFill style={{background: `radial-gradient(ellipse at 50% 35%, ${WINE} 0%, ${PLUM} 72%)`}} />
    <AbsoluteFill
      style={{
        backgroundImage: 'radial-gradient(rgba(255,249,181,0.13) 1.5px, transparent 1.8px)',
        backgroundSize: '26px 26px',
        opacity: 0.6,
      }}
    />
  </AbsoluteFill>
);

const Tag: React.FC<{label: string}> = ({label}) => (
  <div
    style={{
      position: 'absolute',
      left: 72,
      top: 64,
      background: ORANGE,
      color: PLUM,
      fontFamily: FONT,
      fontWeight: 900,
      fontSize: 26,
      letterSpacing: 1,
      padding: '8px 18px',
      borderRadius: 6,
      textTransform: 'uppercase',
    }}
  >
    {label}
  </div>
);

const Caption: React.FC<{text: string; top?: number}> = ({text, top}) => (
  <div
    style={{
      position: 'absolute',
      left: 72,
      right: 72,
      top: top ?? 150,
      fontFamily: FONT,
      fontWeight: 800,
      fontSize: 44,
      lineHeight: 1.18,
      color: CREAM,
      textShadow: '0 3px 10px rgba(0,0,0,0.5)',
    }}
  >
    {text}
  </div>
);

const Credit: React.FC<{text: string}> = ({text}) => (
  <div
    style={{
      position: 'absolute',
      right: 72,
      top: 120,
      fontFamily: FONT,
      fontWeight: 600,
      fontSize: 20,
      color: CREAM,
      opacity: 0.8,
    }}
  >
    {text}
  </div>
);

// Fade de entrada e saída de cada cena
const useFade = (dur: number): number => {
  const f = useCurrentFrame();
  const inn = interpolate(f, [0, FADE], [0, 1], {extrapolateRight: 'clamp', extrapolateLeft: 'clamp'});
  const out = interpolate(f, [dur - FADE, dur], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return Math.min(inn, out);
};

const kenBurns = (dur: number, from = 1.0, to = 1.07): number => {
  const f = useCurrentFrame();
  return interpolate(f, [0, dur], [from, to], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
};

// ---------- Cenas ----------

const CoverFull: React.FC<{dur: number; title: string; sub: string}> = ({dur, title, sub}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const z = kenBurns(dur, 1.0, 1.05);
  const s = spring({frame: f - 10, fps, config: {damping: 200}});
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{transform: `scale(${z})`}}>
        <Img src={staticFile('cover/cover.jpg')} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
      </AbsoluteFill>
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(40,1,43,0.55) 0%, rgba(40,1,43,0.25) 40%, rgba(40,1,43,0.85) 100%)'}} />
      <div style={{position: 'absolute', left: 120, right: 120, bottom: 230, fontFamily: FONT, transform: `translateY(${(1 - s) * 40}px)`, opacity: s}}>
        <div style={{color: CREAM, fontWeight: 900, fontSize: 120, lineHeight: 1, textShadow: '0 6px 24px rgba(0,0,0,0.5)'}}>{title}</div>
        <div style={{marginTop: 18, display: 'inline-block', background: ORANGE, color: PLUM, fontWeight: 900, fontSize: 40, padding: '10px 22px', borderRadius: 8}}>{sub}</div>
      </div>
    </AbsoluteFill>
  );
};

const CoverCorner: React.FC<{dur: number; title: string}> = ({dur, title}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const z = kenBurns(dur, 1.0, 1.04);
  const s = spring({frame: f - 6, fps, config: {damping: 200}});
  return (
    <AbsoluteFill>
      <div style={{position: 'absolute', left: 72, top: 260, width: 900, height: 506, borderRadius: 14, overflow: 'hidden', border: `4px solid ${ORANGE}`, transform: `scale(${s * z})`}}>
        <Img src={staticFile('cover/cover.jpg')} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
      </div>
      <div style={{position: 'absolute', left: 1030, right: 72, top: 300, fontFamily: FONT, color: CREAM, fontWeight: 900, fontSize: 72, lineHeight: 1.08, opacity: s}}>
        {title}
      </div>
      <div style={{position: 'absolute', left: 1030, top: 560, background: MINT, color: PLUM, fontFamily: FONT, fontWeight: 900, fontSize: 34, padding: '10px 20px', borderRadius: 8, opacity: s}}>
        DOSSIÊ NOSTALGIA
      </div>
    </AbsoluteFill>
  );
};

const Clip: React.FC<{dur: number; src: string; label: string; text: string; sound?: boolean}> = ({dur, src, label, text, sound}) => {
  const f = useCurrentFrame();
  const z = kenBurns(dur, 1.0, 1.03);
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{transform: `scale(${z})`}}>
        <OffthreadVideo src={staticFile(src)} muted={!sound} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
      </AbsoluteFill>
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(40,1,43,0.0) 55%, rgba(40,1,43,0.7) 100%)'}} />
      <Tag label={label} />
      {text ? (
        <div style={{position: 'absolute', left: 72, top: 150, maxWidth: 1300, background: 'rgba(40,1,43,0.72)', borderRadius: 12, padding: '10px 22px', fontFamily: FONT, fontWeight: 800, fontSize: 40, lineHeight: 1.2, color: CREAM, opacity: interpolate(f, [8, 20], [0, 1], {extrapolateRight: 'clamp'})}}>
          {text}
        </div>
      ) : null}
      <div style={{position: 'absolute', right: 72, bottom: 210, fontFamily: FONT, fontSize: 20, color: CREAM, opacity: 0.8}}>Trecho de arquivo</div>
    </AbsoluteFill>
  );
};

const Photo: React.FC<{dur: number; src: string; label: string; caption: string; credit: string; fit?: 'cover' | 'contain'; blur?: boolean}> = ({dur, src, label, caption, credit, fit, blur}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const z = kenBurns(dur, 1.0, 1.05);
  const s = spring({frame: f - 4, fps, config: {damping: 200}});
  return (
    <AbsoluteFill>
      {blur ? (
        <AbsoluteFill style={{overflow: 'hidden'}}>
          <Img src={staticFile(src)} style={{width: '100%', height: '100%', objectFit: 'cover', filter: 'blur(30px) brightness(0.5)', transform: 'scale(1.2)'}} />
        </AbsoluteFill>
      ) : null}
      <div
        style={{
          position: 'absolute',
          left: 380,
          right: 380,
          top: 170,
          bottom: 210,
          background: CREAM,
          padding: 14,
          borderRadius: 10,
          boxShadow: '0 20px 60px rgba(0,0,0,0.55)',
          transform: `scale(${s * 0.98 + 0.02}) rotate(${(1 - s) * -1.5}deg)`,
        }}
      >
        <div style={{width: '100%', height: '100%', overflow: 'hidden', borderRadius: 4, background: PLUM}}>
          <Img src={staticFile(src)} style={{width: '100%', height: '100%', objectFit: fit ?? 'cover', transform: `scale(${z})`}} />
        </div>
      </div>
      <Tag label={label} />
      <div style={{position: 'absolute', left: 380, right: 380, bottom: 150, fontFamily: FONT, fontWeight: 800, fontSize: 34, color: CREAM, textAlign: 'center'}}>{caption}</div>
      <Credit text={credit} />
    </AbsoluteFill>
  );
};

const Hero: React.FC<{dur: number; src: string; title: string; sub: string}> = ({dur, src, title, sub}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const z = kenBurns(dur, 1.0, 1.06);
  const s = spring({frame: f - 3, fps, config: {damping: 200}});
  return (
    <AbsoluteFill style={{fontFamily: FONT}}>
      <AbsoluteFill style={{overflow: 'hidden'}}>
        <Img src={staticFile(src)} style={{width: '100%', height: '100%', objectFit: 'cover', filter: 'blur(28px) brightness(0.55)', transform: 'scale(1.15)'}} />
      </AbsoluteFill>
      <div style={{position: 'absolute', left: 1040, top: 60, width: 640, height: 960, borderRadius: 16, overflow: 'hidden', border: `5px solid ${ORANGE}`, boxShadow: '0 24px 70px rgba(0,0,0,0.6)', transform: `scale(${(0.97 + s * 0.03) * z})`}}>
        <Img src={staticFile(src)} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
      </div>
      <div style={{position: 'absolute', left: 120, top: 380, width: 820, opacity: s, transform: `translateX(${(1 - s) * -40}px)`}}>
        <div style={{color: CREAM, fontWeight: 900, fontSize: 120, lineHeight: 1.02, textShadow: '0 6px 24px rgba(0,0,0,0.6)'}}>{title}</div>
        <div style={{marginTop: 24, display: 'inline-block', background: ORANGE, color: PLUM, fontWeight: 900, fontSize: 44, padding: '10px 24px', borderRadius: 8}}>{sub}</div>
      </div>
    </AbsoluteFill>
  );
};

const Year: React.FC<{dur: number; year: string; title: string; sub: string}> = ({dur, year, title, sub}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame: f - 2, fps, config: {damping: 180}});
  const s2 = spring({frame: f - 14, fps, config: {damping: 200}});
  const dims = interpolate(f, [dur - 20, dur], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', fontFamily: FONT, opacity: dims}}>
      <div style={{position: 'absolute', fontSize: 420, fontWeight: 900, color: 'transparent', WebkitTextStroke: `3px ${ORANGE}`, opacity: 0.35, transform: `scale(${0.9 + s * 0.1})`}}>{year}</div>
      <div style={{textAlign: 'center', transform: `translateY(${(1 - s2) * 30}px)`, opacity: s2}}>
        <div style={{color: ORANGE, fontWeight: 900, fontSize: 96, lineHeight: 1.05}}>{title}</div>
        <div style={{marginTop: 26, color: CREAM, fontWeight: 700, fontSize: 46, lineHeight: 1.3, maxWidth: 1300}}>{sub}</div>
      </div>
    </AbsoluteFill>
  );
};

const Count: React.FC<{dur: number; year: string; to: number; label: string; sub: string}> = ({dur, year, to, label, sub}) => {
  const f = useCurrentFrame();
  const v = Math.round(
    interpolate(f, [12, 96], [0, to], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)}),
  );
  const s = spring({frame: f - 2, fps: 30, config: {damping: 200}});
  return (
    <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', fontFamily: FONT}}>
      <div style={{textAlign: 'center', opacity: s}}>
        <Tag label={year} />
        <div style={{color: CREAM, fontWeight: 900, fontSize: 260, lineHeight: 1}}>{v.toLocaleString('pt-BR')}</div>
        <div style={{marginTop: 10, color: ORANGE, fontWeight: 900, fontSize: 56}}>{label}</div>
        <div style={{marginTop: 14, color: CREAM, fontWeight: 700, fontSize: 40}}>{sub}</div>
      </div>
    </AbsoluteFill>
  );
};

const ListScene: React.FC<{dur: number; label: string; title: string; items: string[]}> = ({label, title, items}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame: f - 2, fps, config: {damping: 200}});
  return (
    <AbsoluteFill style={{fontFamily: FONT}}>
      <Tag label={label} />
      <div style={{position: 'absolute', left: 120, top: 210, color: CREAM, fontWeight: 900, fontSize: 90, opacity: s, transform: `translateX(${(1 - s) * -40}px)`}}>{title}</div>
      <div style={{position: 'absolute', left: 120, right: 120, top: 360, display: 'flex', flexDirection: 'column', gap: 18}}>
        {items.map((it, i) => {
          const d = 18 + i * 14;
          const a = spring({frame: f - d, fps, config: {damping: 200}});
          return (
            <div key={i} style={{display: 'flex', alignItems: 'center', gap: 24, opacity: a, transform: `translateX(${(1 - a) * 60}px)`}}>
              <div style={{minWidth: 64, height: 64, borderRadius: 32, background: i % 2 ? MINT : ORANGE, color: PLUM, fontWeight: 900, fontSize: 32, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>{i + 1}</div>
              <div style={{color: CREAM, fontWeight: 800, fontSize: 48, lineHeight: 1.2}}>{it}</div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

const Timeline: React.FC<{dur: number; label: string; title: string; items: [string, string][]}> = ({label, title, items}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame: f - 2, fps, config: {damping: 200}});
  return (
    <AbsoluteFill style={{fontFamily: FONT}}>
      <Tag label={label} />
      <div style={{position: 'absolute', left: 120, top: 210, color: CREAM, fontWeight: 900, fontSize: 90, opacity: s}}>{title}</div>
      <div style={{position: 'absolute', left: 150, top: 380, bottom: 260, width: 6, background: `linear-gradient(${ORANGE}, ${MINT})`, opacity: s}} />
      <div style={{position: 'absolute', left: 200, right: 120, top: 360, display: 'flex', flexDirection: 'column', gap: 26}}>
        {items.map(([year, text], i) => {
          const a = spring({frame: f - (20 + i * 16), fps, config: {damping: 200}});
          return (
            <div key={i} style={{display: 'flex', alignItems: 'center', gap: 30, opacity: a, transform: `translateX(${(1 - a) * 50}px)`}}>
              <div style={{color: ORANGE, fontWeight: 900, fontSize: 60, minWidth: 220}}>{year}</div>
              <div style={{color: CREAM, fontWeight: 800, fontSize: 44, lineHeight: 1.2}}>{text}</div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

const Albums: React.FC<{label: string}> = ({label}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const cards = [
    {t: 'Jacky, Yes!', y: '1º disco', c: ORANGE},
    {t: 'O Circo Encantado da Jacky', y: '1999 · disco de ouro em dois meses', c: MINT},
    {t: 'Amor Virtual', y: '3º disco · 2000', c: CREAM},
    {t: 'Na Onda da Jacky', y: '2002 · Sum Records', c: SEPIA},
  ];
  return (
    <AbsoluteFill style={{fontFamily: FONT}}>
      <Tag label={label} />
      <div style={{position: 'absolute', left: 120, right: 120, top: 300, display: 'flex', gap: 34}}>
        {cards.map((c, i) => {
          const a = spring({frame: f - (6 + i * 12), fps, config: {damping: 200}});
          return (
            <div key={i} style={{flex: 1, height: 520, background: c.c, borderRadius: 14, padding: 34, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', transform: `translateY(${(1 - a) * 80}px) rotate(${(i % 2 ? 1 : -1) * (1 - a) * 6}deg)`, opacity: a, boxShadow: '0 16px 40px rgba(0,0,0,0.45)'}}>
              <div style={{color: PLUM, fontWeight: 900, fontSize: 60, lineHeight: 1.05}}>{c.t}</div>
              <div style={{color: PLUM, fontWeight: 700, fontSize: 30}}>{c.y}</div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

const ALPH = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const Scramble: React.FC<{dur: number; src: string; label: string; word: string}> = ({dur, src, label, word}) => {
  const f = useCurrentFrame();
  const revealStart = 20;
  const revealEvery = 9;
  const revealed = Math.max(0, Math.min(word.length, Math.floor((f - revealStart) / revealEvery)));
  return (
    <AbsoluteFill>
      <AbsoluteFill>
        <OffthreadVideo src={staticFile(src)} muted style={{width: '100%', height: '100%', objectFit: 'cover'}} />
      </AbsoluteFill>
      <AbsoluteFill style={{background: 'rgba(40,1,43,0.45)'}} />
      <Tag label={label} />
      <div style={{position: 'absolute', left: 0, right: 0, top: 380, textAlign: 'center', fontFamily: FONT, fontWeight: 900, fontSize: 150, letterSpacing: 14}}>
        {word.split('').map((ch, i) => {
          const shown = i < revealed ? ch : ALPH[(f * 7 + i * 11 + (f >> 1)) % 26];
          return (
            <span key={i} style={{color: i < revealed ? ORANGE : CREAM, textShadow: '0 6px 20px rgba(0,0,0,0.6)'}}>
              {shown}
            </span>
          );
        })}
      </div>
      <div style={{position: 'absolute', left: 0, right: 0, top: 610, textAlign: 'center', fontFamily: FONT, fontWeight: 700, fontSize: 40, color: CREAM}}>
        Forme a palavra e ligue para participar
      </div>
    </AbsoluteFill>
  );
};

const PulseBtn: React.FC<{text: string; bg: string; delay: number}> = ({text, bg, delay}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const a = spring({frame: f - delay, fps, config: {damping: 14}});
  const pulse = 1 + 0.035 * Math.sin((f - delay) / 6);
  return (
    <div style={{background: bg, color: PLUM, fontFamily: FONT, fontWeight: 900, fontSize: 50, padding: '22px 40px', borderRadius: 14, transform: `scale(${a * pulse})`, boxShadow: '0 12px 30px rgba(0,0,0,0.45)'}}>
      {text}
    </div>
  );
};

const CtaStart: React.FC<{dur: number}> = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame: f - 2, fps, config: {damping: 200}});
  return (
    <AbsoluteFill style={{fontFamily: FONT}}>
      <AbsoluteFill>
        <OffthreadVideo src={staticFile('clips/quiz_phone_1.mp4')} muted style={{width: '100%', height: '100%', objectFit: 'cover'}} />
      </AbsoluteFill>
      <AbsoluteFill style={{background: 'linear-gradient(90deg, rgba(40,1,43,0.92) 0%, rgba(40,1,43,0.55) 55%, rgba(40,1,43,0.25) 100%)'}} />
      <div style={{position: 'absolute', left: 120, top: 330, color: CREAM, fontWeight: 900, fontSize: 96, lineHeight: 1.05, opacity: s, transform: `translateX(${(1 - s) * -40}px)`}}>Antes de começar</div>
      <div style={{position: 'absolute', left: 120, top: 500, color: CREAM, fontWeight: 700, fontSize: 40, opacity: s}}>Ajuda o vídeo a chegar a mais gente</div>
      <div style={{position: 'absolute', left: 120, top: 600, display: 'flex', gap: 26}}>
        <PulseBtn text="DEIXA O LIKE" bg={ORANGE} delay={14} />
        <PulseBtn text="INSCREVA-SE" bg={MINT} delay={26} />
      </div>
    </AbsoluteFill>
  );
};

const CtaMid: React.FC = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame: f - 2, fps, config: {damping: 180}});
  return (
    <AbsoluteFill style={{fontFamily: FONT}}>
      <div style={{position: 'absolute', left: 90, top: 210, width: 820, height: 461, borderRadius: 16, overflow: 'hidden', border: `5px solid ${ORANGE}`, transform: `scale(${0.92 + s * 0.08}) rotate(${(1 - s) * -2}deg)`, boxShadow: '0 22px 60px rgba(0,0,0,0.5)'}}>
        <Img src={staticFile('cover/cover.jpg')} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
      </div>
      <div style={{position: 'absolute', left: 980, right: 90, top: 250, color: CREAM, fontWeight: 900, fontSize: 92, lineHeight: 1.05, opacity: s}}>Está gostando até aqui?</div>
      <div style={{position: 'absolute', left: 980, right: 90, top: 470, color: CREAM, fontWeight: 700, fontSize: 40, lineHeight: 1.3, opacity: s}}>Então deixa o like e se inscreve no canal para não perder os próximos capítulos.</div>
      <div style={{position: 'absolute', left: 980, top: 650, display: 'flex', gap: 26}}>
        <PulseBtn text="DEIXA O LIKE" bg={ORANGE} delay={16} />
        <PulseBtn text="INSCREVA-SE" bg={MINT} delay={28} />
      </div>
    </AbsoluteFill>
  );
};

const CtaEnd: React.FC = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const z = kenBurns(600, 1.0, 1.04);
  const s = spring({frame: f - 4, fps, config: {damping: 200}});
  return (
    <AbsoluteFill style={{fontFamily: FONT}}>
      <AbsoluteFill style={{transform: `scale(${z})`}}>
        <Img src={staticFile('cover/cover.jpg')} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
      </AbsoluteFill>
      <AbsoluteFill style={{background: 'linear-gradient(90deg, rgba(40,1,43,0.9) 0%, rgba(40,1,43,0.4) 60%, rgba(40,1,43,0.1) 100%)'}} />
      <div style={{position: 'absolute', left: 120, top: 250, opacity: s, transform: `translateX(${(1 - s) * -40}px)`}}>
        <div style={{display: 'inline-block', background: ORANGE, color: PLUM, fontWeight: 900, fontSize: 44, padding: '12px 26px', borderRadius: 8}}>NOVOS VÍDEOS TODOS OS DIAS</div>
        <div style={{marginTop: 30, color: CREAM, fontWeight: 900, fontSize: 84, lineHeight: 1.05, maxWidth: 900, textShadow: '0 4px 18px rgba(0,0,0,0.6)'}}>Inscreva-se e ative o sininho</div>
      </div>
      <div style={{position: 'absolute', left: 120, top: 640, display: 'flex', gap: 26}}>
        <PulseBtn text="DEIXA O LIKE" bg={ORANGE} delay={18} />
        <PulseBtn text="INSCREVA-SE" bg={MINT} delay={30} />
      </div>
      <div style={{position: 'absolute', left: 120, top: 110, color: CREAM, fontWeight: 600, fontSize: 20, opacity: 0.85}}>
        Fontes: Wikipédia (pt), Folha, Tribuna e matérias da época · imagens em divulgação ou de perfis oficiais, em recortes curtos
      </div>
    </AbsoluteFill>
  );
};

const SceneView: React.FC<{scene: Scene; dur: number}> = ({scene, dur}) => {
  const op = useFade(dur);
  let body: ReactNode = null;
  switch (scene.k) {
    case 'cover':
      body = scene.mode === 'full' ? <CoverFull dur={dur} title={scene.title} sub={scene.sub} /> : <CoverCorner dur={dur} title={scene.title} />;
      break;
    case 'clip':
      body = <Clip dur={dur} src={scene.src} label={scene.label} text={scene.text} sound={scene.sound} />;
      break;
    case 'photo':
      body = <Photo dur={dur} src={scene.src} label={scene.label} caption={scene.caption} credit={scene.credit} fit={scene.fit} blur={scene.blur} />;
      break;
    case 'hero':
      body = <Hero dur={dur} src={scene.src} title={scene.title} sub={scene.sub} />;
      break;
    case 'year':
      body = <Year dur={dur} year={scene.year} title={scene.title} sub={scene.sub} />;
      break;
    case 'count':
      body = <Count dur={dur} year={scene.year} to={scene.to} label={scene.label} sub={scene.sub} />;
      break;
    case 'list':
      body = <ListScene dur={dur} label={scene.label} title={scene.title} items={scene.items} />;
      break;
    case 'timeline':
      body = <Timeline dur={dur} label={scene.label} title={scene.title} items={scene.items} />;
      break;
    case 'albums':
      body = <Albums label={scene.label} />;
      break;
    case 'scramble':
      body = <Scramble dur={dur} src={scene.src} label={scene.label} word={scene.word} />;
      break;
    case 'ctaStart':
      body = <CtaStart dur={dur} />;
      break;
    case 'ctaMid':
      body = <CtaMid />;
      break;
    case 'ctaEnd':
      body = <CtaEnd />;
      break;
  }
  return <AbsoluteFill style={{opacity: op}}>{body}</AbsoluteFill>;
};

const PauseView: React.FC<{clip: string; label: string; text: string}> = ({clip, label, text}) => {
  const f = useCurrentFrame();
  const fade = interpolate(f, [0, 8], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill style={{background: PLUM, opacity: fade}}>
      <AbsoluteFill>
        <OffthreadVideo src={staticFile(clip)} muted style={{width: '100%', height: '100%', objectFit: 'cover'}} />
      </AbsoluteFill>
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(40,1,43,0.0) 55%, rgba(40,1,43,0.7) 100%)'}} />
      <Tag label={label} />
      <div style={{position: 'absolute', right: 72, top: 60, fontFamily: FONT, fontSize: 22, color: CREAM, opacity: 0.85}}>Som original do trecho</div>
      {text ? (
        <div style={{position: 'absolute', left: 72, bottom: 150, background: 'rgba(40,1,43,0.72)', borderRadius: 12, padding: '10px 22px', fontFamily: FONT, fontWeight: 800, fontSize: 40, color: CREAM}}>
          {text}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

const Captions: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = nOf(frame / fps) ?? -10;
  const ph = PHRASES.find((p) => t >= p.s - 0.15 && t <= p.e + 0.35);
  if (!ph) return null;
  let active = -1;
  ph.idx.forEach((i) => {
    if (t >= WORDS[i].s) active = i;
  });
  const fadeIn = interpolate(t, [ph.s - 0.15, ph.s + 0.05], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const fadeOut = interpolate(t, [ph.e + 0.2, ph.e + 0.35], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const style: CSSProperties = {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 58,
    display: 'flex',
    justifyContent: 'center',
    opacity: Math.min(fadeIn, fadeOut),
  };
  return (
    <div style={style}>
      <div
        style={{
          background: 'rgba(40,1,43,0.72)',
          borderRadius: 12,
          padding: '10px 24px',
          maxWidth: 1300,
          fontFamily: FONT,
          fontWeight: 700,
          fontSize: 34,
          lineHeight: 1.25,
          color: CREAM,
          textAlign: 'center',
        }}
      >
        {ph.idx.map((i) => (
          <span key={i} style={{color: i === active ? ORANGE : CREAM}}>
            {WORDS[i].w + ' '}
          </span>
        ))}
      </div>
    </div>
  );
};

const Watermark: React.FC = () => (
  <div
    style={{
      position: 'absolute',
      right: 72,
      top: 64,
      fontFamily: FONT,
      fontWeight: 900,
      fontSize: 24,
      letterSpacing: 2,
      color: CREAM,
      opacity: 0.85,
    }}
  >
    DOSSIÊ NOSTALGIA
  </div>
);

export const Petkovic: React.FC = () => {
  const {fps, durationInFrames} = useVideoConfig();
  const startOf = (s: Scene): number => (s.at !== undefined ? s.at : vOf(paraStartN(s.p ?? 0, PARAS[s.p ?? 0].s) + (s.off ?? 0)));
  const items = SCENES.map((s) => ({s, from: Math.round(startOf(s) * fps)})).sort((a, b) => a.from - b.from);
  return (
    <AbsoluteFill style={{fontFamily: FONT, color: CREAM}}>
      <Background />
      {items.map((it, i) => {
        const next = i + 1 < items.length ? items[i + 1].from : durationInFrames;
        const len = Math.max(1, it.s.len !== undefined ? Math.round(it.s.len * fps) : next - it.from);
        return (
          <Sequence key={i} from={it.from} durationInFrames={len}>
            <SceneView scene={it.s} dur={len} />
          </Sequence>
        );
      })}
      {PAUSES.map((q, i) => (
        <Sequence key={'pausa' + i} from={Math.round(pauseStartV(q) * fps)} durationInFrames={Math.round(q.d * fps)}>
          <PauseView clip={q.clip} label={q.label} text={q.text} />
        </Sequence>
      ))}
      <Watermark />
      <Captions />
      <Audio src={staticFile('narracao.wav')} />
    </AbsoluteFill>
  );
};
