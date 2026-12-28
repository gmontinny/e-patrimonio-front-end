import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NgbActiveModal, NgbPagination } from '@ng-bootstrap/ng-bootstrap';
import { LookupOption } from './lookup.model';

@Component({
  selector: 'app-lookup-modal',
  standalone: true,
  imports: [NgbPagination],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="modal-header bg-primary text-white py-2 px-3">
      <h5 class="modal-title fs-15 fw-semibold mb-0">
        <i class="ri-search-2-line me-1" aria-hidden="true"></i> {{ title() }}
      </h5>
      <button
        type="button"
        class="btn-close btn-close-white"
        aria-label="Fechar pesquisa"
        (click)="activeModal.dismiss()"
      ></button>
    </div>

    <div class="modal-body p-3">
      <div class="input-group input-group-sm mb-3">
        <span class="input-group-text bg-white text-muted">
          <i class="ri-search-line" aria-hidden="true"></i>
        </span>
        <input
          type="search"
          class="form-control"
          [placeholder]="searchPlaceholder()"
          [value]="query()"
          (input)="onQueryInput($event)"
          autofocus
        />
      </div>

      <div class="table-responsive border rounded" style="max-height: 360px">
        <table class="table table-sm table-hover align-middle mb-0">
          <thead class="table-light sticky-top">
            <tr>
              <th style="width: 110px">Código</th>
              <th>Descrição</th>
              <th class="text-end" style="width: 100px">Ação</th>
            </tr>
          </thead>
          <tbody>
            @for (option of pagedOptions(); track option.id) {
              <tr
                style="cursor: pointer"
                [class.table-primary]="selectedId() === option.id"
                (click)="select(option)"
              >
                <td class="fw-medium text-muted">{{ option.code ?? option.id }}</td>
                <td>
                  <div class="fw-medium">{{ option.label }}</div>
                  @if (option.subtitle) {
                    <small class="text-muted">{{ option.subtitle }}</small>
                  }
                </td>
                <td class="text-end">
                  <button
                    type="button"
                    class="btn btn-sm btn-outline-primary py-0 px-2"
                    (click)="$event.stopPropagation(); select(option)"
                  >
                    Selecionar
                  </button>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="3" class="text-center text-muted py-4">
                  Nenhum item encontrado para a pesquisa informada.
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      @if (filteredOptions().length > pageSize) {
        <div class="d-flex justify-content-between align-items-center mt-2">
          <small class="text-muted">{{ filteredOptions().length }} resultado(s)</small>
          <ngb-pagination
            class="mb-0"
            size="sm"
            [collectionSize]="filteredOptions().length"
            [page]="page()"
            [pageSize]="pageSize"
            [maxSize]="5"
            (pageChange)="page.set($event)"
          />
        </div>
      }
    </div>

    <div class="modal-footer py-2 px-3">
      <button type="button" class="btn btn-light border btn-sm" (click)="activeModal.dismiss()">
        Cancelar
      </button>
    </div>
  `,
})
export class LookupModalComponent<T = unknown> {
  protected readonly activeModal = inject(NgbActiveModal);

  readonly title = signal('Pesquisar registro');
  readonly searchPlaceholder = signal('Digite código ou descrição...');
  readonly options = signal<readonly LookupOption<T>[]>([]);
  readonly selectedId = signal<string | number | null>(null);

  protected readonly query = signal('');
  protected readonly page = signal(1);
  protected readonly pageSize = 8;

  protected readonly filteredOptions = computed(() => {
    const term = this.query().trim().toLowerCase();
    const list = this.options();
    if (!term) {
      return list;
    }
    return list.filter(
      (item) =>
        item.label.toLowerCase().includes(term) ||
        String(item.code ?? item.id)
          .toLowerCase()
          .includes(term) ||
        (item.subtitle ?? '').toLowerCase().includes(term),
    );
  });

  protected readonly pagedOptions = computed(() => {
    const start = (this.page() - 1) * this.pageSize;
    return this.filteredOptions().slice(start, start + this.pageSize);
  });

  protected onQueryInput(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
    this.page.set(1);
  }

  protected select(option: LookupOption<T>): void {
    this.activeModal.close(option);
  }
}
