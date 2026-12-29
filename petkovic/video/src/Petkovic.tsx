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
import {PAUSES, vOf, pauseStartV, nOf} from './timeline';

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

const WORDS = timing.words as Word[];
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

// Grafia do programa na legenda: "Alfinetadas" (roteiro). O áudio ainda diz "Alfinetas" até a narração ser regenerada.
const shownWord = (w: string): string => w.replace(/Alfinetas/g, 'Alfinetadas');

// ---------- Roteiro de cenas ----------
// Cada cena começa numa palavra-gatilho da narração (segundo `n`, na narração). Sem `len`, a cena vai até a próxima.
// Lacunas sem material viram fotos do acervo (FILL), para nenhum quadro ficar parado por mais de 4 s.

type Body = {len?: number} & (
  | {k: 'coverCorner'; title: string}
  | {k: 'clip'; src: string; label: string; text: string; sound?: boolean; from?: number}
  | {k: 'photo'; src: string; label: string; caption: string; credit: string; fit?: 'cover' | 'contain'; blur?: boolean}
  | {k: 'hero'; src: string; title: string; sub: string}
  | {k: 'year'; year: string; title: string; sub: string}
  | {k: 'count'; year: string; to: number; label: string; sub: string}
  | {k: 'list'; label: string; title: string; items: string[]}
  | {k: 'timeline'; label: string; title: string; items: [string, string][]}
  | {k: 'scramble'; src: string; label: string; word: string}
  | {k: 'card'; title: string; sub: string}
  | {k: 'ctaEnd'}
);
type Anchor = Body & {n: number};

