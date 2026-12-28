import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CounterStateService } from '../../../../services/counter-state.service';

@Component({
  selector: 'app-panel-sugerencias',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './panel-sugerencias.html'
})
export class PanelSugerenciasComponent {
  @Input() areaFija: 'TODAS' | 'COUNTER' | 'MEDICO' | 'GROOMING' | 'MOVILIDAD' = 'TODAS';
  @Input() remitenteDefault = 'Personal Veterinaria';
  @Input() esAdmin = false;

  search = '';
  filtroArea: 'TODAS' | 'COUNTER' | 'MEDICO' | 'GROOMING' | 'MOVILIDAD' = 'TODAS';
  filtroEstado: 'TODOS' | 'PENDIENTE' | 'REVISADA' | 'APROBADA' = 'TODOS';
  filtroPrioridad: 'TODAS' | 'ALTA' | 'MEDIA' | 'BAJA' = 'TODAS';
  filtroCategoria = 'TODAS';
  menuFilaId: number | null = null;
  showFiltrosDropdown = false;
  showExportarDropdown = false;
  showOpcionesDropdown = false;

  modalAbierto = false;
  modoModal: 'CREAR' | 'VER' | 'EDITAR' = 'CREAR';
  sugerenciaActivaId: number | null = null;

  form = {
    area: 'COUNTER' as 'COUNTER' | 'MEDICO' | 'GROOMING' | 'MOVILIDAD',
    remitente: '',
    categoria: 'Servicio Nuevo' as 'Servicio Nuevo' | 'Producto / Insumo' | 'Mejora Operativa' | 'Equipamiento',
    titulo: '',
    detalle: '',
    prioridad: 'MEDIA' as 'ALTA' | 'MEDIA' | 'BAJA'
  };

  constructor(public counterState: CounterStateService) {}

  get sugerenciasFiltradas() {
    const q = this.search.trim().toLowerCase();
    const areaEfectiva = this.esAdmin ? this.filtroArea : this.areaFija;
    return this.counterState.sugerenciasPersonal.filter(s => {
      if (areaEfectiva !== 'TODAS' && s.area !== areaEfectiva) return false;
      if (this.filtroEstado !== 'TODOS' && s.estado !== this.filtroEstado) return false;
      if (this.filtroPrioridad !== 'TODAS' && s.prioridad !== this.filtroPrioridad) return false;
      if (this.filtroCategoria !== 'TODAS' && s.categoria !== this.filtroCategoria) return false;
      if (q) {
        const hay = `${s.titulo} ${s.detalle} ${s.remitente} ${s.categoria} ${s.area}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  limpiarFiltros(): void {
    this.search = '';
    this.filtroArea = 'TODAS';
    this.filtroEstado = 'TODOS';
    this.filtroPrioridad = 'TODAS';
    this.filtroCategoria = 'TODAS';
    this.showFiltrosDropdown = false;
  }

  cerrarMenus(): void {
    this.menuFilaId = null;
    this.showFiltrosDropdown = false;
    this.showExportarDropdown = false;
    this.showOpcionesDropdown = false;
  }

  abrirNueva(): void {
    this.modoModal = 'CREAR';
    this.sugerenciaActivaId = null;
    this.form = {
      area: this.areaFija === 'TODAS' ? 'COUNTER' : this.areaFija,
      remitente: this.remitenteDefault,
      categoria: 'Servicio Nuevo',
      titulo: '',
      detalle: '',
      prioridad: 'MEDIA'
    };
    this.modalAbierto = true;
  }

  abrirModal(s: any, modo: 'VER' | 'EDITAR'): void {
    this.menuFilaId = null;
    this.modoModal = modo;
    this.sugerenciaActivaId = s.id;
    this.form = {
      area: s.area,
      remitente: s.remitente,
      categoria: s.categoria,
      titulo: s.titulo,
      detalle: s.detalle,
      prioridad: s.prioridad
    };
    this.modalAbierto = true;
  }

  guardar(): void {
    if (!this.form.titulo.trim()) return;
    if (this.modoModal === 'CREAR') {
      const ahora = new Date();
      const fecha = `${String(ahora.getDate()).padStart(2, '0')}/${String(ahora.getMonth() + 1).padStart(2, '0')}/${ahora.getFullYear()} ${ahora.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })}`;
      const nueva = {
        id: Date.now(),
        fecha,
        area: this.form.area,
        remitente: this.form.remitente || this.remitenteDefault,
        categoria: this.form.categoria,
        titulo: this.form.titulo.trim(),
        detalle: this.form.detalle.trim(),
        prioridad: this.form.prioridad,
        estado: 'PENDIENTE' as const
      };
      this.counterState.sugerenciasPersonal.unshift(nueva);
      this.counterState.syncCrearSugerencia(nueva);
    } else if (this.modoModal === 'EDITAR' && this.sugerenciaActivaId !== null) {
      const idx = this.counterState.sugerenciasPersonal.findIndex(x => x.id === this.sugerenciaActivaId);
      if (idx >= 0) {
        this.counterState.sugerenciasPersonal[idx] = {
          ...this.counterState.sugerenciasPersonal[idx],
          ...this.form
        };
        this.counterState.syncActualizarSugerencia(this.counterState.sugerenciasPersonal[idx]);
      }
    }
    this.modalAbierto = false;
  }

  cambiarEstado(s: any, nuevoEstado: 'PENDIENTE' | 'REVISADA' | 'APROBADA'): void {
    this.menuFilaId = null;
    s.estado = nuevoEstado;
    this.counterState.syncActualizarSugerencia(s);
  }

  eliminar(id: number): void {
    this.menuFilaId = null;
    this.counterState.sugerenciasPersonal = this.counterState.sugerenciasPersonal.filter(x => x.id !== id);
    this.counterState.syncEliminarSugerencia(id);
  }
}
