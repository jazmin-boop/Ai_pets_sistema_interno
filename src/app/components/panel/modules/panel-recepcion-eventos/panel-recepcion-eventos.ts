import { Component, EventEmitter, Input, OnInit, Output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CounterStateService } from '../../../../services/counter-state.service';
import { ServiciosAdminService } from '../../../../services/servicios/servicios-admin.service';
import { ExportContableService } from '../../../../services/export-contable.service';
import { ServicioVeterinario } from '../../../../models/servicio.model';
import { CitaAgendaCounter, ClienteTutor, MascotaRegistro } from '../../../../models/counter-panel.models';

export interface RecordatorioItem {
  id: number;
  fecha: string; // YYYY-MM-DD
  fechaTexto: string; // DD-MM-YYYY
  diasTexto: string;
  vencida: boolean;
  titulo: string;
  categoria: 'Vacunas' | 'Desparasitación' | 'Grooming' | 'Control Médico';
  mascota: string;
  cliente: string;
  telefono: string;
  recordado: boolean;
}

@Component({
  selector: 'app-panel-recepcion-eventos',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './panel-recepcion-eventos.html'
})
export class PanelRecepcionEventosComponent implements OnInit {
  @Input() subTab: 'calendario' | 'listado' | 'recordatorios' = 'calendario';
  @Output() onNotificar = new EventEmitter<string>();
  @Output() onCambiarSubTab = new EventEmitter<'calendario' | 'listado' | 'recordatorios'>();

  private getHoyISO(): string {
    return this.counterState.getFechaHoyISO();
  }

