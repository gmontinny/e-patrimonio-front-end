import {
  ChangeDetectionStrategy,
  Component,
  computed,
  forwardRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { LookupModalComponent } from './lookup-modal.component';
import { LookupOption } from './lookup.model';

@Component({
  selector: 'app-lookup-field',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => LookupFieldComponent),
      multi: true,
    },
  ],
  styles: [
    `
      .lookup-suggestions {
        position: absolute;
        top: calc(100% + 2px);
        left: 0;
        right: 0;
        z-index: 1050;
        max-height: 220px;
        overflow-y: auto;
      }
    `,
  ],
  template: `
    <div class="position-relative">
      <div class="input-group">
        @if (selectedOption(); as current) {
          <span
            class="input-group-text bg-light text-primary fw-semibold fs-12"
            title="Código selecionado"
          >
            {{ current.code ?? current.id }}
          </span>
        }

        <input
          type="text"
          class="form-control"
          [id]="inputId()"
          [placeholder]="placeholder()"
          [disabled]="isDisabled()"
          [class.is-invalid]="invalid()"
          [value]="displayText()"
          autocomplete="off"
          (focus)="onFocus()"
          (blur)="onBlur()"
          (input)="onSearchInput($event)"
        />

        @if (selectedOption() && !isDisabled() && clearable()) {
          <button
            type="button"
            class="btn btn-light border"
            aria-label="Limpar seleção"
            title="Limpar seleção"
            (click)="clearSelection()"
          >
            <i class="ri-close-line" aria-hidden="true"></i>
          </button>
        }

        <button
          type="button"
          class="btn btn-outline-primary"
          [disabled]="isDisabled()"
          [attr.aria-label]="'Pesquisar ' + modalTitle()"
          [title]="'Pesquisar ' + modalTitle()"
          (click)="openModal()"
        >
          <i class="ri-search-line" aria-hidden="true"></i>
        </button>
      </div>

      @if (dropdownOpen() && !isDisabled() && inlineSuggestions().length > 0) {
        <div class="lookup-suggestions list-group shadow-sm">
          @for (opt of inlineSuggestions(); track opt.id) {
            <button
              type="button"
              class="list-group-item list-group-item-action py-2 px-3 d-flex justify-content-between align-items-center gap-2"
              (mousedown)="selectOption(opt)"
            >
              <span class="text-truncate">
                <strong class="text-primary me-2 fs-12">{{ opt.code ?? opt.id }}</strong>
                <span class="fs-13">{{ opt.label }}</span>
              </span>
              @if (opt.subtitle) {
                <small class="text-muted text-truncate">{{ opt.subtitle }}</small>
              }
            </button>
          }
        </div>
      }
    </div>
  `,
})
export class LookupFieldComponent<T = unknown> implements ControlValueAccessor {
  private readonly modalService = inject(NgbModal);

  readonly options = input<readonly LookupOption<T>[]>([]);
  readonly inputId = input<string | null>(null);
  readonly placeholder = input('Digite para buscar ou clique na lupa...');
  readonly modalTitle = input('Pesquisar registro');
  readonly clearable = input(true);
  readonly invalid = input(false);
  readonly disabled = input(false);

  readonly optionSelected = output<LookupOption<T> | null>();

  private readonly valueSignal = signal<string | number | null>(null);
  private readonly formDisabled = signal(false);
  protected readonly searchText = signal('');
  protected readonly dropdownOpen = signal(false);
  private isTyping = false;

  private onChange: (value: string | number | null) => void = () => {};
  private onTouched: () => void = () => {};

  protected readonly isDisabled = computed(() => this.disabled() || this.formDisabled());

  protected readonly selectedOption = computed<LookupOption<T> | null>(() => {
    const val = this.valueSignal();
    if (val === null || val === undefined || val === '') {
      return null;
    }
    return this.options().find((opt) => String(opt.id) === String(val)) ?? null;
  });

  protected readonly displayText = computed(() => {
    if (this.isTyping) {
      return this.searchText();
    }
    return this.selectedOption()?.label ?? this.searchText();
  });

  protected readonly inlineSuggestions = computed(() => {
    const term = this.searchText().trim().toLowerCase();
    const list = this.options();
    const filtered = term
      ? list.filter(
          (item) =>
            item.label.toLowerCase().includes(term) ||
            String(item.code ?? item.id)
              .toLowerCase()
              .includes(term),
        )
      : list;
    return filtered.slice(0, 6);
  });

  writeValue(value: string | number | null): void {
    this.valueSignal.set(value ?? null);
    this.isTyping = false;
    this.searchText.set('');
  }

  registerOnChange(fn: (value: string | number | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.formDisabled.set(isDisabled);
  }

  protected onFocus(): void {
    this.dropdownOpen.set(true);
  }

  protected onBlur(): void {
    this.onTouched();
    setTimeout(() => {
      this.dropdownOpen.set(false);
      this.isTyping = false;
      if (!this.selectedOption()) {
        this.searchText.set('');
      }
    }, 150);
  }

  protected onSearchInput(event: Event): void {
    const text = (event.target as HTMLInputElement).value;
    this.isTyping = true;
    this.searchText.set(text);
    this.dropdownOpen.set(true);
    if (!text.trim() && this.valueSignal() !== null) {
      this.valueSignal.set(null);
      this.onChange(null);
      this.optionSelected.emit(null);
    }
  }

  protected selectOption(option: LookupOption<T>): void {
    this.valueSignal.set(option.id);
    this.isTyping = false;
    this.searchText.set('');
    this.dropdownOpen.set(false);
    this.onChange(option.id);
    this.onTouched();
    this.optionSelected.emit(option);
  }

  protected clearSelection(): void {
    this.valueSignal.set(null);
    this.isTyping = false;
    this.searchText.set('');
    this.onChange(null);
    this.onTouched();
    this.optionSelected.emit(null);
  }

  protected openModal(): void {
    if (this.isDisabled()) {
      return;
    }
    const modalRef = this.modalService.open(LookupModalComponent, {
      size: 'lg',
      centered: true,
    });
    const instance = modalRef.componentInstance as LookupModalComponent<T>;
    instance.title.set(this.modalTitle());
    instance.options.set(this.options());
    instance.selectedId.set(this.valueSignal());

    modalRef.result.then(
      (chosen: LookupOption<T> | undefined) => {
        if (chosen) {
          this.selectOption(chosen);
        }
      },
      () => {
        this.onTouched();
      },
    );
  }
}
