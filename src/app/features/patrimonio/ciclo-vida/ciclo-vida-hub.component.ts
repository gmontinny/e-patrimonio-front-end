import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  TemplateRef,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { finalize, forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { ParsedProblemDetail, parseHttpError } from '../../../core/http/problem-detail.model';
import {
  DataTableAction,
  DataTableActionEvent,
  DataTableColumn,
  DataTableComponent,
} from '../../../shared/components/data-table/data-table.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { ProblemAlertComponent } from '../../../shared/components/problem-alert/problem-alert.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { MaterialItem } from '../../catalogo/catalogo.model';
import { CatalogoService } from '../../catalogo/catalogo.service';
import { LocalItem } from '../../organizacao/organizacao.model';
import { OrganizacaoService } from '../../organizacao/organizacao.service';
import { BemTabKey } from '../bens/bem-detalhe.component';
import { BemItem } from '../patrimonio.model';
import { PatrimonioService } from '../patrimonio.service';

@Component({
  selector: 'app-ciclo-vida-hub',
  standalone: true,
  imports: [PageHeaderComponent, ProblemAlertComponent, DataTableComponent, StatusBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header
      [title]="title()"
      [subtitle]="subtitle()"
      [breadcrumbs]="[{ label: 'Gestão Patrimonial' }, { label: title() }]"
    >
      <button type="button" class="btn btn-light border btn-sm" (click)="loadAll()" [disabled]="loading()">
        <i class="ri-refresh-line me-1" aria-hidden="true"></i> Atualizar
      </button>
    </app-page-header>

    <app-problem-alert [problem]="problem()" (dismissed)="problem.set(null)" (reloadRequested)="loadAll()" />

    <ng-template #statusTpl let-row>
      <app-status-badge [status]="row.statusBaixa ? 'BAIXADO' : row.situacao" />
    </ng-template>

    <app-data-table
      [data]="bens()"
      [columns]="columns()"
      [actions]="actions()"
      [loading]="loading()"
      [clickableRows]="true"
      searchPlaceholder="Selecione um bem pelo tombamento, serial, material ou local..."
      emptyTitle="Nenhum bem patrimonial cadastrado"
      emptyDescription="Tombe um bem em Gestão Patrimonial → Bens Patrimoniais para operar o ciclo de vida."
      (rowClick)="openTab($event)"
      (actionClick)="onAction($event)"
    />
  `,
})
export class CicloVidaHubComponent implements OnInit {
  private readonly patrimonioService = inject(PatrimonioService);
  private readonly catalogoService = inject(CatalogoService);
  private readonly organizacaoService = inject(OrganizacaoService);
  private readonly router = inject(Router);

  private readonly statusTpl = viewChild<TemplateRef<{ $implicit: BemItem }>>('statusTpl');

  readonly title = input.required<string>();
  readonly subtitle = input<string | null>(null);
  readonly targetTab = input.required<BemTabKey>();
  readonly actionLabel = input('Abrir operação');

  protected readonly bens = signal<readonly BemItem[]>([]);
  protected readonly materiais = signal<readonly MaterialItem[]>([]);
  protected readonly locais = signal<readonly LocalItem[]>([]);
  protected readonly loading = signal(false);
  protected readonly problem = signal<ParsedProblemDetail | null>(null);

  protected readonly columns = computed<readonly DataTableColumn<BemItem>[]>(() => {
    const matMap = new Map(this.materiais().map((m) => [m.id, m.descricao]));
    const locMap = new Map(this.locais().map((l) => [l.id, l.descricao]));
    return [
      { key: 'id', label: 'Tombamento', width: '170px' },
      { key: 'materialId', label: 'Material', formatter: (r) => matMap.get(r.materialId) ?? `#${r.materialId}` },
      { key: 'serial', label: 'Serial', width: '140px' },
      { key: 'localId', label: 'Local Atual', formatter: (r) => locMap.get(r.localId) ?? `#${r.localId}` },
      { key: 'situacao', label: 'Status', align: 'center', width: '120px', template: this.statusTpl() },
    ];
  });

  protected readonly actions = computed<readonly DataTableAction<BemItem>[]>(() => [
    {
      id: 'open',
      label: this.actionLabel(),
      icon: 'ri-arrow-right-up-line',
      variant: 'primary',
      permission: 'patrimonio:READ',
    },
  ]);

  ngOnInit(): void {
    this.loadAll();
  }

  protected loadAll(): void {
    this.loading.set(true);
    this.problem.set(null);

    forkJoin({
      bens: this.patrimonioService.listBens(),
      materiais: this.catalogoService.listMateriais().pipe(catchError(() => of([] as readonly MaterialItem[]))),
      locais: this.organizacaoService.listLocais().pipe(catchError(() => of([] as readonly LocalItem[]))),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (res) => {
          this.bens.set(res.bens);
          this.materiais.set(res.materiais);
          this.locais.set(res.locais);
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse) {
            this.problem.set(parseHttpError(err));
          }
        },
      });
  }

  protected openTab(bem: BemItem): void {
    void this.router.navigate(['/patrimonio/bens', bem.id], {
      queryParams: { tab: this.targetTab() },
    });
  }

  protected onAction(event: DataTableActionEvent<BemItem>): void {
    if (event.actionId === 'open') {
      this.openTab(event.row);
    }
  }
}
