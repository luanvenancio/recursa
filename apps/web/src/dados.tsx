import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { type Cliente, type Fila, type PagamentoDetalhado, criarCliente } from "./api";
import { type Dinheiro, calcularDinheiro } from "./lab/dinheiro";
import { mensagemDeErro } from "./modelos";
import { type CacheRecursos, criarCacheRecursos } from "./recursos-cache";

/**
 * Dados compartilhados pelas telas do app: a fila, os pagamentos e o cache de recursos.
 * Vivem fora do roteador para trocar de tela não recarregar nada.
 */
type Dados = {
  cliente: Cliente;
  cache: CacheRecursos;
  fila: Fila | null;
  pagamentos: PagamentoDetalhado[];
  /** Valor glosado de cada item na primeira leitura (para medir o recuperado). */
  valoresIniciais: Map<string, number>;
  dinheiro: Dinheiro | null;
  erro: string | null;
  carregar: () => Promise<void>;
  reiniciar: () => Promise<void>;
  reiniciando: boolean;
  /** Última glosa aberta: a fila volta com o cursor nela e o valor dela faz a transição. */
  ultimaAberta: string | null;
  setUltimaAberta: (id: string | null) => void;
};

const Contexto = createContext<Dados | null>(null);

export function useDados(): Dados {
  const d = useContext(Contexto);
  if (!d) throw new Error("useDados fora do ProvedorDados");
  return d;
}

export function ProvedorDados({ children }: { children: ReactNode }) {
  const [cliente] = useState(() => criarCliente());
  const [cache] = useState(() => criarCacheRecursos(cliente));
  const [fila, setFila] = useState<Fila | null>(null);
  const [pagamentos, setPagamentos] = useState<PagamentoDetalhado[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [reiniciando, setReiniciando] = useState(false);
  const [ultimaAberta, setUltimaAberta] = useState<string | null>(null);
  const valoresIniciais = useRef(new Map<string, number>());

  const carregar = useCallback(async () => {
    const [f, p] = await Promise.all([cliente.fila(), cliente.pagamentos()]);
    if (!f.ok) return setErro(mensagemDeErro(f.erro));
    if (!p.ok) return setErro(mensagemDeErro(p.erro));
    for (const i of [...f.dados.ativa, ...f.dados.expirados]) {
      if (!valoresIniciais.current.has(i.itemId))
        valoresIniciais.current.set(i.itemId, i.valorGlosado);
    }
    setErro(null);
    setFila(f.dados);
    setPagamentos(p.dados.pagamentos);
  }, [cliente]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const reiniciar = useCallback(async () => {
    setReiniciando(true);
    const r = await cliente.reiniciarDemo();
    setReiniciando(false);
    if (!r.ok) return setErro(mensagemDeErro(r.erro));
    valoresIniciais.current.clear();
    cache.limpar();
    setUltimaAberta(null);
    await carregar();
  }, [cliente, cache, carregar]);

  const dinheiro = useMemo(
    () => (fila ? calcularDinheiro(fila, pagamentos, valoresIniciais.current) : null),
    [fila, pagamentos],
  );

  // Valor estável: as telas só re-renderizam quando um dado muda de fato.
  const valor = useMemo<Dados>(
    () => ({
      cliente,
      cache,
      fila,
      pagamentos,
      valoresIniciais: valoresIniciais.current,
      dinheiro,
      erro,
      carregar,
      reiniciar,
      reiniciando,
      ultimaAberta,
      setUltimaAberta,
    }),
    [
      cliente,
      cache,
      fila,
      pagamentos,
      dinheiro,
      erro,
      carregar,
      reiniciar,
      reiniciando,
      ultimaAberta,
    ],
  );
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}
