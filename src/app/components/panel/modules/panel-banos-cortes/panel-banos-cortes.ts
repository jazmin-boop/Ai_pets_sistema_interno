import { Component, Input, Output, EventEmitter, OnDestroy, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CounterStateService } from '../../../../services/counter-state.service';
import { FichaGrooming, CuentaActivaCobro, IncidenciaGrooming } from '../../../../models/counter-panel.models';

@Component({
  selector: 'app-panel-banos-cortes',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './panel-banos-cortes.html'
})
export class PanelBanosCortesComponent implements OnDestroy {
  @Input() subTab: 'banos' | 'banos_cortes' | 'programadas' = 'banos';
  @Input() canDeliver = true;
  @Output() onNotificar = new EventEmitter<string>();
  @Output() onVerFicha = new EventEmitter<FichaGrooming>();
  @Output() onNuevaObservacion = new EventEmitter<FichaGrooming>();

  filtroEstado: 'TODOS' | 'EN_ESPERA' | 'EN_PROCESO' | 'LISTO_ENTREGA' | 'ENTREGADO' = 'TODOS';
  filtroEspecie: 'TODAS' | 'CANINO' | 'FELINO' = 'TODAS';
  searchQuery = '';
  hoyISO = '';
  selectedFechaISO = '';
  nombreMesActual = '';
  diasMesActual: { diaCorto: string; num: string; fechaISO: string; esHoy: boolean }[] = [];
  visibleDiasMes: { diaCorto: string; num: string; fechaISO: string; esHoy: boolean }[] = [];
  carouselStartIndex = 0;

  // Toolbar estilo Mascotas / Clientes + Mini Calendario lateral (estilo Counter / Doctor Programadas)
  showFiltrosDropdown = false;
  showAgruparDropdown = false;
  showExportarDropdown = false;
  showOpcionesDropdown = false;
  menuOpcionesFichaId: number | null = null;
  agruparPor: 'NINGUNO' | 'ESTADO' | 'ESPECIE' | 'SERVICIO' = 'NINGUNO';
  mesMiniCursor = new Date();
  fechaFiltroCalendario = '';

  // Modal Principal de Información de Mascota al seleccionar
  showModalDetalle = false;
  mascotaSeleccionada: FichaGrooming | null = null;

  // Modal Adicionales (Servicios Grooming + WSP)
  showModalAdicionales = false;
  fichaAdicionales: FichaGrooming | null = null;
  conceptoExtra = '';
  precioExtra = 25.00;
  cantidadExtra = 1;
  precioServicioBase = 45.00;
  serviciosGroomingDisponibles: { nombre: string; precio: number }[] = [];
  serviciosAdicionalesLista: { nombre: string; precio: number; cantidad: number }[] = [];

  // Modal Observaciones directo desde la ficha
  showModalObservacionDirecta = false;
  tipoObservacion = 'Ectoparásitos (Pulgas/Garrapatas)';
  descripcionObservacion = '';
  severidadObservacion: 'LEVE' | 'MODERADA' | 'ALTA' = 'MODERADA';
  observacionFecha = '';

  // Franjas de calendario estilo Google
  bloquesHorarios = [
    { hora: '08:00 AM', etiqueta: '08:00' },
    { hora: '09:00 AM', etiqueta: '09:00' },
    { hora: '10:00 AM', etiqueta: '10:00' },
    { hora: '11:00 AM', etiqueta: '11:00' },
    { hora: '12:00 PM', etiqueta: '12:00' },
    { hora: '02:00 PM', etiqueta: '14:00' },
    { hora: '03:00 PM', etiqueta: '15:00' },
    { hora: '04:00 PM', etiqueta: '16:00' },
    { hora: '05:00 PM', etiqueta: '17:00' }
  ];

