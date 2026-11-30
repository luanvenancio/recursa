import { type RefObject, useEffect, useRef } from "react";

/**
 * Varredura ao importar um lote, reproduzindo o GlimmScope do glimm (glimm.dev, MIT) como na
 * demo "Generate data": um scope em volta só das linhas (o cabeçalho fica parado), preset
 * "page", paleta prism (ciano → índigo → magenta, o roxo do app). Sem WebGL: o mesmo perfil do shader, calculado em JS num canvas.
 *
 * 1. Espera (o "work" do glimm): enquanto o lote é conferido, as linhas se inclinam um pouco
 *    para a origem (o topo, ao centro) e a faixa espia, fraca, na borda de cima.
 * 2. Encaixe: o lote foi aceito; o recolhimento e a faixa completam em ~300ms.
 * 3. Varredura: a faixa, uma gaussiana curva (o meio na frente, as pontas para trás), desce
 *    desacelerando. Cada célula reage à crista: a crista empurra 22px no sentido da faixa, um
 *    vale atrás puxa 8px de volta, e o desfoque é maior logo atrás da crista. Atrás fica um
 *    rastro fraco (10%). A força cai ao longo do trajeto, como (1 - k)^1.2.
 * Cada glosa nova troca o esqueleto pelo dado quando a crista passa por ela.
 */
// Tempos do GlimmScope (ms).
const RECOLHE = 620; // gatherMs
const VARRE = 2700; // sweepMs da demo
const ENCAIXE = 440; // SNAP: da espera ao recolhimento completo
const SOLTA = 220; // RELEASE: as linhas soltam o recolhimento quando a faixa parte
const ENTRA = 120; // RING_IN: a ondulação entra assim que a faixa parte
const RAMPA = 140; // RAMP: a faixa vai da força de espera à força total
const PEEK = 0.08; // quanto do trajeto a faixa já mostra antes de partir
const ESPERA_RECOLHE = 0.32; // HOLD: quanto as linhas se inclinam enquanto esperam
const ESPERA_FORCA = 0.55; // força da faixa enquanto espera
// Recolhimento por linha, menor que o do glimm (0.16), para não "encolher a tabela".
const PUXA = 0.05; // fração da distância até a origem que a linha anda para ela
const NEVOA = 3; // px de desfoque máximo do recolhimento, longe da origem
// Forma: SWEEP.page da demo, com os padrões do GlimmScope.
const APERTO = 28; // bandTight: maior = faixa mais estreita (proporcional à altura da caixa)
const CURVA = 0.12; // pontas atrás do meio, em fração da altura
const PICO = 1.1; // peakAlpha
const BRILHO = 1.15; // brightness
const BORDA = 24; // feather 'auto': px esmaecidos no topo e embaixo da caixa
// Nas laterais não esmaece: a faixa cobre até a última coluna (a caixa arredondada já recorta).
const ESCALA = 4; // o canvas tem 1/ESCALA da resolução da caixa
const PASSOU = 1.6; // em meias-larguras da crista: a glosa nova abre quando a onda já passou por ela
const ORIGEM_Y = -12; // originOffset: a origem fica 12px acima do topo das linhas

// Paleta "prism" do glimm: accentChain(["#00C0E8", "#6155F5", "#CB30E0"]), interpolada em OKLCH.
const PRISM = ["#00C0E8", "#6155F5", "#CB30E0"];

const suave = (t: number) => t * t * (3 - 2 * t);
const limita = (t: number) => Math.min(1, Math.max(0, t));
const degrau = (a: number, b: number, x: number) => suave(limita((x - a) / (b - a)));

type Oklch = [number, number, number];
const linear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const gama = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

function hexParaOklch(hex: string): Oklch {
  const [r, g, b] = [1, 3, 5].map((i) =>
    linear(Number.parseInt(hex.slice(i, i + 2), 16) / 255),
  ) as [number, number, number];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [L, Math.hypot(A, B), Math.atan2(B, A)];
}

function oklchParaRgb([L, C, H]: Oklch): [number, number, number] {
  const A = C * Math.cos(H);
  const B = C * Math.sin(H);
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((c) => limita(gama(c))) as [number, number, number];
}

/**
 * Cor da paleta para t em [0, 1): a corrente vai e volta (a cosseno do glimm também é periódica),
 * com o filtro do shader (±0.18) e o brilho.
 */
