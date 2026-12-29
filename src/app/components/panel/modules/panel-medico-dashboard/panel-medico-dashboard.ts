import { Component, Output, EventEmitter, HostListener, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { CounterStateService } from '../../../../services/counter-state.service';

@Component({
  selector: 'app-panel-medico-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './panel-medico-dashboard.html'
})
export class PanelMedicoDashboardComponent implements OnInit, OnDestroy {
  @Output() onNavegar = new EventEmitter<string>();
  @Output() onVerHistoriaPaciente = new EventEmitter<string>();
  @Output() onAtenderPaciente = new EventEmitter<any>();
  @Output() onNotificar = new EventEmitter<string>();

  menuOpcionesCitaId: number | null = null;
  citaSeleccionadaVer: any | null = null;

  searchQuery = '';
  filtroFecha = '';
  filtroEstado: 'TODOS' | 'ESPERA' | 'EN_ATENCION' | 'FINALIZADA' | 'CANCELADA' = 'TODOS';
  showFiltrosDropdown = false;
  showExportarDropdown = false;
  showOpcionesDropdown = false;
  mesMiniCursor = new Date();
  private stateSub?: Subscription;

  get hoyISO(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  constructor(
    public counterState: CounterStateService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.counterState.hidratarDesdeSupabase();
    this.stateSub = this.counterState.stateUpdated$.subscribe(() => {
      this.cdr.markForCheck();
    });
  }

  ngOnDestroy(): void {
    this.stateSub?.unsubscribe();
  }

  @HostListener('document:click')
  closeDropdowns(): void {
    this.menuOpcionesCitaId = null;
    this.showFiltrosDropdown = false;
    this.showExportarDropdown = false;
    this.showOpcionesDropdown = false;
  }

  limpiarFiltros(): void {
    this.searchQuery = '';
    this.filtroFecha = '';
    this.filtroEstado = 'TODOS';
    this.showFiltrosDropdown = false;
  }

  get nombreMesAnio(): string {
    const meses = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
    return `${meses[this.mesMiniCursor.getMonth()]} ${this.mesMiniCursor.getFullYear()}`;
  }

  get diasMiniCalendario(): { fecha: string; dia: number; esMesActual: boolean; esHoy: boolean; tieneCitas: boolean }[] {
    const year = this.mesMiniCursor.getFullYear();
    const month = this.mesMiniCursor.getMonth();
    const startOffset = (new Date(year, month, 1).getDay() + 6) % 7;
    const cells: { fecha: string; dia: number; esMesActual: boolean; esHoy: boolean; tieneCitas: boolean }[] = [];
    for (let i = 0; i < 42; i++) {
      const dt = new Date(year, month, 1 - startOffset + i);
      const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
      const tieneCitas = this.counterState.citas.some(c => c.tipo === 'MEDICA' && c.fecha === iso);
      cells.push({
        fecha: iso,
        dia: dt.getDate(),
        esMesActual: dt.getMonth() === month,
        esHoy: iso === this.hoyISO,
        tieneCitas
      });
    }
    return cells;
  }

  cambiarMesMini(delta: number): void {
    this.mesMiniCursor = new Date(this.mesMiniCursor.getFullYear(), this.mesMiniCursor.getMonth() + delta, 1);
  }

  seleccionarDiaMini(fechaISO: string): void {
    this.filtroFecha = this.filtroFecha === fechaISO ? '' : fechaISO;
    const [y, m] = fechaISO.split('-').map(Number);
    this.mesMiniCursor = new Date(y, m - 1, 1);
  }

  toggleMenuOpcionesCita(id: number, e: Event): void {
    e.stopPropagation();
    this.menuOpcionesCitaId = this.menuOpcionesCitaId === id ? null : id;
  }

  private get citasMedicasCombinadas() {
    const base = this.counterState.citas
      .filter(c => c.tipo === 'MEDICA')
      .map(c => {
        const pacKey = (c.paciente || '').trim().toLowerCase();
        const salaMatch = this.counterState.salaEspera.find(s => {
          const area = (s.salaAsignada || '').toLowerCase();
          const esMedica = area.includes('médica') || area.includes('medica') || (!area.includes('baño') && !area.includes('grooming') && !area.includes('movil'));
          return esMedica && s.estado !== 'Cancelado' && (s.paciente || '').trim().toLowerCase() === pacKey;
        });
        let estado = c.estado;
        if (salaMatch && estado !== 'CANCELADA' && estado !== 'FINALIZADA') {
          if (salaMatch.estado === 'En atención') estado = 'EN_ATENCION';
          else if (salaMatch.estado === 'Atendido') estado = 'FINALIZADA';
          else if (salaMatch.estado === 'Cancelado') estado = 'CANCELADA';
        }
        return { ...c, estado, origen: 'CITA' as const, idSala: salaMatch?.id };
      });
    const keys = new Set(base.map(c => (c.paciente || '').trim().toLowerCase()));
    const extra: any[] = [];
    for (const s of this.counterState.salaEspera) {
      const area = (s.salaAsignada || '').toLowerCase();
      const esMedica = area.includes('médica') || area.includes('medica') || (!area.includes('baño') && !area.includes('grooming') && !area.includes('movil'));
      if (!esMedica || s.estado === 'Cancelado') continue;
      if (!keys.has((s.paciente || '').trim().toLowerCase())) {
        extra.push({
          id: s.id,
          origen: 'SALA' as const,
          idSala: s.id,
          tipo: 'MEDICA',
          fecha: this.hoyISO,
          hora: (s.fechaRegistro || '').split(' ').slice(1).join(' ') || '09:00',
          paciente: s.paciente,
          especie: (s.especie || '').toLowerCase().includes('fel') || (s.especie || '').toLowerCase().includes('gat') ? 'Gato' : 'Perro',
          raza: s.raza || '-',
          tutor: s.propietario,
          telefono: s.telefono || '',
          servicio: s.tipoAtencion || 'Consulta General',
          responsable: s.medicoAsignado || 'Médico Veterinario',
          estado: s.estado === 'En atención' ? 'EN_ATENCION' : (s.estado === 'Atendido' ? 'FINALIZADA' : 'LLEGO'),
          precio: 35,
          observacion: s.notas || ''
        });
      }
    }
    return [...base, ...extra];
  }

  get countEnEspera(): number {
    return this.citasMedicasCombinadas.filter(c => c.estado === 'PROGRAMADA' || c.estado === 'LLEGO').length;
  }

  get countEnSala(): number {
    return this.citasMedicasCombinadas.filter(c => c.estado === 'LLEGO').length;
  }

  get countProgramadas(): number {
    return this.citasMedicasCombinadas.filter(c => c.estado === 'PROGRAMADA').length;
  }

  get countEnConsultorio(): number {
    return this.citasMedicasCombinadas.filter(c => c.estado === 'EN_ATENCION').length;
  }

  get countTerminadas(): number {
    return this.citasMedicasCombinadas.filter(c => c.estado === 'FINALIZADA').length;
  }

  get totalCitasMedicasHoy(): number {
    return this.citasMedicasCombinadas.length;
  }

  get pacientesEnTriajeCount(): number {
    return this.citasMedicasCombinadas.filter(c => c.estado === 'LLEGO' || c.estado === 'PROGRAMADA').length;
  }

  get atencionesActivasCount(): number {
    return this.counterState.atencionesMedicasHCE.filter(a => a.estado === 'ABIERTA').length;
  }

  get recetasEmitidasHoy(): number {
    return this.counterState.recetasMedicasHCE.length;
  }

  getTutorDni(cita: any): string {
    const match = this.counterState.mascotas.find(
      m => m.nombre.toLowerCase() === (cita.paciente || '').toLowerCase() ||
           m.tutorNombre.toLowerCase() === (cita.tutor || '').toLowerCase()
    );
    return match?.tutorDni || '';
  }

  getTutorTelefono(cita: any): string {
    const match = this.counterState.mascotas.find(
      m => m.nombre.toLowerCase() === (cita.paciente || '').toLowerCase() ||
           m.tutorNombre.toLowerCase() === (cita.tutor || '').toLowerCase()
    );
    return match?.tutorTelefono || cita.telefono || '—';
  }

  getEstadoLabel(estado: string): string {
    if (estado === 'EN_ATENCION') return 'En Consultorio';
    if (estado === 'FINALIZADA') return 'Consulta Terminada';
    if (estado === 'CANCELADA') return 'Cancelada';
    return 'En Espera';
  }

  getEstadoClase(estado: string): string {
    if (estado === 'EN_ATENCION') return 'bg-cyan-50 text-[#0F9EDA]';
    if (estado === 'FINALIZADA') return 'bg-[#e6f8f0] text-[#12a150]';
    if (estado === 'CANCELADA') return 'bg-rose-50 text-rose-600';
    return 'bg-amber-50 text-amber-700';
  }

  get citasMedicasDelDia() {
    const q = this.searchQuery.toLowerCase().trim();
    return this.citasMedicasCombinadas.filter(c => {

      const matchFecha = !this.filtroFecha || c.fecha === this.filtroFecha;
      const matchEstado =
        (this.filtroEstado === 'TODOS' && c.estado !== 'CANCELADA') ||
        (this.filtroEstado === 'ESPERA' && (c.estado === 'PROGRAMADA' || c.estado === 'LLEGO')) ||
        c.estado === this.filtroEstado;

      const dni = this.getTutorDni(c).toLowerCase();
      const matchQ = !q ||
        String(c.id).includes(q) ||
        (c.paciente || '').toLowerCase().includes(q) ||
        (c.tutor || '').toLowerCase().includes(q) ||
        (c.servicio || '').toLowerCase().includes(q) ||
        dni.includes(q);

      return matchFecha && matchEstado && matchQ;
    });
  }

  iniciarTriajeParaCita(cita: any): void {
    if (cita && cita.estado !== 'FINALIZADA' && cita.estado !== 'CANCELADA') {
      cita.estado = 'EN_ATENCION';
      this.counterState.syncActualizarCita(cita.id, { estado: 'EN_ATENCION' });
    }
    if (cita?.paciente) {
      this.counterState.medicoMotivoActivo = {
        paciente: cita.paciente,
        servicios: (cita.servicio || '').split(',').map((s: string) => s.trim()).filter(Boolean)
      };
    }
    this.menuOpcionesCitaId = null;
    this.onAtenderPaciente.emit(cita);
  }

  abrirModalVer(cita: any): void {
    this.menuOpcionesCitaId = null;
    this.citaSeleccionadaVer = cita;
  }

  cerrarModalVer(): void {
    this.citaSeleccionadaVer = null;
  }

  finalizarCita(cita: any): void {
    this.menuOpcionesCitaId = null;
    cita.estado = 'FINALIZADA';
    this.counterState.syncActualizarCita(cita.id, { estado: 'FINALIZADA' });
    this.onNotificar.emit(`Consulta de ${cita.paciente} marcada como terminada`);
  }

  cancelarCita(cita: any): void {
    this.menuOpcionesCitaId = null;
    cita.estado = 'CANCELADA';
    if (cita.origen === 'SALA') {
      this.counterState.syncActualizarSalaEspera(cita.id, 'Cancelado');
    } else {
      this.counterState.syncActualizarCita(cita.id, { estado: 'CANCELADA' });
      if (cita.idSala) {
        this.counterState.syncActualizarSalaEspera(cita.idSala, 'Cancelado');
      }
    }
    this.onNotificar.emit(`Cita de ${cita.paciente} cancelada`);
  }

  async eliminarCita(cita: any): Promise<void> {
    this.menuOpcionesCitaId = null;
    if (!confirm(`¿Eliminar la cita de ${cita.paciente}? Esta acción la quitará de la base de datos.`)) return;

    const ok = await this.counterState.syncEliminarCitaMedicaCompleta({
      id: cita.id,
      paciente: cita.paciente,
      tutor: cita.tutor,
      origen: cita.origen,
      idSala: cita.idSala
    });
    if (ok) {
      this.onNotificar.emit(`Cita de ${cita.paciente} eliminada`);
    }
  }

  verHistoriaClinica(cita?: any): void {
    this.menuOpcionesCitaId = null;
    const targetCita = cita || this.citaSeleccionadaVer;
    if (this.citaSeleccionadaVer) {
      this.cerrarModalVer();
    }
    if (targetCita && targetCita.paciente) {
      this.onVerHistoriaPaciente.emit(targetCita.paciente);
    } else {
      this.onNavegar.emit('medico_pacientes');
    }
  }

  exportarCitasCSV(): void {
    const lista = this.citasMedicasDelDia;
    const headers = ['ID', 'Fecha', 'Hora', 'Paciente', 'Especie', 'Raza', 'Tutor', 'DNI', 'Motivo / Servicio', 'Estado'];
    const rows = lista.map((c) => [
      c.id,
      c.fecha,
      c.hora,
      c.paciente,
      c.especie,
      c.raza,
      c.tutor,
      this.getTutorDni(c) || '—',
      c.servicio,
      this.getEstadoLabel(c.estado)
    ]);

    const csv = [headers, ...rows]
      .map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Pacientes_Citados_Hoy.csv';
    a.click();
    URL.revokeObjectURL(url);
    this.onNotificar.emit(`Exportados ${lista.length} paciente(s) citado(s)`);
  }
}
