import { Component, Input, Output, EventEmitter, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CounterStateService } from '../../../../services/counter-state.service';
import { ExamenLaboratorioHCE, InstitucionReferencia } from '../../../../models/counter-panel.models';

@Component({
  selector: 'app-panel-medico-laboratorio',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './panel-medico-laboratorio.html'
})
export class PanelMedicoLaboratorioComponent {
  @Input() subTab: 'ordenes' | 'resultados' | 'instituciones' = 'ordenes';
  @Output() onNotificar = new EventEmitter<string>();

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
    this.instFilaMenuId = null;
    this.showExamenesDropdown = false;
    this.showPacientesDropdown = false;
    this.showDiagnosticosDropdown = false;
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
    this.onNotificar.emit(`Módulo de ${this.subTab === 'ordenes' ? 'órdenes' : 'resultados'} actualizado.`);
  }

  exportar(tipo: string): void {
    this.showExportarLabDropdown = false;
    this.onNotificar.emit(`Exportando ${this.subTab === 'ordenes' ? 'órdenes' : 'resultados'} en formato ${tipo}...`);
  }

  abrirOpciones(opcion: string): void {
    this.showOpcionesLabDropdown = false;
    if (opcion === 'columnas') {
      this.onNotificar.emit('Personalización de columnas activada.');
    } else if (opcion === 'papelera') {
      this.onNotificar.emit(`Navegando a la papelera de ${this.subTab === 'ordenes' ? 'órdenes' : 'resultados'}.`);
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