const ANCH: Anchor[] = [
  // Abertura: jogo por telefone, depois o nome
  {n: 0, len: 4.1, k: 'clip', src: 'clips/forme_palavra.mp4', label: 'Jogo por telefone', text: 'Tarde da noite…'},
  {n: 4.9, len: 3.9, k: 'clip', src: 'clips/puzzle_intro.mp4', label: 'Palavras embaralhadas', text: ''},
  {n: 8.8, len: 2.9, k: 'hero', src: 'photos/selfie.jpg', title: 'Você conhece esse sorriso?', sub: 'Jackeline Petkovic'},
  {n: 11.7, len: 4.4, k: 'clip', src: 'clips/bdc_jackie.mp4', label: 'Anos 90', text: ''},
  {n: 16.3, len: 4.0, k: 'clip', src: 'clips/bdc_logo.mp4', label: 'Bom Dia & Cia', text: 'Quem acordava cedo'},
  {n: 20.3, len: 2.6, k: 'card', title: 'Bom Dia & Cia', sub: 'As manhãs do SBT'},
  {n: 22.9, len: 3.6, k: 'hero', src: 'photos/fantasia_thumb.jpg', title: 'JACKELINE PETKOVIC', sub: 'a Jacky'},
  {n: 26.5, len: 3.0, k: 'card', title: 'São Paulo · 10/11/1980', sub: 'Ela nasceu em São Paulo'},
  {n: 29.5, len: 3.6, k: 'photo', src: 'photos/fantasia_25anos.jpg', label: 'Apresentadora infantil', caption: 'As apresentadoras do Fantasia, 25 anos depois', credit: 'Reprodução de matéria · recorte', fit: 'contain'},
  {n: 33.1, len: 3.6, k: 'photo', src: 'photos/albuns.jpg', label: 'Discografia', caption: 'Os quatro discos infantis', credit: 'Capas · recorte', fit: 'contain'},
  {n: 36.7, len: 3.5, k: 'card', title: 'Muito além do SBT', sub: ''},
  {n: 40.2, len: 4.0, k: 'photo', src: 'photos/jacky_cafe.jpg', label: 'Hoje', caption: 'Hoje, você vai conhecer essa trajetória', credit: 'Perfil oficial no Instagram · recorte', fit: 'contain'},
  {n: 44.2, len: 4.0, k: 'clip', src: 'clips/fantasia_logo.mp4', label: 'Primeiros programas', text: ''},
  {n: 48.2, len: 4.0, k: 'clip', src: 'clips/bdc_pilot.mp4', label: 'Manhãs de sucesso', text: ''},
  {n: 52.2, len: 3.5, k: 'card', title: 'Carreira na música', sub: 'Quatro discos infantis'},
  {n: 55.7, len: 1.8, k: 'card', title: 'Jogos por telefone', sub: 'Na televisão aberta'},
  // CTA de canto em 57,5 s (sobreposto, ver CORNER_CTAS)
  {n: 57.5, len: 4.0, k: 'photo', src: 'photos/jacky_tchurminha.jpg', label: '', caption: '', credit: '', fit: 'contain'},
  {n: 61.5, len: 4.0, k: 'photo', src: 'photos/fantasia_grupo.jpg', label: 'Fantasia', caption: 'As apresentadoras do Fantasia', credit: 'Foto enviada', fit: 'contain'},
  {n: 65.5, len: 5.9, k: 'clip', src: 'clips/fantasia_grupo.mp4', label: 'Fantasia · brincadeira', text: ''},

  // Bloco B: a TV dos anos 90 e o telefone
  {n: 71.4, len: 2.4, k: 'card', title: 'A televisão aberta', sub: 'Tinha outra relação com o público'},
  {n: 73.8, len: 4.0, k: 'clip', src: 'clips/fantasia_telefone.mp4', label: 'Fantasia · ligação ao vivo', text: ''},
  {n: 77.8, len: 3.0, k: 'card', title: 'Quem estava em casa ligava', sub: 'E torcia para ser o escolhido'},
  {n: 80.8, len: 4.0, k: 'clip', src: 'clips/quiz_phone_2.mp4', label: 'Jogos por telefone', text: ''},
  {n: 84.8, len: 4.3, k: 'card', title: 'O telefone fazia parte da brincadeira', sub: ''},
  {n: 89.1, len: 4.0, k: 'clip', src: 'clips/fantasia_logo.mp4', label: 'Fantasia · SBT', text: ''},
  {n: 93.1, len: 4.0, k: 'year', year: '1997', title: 'Fantasia', sub: 'Estreia em 1º de dezembro'},
  {n: 97.1, len: 4.4, k: 'photo', src: 'photos/fantasia_grupo.jpg', label: 'Fantasia · 1997', caption: 'Brincadeiras com o público, pelo telefone', credit: 'Foto enviada', fit: 'contain'},
  {n: 101.5, len: 3.7, k: 'count', year: '1997', to: 12000, label: 'candidatas', sub: 'disputaram uma vaga de apresentadora'},
  {n: 105.2, len: 1.5, k: 'card', title: 'Estreia: 1º de dezembro de 1997', sub: ''},
  {n: 106.7, len: 3.9, k: 'photo', src: 'photos/fantasia_thumb.jpg', label: 'Fantasia · 1997', caption: 'Ao lado de Adriana Colin, Débora Rodrigues e Valéria Balbi', credit: 'Foto enviada', fit: 'contain'},
  // PAUSA 1 (110,6 s): jogo do Fantasia com som original
  {n: 111.6, len: 4.0, k: 'clip', src: 'clips/fantasia_jogo.mp4', label: 'Fantasia · painel', text: ''},
  {n: 115.6, len: 4.5, k: 'photo', src: 'photos/fantasia_thumb.jpg', label: 'Folha · 1997', caption: 'Uma reportagem da época a descreveu como loira e meiga', credit: 'Foto enviada', fit: 'contain'},
  {n: 120.1, len: 4.1, k: 'card', title: '"Loira e meiga"', sub: 'Folha da época'},

  // Bloco C: o convite, o Bom Dia & Cia
  {n: 124.2, len: 3.0, k: 'card', title: 'O convite que mudou a carreira', sub: ''},
  {n: 127.2, len: 4.1, k: 'photo', src: 'photos/fantasia_25anos.jpg', label: 'Fantasia', caption: '', credit: '', fit: 'contain'},
  {n: 131.3, len: 4.0, k: 'clip', src: 'clips/bdc_pilot.mp4', from: 2.5, label: 'Bom Dia & Cia · piloto', text: 'Silvio Santos chamou Jackeline'},
  {n: 135.3, len: 5.7, k: 'photo', src: 'photos/eliana_umbrella.jpg', label: 'Eliana', caption: 'Eliana, apresentadora da época', credit: 'Divulgação · recorte', fit: 'contain'},
  {n: 141.0, len: 4.0, k: 'year', year: '1998', title: 'Bom Dia & Cia', sub: 'Piloto numa quarta · no ar na segunda, 21 de setembro'},
  {n: 145.0, len: 5.0, k: 'card', title: '21 de setembro de 1998', sub: 'No ar, na segunda-feira seguinte'},
  {n: 150.2, len: 4.0, k: 'photo', src: 'photos/eliana_1997.jpg', label: 'Eliana → Record', caption: 'Eliana deixou o SBT para ir para a Record', credit: 'Foto enviada', fit: 'contain'},
  {n: 154.2, len: 4.2, k: 'photo', src: 'photos/jacky_tchurminha.jpg', label: 'Sozinha no comando', caption: 'Jackeline ficou sozinha no comando', credit: 'Foto enviada', fit: 'contain'},
  {n: 158.4, len: 4.0, k: 'clip', src: 'clips/bdc_2003.mp4', label: 'Mesmo cenário', text: 'Mesmo cenário, nova apresentadora'},
  {n: 162.4, len: 4.5, k: 'card', title: 'Impossível mudar de uma hora para outra', sub: 'Disse um dos diretores'},
  {n: 166.9, len: 2.6, k: 'photo', src: 'photos/eliana_umbrella.jpg', label: 'Eliana', caption: 'A própria Eliana comentou na imprensa', credit: '', fit: 'contain'},
  {n: 169.5, len: 2.5, k: 'card', title: 'O programa continuava igual', sub: ''},
  {n: 172.0, len: 2.8, k: 'card', title: 'O público, porém, deu a resposta', sub: ''},
  {n: 174.8, len: 4.8, k: 'card', title: 'Auê Auê', sub: '2º disco de Jacky · tema de abertura'},
  // PAUSA 2 (179,6 s): abertura do Bom Dia & Cia com o Auê Auê
  {n: 179.6, len: 4.0, k: 'photo', src: 'photos/jacky_tchurminha.jpg', label: 'Tchurminha', caption: 'Com um jeito doce e energético', credit: 'Foto enviada', fit: 'contain'},
  {n: 183.6, len: 1.8, k: 'photo', src: 'photos/ensaio_toalha.jpg', label: '', caption: '', credit: '', fit: 'contain'},
  {n: 185.4, len: 4.0, k: 'card', title: 'Tchurminha', sub: 'Os fãs eram chamados assim'},
  {n: 189.4, len: 4.0, k: 'photo', src: 'photos/selfie.jpg', label: 'Despedida', caption: 'Um beijinho na pontinha do nariz e outro no coração', credit: '', fit: 'contain'},
  {n: 193.4, len: 4.0, k: 'clip', src: 'clips/bdc_jackie.mp4', from: 1, label: 'Olha o desenho!', text: 'Antes de cada desenho, ela avisava'},

  // Bloco C: audiência, Estadão, revistas
  {n: 197.5, len: 2.7, k: 'photo', src: 'photos/veja_2000.jpg', label: 'Veja · junho de 2000', caption: 'Em 2000, a Veja a colocou à frente de Angélica e Eliana', credit: 'Revista Veja, edição 1654 · recorte', fit: 'contain'},
  {n: 200.2, len: 4.0, k: 'card', title: 'Vencer em audiência', sub: 'O infantil da Angélica, na Globo'},
  {n: 204.2, len: 4.5, k: 'card', title: 'Outubro de 2003', sub: 'Disputa direta com um especial da Xuxa'},
  {n: 208.7, len: 4.5, k: 'card', title: 'Em 2001', sub: 'Madrinha da ala das crianças da Tradição'},
  {n: 213.2, len: 2.0, k: 'card', title: 'Escola de samba Tradição', sub: 'Rio de Janeiro'},
  {n: 215.2, len: 5.0, k: 'card', title: 'Estadão', sub: 'Entre as cinco apresentadoras infantis de maior sucesso'},
  {n: 220.2, len: 4.0, k: 'photo', src: 'photos/ensaio_praia.jpg', label: 'Revistas', caption: 'Ensaios de revista', credit: 'Divulgação · recorte', fit: 'contain', blur: true},
  {n: 224.2, len: 4.0, k: 'photo', src: 'photos/ensaio_toalha.jpg', label: 'Noivas · 2002', caption: 'Ensaio para a revista Noivas', credit: 'Divulgação · recorte', fit: 'contain'},
  {n: 228.2, len: 4.0, k: 'photo', src: 'photos/ensaio_praia.jpg', label: 'VIP · 2007', caption: 'Ensaio para a revista VIP', credit: 'Divulgação · recorte', fit: 'contain', blur: true},
  {n: 232.2, len: 4.0, k: 'card', title: 'Campanhas publicitárias', sub: 'Muito requisitada nessa fase'},
  {n: 236.2, len: 4.5, k: 'card', title: 'Ela não ficou só no programa', sub: ''},
  {n: 240.7, len: 2.7, k: 'photo', src: 'photos/logos_p12.jpg', label: 'Teatro e TV', caption: '', credit: '', fit: 'contain'},

  // Bloco C/D: teatro, programas, seriados, dublagem
  {n: 243.4, len: 4.3, k: 'card', title: 'No teatro', sub: 'Bela, em A Bela e a Fera · Teatro Sérgio Cardoso'},
  {n: 247.7, len: 4.0, k: 'photo', src: 'photos/logos_p12.jpg', label: 'Festolândia e Sábado Animado', caption: 'Festolândia, Sábado Animado e SBT Palace Hotel', credit: 'Logos · recorte', fit: 'contain'},
  {n: 251.7, len: 4.5, k: 'list', label: 'Além do programa', title: 'Outras atrações', items: ['SBT Palace Hotel', 'Hebe Camargo, Dia da Criança (2001)', 'Meu Cunhado e A Praça é Nossa (2002)']},
  {n: 256.2, len: 4.0, k: 'card', title: 'Hebe Camargo', sub: 'Especial de Dia da Criança · 2001'},
  {n: 260.2, len: 4.5, k: 'card', title: 'Meu Cunhado e A Praça é Nossa', sub: 'Seriados do SBT · 2002'},
  {n: 264.7, len: 4.0, k: 'photo', src: 'photos/tartaruga_mamae.jpg', label: 'Dublagem', caption: 'A Tartaruga Manuelita (2002) e Mamãe, Virei um Peixe (2003)', credit: 'Cartazes · recorte', fit: 'contain'},
  {n: 268.7, len: 4.0, k: 'card', title: 'Dublagem', sub: 'Duas estreias como dubladora'},
  {n: 272.7, len: 3.3, k: 'photo', src: 'photos/tartaruga_mamae.jpg', label: '', caption: '', credit: '', fit: 'contain'},

  // Trecho 13 da narração: chamada para like (CTA de canto em 276 s)
  {n: 276.0, len: 5.0, k: 'card', title: 'A parte mais movimentada ainda está por vir', sub: ''},
  {n: 281.0, len: 4.0, k: 'photo', src: 'photos/selfie.jpg', label: '', caption: '', credit: '', fit: 'contain'},
  {n: 285.0, len: 2.8, k: 'photo', src: 'photos/jacky_cafe.jpg', label: '', caption: '', credit: '', fit: 'contain'},

  // Bloco D: música e produtos
  {n: 288.2, len: 4.8, k: 'card', title: 'Ela também virou cantora', sub: 'Quatro discos infantis'},
  {n: 293.0, len: 2.3, k: 'photo', src: 'photos/albuns.jpg', label: 'Discografia', caption: 'Os quatro discos infantis', credit: 'Capas · recorte', fit: 'contain'},
  {n: 295.3, len: 4.2, k: 'card', title: 'Jacky, Yes!', sub: '1º disco · entre as mais tocadas da TV aberta'},
  {n: 299.5, len: 4.8, k: 'card', title: 'O Circo Encantado da Jacky', sub: '2º disco · disco de ouro em dois meses'},
  {n: 304.3, len: 4.0, k: 'photo', src: 'photos/albuns.jpg', label: 'Discografia', caption: 'Os discos infantis', credit: 'Capas · recorte', fit: 'contain'},
  {n: 308.3, len: 4.0, k: 'card', title: 'Amor Virtual', sub: '3º disco · duas canções românticas'},
  {n: 312.3, len: 4.3, k: 'card', title: 'Na Onda da Jacky', sub: '4º disco · outubro de 2002'},
  {n: 316.6, len: 4.8, k: 'card', title: 'Splish Splash · Pega Ladrão · Broto Jacaré', sub: 'Clássicos da Jovem Guarda, regravados'},
  {n: 321.4, len: 2.7, k: 'photo', src: 'photos/albuns.jpg', label: '', caption: '', credit: '', fit: 'contain'},
  {n: 324.1, len: 4.7, k: 'card', title: 'Delícia Gelada', sub: 'Composta por Paulo Massadas'},
  {n: 328.8, len: 4.0, k: 'card', title: 'Tumbalacatumba e o Rap da Paz', sub: 'Músicas sobre violência urbana'},
  {n: 332.8, len: 4.0, k: 'photo', src: 'photos/albuns.jpg', label: '', caption: '', credit: '', fit: 'contain'},
  {n: 336.8, len: 4.5, k: 'card', title: 'Tribuna do Paraná', sub: 'Um tom dançante a temas ingênuos de antigamente'},
  {n: 341.3, len: 4.0, k: 'photo', src: 'photos/jacky_tchurminha.jpg', label: '', caption: '', credit: '', fit: 'contain'},
  {n: 345.3, len: 4.0, k: 'card', title: 'Estrela', sub: 'Contrato exclusivo com a fabricante de brinquedos'},
  {n: 349.3, len: 4.5, k: 'card', title: 'Maquiadinha da Jacky', sub: 'Boneca própria'},
  {n: 353.8, len: 4.0, k: 'card', title: 'Bebê no Cavalinho', sub: 'E um kit de atividades'},

  // Bloco E: saída do SBT e nova fase
  {n: 370.2, len: 1.9, k: 'card', title: 'Despedida do SBT', sub: 'Em 2003'},
  {n: 374.0, len: 3.0, k: 'card', title: '31 de outubro de 2003', sub: ''},
  {n: 378.0, len: 4.5, k: 'card', title: '"Não cabia questionamento"', sub: 'Disse que a decisão foi da emissora'},
  {n: 382.9, len: 4.8, k: 'card', title: 'Sensacional · RedeTV! · 2019', sub: 'Tinha recusado a dramaturgia para continuar apresentando'},
  {n: 388.3, len: 4.0, k: 'card', title: 'Recusou a dramaturgia', sub: 'Para continuar apresentando'},
  {n: 392.5, len: 4.5, k: 'photo', src: 'photos/didi_poster.jpg', label: 'Cinema · 2003', caption: 'Didi, o Cupido Trapalhão, com Renato Aragão', credit: 'Cartaz · recorte', fit: 'contain'},
  {n: 397.9, len: 3.0, k: 'card', title: 'Cupido Trapalhão', sub: 'Estreia no cinema ao lado de Renato Aragão'},
  {n: 401.0, len: 4.5, k: 'card', title: 'Cursinho do Leão (Band)', sub: 'E a novela Metamorphoses (Record)'},
  {n: 405.5, len: 3.0, k: 'card', title: 'Em 2006, uma nova fase', sub: ''},
  {n: 408.5, len: 4.5, k: 'card', title: 'Insônia · RedeTV!', sub: 'Estreia na madrugada de 7 de novembro'},
  {n: 413.0, len: 4.5, k: 'photo', src: 'photos/logo_insonia.jpg', label: 'Insônia · RedeTV!', caption: 'Programa de jogos com ligações do público', credit: 'Logo · recorte', fit: 'contain'},
  {n: 417.5, len: 4.5, k: 'card', title: 'Produtoras independentes', sub: 'Não eram feitas pela própria emissora'},
  {n: 424.2, len: 4.6, k: 'clip', src: 'clips/quiz_phone_1.mp4', label: 'Insônia', text: 'O telespectador pagava pela ligação'},
  // PAUSA 3 (428,8 s): ligação ao vivo com som original

  // Bloco F: Depois da Rede 21 e da RedeTV!
  {n: 428.8, len: 3.0, k: 'year', year: '2008', title: 'Território Livre', sub: 'Na volta da Rede 21'},
  {n: 431.2, len: 4.0, k: 'card', title: 'Rádio · 2009', sub: 'Papo Sério, da Rádio Iguatemi'},
  {n: 436.2, len: 4.0, k: 'card', title: 'Boa Tarde, Jacky', sub: 'Nome que o programa passou a ter'},
  {n: 440.2, len: 3.2, k: 'card', title: 'Espaço Interior · 2009', sub: 'TV Alphaville'},
  {n: 443.4, len: 4.0, k: 'card', title: 'O Curral', sub: 'Humorístico da Record · Show do Tom'},
  {n: 450.5, len: 4.0, k: 'card', title: 'Alphamotor · 2010', sub: 'Na Record'},
  {n: 457.2, len: 4.0, k: 'card', title: 'Território com Jackeline Petkovic', sub: 'Na internet, pela ClicTV'},
  {n: 461.5, len: 4.0, k: 'timeline', label: 'Rádio, TV e internet', title: 'Depois da RedeTV!', items: [['2008', 'Território Livre, na Rede 21'], ['2009', 'Papo Sério, na rádio'], ['2009', 'Espaço Interior, na TV Alphaville'], ['2010', 'Alphamotor, na Record']]},
  {n: 466.0, len: 3.0, k: 'photo', src: 'photos/logos_p20.jpg', label: 'Emissoras e programas', caption: 'Programas e emissoras de 2008 a 2010', credit: 'Logos · recorte', fit: 'contain'},
  {n: 471.0, len: 3.1, k: 'card', title: 'Um dos momentos mais difíceis', sub: ''},
  {n: 474.1, len: 5.0, k: 'photo', src: 'photos/acidente_carro.jpg', label: 'Rodoanel · 25/08/2009', caption: 'O carro do acidente', credit: 'Divulgação · recorte', fit: 'contain', blur: true},
  {n: 479.8, len: 3.0, k: 'clip', src: 'clips/news_rodoanel.mp4', label: 'Notícia do acidente', text: ''},
  {n: 482.7, len: 3.9, k: 'card', title: 'Alta em 29 de agosto', sub: 'Recuperação'},
  {n: 486.6, len: 3.4, k: 'card', title: 'O caso comoveu o país', sub: ''},
  {n: 490.0, len: 5.0, k: 'card', title: 'Programa do Ratinho', sub: 'Primeira entrevista depois da recuperação'},
  // PAUSA 4 (496,3 s): trecho da entrevista com som original (não repetido depois)

  // Bloco G: a carreira segue
  {n: 496.3, len: 3.9, k: 'card', title: 'A carreira seguiu', sub: 'Jurada, atriz e apresentadora'},
  {n: 500.6, len: 4.4, k: 'card', title: 'Programa Raul Gil', sub: 'Jurada do Festival da Música Infantil · 2010'},
  {n: 507.7, len: 4.0, k: 'card', title: 'A Fazenda', sub: 'Convite recusado · 2011'},
  {n: 512.4, len: 4.0, k: 'card', title: 'Super Viajante', sub: 'Programa na CNT · 2011'},
  {n: 519.0, len: 4.0, k: 'card', title: 'Hora do Horror', sub: 'Prêmio pela vilã Sissi · 2011'},
  {n: 524.8, len: 4.6, k: 'photo', src: 'photos/logo_alfinetadas.jpg', label: 'Alfinetadas · CNT', caption: 'Alfinetadas, exibido em horário nobre · 2012', credit: 'Logo · recorte', fit: 'contain'},
  {n: 530.9, len: 4.0, k: 'card', title: 'Quiz TV · MTV', sub: 'Série que causou polêmica entre os fãs'},
  {n: 538.2, len: 4.4, k: 'photo', src: 'photos/a_chance.jpg', label: 'A Chance · 2013', caption: 'Cerca de dois meses à frente do programa', credit: 'Recorte de TV', fit: 'contain'},
  {n: 542.6, len: 4.0, k: 'scramble', src: 'clips/forme_palavra.mp4', label: 'A Chance · jogos por telefone', word: 'TELEFONE'},
  {n: 546.6, len: 4.0, k: 'card', title: 'Palavra embaralhada', sub: 'O telespectador ligava e respondia ao enigma'},
  {n: 556.6, len: 4.0, k: 'card', title: 'Anunciou a saída pelo Twitter', sub: 'Deixaria o programa em 30 de dezembro'},
  {n: 567.3, len: 3.8, k: 'photo', src: 'photos/plantao_animal.jpg', label: 'Plantão Animal · RedeTV!', caption: 'Plantão Animal, na RedeTV!', credit: 'Divulgação · recorte', fit: 'contain'},
  {n: 571.1, len: 4.0, k: 'card', title: 'Trilha de Sexta · R7 · 2020', sub: 'Programa musical no Portal R7'},

  // Bloco H: trabalho social e fechamento
  {n: 576.5, len: 4.0, k: 'card', title: 'Causas sociais', sub: 'Jacky Brasil e campanhas'},
  {n: 579.4, len: 4.5, k: 'card', title: 'Jacky Brasil', sub: 'Visitas a comunidades, associações e hospitais'},
  {n: 589.0, len: 4.5, k: 'card', title: 'Criança ajuda criança · 2003', sub: 'Arrecadação para o GRENDACC, em Jundiaí'},
  {n: 599.2, len: 4.5, k: 'card', title: 'Amor à criança especial', sub: 'Madrinha há mais de quinze anos'},
  {n: 605.4, len: 4.5, k: 'card', title: 'Anjos da Moda · 2013', sub: 'Camisetas com renda para instituições de caridade'},
  {n: 610.0, len: 4.0, k: 'photo', src: 'photos/moda_vestido.jpg', label: 'Moda', caption: 'Desfile de moda', credit: 'Foto enviada', fit: 'contain', blur: true},
  {n: 621.2, len: 4.5, k: 'photo', src: 'photos/jacky_cafe.jpg', label: 'Hoje', caption: 'Quase trinta anos de carreira', credit: 'Perfil oficial no Instagram · recorte', fit: 'contain'},
  {n: 626.0, len: 4.0, k: 'card', title: 'Infância, música, cinema, teatro e TV', sub: ''},
  {n: 634.9, len: 4.0, k: 'coverCorner', title: 'Da garota do Fantasia à apresentadora do SBT'},
  {n: 648.9, len: 4.0, k: 'card', title: 'Deixa nos comentários', sub: 'Qual é a sua favorita?'},
  // Fechamento: ~8 s de tela final
  {n: 653.0, len: 8.0, k: 'ctaEnd'},
];