function tabelaDeCores(): Uint8ClampedArray {
  const N = 256;
  const ancoras = PRISM.map(hexParaOklch);
  const cadeia = (t: number): [number, number, number] => {
    let f = ((t % 1) + 1) % 1;
    f = f < 0.5 ? f * 2 : 2 - f * 2; // 0 → 1 → 0
    const s = f * (ancoras.length - 1);
    const i = Math.min(ancoras.length - 2, Math.floor(s));
    const k = s - i;
    const a = ancoras[i] as Oklch;
    const b = ancoras[i + 1] as Oklch;
    let dh = b[2] - a[2];
    if (dh > Math.PI) dh -= 2 * Math.PI;
    if (dh < -Math.PI) dh += 2 * Math.PI;
    return oklchParaRgb([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + dh * k]);
  };
  const lut = new Uint8ClampedArray(N * 3);
  for (let i = 0; i < N; i++) {
    const t = i / N;
    const m = cadeia(t);
    const e = cadeia(t - 0.18);
    const d = cadeia(t + 0.18);
    for (let c = 0; c < 3; c++)
      lut[i * 3 + c] =
        limita(
          ((m[c] as number) * 0.5 + (e[c] as number) * 0.25 + (d[c] as number) * 0.25) * BRILHO,
        ) * 255;
  }
  return lut;
}

type Celula = { el: HTMLElement; y: number; lag: number };
type Linha = { tr: HTMLTableRowElement; y: number; celulas: Celula[] };

const lagEm = (x: number) => {
  const c = Math.max(-1, Math.min(1, (x - 0.5) / 0.5));
  return CURVA * c * c;
};

/**
 * Posição de cada linha visível em relação ao topo do corpo. Usa offsetTop (o layout, sem os
 * translate da varredura): dá para medir de novo no meio da animação, quando uma glosa nova abre.
 */
function linhasDe(corpo: HTMLElement, L: number, W: number): Linha[] {
  const linhas: Linha[] = [];
  for (const tr of corpo.querySelectorAll<HTMLTableRowElement>("tr")) {
    const topo = tr.offsetTop - corpo.offsetTop;
    if (topo >= L) break;
    const y = topo + tr.offsetHeight / 2;
    const celulas = [...tr.cells].map((td) => ({
      el: td,
      y,
      lag: lagEm((td.offsetLeft + td.offsetWidth / 2) / W) * L,
    }));
    linhas.push({ tr, y, celulas });
  }
  return linhas;
}

/** Mede a parte visível do corpo da tabela e prepara o canvas. */
function medir(el: HTMLElement, corpo: HTMLElement, band: HTMLCanvasElement) {
  const caixaR = el.getBoundingClientRect();
  const corpoR = corpo.getBoundingClientRect();
  const topo = corpoR.top - caixaR.top;
  const L = Math.max(1, Math.min(corpoR.height, window.innerHeight - Math.max(0, corpoR.top)));
  const W = el.offsetWidth || 1;
  const linhas = linhasDe(corpo, L, W);
  const cw = Math.ceil(W / ESCALA);
  const ch = Math.ceil(L / ESCALA);
  band.width = cw;
  band.height = ch;
  band.style.top = `${topo}px`;
  band.style.height = `${L}px`;
  const colunas = Array.from({ length: cw }, (_, x) => {
    const cross = (x + 0.5) / cw;
    return { cross, lag: lagEm(cross) };
  });
  return { topo, L, W, linhas, cw, ch, colunas };
}

/**
 * `segurando`: o lote está sendo conferido (a faixa espera). `lote`: o lote aceito (a faixa varre).
 * Uma mesma corrida atravessa as duas fases; se a espera acaba sem lote, tudo volta ao normal.
 */
