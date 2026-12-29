import { Component, Input, Output, EventEmitter, OnInit, OnChanges, SimpleChanges, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CounterStateService } from '../../../../services/counter-state.service';
import { ExportContableService } from '../../../../services/export-contable.service';
import { MascotaRegistro, ClienteTutor } from '../../../../models/counter-panel.models';
import { PanelMascotaDetalleComponent } from '../panel-mascota-detalle/panel-mascota-detalle';

@Component({
  selector: 'app-panel-mascotas',
  standalone: true,
  imports: [CommonModule, FormsModule, PanelMascotaDetalleComponent],
  templateUrl: './panel-mascotas.html'
})
export class PanelMascotasComponent implements OnInit, OnChanges {
  readonly Math = Math;
  private exportContable = inject(ExportContableService);
  vistaCompactaMascotas = false;
  @Input() modoGrooming = false;
  @Input() modoMedico = false;
  @Input() modoHistoriasDia = false;
  @Input() mascotaDirectaNombre: string | null = null;
  @Input() abrirTabDirecto: 'informacion' | 'historia' | null = null;
  @Output() onVerCliente = new EventEmitter<string>();
  @Output() onVolverCitasHoy = new EventEmitter<void>();
  @Output() onNotificar = new EventEmitter<string>();

  detalleTabInicial: 'informacion' | 'historia' = 'informacion';

  // ==========================================
  // FILTROS Y ESTADO DE TABLA (VETPRAXIS)
  // ==========================================
  mascotasSearchQuery = '';
  filtroEspecie: 'TODAS' | 'CANINO' | 'FELINO' | 'OTRO' = 'TODAS';
  filtroGenero: 'TODOS' | 'Hembra' | 'Macho' = 'TODOS';
  filtroEstado: 'TODOS' | 'Activo' | 'Inactivo' = 'TODOS';
  agruparPor: 'NINGUNO' | 'FECHA_MES' | 'FECHA_DIA' | 'ESPECIE' | 'GENERO' | 'ESTADO' = 'NINGUNO';

  // Dropdowns de barra de herramientas superior
  showFiltrosDropdown = false;
  showAgruparDropdown = false;
  showExportarDropdown = false;
  showOpcionesDropdown = false;

  // Dropdown de fila (... ▾)
  menuOpcionesMascotaId: number | null = null;

  // Modales de información / HC
  showInfoModal = false;
  showHCModal = false;
  mascotaSeleccionada: MascotaRegistro | null = null;

  // Paginación
  mascotasCurrentPage = 1;
  mascotasPageSize = 10;

  // Modal Nueva / Editar Mascota
  showModalMascota = false;
  isEditingMascota = false;
  modalTab: 'datos' | 'configuracion' | 'grooming' = 'datos';

  // Formulario de mascota
  clienteSearchText = '';
  showClientSuggestions = false;
  razaSearchText = '';
  showRazaDropdown = false;

  razasCaninas: string[] = [
    'AKITA AMERICANO', 'ALASKAN MALAMUTE', 'AMERICAN BULLY', 'BEAGLE',
    'BORDER COLLIE', 'BOXER', 'BULLDOG FRANCÉS', 'BULLDOG INGLÉS',
    'CANICHE / POODLE', 'CHIHUAHUA', 'COCKER SPANIEL', 'CRUCE CANINO MEDIANO',
    'CRUCE CANINO GRANDE', 'CRUZADO / MESTIZO', 'DACHSHUND / TECKEL',
    'DÁLMATA', 'DOBERMAN', 'GOLDEN RETRIEVER', 'LABRADOR RETRIEVER',
    'MALTÉS', 'PASTOR ALEMÁN', 'PASTOR BELGA MALINOIS', 'PITBULL',
    'POMERANIA / SPITZ', 'PUG', 'ROTTWEILER', 'SCHNAUZER CHICO',
    'SCHNAUZER MEDIANO', 'SHIH TZU', 'SIBERIAN HUSKY', 'YORKSHIRE TERRIER'
  ];

