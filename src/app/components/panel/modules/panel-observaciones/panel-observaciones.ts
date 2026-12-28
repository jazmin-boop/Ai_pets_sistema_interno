import { Component, Output, EventEmitter, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CounterStateService } from '../../../../services/counter-state.service';
import { IncidenciaGrooming, FichaGrooming } from '../../../../models/counter-panel.models';

export interface ObservacionUnificada {
  uid: string;
  id: number;
  id_ficha: number;
  paciente: string;
  raza: string;
  tutor: string;
  servicio: string;
  area: 'Baños' | 'Baños y Cortes';
  categoria: 'Antecedente Médico' | 'Grooming';
  tipo: string;
  severidad: 'LEVE' | 'MODERADA' | 'ALTA';
  descripcion: string;
  fecha: string;
  responsable: string;
  source: 'incidencia' | 'historial';
}

@Component({
  selector: 'app-panel-observaciones',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './panel-observaciones.html'
})
export class PanelObservacionesComponent {
  @Output() onNotificar = new EventEmitter<string>();
  @Output() onVerFicha = new EventEmitter<FichaGrooming>();

  searchQuery = '';
  filtroArea: 'TODAS' | 'Baños' | 'Baños y Cortes' = 'TODAS';
  filtroCategoria: 'TODAS' | 'Antecedente Médico' | 'Grooming' = 'TODAS';
  showFiltrosDropdown = false;
  showExportarDropdown = false;
  showOpcionesDropdown = false;
  menuOpcionesUid: string | null = null;

  // Modales estilo Clientes Counter
  observacionSeleccionada: ObservacionUnificada | null = null;
  observacionEditando: ObservacionUnificada | null = null;
  editCategoria: 'Antecedente Médico' | 'Grooming' = 'Grooming';
  editTipo = '';
  editSeveridad: 'LEVE' | 'MODERADA' | 'ALTA' = 'MODERADA';
  editDescripcion = '';
  observacionAEliminar: ObservacionUnificada | null = null;
  showModalNuevaObservacion = false;

  // Formulario Nueva Observación
  nuevaFichaId: number | null = null;
  nuevaCategoria: 'Antecedente Médico' | 'Grooming' = 'Grooming';
  tipoNovedad = 'Ectoparásitos (Pulgas/Garrapatas)';
  severidadNovedad: 'LEVE' | 'MODERADA' | 'ALTA' = 'MODERADA';
  descripcionObservacion = '';

  hallazgosGroomingArea: string[] = [
    'Ectoparásitos (Pulgas/Garrapatas)',
    'Nudos Severos / Fieltro en Manto',
    'Muda Abundante / Subpelo',
    'Comportamiento / Reactivo al Secador',
    'Uñas Largas / Vena Alta',
    'Mal Olor / Glándulas Anales',
    'Piel Reseca / Descamación'
  ];

  constructor(public counterState: CounterStateService) {
    const enCola = this.fichasEnCola;
    if (enCola.length > 0) {
      this.nuevaFichaId = enCola[0].id_ficha;
    }
  }

  // Solo animales actualmente en cola (En Canil / En Tina) ordenados por N° de Orden
  get fichasEnCola(): FichaGrooming[] {
    return this.counterState.fichasGrooming
      .filter(f => f.estado === 'EN_ESPERA' || f.estado === 'EN_PROCESO')
      .slice()
      .sort((a, b) => (a.id_cita || a.id_ficha) - (b.id_cita || b.id_ficha));
  }

  // Tipos disponibles según Categoría seleccionada (conectado al historial médico de la mascota)
  get tiposHallazgoDisponibles(): string[] {
    if (this.nuevaCategoria === 'Grooming') {
      return this.hallazgosGroomingArea;
    }
    const ficha = this.counterState.fichasGrooming.find(f => f.id_ficha === Number(this.nuevaFichaId));
    const tiposHistorial = (ficha?.historialMedico || [])
      .map(h => h.tipo)
      .filter((t, i, arr) => !!t && arr.indexOf(t) === i);
    return tiposHistorial.length > 0 ? tiposHistorial : ['Sin antecedentes médicos en historial'];
  }

  onFichaColaChange(): void {
    if (this.nuevaCategoria === 'Antecedente Médico') {
      const lista = this.tiposHallazgoDisponibles;
      this.tipoNovedad = lista[0] || '';
    }
  }

  onCategoriaChange(): void {
    const lista = this.tiposHallazgoDisponibles;
    this.tipoNovedad = lista[0] || '';
  }

  @HostListener('document:click')
  closeAllDropdowns(): void {
    this.showFiltrosDropdown = false;
    this.showExportarDropdown = false;
    this.showOpcionesDropdown = false;
    this.menuOpcionesUid = null;
  }