// Fotos do acervo para preencher lacunas (sem legenda), trocadas em rodízio.
const FILL: Body[] = [
  'photos/albuns.jpg',
  'photos/ensaio_toalha.jpg',
  'photos/eliana_umbrella.jpg',
  'photos/jacky_cafe.jpg',
  'photos/selfie.jpg',
  'photos/fantasia_grupo.jpg',
  'photos/jacky_tchurminha.jpg',
  'photos/eliana_1997.jpg',
  'photos/ensaio_praia.jpg',
  'photos/tartaruga_mamae.jpg',
  'photos/didi_poster.jpg',
  'photos/a_chance.jpg',
].map((src) => ({k: 'photo' as const, src, label: '', caption: '', credit: '', fit: 'contain' as const}));

type Placed = {body: Body; n: number; endN: number};

// Monta a linha do tempo na narração: cada âncora vai até a próxima (ou até o `len`); lacunas viram fotos do acervo.
const PLACED: Placed[] = (() => {
  const out: Placed[] = [];
  let fi = 0;
  ANCH.forEach((a, i) => {
    const {n, ...body} = a;
    const nextN = i + 1 < ANCH.length ? ANCH[i + 1].n : DUR;
    const defLen = body.k === 'clip' ? 4 : 4.6;
    const endN = Math.min(n + (body.len ?? defLen), nextN, DUR);
    out.push({body: body as Body, n, endN});
    const gap = nextN - endN;
    if (gap > 0.25) {
      const parts = Math.ceil(gap / 4);
      for (let j = 0; j < parts; j++) {
        out.push({
          body: FILL[fi++ % FILL.length],
          n: endN + (gap * j) / parts,
          endN: endN + (gap * (j + 1)) / parts,
        });
      }
    }
  });
  return out;
})();