  razasFelinas: string[] = [
    'COMÚN EUROPEO / MESTIZO', 'SIAMÉS', 'PERSA', 'BENGALÍ',
    'MAINE COON', 'BRITISH SHORTHAIR', 'RAGDOLL', 'ANGORA TURCO',
    'ESFINGE / SPHYNX', 'AZUL RUSO', 'HIMALAYO'
  ];

  mascotaForm: MascotaRegistro = {
    id: 0,
    nroHistoria: '4052',
    fechaRegistro: '12-11-2026 11:30 AM',
    nombre: '',
    especie: 'CANINO',
    raza: 'CRUZADO / MESTIZO',
    sexo: 'Hembra',
    fechaNacimiento: '2023-01-15',
    usarEdadAprox: false,
    edadAprox: '2 años',
    pesoKg: 8.5,
    color: 'Marrón Claro',
    esterilizado: true,
    microchip: '',
    tutorNombre: '',
    tutorDni: '',
    tutorTelefono: '',
    direccion: '',
    distrito: 'La Perla',
    estado: 'Activo',
    alergias: '',
    autoGrooming: true,
    frecuenciaGrooming: 'Quincenalmente',
    diaGrooming: 'Sábado'
  };

  showDeleteMascotaModal = false;
  mascotaToDelete: MascotaRegistro | null = null;
  showModalEditarHistoria = false;
  historiaMascotaEditando: MascotaRegistro | null = null;
  historiaEditForm = {
    peso: '',
    anamnesis: '',
    examenFisico: '',
    diagnosticoPresuntivo: '',
    diagnosticoDefinitivo: '',
    tratamiento: ''
  };

  constructor(public counterState: CounterStateService) {}

