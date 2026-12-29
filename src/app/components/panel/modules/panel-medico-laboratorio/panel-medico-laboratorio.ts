import { Component, Input, Output, EventEmitter, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CounterStateService } from '../../../../services/counter-state.service';
import { ExamenLaboratorioHCE, InstitucionReferencia, PresupuestoCirugia, PresupuestoItem } from '../../../../models/counter-panel.models';

@Component({
  selector: 'app-panel-medico-laboratorio',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './panel-medico-laboratorio.html'
})
export class PanelMedicoLaboratorioComponent {
  @Input() subTab: 'ordenes' | 'resultados' | 'presupuestos' | 'instituciones' = 'ordenes';
  @Output() onNotificar = new EventEmitter<string>();

  get isPresupuestoTab(): boolean {
    return this.subTab === 'presupuestos' || this.subTab === 'resultados';
  }

  searchQuery = '';
  filtroEstado: 'TODOS' | 'SOLICITADO' | 'EN_PROCESO' | 'COMPLETADO' = 'TODOS';
  filtroCategoria: 'TODAS' | 'HEMATOLOGÍA' | 'BIOQUÍMICA' | 'IMÁGENES (RX/ECO)' | 'COPROLOGÍA' | 'CITOLOGÍA' = 'TODAS';

  menuOpcionesId: number | null = null;

  // Modal unificado (Recycled view para Nuevo / Ver / Editar en Órdenes y Resultados)
  showModalUnificado = false;
  modoModal: 'nuevo' | 'ver' | 'editar' = 'ver';
  examenSeleccionado: ExamenLaboratorioHCE | null = null;
  examenAEliminar: ExamenLaboratorioHCE | null = null;

  // Buscador de Paciente (sin spinner/select)
  busquedaPaciente = '';
  showPacientesDropdown = false;

  // Buscador de Exámenes auxiliares requeridos
  busquedaExamen = '';
  showExamenesDropdown = false;
  almacenExamenes = 'Principal';
  catalogoServiciosExamenes = [
    { concepto: 'ACETIL COLINESTERASA - VET', precio: 28.00 },
    { concepto: 'ÁCIDO BILIAR 5TA GENERACIÓN', precio: 95.00 },
    { concepto: 'ACIDO FOLICO - (ELISA)', precio: 120.00 },
    { concepto: 'ACIDO TRANEXAMICO', precio: 50.00 },
    { concepto: 'ÁCIDO ÚRICO', precio: 23.00 },
    { concepto: 'ÁCIDO ÚRICO - VET', precio: 28.00 },
    { concepto: 'FROTIS VAGINAL', precio: 80.00 },
    { concepto: 'FROTIS PATÓGENOS INTESTINALES', precio: 47.00 },
    { concepto: 'FROTIS VETT SUPORT', precio: 40.00 },
    { concepto: 'FRÓTIS DIRECTO DE HEMOPATÓGENOS Y CUERPOS DE INCLUSIÓN', precio: 45.00 },
    { concepto: 'UROCULTIVO COMPLETO', precio: 75.00 },
    { concepto: 'HEMOGRAMA COMPLETO', precio: 45.00 },
    { concepto: 'PERFIL BIOQUÍMICO', precio: 85.00 },
    { concepto: 'ECOGRAFÍA ABDOMINAL', precio: 90.00 }
  ];
  examenesAuxLista: { concepto: string; especificaciones: string; fecha: string }[] = [];

  ordenForm = {
    paciente: '',
    tutor: '',
    tutorDni: '',
    tutorTelefono: '',
    categoria: 'TODOS' as 'TODOS' | ExamenLaboratorioHCE['categoria'],
    institucion_derivada: '',
    otra_institucion: '',
    ordenado_por: '',
    motivo_atencion: '',
    descripcion_caso: '',
    observaciones_orden: ''
  };

  // Diagnóstico (reciclado de Historia Clínica)
  busquedaDiagnostico = '';
  showDiagnosticosDropdown = false;
  diagnosticosCatalogo = [
    'Canto medial hinchado',
    'Canto medial inflamado',
    'Cantidad de heces escasa',
    'Cantidad de heces abultada',
    'Acné canino',
    'Influenza canina',
    'Neorickettsiosis canina',
    'Intoxicación por cannabis',
    'Envenenamiento por cannabis',
    'Hepatitis infecciosa canina',
    'Gastroenteritis aguda',
    'Dermatitis alérgica',
    'Otitis externa'
  ];
  diagnosticosSeleccionados: string[] = [];

  // Modal Crear Nuevo Servicio (cuando no existe el examen en el catálogo)
  showModalCrearServicio = false;
  nuevoServicioForm = {
    nombre: '',
    categoria: 'CONSULTAS',
    sede: 'Todas las Sedes',
    precio: 0,
    precioTexto: '',
    duracionAprox: '',
    descripcion: '',
    disponible: true
  };

  // Campos de Resultados (solo en subTab === 'resultados')
  resultadoTexto = '';
  archivoUrlTemp = '';
  archivoNombreTemp = '';
  archivoTamanoTemp = '';
  archivoTipoTemp = '';

  // Filtros y Barra estilo Clientes (Imagen 2 Exacta)
  showFiltrosLabDropdown = false;
  showAgruparLabDropdown = false;
  showExportarLabDropdown = false;
  showOpcionesLabDropdown = false;

  // ==========================================
  // ESTADO: PRESUPUESTO (COTIZACIÓN MÉDICA)
  // ==========================================
  presupuestoSearchQuery = '';
  presupuestoFiltroEstado: 'TODOS' | 'EMITIDO' | 'ACEPTADO' | 'RECHAZADO' = 'TODOS';
  presupuestoFiltroTipo: 'TODOS' | 'CIRUGIA' | 'INTERNAMIENTO' | 'OTROS' = 'TODOS';
  menuPresupuestoId: number | null = null;
  showModalPresupuesto = false;
  modoModalPresupuesto: 'nuevo' | 'ver' | 'editar' = 'nuevo';
  presupuestoSeleccionado: PresupuestoCirugia | null = null;
  presupuestoAEliminar: PresupuestoCirugia | null = null;
  busquedaPacientePresupuesto = '';
  showPacientesPresupuestoDropdown = false;
  busquedaConceptoPresupuesto = '';
  showConceptosPresupuestoDropdown = false;

  catalogoConceptosPresupuesto: { concepto: string; categoria: string; precio: number }[] = [
    { concepto: 'CIRUGÍA MAYOR (TEJIDOS BLANDOS)', categoria: 'Cirugía', precio: 450.00 },
    { concepto: 'CIRUGÍA TRAUMATOLÓGICA / ORTOPÉDICA', categoria: 'Cirugía', precio: 850.00 },
    { concepto: 'ESTERILIZACIÓN / OVARIOHISTERECTOMÍA CANINA', categoria: 'Cirugía', precio: 280.00 },
    { concepto: 'ESTERILIZACIÓN FELINA', categoria: 'Cirugía', precio: 180.00 },
    { concepto: 'CESÁREA DE EMERGENCIA', categoria: 'Cirugía', precio: 550.00 },
    { concepto: 'EXTRACCIÓN DE CUERPO EXTRAÑO', categoria: 'Cirugía', precio: 480.00 },
    { concepto: 'INTERNAMIENTO 24 HORAS (HOSPITALIZACIÓN / DÍA)', categoria: 'Internamiento', precio: 120.00 },
    { concepto: 'INTERNAMIENTO UCI / MONITOREO INTENSIVO (DÍA)', categoria: 'Internamiento', precio: 200.00 },
    { concepto: 'ANESTESIA INHALATORIA / ISOFLURANO', categoria: 'Cirugía', precio: 150.00 },
    { concepto: 'MONITOREO ANESTÉSICO + FLUIDOTERAPIA', categoria: 'Internamiento', precio: 95.00 },
    { concepto: 'EXÁMENES PRE-QUIRÚRGICOS (HEMOGRAMA + BIOQUÍMICA)', categoria: 'Procedimientos', precio: 130.00 },
    { concepto: 'MEDICACIÓN POST-OPERATORIA / ANALGESIA', categoria: 'Farmacia', precio: 75.00 },
    { concepto: 'CURACIÓN DE HERIDA Y RETIRO DE PUNTOS', categoria: 'Procedimientos', precio: 60.00 },
    { concepto: 'PROFILAXIS DENTAL CON ULTRASONIDO', categoria: 'Cirugía', precio: 180.00 },
    { concepto: 'TRANSFUSIÓN SANGUÍNEA / ESTABILIZACIÓN', categoria: 'Internamiento', precio: 240.00 }
  ];