// CTAs de canto (botão sobre a imagem, sem parar o vídeo): nas duas chamadas que a narração faz para o like.
const CORNER_CTAS: {n: number}[] = [{n: 57.5}, {n: 276.0}];

// Textos de retenção (roteiro): sobre a imagem, sem parar nada.
const LOOPS: {n: number; len: number; text: string}[] = [
  {n: 26.5, len: 13.5, text: 'Ela comandava as manhãs do SBT. Depois, deixou o SBT. Por quê?'},
  {n: 370.2, len: 3.5, text: 'Mas a saída do SBT não foi como você imagina…'},
  {n: 471.0, len: 3.5, text: 'E teve um acidente que quase encerrou tudo.'},
  {n: 621.2, len: 3.5, text: 'No fim, eu te mostro como ela está hoje.'},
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

// Fade de entrada e saída de cada cena (dur em quadros)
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

const Clip: React.FC<{dur: number; src: string; label: string; text: string; sound?: boolean; from?: number}> = ({dur, src, label, text, sound, from}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const z = kenBurns(dur, 1.0, 1.03);
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{transform: `scale(${z})`}}>
        <OffthreadVideo src={staticFile(src)} muted={!sound} startFrom={Math.round((from ?? 0) * fps)} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
      </AbsoluteFill>
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(40,1,43,0.0) 55%, rgba(40,1,43,0.7) 100%)'}} />
      {label ? <Tag label={label} /> : null}
      {text ? (
        <div style={{position: 'absolute', left: 72, top: 150, maxWidth: 1300, background: 'rgba(40,1,43,0.72)', borderRadius: 12, padding: '10px 22px', fontFamily: FONT, fontWeight: 800, fontSize: 40, lineHeight: 1.2, color: CREAM, opacity: interpolate(f, [8, 20], [0, 1], {extrapolateRight: 'clamp'})}}>
          {text}
        </div>
      ) : null}
      <div style={{position: 'absolute', right: 72, bottom: 210, fontFamily: FONT, fontSize: 20, color: CREAM, opacity: 0.8}}>Trecho de arquivo</div>
    </AbsoluteFill>
  );
};