  diasSemana = [
    { dia: 'Lun', num: '10', activo: false },
    { dia: 'Mar', num: '11', activo: false },
    { dia: 'Mié', num: '12', numCompleto: '2026-11-12', activo: true },
    { dia: 'Jue', num: '13', activo: false },
    { dia: 'Vie', num: '14', activo: false },
    { dia: 'Sáb', num: '15', activo: false },
    { dia: 'Dom', num: '16', activo: false }
  ];

  tinaInicioTimestamps: Record<number, number> = {};
  cronometroDisplay: Record<number, string> = {};
  private cronometroTimer: any = null;
  private groomingOcultasIds = new Set<number>();
  private groomingListoTsMap = new Map<number, number>();
  private groomingAutoHideTimer: any = null;

  constructor(public counterState: CounterStateService) {
    this.inicializarCarruselMesActual();
    this.inicializarCronometros();
    this.cargarEstadoGroomingOcultas();
    this.groomingAutoHideTimer = setInterval(() => this.limpiarGroomingExpiradas(), 15000);
  }

  ngOnDestroy(): void {
    if (this.cronometroTimer) {
      clearInterval(this.cronometroTimer);
    }
    if (this.groomingAutoHideTimer) {
      clearInterval(this.groomingAutoHideTimer);
    }
  }

  private cargarEstadoGroomingOcultas(): void {
    try {
      const rawOcultas = localStorage.getItem('aipets_grooming_ocultas_ids');
      if (rawOcultas) JSON.parse(rawOcultas).forEach((id: number) => this.groomingOcultasIds.add(id));
      const rawTs = localStorage.getItem('aipets_grooming_listo_ts');
      if (rawTs) {
        const obj = JSON.parse(rawTs);
        Object.keys(obj).forEach(k => this.groomingListoTsMap.set(Number(k), Number(obj[k])));
      }
    } catch {}
  }

  private guardarEstadoGroomingOcultas(): void {
    try {
      localStorage.setItem('aipets_grooming_ocultas_ids', JSON.stringify(Array.from(this.groomingOcultasIds)));
      const obj: Record<string, number> = {};
      this.groomingListoTsMap.forEach((v, k) => { obj[String(k)] = v; });
      localStorage.setItem('aipets_grooming_listo_ts', JSON.stringify(obj));
    } catch {}
  }

  private limpiarGroomingExpiradas(): void {
    if (this.canDeliver) return; // En Counter permanece visible hasta pagar/cancelar
    const ahora = Date.now();
    let changed = false;
    for (const f of this.counterState.fichasGrooming) {
      if (f.estado === 'LISTO_ENTREGA' || f.estado === 'ENTREGADO') {
        if (!this.groomingListoTsMap.has(f.id_ficha)) {
          this.groomingListoTsMap.set(f.id_ficha, ahora);
          changed = true;
        } else if (ahora - (this.groomingListoTsMap.get(f.id_ficha) || ahora) >= 4 * 60 * 1000) {
          if (!this.groomingOcultasIds.has(f.id_ficha)) {
            this.groomingOcultasIds.add(f.id_ficha);
            changed = true;
          }
        }
      }
    }
    if (changed) this.guardarEstadoGroomingOcultas();
  }

  cerrarDeVistaGrooming(f: FichaGrooming): void {
    this.groomingOcultasIds.add(f.id_ficha);
    this.guardarEstadoGroomingOcultas();
    this.onNotificar.emit(`${f.paciente} cerrado de la vista de grooming (permanece en Counter hasta su cobro).`);
  }

  private inicializarCronometros(): void {
    const ahora = Date.now();
    for (const f of this.counterState.fichasGrooming) {
      if (f.estado === 'EN_PROCESO' && !this.tinaInicioTimestamps[f.id_ficha]) {
        this.tinaInicioTimestamps[f.id_ficha] = ahora;
      }
    }
    this.actualizarCronometros();
    this.cronometroTimer = setInterval(() => this.actualizarCronometros(), 1000);
  }

