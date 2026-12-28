import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-footer',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <footer class="footer mt-auto py-3 bg-white text-center border-top">
      <div class="container-fluid d-flex flex-wrap justify-content-between align-items-center gap-2 px-3">
        <span class="text-muted fs-12">
          <strong class="text-primary">e-Patrimônio</strong> — Sistema de Gestão Patrimonial Pública
        </span>
        <span class="text-muted fs-12">
          Governo do Estado de Mato Grosso &copy; {{ currentYear }} • NBC TSP 07 / MCASP
        </span>
      </div>
    </footer>
  `,
})
export class FooterComponent {
  protected readonly currentYear = new Date().getFullYear();
}