// Foto com Ken Burns; se passar de 4,2 s, dá um punch-in no meio (roteiro: nenhum quadro parado por mais de 4 s).
const Photo: React.FC<{dur: number; src: string; label: string; caption: string; credit: string; fit?: 'cover' | 'contain'; blur?: boolean}> = ({dur, src, label, caption, credit, fit, blur}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const punch = dur > 4.2 * fps && f >= dur / 2 ? 1.12 : 1;
  const z = kenBurns(dur, 1.0, 1.05) * punch;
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
      {label ? <Tag label={label} /> : null}
      {caption ? <div style={{position: 'absolute', left: 380, right: 380, bottom: 150, fontFamily: FONT, fontWeight: 800, fontSize: 34, color: CREAM, textAlign: 'center'}}>{caption}</div> : null}
      {credit ? <Credit text={credit} /> : null}
    </AbsoluteFill>
  );
};

// Cartão tipográfico (roteiro: usado quando falta material; mesmo estilo visual do canal)
const Card: React.FC<{dur: number; title: string; sub: string}> = ({dur, title, sub}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame: f - 2, fps, config: {damping: 200}});
  const z = kenBurns(dur, 1.0, 1.04);
  const size = title.length > 34 ? 70 : title.length > 20 ? 90 : 118;
  return (
    <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', fontFamily: FONT}}>
      <div style={{textAlign: 'center', maxWidth: 1560, padding: '0 60px', opacity: s, transform: `scale(${z}) translateY(${(1 - s) * 30}px)`}}>
        <div style={{color: CREAM, fontWeight: 900, fontSize: size, lineHeight: 1.06, textShadow: '0 6px 24px rgba(0,0,0,0.55)'}}>{title}</div>
        {sub ? (
          <div style={{marginTop: 30, display: 'inline-block', background: ORANGE, color: PLUM, fontWeight: 900, fontSize: 44, padding: '10px 24px', borderRadius: 8}}>{sub}</div>
        ) : null}
      </div>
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

const Count: React.FC<{dur: number; year: string; to: number; label: string; sub: string}> = ({to, label, sub, year}) => {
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

const ListScene: React.FC<{label: string; title: string; items: string[]}> = ({label, title, items}) => {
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

const Timeline: React.FC<{label: string; title: string; items: [string, string][]}> = ({label, title, items}) => {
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

const ALPH = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const Scramble: React.FC<{src: string; label: string; word: string}> = ({src, label, word}) => {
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

// Botão de canto sobre a imagem (5 s), para a chamada para like da narração.
const CornerCta: React.FC = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame: f - 2, fps, config: {damping: 200}});
  const pulse = 1 + 0.03 * Math.sin(f / 6);
  return (
    <div style={{position: 'absolute', right: 72, top: 260, width: 460, background: 'rgba(40,1,43,0.88)', border: `3px solid ${ORANGE}`, borderRadius: 14, padding: '22px 26px', fontFamily: FONT, color: CREAM, opacity: s, transform: `translateX(${(1 - s) * 60}px)`}}>
      <div style={{fontWeight: 900, fontSize: 34, lineHeight: 1.15}}>Gostou? Deixa o like</div>
      <div style={{marginTop: 18, display: 'inline-block', background: MINT, color: PLUM, fontWeight: 900, fontSize: 34, padding: '10px 22px', borderRadius: 10, transform: `scale(${pulse})`}}>
        INSCREVA-SE
      </div>
    </div>
  );
};

const LoopText: React.FC<{text: string; dur: number}> = ({text, dur}) => {
  const f = useCurrentFrame();
  const op = interpolate(f, [0, 10, dur - 10, dur], [0, 1, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <div style={{position: 'absolute', left: 72, right: 72, bottom: 130, textAlign: 'center', opacity: op}}>
      <span style={{display: 'inline-block', background: ORANGE, color: PLUM, fontFamily: FONT, fontWeight: 900, fontSize: 42, padding: '10px 26px', borderRadius: 8}}>{text}</span>
    </div>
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

const SceneView: React.FC<{body: Body; dur: number}> = ({body, dur}) => {
  const op = useFade(dur);
  let node: ReactNode = null;
  switch (body.k) {
    case 'coverCorner':
      node = <CoverCorner dur={dur} title={body.title} />;
      break;
    case 'clip':
      node = <Clip dur={dur} src={body.src} label={body.label} text={body.text} sound={body.sound} from={body.from} />;
      break;
    case 'photo':
      node = <Photo dur={dur} src={body.src} label={body.label} caption={body.caption} credit={body.credit} fit={body.fit} blur={body.blur} />;
      break;
    case 'hero':
      node = <Hero dur={dur} src={body.src} title={body.title} sub={body.sub} />;
      break;
    case 'year':
      node = <Year dur={dur} year={body.year} title={body.title} sub={body.sub} />;
      break;
    case 'count':
      node = <Count dur={dur} year={body.year} to={body.to} label={body.label} sub={body.sub} />;
      break;
    case 'list':
      node = <ListScene label={body.label} title={body.title} items={body.items} />;
      break;
    case 'timeline':
      node = <Timeline label={body.label} title={body.title} items={body.items} />;
      break;
    case 'scramble':
      node = <Scramble src={body.src} label={body.label} word={body.word} />;
      break;
    case 'card':
      node = <Card dur={dur} title={body.title} sub={body.sub} />;
      break;
    case 'ctaEnd':
      node = <CtaEnd />;
      break;
  }
  return <AbsoluteFill style={{opacity: op}}>{node}</AbsoluteFill>;
};

const PauseView: React.FC<{clip: string; label: string; text: string}> = ({clip, label, text}) => {
  const f = useCurrentFrame();
  const fade = interpolate(f, [0, 8], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill style={{background: PLUM, opacity: fade}}>
      <AbsoluteFill>
        <OffthreadVideo src={staticFile(clip)} muted={false} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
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
            {shownWord(WORDS[i].w) + ' '}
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
  return (
    <AbsoluteFill style={{fontFamily: FONT, color: CREAM}}>
      <Background />
      {PLACED.map((p, i) => {
        const from = Math.round(vOf(p.n) * fps);
        const to = Math.min(durationInFrames, Math.round(vOf(p.endN) * fps));
        const len = Math.max(1, to - from);
        return (
          <Sequence key={'s' + i} from={from} durationInFrames={len}>
            <SceneView body={p.body} dur={len} />
          </Sequence>
        );
      })}
      {CORNER_CTAS.map((c, i) => (
        <Sequence key={'c' + i} from={Math.round(vOf(c.n) * fps)} durationInFrames={5 * fps}>
          <CornerCta />
        </Sequence>
      ))}
      {LOOPS.map((l, i) => (
        <Sequence key={'l' + i} from={Math.round(vOf(l.n) * fps)} durationInFrames={Math.round(l.len * fps)}>
          <LoopText text={l.text} dur={Math.round(l.len * fps)} />
        </Sequence>
      ))}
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