  presupuestoForm: {
    id: number;
    paciente: string;
    tutor: string;
    tutorDni: string;
    telefonos: string;
    especie: string;
    pesoKg: number;
    categoriaTipo: string;
    procedimiento: string;
    veterinario: string;
    fecha: string;
    validoHasta: string;
    estado: 'EMITIDO' | 'ACEPTADO' | 'RECHAZADO';
    descuentoGlobal: number;
    observaciones: string;
    terminosCondiciones: string;
    items: { concepto: string; cantidad: number; valorUnitario: number; descuento: number }[];
  } = {
    id: 0,
    paciente: '',
    tutor: '',
    tutorDni: '',
    telefonos: '',
    especie: 'Perro',
    pesoKg: 0,
    categoriaTipo: 'Cirugía',
    procedimiento: '',
    veterinario: 'Dr. Carlos Mendoza',
    fecha: '',
    validoHasta: '',
    estado: 'EMITIDO',
    descuentoGlobal: 0,
    observaciones: '',
    terminosCondiciones: 'Validez del presupuesto: 7 días calendario. Sujeto a evaluación clínica previa.',
    items: []
  };

  // ==========================================
  // ESTADO: INSTITUCIONES (PLANTILLA ESTILO CLIENTES)
  // ==========================================
  instSearchQuery = '';
  instFiltroTipo: 'TODOS' | InstitucionReferencia['tipo'] = 'TODOS';
  instFiltroEstado: 'TODOS' | 'ACTIVO' | 'INACTIVO' = 'TODOS';
  instCurrentPage = 1;
  instPageSize = 10;
  instFilaMenuId: number | null = null;
  showModalInstitucion = false;
  isEditingInstitucion = false;
  modoModalInstitucion: 'nuevo' | 'ver' | 'editar' = 'nuevo';
  showDeleteInstitucionModal = false;
  institucionToDelete: InstitucionReferencia | null = null;
  institucionForm: InstitucionReferencia = {
    id_institucion: 0,
    nombre: '',
    tipo: 'LABORATORIO',
    ruc: '',
    direccion: '',
    distrito: '',
    telefono: '',
    email: '',
    contacto: '',
    servicios_convenio: '',
    activo: true
  };

  constructor(public counterState: CounterStateService) {}

  @HostListener('document:click')
  cerrarMenus(): void {
    this.menuOpcionesId = null;
    this.menuPresupuestoId = null;
    this.instFilaMenuId = null;
    this.showExamenesDropdown = false;
    this.showPacientesDropdown = false;
    this.showDiagnosticosDropdown = false;
    this.showPacientesPresupuestoDropdown = false;
    this.showConceptosPresupuestoDropdown = false;
    this.showFiltrosLabDropdown = false;
    this.showAgruparLabDropdown = false;
    this.showExportarLabDropdown = false;
    this.showOpcionesLabDropdown = false;
  }

  get institucionesActivas(): InstitucionReferencia[] {
    return this.counterState.institucionesReferencia.filter(i => i.activo);
  }

  private getInstitucionFinal(): string {
    if (this.ordenForm.institucion_derivada === 'OTROS') {
      const otro = (this.ordenForm.otra_institucion || '').trim();
      return otro ? `Otros: ${otro}` : 'Otros (No aliado)';
    }
    return this.ordenForm.institucion_derivada || 'Otros (No aliado)';
  }

  refrescarLista(): void {
    const label = this.isPresupuestoTab ? 'presupuestos' : 'órdenes';
    this.onNotificar.emit(`Módulo de ${label} actualizado.`);
  }

  exportar(tipo: string): void {
    this.showExportarLabDropdown = false;
    const label = this.isPresupuestoTab ? 'presupuestos' : 'órdenes';
    this.onNotificar.emit(`Exportando ${label} en formato ${tipo}...`);
  }

  abrirOpciones(opcion: string): void {
    this.showOpcionesLabDropdown = false;
    const label = this.isPresupuestoTab ? 'presupuestos' : 'órdenes';
    if (opcion === 'columnas') {
      this.onNotificar.emit('Personalización de columnas activada.');
    } else if (opcion === 'papelera') {
      this.onNotificar.emit(`Navegando a la papelera de ${label}.`);
    }
  }

  getTutorDni(ex: ExamenLaboratorioHCE): string {
    if (ex.tutorDni) return ex.tutorDni;
    const match = this.counterState.mascotas.find(
      m => m.nombre.toLowerCase() === ex.paciente.toLowerCase() ||
           m.tutorNombre.toLowerCase() === ex.tutor.toLowerCase()
    );
    return match?.tutorDni || '—';
  }

  getTutorTelefono(ex: ExamenLaboratorioHCE): string {
    if (ex.tutorTelefono) return ex.tutorTelefono;
    const match = this.counterState.mascotas.find(
      m => m.nombre.toLowerCase() === ex.paciente.toLowerCase() ||
           m.tutorNombre.toLowerCase() === ex.tutor.toLowerCase()
    );
    return match?.tutorTelefono || '—';
  }

  get pacientesFiltradosModal() {
    const q = this.busquedaPaciente.toLowerCase().trim();
    if (!q) return this.counterState.mascotas;
    return this.counterState.mascotas.filter(m =>
      m.nombre.toLowerCase().includes(q) ||
      m.tutorNombre.toLowerCase().includes(q) ||
      (m.tutorDni || '').toLowerCase().includes(q) ||
      (m.tutorTelefono || '').toLowerCase().includes(q)
    );
  }

  seleccionarPacienteModal(nombre: string, tutor: string, tutorDni = '', tutorTelefono = ''): void {
    this.ordenForm.paciente = nombre;
    this.ordenForm.tutor = tutor;
    this.ordenForm.tutorDni = tutorDni;
    this.ordenForm.tutorTelefono = tutorTelefono;
    this.busquedaPaciente = tutorDni ? `${nombre} (${tutor} - DNI: ${tutorDni})` : `${nombre} (${tutor})`;
    this.showPacientesDropdown = false;
  }

  filtrarServiciosExamenes(query: string) {
    const q = query.toLowerCase().trim();
    if (!q) return this.catalogoServiciosExamenes;
    return this.catalogoServiciosExamenes.filter(e => e.concepto.toLowerCase().includes(q));
  }

