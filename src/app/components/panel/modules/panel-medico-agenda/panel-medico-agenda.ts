import { Component, Input, Output, EventEmitter, HostListener, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { CounterStateService } from '../../../../services/counter-state.service';
import { CitaAgendaCounter, PacienteSalaEspera } from '../../../../models/counter-panel.models';

@Component({
  selector: 'app-panel-medico-agenda',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './panel-medico-agenda.html'
})
export class PanelMedicoAgendaComponent implements OnInit, OnDestroy {
  @Input() subTab: 'hoy' | 'programadas' = 'hoy';
  @Output() onAtenderPaciente = new EventEmitter<CitaAgendaCounter>();
  @Output() onNotificar = new EventEmitter<string>();
  agendaSelectedFecha = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`;
  searchQuery = '';
  filtroEstado: 'TODOS' | 'LLEGO' | 'PROGRAMADA' | 'EN_ATENCION' | 'FINALIZADA' = 'TODOS';

  // Carrusel de fechas del mes actual (Plantilla Baños Groomer)
  nombreMesActual = '';
  hoyISO = '';
  selectedFechaISO = '';
  diasMesActual: { diaCorto: string; num: string; fechaISO: string; esHoy: boolean }[] = [];
  visibleDiasMes: { diaCorto: string; num: string; fechaISO: string; esHoy: boolean }[] = [];
  carouselStartIndex = 0;

  diasSemanaCalendario = [
    { dia: 'Lun', num: '10', activo: false },
    { dia: 'Mar', num: '11', activo: false },
    { dia: 'Mié', num: '12', numCompleto: '2026-11-12', activo: true },
    { dia: 'Jue', num: '13', activo: false },
    { dia: 'Vie', num: '14', activo: false },
    { dia: 'Sáb', num: '15', activo: false },
    { dia: 'Dom', num: '16', activo: false }
  ];

  showModalNuevaCita = false;
  citaForm: CitaAgendaCounter = {
    id: 0,
    tipo: 'MEDICA',
    fecha: `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`,
    hora: '11:00 - 11:30',
    paciente: '',
    especie: 'Perro',
    raza: '',
    tutor: '',
    telefono: '',
    servicio: 'CONSULTA MÉDICA PERLA',
    responsable: 'Dr. Carlos Mendoza',
    estado: 'PROGRAMADA',
    precio: 35.00,
    requiereMovilidad: false,
    observacion: ''
  };

  menuOpcionesCitaId: number | null = null;
  citaDetalleSala: CitaAgendaCounter | null = null;
  salaRegistroDetalle: PacienteSalaEspera | null = null;
  private finalizadasOcultasIds = new Set<number>();
  private finalizadasTsMap = new Map<number, number>();
  private autoHideTimer: any = null;
  private stateSub?: Subscription;

  constructor(
    public counterState: CounterStateService,
    private cdr: ChangeDetectorRef
  ) {
    this.inicializarCarruselMesActual();
    this.cargarEstadoFinalizadas();
    this.autoHideTimer = setInterval(() => this.limpiarFinalizadasExpiradas(), 15000);
  }

  ngOnInit(): void {
    this.stateSub = this.counterState.stateUpdated$.subscribe(() => {
      this.cdr.markForCheck();
    });
  }

  ngOnDestroy(): void {
    if (this.autoHideTimer) clearInterval(this.autoHideTimer);
    this.stateSub?.unsubscribe();
  }

  private cargarEstadoFinalizadas(): void {
    try {
      const rawOcultas = localStorage.getItem('aipets_medico_ocultas_ids');
      if (rawOcultas) JSON.parse(rawOcultas).forEach((id: number) => this.finalizadasOcultasIds.add(id));
      const rawTs = localStorage.getItem('aipets_medico_finalizadas_ts');
      if (rawTs) {
        const obj = JSON.parse(rawTs);
        Object.keys(obj).forEach(k => this.finalizadasTsMap.set(Number(k), Number(obj[k])));
      }
    } catch {}
  }

  private guardarEstadoFinalizadas(): void {
    try {
      localStorage.setItem('aipets_medico_ocultas_ids', JSON.stringify(Array.from(this.finalizadasOcultasIds)));
      const obj: Record<string, number> = {};
      this.finalizadasTsMap.forEach((v, k) => { obj[String(k)] = v; });
      localStorage.setItem('aipets_medico_finalizadas_ts', JSON.stringify(obj));
    } catch {}
  }

  private limpiarFinalizadasExpiradas(): void {
    const ahora = Date.now();
    let changed = false;
    for (const c of this.counterState.citas) {
      if (c.tipo === 'MEDICA' && c.estado === 'FINALIZADA') {
        if (!this.finalizadasTsMap.has(c.id)) {
          this.finalizadasTsMap.set(c.id, ahora);
          changed = true;
        } else if (ahora - (this.finalizadasTsMap.get(c.id) || ahora) >= 4 * 60 * 1000) {
          if (!this.finalizadasOcultasIds.has(c.id)) {
            this.finalizadasOcultasIds.add(c.id);
            changed = true;
          }
        }
      }
    }
    if (changed) this.guardarEstadoFinalizadas();
  }

  cerrarDeVistaMedico(c: CitaAgendaCounter): void {
    this.finalizadasOcultasIds.add(c.id);
    this.guardarEstadoFinalizadas();
    this.onNotificar.emit(`${c.paciente} cerrado de la vista médica (sigue en Counter para cobro).`);
  }

  private inicializarCarruselMesActual(): void {
    const ahora = new Date();
    const year = ahora.getFullYear();
    const month = ahora.getMonth();
    const meses = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
    const diasNombres = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    this.nombreMesActual = `${meses[month]} ${year}`;

    const hoyDay = ahora.getDate();
    this.hoyISO = `${year}-${String(month + 1).padStart(2, '0')}-${String(hoyDay).padStart(2, '0')}`;
    this.selectedFechaISO = this.hoyISO;

    const totalDias = new Date(year, month + 1, 0).getDate();
    const list: { diaCorto: string; num: string; fechaISO: string; esHoy: boolean }[] = [];
    for (let d = 1; d <= totalDias; d++) {
      const dt = new Date(year, month, d);
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      list.push({
        diaCorto: diasNombres[dt.getDay()],
        num: String(d).padStart(2, '0'),
        fechaISO: iso,
        esHoy: d === hoyDay
      });
    }
    this.diasMesActual = list;
    this.carouselStartIndex = Math.max(0, Math.min(hoyDay - 4, Math.max(0, totalDias - 7)));
    this.visibleDiasMes = this.diasMesActual.slice(this.carouselStartIndex, this.carouselStartIndex + 7);
  }

  moverCarrusel(delta: number): void {
    const maxStart = Math.max(0, this.diasMesActual.length - 7);
    this.carouselStartIndex = Math.max(0, Math.min(maxStart, this.carouselStartIndex + delta));
    this.visibleDiasMes = this.diasMesActual.slice(this.carouselStartIndex, this.carouselStartIndex + 7);
  }

  seleccionarDia(fechaISO: string): void {
    this.selectedFechaISO = fechaISO;
  }

  // Mini calendario lateral (estilo Counter)
  mesMiniCursor = new Date();
  fechaFiltroProgramadas = '';

  get nombreMesAnio(): string {
    const meses = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
    return `${meses[this.mesMiniCursor.getMonth()]} ${this.mesMiniCursor.getFullYear()}`;
  }

  get diasMiniCalendario(): { fecha: string; dia: number; esMesActual: boolean; esHoy: boolean; tieneCitas: boolean }[] {
    const year = this.mesMiniCursor.getFullYear();
    const month = this.mesMiniCursor.getMonth();
    const startOffset = (new Date(year, month, 1).getDay() + 6) % 7; // Lunes = 0
    const cells: { fecha: string; dia: number; esMesActual: boolean; esHoy: boolean; tieneCitas: boolean }[] = [];
    for (let i = 0; i < 42; i++) {
      const dt = new Date(year, month, 1 - startOffset + i);
      const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
      cells.push({
        fecha: iso,
        dia: dt.getDate(),
        esMesActual: dt.getMonth() === month,
        esHoy: iso === this.hoyISO,
        tieneCitas: this.counterState.citas.some(c => c.tipo === 'MEDICA' && c.estado !== 'CANCELADA' && c.fecha === iso)
      });
    }
    return cells;
  }

  cambiarMesMini(delta: number): void {
    this.mesMiniCursor = new Date(this.mesMiniCursor.getFullYear(), this.mesMiniCursor.getMonth() + delta, 1);
  }

  seleccionarDiaMini(fechaISO: string): void {
    this.fechaFiltroProgramadas = this.fechaFiltroProgramadas === fechaISO ? '' : fechaISO;
    const [y, m] = fechaISO.split('-').map(Number);
    this.mesMiniCursor = new Date(y, m - 1, 1);
  }

  irAHoy(): void {
    this.selectedFechaISO = this.hoyISO;
    const hoyIdx = this.diasMesActual.findIndex(d => d.esHoy);
    if (hoyIdx !== -1) {
      this.carouselStartIndex = Math.max(0, Math.min(hoyIdx - 3, Math.max(0, this.diasMesActual.length - 7)));
      this.visibleDiasMes = this.diasMesActual.slice(this.carouselStartIndex, this.carouselStartIndex + 7);
    }
  }

  getCitasPorEstadoProgramadas(estado: 'PROGRAMADA' | 'LLEGO' | 'EN_ATENCION' | 'FINALIZADA'): CitaAgendaCounter[] {
    if (estado === 'FINALIZADA') {
      this.limpiarFinalizadasExpiradas();
    }
    return this.citasMedicas.filter(c => {
      if (estado === 'FINALIZADA' && this.finalizadasOcultasIds.has(c.id)) return false;
      const matchEstado = c.estado === estado;
      const matchFecha = !this.selectedFechaISO || this.selectedFechaISO === this.hoyISO || c.fecha === this.selectedFechaISO;
      return matchEstado && matchFecha;
    });
  }

  // Toolbar estilo Clientes / Mascotas para Programadas
  showFiltrosDropdown = false;
  showAgruparDropdown = false;
  showExportarDropdown = false;
  showOpcionesDropdown = false;
  agruparPor: 'NINGUNO' | 'ESTADO' | 'FECHA' | 'ESPECIE' = 'NINGUNO';
  filtroUsuarioAsignado = 'TODOS';
  filtroTipoEvento = 'TODOS';

  @HostListener('document:click')
  closeDropdowns(): void {
    this.menuOpcionesCitaId = null;
    this.showFiltrosDropdown = false;
    this.showAgruparDropdown = false;
    this.showExportarDropdown = false;
    this.showOpcionesDropdown = false;
  }

  limpiarFiltrosProgramadas(): void {
    this.searchQuery = '';
    this.filtroEstado = 'TODOS';
    this.fechaFiltroProgramadas = '';
    this.filtroUsuarioAsignado = 'TODOS';
    this.filtroTipoEvento = 'TODOS';
    this.agruparPor = 'NINGUNO';
    this.showFiltrosDropdown = false;
  }

  get usuariosAsignadosDisponibles(): string[] {
    const set = new Set<string>();
    for (const c of this.counterState.citas) {
      if (c.tipo === 'MEDICA' && c.responsable) set.add(c.responsable);
    }
    return Array.from(set);
  }

  get tiposEventoDisponibles(): string[] {
    const set = new Set<string>();
    for (const c of this.counterState.citas) {
      if (c.tipo === 'MEDICA' && c.servicio) set.add(c.servicio);
    }
    return Array.from(set);
  }

  exportarProgramadas(tipo: 'PDF' | 'EXCEL'): void {
    this.showExportarDropdown = false;
    this.onNotificar.emit(`Exportando citas programadas a ${tipo}...`);
  }

  abrirOpcionesProgramadas(opcion: string): void {
    this.showOpcionesDropdown = false;
    this.onNotificar.emit(`Acción: ${opcion}`);
  }

  toggleMenuOpcionesCita(id: number, e: Event): void {
    e.stopPropagation();
    this.menuOpcionesCitaId = this.menuOpcionesCitaId === id ? null : id;
  }

  get citasMedicas(): CitaAgendaCounter[] {
    const q = this.searchQuery.toLowerCase().trim();
    const baseCitas = this.counterState.citas.filter(c => c.tipo === 'MEDICA' && c.estado !== 'CANCELADA');

    // Respaldo: incluir pacientes de Sala de Espera (Área Médica) si aún no tienen cita creada
    const existingKeys = new Set(baseCitas.map(c => `${(c.paciente || '').toLowerCase()}|${c.fecha}`));
    const extraSala: CitaAgendaCounter[] = [];
    for (const s of this.counterState.salaEspera) {
      const area = (s.salaAsignada || '').toLowerCase();
      const esMedica = area.includes('médica') || area.includes('medica') || (!area.includes('baño') && !area.includes('grooming') && !area.includes('movil'));
      if (!esMedica || s.estado === 'Cancelado') continue;
      const key = `${(s.paciente || '').toLowerCase()}|${this.hoyISO}`;
      if (!existingKeys.has(key)) {
        extraSala.push({
          id: s.id,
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
          requiereMovilidad: false,
          observacion: s.notas || ''
        });
      }
    }

    return [...baseCitas, ...extraSala].filter(c => {
      const matchQ = !q || c.paciente.toLowerCase().includes(q) || c.tutor.toLowerCase().includes(q) || c.servicio.toLowerCase().includes(q);
      const matchEstado = this.filtroEstado === 'TODOS' || c.estado === this.filtroEstado;
      return matchQ && matchEstado;
    });
  }

  get citasHoy(): CitaAgendaCounter[] {
    return this.citasMedicas.filter(c => c.fecha === this.hoyISO);
  }

  get citasProgramadas(): CitaAgendaCounter[] {
    return this.citasMedicas.filter(c => {
      const matchFecha = !this.fechaFiltroProgramadas || c.fecha === this.fechaFiltroProgramadas;
      const matchUsuario = this.filtroUsuarioAsignado === 'TODOS' || c.responsable === this.filtroUsuarioAsignado;
      const matchTipo = this.filtroTipoEvento === 'TODOS' || c.servicio === this.filtroTipoEvento;
      return matchFecha && matchUsuario && matchTipo;
    });
  }

  verDetalleCitaHoy(c: CitaAgendaCounter): void {
    this.citaDetalleSala = c;
    const match = this.counterState.salaEspera.find(
      s => s.paciente.trim().toLowerCase() === c.paciente.trim().toLowerCase()
    );
    this.salaRegistroDetalle = match || null;
  }

  cerrarDetalleCitaHoy(): void {
    this.citaDetalleSala = null;
    this.salaRegistroDetalle = null;
  }

  hasPassedTriaje(c: CitaAgendaCounter | null): boolean {
    if (!c) return false;
    return c.estado === 'EN_ATENCION' || c.estado === 'FINALIZADA';
  }

  exportar(tipo: 'PDF' | 'EXCEL'): void {
    this.showExportarDropdown = false;
    this.onNotificar.emit(`Exportando agenda médica a ${tipo}...`);
  }

  abrirOpciones(opcion: string): void {
    this.showOpcionesDropdown = false;
    this.onNotificar.emit(`Acción: ${opcion}`);
  }

  atenderCita(c: CitaAgendaCounter): void {
    c.estado = 'EN_ATENCION';
    this.counterState.syncActualizarCita(c.id, { estado: 'EN_ATENCION' });
    this.counterState.medicoMotivoActivo = {
      paciente: c.paciente,
      servicios: (c.servicio || '').split(',').map(s => s.trim()).filter(Boolean)
    };
    this.onAtenderPaciente.emit(c);
  }

  finalizarCita(c: CitaAgendaCounter): void {
    c.estado = 'FINALIZADA';
    this.counterState.syncActualizarCita(c.id, { estado: 'FINALIZADA' });
    const pacKey = (c.paciente || '').trim().toLowerCase();
    const otroPendiente = this.counterState.citas.some(
      o => o.id !== c.id &&
           (o.paciente || '').trim().toLowerCase() === pacKey &&
           o.tipo === 'GROOMING' &&
           o.estado !== 'FINALIZADA' &&
           o.estado !== 'CANCELADA'
    );
    const salaMatch = this.counterState.salaEspera.find(
      s => (s.paciente || '').trim().toLowerCase() === pacKey &&
           s.estado !== 'Cancelado'
    );
    if (salaMatch && !otroPendiente) {
      salaMatch.estado = 'Atendido';
      this.counterState.syncActualizarSalaEspera(salaMatch.id, 'Atendido', salaMatch.notas);
    }
    this.onNotificar.emit(`${c.paciente} finalizado y listo para cobro en Counter.`);
  }

  marcarLlegada(c: CitaAgendaCounter): void {
    c.estado = 'LLEGO';
    c.horaLlegada = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    this.counterState.syncActualizarCita(c.id, { estado: 'LLEGO', horaLlegada: c.horaLlegada });
    this.onNotificar.emit(` ${c.paciente} ingresó a sala de espera/triaje.`);
  }

  async eliminarCita(c: CitaAgendaCounter): Promise<void> {
    this.menuOpcionesCitaId = null;
    if (!confirm(`¿Eliminar la cita de ${c.paciente}?`)) return;
    const esDeSala = !this.counterState.citas.some(item => item.id === c.id && item.tipo === 'MEDICA');
    const ok = await this.counterState.syncEliminarCitaMedicaCompleta({
      id: c.id,
      paciente: c.paciente,
      tutor: c.tutor,
      origen: esDeSala ? 'SALA' : 'CITA'
    });
    if (ok) {
      this.onNotificar.emit(`Cita de ${c.paciente} eliminada de la base de datos.`);
    }
  }

  abrirModalNueva(): void {
    this.citaForm = {
      id: Date.now(),
      tipo: 'MEDICA',
      fecha: this.hoyISO,
      hora: '12:00 - 12:30',
      paciente: '',
      especie: 'Perro',
      raza: '',
      tutor: '',
      telefono: '',
      servicio: 'CONSULTA MÉDICA PERLA',
      responsable: 'Dr. Carlos Mendoza',
      estado: 'PROGRAMADA',
      precio: 35.00,
      requiereMovilidad: false,
      observacion: ''
    };
    this.showModalNuevaCita = true;
  }

  async guardarNuevaCita(): Promise<void> {
    if (!this.citaForm.paciente.trim() || !this.citaForm.tutor.trim()) {
      this.onNotificar.emit('Ingresa el nombre del paciente y del tutor.');
      return;
    }

    const nuevaCita = { ...this.citaForm };
    this.counterState.citas.unshift(nuevaCita);
    const ok = await this.counterState.syncGuardarCita(nuevaCita);
    if (!ok) {
      this.counterState.citas = this.counterState.citas.filter(c => c !== nuevaCita);
      return;
    }
    this.showModalNuevaCita = false;
    this.onNotificar.emit(`Cita médica agendada para ${this.citaForm.paciente} (${this.citaForm.hora}).`);
  }
}
