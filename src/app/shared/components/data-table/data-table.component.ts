import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  TemplateRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { NgbPagination } from '@ng-bootstrap/ng-bootstrap';
import { AuthService } from '../../../core/auth/auth.service';

export interface DataTableColumn<T> {
  readonly key: string;
  readonly label: string;
  readonly sortable?: boolean;
  readonly align?: 'start' | 'center' | 'end';
  readonly width?: string;
  readonly formatter?: (row: T) => string;
  readonly template?: TemplateRef<{ $implicit: T }>;
}

export interface DataTableAction<T> {
  readonly id: string;
  readonly label: string;
  readonly icon: string;
  readonly variant?: 'primary' | 'secondary' | 'success' | 'warning' | 'danger' | 'light';
  readonly permission?: string;
  readonly hidden?: (row: T) => boolean;
  readonly disabled?: (row: T) => boolean;
}

export interface DataTableActionEvent<T> {
  readonly actionId: string;
  readonly row: T;
}

export type SortDirection = 'asc' | 'desc';

@Component({
  selector: 'app-data-table',
  standalone: true,
  imports: [NgTemplateOutlet, NgbPagination],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      .sortable-header {
        cursor: pointer;
        user-select: none;
      }

      .skeleton-bar {
        height: 0.9rem;
        border-radius: 0.25rem;
        background: linear-gradient(90deg, #e9edf4 25%, #f4f6fa 50%, #e9edf4 75%);
        background-size: 200% 100%;
        animation: shimmer 1.2s infinite;
      }

      @keyframes shimmer {
        0% {
          background-position: 200% 0;
        }
        100% {
          background-position: -200% 0;
        }
      }
    `,
  ],
  template: `
    <div class="card custom-card mb-0">
      <div class="card-header d-flex flex-wrap justify-content-between align-items-center gap-2 py-2">
        <div class="d-flex align-items-center flex-wrap gap-2 flex-grow-1">
          @if (searchable()) {
            <div class="input-group input-group-sm" style="max-width: 320px">
              <span class="input-group-text bg-white border-end-0 text-muted">
                <i class="ri-search-line" aria-hidden="true"></i>
              </span>
              <input
                type="search"
                class="form-control border-start-0"
                [placeholder]="searchPlaceholder()"
                [value]="searchTerm()"
                (input)="onSearchChange($event)"
              />
            </div>
          }
          <ng-content select="[table-filters]" />
        </div>

        <div class="d-flex align-items-center gap-2 fs-12 text-muted">
          <span>{{ totalCount() }} registro(s)</span>
          <select
            class="form-select form-select-sm"
            style="width: auto"
            aria-label="Itens por página"
            [value]="pageSize()"
            (change)="onPageSizeChange($event)"
          >
            @for (size of pageSizeOptions; track size) {
              <option [value]="size">{{ size }} / pág.</option>
            }
          </select>
        </div>
      </div>

      <div class="table-responsive">
        <table class="table table-hover align-middle mb-0">
          <thead class="table-light">
            <tr>
              @for (col of columns(); track col.key) {
                <th
                  scope="col"
                  [style.width]="col.width ?? null"
                  [class.text-center]="col.align === 'center'"
                  [class.text-end]="col.align === 'end'"
                  [class.sortable-header]="col.sortable !== false"
                  (click)="col.sortable !== false ? toggleSort(col.key) : null"
                >
                  <span class="d-inline-flex align-items-center gap-1">
                    <span>{{ col.label }}</span>
                    @if (col.sortable !== false) {
                      @if (sortKey() === col.key) {
                        <i
                          [class]="
                            sortDir() === 'asc'
                              ? 'ri-arrow-up-s-fill text-primary'
                              : 'ri-arrow-down-s-fill text-primary'
                          "
                          aria-hidden="true"
                        ></i>
                      } @else {
                        <i class="ri-expand-up-down-line text-muted opacity-50" aria-hidden="true"></i>
                      }
                    }
                  </span>
                </th>
              }
              @if (hasVisibleActionsColumn()) {
                <th scope="col" class="text-end" style="width: 1%; white-space: nowrap">Ações</th>
              }
            </tr>
          </thead>

          <tbody>
            @if (loading()) {
              @for (skeleton of skeletonRows; track skeleton) {
                <tr>
                  @for (col of columns(); track col.key) {
                    <td><div class="skeleton-bar"></div></td>
                  }
                  @if (hasVisibleActionsColumn()) {
                    <td><div class="skeleton-bar"></div></td>
                  }
                </tr>
              }
            } @else if (pagedData().length === 0) {
              <tr>
                <td [attr.colspan]="columns().length + (hasVisibleActionsColumn() ? 1 : 0)" class="text-center py-5">
                  <i class="ri-inbox-2-line fs-28 text-muted d-block mb-2" aria-hidden="true"></i>
                  <div class="fw-medium text-default mb-1">{{ emptyTitle() }}</div>
                  <div class="fs-12 text-muted">{{ emptyDescription() }}</div>
                </td>
              </tr>
            } @else {
              @for (row of pagedData(); track trackRow($index, row)) {
                <tr
                  [class.cursor-pointer]="clickableRows()"
                  (click)="clickableRows() ? rowClick.emit(row) : null"
                >
                  @for (col of columns(); track col.key) {
                    <td
                      [class.text-center]="col.align === 'center'"
                      [class.text-end]="col.align === 'end'"
                    >
                      @if (col.template) {
                        <ng-container
                          [ngTemplateOutlet]="col.template"
                          [ngTemplateOutletContext]="{ $implicit: row }"
                        />
                      } @else {
                        {{ formatCell(row, col) }}
                      }
                    </td>
                  }

                  @if (hasVisibleActionsColumn()) {
                    <td class="text-end text-nowrap" (click)="$event.stopPropagation()">
                      <div class="btn-group btn-group-sm" role="group" aria-label="Ações do registro">
                        @for (action of permittedActions(); track action.id) {
                          @if (!action.hidden || !action.hidden(row)) {
                            <button
                              type="button"
                              class="btn"
                              [class]="actionButtonClass(action)"
                              [title]="action.label"
                              [attr.aria-label]="action.label"
                              [disabled]="action.disabled ? action.disabled(row) : false"
                              (click)="actionClick.emit({ actionId: action.id, row })"
                            >
                              <i [class]="action.icon" aria-hidden="true"></i>
                            </button>
                          }
                        }
                      </div>
                    </td>
                  }
                </tr>
              }
            }
          </tbody>
        </table>
      </div>

      @if (!loading() && totalCount() > pageSize()) {
        <div class="card-footer bg-white d-flex flex-wrap justify-content-between align-items-center gap-2 py-2">
          <small class="text-muted">
            Exibindo {{ rangeStart() }}–{{ rangeEnd() }} de {{ totalCount() }}
          </small>
          <ngb-pagination
            class="mb-0"
            size="sm"
            [collectionSize]="totalCount()"
            [page]="page()"
            [pageSize]="pageSize()"
            [maxSize]="5"
            [boundaryLinks]="true"
            (pageChange)="onPageChange($event)"
          />
        </div>
      }
    </div>
  `,
})
export class DataTableComponent<T extends object> {
  private readonly authService = inject(AuthService);

  readonly data = input<readonly T[]>([]);
  readonly columns = input.required<readonly DataTableColumn<T>[]>();
  readonly actions = input<readonly DataTableAction<T>[]>([]);
  readonly loading = input(false);
  readonly searchable = input(true);
  readonly searchPlaceholder = input('Filtrar registros...');
  readonly emptyTitle = input('Nenhum registro encontrado');
  readonly emptyDescription = input('Ajuste os filtros de busca ou cadastre um novo item.');
  readonly trackByField = input<string>('id');
  readonly clickableRows = input(false);
  readonly initialPageSize = input(10);
  readonly serverPagination = input(false);
  readonly totalItems = input<number | null>(null);

  readonly actionClick = output<DataTableActionEvent<T>>();
  readonly rowClick = output<T>();
  readonly searchChange = output<string>();
  readonly pageChange = output<{ page: number; pageSize: number }>();
  readonly sortChange = output<{ key: string; direction: SortDirection }>();

  protected readonly pageSizeOptions = [10, 25, 50, 100] as const;
  protected readonly skeletonRows = [1, 2, 3, 4, 5] as const;

  protected readonly searchTerm = signal('');
  protected readonly sortKey = signal<string | null>(null);
  protected readonly sortDir = signal<SortDirection>('asc');
  protected readonly page = signal(1);
  protected readonly pageSize = signal(10);

  protected readonly permittedActions = computed(() => {
    this.authService.isAuthenticated();
    this.authService.permissions();
    this.authService.permissionsLoaded();

    return this.actions().filter(
      (action) => !action.permission || this.authService.hasPermissionExpression(action.permission),
    );
  });

  protected readonly hasVisibleActionsColumn = computed(() => this.permittedActions().length > 0);

  protected readonly filteredData = computed(() => {
    const rows = this.data();
    if (this.serverPagination()) {
      return rows;
    }

    const query = this.searchTerm().trim().toLowerCase();
    if (!query) {
      return rows;
    }

    const cols = this.columns();
    return rows.filter((row) =>
      cols.some((col) => this.formatCell(row, col).toLowerCase().includes(query)),
    );
  });

  protected readonly sortedData = computed(() => {
    const rows = this.filteredData();
    const key = this.sortKey();
    if (!key || this.serverPagination()) {
      return rows;
    }

    const dir = this.sortDir() === 'asc' ? 1 : -1;
    const col = this.columns().find((c) => c.key === key);

    return [...rows].sort((a, b) => {
      const va = col?.formatter ? col.formatter(a) : this.readPath(a, key);
      const vb = col?.formatter ? col.formatter(b) : this.readPath(b, key);

      if (va === vb) {
        return 0;
      }
      if (va === null || va === undefined || va === '') {
        return 1;
      }
      if (vb === null || vb === undefined || vb === '') {
        return -1;
      }
      if (typeof va === 'number' && typeof vb === 'number') {
        return (va - vb) * dir;
      }
      return String(va).localeCompare(String(vb), 'pt-BR', { numeric: true, sensitivity: 'base' }) * dir;
    });
  });

  protected readonly totalCount = computed(() =>
    this.serverPagination() && this.totalItems() !== null
      ? (this.totalItems() as number)
      : this.sortedData().length,
  );

  protected readonly pagedData = computed(() => {
    const rows = this.sortedData();
    if (this.serverPagination()) {
      return rows;
    }
    const start = (this.page() - 1) * this.pageSize();
    return rows.slice(start, start + this.pageSize());
  });

  protected readonly rangeStart = computed(() =>
    this.totalCount() === 0 ? 0 : (this.page() - 1) * this.pageSize() + 1,
  );

  protected readonly rangeEnd = computed(() =>
    Math.min(this.page() * this.pageSize(), this.totalCount()),
  );

  constructor() {
    effect(() => {
      this.pageSize.set(this.initialPageSize());
    });
  }

  protected onSearchChange(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.searchTerm.set(value);
    this.page.set(1);
    this.searchChange.emit(value);
  }

  protected toggleSort(key: string): void {
    let nextDir: SortDirection = 'asc';
    if (this.sortKey() === key) {
      nextDir = this.sortDir() === 'asc' ? 'desc' : 'asc';
      this.sortDir.set(nextDir);
    } else {
      this.sortKey.set(key);
      this.sortDir.set('asc');
    }
    this.sortChange.emit({ key, direction: nextDir });
  }

  protected onPageChange(nextPage: number): void {
    this.page.set(nextPage);
    this.pageChange.emit({ page: nextPage, pageSize: this.pageSize() });
  }

  protected onPageSizeChange(event: Event): void {
    const nextSize = Number.parseInt((event.target as HTMLSelectElement).value, 10) || 10;
    this.pageSize.set(nextSize);
    this.page.set(1);
    this.pageChange.emit({ page: 1, pageSize: nextSize });
  }

  protected formatCell(row: T, col: DataTableColumn<T>): string {
    if (col.formatter) {
      return col.formatter(row);
    }
    const value = this.readPath(row, col.key);
    if (value === null || value === undefined || value === '') {
      return '—';
    }
    return String(value);
  }

  protected trackRow(index: number, row: T): unknown {
    const field = this.trackByField();
    const id = this.readPath(row, field);
    return id ?? index;
  }

  protected actionButtonClass(action: DataTableAction<T>): string {
    const variant = action.variant ?? 'light';
    return variant === 'light' ? 'btn-light border' : `btn-outline-${variant}`;
  }

  private readPath(row: T, path: string): unknown {
    return path.split('.').reduce<unknown>((acc, segment) => {
      if (acc && typeof acc === 'object' && segment in acc) {
        return (acc as Record<string, unknown>)[segment];
      }
      return undefined;
    }, row);
  }
}