  limpiarFiltros(): void {
    this.searchQuery = '';
    this.filtroArea = 'TODAS';
    this.filtroCategoria = 'TODAS';
    this.showFiltrosDropdown = false;
  }

  exportar(tipo: 'PDF' | 'EXCEL'): void {
    this.showExportarDropdown = false;
    this.onNotificar.emit(`Exportando observaciones de grooming a ${tipo}...`);
  }

  private resolverArea(ficha?: FichaGrooming): 'Baños' | 'Baños y Cortes' {
    const spec = (ficha?.especificacion_corte || '').toUpperCase();
    return spec.includes('CORTE') ? 'Baños y Cortes' : 'Baños';
  }

  private resolverCategoria(tipo: string): 'Antecedente Médico' | 'Grooming' {
    const t = (tipo || '').toLowerCase();
    if (
      t.includes('dermatitis') ||
      t.includes('otitis') ||
      t.includes('ectopar') ||
      t.includes('pulga') ||
      t.includes('garrapata') ||
      t.includes('médic') ||
      t.includes('medic') ||
      t.includes('alerg') ||
      t.includes('sarro') ||
      t.includes('uña') ||
      t.includes('sangrado')
    ) {
      return 'Antecedente Médico';
    }
    return 'Grooming';
  }

  get observacionesUnificadas(): ObservacionUnificada[] {
    const lista: ObservacionUnificada[] = [];
    const seenKeys = new Set<string>();

    // 1. Incidencias registradas en Grooming (Baños y Baños y Cortes)
    for (const inc of this.counterState.incidenciasGrooming) {
      const ficha = this.counterState.fichasGrooming.find(
        f => f.id_ficha === inc.id_ficha || f.paciente.toLowerCase() === inc.paciente.toLowerCase()
      );
      const tipo = inc.tipo || 'Observación Grooming';
      const key = `${inc.paciente.toLowerCase()}|${inc.fecha}`;
      seenKeys.add(key);

      lista.push({
        uid: `inc-${inc.id_incidencia}`,
        id: inc.id_incidencia,
        id_ficha: inc.id_ficha,
        paciente: inc.paciente,
        raza: ficha?.raza || 'Mascota',
        tutor: ficha?.tutor || 'Tutor registrado',
        servicio: ficha?.especificacion_corte || 'Baño / Grooming',
        area: this.resolverArea(ficha),
        categoria: this.resolverCategoria(tipo),
        tipo,
        severidad: inc.severidad || 'MODERADA',
        descripcion: inc.descripcion,
        fecha: inc.fecha,
        responsable: inc.groomerNombre,
        source: 'incidencia'
      });
    }

    // 2. Antecedentes médicos y registros del historial de cada ficha en Baños / Baños y Cortes
    for (const f of this.counterState.fichasGrooming) {
      for (const h of f.historialMedico || []) {
        const key = `${f.paciente.toLowerCase()}|${h.fecha}`;
        if (seenKeys.has(key)) continue;
        seenKeys.add(key);

        lista.push({
          uid: `hist-${f.id_ficha}-${h.id}`,
          id: h.id,
          id_ficha: f.id_ficha,
          paciente: f.paciente,
          raza: f.raza,
          tutor: f.tutor,
          servicio: f.especificacion_corte || 'Baño / Grooming',
          area: this.resolverArea(f),
          categoria: this.resolverCategoria(h.tipo),
          tipo: h.tipo,
          severidad: h.severidad || 'MODERADA',
          descripcion: h.descripcion,
          fecha: h.fecha,
          responsable: h.detectadoPor,
          source: 'historial'
        });
      }
    }

    return lista;
  }

  get observacionesFiltradas(): ObservacionUnificada[] {
    const q = this.searchQuery.toLowerCase().trim();
    return this.observacionesUnificadas.filter(o => {
      const matchSearch =
        !q ||
        o.paciente.toLowerCase().includes(q) ||
        o.tutor.toLowerCase().includes(q) ||
        o.tipo.toLowerCase().includes(q) ||
        o.descripcion.toLowerCase().includes(q) ||
        o.area.toLowerCase().includes(q) ||
        o.categoria.toLowerCase().includes(q);
      const matchArea = this.filtroArea === 'TODAS' || o.area === this.filtroArea;
      const matchCat = this.filtroCategoria === 'TODAS' || o.categoria === this.filtroCategoria;
      return matchSearch && matchArea && matchCat;
    });
  }

  toggleMenuOpciones(uid: string, e: Event): void {
    e.stopPropagation();
    this.menuOpcionesUid = this.menuOpcionesUid === uid ? null : uid;
  }

