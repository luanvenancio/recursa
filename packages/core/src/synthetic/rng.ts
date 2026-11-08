/** PRNG mulberry32: determinístico por seed, sem Math.random nem relógio. */
export function criarRng(seed: number) {
  let a = seed >>> 0;
  const proximo = (): number => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    proximo,
    /** Inteiro em [min, max]. */
    inteiro: (min: number, max: number) => min + Math.floor(proximo() * (max - min + 1)),
    /** Escolhe por pesos (não precisam somar 1). */
    ponderado<T>(opcoes: readonly (readonly [T, number])[]): T {
      const total = opcoes.reduce((s, [, p]) => s + p, 0);
      let x = proximo() * total;
      for (const [valor, peso] of opcoes) {
        x -= peso;
        if (x < 0) return valor;
      }
      return (opcoes[opcoes.length - 1] as readonly [T, number])[0];
    },
  };
}
export type Rng = ReturnType<typeof criarRng>;