  private hoyIso(): string {
    const d = new Date();
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  private formatearFechaSolicitud(isoDate: string): string {
    const ahora = new Date();
    const hora = ahora.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' });
    if (isoDate && isoDate.includes('-')) {
      const [y, m, d] = isoDate.split('-');
      return `${d}/${m}/${y} ${hora}`;
    }
    return ahora.toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' }) + ' ' + hora;
  }

  agregarExamenAuxiliar(item: { concepto: string; precio: number }): void {
    this.examenesAuxLista.push({
      concepto: item.concepto,
      especificaciones: '',
      fecha: this.hoyIso()
    });
    this.busquedaExamen = '';
    this.showExamenesDropdown = false;
  }

  get diagnosticosFiltrados(): string[] {
    const q = this.busquedaDiagnostico.toLowerCase().trim();
    if (!q) return this.diagnosticosCatalogo;
    return this.diagnosticosCatalogo.filter(d => d.toLowerCase().includes(q));
  }

  agregarDiagnostico(diag: string): void {
    const clean = (diag || '').trim();
    if (clean && !this.diagnosticosSeleccionados.includes(clean)) {
      this.diagnosticosSeleccionados.push(clean);
    }
    this.busquedaDiagnostico = '';
    this.showDiagnosticosDropdown = false;
  }

  eliminarDiagnostico(idx: number): void {
    this.diagnosticosSeleccionados.splice(idx, 1);
  }

  abrirModalCrearServicio(): void {
    this.showExamenesDropdown = false;
    this.nuevoServicioForm = {
      nombre: this.busquedaExamen.trim(),
      categoria: 'CONSULTAS',
      sede: 'Todas las Sedes',
      precio: 0,
      precioTexto: '',
      duracionAprox: '',
      descripcion: '',
      disponible: true
    };
    this.showModalCrearServicio = true;
  }

  guardarNuevoServicio(): void {
    const nombre = this.nuevoServicioForm.nombre.trim();
    if (!nombre) return;
    const precio = Number(this.nuevoServicioForm.precio) || 0;
    const concepto = nombre.toUpperCase();
    this.catalogoServiciosExamenes.unshift({ concepto, precio });
    this.examenesAuxLista.push({
      concepto,
      especificaciones: this.nuevoServicioForm.descripcion.trim(),
      fecha: this.hoyIso()
    });
    this.busquedaExamen = '';
    this.showModalCrearServicio = false;
    this.onNotificar.emit(`Servicio "${concepto}" creado y agregado a la orden`);
  }

  toggleMenu(id: number, e: Event): void {
    e.stopPropagation();
    this.menuOpcionesId = this.menuOpcionesId === id ? null : id;
  }

  get ordenesFiltradas(): ExamenLaboratorioHCE[] {
    const q = this.searchQuery.toLowerCase().trim();
    return this.counterState.examenesLaboratorioHCE.filter(ex => {
      const matchEstado = this.filtroEstado === 'TODOS' || ex.estado === this.filtroEstado;
      const matchCat = this.filtroCategoria === 'TODAS' || ex.categoria === this.filtroCategoria;
      const matchQ = !q ||
        ex.paciente.toLowerCase().includes(q) ||
        ex.tutor.toLowerCase().includes(q) ||
        this.getTutorDni(ex).toLowerCase().includes(q) ||
        this.getTutorTelefono(ex).toLowerCase().includes(q) ||
        ex.tipo_examen.toLowerCase().includes(q) ||
        ex.categoria.toLowerCase().includes(q);
      return matchEstado && matchCat && matchQ;
    });
  }

  get resultadosFiltrados(): ExamenLaboratorioHCE[] {
    const q = this.searchQuery.toLowerCase().trim();
    return this.counterState.examenesLaboratorioHCE.filter(ex => {
      const esResultado = ex.estado === 'COMPLETADO' || !!ex.resultado || !!ex.archivo_url;
      const matchCat = this.filtroCategoria === 'TODAS' || ex.categoria === this.filtroCategoria;
      const matchQ = !q ||
        ex.paciente.toLowerCase().includes(q) ||
        ex.tutor.toLowerCase().includes(q) ||
        this.getTutorDni(ex).toLowerCase().includes(q) ||
        this.getTutorTelefono(ex).toLowerCase().includes(q) ||
        ex.tipo_examen.toLowerCase().includes(q);
      return esResultado && matchCat && matchQ;
    });
  }

  abrirModalNuevaOrden(): void {
    this.modoModal = 'nuevo';
    this.examenSeleccionado = null;
    const primeraInst = this.institucionesActivas[0]?.nombre || 'OTROS';
    this.ordenForm = {
      paciente: '',
      tutor: '',
      tutorDni: '',
      tutorTelefono: '',
      categoria: 'TODOS',
      institucion_derivada: primeraInst,
      otra_institucion: '',
      ordenado_por: '',
      motivo_atencion: '',
      descripcion_caso: '',
      observaciones_orden: ''
    };
    this.busquedaPaciente = '';
    this.showPacientesDropdown = false;
    this.busquedaExamen = '';
    this.showExamenesDropdown = false;
    this.examenesAuxLista = [];
    this.busquedaDiagnostico = '';
    this.showDiagnosticosDropdown = false;
    this.diagnosticosSeleccionados = [];
    this.resultadoTexto = '';
    this.quitarArchivoTemp();
    this.showModalUnificado = true;
  }

  abrirModalDetalle(ex: ExamenLaboratorioHCE, editar = false): void {
    this.menuOpcionesId = null;
    this.examenSeleccionado = ex;
    this.modoModal = editar ? 'editar' : 'ver';
    const dni = this.getTutorDni(ex);
    const telefono = this.getTutorTelefono(ex);
    const instActual = (ex.institucion_derivada || '').trim();
    const existeEnLista = this.institucionesActivas.some(i => i.nombre === instActual);
    this.ordenForm = {
      paciente: ex.paciente,
      tutor: ex.tutor,
      tutorDni: dni === '—' ? '' : dni,
      tutorTelefono: telefono === '—' ? '' : telefono,
      categoria: ex.categoria,
      institucion_derivada: existeEnLista ? instActual : 'OTROS',
      otra_institucion: existeEnLista ? '' : instActual.replace(/^Otros:\s*/i, '').replace(/^Otros \(No aliado\)$/i, ''),
      ordenado_por: ex.ordenado_por || 'Dr. Carlos Mendoza',
      motivo_atencion: ex.motivo_atencion || '',
      descripcion_caso: ex.descripcion_caso || '',
      observaciones_orden: ex.institucion_derivada || ''
    };
    this.busquedaPaciente = `${ex.paciente} (${ex.tutor})`;
    this.showPacientesDropdown = false;
    this.busquedaExamen = '';
    this.showExamenesDropdown = false;
    this.busquedaDiagnostico = '';
    this.showDiagnosticosDropdown = false;
    this.diagnosticosSeleccionados = [...(ex.diagnosticos || [])];

    // Convertir fecha_solicitud (DD/MM/YYYY ...) a YYYY-MM-DD para el input date
    let fechaIso = this.hoyIso();
    const matchFecha = (ex.fecha_solicitud || '').match(/^(\d{2})\/(\d{2})\/(\d{4})/);
    if (matchFecha) {
      fechaIso = `${matchFecha[3]}-${matchFecha[2]}-${matchFecha[1]}`;
    }

    this.examenesAuxLista = [
      {
        concepto: ex.tipo_examen,
        especificaciones: ex.institucion_derivada || '',
        fecha: fechaIso
      }
    ];
    this.resultadoTexto = ex.resultado || '';
    this.archivoUrlTemp = ex.archivo_url || '';
    this.archivoNombreTemp = ex.archivo_nombre || '';
    this.archivoTamanoTemp = ex.archivo_tamano || '';
    this.archivoTipoTemp = ex.archivo_tipo || '';
    this.showModalUnificado = true;
  }

  private inferirCategoria(nombre: string): ExamenLaboratorioHCE['categoria'] {
    if (this.ordenForm.categoria !== 'TODOS') {
      return this.ordenForm.categoria;
    }
    const n = nombre.toUpperCase();
    if (n.includes('FROTIS') || n.includes('FRÓTIS') || n.includes('CITOLOG')) return 'CITOLOGÍA';
    if (n.includes('ECO') || n.includes('RX') || n.includes('RADIO')) return 'IMÁGENES (RX/ECO)';
    if (n.includes('COPRO') || n.includes('HECES') || n.includes('PARASIT')) return 'COPROLOGÍA';
    if (n.includes('BIOQU') || n.includes('ÁCIDO') || n.includes('ACIDO') || n.includes('URO')) return 'BIOQUÍMICA';
    return 'HEMATOLOGÍA';
  }

  guardarModalUnificado(): void {
    if (this.modoModal === 'nuevo') {
      if (!this.ordenForm.paciente.trim() && this.busquedaPaciente.trim()) {
        const qPac = this.busquedaPaciente.trim().toLowerCase();
        const match = this.counterState.mascotas.find(m =>
          m.nombre.toLowerCase() === qPac ||
          (m.tutorDni || '').toLowerCase() === qPac
        );
        if (match) {
          this.ordenForm.paciente = match.nombre;
          this.ordenForm.tutor = match.tutorNombre;
          this.ordenForm.tutorDni = this.ordenForm.tutorDni || match.tutorDni || '';
          this.ordenForm.tutorTelefono = this.ordenForm.tutorTelefono || match.tutorTelefono || '';
        } else {
          this.ordenForm.paciente = this.busquedaPaciente.trim();
          this.ordenForm.tutor = 'Tutor asignado';
        }
      }

      if (!this.ordenForm.paciente.trim()) {
        this.onNotificar.emit('Busca y selecciona un paciente');
        return;
      }

      const listaParaCrear = [...this.examenesAuxLista];
      if (listaParaCrear.length === 0 && this.busquedaExamen.trim()) {
        listaParaCrear.push({ concepto: this.busquedaExamen.trim(), especificaciones: '', fecha: this.hoyIso() });
      }

      if (listaParaCrear.length === 0) {
        this.onNotificar.emit('Agrega al menos un examen en Exámenes auxiliares requeridos');
        return;
      }

      let nextId = this.counterState.examenesLaboratorioHCE.reduce((acc, e) => Math.max(acc, e.id_examen), 0) + 1;

      for (const item of listaParaCrear) {
        const nuevo: ExamenLaboratorioHCE = {
          id_examen: nextId++,
          id_atencion: 1,
          paciente: this.ordenForm.paciente.trim(),
          tutor: this.ordenForm.tutor.trim() || 'Tutor asignado',
          tutorDni: this.ordenForm.tutorDni.trim() || undefined,
          tutorTelefono: this.ordenForm.tutorTelefono.trim() || undefined,
          tipo_examen: item.concepto,
          categoria: this.inferirCategoria(item.concepto),
          institucion_derivada: this.getInstitucionFinal(),
          ordenado_por: this.ordenForm.ordenado_por.trim() || 'Dr. Carlos Mendoza',
          motivo_atencion: this.ordenForm.motivo_atencion.trim() || undefined,
          descripcion_caso: this.ordenForm.descripcion_caso.trim() || undefined,
          diagnosticos: this.diagnosticosSeleccionados.length ? [...this.diagnosticosSeleccionados] : undefined,
          fecha_solicitud: this.formatearFechaSolicitud(item.fecha),
          estado: 'SOLICITADO'
        };
        this.counterState.examenesLaboratorioHCE.unshift(nuevo);
        this.counterState.syncGuardarExamenLab(nuevo);
      }

      this.showModalUnificado = false;
      this.onNotificar.emit(`${listaParaCrear.length} orden(es) creada(s) para ${this.ordenForm.paciente}`);
      return;
    }

    if (this.modoModal === 'editar' && this.examenSeleccionado) {
      const ex = this.examenSeleccionado;

      if (this.subTab === 'ordenes') {
        if (this.examenesAuxLista.length > 0) {
          ex.tipo_examen = this.examenesAuxLista[0].concepto;
          if (this.examenesAuxLista[0].fecha) {
            ex.fecha_solicitud = this.formatearFechaSolicitud(this.examenesAuxLista[0].fecha);
          }
        }
        ex.institucion_derivada = this.getInstitucionFinal();
        ex.categoria = this.inferirCategoria(ex.tipo_examen);
        ex.ordenado_por = this.ordenForm.ordenado_por.trim() || ex.ordenado_por || 'Dr. Carlos Mendoza';
        ex.tutorDni = this.ordenForm.tutorDni.trim() || ex.tutorDni;
        ex.tutorTelefono = this.ordenForm.tutorTelefono.trim() || ex.tutorTelefono;
        ex.motivo_atencion = this.ordenForm.motivo_atencion.trim() || undefined;
        ex.descripcion_caso = this.ordenForm.descripcion_caso.trim() || undefined;
        ex.diagnosticos = this.diagnosticosSeleccionados.length ? [...this.diagnosticosSeleccionados] : undefined;
        this.counterState.syncActualizarExamenLab(ex.id_examen, ex);
        this.showModalUnificado = false;
        this.onNotificar.emit(`Orden "${ex.tipo_examen}" actualizada`);
        return;
      }

      // subTab === 'resultados': guardar resultado + archivo + canalizar a HC y Galería
      if (!this.resultadoTexto.trim() && !this.archivoUrlTemp) {
        this.onNotificar.emit('Ingresa las observaciones o adjunta un archivo de resultado');
        return;
      }

      const ahora = new Date();
      const fechaEntrega = ahora.toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' }) +
        ' ' + ahora.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' });

      ex.institucion_derivada = this.getInstitucionFinal();
      ex.resultado = this.resultadoTexto.trim() || `Archivo adjunto: ${this.archivoNombreTemp}`;
      ex.fecha_resultado = fechaEntrega;
      ex.estado = 'COMPLETADO';
      ex.archivo_url = this.archivoUrlTemp || undefined;
      ex.archivo_nombre = this.archivoNombreTemp || undefined;
      ex.archivo_tamano = this.archivoTamanoTemp || undefined;
      ex.archivo_tipo = this.archivoTipoTemp || undefined;

      // 1. Canalizar observaciones automáticamente hacia la Historia Clínica de la mascota
      const hcId = 900000 + ex.id_examen;
      const hcIndex = this.counterState.historialClinicoExtra.findIndex(h => h.id === hcId);
      const registroHC = {
        id: hcId,
        paciente: ex.paciente,
        tipo: 'Orden de exámenes',
        fecha: fechaEntrega,
        motivo: ex.tipo_examen,
        anamnesis: `Ordenado por: ${ex.ordenado_por || 'Dr. Carlos Mendoza'} · Categoría: ${ex.categoria}`,
        examenClinico: ex.resultado,
        veterinario: ex.ordenado_por || 'Dr. Carlos Mendoza',
        triaje: {
          peso: 0,
          temperatura: 0,
          fc: 0,
          fr: 0,
          condicion: 'Resultado de Laboratorio'
        }
      };
      if (hcIndex >= 0) {
        this.counterState.historialClinicoExtra[hcIndex] = registroHC;
      } else {
        this.counterState.historialClinicoExtra.unshift(registroHC);
      }

      // 2. Canalizar archivo adjunto automáticamente hacia la Galería de la mascota
      if (this.archivoUrlTemp) {
        const galId = 900000 + ex.id_examen;
        const galIndex = this.counterState.galeriaMascotas.findIndex(g => g.id === galId);
        const tipoArch = this.archivoTipoTemp.startsWith('image/') ? 'Imagen' : 'PDF';
        const registroGal = {
          id: galId,
          paciente: ex.paciente,
          nombre: this.archivoNombreTemp || ex.tipo_examen,
          tipoArchivo: tipoArch,
          area: 'Laboratorio',
          fecha: fechaEntrega,
          tamano: this.archivoTamanoTemp || '—',
          descripcion: `${ex.tipo_examen}: ${ex.resultado}`,
          previewUrl: this.archivoUrlTemp
        };
        if (galIndex >= 0) {
          this.counterState.galeriaMascotas[galIndex] = registroGal;
        } else {
          this.counterState.galeriaMascotas.unshift(registroGal);
        }
      }

      this.counterState.syncActualizarExamenLab(ex.id_examen, ex);
      this.showModalUnificado = false;
      this.onNotificar.emit(`Resultado guardado y enviado a Historia Clínica y Galería de ${ex.paciente}`);
    }
  }

  confirmarEliminarExamen(ex: ExamenLaboratorioHCE): void {
    this.menuOpcionesId = null;
    this.examenAEliminar = ex;
  }

  eliminarExamenConfirmado(): void {
    if (!this.examenAEliminar) return;
    const ex = this.examenAEliminar;
    this.counterState.examenesLaboratorioHCE = this.counterState.examenesLaboratorioHCE.filter(
      item => item.id_examen !== ex.id_examen
    );
    this.counterState.syncEliminarExamenLab(ex.id_examen);
    const syncId = 900000 + ex.id_examen;
    this.counterState.historialClinicoExtra = this.counterState.historialClinicoExtra.filter(h => h.id !== syncId);
    this.counterState.galeriaMascotas = this.counterState.galeriaMascotas.filter(g => g.id !== syncId);
    this.examenAEliminar = null;
    this.onNotificar.emit(`Examen "${ex.tipo_examen}" eliminado`);
  }

  cambiarEstado(ex: ExamenLaboratorioHCE, nuevoEstado: ExamenLaboratorioHCE['estado']): void {
    this.menuOpcionesId = null;
    ex.estado = nuevoEstado;
    this.counterState.syncActualizarExamenLab(ex.id_examen, { estado: nuevoEstado });
    this.onNotificar.emit(`Orden #${ex.id_examen} actualizada a ${nuevoEstado === 'EN_PROCESO' ? 'En Proceso' : nuevoEstado}`);
  }

  onArchivoSeleccionado(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.archivoNombreTemp = file.name;
    this.archivoTipoTemp = file.type;
    this.archivoTamanoTemp = file.size >= 1024 * 1024
      ? (file.size / (1024 * 1024)).toFixed(1) + ' MB'
      : Math.max(1, Math.round(file.size / 1024)) + ' KB';

    const reader = new FileReader();
    reader.onload = () => {
      this.archivoUrlTemp = String(reader.result || '');
      this.onNotificar.emit(`Archivo "${file.name}" cargado`);
    };
    reader.readAsDataURL(file);
  }

  quitarArchivoTemp(): void {
    this.archivoUrlTemp = '';
    this.archivoNombreTemp = '';
    this.archivoTamanoTemp = '';
    this.archivoTipoTemp = '';
  }

  descargarResultado(ex: ExamenLaboratorioHCE): void {
    this.menuOpcionesId = null;
    if (ex.archivo_url) {
      const a = document.createElement('a');
      a.href = ex.archivo_url;
      a.download = ex.archivo_nombre || `${ex.paciente}_${ex.tipo_examen}`;
      a.click();
      this.onNotificar.emit(`Descargando ${a.download}`);
      return;
    }

    const contenido = [
      `REPORTE DE LABORATORIO - AI PETS`,
      `========================================`,
      `Examen: ${ex.tipo_examen} (${ex.categoria})`,
      `Ordenado por: ${ex.ordenado_por || 'Dr. Carlos Mendoza'}`,
      `Paciente: ${ex.paciente}`,
      `Propietario: ${ex.tutor}`,
      `DNI Propietario: ${this.getTutorDni(ex)}`,
      `Teléfono: ${this.getTutorTelefono(ex)}`,
      `Fecha de solicitud: ${ex.fecha_solicitud}`,
      `Fecha de entrega: ${ex.fecha_resultado || 'Pendiente'}`,
      `----------------------------------------`,
      `Observaciones / Resultado:`,
      `${ex.resultado || 'Sin observaciones registradas.'}`
    ].join('\n');

    const blob = new Blob([contenido], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Resultado_${ex.paciente}_${ex.id_examen}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    this.onNotificar.emit(`Descargando reporte de ${ex.paciente}`);
  }

  enviarPorWhatsApp(ex: ExamenLaboratorioHCE): void {
    this.menuOpcionesId = null;
    const rawTel = this.getTutorTelefono(ex);
    const digitos = rawTel.replace(/\D/g, '');
    if (!digitos) {
      this.onNotificar.emit(`No hay teléfono registrado para ${ex.tutor}`);
      return;
    }

    const numero = digitos.length === 9 ? `51${digitos}` : digitos;
    const dni = this.getTutorDni(ex);
    const lineas = [
      `Hola ${ex.tutor}, le compartimos el resultado de laboratorio de *${ex.paciente}* (AI Pets):`,
      ``,
      `*Examen:* ${ex.tipo_examen} (${ex.categoria})`,
      `*Propietario:* ${ex.tutor} (DNI: ${dni})`,
      `*Ordenado por:* ${ex.ordenado_por || 'Dr. Carlos Mendoza'}`,
      `*Fecha de entrega:* ${ex.fecha_resultado || ex.fecha_solicitud}`,
      `*Resultado / Observaciones:* ${ex.resultado || 'Adjunto en historial clínico.'}`,
      ex.archivo_nombre ? `*Archivo adjunto:* ${ex.archivo_nombre}` : ''
    ].filter(Boolean);

    const url = `https://wa.me/${numero}?text=${encodeURIComponent(lineas.join('\n'))}`;
    window.open(url, '_blank', 'noopener,noreferrer');
    this.onNotificar.emit(`Abriendo WhatsApp para ${ex.tutor} (${rawTel})`);
  }

  // ==========================================
  // CRUD PRESUPUESTOS (CIRUGÍA, INTERNAMIENTO Y PROCEDIMIENTOS)
  // ==========================================
  private fechaMasDiasIso(dias: number): string {
    const d = new Date(Date.now() + dias * 86400000);
    return d.toISOString().slice(0, 10);
  }

  getTutorDniPresupuesto(p: PresupuestoCirugia): string {
    const pac = (p.paciente || '').toLowerCase();
    const tut = (p.tutor || '').toLowerCase();
    const m = this.counterState.mascotas.find(
      x => x.nombre.toLowerCase() === pac || x.tutorNombre.toLowerCase() === tut
    );
    if (m?.tutorDni) return m.tutorDni;
    const c = this.counterState.clientes.find(
      x => `${x.nombres} ${x.apellidos}`.trim().toLowerCase() === tut
    );
    return c?.nroDoc || '—';
  }

  getTutorTelefonoPresupuesto(p: PresupuestoCirugia): string {
    if (p.telefonos && p.telefonos.replace(/\D/g, '').length > 0) return p.telefonos;
    const pac = (p.paciente || '').toLowerCase();
    const tut = (p.tutor || '').toLowerCase();
    const m = this.counterState.mascotas.find(
      x => x.nombre.toLowerCase() === pac || x.tutorNombre.toLowerCase() === tut
    );
    if (m?.tutorTelefono) return m.tutorTelefono;
    const c = this.counterState.clientes.find(
      x => `${x.nombres} ${x.apellidos}`.trim().toLowerCase() === tut
    );
    return c?.telefono || '—';
  }

  get presupuestosFiltrados(): PresupuestoCirugia[] {
    const q = this.presupuestoSearchQuery.toLowerCase().trim();
    return this.counterState.presupuestos.filter(p => {
      const proc = (p.procedimiento || p.cirugia || '').toLowerCase();
      const matchEst = this.presupuestoFiltroEstado === 'TODOS' || p.estado === this.presupuestoFiltroEstado;
      const matchTipo =
        this.presupuestoFiltroTipo === 'TODOS' ||
        (this.presupuestoFiltroTipo === 'CIRUGIA' && proc.includes('cirug')) ||
        (this.presupuestoFiltroTipo === 'INTERNAMIENTO' && (proc.includes('intern') || proc.includes('hospit') || proc.includes('uci'))) ||
        (this.presupuestoFiltroTipo === 'OTROS' && !proc.includes('cirug') && !proc.includes('intern') && !proc.includes('hospit') && !proc.includes('uci'));
      const matchQ =
        !q ||
        p.paciente.toLowerCase().includes(q) ||
        p.tutor.toLowerCase().includes(q) ||
        proc.includes(q) ||
        this.getTutorDniPresupuesto(p).toLowerCase().includes(q) ||
        this.getTutorTelefonoPresupuesto(p).toLowerCase().includes(q) ||
        String(p.id).includes(q);
      return matchEst && matchTipo && matchQ;
    });
  }

  get pacientesFiltradosPresupuesto() {
    const q = this.busquedaPacientePresupuesto.toLowerCase().trim();
    if (!q) return this.counterState.mascotas;
    return this.counterState.mascotas.filter(m =>
      m.nombre.toLowerCase().includes(q) ||
      m.tutorNombre.toLowerCase().includes(q) ||
      (m.tutorDni || '').toLowerCase().includes(q) ||
      (m.tutorTelefono || '').toLowerCase().includes(q)
    );
  }

  get conceptosPresupuestoFiltrados(): { concepto: string; categoria: string; precio: number }[] {
    const extras = (this.counterState.serviciosDisponiblesCita || []).map(s => ({
      concepto: (s.nombre || '').toUpperCase(),
      categoria: s.area || 'Servicio',
      precio: Number(s.precio) || 0
    }));
    const mapa = new Map<string, { concepto: string; categoria: string; precio: number }>();
    for (const item of [...this.catalogoConceptosPresupuesto, ...extras]) {
      if (item.concepto && !mapa.has(item.concepto)) {
        mapa.set(item.concepto, item);
      }
    }
    const todos = Array.from(mapa.values());
    const q = this.busquedaConceptoPresupuesto.toLowerCase().trim();
    if (!q) return todos;
    return todos.filter(c => c.concepto.toLowerCase().includes(q) || c.categoria.toLowerCase().includes(q));
  }

  seleccionarPacientePresupuesto(m: any): void {
    this.presupuestoForm.paciente = m.nombre || '';
    this.presupuestoForm.tutor = m.tutorNombre || '';
    this.presupuestoForm.tutorDni = m.tutorDni || '';
    const cliMatch = this.counterState.clientes.find(
      c => `${c.nombres} ${c.apellidos}`.trim().toLowerCase() === (m.tutorNombre || '').toLowerCase() ||
           (m.tutorDni && c.nroDoc === m.tutorDni)
    );
    this.presupuestoForm.telefonos = m.tutorTelefono || cliMatch?.telefono || '';
    this.presupuestoForm.especie = m.especie || 'Perro';
    this.presupuestoForm.pesoKg = Number(m.pesoKg) || 0;
    this.busquedaPacientePresupuesto = m.tutorDni ? `${m.nombre} (${m.tutorNombre} - DNI: ${m.tutorDni})` : `${m.nombre} (${m.tutorNombre})`;
    this.showPacientesPresupuestoDropdown = false;
  }

  seleccionarCategoriaTipoPresupuesto(tipo: string): void {
    this.presupuestoForm.categoriaTipo = tipo;
    if (!this.presupuestoForm.procedimiento.trim() || ['Cirugía', 'Internamiento', 'Cirugía + Internamiento', 'Procedimiento / Otros'].includes(this.presupuestoForm.procedimiento.trim())) {
      this.presupuestoForm.procedimiento = tipo;
    }
  }

  agregarConceptoPresupuesto(item: { concepto: string; precio: number }): void {
    this.presupuestoForm.items.push({
      concepto: item.concepto,
      cantidad: 1,
      valorUnitario: Number(item.precio) || 0,
      descuento: 0
    });
    this.busquedaConceptoPresupuesto = '';
    this.showConceptosPresupuestoDropdown = false;
  }

  agregarConceptoManualPresupuesto(): void {
    const nombre = this.busquedaConceptoPresupuesto.trim().toUpperCase();
    this.presupuestoForm.items.push({
      concepto: nombre,
      cantidad: 1,
      valorUnitario: 0,
      descuento: 0
    });
    this.busquedaConceptoPresupuesto = '';
    this.showConceptosPresupuestoDropdown = false;
  }

  quitarConceptoPresupuesto(idx: number): void {
    this.presupuestoForm.items.splice(idx, 1);
  }

  getItemSubtotalPresupuesto(it: { cantidad: number; valorUnitario: number; descuento: number }): number {
    const cant = Math.max(1, Number(it.cantidad) || 1);
    const unit = Math.max(0, Number(it.valorUnitario) || 0);
    const desc = Math.max(0, Number(it.descuento) || 0);
    return +Math.max(0, unit * cant - desc).toFixed(2);
  }

  get presupuestoSubtotal(): number {
    return +this.presupuestoForm.items
      .reduce((acc, it) => acc + this.getItemSubtotalPresupuesto(it), 0)
      .toFixed(2);
  }

  get presupuestoTotalFinal(): number {
    return +Math.max(0, this.presupuestoSubtotal - (Number(this.presupuestoForm.descuentoGlobal) || 0)).toFixed(2);
  }

  toggleMenuPresupuesto(id: number, e: Event): void {
    e.stopPropagation();
    this.menuPresupuestoId = this.menuPresupuestoId === id ? null : id;
  }

  abrirModalNuevoPresupuesto(): void {
    this.modoModalPresupuesto = 'nuevo';
    this.presupuestoSeleccionado = null;
    this.busquedaPacientePresupuesto = '';
    this.showPacientesPresupuestoDropdown = false;
    this.busquedaConceptoPresupuesto = '';
    this.showConceptosPresupuestoDropdown = false;
    this.presupuestoForm = {
      id: 0,
      paciente: '',
      tutor: '',
      tutorDni: '',
      telefonos: '',
      especie: 'Perro',
      pesoKg: 0,
      categoriaTipo: 'Cirugía',
      procedimiento: 'Cirugía',
      veterinario: 'Dr. Carlos Mendoza',
      fecha: this.hoyIso(),
      validoHasta: this.fechaMasDiasIso(7),
      estado: 'EMITIDO',
      descuentoGlobal: 0,
      observaciones: 'Se solicita ayuno de 8 horas previas en caso de procedimiento con anestesia general.',
      terminosCondiciones: 'Validez del presupuesto: 7 días calendario. Cualquier procedimiento o día adicional de internamiento será informado previamente al tutor.',
      items: []
    };
    this.showModalPresupuesto = true;
  }

  abrirModalDetallePresupuesto(p: PresupuestoCirugia, editar = false): void {
    this.menuPresupuestoId = null;
    this.presupuestoSeleccionado = p;
    this.modoModalPresupuesto = editar ? 'editar' : 'ver';
    this.busquedaPacientePresupuesto = p.paciente ? `${p.paciente} (${p.tutor})` : '';
    this.showPacientesPresupuestoDropdown = false;
    this.busquedaConceptoPresupuesto = '';
    this.showConceptosPresupuestoDropdown = false;

    const rawItems = (p.items && p.items.length > 0 ? p.items : (p.rubros || [])).map((it: any) => ({
      concepto: it.concepto || 'Concepto médico',
      cantidad: Number(it.cantidad) || 1,
      valorUnitario: Number(it.valorUnitario ?? it.costo ?? 0) || 0,
      descuento: Number(it.descuento) || 0
    }));

    const procLower = (p.procedimiento || p.cirugia || '').toLowerCase();
    const catDetectada = procLower.includes('cirug') && procLower.includes('intern')
      ? 'Cirugía + Internamiento'
      : procLower.includes('intern') || procLower.includes('hospit')
        ? 'Internamiento'
        : procLower.includes('cirug')
          ? 'Cirugía'
          : 'Procedimiento / Otros';

    this.presupuestoForm = {
      id: p.id,
      paciente: p.paciente,
      tutor: p.tutor,
      tutorDni: this.getTutorDniPresupuesto(p) === '—' ? '' : this.getTutorDniPresupuesto(p),
      telefonos: this.getTutorTelefonoPresupuesto(p) === '—' ? '' : this.getTutorTelefonoPresupuesto(p),
      especie: p.especie || 'Perro',
      pesoKg: Number(p.pesoKg) || 0,
      categoriaTipo: catDetectada,
      procedimiento: p.procedimiento || p.cirugia || catDetectada,
      veterinario: p.veterinario || 'Dr. Carlos Mendoza',
      fecha: p.fecha || this.hoyIso(),
      validoHasta: p.validoHasta || this.fechaMasDiasIso(7),
      estado: (p.estado === 'ACEPTADO' || p.estado === 'RECHAZADO' || p.estado === 'EMITIDO') ? p.estado : 'EMITIDO',
      descuentoGlobal: Number(p.descuentoGlobal) || 0,
      observaciones: p.observaciones || '',
      terminosCondiciones: p.terminosCondiciones || 'Validez del presupuesto: 7 días calendario.',
      items: rawItems
    };
    this.showModalPresupuesto = true;
  }

  private construirObjetoPresupuesto(): PresupuestoCirugia {
    const itemsFormateados: PresupuestoItem[] = this.presupuestoForm.items
      .filter(it => (it.concepto || '').trim().length > 0)
      .map(it => {
        const cant = Math.max(1, Number(it.cantidad) || 1);
        const unit = Math.max(0, Number(it.valorUnitario) || 0);
        const desc = Math.max(0, Number(it.descuento) || 0);
        const sub = +Math.max(0, unit * cant - desc).toFixed(2);
        return {
          concepto: it.concepto.trim().toUpperCase(),
          cantidad: cant,
          valorUnitario: unit,
          descuento: desc,
          subtotal: sub,
          costo: sub
        };
      });

    return {
      id: this.presupuestoForm.id || Date.now(),
      paciente: this.presupuestoForm.paciente.trim(),
      tutor: this.presupuestoForm.tutor.trim() || 'Tutor',
      telefonos: this.presupuestoForm.telefonos.trim() || undefined,
      especie: this.presupuestoForm.especie,
      pesoKg: this.presupuestoForm.pesoKg || undefined,
      procedimiento: (this.presupuestoForm.procedimiento || this.presupuestoForm.categoriaTipo || 'Presupuesto Médico').trim(),
      veterinario: this.presupuestoForm.veterinario.trim() || 'Dr. Carlos Mendoza',
      fecha: this.presupuestoForm.fecha || this.hoyIso(),
      validoHasta: this.presupuestoForm.validoHasta || this.fechaMasDiasIso(7),
      total: this.presupuestoTotalFinal,
      descuentoGlobal: Number(this.presupuestoForm.descuentoGlobal) || 0,
      estado: this.presupuestoForm.estado || 'EMITIDO',
      observaciones: this.presupuestoForm.observaciones.trim(),
      terminosCondiciones: this.presupuestoForm.terminosCondiciones.trim(),
      items: itemsFormateados,
      rubros: itemsFormateados.map(it => ({ concepto: it.concepto, costo: it.costo }))
    };
  }

  guardarPresupuestoModal(cerrarAlGuardar = true): PresupuestoCirugia | null {
    if (!this.presupuestoForm.paciente.trim() && this.busquedaPacientePresupuesto.trim()) {
      const q = this.busquedaPacientePresupuesto.trim().toLowerCase();
      const match = this.counterState.mascotas.find(
        m => m.nombre.toLowerCase() === q || (m.tutorDni || '').toLowerCase() === q
      );
      if (match) {
        this.seleccionarPacientePresupuesto(match);
      } else {
        this.presupuestoForm.paciente = this.busquedaPacientePresupuesto.trim();
        this.presupuestoForm.tutor = this.presupuestoForm.tutor || 'Tutor';
      }
    }

    if (!this.presupuestoForm.paciente.trim()) {
      this.onNotificar.emit('Selecciona o ingresa un paciente para el presupuesto');
      return null;
    }

    const itemsValidos = this.presupuestoForm.items.filter(i => (i.concepto || '').trim().length > 0);
    if (itemsValidos.length === 0) {
      this.onNotificar.emit('Agrega al menos un concepto (cirugía, internamiento, examen o insumo) al presupuesto');
      return null;
    }

    const obj = this.construirObjetoPresupuesto();

    if (this.modoModalPresupuesto === 'nuevo') {
      this.counterState.presupuestos.unshift(obj);
      this.counterState.syncGuardarPresupuesto(obj);
      this.presupuestoSeleccionado = obj;
      if (cerrarAlGuardar) {
        this.showModalPresupuesto = false;
      }
      this.onNotificar.emit(`Presupuesto registrado para ${obj.paciente} (S/ ${obj.total.toFixed(2)})`);
      return obj;
    }

    if (this.modoModalPresupuesto === 'editar' && this.presupuestoSeleccionado) {
      obj.id = this.presupuestoSeleccionado.id;
      Object.assign(this.presupuestoSeleccionado, obj);
      this.counterState.syncActualizarPresupuesto(this.presupuestoSeleccionado);
      if (cerrarAlGuardar) {
        this.showModalPresupuesto = false;
      }
      this.onNotificar.emit(`Presupuesto #${obj.id} actualizado`);
      return this.presupuestoSeleccionado;
    }

    return this.presupuestoSeleccionado || obj;
  }

  cambiarEstadoPresupuesto(p: PresupuestoCirugia, estado: 'EMITIDO' | 'ACEPTADO' | 'RECHAZADO'): void {
    this.menuPresupuestoId = null;
    p.estado = estado;
    this.counterState.syncEstadoPresupuesto(p.id, estado);
    this.onNotificar.emit(`Presupuesto #${p.id} marcado como ${estado}`);
  }

  confirmarEliminarPresupuesto(p: PresupuestoCirugia): void {
    this.menuPresupuestoId = null;
    this.presupuestoAEliminar = p;
  }

  eliminarPresupuestoConfirmado(): void {
    if (!this.presupuestoAEliminar) return;
    const target = this.presupuestoAEliminar;
    this.counterState.presupuestos = this.counterState.presupuestos.filter(p => p.id !== target.id);
    this.counterState.syncEliminarPresupuesto(target.id);
    this.presupuestoAEliminar = null;
    this.onNotificar.emit(`Presupuesto #${target.id} eliminado`);
  }

  private normalizePdfText(str: string): string {
    return (str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^\x20-\x7E]/g, ' ')
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)');
  }