  verObservacion(o: ObservacionUnificada): void {
    this.menuOpcionesUid = null;
    this.observacionSeleccionada = o;
  }

  editarObservacion(o: ObservacionUnificada, e?: Event): void {
    e?.stopPropagation();
    this.menuOpcionesUid = null;
    this.observacionEditando = o;
    this.editCategoria = o.categoria;
    this.editTipo = o.tipo;
    this.editSeveridad = o.severidad;
    this.editDescripcion = o.descripcion;
  }

  guardarEdicionObservacion(): void {
    if (!this.observacionEditando) return;
    if (!this.editDescripcion.trim()) {
      this.onNotificar.emit('Ingresa la descripción de la observación.');
      return;
    }
    const target = this.observacionEditando;
    if (target.source === 'incidencia') {
      const inc = this.counterState.incidenciasGrooming.find(i => i.id_incidencia === target.id);
      if (inc) {
        inc.tipo = this.editTipo;
        inc.severidad = this.editSeveridad;
        inc.descripcion = this.editDescripcion.trim();
        this.counterState.syncActualizarIncidenciaGrooming(inc.id_incidencia, inc);
      }
    } else {
      const ficha = this.counterState.fichasGrooming.find(f => f.id_ficha === target.id_ficha);
      const hist = ficha?.historialMedico?.find(h => h.id === target.id);
      if (hist) {
        hist.tipo = this.editTipo;
        hist.severidad = this.editSeveridad;
        hist.descripcion = this.editDescripcion.trim();
      }
    }
    this.observacionEditando = null;
    this.onNotificar.emit(`Observación de ${target.paciente} actualizada.`);
  }

  confirmarEliminar(o: ObservacionUnificada, e?: Event): void {
    e?.stopPropagation();
    this.menuOpcionesUid = null;
    this.observacionAEliminar = o;
  }

  eliminarObservacion(): void {
    if (!this.observacionAEliminar) return;
    const target = this.observacionAEliminar;
    if (target.source === 'incidencia') {
      this.counterState.incidenciasGrooming = this.counterState.incidenciasGrooming.filter(
        i => i.id_incidencia !== target.id
      );
      this.counterState.syncEliminarIncidenciaGrooming(target.id);
    } else {
      const ficha = this.counterState.fichasGrooming.find(f => f.id_ficha === target.id_ficha);
      if (ficha?.historialMedico) {
        ficha.historialMedico = ficha.historialMedico.filter(h => h.id !== target.id);
      }
    }
    this.observacionAEliminar = null;
    this.onNotificar.emit(`Observación de ${target.paciente} eliminada.`);
  }

  abrirModalNueva(): void {
    const enCola = this.fichasEnCola;
    if (enCola.length > 0 && !enCola.some(f => f.id_ficha === Number(this.nuevaFichaId))) {
      this.nuevaFichaId = enCola[0].id_ficha;
    }
    this.nuevaCategoria = 'Grooming';
    this.tipoNovedad = this.hallazgosGroomingArea[0];
    this.severidadNovedad = 'MODERADA';
    this.descripcionObservacion = '';
    this.showModalNuevaObservacion = true;
  }

  guardarObservacion(): void {
    const ficha = this.counterState.fichasGrooming.find(f => f.id_ficha === Number(this.nuevaFichaId));
    if (!ficha) {
      this.onNotificar.emit('Selecciona una mascota de Baños o Baños y Cortes.');
      return;
    }
    if (!this.descripcionObservacion.trim()) {
      this.onNotificar.emit('Ingresa el detalle de la observación.');
      return;
    }

    const nueva: IncidenciaGrooming = {
      id_incidencia: Date.now(),
      id_ficha: ficha.id_ficha,
      paciente: ficha.paciente,
      id_usuario: 4,
      groomerNombre: 'Carlos Ramos (Groomer)',
      tipo: `${this.nuevaCategoria} · ${this.tipoNovedad}`,
      severidad: this.severidadNovedad,
      descripcion: `[${this.tipoNovedad}] ${this.descripcionObservacion.trim()}`,
      fecha: '12/11/2026 ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    this.counterState.incidenciasGrooming.unshift(nueva);
    this.counterState.syncGuardarIncidenciaGrooming(nueva);

    if (!ficha.historialMedico) ficha.historialMedico = [];
    ficha.historialMedico.unshift({
      id: nueva.id_incidencia,
      fecha: nueva.fecha,
      tipo: nueva.tipo || this.tipoNovedad,
      descripcion: this.descripcionObservacion.trim(),
      severidad: this.severidadNovedad,
      detectadoPor: nueva.groomerNombre
    });

    this.showModalNuevaObservacion = false;
    this.onNotificar.emit(`Observación registrada para ${ficha.paciente}.`);
  }
}
