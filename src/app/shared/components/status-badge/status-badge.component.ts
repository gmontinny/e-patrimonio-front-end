import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

interface BadgeSpec {
  readonly label: string;
  readonly cssClass: string;
  readonly icon?: string;
}

const STATUS_MAP: Readonly<Record<string, BadgeSpec>> = {
  ATIVO: { label: 'Ativo', cssClass: 'bg-success text-white', icon: 'ri-checkbox-circle-line' },
  INATIVO: { label: 'Inativo', cssClass: 'bg-secondary text-white', icon: 'ri-close-circle-line' },
  BAIXADO: { label: 'Baixado', cssClass: 'bg-danger text-white', icon: 'ri-archive-line' },
  EM_TRANSITO: { label: 'Em Trânsito', cssClass: 'bg-warning text-dark', icon: 'ri-truck-line' },
  RECEBIDO: { label: 'Recebido', cssClass: 'bg-success text-white', icon: 'ri-check-double-line' },
  RECEBIDA: { label: 'Recebida', cssClass: 'bg-success text-white', icon: 'ri-check-double-line' },
  RECUSADO: { label: 'Recusado', cssClass: 'bg-danger text-white', icon: 'ri-close-circle-line' },
  RECUSADA: { label: 'Recusada', cssClass: 'bg-danger text-white', icon: 'ri-close-circle-line' },
  VIGENTE: { label: 'Vigente', cssClass: 'bg-success text-white', icon: 'ri-file-check-line' },
  ABERTO: { label: 'Aberto', cssClass: 'bg-info text-white', icon: 'ri-folder-open-line' },
  PLANEJADO: { label: 'Planejado', cssClass: 'bg-info text-white', icon: 'ri-calendar-line' },
  EM_ANDAMENTO: { label: 'Em Andamento', cssClass: 'bg-warning text-dark', icon: 'ri-loader-4-line' },
  ENCERRADO: { label: 'Encerrado', cssClass: 'bg-primary text-white', icon: 'ri-lock-line' },
  ENCONTRADO: { label: 'Encontrado', cssClass: 'bg-success text-white', icon: 'ri-check-line' },
  NAO_LOCALIZADO: { label: 'Não Localizado', cssClass: 'bg-danger text-white', icon: 'ri-error-warning-line' },
  OUTRO_SETOR: { label: 'Outro Setor', cssClass: 'bg-warning text-dark', icon: 'ri-map-pin-line' },
  SEM_TOMBAMENTO: { label: 'Sem Tombamento', cssClass: 'bg-warning text-dark', icon: 'ri-price-tag-3-line' },
  VALIDADA: { label: 'Validada', cssClass: 'bg-success text-white', icon: 'ri-shield-check-line' },
  PRE_VALIDADA: { label: 'Pré-Validada', cssClass: 'bg-info text-white', icon: 'ri-shield-check-line' },
  GERADA_VALIDADA: { label: 'Gerada e Validada (XSD)', cssClass: 'bg-success text-white', icon: 'ri-file-zip-line' },
  ENVIADA: { label: 'Enviada', cssClass: 'bg-primary text-white', icon: 'ri-send-plane-line' },
  ACEITA: { label: 'Aceita / Protocolada', cssClass: 'bg-success text-white', icon: 'ri-checkbox-circle-line' },
  REJEITADA: { label: 'Rejeitada', cssClass: 'bg-danger text-white', icon: 'ri-close-circle-line' },
  GERADA: { label: 'Gerada', cssClass: 'bg-info text-white', icon: 'ri-file-zip-line' },
  ERRO: { label: 'Erro Impeditivo', cssClass: 'bg-danger text-white', icon: 'ri-error-warning-line' },
  AVISO: { label: 'Aviso', cssClass: 'bg-warning text-dark', icon: 'ri-alert-line' },
  ALERTA: { label: 'Alerta', cssClass: 'bg-warning text-dark', icon: 'ri-alert-line' },
};

@Component({
  selector: 'app-status-badge',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="badge d-inline-flex align-items-center gap-1 fw-medium" [class]="spec().cssClass">
      @if (spec().icon) {
        <i [class]="spec().icon" aria-hidden="true"></i>
      }
      <span>{{ customLabel() || spec().label }}</span>
    </span>
  `,
})
export class StatusBadgeComponent {
  readonly status = input.required<string | boolean | null | undefined>();
  readonly customLabel = input<string | null>(null);

  protected readonly spec = computed<BadgeSpec>(() => {
    const raw = this.status();
    if (typeof raw === 'boolean') {
      return raw ? STATUS_MAP['ATIVO'] : STATUS_MAP['INATIVO'];
    }
    const key = String(raw ?? '')
      .trim()
      .toUpperCase();
    return STATUS_MAP[key] ?? { label: raw ? String(raw) : '—', cssClass: 'bg-light text-dark border' };
  });
}
