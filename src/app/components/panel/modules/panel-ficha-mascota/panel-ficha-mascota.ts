import { Component, Input, Output, EventEmitter, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { FichaGrooming, MascotaRegistro, HistorialGroomingItem, HistorialMedicoItem } from '../../../../models/counter-panel.models';
import { CounterStateService } from '../../../../services/counter-state.service';

@Component({
  selector: 'app-panel-ficha-mascota',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './panel-ficha-mascota.html'
})
export class PanelFichaMascotaComponent implements OnInit {
  @Input() ficha: FichaGrooming | null = null;
  @Output() onVolver = new EventEmitter<void>();
  @Output() onNotificar = new EventEmitter<string>();

  // Modos de visualización: 'lista' (tabla estilo productos) o 'detalle' (ficha completa con historial)
  vistaModo: 'lista' | 'detalle' = 'lista';
  fichaSeleccionada: FichaGrooming | null = null;
  tabHistorial: 'grooming' | 'medico' = 'grooming';

  searchQuery = '';
  filtroEspecie = 'TODAS';
  currentPage = 1;
  pageSize = 5;

  constructor(public counterState: CounterStateService) {}

  ngOnInit(): void {
    if (this.ficha) {
      this.fichaSeleccionada = this.ficha;
      this.vistaModo = 'detalle';
    }
  }

  // Lista de mascotas atendidas en grooming (usamos fichasGrooming y mascotas registradas)
  get listaMascotasGrooming(): FichaGrooming[] {
    const q = this.searchQuery.toLowerCase().trim();
    const esp = this.filtroEspecie;

    return this.counterState.fichasGrooming.filter(f => {
      const matchQ = !q || f.paciente.toLowerCase().includes(q) || f.raza.toLowerCase().includes(q) || f.tutor.toLowerCase().includes(q);
      const matchEsp = esp === 'TODAS' || f.especie.toUpperCase() === esp.toUpperCase();
      return matchQ && matchEsp;
    });
  }

  get pagedMascotas(): FichaGrooming[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.listaMascotasGrooming.slice(start, start + this.pageSize);
  }

  get totalPages(): number {
    return Math.ceil(this.listaMascotasGrooming.length / this.pageSize) || 1;
  }

  setPage(p: number): void {
    if (p >= 1 && p <= this.totalPages) {
      this.currentPage = p;
    }
  }

  verFichaDetallada(f: FichaGrooming): void {
    this.fichaSeleccionada = f;
    this.vistaModo = 'detalle';
    this.tabHistorial = 'grooming';
  }

  volverALista(): void {
    this.vistaModo = 'lista';
  }

  get mascotaInfo(): MascotaRegistro | undefined {
    if (!this.fichaSeleccionada) return undefined;
    return this.counterState.mascotas.find(m => m.nombre.toLowerCase() === this.fichaSeleccionada!.paciente.toLowerCase());
  }

  get historialGrooming(): HistorialGroomingItem[] {
    return this.fichaSeleccionada?.historialGrooming || [
      {
        id: 1,
        fecha: '12/11/2026',
        servicio: this.fichaSeleccionada?.especificacion_corte || 'Baño y Estética',
        especificacion: this.fichaSeleccionada?.especificacion_corte || '',
        groomer: this.fichaSeleccionada?.groomerNombre || 'Carlos Ramos',
        precio: 45.00
      }
    ];
  }

  get historialMedico(): HistorialMedicoItem[] {
    if (this.fichaSeleccionada?.historialMedico && this.fichaSeleccionada.historialMedico.length > 0) {
      return this.fichaSeleccionada.historialMedico;
    }

    // Buscar también en incidenciasGrooming
    const incidencias = this.counterState.incidenciasGrooming.filter(i => 
      this.fichaSeleccionada && i.paciente.toLowerCase() === this.fichaSeleccionada.paciente.toLowerCase()
    );

    return incidencias.map(i => ({
      id: i.id_incidencia,
      fecha: i.fecha,
      tipo: i.tipo || 'Novedad Clínica',
      descripcion: i.descripcion,
      severidad: (i.severidad || 'MODERADA') as any,
      detectadoPor: i.groomerNombre
    }));
  }
}
