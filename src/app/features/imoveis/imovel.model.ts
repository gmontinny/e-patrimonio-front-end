import { HalResource } from '../../core/http/hal.model';

export type TipoImovel =
  | 'TERRENO'
  | 'EDIFICACAO'
  | 'GLEBA'
  | 'SALA_COMERCIAL'
  | 'AREA_INSTITUCIONAL';

export type SituacaoFundiaria =
  | 'REGULARIZADO'
  | 'EM_REGULARIZACAO'
  | 'POSSE'
  | 'CEDIDO'
  | 'INVADIDO';

export const TIPOS_IMOVEL: readonly { readonly value: TipoImovel; readonly label: string }[] = [
  { value: 'TERRENO', label: 'Terreno' },
  { value: 'EDIFICACAO', label: 'Edificação' },
  { value: 'GLEBA', label: 'Gleba' },
  { value: 'SALA_COMERCIAL', label: 'Sala Comercial' },
  { value: 'AREA_INSTITUCIONAL', label: 'Área Institucional' },
];

export const SITUACOES_FUNDIARIAS: readonly {
  readonly value: SituacaoFundiaria;
  readonly label: string;
}[] = [
  { value: 'REGULARIZADO', label: 'Regularizado' },
  { value: 'EM_REGULARIZACAO', label: 'Em Regularização' },
  { value: 'POSSE', label: 'Posse' },
  { value: 'CEDIDO', label: 'Cedido' },
  { value: 'INVADIDO', label: 'Invadido' },
];

export interface GeoJsonPolygonGeometry {
  readonly type: 'Polygon' | 'MultiPolygon';
  readonly coordinates: unknown;
}

export interface GeoJsonFeature {
  readonly type: 'Feature';
  readonly id?: string | number;
  readonly properties: Readonly<Record<string, unknown>> | null;
  readonly geometry: {
    readonly type: string;
    readonly coordinates: unknown;
  };
}

export interface GeoJsonFeatureCollection {
  readonly type: 'FeatureCollection';
  readonly features: readonly GeoJsonFeature[];
}

export interface ImovelData {
  readonly bemId: string;
  readonly tipoImovel: TipoImovel | string;
  readonly depreciavelPadrao?: boolean | null;
  readonly matriculaCartorio?: string | null;
  readonly cartorioRegistro?: string | null;
  readonly comarca?: string | null;
  readonly inscricaoImobiliaria?: string | null;
  readonly codigoCar?: string | null;
  readonly codigoSigef?: string | null;
  readonly situacaoFundiaria: SituacaoFundiaria | string;
  readonly enderecoCompleto: string;
  readonly municipioIbge?: string | null;
  readonly areaTerrenoM2?: number | null;
  readonly areaConstruidaM2?: number | null;
  readonly areaGeodesicaM2?: number | null;
  readonly geometria?: GeoJsonPolygonGeometry | Record<string, unknown> | null;
  readonly version: number;
}

export type ImovelItem = HalResource<ImovelData>;

export interface CadastrarImovelRequest {
  readonly bemId: string;
  readonly tipoImovel: TipoImovel;
  readonly matriculaCartorio?: string | null;
  readonly cartorioRegistro?: string | null;
  readonly comarca?: string | null;
  readonly inscricaoImobiliaria?: string | null;
  readonly codigoCar?: string | null;
  readonly codigoSigef?: string | null;
  readonly situacaoFundiaria: SituacaoFundiaria;
  readonly enderecoCompleto: string;
  readonly municipioIbge?: string | null;
  readonly areaTerrenoM2?: number | null;
  readonly areaConstruidaM2?: number | null;
  readonly geometria?: GeoJsonPolygonGeometry | null;
}

export interface AtualizarImovelRequest {
  readonly tipoImovel: TipoImovel;
  readonly matriculaCartorio?: string | null;
  readonly cartorioRegistro?: string | null;
  readonly comarca?: string | null;
  readonly inscricaoImobiliaria?: string | null;
  readonly codigoCar?: string | null;
  readonly codigoSigef?: string | null;
  readonly situacaoFundiaria: SituacaoFundiaria;
  readonly enderecoCompleto: string;
  readonly municipioIbge?: string | null;
  readonly areaTerrenoM2?: number | null;
  readonly areaConstruidaM2?: number | null;
  readonly geometria?: GeoJsonPolygonGeometry | null;
  readonly version: number;
}

export interface SobreposicaoImovelData {
  readonly bemIdSobreposto: string;
  readonly matriculaCartorio?: string | null;
  readonly enderecoCompleto?: string | null;
  readonly areaIntersecaoM2?: number | null;
}

export type SobreposicaoImovelItem = HalResource<SobreposicaoImovelData>;

/**
 * Extrai e normaliza uma geometria `Polygon` ou `MultiPolygon` a partir de
 * um GeoJSON arbitrário (`Polygon`, `MultiPolygon`, `Feature` ou `FeatureCollection`).
 */
export function extractPolygonGeometry(raw: unknown): GeoJsonPolygonGeometry | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  const type = obj['type'];

  if ((type === 'Polygon' || type === 'MultiPolygon') && Array.isArray(obj['coordinates'])) {
    return {
      type,
      coordinates: obj['coordinates'],
    };
  }

  if (type === 'Feature' && obj['geometry']) {
    return extractPolygonGeometry(obj['geometry']);
  }

  if (type === 'FeatureCollection' && Array.isArray(obj['features'])) {
    for (const feature of obj['features']) {
      const extracted = extractPolygonGeometry(feature);
      if (extracted) {
        return extracted;
      }
    }
  }

  return null;
}
