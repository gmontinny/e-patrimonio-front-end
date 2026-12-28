import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, HostListener, inject, signal } from '@angular/core';

@Component({
  selector: 'app-tap-to-top',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (visible()) {
      <button
        type="button"
        class="scrollToTop border-0"
        style="display: flex"
        aria-label="Voltar ao topo"
        (click)="scrollToTop()"
      >
        <span class="arrow"><i class="ti ti-arrow-narrow-up fs-20"></i></span>
      </button>
    }
  `,
})
export class TapToTopComponent {
  private readonly doc = inject(DOCUMENT);
  protected readonly visible = signal(false);

  @HostListener('window:scroll')
  protected onWindowScroll(): void {
    const win = this.doc.defaultView;
    const scrollTop = win?.scrollY ?? this.doc.documentElement.scrollTop ?? 0;
    this.visible.set(scrollTop > 320);
  }

  protected scrollToTop(): void {
    this.doc.defaultView?.scrollTo({ top: 0, behavior: 'smooth' });
  }
}
