import type { Contrato, Glosa, Lote, Recurso } from "../../contracts";
import type { RegistroTaxaExito, RepositoryPorts } from "../../ports";

export type Semente = {
  lotes?: Lote[];
  contratos?: Contrato[];
  glosas?: { loteId: string; glosas: Glosa[] }[];
  recursos?: Recurso[];
  historico?: { clinicaId: string; operadoraId: string; recursos: number; exitos: number }[];
  reincidencias?: {
    clinicaId: string;
    operadoraId: string;
    codigoGlosa: string;
    quantidade: number;
  }[];
};

const copia = <T>(valor: T): T => structuredClone(valor);

/**
 * RepositoryPorts em memória. Guarda cópias para não vazar referências.
 * `semente` traz os dados iniciais (a ligação com o gerador sintético é feita
 * por quem monta o wiring); sem semente, tudo começa vazio.
 */
export function criarRepositoriosFake(semente: Semente = {}): RepositoryPorts {
  const lotes = new Map<string, Lote>((semente.lotes ?? []).map((l) => [l.id, copia(l)]));
  const contratos = new Map<string, Contrato>(
    (semente.contratos ?? []).map((c) => [`${c.clinicaId}|${c.operadoraId}`, copia(c)]),
  );
  const glosas = new Map<string, Glosa[]>(
    (semente.glosas ?? []).map((g) => [g.loteId, copia(g.glosas)]),
  );
  const recursos = new Map<string, Recurso>((semente.recursos ?? []).map((r) => [r.id, copia(r)]));
  const historico = new Map<string, { recursos: number; exitos: number }>(
    (semente.historico ?? []).map((h) => [
      `${h.clinicaId}|${h.operadoraId}`,
      { recursos: h.recursos, exitos: h.exitos },
    ]),
  );
  const reincidencias = new Map<string, number>(
    (semente.reincidencias ?? []).map((r) => [
      `${r.clinicaId}|${r.operadoraId}|${r.codigoGlosa}`,
      r.quantidade,
    ]),
  );
  const pagamentos: RegistroTaxaExito[] = [];

  return {
    lotes: {
      async salvar(lote) {
        lotes.set(lote.id, copia(lote));
      },
      async buscar(id) {
        const l = lotes.get(id);
        return l ? copia(l) : null;
      },
      async listar() {
        return [...lotes.values()].map(copia);
      },
    },
    contratos: {
      async buscar(clinicaId, operadoraId) {
        const c = contratos.get(`${clinicaId}|${operadoraId}`);
        return c ? copia(c) : null;
      },
    },
    glosas: {
      async salvar(loteId, novas) {
        glosas.set(loteId, copia([...novas]));
      },
      async listarPorLote(loteId) {
        return copia(glosas.get(loteId) ?? []);
      },
      async buscarPorItem(itemId) {
        for (const lista of glosas.values()) {
          const g = lista.find((x) => x.itemId === itemId);
          if (g) return copia(g);
        }
        return null;
      },
    },
    recursos: {
      async salvar(recurso) {
        recursos.set(recurso.id, copia(recurso));
      },
      async buscar(id) {
        const r = recursos.get(id);
        return r ? copia(r) : null;
      },
      async listar() {
        return [...recursos.values()].map(copia);
      },
    },
    historico: {
      async obter(clinicaId, operadoraId) {
        return copia(historico.get(`${clinicaId}|${operadoraId}`) ?? { recursos: 0, exitos: 0 });
      },
      async reincidencias(clinicaId, operadoraId, codigoGlosa) {
        return reincidencias.get(`${clinicaId}|${operadoraId}|${codigoGlosa}`) ?? 0;
      },
    },
    pagamentos: {
      async salvar(registro) {
        pagamentos.push(copia(registro));
      },
      async listar() {
        return pagamentos.map(copia);
      },
    },
  };
}
