import { HalResource, getHalHref } from '../../core/http/hal.model';
import { resolveCorrectionRoute } from '../integracao-tce/integracao-tce.model';

export type SeveridadeAlerta = 'CRITICA' | 'ALTA' | 'MEDIA' | 'BAIXA';
export type CategoriaAlerta = 'BAIXA' | 'MOVIMENTACAO' | 'AQUISICAO' | 'IMOVEL' | 'INVENTARIO';
export type TipoMinutaIa = 'ATA_INVENTARIO' | 'PARECER_BAIXA' | 'NOTA_TECNICA_ANOMALIA';

export const SEVERIDADES_ALERTA: readonly {
  readonly value: SeveridadeAlerta;
  readonly label: string;
}[] = [
  { value: 'CRITICA', label: 'Crítica' },
  { value: 'ALTA', label: 'Alta' },
  { value: 'MEDIA', label: 'Média' },
  { value: 'BAIXA', label: 'Baixa' },
];

export const CATEGORIAS_ALERTA: readonly {
  readonly value: CategoriaAlerta;
  readonly label: string;
}[] = [
  { value: 'BAIXA', label: 'Baixa Patrimonial' },
  { value: 'MOVIMENTACAO', label: 'Movimentação / GPS' },
  { value: 'AQUISICAO', label: 'Aquisição / Fornecedor' },
  { value: 'IMOVEL', label: 'Imóveis / Sobreposição' },
  { value: 'INVENTARIO', label: 'Inventário' },
];

export interface StatusInteligenciaData {
  readonly providerConfigurado: string;
  readonly providerAtivo: string;
  readonly modeloAtivo?: string | null;
  readonly iaDisponivel: boolean;
  readonly neo4jAtivo: boolean;
  readonly neo4jBackend?: string | null;
  readonly rateLimitIaPorMinuto?: number | null;
  readonly humanInTheLoopSomenteLeitura: boolean;
}

export type StatusInteligenciaItem = HalResource<StatusInteligenciaData>;

export interface AlertaAnomaliaData {
  readonly id: string;
  readonly severidade: SeveridadeAlerta;
  readonly categoria: CategoriaAlerta;
  readonly titulo: string;
  readonly descricao: string;
  readonly bemId?: string | null;
  readonly evidencias?: Readonly<Record<string, unknown>> | null;
}

export type AlertaAnomaliaItem = HalResource<AlertaAnomaliaData>;

export interface GrafoNo {
  readonly id: string;
  readonly tipo: string;
  readonly rotulo: string;
  readonly propriedades?: Readonly<Record<string, unknown>> | null;
}

export interface GrafoAresta {
  readonly origem: string;
  readonly destino: string;
  readonly tipo: string;
  readonly propriedades?: Readonly<Record<string, unknown>> | null;
}

export interface SubgrafoResultadoData {
  readonly bemId: string;
  readonly profundidade: number;
  readonly neo4jAtivo: boolean;
  readonly nos: readonly GrafoNo[];
  readonly arestas: readonly GrafoAresta[];
}

export type SubgrafoResultadoItem = HalResource<SubgrafoResultadoData>;

export interface CicloTransferencia {
  readonly bemId: string;
  readonly locaisIds: readonly number[];
  readonly locaisDescricoes: readonly string[];
  readonly saltos: number;
}

export interface RedeBaixaFornecedor {
  readonly fornecedorId: number;
  readonly fornecedorNome: string;
  readonly servidorId?: string | null;
  readonly servidorNome?: string | null;
  readonly quantidadeBaixas: number;
  readonly bensIds: readonly string[];
}

export interface GrafoSyncResumoData {
  readonly ativo: boolean;
  readonly nosSincronizados: number;
  readonly arestasSincronizadas: number;
  readonly mensagem: string;
}

export type GrafoSyncResumoItem = HalResource<GrafoSyncResumoData>;

export interface IaChatRequest {
  readonly pergunta: string;
  readonly unidadeGestoraId?: number | null;
  readonly bemId?: string | null;
}

export interface ChatResultadoData {
  readonly resposta: string;
  readonly provider?: string | null;
  readonly model?: string | null;
  readonly modoDegradado: boolean;
  readonly toolsAcionadas?: readonly string[];
  readonly referenciasNormativas?: readonly string[];
  readonly avisoGovernanca?: string | null;
}

export type ChatResultadoItem = HalResource<ChatResultadoData>;

export interface IaClassificarPcaspRequest {
  readonly descricaoMaterial: string;
  readonly natureza?: string | null;
}

export interface ClassificacaoPcaspResultadoData {
  readonly contaPcaspSugerida: string;
  readonly descricaoConta?: string | null;
  readonly vidaUtilMesesSugerida?: number | null;
  readonly percentualResidualSugerido?: number | null;
  readonly depreciavel: boolean;
  readonly confianca?: number | null;
  readonly justificativa?: string | null;
  readonly provider?: string | null;
  readonly model?: string | null;
  readonly avisoGovernanca?: string | null;
}

export type ClassificacaoPcaspResultadoItem = HalResource<ClassificacaoPcaspResultadoData>;

export interface ExtracaoNfResultadoData {
  readonly anexoId?: number | null;
  readonly mimeType?: string | null;
  readonly tamanhoBytes?: number | null;
  readonly dadosExtraidosJson?: string | null;
  readonly provider?: string | null;
  readonly model?: string | null;
  readonly modoDegradado: boolean;
  readonly avisoGovernanca?: string | null;
}

export type ExtracaoNfResultadoItem = HalResource<ExtracaoNfResultadoData>;

export interface IaMinutaRequest {
  readonly tipo: TipoMinutaIa;
  readonly referenciaId?: string | null;
  readonly observacoes?: string | null;
}

export interface MinutaResultadoData {
  readonly tipo: TipoMinutaIa;
  readonly titulo: string;
  readonly conteudoMarkdown: string;
  readonly provider?: string | null;
  readonly model?: string | null;
  readonly modoDegradado: boolean;
  readonly avisoGovernanca?: string | null;
}

export type MinutaResultadoItem = HalResource<MinutaResultadoData>;

export function resolveAlertaRoute(alerta: AlertaAnomaliaItem): string | null {
  const bemHref = getHalHref(alerta, 'bem') ?? getHalHref(alerta, 'recurso') ?? getHalHref(alerta, 'imovel');
  const mapped = resolveCorrectionRoute(bemHref);
  if (mapped) {
    return mapped;
  }
  if (alerta.bemId) {
    return `/patrimonio/bens/${encodeURIComponent(alerta.bemId)}`;
  }
  if (alerta.categoria === 'IMOVEL') {
    return '/patrimonio/imoveis';
  }
  if (alerta.categoria === 'INVENTARIO') {
    return '/inventario';
  }
  return null;
}