  private actualizarCronometros(): void {
    const ahora = Date.now();
    for (const f of this.counterState.fichasGrooming) {
      if (f.estado === 'EN_PROCESO') {
        const inicio = this.tinaInicioTimestamps[f.id_ficha];
        if (inicio) {
          const segs = Math.max(0, Math.floor((ahora - inicio) / 1000));
          const mins = Math.floor(segs / 60);
          const rem = segs % 60;
          this.cronometroDisplay[f.id_ficha] = `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
        }
      }
    }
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
    this.actualizarVisibleDias();
  }

  private actualizarVisibleDias(): void {
    this.visibleDiasMes = this.diasMesActual.slice(this.carouselStartIndex, this.carouselStartIndex + 7);
  }

  moverCarrusel(delta: number): void {
    const maxStart = Math.max(0, this.diasMesActual.length - 7);
    this.carouselStartIndex = Math.max(0, Math.min(maxStart, this.carouselStartIndex + delta));
    this.actualizarVisibleDias();
  }

  seleccionarDia(fechaISO: string): void {
    this.selectedFechaISO = fechaISO;
  }

  irAHoy(): void {
    this.selectedFechaISO = this.hoyISO;
    this.fechaFiltroCalendario = '';
    this.mesMiniCursor = new Date();
    const hoyIdx = this.diasMesActual.findIndex(d => d.esHoy);
    if (hoyIdx !== -1) {
      const maxStart = Math.max(0, this.diasMesActual.length - 7);
      this.carouselStartIndex = Math.max(0, Math.min(maxStart, hoyIdx - 3));
      this.actualizarVisibleDias();
    }
  }

  @HostListener('document:click')
  closeDropdowns(): void {
    this.showFiltrosDropdown = false;
    this.showAgruparDropdown = false;
    this.showExportarDropdown = false;
    this.showOpcionesDropdown = false;
    this.menuOpcionesFichaId = null;
  }

  toggleMenuOpciones(id: number, e: Event): void {
    e.stopPropagation();
    this.menuOpcionesFichaId = this.menuOpcionesFichaId === id ? null : id;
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
      const tieneGrooming = this.counterState.citas.some(c => c.tipo === 'GROOMING' && c.fecha === iso) ||
        this.counterState.fichasGrooming.some(f => ((f as any).fechaISO || this.hoyISO) === iso);
      cells.push({
        fecha: iso,
        dia: dt.getDate(),
        esMesActual: dt.getMonth() === month,
        esHoy: iso === this.hoyISO,
        tieneCitas: tieneGrooming
      });
    }
    return cells;
  }

  cambiarMesMini(delta: number): void {
    this.mesMiniCursor = new Date(this.mesMiniCursor.getFullYear(), this.mesMiniCursor.getMonth() + delta, 1);
  }

  seleccionarDiaMini(fechaISO: string): void {
    this.fechaFiltroCalendario = this.fechaFiltroCalendario === fechaISO ? '' : fechaISO;
    const [y, m] = fechaISO.split('-').map(Number);
    this.mesMiniCursor = new Date(y, m - 1, 1);
  }

  limpiarFiltros(): void {
    this.searchQuery = '';
    this.filtroEstado = 'TODOS';
    this.filtroEspecie = 'TODAS';
    this.fechaFiltroCalendario = '';
    this.agruparPor = 'NINGUNO';
    this.showFiltrosDropdown = false;
  }

  exportar(tipo: 'PDF' | 'EXCEL'): void {
    this.showExportarDropdown = false;
    this.onNotificar.emit(`Exportando agenda de grooming a ${tipo}...`);
  }

  abrirOpciones(opcion: string): void {
    this.showOpcionesDropdown = false;
    this.onNotificar.emit(`Acción: ${opcion}`);
  }

  getEstadoLabel(estado: FichaGrooming['estado']): string {
    const labels: Record<FichaGrooming['estado'], string> = {
      EN_ESPERA: 'En Canil',
      EN_PROCESO: 'En Tina',
      LISTO_ENTREGA: 'Listo',
      ENTREGADO: 'Entregado'
    };
    return labels[estado] || estado;
  }

  get totalHoy(): number {
    return this.counterState.fichasGrooming.length;
  }

  get enProcesoCount(): number {
    return this.counterState.fichasGrooming.filter(f => f.estado === 'EN_PROCESO').length;
  }

  get enEsperaCount(): number {
    return this.counterState.fichasGrooming.filter(f => f.estado === 'EN_ESPERA').length;
  }

  get listosCount(): number {
    return this.counterState.fichasGrooming.filter(f => f.estado === 'LISTO_ENTREGA').length;
  }

  get fichasFiltradas(): FichaGrooming[] {
    if (!this.canDeliver) {
      this.limpiarGroomingExpiradas();
    }
    const q = this.searchQuery.toLowerCase().trim();
    const est = this.filtroEstado;

    return this.counterState.fichasGrooming.filter(f => {
      if (!this.canDeliver && (f.estado === 'LISTO_ENTREGA' || f.estado === 'ENTREGADO') && this.groomingOcultasIds.has(f.id_ficha)) {
        return false;
      }
      const esCorte = (f.especificacion_corte || '').toUpperCase().includes('CORTE');
      const matchSubTab = this.subTab === 'programadas' ? true : (this.subTab === 'banos_cortes' ? esCorte : !esCorte);
      const fechaFicha = (f as any).fechaISO || this.hoyISO;
      const matchFecha = !this.fechaFiltroCalendario || fechaFicha === this.fechaFiltroCalendario;
      const matchQ = !q || f.paciente.toLowerCase().includes(q) || f.raza.toLowerCase().includes(q) || f.tutor.toLowerCase().includes(q);
      const matchEst = est === 'TODOS' || f.estado === est;
      const especieNorm = (f.especie || '').toUpperCase();
      const matchEspecie =
        this.filtroEspecie === 'TODAS' ||
        (this.filtroEspecie === 'CANINO' && (especieNorm.includes('CANINO') || especieNorm.includes('PERRO'))) ||
        (this.filtroEspecie === 'FELINO' && (especieNorm.includes('FELINO') || especieNorm.includes('GATO')));
      return matchSubTab && matchFecha && matchQ && matchEst && matchEspecie;
    });
  }

  getFichasPorEstado(estado: 'EN_ESPERA' | 'EN_PROCESO' | 'LISTO_ENTREGA' | 'ENTREGADO'): FichaGrooming[] {
    return this.fichasFiltradas.filter(f => f.estado === estado);
  }

  getProgresoEstado(estado: 'EN_ESPERA' | 'EN_PROCESO' | 'LISTO_ENTREGA' | 'ENTREGADO'): number {
    if (estado === 'EN_ESPERA') return 25;
    if (estado === 'EN_PROCESO') return 65;
    return 100;
  }

  // Obtener citas que coincidan con la franja horaria para el calendario de Baños
  getCitasEnHora(horaBloque: string): FichaGrooming[] {
    const prefijo = horaBloque.substring(0, 2); // ej '08', '09', '10'
    return this.fichasFiltradas.filter(f => f.horaCita.startsWith(prefijo));
  }

  // ==========================================
  // SELECCIONAR MASCOTA (ABRIR MODAL DETALLADO)
  // ==========================================
  seleccionarMascota(f: FichaGrooming): void {
    this.mascotaSeleccionada = f;
    this.showModalDetalle = true;
  }

  cerrarModalDetalle(): void {
    this.showModalDetalle = false;
  }

  // Avanzar / cambiar estado de atención
  iniciarAtencion(f: FichaGrooming): void {
    f.estado = 'EN_PROCESO';
    f.estacion = 'En Tina';
    f.hora_inicio = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    this.tinaInicioTimestamps[f.id_ficha] = Date.now();
    this.cronometroDisplay[f.id_ficha] = '00:00';
    this.counterState.syncActualizarFichaGrooming(f.id_ficha, { estado: f.estado, estacion: f.estacion });
    this.onNotificar.emit(`${f.paciente} ingresó a Tina (${f.hora_inicio}). Cronómetro iniciado.`);
  }

  marcarListo(f: FichaGrooming): void {
    f.estado = 'LISTO_ENTREGA';
    f.estacion = 'Listo para Entrega';
    f.hora_fin = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    this.groomingListoTsMap.set(f.id_ficha, Date.now());
    this.guardarEstadoGroomingOcultas();
    this.counterState.syncActualizarFichaGrooming(f.id_ficha, { estado: f.estado, estacion: f.estacion });

    const pacKey = (f.paciente || '').trim().toLowerCase();
    const citaGroomMatch = this.counterState.citas.find(
      c => (c.paciente || '').trim().toLowerCase() === pacKey &&
           c.tipo === 'GROOMING' &&
           c.estado !== 'CANCELADA'
    );
    if (citaGroomMatch) {
      citaGroomMatch.estado = 'FINALIZADA';
      this.counterState.syncActualizarCita(citaGroomMatch.id, { estado: 'FINALIZADA' });
    }

    const otroMedicoPendiente = this.counterState.citas.some(
      o => (o.paciente || '').trim().toLowerCase() === pacKey &&
           o.tipo === 'MEDICA' &&
           o.estado !== 'FINALIZADA' &&
           o.estado !== 'CANCELADA'
    );
    const salaMatch = this.counterState.salaEspera.find(
      s => (s.paciente || '').trim().toLowerCase() === pacKey &&
           s.estado !== 'Cancelado'
    );
    if (salaMatch && !otroMedicoPendiente) {
      salaMatch.estado = 'Atendido';
      this.counterState.syncActualizarSalaEspera(salaMatch.id, 'Atendido', salaMatch.notas);
    }

    this.onNotificar.emit(`¡${f.paciente} está LISTO para entrega! (${f.hora_fin})`);
  }

  marcarEntregado(f: FichaGrooming): void {
    f.estado = 'ENTREGADO';
    f.estacion = 'Entregado';
    this.counterState.syncActualizarFichaGrooming(f.id_ficha, { estado: f.estado, estacion: f.estacion });
    this.onNotificar.emit(`${f.paciente} entregado al tutor.`);
  }

  // ==========================================
  // BOTÓN: FICHA (Navega a Ficha Mascota)
  // ==========================================
  irAFichaMascota(f: FichaGrooming): void {
    this.showModalDetalle = false;
    this.onVerFicha.emit(f);
  }

  // ==========================================
  // BOTÓN: OBSERVACIONES (Abre modal directo)
  // ==========================================
  abrirObservacionesDirecto(f: FichaGrooming): void {
    this.showModalDetalle = false;
    this.mascotaSeleccionada = f;
    this.descripcionObservacion = '';
    this.tipoObservacion = 'Ectoparásitos (Pulgas/Garrapatas)';
    this.severidadObservacion = 'MODERADA';
    this.observacionFecha = this.hoyISO;
    this.showModalObservacionDirecta = true;
  }

  retrocederFechaObservacion(): void {
    const base = this.observacionFecha ? new Date(this.observacionFecha + 'T12:00:00') : new Date();
    base.setDate(base.getDate() - 1);
    const y = base.getFullYear();
    const m = String(base.getMonth() + 1).padStart(2, '0');
    const d = String(base.getDate()).padStart(2, '0');
    this.observacionFecha = `${y}-${m}-${d}`;
  }

  volverAFichaDesdeObservacion(): void {
    this.showModalObservacionDirecta = false;
    this.showModalDetalle = true;
  }

  volverAFichaDesdeAdicionales(): void {
    this.showModalAdicionales = false;
    if (this.fichaAdicionales) {
      this.mascotaSeleccionada = this.fichaAdicionales;
      this.showModalDetalle = true;
    }
  }

  enviarMensajeWspFicha(f: FichaGrooming): void {
    const tel = (f.telefono || '').replace(/\D/g, '');
    const num = tel.startsWith('51') ? tel : '51' + tel;
    const msg = encodeURIComponent(
      `Hola ${f.tutor}, te escribimos de AI Pets respecto a ${f.paciente} (Orden #${f.id_cita || f.id_ficha} - ${f.especificacion_corte}).`
    );
    window.open(`https://wa.me/${num}?text=${msg}`, '_blank');
    this.onNotificar.emit(`Abriendo WhatsApp de ${f.tutor}...`);
  }

  guardarObservacionDirecta(): void {
    if (!this.mascotaSeleccionada || !this.descripcionObservacion.trim()) {
      this.onNotificar.emit('Ingresa el detalle de la observación.');
      return;
    }

    const fechaElegida = this.observacionFecha
      ? this.observacionFecha.split('-').reverse().join('/')
      : '12/11/2026';

    const nueva: IncidenciaGrooming = {
      id_incidencia: Date.now(),
      id_ficha: this.mascotaSeleccionada.id_ficha,
      paciente: this.mascotaSeleccionada.paciente,
      id_usuario: 4,
      groomerNombre: 'Carlos Ramos (Groomer)',
      tipo: this.tipoObservacion,
      severidad: this.severidadObservacion,
      descripcion: `[${this.tipoObservacion}] ${this.descripcionObservacion.trim()}`,
      fecha: `${fechaElegida} ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
    };

    this.counterState.incidenciasGrooming.unshift(nueva);
    this.counterState.syncGuardarIncidenciaGrooming(nueva);
    if (!this.mascotaSeleccionada.historialMedico) {
      this.mascotaSeleccionada.historialMedico = [];
    }
    this.mascotaSeleccionada.historialMedico.unshift({
      id: nueva.id_incidencia,
      fecha: nueva.fecha,
      tipo: this.tipoObservacion,
      descripcion: this.descripcionObservacion.trim(),
      severidad: this.severidadObservacion,
      detectadoPor: nueva.groomerNombre
    });

    this.showModalObservacionDirecta = false;
    this.onNotificar.emit(`Observación clínica registrada para ${this.mascotaSeleccionada.paciente} (${fechaElegida}).`);
  }

  // ==========================================
  // BOTÓN: ADICIONALES (Servicios Grooming + WSP)
  // ==========================================
  abrirAdicionales(f: FichaGrooming): void {
    this.fichaAdicionales = f;
    const groomingBase = this.counterState.serviciosDisponiblesCita
      .filter(s => s.area === 'GROOMING')
      .map(s => ({ nombre: s.nombre, precio: s.precio }));
    const extras = [
      { nombre: 'DESLANADO INTENSIVO ADICIONAL', precio: 25 },
      { nombre: 'SHAMPOO MEDICADO CLORHEXIDINA', precio: 15 },
      { nombre: 'DESANUDADO Y CEPILLADO EXTRA', precio: 20 },
      { nombre: 'CORTE DE UÑAS Y LIMAJE', precio: 10 }
    ];
    this.serviciosGroomingDisponibles = [...groomingBase, ...extras];

    this.conceptoExtra = '';
    this.precioExtra = 0;
    this.cantidadExtra = 1;
    this.serviciosAdicionalesLista = [];

    const existing = this.counterState.cuentasActivas.find(
      c => c.paciente.toLowerCase() === f.paciente.toLowerCase()
    );
    this.precioServicioBase = existing ? existing.total : 45.00;
    this.showModalAdicionales = true;
  }

  onServicioAdicionalChange(nombreSeleccionado?: string): void {
    const target = nombreSeleccionado ?? this.conceptoExtra;
    if (!target) return;
    const found = this.serviciosGroomingDisponibles.find(s => s.nombre === target);
    if (found) {
      this.serviciosAdicionalesLista.push({
        nombre: found.nombre,
        precio: found.precio,
        cantidad: 1
      });
    }
    setTimeout(() => {
      this.conceptoExtra = '';
    });
  }

  agregarServicioAdicional(): void {
    if (!this.conceptoExtra) return;
    const found = this.serviciosGroomingDisponibles.find(s => s.nombre === this.conceptoExtra);
    if (!found) return;
    this.serviciosAdicionalesLista.push({
      nombre: found.nombre,
      precio: found.precio,
      cantidad: 1
    });
    this.conceptoExtra = '';
  }

  quitarServicioAdicional(idx: number): void {
    this.serviciosAdicionalesLista.splice(idx, 1);
  }

  get totalAdicionalesAgregados(): number {
    return this.serviciosAdicionalesLista.reduce((acc, s) => acc + s.precio * s.cantidad, 0);
  }

  enviarAdicionalesWsp(): void {
    if (!this.fichaAdicionales) return;
    if (this.serviciosAdicionalesLista.length === 0) {
      this.onNotificar.emit('Selecciona al menos un servicio adicional.');
      return;
    }
    const f = this.fichaAdicionales;
    const itemsAEnviar = this.serviciosAdicionalesLista;

    const totalExtras = itemsAEnviar.reduce((acc, s) => acc + s.precio * s.cantidad, 0);
    const existing = this.counterState.cuentasActivas.find(c => c.paciente.toLowerCase() === f.paciente.toLowerCase());

    if (existing) {
      for (const it of itemsAEnviar) {
        existing.detalles.push({
          item: `[Adicional Grooming] ${it.nombre}`,
          tipo: 'servicio',
          precio: it.precio,
          cantidad: it.cantidad
        });
      }
      existing.total += totalExtras;
      this.counterState.syncActualizarOrdenCobroDetalles(existing);
    } else {
      const nueva: CuentaActivaCobro = {
        id_orden: Math.floor(8200 + Math.random() * 700),
        paciente: f.paciente,
        tutor: f.tutor,
        dni: '42918374',
        origen: 'Grooming / Estética',
        estado: 'PRECARGADA',
        total: this.precioServicioBase + totalExtras,
        creadoEn: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        detalles: [
          { item: f.especificacion_corte, tipo: 'servicio', precio: this.precioServicioBase, cantidad: 1 },
          ...itemsAEnviar.map(it => ({
            item: `[Adicional Groomer] ${it.nombre}`,
            tipo: 'servicio' as const,
            precio: it.precio,
            cantidad: it.cantidad
          }))
        ]
      };
      this.counterState.cuentasActivas.unshift(nueva);
      this.counterState.syncGuardarCuentaActiva(nueva);
    }

    const totalFinal = this.precioServicioBase + totalExtras;
    const listaTexto = itemsAEnviar.map(i => `• ${i.nombre} (x${i.cantidad}): S/ ${(i.precio * i.cantidad).toFixed(2)}`).join('\n');
    const tel = (f.telefono || '').replace(/\D/g, '');
    const num = tel.startsWith('51') ? tel : '51' + tel;
    const msg = encodeURIComponent(
      `Hola ${f.tutor}, respecto a ${f.paciente}:\n` +
      `Servicio actual: ${f.especificacion_corte} (S/ ${this.precioServicioBase.toFixed(2)})\n` +
      `Servicios adicionales:\n${listaTexto}\n` +
      `Total actualizado: S/ ${totalFinal.toFixed(2)}`
    );
    window.open(`https://wa.me/${num}?text=${msg}`, '_blank');

    this.showModalAdicionales = false;
    this.onNotificar.emit(`Servicios adicionales (S/ ${totalExtras.toFixed(2)}) imputados y enviados por WhatsApp a ${f.tutor}.`);
  }
}
