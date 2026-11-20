import type { FontePublica, RegraRecurso } from "../contracts";

/**
 * Regras de recurso de glosa lidas em manuais públicos de três operadoras (leitura em
 * 2026-11-15). As operadoras da demo continuam sintéticas; cada uma segue um destes
 * perfis, para que prazo, canal e limites da demo sejam regras que existem de verdade.
 * Nenhum dado pessoal: só regras operacionais publicadas pelas próprias operadoras.
 */
export type PerfilPublico = {
  id: string;
  /** Dias para recorrer quando o manual fixa o número; ausente = o manual remete ao contrato. */
  prazoRecursoDias?: number;
  /** Texto da cláusula de prazo, pronto para ser citado no recurso. */
  clausulaPrazo: (dias: number) => string;
  fontePrazo: FontePublica;
  regras: RegraRecurso[];
};

const fonte = (
  base: Omit<FontePublica, "pagina" | "trecho">,
  pagina: number,
  trecho: string,
): FontePublica => ({ ...base, pagina, trecho });

const PLAN_MANUAL = {
  documento: "Manual Recurso de Glosa",
  emissor: "Plan-Assiste MPU",
  url: "https://planassiste.mpu.mp.br/prestadores/faturas/docs-faturas/Manual_Recurso_Glosa.pdf",
};
const PLAN_ERROS = {
  documento: "Erros comuns na importação de arquivos XML do tipo Recurso de Glosa",
  emissor: "Plan-Assiste MPU",
  url: "https://planassiste.mpu.mp.br/prestadores/faturas/docs-faturas/Erros_importao_XMLS_Recurso.docx.pdf",
};
const COPEL = {
  documento: "Manual ao Prestador: Recurso de Glosa (versão 01.04.03)",
  emissor: "Fundação Copel",
  url: "https://prestador.fcopel.org.br/wp-content/uploads/2024/11/Manual-do-prestador-Recurso-de-Glosa-Versao-.pdf",
};
const PETROBRAS = {
  documento: "Perguntas e Respostas: Faturamento da guia de honorários pelo Portal TISS",
  emissor: "Saúde Petrobras",
  url: "https://saudepetrobras.com.br/data/files/BB/52/34/FF/ABE1481070EDCE38004CF9C2/FAQ%20guia%20de%20honorarios.pdf",
};

/** Recurso só por XML TISS; o prazo não está no manual, fica no termo de credenciamento. */
const XML_TISS: PerfilPublico = {
  id: "xml-tiss",
  clausulaPrazo: (dias) =>
    `O prazo para recurso de glosa é de ${dias} dias, conforme o termo de credenciamento.`,
  fontePrazo: fonte(
    PLAN_MANUAL,
    18,
    "O período para envio do Recurso deve corresponder ao previsto no Termo de Credenciamento",
  ),
  regras: [
    {
      tipo: "canal",
      texto: "O recurso só é aceito como arquivo XML TISS do tipo Recurso de Glosa.",
      fonte: fonte(
        PLAN_MANUAL,
        3,
        "devem ser enviados exclusivamente por meio de arquivo .XML do tipo RECURSO DE GLOSA",
      ),
    },
    {
      tipo: "versao_tiss",
      texto: "O arquivo usa uma das duas últimas versões vigentes do padrão TISS.",
      fonte: fonte(PLAN_MANUAL, 7, "uma das duas últimas versões vigentes do padrão TISS"),
    },
    {
      tipo: "limite_justificativa",
      texto: "A justificativa de cada item tem até 500 caracteres, sem quebra de linha.",
      valor: 500,
      fonte: fonte(PLAN_MANUAL, 16, "sem quebras de linha, em até 500 caracteres"),
    },
    {
      tipo: "max_recursos_por_item",
      texto: "Cada item glosado aceita no máximo dois recursos.",
      valor: 2,
      fonte: fonte(PLAN_MANUAL, 17, "São permitidos, no máximo, 02 (dois) Recursos por evento"),
    },
    {
      tipo: "valor_maximo",
      texto: "O valor recursado não pode ser maior que o valor glosado.",
      fonte: fonte(PLAN_ERROS, 12, "recursar um valor monetário superior à glosa aplicada"),
    },
    {
      tipo: "novo_recurso_apos_analise",
      texto: "Um novo recurso do mesmo item só entra depois da análise do anterior.",
      fonte: fonte(
        PLAN_ERROS,
        9,
        "após a finalização da análise do Recurso anteriormente apresentado",
      ),
    },
    {
      tipo: "documentacao",
      texto: "A documentação comprobatória segue em PDF, por canal separado do XML.",
      fonte: fonte(
        PLAN_MANUAL,
        15,
        "a documentação (em formato PDF) que comprova a pretensão de recebimento",
      ),
    },
  ],
};

/** Recurso digitado no portal da operadora; 30 dias a contar do pagamento. */
const PORTAL_30: PerfilPublico = {
  id: "portal-30",
  prazoRecursoDias: 30,
  clausulaPrazo: (dias) =>
    `O prazo para recurso de glosa é de ${dias} dias, a contar da data do pagamento.`,
  fontePrazo: fonte(
    COPEL,
    4,
    "O Prazo de apresentação do recurso é de 30 Dias, a contar da data do pagamento",
  ),
  regras: [
    {
      tipo: "canal",
      texto: "O recurso é feito inteiro no portal da operadora, com os anexos no próprio portal.",
      fonte: fonte(COPEL, 4, "O Recurso de Glosa é realizado integralmente via Portal Tasy"),
    },
    {
      tipo: "itens_do_protocolo_juntos",
      texto: "Todos os itens glosados de um protocolo são recorridos de uma só vez.",
      fonte: fonte(
        COPEL,
        4,
        "Todos os itens glosados de um protocolo devem ser recursados de uma única vez",
      ),
    },
    {
      tipo: "limite_justificativa",
      texto: "O campo de justificativa tem limite de caracteres; texto longo vai como carta anexa.",
      fonte: fonte(COPEL, 11, "Devido ao campo ter um limite de caracteres"),
    },
    {
      tipo: "prazo_resposta",
      texto: "A operadora tem 30 dias para analisar o recurso.",
      valor: 30,
      fonte: fonte(COPEL, 4, "A Fundação por sua vez, tem o prazo de 30 dias"),
    },
  ],
};

/** Recurso protocolado no portal TISS; 60 dias contados do extrato de pagamento. */
const PORTAL_60: PerfilPublico = {
  id: "portal-60",
  prazoRecursoDias: 60,
  clausulaPrazo: (dias) =>
    `O prazo para recurso de glosa é de até ${dias} dias, contados da publicação do extrato de pagamento.`,
  fontePrazo: fonte(
    PETROBRAS,
    4,
    "até 60 (sessenta) dias contados da publicação do extrato de pagamento",
  ),
  regras: [
    {
      tipo: "canal",
      texto: "O recurso é protocolado no portal TISS da operadora, para as guias do demonstrativo.",
      fonte: fonte(PETROBRAS, 4, "Deverão ser protocolados no Portal TISS os recursos de glosas"),
    },
  ],
};

/** Na ordem das operadoras sintéticas do gerador (Alfa, Beta, Gama). */
export const PERFIS_PUBLICOS: readonly PerfilPublico[] = [XML_TISS, PORTAL_60, PORTAL_30];