export function useVarredura(
  caixa: RefObject<HTMLElement | null>,
  faixa: RefObject<HTMLCanvasElement | null>,
  segurando: boolean,
  lote: string | null,
  /** Chamado uma vez, quando a crista chega ao pé da parte visível (onde fica a confirmação). */
  aoChegarNoPe?: () => void,
) {
  const loteAtual = useRef(lote);
  loteAtual.current = lote;
  const noPe = useRef(aoChegarNoPe);
  noPe.current = aoChegarNoPe;
  const ligado = segurando || lote !== null;

  useEffect(() => {
    const el = caixa.current;
    const band = faixa.current;
    const ctx = band?.getContext("2d");
    const corpo = el?.querySelector<HTMLElement>("tbody");
    if (!ligado || !el || !band || !ctx || !corpo) return;
    const revelar = () => {
      for (const tr of corpo.querySelectorAll<HTMLElement>("tr")) tr.dataset.revelado = "";
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      if (loteAtual.current) {
        revelar();
        noPe.current?.();
      }
      return;
    }

    let m = medir(el, corpo, band);
    let img = ctx.createImageData(m.cw, m.ch);
    const cores = tabelaDeCores();
    const sobra = Math.max(0.2, Math.sqrt(4.6 / APERTO)); // containedOverscan
    const frenteEm = (p: number) => (-sobra + (1 + 2 * sobra) * p) * m.L;

    const pintar = (progresso: number, alfa: number, agora: number) => {
      const { cw, ch, L, W, colunas } = m;
      const px = img.data;
      if (alfa < 0.005) {
        px.fill(0);
        ctx.putImageData(img, 0, 0);
        return;
      }
      const pos = frenteEm(progresso) / L;
      const foco = 4 * progresso * (1 - progresso);
      const entrada = 0.2 + 0.8 * foco;
      const deriva = (agora / 1000) * 0.04; // uTime * 0.04
      const borda = Math.min(BORDA, 0.15 * Math.min(W, L)) / ESCALA;
      for (let y = 0; y < ch; y++) {
        const al = (y + 0.5) / ch; // percorrido a partir do topo (a faixa desce)
        const axis = 1 - al; // a cor segue o eixo do WebGL: 0 embaixo, 1 em cima
        const by = Math.min(y + 0.5, ch - y - 0.5);
        for (let x = 0; x < cw; x++) {
          const col = colunas[x] as (typeof colunas)[number];
          const d = al - pos + col.lag;
          const faixaV = Math.exp(-d * d * APERTO);
          const atras = Math.max(-d, 0);
          const rastro = degrau(0, 0.08, atras) * (1 - degrau(0.12, 0.65, atras)) * 0.1;
          const halo = Math.exp(-d * d * 2.5) * 0.05 * foco;
          const intens = limita(Math.max(faixaV, rastro) + halo * (1 - faixaV));
          const bordaF = degrau(0, borda, by);
          const a = limita(intens * alfa * entrada * bordaF);
          const t = axis * 0.9 + col.cross * 0.16 + deriva;
          const ci = Math.floor((t - Math.floor(t)) * 256) * 3;
          const o = (y * cw + x) * 4;
          px[o] = cores[ci] as number;
          px[o + 1] = cores[ci + 1] as number;
          px[o + 2] = cores[ci + 2] as number;
          px[o + 3] = a * 255;
        }
      }
      ctx.putImageData(img, 0, 0);
    };

    /** Aplica nas linhas: recolhimento (g), ondulação da crista (anel) e revelação. */
    const mexer = (g: number, frente: number, anel: number) => {
      const { L, W } = m;
      const meiaLargura = (0.5 * L) / Math.sqrt(APERTO); // uWidth, px
      const forca = Math.min(1, Math.max(0.25, Math.min(W, L) / 600)); // uScale
      const span = Math.min(W, L);
      let abriu = false;
      for (const { tr, y, celulas } of m.linhas) {
        // Recolhe: cada linha anda um pouco para a origem; mais perto dela, mais anda.
        const dist = y - ORIGEM_Y;
        const perto = Math.exp(-dist / (0.45 * span));
        const puxa = -dist * PUXA * g * perto;
        const nevoa = NEVOA * g * forca * perto * degrau(48, 48 + 0.22 * span, dist);
        tr.style.translate = Math.abs(puxa) < 0.2 ? "" : `0 ${puxa.toFixed(1)}px`;
        // Desfoque da crista por linha (uma camada por tr), medido na célula do meio.
        const meio = celulas[Math.floor(celulas.length / 2)];
        const um = meio ? (y - (frente - meio.lag)) / meiaLargura : 99;
        const desfoque = nevoa + 14 * forca * anel * Math.exp(-(((um * 0.5 + 0.2) / 0.9) ** 2));
        tr.style.filter = desfoque < 0.3 ? "" : `blur(${desfoque.toFixed(1)}px)`;
        // A crista é curva (o meio na frente): só revela quando passou por todas as células.
        let revelada = anel > 0 && celulas.length > 0;
        for (const cel of celulas) {
          const u = (cel.y - (frente - cel.lag)) / meiaLargura;
          const crista = Math.exp(-u * u);
          const vale = Math.exp(-(((u + 2.6) / 1.4) ** 2));
          const empurra = (crista * 22 - vale * 8) * anel * forca;
          cel.el.style.translate = Math.abs(empurra) < 0.3 ? "" : `0 ${empurra.toFixed(1)}px`;
          // Só depois que a onda passa: a linha já ficou atrás da crista (u < -PASSOU).
          if (u >= -PASSOU) revelada = false;
        }
        // Glosas novas seguidas, fechadas, ficam todas no mesmo y: abre uma por quadro. A seguinte
        // é medida de novo já empurrada para baixo e espera a crista chegar até ela.
        const nova = tr.dataset.rowStatus === "new";
        if (revelada && tr.dataset.revelado === undefined && !(nova && abriu)) {
          tr.dataset.revelado = "";
          if (nova) abriu = true;
        }
      }
      // Uma glosa nova abriu e empurrou as de baixo: mede as linhas de novo (o canvas fica igual).
      if (abriu) m = { ...m, linhas: linhasDe(corpo, L, W) };
    };

    const soltar = () => {
      // Todas as linhas, não só as medidas: uma glosa que abriu pode ter empurrado outras para fora.
      for (const tr of corpo.querySelectorAll<HTMLTableRowElement>("tr")) {
        tr.style.translate = "";
        tr.style.filter = "";
        for (const td of tr.cells) td.style.translate = "";
      }
      ctx.clearRect(0, 0, m.cw, m.ch);
      delete band.dataset.frente;
    };

    // Sem espera (o lote já chegou): recolhe por inteiro e parte, como o anticipate do glimm.
    const esperando = loteAtual.current === null;
    const t0 = performance.now();
    let prontoEm: number | null = esperando ? null : t0 + RECOLHE;
    let encaixeMs = 0;
    let de = { g: 0, forca: 0 };
    let partiuEm: number | null = null;
    let ultimo = { g: 0, forca: 0, progresso: 0 };
    let quadro = 0;
    let avisou = false;
    const avisar = () => {
      if (avisou) return;
      avisou = true;
      noPe.current?.();
    };

    const partir = (agora: number) => {
      partiuEm = agora;
      de = { g: ultimo.g, forca: ultimo.forca };
      // As glosas novas já estão na tabela: mede de novo.
      soltar();
      m = medir(el, corpo, band);
      img = ctx.createImageData(m.cw, m.ch);
    };

    const passo = (agora: number) => {
      const t = agora - t0;
      let g: number;
      let forca: number;
      let progresso: number;
      let anel = 0;
      if (partiuEm === null) {
        if (prontoEm === null && loteAtual.current !== null) {
          prontoEm = agora;
          de = { g: ultimo.g, forca: ultimo.forca };
          encaixeMs = ENCAIXE * (1 - de.g);
        }
        const e = suave(limita(t / RECOLHE));
        const alvo = esperando ? ESPERA_RECOLHE : 1;
        g = alvo * e * limita(t / RECOLHE);
        forca = (esperando ? ESPERA_FORCA : 1) * e;
        progresso = PEEK * e;
        if (prontoEm !== null && agora >= prontoEm) {
          const k = encaixeMs > 0 ? limita((agora - prontoEm) / encaixeMs) : 1;
          g = de.g + (1 - de.g) * suave(k);
          forca = Math.max(forca, suave(k));
          if (k >= 1) partir(agora);
        }
      } else {
        g = 0;
        forca = 0;
        progresso = 0;
      }
      if (partiuEm !== null) {
        const desde = agora - partiuEm;
        g = de.g * Math.max(0, 1 - desde / SOLTA) ** 2;
        const k = limita(desde / VARRE);
        progresso = PEEK + (1 - PEEK) * (1 - (1 - k) ** 2.4);
        const rampa = de.forca + (1 - de.forca) * suave(limita(desde / RAMPA));
        forca = (1 - k) ** 1.2 * rampa;
        anel = forca * suave(limita(desde / ENTRA));
        if (frenteEm(progresso) >= m.L - (0.5 * m.L) / Math.sqrt(APERTO)) avisar();
        if (k >= 1) {
          soltar();
          revelar();
          avisar();
          return;
        }
      }
      ultimo = { g, forca, progresso };
      pintar(progresso, forca * PICO, agora);
      const frente = frenteEm(progresso);
      band.dataset.frente = (m.topo + frente).toFixed(1); // y da crista na caixa, para depurar
      mexer(g, frente, anel);
      quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);

    return () => {
      cancelAnimationFrame(quadro);
      soltar();
      if (loteAtual.current) {
        revelar();
        avisar();
      }
    };
  }, [caixa, faixa, ligado]);
}