  ngOnInit(): void {
    this.verificarMascotaDirecta();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['mascotaDirectaNombre'] || changes['abrirTabDirecto']) {
      this.verificarMascotaDirecta();
    }
  }

  private verificarMascotaDirecta(): void {
    if (this.mascotaDirectaNombre) {
      const match = this.counterState.mascotas.find(
        m => m.nombre.toLowerCase() === this.mascotaDirectaNombre!.toLowerCase()
      );
      if (match) {
        this.detalleTabInicial = this.abrirTabDirecto || 'historia';
        this.mascotaSeleccionada = match;
      }
    }
  }

  get razasDisponibles(): string[] {
    const list = this.mascotaForm.especie === 'FELINO' ? this.razasFelinas : this.razasCaninas;
    if (!this.razaSearchText.trim()) return list;
    const q = this.razaSearchText.toLowerCase();
    return list.filter(r => r.toLowerCase().includes(q));
  }

  get clientesSugeridos(): ClienteTutor[] {
    if (!this.clienteSearchText.trim()) return this.counterState.clientes.slice(0, 5);
    const q = this.clienteSearchText.toLowerCase();
    return this.counterState.clientes.filter(c => 
      c.nombres.toLowerCase().includes(q) || 
      c.apellidos.toLowerCase().includes(q) || 
      c.nroDoc.includes(q) ||
      c.telefono.includes(q)
    ).slice(0, 6);
  }

  get mascotasBase(): MascotaRegistro[] {
    return this.modoHistoriasDia
      ? this.counterState.getMascotasAtendidasHoy()
      : this.counterState.mascotas;
  }

  get mascotasFiltradas(): MascotaRegistro[] {
    return this.mascotasBase.filter(m => {
      const q = this.mascotasSearchQuery.toLowerCase().trim();
      const matchSearch = !q || 
        (m.nombre && m.nombre.toLowerCase().includes(q)) ||
        (m.tutorDni && m.tutorDni.toLowerCase().includes(q)) ||
        (m.nroHistoria && m.nroHistoria.toLowerCase().includes(q)) ||
        (m.raza && m.raza.toLowerCase().includes(q)) ||
        (m.tutorNombre && m.tutorNombre.toLowerCase().includes(q)) ||
        (m.distrito && m.distrito.toLowerCase().includes(q));

      const matchEspecie = this.filtroEspecie === 'TODAS' || m.especie === this.filtroEspecie;
      const matchGenero = this.filtroGenero === 'TODOS' || m.sexo === this.filtroGenero;
      const matchEstado = this.filtroEstado === 'TODOS' || (m.estado || 'Activo') === this.filtroEstado;

      return matchSearch && matchEspecie && matchGenero && matchEstado;
    });
  }

  get mascotasPaginadas(): MascotaRegistro[] {
    const start = (this.mascotasCurrentPage - 1) * this.mascotasPageSize;
    return this.mascotasFiltradas.slice(start, start + this.mascotasPageSize);
  }

  get mascotasTotalPages(): number {
    return Math.ceil(this.mascotasFiltradas.length / this.mascotasPageSize) || 1;
  }

  setMascotasPage(page: number): void {
    if (page >= 1 && page <= this.mascotasTotalPages) {
      this.mascotasCurrentPage = page;
    }
  }

  closeAllDropdowns(): void {
    this.showFiltrosDropdown = false;
    this.showAgruparDropdown = false;
    this.showExportarDropdown = false;
    this.showOpcionesDropdown = false;
    this.menuOpcionesMascotaId = null;
    this.showClientSuggestions = false;
    this.showRazaDropdown = false;
  }

  limpiarFiltros(): void {
    this.mascotasSearchQuery = '';
    this.filtroEspecie = 'TODAS';
    this.filtroGenero = 'TODOS';
    this.filtroEstado = 'TODOS';
    this.agruparPor = 'NINGUNO';
    this.mascotasCurrentPage = 1;
    this.closeAllDropdowns();
    this.onNotificar.emit('Filtros restablecidos');
  }

  recargarDatos(): void {
    this.closeAllDropdowns();
    this.counterState.hidratarDesdeSupabase();
    this.onNotificar.emit('Listado de mascotas actualizado desde Supabase');
  }

  toggleMenuOpciones(id: number, event: MouseEvent): void {
    event.stopPropagation();
    this.menuOpcionesMascotaId = this.menuOpcionesMascotaId === id ? null : id;
  }

  exportar(tipo: 'PDF' | 'EXCEL'): void {
    this.showExportarDropdown = false;
    const lista = this.mascotasFiltradas;
    const caninos = lista.filter(m => (m.especie || '').toLowerCase().includes('perr') || (m.especie || '').toLowerCase().includes('can')).length;
    const felinos = lista.filter(m => (m.especie || '').toLowerCase().includes('gat') || (m.especie || '').toLowerCase().includes('fel')).length;
    const esterilizados = lista.filter(m => m.esterilizado).length;
    this.exportContable.exportar({
      titulo: 'Cuadro Comparativo Contable — Padrón de Mascotas',
      subtitulo: 'Registro de pacientes, especies y cobertura clínica/grooming',
      modulo: 'MASCOTAS / PACIENTES',
      archivoBase: 'mascotas_padron_contable',
      formato: tipo,
      resumenComparativo: [
        { concepto: 'Total Pacientes Filtrados', actual: lista.length, anterior: lista.length, variacionPct: '0.0%', participacionPct: '100.0%', observacion: 'Base activa' },
        { concepto: 'Pacientes Caninos', actual: caninos, anterior: caninos, variacionPct: '0.0%', participacionPct: lista.length ? `${((caninos / lista.length) * 100).toFixed(1)}%` : '0.0%', observacion: 'Canino' },
        { concepto: 'Pacientes Felinos', actual: felinos, anterior: felinos, variacionPct: '0.0%', participacionPct: lista.length ? `${((felinos / lista.length) * 100).toFixed(1)}%` : '0.0%', observacion: 'Felino' },
        { concepto: 'Pacientes Esterilizados', actual: esterilizados, anterior: esterilizados, variacionPct: '0.0%', participacionPct: lista.length ? `${((esterilizados / lista.length) * 100).toFixed(1)}%` : '0.0%', observacion: 'Control preventivo' }
      ],
      detalleHeaders: ['HC', 'Nombre', 'Especie', 'Raza', 'Sexo', 'Peso (kg)', 'Tutor', 'Teléfono', 'Estado'],
      detalleRows: lista.map(m => [m.nroHistoria || m.hc || m.id, m.nombre, m.especie, m.raza, m.sexo, m.pesoKg || 0, m.tutorNombre, m.tutorTelefono, m.estado]),
      detalleTotales: ['TOTAL PACIENTES', `${lista.length} mascotas`, `${caninos} Can.`, `${felinos} Fel.`, '', '', '', '', '']
    });
    this.onNotificar.emit(`Mascotas exportadas en ${tipo === 'EXCEL' ? 'Excel (.xlsx)' : 'PDF'} contable.`);
  }

  abrirOpcionesTabla(opcion: string): void {
    this.showOpcionesDropdown = false;
    this.onNotificar.emit(`Acción: ${opcion}`);
  }

  verInfoMascota(m: MascotaRegistro): void {
    this.detalleTabInicial = 'informacion';
    this.mascotaSeleccionada = m;
    this.showInfoModal = false;
    this.showHCModal = false;
    this.menuOpcionesMascotaId = null;
  }

  verHCMascota(m: MascotaRegistro): void {
    this.detalleTabInicial = 'historia';
    this.mascotaSeleccionada = m;
    this.showInfoModal = false;
    this.showHCModal = false;
    this.menuOpcionesMascotaId = null;
  }

  abrirNuevaHistoriaClinica(): void {
    const base = this.mascotasBase[0] || this.counterState.mascotas[0];
    if (base) {
      this.verHCMascota(base);
    } else {
      this.abrirModalNuevaMascota();
    }
  }

  cerrarDetalleMascota(irACitasHoy = false): void {
    this.mascotaSeleccionada = null;
    if (irACitasHoy && this.modoMedico) {
      this.onVolverCitasHoy.emit();
    }
  }

  abrirEditarMascota(m: MascotaRegistro): void {
    this.isEditingMascota = true;
    this.mascotaForm = { ...m };
    this.clienteSearchText = m.tutorNombre;
    this.razaSearchText = m.raza;
    this.modalTab = 'datos';
    this.showModalMascota = true;
    this.menuOpcionesMascotaId = null;
  }

  abrirEditarHistoriaModal(m: MascotaRegistro): void {
    this.menuOpcionesMascotaId = null;
    this.historiaMascotaEditando = m;
    const atencion = this.counterState.atencionesMedicasHCE.find(
      a => a.paciente.toLowerCase() === m.nombre.toLowerCase()
    );
    this.historiaEditForm = {
      peso: (m as any).peso || (atencion?.triaje?.peso_kg ? `${atencion.triaje.peso_kg} kg` : ''),
      anamnesis: atencion?.anamnesis || '',
      examenFisico: atencion?.examen_fisico || '',
      diagnosticoPresuntivo: atencion?.diagnostico_presuntivo || '',
      diagnosticoDefinitivo: atencion?.diagnostico_definitivo || '',
      tratamiento: atencion?.tratamiento_evolucion || ''
    };
    this.showModalEditarHistoria = true;
  }

  guardarEdicionHistoriaModal(): void {
    if (!this.historiaMascotaEditando) return;
    const m = this.historiaMascotaEditando;
    if (this.historiaEditForm.peso) {
      (m as any).peso = this.historiaEditForm.peso;
    }
    let atencion = this.counterState.atencionesMedicasHCE.find(
      a => a.paciente.toLowerCase() === m.nombre.toLowerCase()
    );
    if (!atencion) {
      atencion = {
        id_atencion: Date.now(),
        id_cita: Math.floor(Math.random() * 500) + 200,
        id_veterinario: 3,
        veterinarioNombre: 'Dr. Carlos Mendoza',
        colegiaturaCMVP: '',
        paciente: m.nombre,
        especie: m.especie,
        raza: m.raza || 'Mestizo',
        foto: m.foto,
        tutor: m.tutorNombre,
        telefono: (m.tutorTelefono || '').replace(/^Tel:\s*/i, ''),
        anamnesis: '',
        examen_fisico: '',
        diagnostico_presuntivo: '',
        diagnostico_definitivo: '',
        tratamiento_evolucion: '',
        inicio: '12/11/2026 ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        estado: 'ABIERTA'
      };
      this.counterState.atencionesMedicasHCE.unshift(atencion);
    }
    atencion.anamnesis = this.historiaEditForm.anamnesis;
    atencion.examen_fisico = this.historiaEditForm.examenFisico;
    atencion.diagnostico_presuntivo = this.historiaEditForm.diagnosticoPresuntivo;
    atencion.diagnostico_definitivo = this.historiaEditForm.diagnosticoDefinitivo;
    atencion.tratamiento_evolucion = this.historiaEditForm.tratamiento;
    this.counterState.syncGuardarAtencionMedica(atencion);

    this.showModalEditarHistoria = false;
    this.historiaMascotaEditando = null;
    this.onNotificar.emit(`Historia clínica de ${m.nombre} actualizada.`);
  }

  confirmarEliminarMascota(m: MascotaRegistro): void {
    this.mascotaToDelete = m;
    this.showDeleteMascotaModal = true;
    this.menuOpcionesMascotaId = null;
  }

  eliminarMascota(): void {
    if (!this.mascotaToDelete) return;
    const idEliminar = this.mascotaToDelete!.id;
    this.counterState.mascotas = this.counterState.mascotas.filter(m => m.id !== idEliminar);
    this.counterState.syncEliminarMascota(idEliminar);
    this.onNotificar.emit(`Mascota "${this.mascotaToDelete.nombre}" eliminada del registro`);
    this.showDeleteMascotaModal = false;
    this.mascotaToDelete = null;
  }

  abrirModalNuevaMascota(): void {
    this.isEditingMascota = false;
    const nextHc = (this.counterState.mascotas.length + 4050).toString();
    this.mascotaForm = {
      id: Date.now(),
      nroHistoria: nextHc,
      fechaRegistro: new Date().toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' }),
      nombre: '',
      especie: 'CANINO',
      raza: 'CRUZADO / MESTIZO',
      sexo: 'Hembra',
      fechaNacimiento: new Date().toISOString().substring(0, 10),
      usarEdadAprox: false,
      edadAprox: '',
      pesoKg: 5,
      color: '',
      esterilizado: false,
      microchip: '',
      tutorNombre: '',
      tutorDni: '',
      tutorTelefono: '',
      direccion: '',
      distrito: 'La Perla',
      estado: 'Activo',
      alergias: '',
      autoGrooming: true,
      frecuenciaGrooming: 'Quincenalmente',
      diaGrooming: 'Sábado'
    };
    this.clienteSearchText = '';
    this.razaSearchText = '';
    this.modalTab = 'datos';
    this.showModalMascota = true;
  }

  seleccionarClienteParaMascota(c: ClienteTutor): void {
    this.mascotaForm.tutorNombre = `${c.nombres} ${c.apellidos}`.trim();
    this.mascotaForm.tutorDni = c.nroDoc;
    this.mascotaForm.tutorTelefono = c.telefono;
    this.mascotaForm.direccion = c.direccion;
    this.mascotaForm.distrito = c.distrito;
    this.clienteSearchText = this.mascotaForm.tutorNombre;
    this.showClientSuggestions = false;
  }

  seleccionarRaza(raza: string): void {
    this.mascotaForm.raza = raza;
    this.razaSearchText = raza;
    this.showRazaDropdown = false;
  }

  guardarMascota(): void {
    if (!this.mascotaForm.nombre.trim()) {
      this.onNotificar.emit('Por favor ingresa el nombre de la mascota');
      return;
    }
    if (!this.mascotaForm.tutorNombre.trim()) {
      this.onNotificar.emit('Por favor selecciona o escribe el cliente / tutor');
      return;
    }

    if (this.isEditingMascota) {
      const idx = this.counterState.mascotas.findIndex(m => m.id === this.mascotaForm.id);
      if (idx !== -1) {
        this.counterState.mascotas[idx] = { ...this.mascotaForm };
        this.counterState.syncActualizarMascota(this.counterState.mascotas[idx]);
      }
      this.onNotificar.emit(`Mascota "${this.mascotaForm.nombre}" actualizada`);
    } else {
      const nueva = { ...this.mascotaForm };
      this.counterState.mascotas.unshift(nueva);
      this.counterState.syncGuardarMascota(nueva);
      this.onNotificar.emit(`Nueva mascota "${this.mascotaForm.nombre}" registrada`);
    }
    this.showModalMascota = false;
  }

  verClienteDeMascota(tutorNombre: string, event: MouseEvent): void {
    event.stopPropagation();
    this.onVerCliente.emit(tutorNombre);
  }
}