  // ========================================================
  // CALENDARIO DE EVENTOS
  // ========================================================
  vistaCalendario: 'mes' | 'semana' | 'dia' | 'lista' = 'dia';
  fechaSeleccionada = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`;
  mesCalendarioCursor = new Date();
  showOpcionesCalendario = false;
  showMasFiltrosCalendario = false;

  filtroUsuarioAsignado = '';
  filtroTipoEvento: '' | 'MEDICA' | 'GROOMING' | 'MOVILIDAD' = '';
  filtroEstadoEvento = '';

  horasDia = [
    '08:00', '09:00', '10:00', '11:00', '12:00', '13:00',
    '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00'
  ];

  personalDisponibles: { nombre: string; rol: 'medico' | 'grooming' | 'chofer'; color: string; etiqueta: string }[] = [
    { nombre: 'Dr. Carlos Mendoza', rol: 'medico', color: '#0F9EDA', etiqueta: 'Dr. Carlos Mendoza — Doctor' },
    { nombre: 'Dr. Roberto Gómez', rol: 'medico', color: '#10b981', etiqueta: 'Dr. Roberto Gómez — Doctor' },
    { nombre: 'Dra. Katherine Ruiz', rol: 'medico', color: '#8b5cf6', etiqueta: 'Dra. Katherine Ruiz — Doctor' },
    { nombre: 'Valeria Quispe (Groomer)', rol: 'grooming', color: '#ec4899', etiqueta: 'Valeria Quispe — Groomer' },
    { nombre: 'Carlos Ramos (Groomer)', rol: 'grooming', color: '#f59e0b', etiqueta: 'Carlos Ramos — Groomer' },
    { nombre: 'Jorge Huamán (Chofer Pet Taxi)', rol: 'chofer', color: '#6366f1', etiqueta: 'Jorge Huamán — Movilidad' }
  ];

  // ========================================================
  // LISTADO DE EVENTOS
  // ========================================================
  busquedaListado = '';
  filtroTipoListado: '' | 'MEDICA' | 'GROOMING' | 'MOVILIDAD' = '';
  filtroEstadoListado = '';
  filtroFechaListado = '';
  agruparPorListado: 'ninguno' | 'tipo' | 'fecha' = 'ninguno';
  showMasFiltrosListado = false;
  showExportarListadoMenu = false;
  showAgruparMenu = false;
  showOpcionesListado = false;
  showMenuEventoId: number | null = null;

  // Modal Ver Evento
  eventoSeleccionadoVer: CitaAgendaCounter | null = null;

  // ========================================================
  // MODAL RECICLADO (NUEVO / EDITAR EVENTO)
  // ========================================================
  showModalEvento = false;
  editandoEventoId: number | null = null;
  clienteSearchText = '';
  clienteSeleccionado: ClienteTutor | null = null;
  showClientSuggestions = false;

  serviciosCatalogo: ServicioVeterinario[] = [];
  serviciosSeleccionados: string[] = [];
  showServiciosDropdown = false;
  busquedaServicio = '';

  formEvento: {
    fecha: string;
    horaInicio: string;
    horaFin: string;
    responsable: string;
    tipo: 'MEDICA' | 'GROOMING' | 'MOVILIDAD';
    salaAsignada: string;
    cliente: string;
    telefono: string;
    mascota: string;
    especie: string;
    raza: string;
    requiereMovilidad: boolean;
    estado: CitaAgendaCounter['estado'];
    observacion: string;
  } = {
    fecha: `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`,
    horaInicio: '10:00',
    horaFin: '10:30',
    responsable: 'Dr. Carlos Mendoza',
    tipo: 'MEDICA',
    salaAsignada: 'Área Médica',
    cliente: '',
    telefono: '',
    mascota: '',
    especie: 'Perro',
    raza: '',
    requiereMovilidad: false,
    estado: 'PROGRAMADA',
    observacion: ''
  };

  // ========================================================
  // RECORDATORIOS
  // ========================================================
  tabRecordatorios: 'vencidas' | 'por_vencer' = 'vencidas';
  filtroCategoriaRecordatorio = 'Todas';
  filtroFechaRecordatorio = '';
  filtroEstadoRecordatorio: '' | 'pendiente' | 'recordado' = '';
  busquedaRecordatorios = '';
  showMasFiltrosRecordatorios = false;
  showExportarRecordatoriosMenu = false;
  showMenuRecordatorioId: number | null = null;
  recordatoriosLista: RecordatorioItem[] = [];

  private exportContable = inject(ExportContableService);

  constructor(
    public counterState: CounterStateService,
    private serviciosAdminService: ServiciosAdminService
  ) {}

  ngOnInit(): void {
    this.serviciosAdminService.servicios$.subscribe((list: ServicioVeterinario[]) => {
      this.serviciosCatalogo = list.filter((s: ServicioVeterinario) => s.disponible !== false);
    });
    this.inicializarRecordatorios();
    this.counterState.stateUpdated$.subscribe(() => {
      this.inicializarRecordatorios();
    });
  }

  // ========================================================
  // HELPERS CALENDARIO
  // ========================================================
  get eventosFiltradosCalendario(): CitaAgendaCounter[] {
    return this.counterState.citas.filter(c => {
      if (c.estado === 'CANCELADA') return false;
      if (this.filtroUsuarioAsignado && c.responsable !== this.filtroUsuarioAsignado) return false;
      if (this.filtroTipoEvento && c.tipo !== this.filtroTipoEvento) return false;
      if (this.filtroEstadoEvento && c.estado !== this.filtroEstadoEvento) return false;
      return true;
    });
  }

  get eventosDelDiaSeleccionado(): CitaAgendaCounter[] {
    return this.eventosFiltradosCalendario
      .filter(c => c.fecha === this.fechaSeleccionada)
      .sort((a, b) => a.hora.localeCompare(b.hora));
  }

  getEventosPorFechaYHora(fecha: string, horaSlot: string): CitaAgendaCounter[] {
    const slotHour = horaSlot.slice(0, 2);
    return this.eventosFiltradosCalendario.filter(c => {
      if (c.fecha !== fecha) return false;
      const rawH = (c.hora || '').split('-')[0].trim().split(':')[0].padStart(2, '0');
      return rawH === slotHour;
    });
  }

  getEventosPorFecha(fecha: string): CitaAgendaCounter[] {
    return this.eventosFiltradosCalendario
      .filter(c => c.fecha === fecha)
      .sort((a, b) => a.hora.localeCompare(b.hora));
  }

  getColorUsuario(responsable: string): string {
    const found = this.personalDisponibles.find(p => p.nombre.toLowerCase() === (responsable || '').toLowerCase());
    return found ? found.color : '#0F9EDA';
  }

  get nombreMesAnio(): string {
    const meses = [
      'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
      'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
    ];
    return `${meses[this.mesCalendarioCursor.getMonth()]} De ${this.mesCalendarioCursor.getFullYear()}`;
  }

  get fechaSeleccionadaFormateada(): string {
    const [y, m, d] = this.fechaSeleccionada.split('-').map(Number);
    const meses = [
      'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
      'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
    ];
    if (!y || !m || !d) return this.fechaSeleccionada;
    return `${d} De ${meses[m - 1]} De ${y}`;
  }

  get diaSemanaTitulo(): string {
    const [y, m, d] = this.fechaSeleccionada.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    const dias = ['DOMINGO', 'LUNES', 'MARTES', 'MIÉRCOLES', 'JUEVES', 'VIERNES', 'SÁBADO'];
    return dias[dt.getDay()] || 'DÍA';
  }

  get diasMiniCalendario(): { fecha: string; dia: number; esMesActual: boolean }[] {
    const year = this.mesCalendarioCursor.getFullYear();
    const month = this.mesCalendarioCursor.getMonth();
    const firstDay = new Date(year, month, 1);
    const startOffset = (firstDay.getDay() + 6) % 7; // Lunes = 0
    const startDate = new Date(year, month, 1 - startOffset);

    const cells: { fecha: string; dia: number; esMesActual: boolean }[] = [];
    for (let i = 0; i < 42; i++) {
      const dt = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + i);
      const yyyy = dt.getFullYear();
      const mm = String(dt.getMonth() + 1).padStart(2, '0');
      const dd = String(dt.getDate()).padStart(2, '0');
      cells.push({
        fecha: `${yyyy}-${mm}-${dd}`,
        dia: dt.getDate(),
        esMesActual: dt.getMonth() === month
      });
    }
    return cells;
  }

  get diasSemanaActual(): { fecha: string; label: string; corto: string }[] {
    const [y, m, d] = this.fechaSeleccionada.split('-').map(Number);
    const base = new Date(y, m - 1, d);
    const offset = (base.getDay() + 6) % 7;
    const monday = new Date(y, m - 1, d - offset);
    const nombres = ['LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB', 'DOM'];
    return Array.from({ length: 7 }, (_, i) => {
      const dt = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
      const yyyy = dt.getFullYear();
      const mm = String(dt.getMonth() + 1).padStart(2, '0');
      const dd = String(dt.getDate()).padStart(2, '0');
      return {
        fecha: `${yyyy}-${mm}-${dd}`,
        label: `${nombres[i]} ${dt.getDate()}`,
        corto: nombres[i]
      };
    });
  }

  navegarFecha(delta: number): void {
    const [y, m, d] = this.fechaSeleccionada.split('-').map(Number);
    const step = this.vistaCalendario === 'semana' ? delta * 7 : this.vistaCalendario === 'mes' ? delta * 30 : delta;
    const dt = new Date(y, m - 1, d + step);
    const yyyy = dt.getFullYear();
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    const dd = String(dt.getDate()).padStart(2, '0');
    this.fechaSeleccionada = `${yyyy}-${mm}-${dd}`;
    this.mesCalendarioCursor = new Date(dt.getFullYear(), dt.getMonth(), 1);
  }

  irAHoy(): void {
    this.fechaSeleccionada = this.getHoyISO();
    this.mesCalendarioCursor = new Date();
  }

  cambiarMesMini(delta: number): void {
    this.mesCalendarioCursor = new Date(
      this.mesCalendarioCursor.getFullYear(),
      this.mesCalendarioCursor.getMonth() + delta,
      1
    );
  }

  seleccionarDiaMini(fecha: string): void {
    this.fechaSeleccionada = fecha;
    const [y, m] = fecha.split('-').map(Number);
    this.mesCalendarioCursor = new Date(y, m - 1, 1);
  }

  limpiarFiltrosCalendario(): void {
    this.filtroUsuarioAsignado = '';
    this.filtroTipoEvento = '';
    this.filtroEstadoEvento = '';
  }

  // ========================================================
  // HELPERS LISTADO
  // ========================================================
  get eventosFiltradosListado(): CitaAgendaCounter[] {
    const q = this.busquedaListado.trim().toLowerCase();
    const citasAtendidas = this.counterState.citas.filter(c => c.estado === 'FINALIZADA');

    // Incluir también pacientes marcados como "Atendido" en Sala de Espera que aún no tengan cita FINALIZADA
    const keysFinalizadas = new Set(
      citasAtendidas.map(c => `${(c.paciente || '').trim().toLowerCase()}|${(c.tutor || '').trim().toLowerCase()}`)
    );
    const extraAtendidos: CitaAgendaCounter[] = [];
    for (const s of this.counterState.salaEspera) {
      if (s.estado !== 'Atendido') continue;
      const key = `${(s.paciente || '').trim().toLowerCase()}|${(s.propietario || '').trim().toLowerCase()}`;
      if (!keysFinalizadas.has(key)) {
        const areaLow = (s.salaAsignada || '').toLowerCase();
        const tipo: 'MEDICA' | 'GROOMING' | 'MOVILIDAD' =
          areaLow.includes('baño') || areaLow.includes('groom') ? 'GROOMING' : (areaLow.includes('movil') ? 'MOVILIDAD' : 'MEDICA');
        const rawFecha = (s.fechaRegistro || '').split(' ')[0] || '';
        const dm = rawFecha.match(/^(\d{2})-(\d{2})-(\d{4})$/);
        const fechaIso = dm ? `${dm[3]}-${dm[2]}-${dm[1]}` : (rawFecha || this.getHoyISO());
        extraAtendidos.push({
          id: s.id,
          tipo,
          fecha: fechaIso,
          hora: (s.fechaRegistro || '').split(' ').slice(1).join(' ') || '09:00',
          paciente: s.paciente,
          especie: (s.especie || '').toLowerCase().includes('fel') || (s.especie || '').toLowerCase().includes('gat') ? 'Gato' : 'Perro',
          raza: s.raza || '-',
          tutor: s.propietario,
          telefono: s.telefono || '',
          servicio: s.tipoAtencion || 'Atención en Sala',
          responsable: s.medicoAsignado || 'Atendido en sala',
          estado: 'FINALIZADA',
          precio: 35,
          requiereMovilidad: tipo === 'MOVILIDAD' || (s.salaAsignada || '').toLowerCase().includes('movil'),
          observacion: s.notas || ''
        });
      }
    }

    const list = [...citasAtendidas, ...extraAtendidos].filter(c => {
      if (this.filtroFechaListado && c.fecha !== this.filtroFechaListado) return false;
      if (this.filtroTipoListado && c.tipo !== this.filtroTipoListado) return false;
      if (this.filtroEstadoListado && c.estado !== this.filtroEstadoListado) return false;
      if (!q) return true;
      return (
        c.tutor.toLowerCase().includes(q) ||
        c.paciente.toLowerCase().includes(q) ||
        c.servicio.toLowerCase().includes(q) ||
        c.responsable.toLowerCase().includes(q) ||
        c.telefono.toLowerCase().includes(q)
      );
    });

    if (this.agruparPorListado === 'tipo') {
      return [...list].sort((a, b) => a.tipo.localeCompare(b.tipo));
    }
    if (this.agruparPorListado === 'fecha') {
      return [...list].sort((a, b) => `${a.fecha} ${a.hora}`.localeCompare(`${b.fecha} ${b.hora}`));
    }
    return list;
  }

  getEtiquetaArea(tipo: string): string {
    if (tipo === 'GROOMING') return 'Grooming';
    if (tipo === 'MOVILIDAD') return 'Movilidad';
    return 'Consulta Médica';
  }

  limpiarFiltrosListado(): void {
    this.busquedaListado = '';
    this.filtroTipoListado = '';
    this.filtroEstadoListado = '';
    this.filtroFechaListado = '';
  }

  refrescarListado(): void {
    this.showMasFiltrosListado = false;
    this.showExportarListadoMenu = false;
    this.onNotificar.emit('Listado actualizado');
  }

  private descargarArchivoCSV(rows: string[][], filename: string): void {
    const csv = '\uFEFF' + rows.map(r => r.map(v => `"${String(v || '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  private imprimirTablaPDF(titulo: string, headers: string[], rows: string[][]): void {
    const win = window.open('', '_blank', 'width=960,height=700');
    if (!win) {
      this.onNotificar.emit('Habilita las ventanas emergentes para exportar PDF');
      return;
    }
    const thHtml = headers.map(h => `<th>${h}</th>`).join('');
    const trHtml = rows.map(r => `<tr>${r.map(c => `<td>${String(c || '').replace(/</g, '&lt;')}</td>`).join('')}</tr>`).join('');
    win.document.write(`<!DOCTYPE html><html><head><title>${titulo}</title>
      <style>body{font-family:Arial,sans-serif;padding:24px;color:#0f172a}h1{font-size:18px;margin:0 0 6px}p{font-size:12px;color:#64748b;margin:0 0 16px}table{width:100%;border-collapse:collapse;font-size:11px}th,td{border:1px solid #e2e8f0;padding:8px 10px;text-align:left}th{background:#f8fafc;font-weight:700}</style>
      </head><body><h1>${titulo}</h1><p>Generado el ${new Date().toLocaleString('es-PE')}</p>
      <table><thead><tr>${thHtml}</tr></thead><tbody>${trHtml}</tbody></table></body></html>`);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 250);
  }

  exportarListadoCSV(): void {
    this.showExportarListadoMenu = false;
    const rows: string[][] = [
      ['Fecha', 'Hora', 'Mascota', 'Cliente', 'Teléfono', 'Área', 'Servicio', 'Responsable', 'Estado']
    ];
    for (const c of this.eventosFiltradosListado) {
      rows.push([
        c.fecha, c.hora, c.paciente, c.tutor, c.telefono,
        this.getEtiquetaArea(c.tipo), c.servicio, c.responsable, c.estado
      ]);
    }
    this.descargarArchivoCSV(rows, `listado_counter_${this.fechaSeleccionada}.csv`);
    this.onNotificar.emit('Listado de eventos exportado en Excel/CSV');
  }

  exportarListadoPDF(): void {
    this.showExportarListadoMenu = false;
    const headers = ['Fecha', 'Hora', 'Mascota', 'Cliente', 'Área', 'Responsable', 'Estado'];
    const rows = this.eventosFiltradosListado.map(c => [
      c.fecha, c.hora, c.paciente, c.tutor, this.getEtiquetaArea(c.tipo), c.responsable, c.estado
    ]);
    this.imprimirTablaPDF('Listado - Agenda', headers, rows);
    this.onNotificar.emit('Vista PDF de Listado lista para imprimir');
  }

  verEvento(c: CitaAgendaCounter): void {
    this.showMenuEventoId = null;
    this.eventoSeleccionadoVer = c;
  }

  async eliminarEvento(c: CitaAgendaCounter): Promise<void> {
    this.showMenuEventoId = null;
    const existeEnCitas = this.counterState.citas.some(item => item.id === c.id);
    if (existeEnCitas) {
      const prev = this.counterState.citas;
      this.counterState.citas = this.counterState.citas.filter(item => item.id !== c.id);
      const ok = await this.counterState.syncEliminarCita(c.id);
      if (!ok) {
        this.counterState.citas = prev;
        return;
      }
    } else {
      await this.counterState.syncEliminarSalaEspera(c.id);
    }
    this.onNotificar.emit(`Registro de ${c.paciente} eliminado de la base de datos.`);
  }

  // ========================================================
  // MODAL RECICLADO (NUEVO / EDITAR EVENTO)
  // ========================================================
  get clientesSugeridos(): ClienteTutor[] {
    const q = this.clienteSearchText.trim().toLowerCase();
    if (!q) return this.counterState.clientes.slice(0, 6);
    return this.counterState.clientes
      .filter(cl =>
        `${cl.nombres} ${cl.apellidos}`.toLowerCase().includes(q) ||
        cl.nroDoc.toLowerCase().includes(q) ||
        cl.telefono.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }

  get mascotasDelCliente(): MascotaRegistro[] {
    if (!this.clienteSeleccionado) return [];
    const fullName = `${this.clienteSeleccionado.nombres} ${this.clienteSeleccionado.apellidos}`.toLowerCase();
    const dni = this.clienteSeleccionado.nroDoc;
    return this.counterState.mascotas.filter(m =>
      (m.tutorDni && m.tutorDni === dni) ||
      m.tutorNombre.toLowerCase().includes(fullName) ||
      fullName.includes(m.tutorNombre.toLowerCase())
    );
  }

  get serviciosFiltrados(): ServicioVeterinario[] {
    const role = this.getRolPorResponsable(this.formEvento.responsable);
    const byCat = this.serviciosCatalogo.filter(s => {
      if (role === 'grooming') return s.categoria === 'GROOMING';
      if (role === 'chofer') return s.categoria === 'MOVILIDAD';
      return s.categoria !== 'GROOMING' && s.categoria !== 'MOVILIDAD';
    });
    const base = byCat.length > 0 ? byCat : this.serviciosCatalogo;
    const q = this.busquedaServicio.trim().toLowerCase();
    if (!q) return base;
    return base.filter(s => s.nombre.toLowerCase().includes(q));
  }

  private getRolPorResponsable(nombre: string): 'medico' | 'grooming' | 'chofer' {
    const found = this.personalDisponibles.find(p => p.nombre === nombre);
    if (found) return found.rol;
    const low = (nombre || '').toLowerCase();
    if (low.includes('groomer')) return 'grooming';
    if (low.includes('chofer') || low.includes('movilidad')) return 'chofer';
    return 'medico';
  }

  onResponsableChange(nombre: string): void {
    const rol = this.getRolPorResponsable(nombre);
    if (rol === 'grooming') {
      this.formEvento.tipo = 'GROOMING';
      this.formEvento.salaAsignada = 'Área Grooming';
    } else if (rol === 'chofer') {
      this.formEvento.tipo = 'MOVILIDAD';
      this.formEvento.salaAsignada = 'Movilidad Pet Taxi';
      this.formEvento.requiereMovilidad = true;
    } else {
      this.formEvento.tipo = 'MEDICA';
      this.formEvento.salaAsignada = 'Área Médica';
    }
    this.serviciosSeleccionados = [];
  }

  abrirModalNuevoEvento(fecha?: string, horaInicio?: string): void {
    this.editandoEventoId = null;
    this.clienteSearchText = '';
    this.clienteSeleccionado = null;
    this.showClientSuggestions = false;
    this.serviciosSeleccionados = [];
    this.showServiciosDropdown = false;
    this.busquedaServicio = '';

    const horaStart = horaInicio || '10:00';
    const [hh, mm] = horaStart.split(':').map(Number);
    const endHour = `${String(Math.min(20, (hh || 10) + 1)).padStart(2, '0')}:${String(mm || 0).padStart(2, '0')}`;

    this.formEvento = {
      fecha: fecha || this.fechaSeleccionada || this.getHoyISO(),
      horaInicio: horaStart,
      horaFin: endHour,
      responsable: 'Dr. Carlos Mendoza',
      tipo: 'MEDICA',
      salaAsignada: 'Área Médica',
      cliente: '',
      telefono: '',
      mascota: '',
      especie: 'Perro',
      raza: '',
      requiereMovilidad: false,
      estado: 'PROGRAMADA',
      observacion: ''
    };
    this.showModalEvento = true;
  }

  abrirModalEditarEvento(c: CitaAgendaCounter): void {
    this.showMenuEventoId = null;
    this.eventoSeleccionadoVer = null;
    this.editandoEventoId = c.id;

    const [hStart, hEnd] = (c.hora || '10:00 - 10:30').split('-').map(x => x.trim());
    const foundCliente = this.counterState.clientes.find(cl =>
      `${cl.nombres} ${cl.apellidos}`.toLowerCase() === (c.tutor || '').toLowerCase()
    ) || null;

    this.clienteSeleccionado = foundCliente;
    this.clienteSearchText = c.tutor || '';
    this.showClientSuggestions = false;
    this.serviciosSeleccionados = c.servicio ? c.servicio.split(' + ').map(s => s.trim()).filter(Boolean) : [];
    this.showServiciosDropdown = false;
    this.busquedaServicio = '';

    this.formEvento = {
      fecha: c.fecha,
      horaInicio: hStart || '10:00',
      horaFin: hEnd || '10:30',
      responsable: c.responsable,
      tipo: c.tipo,
      salaAsignada: c.tipo === 'GROOMING' ? 'Área Grooming' : c.tipo === 'MOVILIDAD' ? 'Movilidad Pet Taxi' : 'Área Médica',
      cliente: c.tutor,
      telefono: c.telefono,
      mascota: c.paciente,
      especie: c.especie,
      raza: c.raza,
      requiereMovilidad: !!c.requiereMovilidad,
      estado: c.estado,
      observacion: c.observacion || ''
    };
    this.showModalEvento = true;
  }

  seleccionarCliente(cl: ClienteTutor): void {
    this.clienteSeleccionado = cl;
    this.clienteSearchText = `${cl.nombres} ${cl.apellidos}`;
    this.formEvento.cliente = this.clienteSearchText;
    this.formEvento.telefono = cl.telefono;
    this.showClientSuggestions = false;

    const mascotas = this.mascotasDelCliente;
    if (mascotas.length > 0) {
      this.formEvento.mascota = mascotas[0].nombre;
      this.formEvento.especie = mascotas[0].especie;
      this.formEvento.raza = mascotas[0].raza;
    } else {
      this.formEvento.mascota = '';
    }
  }

  onMascotaSelectChange(nombreMascota: string): void {
    const m = this.mascotasDelCliente.find(x => x.nombre === nombreMascota);
    if (m) {
      this.formEvento.especie = m.especie;
      this.formEvento.raza = m.raza;
    }
  }

  isServicioSeleccionado(nombre: string): boolean {
    return this.serviciosSeleccionados.includes(nombre);
  }

  toggleServicio(nombre: string): void {
    if (this.serviciosSeleccionados.includes(nombre)) {
      this.serviciosSeleccionados = this.serviciosSeleccionados.filter(s => s !== nombre);
    } else {
      this.serviciosSeleccionados.push(nombre);
    }
  }

  quitarServicio(nombre: string): void {
    this.serviciosSeleccionados = this.serviciosSeleccionados.filter(s => s !== nombre);
  }

  async guardarEvento(): Promise<void> {
    const clienteFinal = (this.formEvento.cliente || this.clienteSearchText).trim();
    if (!clienteFinal || !this.formEvento.mascota.trim()) {
      this.onNotificar.emit('Selecciona un cliente y una mascota para el evento');
      return;
    }

    const servicioStr = this.serviciosSeleccionados.length > 0
      ? this.serviciosSeleccionados.join(' + ')
      : this.getEtiquetaArea(this.formEvento.tipo);

    const precioTotal = this.serviciosSeleccionados.reduce((acc, sName) => {
      const found = this.serviciosCatalogo.find(s => s.nombre === sName);
      return acc + (found?.precio || 0);
    }, 0) || 40.00;

    const horaRango = `${this.formEvento.horaInicio} - ${this.formEvento.horaFin}`;
    const especieNormalizada: 'Perro' | 'Gato' =
      (this.formEvento.especie || '').toLowerCase().includes('gato') ||
      (this.formEvento.especie || '').toLowerCase().includes('felin')
        ? 'Gato'
        : 'Perro';

    if (this.editandoEventoId !== null) {
      const idx = this.counterState.citas.findIndex(c => c.id === this.editandoEventoId);
      if (idx !== -1) {
        const prev = this.counterState.citas[idx];
        const actualizada: CitaAgendaCounter = {
          ...prev,
          tipo: this.formEvento.tipo,
          fecha: this.formEvento.fecha,
          hora: horaRango,
          paciente: this.formEvento.mascota,
          especie: especieNormalizada,
          raza: this.formEvento.raza || '-',
          tutor: clienteFinal,
          telefono: this.formEvento.telefono || '999 000 000',
          servicio: servicioStr,
          responsable: this.formEvento.responsable,
          estado: this.formEvento.estado,
          precio: precioTotal,
          requiereMovilidad: this.formEvento.requiereMovilidad,
          observacion: this.formEvento.observacion
        };
        this.counterState.citas[idx] = actualizada;
        const ok = await this.counterState.syncActualizarCita(actualizada.id, actualizada);
        if (!ok) {
          this.counterState.citas[idx] = prev;
          return;
        }
      }
      this.onNotificar.emit(`Evento de ${this.formEvento.mascota} actualizado en Supabase`);
    } else {
      const nuevaCita: CitaAgendaCounter = {
        id: Date.now(),
        tipo: this.formEvento.tipo,
        fecha: this.formEvento.fecha,
        hora: horaRango,
        paciente: this.formEvento.mascota,
        especie: especieNormalizada,
        raza: this.formEvento.raza || '-',
        tutor: clienteFinal,
        telefono: this.formEvento.telefono || '999 000 000',
        servicio: servicioStr,
        responsable: this.formEvento.responsable,
        estado: this.formEvento.estado,
        precio: precioTotal,
        requiereMovilidad: this.formEvento.requiereMovilidad,
        observacion: this.formEvento.observacion
      };
      this.counterState.citas.unshift(nuevaCita);
      const ok = await this.counterState.syncGuardarCita(nuevaCita);
      if (!ok) {
        this.counterState.citas = this.counterState.citas.filter(c => c !== nuevaCita);
        return;
      }

      if (nuevaCita.tipo === 'GROOMING') {
        const ficha = {
          id_ficha: Date.now(),
          id_cita: nuevaCita.id,
          id_groomer: 0,
          groomerNombre: nuevaCita.responsable || 'Groomer AI Pets',
          paciente: nuevaCita.paciente,
          especie: nuevaCita.especie,
          raza: nuevaCita.raza,
          tutor: nuevaCita.tutor,
          telefono: nuevaCita.telefono,
          especificacion_corte: nuevaCita.servicio,
          indicaciones_recepcion: nuevaCita.observacion || '',
          estado: 'EN_ESPERA' as const,
          estacion: 'En Canil',
          horaCita: nuevaCita.hora,
          horaLlegada: ''
        };
        this.counterState.fichasGrooming.unshift(ficha);
        await this.counterState.syncGuardarFichaGrooming(ficha);
      }

      if (nuevaCita.tipo === 'MOVILIDAD' || nuevaCita.requiereMovilidad) {
        const parada = {
          id_parada: Date.now(),
          id_cita: nuevaCita.id,
          orden: this.counterState.hojaRutaChofer.length + 1,
          tipo: 'RECOJO' as const,
          paciente: nuevaCita.paciente,
          especie: nuevaCita.especie,
          raza: nuevaCita.raza,
          tutor: nuevaCita.tutor,
          telefono: nuevaCita.telefono,
          direccion: this.clienteSeleccionado?.direccion || 'Por confirmar',
          distrito: this.clienteSeleccionado?.distrito || 'La Perla',
          referencia: this.clienteSeleccionado?.referenciaDireccion || '',
          hora_estimada: this.formEvento.horaInicio,
          estado: 'PENDIENTE' as const,
          servicio_origen: nuevaCita.servicio,
          monto_cobro: nuevaCita.precio,
          estado_pago: 'PENDIENTE_COBRO' as const,
          indicaciones_counter: nuevaCita.observacion || ''
        };
        this.counterState.hojaRutaChofer.push(parada);
        await this.counterState.syncGuardarParadaRuta(parada);
      }

      if (nuevaCita.estado === 'LLEGO') {
        const salaItem = {
          id: Date.now(),
          ordenLlegada: this.counterState.salaEspera.length + 1,
          fechaRegistro: `${nuevaCita.fecha} ${this.formEvento.horaInicio}`,
          paciente: nuevaCita.paciente,
          especie: nuevaCita.especie === 'Gato' ? 'FELINO' : 'CANINO',
          raza: nuevaCita.raza,
          propietario: nuevaCita.tutor,
          telefono: nuevaCita.telefono,
          medicoAsignado: nuevaCita.responsable,
          estado: 'En espera' as const,
          tipoAtencion: nuevaCita.servicio,
          salaAsignada: nuevaCita.tipo === 'GROOMING' ? 'Área de Baño' : (nuevaCita.tipo === 'MOVILIDAD' ? 'Movilidad' : 'Área Médica'),
          notas: nuevaCita.observacion || ''
        };
        this.counterState.salaEspera.unshift(salaItem);
        await this.counterState.syncGuardarSalaEspera(salaItem);
      }

      this.onNotificar.emit(`Cita guardada en tiempo real para ${this.formEvento.mascota}`);
    }

    this.showModalEvento = false;
    this.editandoEventoId = null;
  }

  // ========================================================
  // RECORDATORIOS (DESDE CALENDARIO DEL CLIENTE / MASCOTA)
  // ========================================================
  inicializarRecordatorios(): void {
    const base: RecordatorioItem[] = (this.counterState.recordatorios || []).map((r: any) => {
      const fechaIso = r.fecha_programada ? String(r.fecha_programada).slice(0, 10) : '';
      const [y, m, d] = fechaIso ? fechaIso.split('-') : ['', '', ''];
      const fechaTexto = y && m && d ? `${d}-${m}-${y}` : '';
      const vencida = fechaIso ? new Date(fechaIso).getTime() < Date.now() : false;
      return {
        id: r.id_recordatorio,
        fecha: fechaIso,
        fechaTexto,
        diasTexto: vencida ? 'Vencido' : 'Programado',
        vencida,
        titulo: r.mensaje || r.tipo || 'Recordatorio',
        categoria: (r.tipo === 'VACUNA' ? 'Vacunas' : (r.tipo === 'DESPARASITACION' ? 'Desparasitación' : (r.tipo === 'GROOMING' ? 'Grooming' : 'Control Médico'))),
        mascota: 'Mascota',
        cliente: 'Cliente',
        telefono: '',
        recordado: r.estado === 'ENVIADO'
      };
    });

    // Vincular eventos futuros del calendario del cliente/mascota a "Por vencer (30 días)"
    let nextId = 1000;
    for (const c of this.counterState.citas) {
      if (c.estado === 'PROGRAMADA') {
        const [y, m, d] = (c.fecha || '').split('-');
        base.push({
          id: nextId++,
          fecha: c.fecha,
          fechaTexto: y && m && d ? `${d}-${m}-${y}` : c.fecha,
          diasTexto: `Programado ${c.hora}`,
          vencida: false,
          titulo: c.servicio,
          categoria: c.tipo === 'GROOMING' ? 'Grooming' : 'Control Médico',
          mascota: c.paciente,
          cliente: c.tutor,
          telefono: c.telefono,
          recordado: false
        });
      }
    }

    // Vincular mascotas con Grooming automático configurado en su ficha
    for (const m of this.counterState.mascotas) {
      if (m.autoGrooming || m.crearEventoGroomingAuto) {
        const existe = base.some(r => r.mascota.toLowerCase() === m.nombre.toLowerCase() && r.categoria === 'Grooming');
        if (!existe) {
          const prox = new Date(Date.now() + 7 * 86400000);
          const iso = prox.toISOString().slice(0, 10);
          const [y, mo, d] = iso.split('-');
          base.push({
            id: nextId++,
            fecha: iso,
            fechaTexto: `${d}-${mo}-${y}`,
            diasTexto: 'en 7 días',
            vencida: false,
            titulo: `Grooming periódico (${m.frecuenciaGrooming || 'Mensual'})`,
            categoria: 'Grooming',
            mascota: m.nombre,
            cliente: m.tutorNombre,
            telefono: m.tutorTelefono,
            recordado: false
          });
        }
      }
    }

    this.recordatoriosLista = base;
  }

  get recordatoriosFiltrados(): RecordatorioItem[] {
    const q = this.busquedaRecordatorios.trim().toLowerCase();
    return this.recordatoriosLista.filter(r => {
      if (this.tabRecordatorios === 'vencidas' && !r.vencida) return false;
      if (this.tabRecordatorios === 'por_vencer' && r.vencida) return false;
      if (this.filtroCategoriaRecordatorio !== 'Todas' && r.categoria !== this.filtroCategoriaRecordatorio) return false;
      if (this.filtroFechaRecordatorio && r.fecha !== this.filtroFechaRecordatorio) return false;
      if (this.filtroEstadoRecordatorio === 'pendiente' && r.recordado) return false;
      if (this.filtroEstadoRecordatorio === 'recordado' && !r.recordado) return false;
      if (!q) return true;
      return (
        r.mascota.toLowerCase().includes(q) ||
        r.cliente.toLowerCase().includes(q) ||
        r.titulo.toLowerCase().includes(q) ||
        r.categoria.toLowerCase().includes(q)
      );
    });
  }

  limpiarFiltrosRecordatorios(): void {
    this.busquedaRecordatorios = '';
    this.filtroCategoriaRecordatorio = 'Todas';
    this.filtroFechaRecordatorio = '';
    this.filtroEstadoRecordatorio = '';
  }

  exportarRecordatoriosCSV(): void {
    this.showExportarRecordatoriosMenu = false;
    const rows: string[][] = [
      ['Fecha', 'Próxima dosis / Control', 'Categoría', 'Mascota', 'Cliente', 'Teléfono', 'Estado']
    ];
    for (const r of this.recordatoriosFiltrados) {
      rows.push([
        r.fechaTexto, r.titulo, r.categoria, r.mascota, r.cliente, r.telefono,
        r.recordado ? 'Recordado' : 'Pendiente'
      ]);
    }
    this.descargarArchivoCSV(rows, `recordatorios_${this.tabRecordatorios}.csv`);
    this.onNotificar.emit('Recordatorios exportados en Excel/CSV');
  }

  exportarRecordatoriosPDF(): void {
    this.showExportarRecordatoriosMenu = false;
    const headers = ['Fecha', 'Próxima dosis', 'Categoría', 'Mascota', 'Cliente', 'Estado'];
    const rows = this.recordatoriosFiltrados.map(r => [
      r.fechaTexto, r.titulo, r.categoria, r.mascota, r.cliente, r.recordado ? 'Recordado' : 'Pendiente'
    ]);
    this.imprimirTablaPDF('Recordatorios de Seguimiento', headers, rows);
    this.onNotificar.emit('Vista PDF de Recordatorios lista para imprimir');
  }

  enviarRecordatorioWhatsApp(r: RecordatorioItem): void {
    this.showMenuRecordatorioId = null;
    r.recordado = true;
    const tel = (r.telefono || '').replace(/\D/g, '');
    const msg = encodeURIComponent(
      `Hola ${r.cliente}, te recordamos desde Centro Veterinario AI PETS que ${r.mascota} tiene "${r.titulo}" programado para el ${r.fechaTexto}. ¡Te esperamos!`
    );
    window.open(`https://wa.me/51${tel}?text=${msg}`, '_blank');
    this.onNotificar.emit(`Recordatorio enviado por WhatsApp a ${r.cliente}`);
  }

  descartarRecordatorio(r: RecordatorioItem): void {
    this.showMenuRecordatorioId = null;
    this.recordatoriosLista = this.recordatoriosLista.filter(item => item.id !== r.id);
    this.onNotificar.emit(`Recordatorio de ${r.mascota} descartado`);
  }
}