  private wrapLines(text: string, maxChars: number): string[] {
    const clean = (text || '').trim();
    if (!clean) return [];
    const words = clean.split(/\s+/);
    const lines: string[] = [];
    let current = '';
    for (const w of words) {
      if ((current + ' ' + w).trim().length <= maxChars) {
        current = (current + ' ' + w).trim();
      } else {
        if (current) lines.push(current);
        current = w.slice(0, maxChars);
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  generarPdfPresupuestoBlob(p: PresupuestoCirugia): Blob {
    const items = (p.items && p.items.length > 0 ? p.items : (p.rubros || []).map(r => ({
      concepto: r.concepto,
      cantidad: 1,
      valorUnitario: r.costo,
      descuento: 0,
      subtotal: r.costo,
      costo: r.costo
    })));
    const dni = this.getTutorDniPresupuesto(p);
    const tel = this.getTutorTelefonoPresupuesto(p);
    const cmds: string[] = [];

    const drawText = (x: number, y: number, size: number, bold: boolean, txt: string, rgb = '0.07 0.11 0.18') => {
      cmds.push(`BT /${bold ? 'F2' : 'F1'} ${size} Tf ${rgb} rg 1 0 0 1 ${x} ${y} Tm (${this.normalizePdfText(txt)}) Tj ET`);
    };

    // Header bar
    cmds.push('0.06 0.62 0.85 rg 40 755 515 52 re f');
    drawText(55, 785, 16, true, 'AI PETS - CENTRO VETERINARIO', '1 1 1');
    drawText(55, 767, 10, false, `PRESUPUESTO MEDICO #${p.id}  |  ${p.procedimiento || 'COTIZACION'}`, '0.92 0.98 1');

    // Patient & Client info box
    cmds.push('0.96 0.98 0.99 rg 40 658 515 84 re f');
    cmds.push('0.85 0.89 0.93 RG 0.8 w 40 658 515 84 re S');
    drawText(52, 724, 9, true, `PACIENTE: ${(p.paciente || '-').toUpperCase()}`);
    drawText(310, 724, 9, true, `FECHA EMISION: ${p.fecha || this.hoyIso()}`);
    drawText(52, 707, 9, false, `PROPIETARIO: ${p.tutor || '-'}`);
    drawText(310, 707, 9, false, `VALIDO HASTA: ${p.validoHasta || '-'}`);
    drawText(52, 690, 9, false, `DNI: ${dni}   |   TEL: ${tel}`);
    drawText(310, 690, 9, false, `MEDICO: ${p.veterinario || 'Dr. Carlos Mendoza'}`);
    drawText(52, 673, 9, true, `MOTIVO / PROCEDIMIENTO: ${p.procedimiento || 'Cirugia / Internamiento'}`);

    // Table header
    let y = 632;
    cmds.push('0.94 0.96 0.98 rg 40 624 515 22 re f');
    drawText(48, y, 9, true, 'CONCEPTO');
    drawText(325, y, 9, true, 'CANT.');
    drawText(385, y, 9, true, 'P. UNIT');
    drawText(445, y, 9, true, 'DESC.');
    drawText(500, y, 9, true, 'SUBTOTAL');
    y -= 22;

    for (const it of items) {
      if (y < 140) break;
      const cant = Math.max(1, Number((it as any).cantidad) || 1);
      const unit = Number((it as any).valorUnitario ?? it.costo ?? 0) || 0;
      const desc = Number((it as any).descuento) || 0;
      const sub = Number((it as any).subtotal ?? it.costo ?? Math.max(0, unit * cant - desc)) || 0;
      const lines = this.wrapLines(it.concepto || 'Concepto', 44);
      drawText(48, y, 9, true, lines[0] || 'Concepto');
      drawText(332, y, 9, false, String(cant));
      drawText(385, y, 9, false, `S/ ${unit.toFixed(2)}`);
      drawText(445, y, 9, false, `S/ ${desc.toFixed(2)}`);
      drawText(498, y, 9, true, `S/ ${sub.toFixed(2)}`);
      if (lines.length > 1) {
        y -= 12;
        drawText(48, y, 8, false, lines.slice(1).join(' '));
      }
      y -= 8;
      cmds.push(`0.90 0.92 0.95 RG 0.5 w 40 ${y} m 555 ${y} l S`);
      y -= 14;
    }

    // Total box
    y = Math.max(y - 6, 120);
    cmds.push(`0.06 0.62 0.85 rg 355 ${y - 26} 200 32 re f`);
    drawText(368, y - 14, 11, true, `TOTAL PRESUPUESTO: S/ ${Number(p.total || 0).toFixed(2)}`, '1 1 1');

    // Observaciones & Terminos
    let obsY = y - 50;
    if (p.observaciones && obsY > 75) {
      drawText(42, obsY, 9, true, 'OBSERVACIONES:');
      obsY -= 13;
      for (const l of this.wrapLines(p.observaciones, 85).slice(0, 3)) {
        drawText(42, obsY, 8.5, false, l);
        obsY -= 11;
      }
    }
    if (p.terminosCondiciones && obsY > 55) {
      obsY -= 4;
      drawText(42, obsY, 9, true, 'TERMINOS Y CONDICIONES:');
      obsY -= 13;
      for (const l of this.wrapLines(p.terminosCondiciones, 85).slice(0, 3)) {
        drawText(42, obsY, 8.5, false, l);
        obsY -= 11;
      }
    }
    drawText(42, 36, 8, false, 'Documento emitido por AI Pets - Presupuesto informativo sujeto a evolucion clinica del paciente.', '0.45 0.50 0.58');

    const streamStr = cmds.join('\n');
    const enc = new TextEncoder();
    const parts: string[] = [];
    const offsets: number[] = [0];
    let byteLen = 0;
    const pushRaw = (s: string) => {
      parts.push(s);
      byteLen += enc.encode(s).length;
    };
    const pushObj = (id: number, body: string) => {
      offsets[id] = byteLen;
      pushRaw(`${id} 0 obj\n${body}\nendobj\n`);
    };

    pushRaw('%PDF-1.4\n');
    pushObj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    pushObj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
    pushObj(3, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>');
    pushObj(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
    pushObj(5, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');
    const streamBytesLen = enc.encode(streamStr).length;
    pushObj(6, `<< /Length ${streamBytesLen} >>\nstream\n${streamStr}\nendstream`);

    const xrefOffset = byteLen;
    pushRaw(`xref\n0 7\n0000000000 65535 f \n`);
    for (let i = 1; i <= 6; i++) {
      pushRaw(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
    }
    pushRaw(`trailer\n<< /Size 7 /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`);

    return new Blob([parts.join('')], { type: 'application/pdf' });
  }

  descargarPdfPresupuesto(p?: PresupuestoCirugia | null): void {
    this.menuPresupuestoId = null;
    const target = p || (this.modoModalPresupuesto !== 'ver' ? this.construirObjetoPresupuesto() : this.presupuestoSeleccionado);
    if (!target) return;
    const blob = this.generarPdfPresupuestoBlob(target);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const safePac = (target.paciente || 'Paciente').replace(/\s+/g, '_');
    a.download = `Presupuesto_${safePac}_${target.id}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
    this.onNotificar.emit(`PDF descargado: ${a.download}`);
  }

  enviarPresupuestoPorWhatsApp(p?: PresupuestoCirugia | null, desdeModal = false): void {
    this.menuPresupuestoId = null;
    let target = p || null;
    if (desdeModal) {
      if (this.modoModalPresupuesto === 'nuevo' || this.modoModalPresupuesto === 'editar') {
        target = this.guardarPresupuestoModal(false);
        if (!target) return;
      } else {
        target = this.presupuestoSeleccionado;
      }
    }
    if (!target) return;

    const rawTel = (this.presupuestoForm.telefonos && desdeModal)
      ? this.presupuestoForm.telefonos
      : this.getTutorTelefonoPresupuesto(target);
    const digitos = (rawTel || '').replace(/\D/g, '');
    if (!digitos) {
      this.onNotificar.emit(`Ingresa o registra el número de teléfono de ${target.tutor} para enviar por WhatsApp`);
      return;
    }

    // 1. Generar y descargar automáticamente el PDF del presupuesto para adjuntarlo directo en el chat
    const blob = this.generarPdfPresupuestoBlob(target);
    const safePac = (target.paciente || 'Paciente').replace(/\s+/g, '_');
    const fileName = `Presupuesto_${safePac}_${target.id}.pdf`;
    const pdfUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = pdfUrl;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(pdfUrl);

    // 2. Abrir chat directo de WhatsApp al número del cliente con el detalle del presupuesto
    const numero = digitos.length === 9 ? `51${digitos}` : digitos;
    const items = (target.items && target.items.length > 0 ? target.items : (target.rubros || []));
    const detalleLineas = items.map(it => {
      const cant = Number((it as any).cantidad) || 1;
      const sub = Number((it as any).subtotal ?? it.costo ?? 0) || 0;
      return `• ${it.concepto}${cant > 1 ? ` (x${cant})` : ''}: S/ ${sub.toFixed(2)}`;
    });

    const mensaje = [
      `Hola *${target.tutor}*, le enviamos el presupuesto veterinario de *${target.paciente}* (AI Pets):`,
      ``,
      `*Presupuesto:* #${target.id}`,
      `*Motivo / Procedimiento:* ${target.procedimiento || 'Cirugía / Internamiento'}`,
      `*Médico:* ${target.veterinario || 'Dr. Carlos Mendoza'}`,
      `*Válido hasta:* ${target.validoHasta || '-'}`,
      ``,
      `*Detalle de costos:*`,
      ...detalleLineas,
      ``,
      `*TOTAL ESTIMADO: S/ ${Number(target.total || 0).toFixed(2)}*`,
      target.observaciones ? `\n*Indicaciones:* ${target.observaciones}` : '',
      `\n_(Adjuntamos el archivo PDF: ${fileName})_`
    ].filter(Boolean).join('\n');

    const waUrl = `https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
    this.onNotificar.emit(`PDF descargado (${fileName}) y abriendo WhatsApp de ${target.tutor} (${rawTel})`);
  }

  // ==========================================
  // CRUD INSTITUCIONES (PLANTILLA ESTILO CLIENTES)
  // ==========================================
  get institucionesFiltradas(): InstitucionReferencia[] {
    const q = this.instSearchQuery.toLowerCase().trim();
    return this.counterState.institucionesReferencia.filter(inst => {
      const matchTipo = this.instFiltroTipo === 'TODOS' || inst.tipo === this.instFiltroTipo;
      const matchEstado =
        this.instFiltroEstado === 'TODOS' ||
        (this.instFiltroEstado === 'ACTIVO' && inst.activo) ||
        (this.instFiltroEstado === 'INACTIVO' && !inst.activo);
      const matchQ =
        !q ||
        inst.nombre.toLowerCase().includes(q) ||
        (inst.ruc || '').toLowerCase().includes(q) ||
        (inst.contacto || '').toLowerCase().includes(q) ||
        (inst.distrito || '').toLowerCase().includes(q) ||
        inst.tipo.toLowerCase().includes(q);
      return matchTipo && matchEstado && matchQ;
    });
  }

  get pagedInstituciones(): InstitucionReferencia[] {
    const start = (this.instCurrentPage - 1) * this.instPageSize;
    return this.institucionesFiltradas.slice(start, start + this.instPageSize);
  }

  get instTotalPages(): number {
    return Math.ceil(this.institucionesFiltradas.length / this.instPageSize) || 1;
  }

  setInstPage(page: number): void {
    if (page >= 1 && page <= this.instTotalPages) {
      this.instCurrentPage = page;
    }
  }

  toggleInstFilaMenu(id: number, e: Event): void {
    e.stopPropagation();
    this.instFilaMenuId = this.instFilaMenuId === id ? null : id;
  }

  limpiarFiltrosInstitucion(): void {
    this.instSearchQuery = '';
    this.instFiltroTipo = 'TODOS';
    this.instFiltroEstado = 'TODOS';
    this.instCurrentPage = 1;
  }

  abrirModalNuevaInstitucion(): void {
    this.isEditingInstitucion = false;
    this.modoModalInstitucion = 'nuevo';
    this.instFilaMenuId = null;
    this.institucionForm = {
      id_institucion: Date.now(),
      nombre: '',
      tipo: 'LABORATORIO',
      ruc: '',
      direccion: '',
      distrito: '',
      telefono: '',
      email: '',
      contacto: '',
      servicios_convenio: '',
      activo: true
    };
    this.showModalInstitucion = true;
  }

  abrirVerInstitucion(inst: InstitucionReferencia): void {
    this.isEditingInstitucion = false;
    this.modoModalInstitucion = 'ver';
    this.instFilaMenuId = null;
    this.institucionForm = { ...inst };
    this.showModalInstitucion = true;
  }

  abrirEditarInstitucion(inst: InstitucionReferencia): void {
    this.isEditingInstitucion = true;
    this.modoModalInstitucion = 'editar';
    this.instFilaMenuId = null;
    this.institucionForm = { ...inst };
    this.showModalInstitucion = true;
  }

  guardarInstitucion(): void {
    if (!this.institucionForm.nombre.trim()) {
      this.onNotificar.emit('Ingresa el nombre de la institución o laboratorio');
      return;
    }
    if (this.isEditingInstitucion) {
      const idx = this.counterState.institucionesReferencia.findIndex(
        i => i.id_institucion === this.institucionForm.id_institucion
      );
      if (idx >= 0) {
        this.counterState.institucionesReferencia[idx] = { ...this.institucionForm };
        this.counterState.syncActualizarInstitucion(this.counterState.institucionesReferencia[idx]);
      }
      this.onNotificar.emit(`Institución "${this.institucionForm.nombre}" actualizada`);
    } else {
      const nextId = this.counterState.institucionesReferencia.reduce(
        (acc, i) => Math.max(acc, i.id_institucion), 0
      ) + 1;
      const nuevaInst = {
        ...this.institucionForm,
        id_institucion: nextId
      };
      this.counterState.institucionesReferencia.unshift(nuevaInst);
      this.counterState.syncGuardarInstitucion(nuevaInst);
      this.onNotificar.emit(`Institución "${this.institucionForm.nombre}" agregada a la lista`);
    }
    this.showModalInstitucion = false;
  }

  confirmarEliminarInstitucion(inst: InstitucionReferencia): void {
    this.instFilaMenuId = null;
    this.institucionToDelete = inst;
    this.showDeleteInstitucionModal = true;
  }

  eliminarInstitucionConfirmado(): void {
    if (!this.institucionToDelete) return;
    const nombre = this.institucionToDelete.nombre;
    const idEliminar = this.institucionToDelete.id_institucion;
    this.counterState.institucionesReferencia = this.counterState.institucionesReferencia.filter(
      i => i.id_institucion !== idEliminar
    );
    this.counterState.syncEliminarInstitucion(idEliminar);
    this.showDeleteInstitucionModal = false;
    this.institucionToDelete = null;
    this.onNotificar.emit(`Institución "${nombre}" eliminada`);
  }

  getTipoInstitucionLabel(tipo: InstitucionReferencia['tipo']): string {
    const labels: Record<InstitucionReferencia['tipo'], string> = {
      LABORATORIO: 'Laboratorio',
      CENTRO_IMAGENES: 'Centro de Imágenes',
      HOSPITAL_24H: 'Hospital 24h',
      CLINICA_ESPECIALIZADA: 'Clínica Especializada'
    };
    return labels[tipo] || tipo;
  }
}
