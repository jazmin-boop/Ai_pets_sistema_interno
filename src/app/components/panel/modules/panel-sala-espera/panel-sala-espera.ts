import { Component, Output, EventEmitter, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CounterStateService } from '../../../../services/counter-state.service';
import { ServiciosAdminService } from '../../../../services/servicios/servicios-admin.service';
import { ExportContableService } from '../../../../services/export-contable.service';
import { supabase } from '../../../../services/supabase/supabase.config';
import { PacienteSalaEspera, ClienteTutor, MascotaRegistro, CuentaActivaCobro } from '../../../../models/counter-panel.models';
import { ServicioVeterinario } from '../../../../models/servicio.model';

interface PersonalSalaItem {
  nombre: string;
  rol: 'medico' | 'grooming' | 'chofer';
  etiqueta: string;
}

type TipoServicioSala = 'MEDICO' | 'GROOMING' | 'MOVILIDAD';

@Component({
  selector: 'app-panel-sala-espera',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './panel-sala-espera.html'
})
export class PanelSalaEsperaComponent implements OnInit {
  private exportContable = inject(ExportContableService);
  @Output() onNotificar = new EventEmitter<string>();
  @Output() onIrACuentaActiva = new EventEmitter<number>();

  editandoSalaId: number | null = null;

  searchQuery = '';
  filtroArea = 'TODOS';
  filtroEstado = 'TODOS';
  fechaFiltro = '';

  showFiltrosDropdown = false;
  showExportarDropdown = false;
  menuOpcionesId: number | null = null;

  // Modal Agregar a Sala de Espera (Vetpraxis Screenshot 5)
  showModalAgregar = false;
  showModalDetalleSala = false;
  pacienteDetalleSeleccionado: PacienteSalaEspera | null = null;
  clienteSearchText = '';
  clienteSeleccionado: ClienteTutor | null = null;
  showClientSuggestions = false;
  mascotasDelCliente: MascotaRegistro[] = [];

  formSala: {
    fechaSolo: string;
    horaSolo: string;
    fechaAtencion: string;
    medicoAsignado: string;
    cliente: string;
    telefono: string;
    mascota: string;
    especie: string;
    raza: string;
    tipoAtencion: string;
    salaAsignada: string;
    notas: string;
  } = {
    fechaSolo: `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`,
    horaSolo: '11:00',
    fechaAtencion: '',
    medicoAsignado: 'Dr. Roberto Gómez',
    cliente: '',
    telefono: '',
    mascota: '',
    especie: 'CANINO',
    raza: '',
    tipoAtencion: 'No urgente (atención general)',
    salaAsignada: 'Área Médica',
    notas: ''
  };

  personalDisponibles: PersonalSalaItem[] = [
    { nombre: 'Dr. Roberto Gómez', rol: 'medico', etiqueta: 'Dr. Roberto Gómez — Doctor' },
    { nombre: 'Dra. Katherine Ruiz', rol: 'medico', etiqueta: 'Dra. Katherine Ruiz — Doctor' },
    { nombre: 'Aime Leonor Torres Gonzales', rol: 'medico', etiqueta: 'Aime Leonor Torres Gonzales — Doctor' },
    { nombre: 'DIANA RUSI', rol: 'medico', etiqueta: 'DIANA RUSI — Doctor' },
    { nombre: 'Valeria Quispe (Groomer)', rol: 'grooming', etiqueta: 'Valeria Quispe — Groomer' },
    { nombre: 'Carlos Ramos (Groomer)', rol: 'grooming', etiqueta: 'Carlos Ramos — Groomer' },
    { nombre: 'Groomer La Perla', rol: 'grooming', etiqueta: 'Groomer La Perla — Groomer' },
    { nombre: 'Jorge Huamán (Chofer Pet Taxi)', rol: 'chofer', etiqueta: 'Jorge Huamán — Movilidad' }
  ];

  tiposAtencionPorRol: Record<'medico' | 'grooming' | 'chofer', string[]> = {
    medico: [
      'No urgente (atención general)',
      'Urgencia / Emergencia',
      'Control médico',
      'Vacunación'
    ],
    grooming: [
      'Grooming / Peluquería',
      'Baño medicado',
      'Corte y estética'
    ],
    chofer: [
      'Recojo a domicilio',
      'Entrega a domicilio',
      'Traslado / Movilidad'
    ]
  };

  serviciosCatalogo: ServicioVeterinario[] = [];
  serviciosDisponiblesSala: ServicioVeterinario[] = [];
  serviciosSeleccionados: string[] = [];
  showServiciosDropdown = false;
  busquedaServicioSala = '';

  tiposSeleccionados: TipoServicioSala[] = [];
  serviciosMedicoSeleccionados: string[] = [];
  serviciosGroomingSeleccionados: string[] = [];
  serviciosMovilidadSeleccionados: string[] = [];
  showServiciosMedicoDropdown = false;
  showServiciosGroomingDropdown = false;
  showServiciosMovilidadDropdown = false;
  busquedaServicioMedico = '';
  busquedaServicioGrooming = '';
  busquedaServicioMovilidad = '';

  // Paso interno del modal de Sala de Espera (sin modales superpuestos)
  modalSalaStep: 'sala' | 'nuevo_cliente' | 'nueva_mascota' = 'sala';
  subTabNuevoClienteSala: 'personales' | 'contacto' | 'redes' | 'ubicacion' | 'fiscales' | 'configuracion' = 'personales';
  mostrarFechaNacimientoSala = false;
  mostrarTelefonoAdicionalSala = false;
  mostrarDeptProvDistSala = false;
  mostrarRefDireccionSala = false;
  mostrarZonaResidenciaSala = false;

  nuevoClienteForm: ClienteTutor = {
    id: 0,
    tipoDoc: 'DNI',
    nroDoc: '',
    nombres: '',
    apellidos: '',
    telefono: '',
    telefonoSecundario: '',
    email: '',
    direccion: '',
    distrito: 'San Miguel',
    departamento: 'LIMA',
    provincia: 'LIMA',
    prefijoTelefonico: '+51',
    colorAsignado: '#23b7e5',
    emailConfirmado: false,
    suscritoWhatsApp: true,
    suscritoEmail: false,
    observaciones: '',
    creadoEn: '',
    totalGastado: 0,
    cantMascotas: 0,
    estado: 'Activo',
    etiqueta: ''
  };

  subTabNuevaMascotaSala: 'datos' | 'configuracion' | 'grooming' = 'datos';
  razaSearchTextSala = '';
  showRazaDropdownSala = false;
  razasCaninasSala: string[] = [
    'AKITA AMERICANO', 'ALASKAN MALAMUTE', 'AMERICAN BULLY', 'BEAGLE',
    'BORDER COLLIE', 'BOXER', 'BULLDOG FRANCÉS', 'BULLDOG INGLÉS',
    'CANICHE / POODLE', 'CHIHUAHUA', 'COCKER SPANIEL', 'CRUCE CANINO MEDIANO',
    'CRUCE CANINO GRANDE', 'CRUZADO / MESTIZO', 'DACHSHUND / TECKEL',
    'DÁLMATA', 'DOBERMAN', 'GOLDEN RETRIEVER', 'LABRADOR RETRIEVER',
    'MALTÉS', 'PASTOR ALEMÁN', 'PASTOR BELGA MALINOIS', 'PITBULL',
    'POMERANIA / SPITZ', 'PUG', 'ROTTWEILER', 'SCHNAUZER CHICO',
    'SCHNAUZER MEDIANO', 'SHIH TZU', 'SIBERIAN HUSKY', 'YORKSHIRE TERRIER'
  ];
  razasFelinasSala: string[] = [
    'COMÚN EUROPEO / MESTIZO', 'SIAMÉS', 'PERSA', 'BENGALÍ',
    'MAINE COON', 'BRITISH SHORTHAIR', 'RAGDOLL', 'ANGORA TURCO',
    'ESFINGE / SPHYNX', 'AZUL RUSO', 'HIMALAYO'
  ];

  nuevaMascotaForm: MascotaRegistro = {
    id: 0,
    nroHistoria: '',
    nombre: '',
    especie: 'CANINO',
    raza: '',
    sexo: 'Hembra',
    fechaNacimiento: '',
    edadAprox: '',
    pesoKg: 0,
    color: '',
    esterilizado: false,
    microchip: '',
    tutorNombre: '',
    tutorDni: '',
    tutorTelefono: '',
    direccion: '',
    distrito: '',
    estado: 'Activo',
    autoGrooming: false,
    frecuenciaGrooming: 'Quincenalmente',
    diaGrooming: 'Sábado'
  };

  salasDisponibles = [
    'Área Médica',
    'Área de Baño',
    'Movilidad'
  ];

  constructor(
    public counterState: CounterStateService,
    private serviciosAdminService: ServiciosAdminService
  ) {}

  ngOnInit(): void {
    this.cargarPersonalRegistrado();
    this.serviciosAdminService.servicios$.subscribe(servs => {
      if (servs && servs.length > 0) {
        this.serviciosCatalogo = servs;
        this.actualizarServiciosPorPersonal();
      }
    });
    this.serviciosAdminService.cargarServicios().then(servs => {
      if (servs && servs.length > 0) {
        this.serviciosCatalogo = servs;
        this.actualizarServiciosPorPersonal();
      }
    });
  }

  async cargarPersonalRegistrado(): Promise<void> {
    try {
      const { data } = await supabase
        .from('perfiles')
        .select('nombre, rol')
        .in('rol', ['medico', 'grooming', 'chofer']);

      if (data && data.length > 0) {
        const existentes = new Set(this.personalDisponibles.map(p => p.nombre.toLowerCase()));
        for (const row of data) {
          const nombre = String(row.nombre || '').trim();
          const rol = row.rol as 'medico' | 'grooming' | 'chofer';
          if (nombre && !existentes.has(nombre.toLowerCase())) {
            const rolLabel = rol === 'medico' ? 'Doctor' : (rol === 'grooming' ? 'Groomer' : 'Movilidad');
            this.personalDisponibles.push({
              nombre,
              rol,
              etiqueta: `${nombre} — ${rolLabel}`
            });
            existentes.add(nombre.toLowerCase());
          }
        }
      }
    } catch {
      // Mantiene lista base registrada si Supabase no responde
    }
  }

  get pacientesFiltrados(): PacienteSalaEspera[] {
    const q = this.searchQuery.toLowerCase().trim();
    const area = this.filtroArea;
    const est = this.filtroEstado;
    const fechaIso = (this.fechaFiltro || '').trim();
    const [yyyy, mm, dd] = fechaIso ? fechaIso.split('-') : ['', '', ''];
    const fechaDmy = (yyyy && mm && dd) ? `${dd}-${mm}-${yyyy}` : '';
    const fechaSlash = (yyyy && mm && dd) ? `${dd}/${mm}/${yyyy}` : '';

    return this.counterState.salaEspera.filter(p => {
      const matchQ = !q || 
        p.propietario.toLowerCase().includes(q) || 
        p.paciente.toLowerCase().includes(q) || 
        p.medicoAsignado.toLowerCase().includes(q);

      const sala = (p.salaAsignada || '').toLowerCase();
      const tipo = (p.tipoAtencion || '').toLowerCase();
      let matchArea = true;
      if (area === 'Área Médica') {
        matchArea = sala.includes('médica') || sala.includes('medica') || sala.includes('consultorio') || sala.includes('tópico') || sala.includes('vacunación');
      } else if (area === 'Área de Baño') {
        matchArea = sala.includes('baño') || sala.includes('tina') || sala.includes('mesa') || tipo.includes('grooming') || tipo.includes('baño');
      } else if (area === 'Movilidad') {
        matchArea = sala.includes('movilidad') || tipo.includes('movilidad') || tipo.includes('recojo') || tipo.includes('entrega');
      }

      const matchEst = est === 'TODOS' || p.estado === est;

      const reg = (p.fechaRegistro || '').trim();
      const matchFecha = !fechaIso || reg.includes(fechaDmy) || reg.includes(fechaSlash) || reg.includes(fechaIso);

      return matchQ && matchArea && matchEst && matchFecha;
    });
  }

  get pacientesActivosEnSala(): PacienteSalaEspera[] {
    return this.pacientesFiltrados.filter(p => p.estado !== 'Atendido' && p.estado !== 'Cancelado');
  }

  get pacientesAtendidosEnSala(): PacienteSalaEspera[] {
    return this.pacientesFiltrados.filter(p => p.estado === 'Atendido');
  }

  limpiarFiltros(): void {
    this.searchQuery = '';
    this.filtroArea = 'TODOS';
    this.filtroEstado = 'TODOS';
    this.fechaFiltro = '';
    this.closeAllDropdowns();
    this.onNotificar.emit('Filtros restablecidos');
  }

  closeAllDropdowns(): void {
    this.showFiltrosDropdown = false;
    this.showExportarDropdown = false;
    this.showServiciosDropdown = false;
    this.showServiciosMedicoDropdown = false;
    this.showServiciosGroomingDropdown = false;
    this.showServiciosMovilidadDropdown = false;
    this.showClientSuggestions = false;
    this.menuOpcionesId = null;
  }

  toggleOpciones(id: number, event: Event): void {
    event.stopPropagation();
    this.menuOpcionesId = this.menuOpcionesId === id ? null : id;
  }

  abrirModalAgregar(): void {
    this.editandoSalaId = null;
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const hh = String(now.getHours()).padStart(2, '0');
    const min = String(now.getMinutes()).padStart(2, '0');

    const personalInicial = this.personalDisponibles[0]?.nombre || 'Dr. Roberto Gómez';

    this.formSala = {
      fechaSolo: `${yyyy}-${mm}-${dd}`,
      horaSolo: `${hh}:${min}`,
      fechaAtencion: `${dd}-${mm}-${yyyy} ${hh}:${min}`,
      medicoAsignado: personalInicial,
      cliente: '',
      telefono: '',
      mascota: '',
      especie: 'CANINO',
      raza: '',
      tipoAtencion: '',
      salaAsignada: 'Área Médica',
      notas: ''
    };
    this.tiposSeleccionados = [];
    this.serviciosMedicoSeleccionados = [];
    this.serviciosGroomingSeleccionados = [];
    this.serviciosMovilidadSeleccionados = [];
    this.busquedaServicioMedico = '';
    this.busquedaServicioGrooming = '';
    this.busquedaServicioMovilidad = '';
    this.actualizarResumenServiciosPorTipos();
    this.clienteSearchText = '';
    this.clienteSeleccionado = null;
    this.mascotasDelCliente = [];
    this.modalSalaStep = 'sala';
    this.showModalAgregar = true;
    this.closeAllDropdowns();
  }

  isTipoSeleccionado(tipo: TipoServicioSala): boolean {
    return this.tiposSeleccionados.includes(tipo);
  }

  toggleTipoServicio(tipo: TipoServicioSala): void {
    if (this.isTipoSeleccionado(tipo)) {
      this.tiposSeleccionados = this.tiposSeleccionados.filter(t => t !== tipo);
    } else {
      this.tiposSeleccionados = [...this.tiposSeleccionados, tipo];
    }
    this.showServiciosMedicoDropdown = false;
    this.showServiciosGroomingDropdown = false;
    this.showServiciosMovilidadDropdown = false;
    this.actualizarResumenServiciosPorTipos();
  }

  get serviciosMovilidadDisponibles(): { nombre: string; precio: number }[] {
    const items = [
      { nombre: 'Traslado (incluye citas y recojo a domicilio)', precio: this.precioTrasladoMovilidad }
    ];
    const q = this.busquedaServicioMovilidad.toLowerCase().trim();
    return q ? items.filter(i => i.nombre.toLowerCase().includes(q)) : items;
  }

  get serviciosMedicoDisponibles(): ServicioVeterinario[] {
    const filtrados = this.serviciosCatalogo.filter(s =>
      s.disponible !== false &&
      ['CONSULTAS', 'CIRUGIAS'].includes((s.categoria || '').trim().toUpperCase())
    );
    const base = filtrados.length > 0
      ? filtrados
      : this.tiposAtencionPorRol.medico.map((nombre, idx) => ({
          id: `fb-medico-${idx}`,
          nombre,
          categoria: 'CONSULTAS',
          precio: 35,
          sede: 'Todas las Sedes',
          disponible: true
        }));
    const q = this.busquedaServicioMedico.toLowerCase().trim();
    return q ? base.filter(s => s.nombre.toLowerCase().includes(q)) : base;
  }

  get serviciosGroomingDisponibles(): ServicioVeterinario[] {
    const filtrados = this.serviciosCatalogo.filter(s =>
      s.disponible !== false &&
      (s.categoria || '').trim().toUpperCase() === 'GROOMING'
    );
    const base = filtrados.length > 0
      ? filtrados
      : this.tiposAtencionPorRol.grooming.map((nombre, idx) => ({
          id: `fb-grooming-${idx}`,
          nombre,
          categoria: 'GROOMING',
          precio: 40,
          sede: 'Todas las Sedes',
          disponible: true
        }));
    const q = this.busquedaServicioGrooming.toLowerCase().trim();
    return q ? base.filter(s => s.nombre.toLowerCase().includes(q)) : base;
  }

  get precioTrasladoMovilidad(): number {
    const srv = this.serviciosCatalogo.find(s =>
      s.disponible !== false &&
      (s.categoria || '').trim().toUpperCase() === 'MOVILIDAD'
    );
    return Number(srv?.precio) || 15;
  }

  isServicioTipoSeleccionado(tipo: 'MEDICO' | 'GROOMING' | 'MOVILIDAD', nombre: string): boolean {
    const arr = tipo === 'MEDICO'
      ? this.serviciosMedicoSeleccionados
      : (tipo === 'GROOMING' ? this.serviciosGroomingSeleccionados : this.serviciosMovilidadSeleccionados);
    return arr.includes(nombre);
  }

  toggleServicioPorTipo(tipo: 'MEDICO' | 'GROOMING' | 'MOVILIDAD', nombre: string): void {
    if (tipo === 'MEDICO') {
      this.serviciosMedicoSeleccionados = this.serviciosMedicoSeleccionados.includes(nombre)
        ? this.serviciosMedicoSeleccionados.filter(s => s !== nombre)
        : [...this.serviciosMedicoSeleccionados, nombre];
    } else if (tipo === 'GROOMING') {
      this.serviciosGroomingSeleccionados = this.serviciosGroomingSeleccionados.includes(nombre)
        ? this.serviciosGroomingSeleccionados.filter(s => s !== nombre)
        : [...this.serviciosGroomingSeleccionados, nombre];
    } else {
      this.serviciosMovilidadSeleccionados = this.serviciosMovilidadSeleccionados.includes(nombre)
        ? this.serviciosMovilidadSeleccionados.filter(s => s !== nombre)
        : [nombre];
    }
    this.actualizarResumenServiciosPorTipos();
  }

  quitarServicioPorTipo(tipo: 'MEDICO' | 'GROOMING' | 'MOVILIDAD', nombre: string): void {
    if (tipo === 'MEDICO') {
      this.serviciosMedicoSeleccionados = this.serviciosMedicoSeleccionados.filter(s => s !== nombre);
    } else if (tipo === 'GROOMING') {
      this.serviciosGroomingSeleccionados = this.serviciosGroomingSeleccionados.filter(s => s !== nombre);
    } else {
      this.serviciosMovilidadSeleccionados = this.serviciosMovilidadSeleccionados.filter(s => s !== nombre);
    }
    this.actualizarResumenServiciosPorTipos();
  }

  private actualizarResumenServiciosPorTipos(): void {
    const areas: string[] = [];
    const srvs: string[] = [];

    if (this.isTipoSeleccionado('MEDICO')) {
      areas.push('Área Médica');
      srvs.push(...this.serviciosMedicoSeleccionados);
    }
    if (this.isTipoSeleccionado('GROOMING')) {
      areas.push('Área de Baño');
      srvs.push(...this.serviciosGroomingSeleccionados);
    }
    if (this.isTipoSeleccionado('MOVILIDAD')) {
      areas.push('Movilidad');
      srvs.push(...this.serviciosMovilidadSeleccionados);
    }

    this.formSala.salaAsignada = areas.join(' + ');
    this.serviciosSeleccionados = srvs;
    this.formSala.tipoAtencion = srvs.join(', ');
    this.formSala.medicoAsignado = areas.join(' · ') || 'Por asignar';
  }

  onPersonalAsignadoChange(): void {
    const item = this.personalDisponibles.find(p => p.nombre === this.formSala.medicoAsignado);
    const rol: 'medico' | 'grooming' | 'chofer' = item?.rol || 'medico';

    if (rol === 'grooming') {
      this.formSala.salaAsignada = 'Área de Baño';
    } else if (rol === 'chofer') {
      this.formSala.salaAsignada = 'Movilidad';
    } else {
      this.formSala.salaAsignada = 'Área Médica';
    }

    this.actualizarServiciosPorPersonal(rol);
  }

  actualizarServiciosPorPersonal(rolForzado?: 'medico' | 'grooming' | 'chofer'): void {
    const item = this.personalDisponibles.find(p => p.nombre === this.formSala.medicoAsignado);
    const rol: 'medico' | 'grooming' | 'chofer' = rolForzado || item?.rol || 'medico';

    const categoriasTarget = rol === 'grooming'
      ? ['GROOMING']
      : (rol === 'chofer' ? ['MOVILIDAD'] : ['CONSULTAS', 'CIRUGIAS']);

    const filtrados = this.serviciosCatalogo.filter(s =>
      s.disponible !== false &&
      categoriasTarget.includes((s.categoria || '').trim().toUpperCase())
    );

    if (filtrados.length > 0) {
      this.serviciosDisponiblesSala = filtrados;
      const validos = this.serviciosSeleccionados.filter(sel => filtrados.some(f => f.nombre === sel));
      this.serviciosSeleccionados = validos.length > 0 ? validos : [filtrados[0].nombre];
    } else {
      const fallback = this.tiposAtencionPorRol[rol];
      this.serviciosDisponiblesSala = fallback.map((nombre, idx) => ({
        id: `fb-${rol}-${idx}`,
        nombre,
        categoria: categoriasTarget[0],
        precio: 0,
        sede: 'Todas las Sedes',
        disponible: true
      }));
      this.serviciosSeleccionados = [fallback[0]];
    }
    this.formSala.tipoAtencion = this.serviciosSeleccionados.join(', ');
    if (this.showModalAgregar) {
      this.actualizarResumenServiciosPorTipos();
    }
  }

  get serviciosFiltradosSala(): ServicioVeterinario[] {
    const q = this.busquedaServicioSala.toLowerCase().trim();
    if (!q) return this.serviciosDisponiblesSala;
    return this.serviciosDisponiblesSala.filter(s => s.nombre.toLowerCase().includes(q));
  }

  isServicioSeleccionado(nombre: string): boolean {
    return this.serviciosSeleccionados.includes(nombre);
  }

  toggleServicioSala(nombre: string): void {
    if (this.isServicioSeleccionado(nombre)) {
      this.serviciosSeleccionados = this.serviciosSeleccionados.filter(s => s !== nombre);
    } else {
      this.serviciosSeleccionados = [...this.serviciosSeleccionados, nombre];
    }
    this.formSala.tipoAtencion = this.serviciosSeleccionados.join(', ');
  }

  quitarServicioSala(nombre: string): void {
    this.serviciosSeleccionados = this.serviciosSeleccionados.filter(s => s !== nombre);
    this.formSala.tipoAtencion = this.serviciosSeleccionados.join(', ');
  }

  abrirModalNuevoClienteSala(): void {
    this.subTabNuevoClienteSala = 'personales';
    this.mostrarFechaNacimientoSala = false;
    this.mostrarTelefonoAdicionalSala = false;
    this.mostrarDeptProvDistSala = false;
    this.mostrarRefDireccionSala = false;
    this.mostrarZonaResidenciaSala = false;
    this.nuevoClienteForm = {
      id: 0,
      tipoDoc: 'DNI',
      nroDoc: '',
      nombres: this.clienteSearchText.trim(),
      apellidos: '',
      telefono: '',
      telefonoSecundario: '',
      email: '',
      direccion: '',
      distrito: 'San Miguel',
      departamento: 'LIMA',
      provincia: 'LIMA',
      prefijoTelefonico: '+51',
      colorAsignado: '#23b7e5',
      emailConfirmado: false,
      suscritoWhatsApp: true,
      suscritoEmail: false,
      observaciones: '',
      creadoEn: '',
      totalGastado: 0,
      cantMascotas: 0,
      estado: 'Activo',
      etiqueta: ''
    };
    this.showClientSuggestions = false;
    this.modalSalaStep = 'nuevo_cliente';
  }

  guardarNuevoClienteSala(): void {
    if (!this.nuevoClienteForm.nombres.trim() || !this.nuevoClienteForm.apellidos.trim() || !this.nuevoClienteForm.telefono.trim()) {
      this.onNotificar.emit('Ingresa nombre, apellido y teléfono móvil del cliente.');
      return;
    }
    const nuevoCliente: ClienteTutor = {
      ...this.nuevoClienteForm,
      id: Date.now(),
      nroDoc: (this.nuevoClienteForm.nroDoc || '').trim() || String(Math.floor(10000000 + Math.random() * 89999999)),
      nombres: this.nuevoClienteForm.nombres.trim().toUpperCase(),
      apellidos: this.nuevoClienteForm.apellidos.trim().toUpperCase(),
      telefono: this.nuevoClienteForm.telefono.trim(),
      email: (this.nuevoClienteForm.email || '').trim(),
      direccion: (this.nuevoClienteForm.direccion || '').trim() || 'Por registrar',
      distrito: (this.nuevoClienteForm.distrito || '').trim() || 'San Miguel',
      cantMascotas: 0,
      totalGastado: 0,
      creadoEn: new Date().toLocaleDateString('es-PE'),
      estado: this.nuevoClienteForm.estado || 'Activo',
      colorAsignado: this.nuevoClienteForm.colorAsignado || '#0F9EDA'
    };
    this.counterState.clientes.unshift(nuevoCliente);
    this.counterState.syncGuardarCliente(nuevoCliente);
    this.seleccionarCliente(nuevoCliente);
    this.modalSalaStep = 'sala';
    this.onNotificar.emit(`Cliente "${nuevoCliente.nombres} ${nuevoCliente.apellidos}" registrado y seleccionado.`);
  }

  get razasDisponiblesSala(): string[] {
    const base = this.nuevaMascotaForm.especie === 'FELINO' ? this.razasFelinasSala : this.razasCaninasSala;
    const q = this.razaSearchTextSala.toLowerCase().trim();
    return q ? base.filter(r => r.toLowerCase().includes(q)) : base;
  }

  seleccionarRazaSala(raza: string): void {
    this.nuevaMascotaForm.raza = raza;
    this.razaSearchTextSala = raza;
    this.showRazaDropdownSala = false;
  }

  abrirModalNuevaMascotaSala(): void {
    if (!this.clienteSeleccionado) {
      this.onNotificar.emit('Primero selecciona un cliente.');
      return;
    }
    this.subTabNuevaMascotaSala = 'datos';
    this.razaSearchTextSala = '';
    this.showRazaDropdownSala = false;
    this.nuevaMascotaForm = {
      id: 0,
      nroHistoria: String(Math.floor(4050 + Math.random() * 900)),
      nombre: '',
      especie: 'CANINO',
      raza: '',
      sexo: 'Hembra',
      fechaNacimiento: '',
      edadAprox: '',
      pesoKg: 0,
      color: '',
      esterilizado: false,
      microchip: '',
      tutorNombre: `${this.clienteSeleccionado.nombres} ${this.clienteSeleccionado.apellidos}`.trim(),
      tutorDni: this.clienteSeleccionado.nroDoc,
      tutorTelefono: this.clienteSeleccionado.telefono,
      direccion: this.clienteSeleccionado.direccion,
      distrito: this.clienteSeleccionado.distrito,
      estado: 'Activo',
      autoGrooming: false,
      frecuenciaGrooming: 'Quincenalmente',
      diaGrooming: 'Sábado'
    };
    this.modalSalaStep = 'nueva_mascota';
  }

  guardarNuevaMascotaSala(): void {
    if (!this.clienteSeleccionado || !this.nuevaMascotaForm.nombre.trim()) {
      this.onNotificar.emit('Ingresa el nombre de la mascota.');
      return;
    }
    const tutorNombre = `${this.clienteSeleccionado.nombres} ${this.clienteSeleccionado.apellidos}`.trim();
    const razaFinal = (this.razaSearchTextSala || this.nuevaMascotaForm.raza || '').trim().toUpperCase() || 'CRUZADO / MESTIZO';
    const nuevaMascota: MascotaRegistro = {
      ...this.nuevaMascotaForm,
      id: Date.now(),
      nombre: this.nuevaMascotaForm.nombre.trim().toUpperCase(),
      especie: this.nuevaMascotaForm.especie,
      raza: razaFinal,
      sexo: this.nuevaMascotaForm.sexo,
      edadAprox: (this.nuevaMascotaForm.edadAprox || '').trim() || 'Por calcular',
      pesoKg: Number(this.nuevaMascotaForm.pesoKg) || 0,
      color: (this.nuevaMascotaForm.color || '').trim() || 'Por registrar',
      tutorNombre,
      tutorDni: this.clienteSeleccionado.nroDoc,
      tutorTelefono: this.clienteSeleccionado.telefono,
      direccion: this.clienteSeleccionado.direccion,
      distrito: this.clienteSeleccionado.distrito,
      estado: this.nuevaMascotaForm.estado || 'Activo',
      nroHistoria: (this.nuevaMascotaForm.nroHistoria || '').trim() || String(Math.floor(1000 + Math.random() * 9000)),
      colorAsignado: '#0F9EDA'
    };
    this.counterState.mascotas.unshift(nuevaMascota);
    this.counterState.syncGuardarMascota(nuevaMascota);
    this.clienteSeleccionado.cantMascotas = (this.clienteSeleccionado.cantMascotas || 0) + 1;
    this.mascotasDelCliente = [nuevaMascota, ...this.mascotasDelCliente];
    this.seleccionarMascota(nuevaMascota);
    this.modalSalaStep = 'sala';
    this.onNotificar.emit(`Mascota "${nuevaMascota.nombre}" registrada para ${tutorNombre}.`);
  }

  onClienteInputChange(): void {
    if (this.clienteSeleccionado) {
      const nombreActual = `${this.clienteSeleccionado.nombres} ${this.clienteSeleccionado.apellidos}`.trim().toLowerCase();
      if (this.clienteSearchText.trim().toLowerCase() !== nombreActual) {
        this.clienteSeleccionado = null;
        this.formSala.cliente = '';
        this.formSala.telefono = '';
        this.mascotasDelCliente = [];
        this.formSala.mascota = '';
      }
    }
    this.showClientSuggestions = true;
  }

  onMascotaSelectChange(nombreMascota: string): void {
    const found = this.mascotasDelCliente.find(m => m.nombre === nombreMascota);
    if (found) {
      this.seleccionarMascota(found);
    }
  }

  get clientesSugeridos(): ClienteTutor[] {
    const q = this.clienteSearchText.toLowerCase().trim();
    if (!q) return this.counterState.clientes.slice(0, 5);
    return this.counterState.clientes.filter(c => 
      c.nombres.toLowerCase().includes(q) || 
      c.apellidos.toLowerCase().includes(q) || 
      c.nroDoc.includes(q)
    ).slice(0, 6);
  }

  seleccionarCliente(c: ClienteTutor): void {
    this.clienteSeleccionado = c;
    this.formSala.cliente = `${c.nombres} ${c.apellidos}`.trim();
    this.formSala.telefono = c.telefono;
    this.clienteSearchText = this.formSala.cliente;
    this.showClientSuggestions = false;

    // Cargar únicamente las mascotas asociadas a este cliente
    const fullName = `${c.nombres} ${c.apellidos}`.trim().toLowerCase();
    this.mascotasDelCliente = this.counterState.mascotas.filter(m => {
      const tutor = (m.tutorNombre || '').trim().toLowerCase();
      return (c.nroDoc && m.tutorDni === c.nroDoc) ||
             tutor === fullName ||
             tutor.includes(c.nombres.toLowerCase());
    });

    if (this.mascotasDelCliente.length > 0) {
      this.seleccionarMascota(this.mascotasDelCliente[0]);
    } else {
      this.formSala.mascota = '';
      this.formSala.especie = 'CANINO';
      this.formSala.raza = '';
    }
  }

  seleccionarMascota(m: MascotaRegistro): void {
    this.formSala.mascota = m.nombre;
    this.formSala.especie = m.especie;
    this.formSala.raza = m.raza;
  }

  private formatearFechaHoraSala(): string {
    const [yyyy, mm, dd] = (this.formSala.fechaSolo || '').split('-');
    const fechaFmt = (yyyy && mm && dd) ? `${dd}-${mm}-${yyyy}` : this.fechaFiltro;
    const [hhStr, minStr] = (this.formSala.horaSolo || '09:00').split(':');
    const hhNum = parseInt(hhStr || '9', 10);
    const ampm = hhNum >= 12 ? 'PM' : 'AM';
    const hh12 = hhNum % 12 === 0 ? 12 : hhNum % 12;
    const horaFmt = `${String(hh12).padStart(2, '0')}:${minStr || '00'} ${ampm}`;
    return `${fechaFmt} ${horaFmt}`;
  }

  abrirModalEditarSala(p: PacienteSalaEspera): void {
    this.showModalDetalleSala = false;
    this.menuOpcionesId = null;
    this.editandoSalaId = p.id;
    this.modalSalaStep = 'sala';

    const [fechaPart, ...horaParts] = (p.fechaRegistro || '').split(' ');
    const [dd, mm, yyyy] = (fechaPart || '').split('-');
    const fechaIso = (yyyy && mm && dd) ? `${yyyy}-${mm}-${dd}` : this.counterState.getFechaHoyISO();
    let hora24 = '09:00';
    if (horaParts.length > 0) {
      const timeStr = horaParts.join(' ');
      const m = timeStr.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
      if (m) {
        let h = parseInt(m[1], 10);
        const min = m[2];
        const ap = (m[3] || '').toUpperCase();
        if (ap === 'PM' && h < 12) h += 12;
        if (ap === 'AM' && h === 12) h = 0;
        hora24 = `${String(h).padStart(2, '0')}:${min}`;
      }
    }

    this.formSala = {
      fechaSolo: fechaIso,
      horaSolo: hora24,
      fechaAtencion: p.fechaRegistro,
      medicoAsignado: p.medicoAsignado,
      cliente: p.propietario,
      telefono: p.telefono || '',
      mascota: p.paciente,
      especie: p.especie,
      raza: p.raza || '',
      tipoAtencion: p.tipoAtencion,
      salaAsignada: p.salaAsignada || 'Área Médica',
      notas: p.notas || ''
    };

    this.serviciosMedicoSeleccionados = [];
    this.serviciosGroomingSeleccionados = [];
    this.serviciosMovilidadSeleccionados = [];
    this.busquedaServicioMedico = '';
    this.busquedaServicioGrooming = '';
    this.busquedaServicioMovilidad = '';
    this.showServiciosMedicoDropdown = false;
    this.showServiciosGroomingDropdown = false;
    this.showServiciosMovilidadDropdown = false;
    const parsedServicios = (p.tipoAtencion || '').split(',').map(s => s.trim()).filter(Boolean);
    const areasDetectadas: TipoServicioSala[] = [];
    const medNames = new Set(this.serviciosMedicoDisponibles.map(s => s.nombre.toLowerCase()));
    const groomNames = new Set(this.serviciosGroomingDisponibles.map(s => s.nombre.toLowerCase()));

    for (const srv of parsedServicios) {
      const low = srv.toLowerCase();
      if (low.includes('traslado') || low.includes('movilidad')) {
        if (!areasDetectadas.includes('MOVILIDAD')) areasDetectadas.push('MOVILIDAD');
        if (!this.serviciosMovilidadSeleccionados.length) {
          this.serviciosMovilidadSeleccionados = ['Traslado (incluye citas y recojo a domicilio)'];
        }
      } else if (groomNames.has(low) || low.includes('baño') || low.includes('corte') || low.includes('groom')) {
        if (!areasDetectadas.includes('GROOMING')) areasDetectadas.push('GROOMING');
        this.serviciosGroomingSeleccionados.push(srv);
      } else if (medNames.has(low) || low.includes('consult') || low.includes('vacun') || low.includes('cirug') || low.includes('emerg')) {
        if (!areasDetectadas.includes('MEDICO')) areasDetectadas.push('MEDICO');
        this.serviciosMedicoSeleccionados.push(srv);
      } else {
        if (!areasDetectadas.includes('MEDICO')) areasDetectadas.push('MEDICO');
        this.serviciosMedicoSeleccionados.push(srv);
      }
    }

    const salaLow = (p.salaAsignada || '').toLowerCase();
    if (salaLow.includes('baño') && !areasDetectadas.includes('GROOMING')) areasDetectadas.push('GROOMING');
    if (salaLow.includes('movil') && !areasDetectadas.includes('MOVILIDAD')) {
      areasDetectadas.push('MOVILIDAD');
      if (!this.serviciosMovilidadSeleccionados.length) {
        this.serviciosMovilidadSeleccionados = ['Traslado (incluye citas y recojo a domicilio)'];
      }
    }
    if ((salaLow.includes('médica') || salaLow.includes('medica')) && !areasDetectadas.includes('MEDICO')) areasDetectadas.push('MEDICO');

    this.tiposSeleccionados = areasDetectadas;
    this.actualizarResumenServiciosPorTipos();

    const clienteEncontrado = this.counterState.clientes.find(c =>
      `${c.nombres} ${c.apellidos}`.trim().toLowerCase() === (p.propietario || '').trim().toLowerCase()
    ) || null;
    this.clienteSeleccionado = clienteEncontrado;
    this.clienteSearchText = p.propietario;
    if (clienteEncontrado) {
      this.mascotasDelCliente = this.counterState.mascotas.filter(m =>
        (clienteEncontrado.nroDoc && m.tutorDni === clienteEncontrado.nroDoc) ||
        (m.tutorNombre || '').toLowerCase().includes(clienteEncontrado.nombres.toLowerCase())
      );
    } else {
      this.mascotasDelCliente = [{
        id: Date.now(),
        nombre: p.paciente,
        especie: p.especie,
        raza: p.raza || '',
        sexo: 'Hembra',
        edadAprox: '',
        pesoKg: 0,
        color: '',
        esterilizado: false,
        tutorNombre: p.propietario,
        tutorDni: '',
        tutorTelefono: p.telefono || '',
        direccion: '',
        distrito: '',
        estado: 'Activo'
      }];
    }
    this.formSala.mascota = p.paciente;
    this.showModalAgregar = true;
  }

  async generarIngresoSala(): Promise<void> {
    if (!this.formSala.cliente || !this.formSala.mascota) {
      this.onNotificar.emit('Por favor selecciona primero el cliente y luego su mascota.');
      return;
    }
    if (this.tiposSeleccionados.length === 0) {
      this.onNotificar.emit('Por favor selecciona al menos un tipo de servicio.');
      return;
    }
    if (this.isTipoSeleccionado('MEDICO') && this.serviciosMedicoSeleccionados.length === 0) {
      this.onNotificar.emit('Selecciona al menos un servicio médico.');
      return;
    }
    if (this.isTipoSeleccionado('GROOMING') && this.serviciosGroomingSeleccionados.length === 0) {
      this.onNotificar.emit('Selecciona al menos un servicio de grooming.');
      return;
    }
    if (this.isTipoSeleccionado('MOVILIDAD') && this.serviciosMovilidadSeleccionados.length === 0) {
      this.onNotificar.emit('Selecciona el servicio Traslado en Movilidad.');
      return;
    }

    this.actualizarResumenServiciosPorTipos();
    this.formSala.fechaAtencion = this.formatearFechaHoraSala();

    if (this.editandoSalaId !== null) {
      const idx = this.counterState.salaEspera.findIndex(item => item.id === this.editandoSalaId);
      if (idx !== -1) {
        const prev = this.counterState.salaEspera[idx];
        this.counterState.salaEspera[idx] = {
          ...prev,
          fechaRegistro: this.formSala.fechaAtencion,
          paciente: this.formSala.mascota,
          especie: this.formSala.especie,
          raza: this.formSala.raza,
          propietario: this.formSala.cliente,
          telefono: this.formSala.telefono,
          medicoAsignado: this.formSala.medicoAsignado,
          tipoAtencion: this.formSala.tipoAtencion,
          salaAsignada: this.formSala.salaAsignada,
          notas: this.formSala.notas
        };
        await this.counterState.syncActualizarSalaEspera(
          prev.id,
          prev.estado,
          this.formSala.notas,
          {
            tipoAtencion: this.formSala.tipoAtencion,
            salaAsignada: this.formSala.salaAsignada,
            medicoAsignado: this.formSala.medicoAsignado
          }
        );
      }
      this.editandoSalaId = null;
      this.showModalAgregar = false;
      this.onNotificar.emit(`Atención en sala de "${this.formSala.mascota}" actualizada.`);
      return;
    }

    const nuevoOrden = this.counterState.salaEspera.length + 1;
    const nuevo: PacienteSalaEspera = {
      id: Date.now(),
      ordenLlegada: nuevoOrden,
      fechaRegistro: this.formSala.fechaAtencion,
      paciente: this.formSala.mascota,
      especie: this.formSala.especie,
      raza: this.formSala.raza,
      propietario: this.formSala.cliente,
      telefono: this.formSala.telefono,
      medicoAsignado: this.formSala.medicoAsignado,
      estado: 'En espera',
      tipoAtencion: this.formSala.tipoAtencion,
      salaAsignada: this.formSala.salaAsignada,
      notas: this.formSala.notas
    };

    this.counterState.salaEspera.unshift(nuevo);
    const okSala = await this.counterState.syncGuardarSalaEspera(nuevo);
    if (!okSala) {
      this.counterState.salaEspera = this.counterState.salaEspera.filter(s => s !== nuevo);
      return;
    }

    const especieCita: 'Perro' | 'Gato' =
      (this.formSala.especie || '').toLowerCase().includes('fel') || (this.formSala.especie || '').toLowerCase().includes('gat')
        ? 'Gato'
        : 'Perro';
    const horaLlegadaStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const fechaCita = this.formSala.fechaSolo || this.counterState.getFechaHoyISO();
    const horaCita = this.formSala.horaSolo || '09:00';
    const requiereMovilidad = this.isTipoSeleccionado('MOVILIDAD');

    const calcularPrecioLista = (nombres: string[], fallback: number): number => {
      const sum = nombres.reduce((acc, sName) => {
        const srv = this.serviciosCatalogo.find(s => s.nombre === sName);
        return acc + (Number(srv?.precio) || 0);
      }, 0);
      return sum > 0 ? sum : fallback;
    };

    let seedId = Date.now() + 1;

    if (this.isTipoSeleccionado('MEDICO')) {
      const srvMedicoStr = this.serviciosMedicoSeleccionados.join(', ');
      const citaMedica = {
        id: seedId++,
        tipo: 'MEDICA' as const,
        fecha: fechaCita,
        hora: horaCita,
        paciente: this.formSala.mascota,
        especie: especieCita,
        raza: this.formSala.raza || '-',
        tutor: this.formSala.cliente,
        telefono: this.formSala.telefono || '',
        servicio: srvMedicoStr,
        responsable: 'Médico Veterinario',
        estado: 'LLEGO' as const,
        precio: calcularPrecioLista(this.serviciosMedicoSeleccionados, 35),
        requiereMovilidad,
        observacion: this.formSala.notas || '',
        horaLlegada: horaLlegadaStr
      };
      this.counterState.citas.unshift(citaMedica);
      await this.counterState.syncGuardarCita(citaMedica);
    }

    if (this.isTipoSeleccionado('GROOMING')) {
      const srvGroomStr = this.serviciosGroomingSeleccionados.join(', ');
      const citaGroom = {
        id: seedId++,
        tipo: 'GROOMING' as const,
        fecha: fechaCita,
        hora: horaCita,
        paciente: this.formSala.mascota,
        especie: especieCita,
        raza: this.formSala.raza || '-',
        tutor: this.formSala.cliente,
        telefono: this.formSala.telefono || '',
        servicio: srvGroomStr,
        responsable: 'Groomer',
        estado: 'LLEGO' as const,
        precio: calcularPrecioLista(this.serviciosGroomingSeleccionados, 40),
        requiereMovilidad,
        observacion: this.formSala.notas || '',
        horaLlegada: horaLlegadaStr
      };
      this.counterState.citas.unshift(citaGroom);
      await this.counterState.syncGuardarCita(citaGroom);

      const ficha = {
        id_ficha: seedId++,
        id_cita: citaGroom.id,
        id_groomer: 0,
        groomerNombre: 'Groomer',
        paciente: this.formSala.mascota,
        especie: especieCita,
        raza: this.formSala.raza || '',
        tutor: this.formSala.cliente,
        telefono: this.formSala.telefono || '',
        especificacion_corte: srvGroomStr,
        indicaciones_recepcion: this.formSala.notas || '',
        estado: 'EN_ESPERA' as const,
        estacion: 'En Canil',
        horaCita,
        horaLlegada: horaLlegadaStr
      };
      this.counterState.fichasGrooming.unshift(ficha);
      await this.counterState.syncGuardarFichaGrooming(ficha);
    }

    if (this.isTipoSeleccionado('MOVILIDAD')) {
      const precioTraslado = this.precioTrasladoMovilidad;
      const srvMovStr = this.serviciosMovilidadSeleccionados[0] || 'Traslado (incluye citas y recojo a domicilio)';
      const citaMov = {
        id: seedId++,
        tipo: 'MOVILIDAD' as const,
        fecha: fechaCita,
        hora: horaCita,
        paciente: this.formSala.mascota,
        especie: especieCita,
        raza: this.formSala.raza || '-',
        tutor: this.formSala.cliente,
        telefono: this.formSala.telefono || '',
        servicio: srvMovStr,
        responsable: 'Movilidad',
        estado: 'LLEGO' as const,
        precio: precioTraslado,
        requiereMovilidad: true,
        observacion: this.formSala.notas || '',
        horaLlegada: horaLlegadaStr
      };
      this.counterState.citas.unshift(citaMov);
      await this.counterState.syncGuardarCita(citaMov);

      const parada = {
        id_parada: seedId++,
        id_cita: citaMov.id,
        orden: this.counterState.hojaRutaChofer.length + 1,
        tipo: 'RECOJO' as const,
        paciente: this.formSala.mascota,
        especie: especieCita,
        raza: this.formSala.raza || '',
        tutor: this.formSala.cliente,
        telefono: this.formSala.telefono || '',
        direccion: this.clienteSeleccionado?.direccion || 'Por confirmar',
        distrito: this.clienteSeleccionado?.distrito || 'La Perla',
        referencia: this.clienteSeleccionado?.referenciaDireccion || '',
        hora_estimada: horaCita,
        estado: 'PENDIENTE' as const,
        servicio_origen: srvMovStr,
        monto_cobro: precioTraslado,
        estado_pago: 'PENDIENTE_COBRO' as const,
        indicaciones_counter: this.formSala.notas || ''
      };
      this.counterState.hojaRutaChofer.push(parada);
      await this.counterState.syncGuardarParadaRuta(parada);
    }

    this.showModalAgregar = false;
    this.onNotificar.emit(`"${nuevo.paciente}" registrado en ${this.formSala.salaAsignada} y sincronizado en tiempo real.`);
  }

  async cambiarEstado(p: PacienteSalaEspera, nuevoEstado: 'En espera' | 'En atención' | 'Atendido'): Promise<void> {
    p.estado = nuevoEstado;
    this.menuOpcionesId = null;
    await this.counterState.syncActualizarSalaEspera(p.id, nuevoEstado, p.notas);

    const citasMatch = this.counterState.citas.filter(
      c => c.paciente.toLowerCase() === (p.paciente || '').toLowerCase() &&
           c.tutor.toLowerCase() === (p.propietario || '').toLowerCase() &&
           c.estado !== 'CANCELADA'
    );
    const nuevoEstCita = nuevoEstado === 'En atención' ? 'EN_ATENCION' : (nuevoEstado === 'Atendido' ? 'FINALIZADA' : 'LLEGO');
    for (const citaMatch of citasMatch) {
      citaMatch.estado = nuevoEstCita;
      await this.counterState.syncActualizarCita(citaMatch.id, { estado: nuevoEstCita });
    }

    if (nuevoEstado === 'Atendido' && citasMatch.length === 0) {
      const areaLow = (p.salaAsignada || '').toLowerCase();
      const tipo: 'MEDICA' | 'GROOMING' | 'MOVILIDAD' =
        areaLow.includes('baño') || areaLow.includes('groom') ? 'GROOMING' : (areaLow.includes('movil') ? 'MOVILIDAD' : 'MEDICA');
      const nuevaCitaFinal = {
        id: Date.now(),
        tipo,
        fecha: this.counterState.getFechaHoyISO(),
        hora: this.extraerHoraSala(p.fechaRegistro) || '09:00',
        paciente: p.paciente,
        especie: ((p.especie || '').toLowerCase().includes('fel') || (p.especie || '').toLowerCase().includes('gat') ? 'Gato' : 'Perro') as 'Perro' | 'Gato',
        raza: p.raza || '-',
        tutor: p.propietario,
        telefono: p.telefono || '',
        servicio: p.tipoAtencion || 'Atención en Sala',
        responsable: p.medicoAsignado || 'Área de Atención',
        estado: 'FINALIZADA' as const,
        precio: 35,
        requiereMovilidad: tipo === 'MOVILIDAD' || areaLow.includes('movil'),
        observacion: p.notas || ''
      };
      this.counterState.citas.unshift(nuevaCitaFinal);
      await this.counterState.syncGuardarCita(nuevaCitaFinal);
    }

    this.counterState.stateUpdated$.next();
    this.onNotificar.emit(
      nuevoEstado === 'Atendido'
        ? `"${p.paciente}" marcado como Atendido y enviado a Listado.`
        : `Paciente "${p.paciente}" cambiado a estado: ${nuevoEstado}`
    );
  }

  abrirCuentaActiva(p: PacienteSalaEspera): void {
    this.menuOpcionesId = null;
    if (p.estado === 'Atendido') {
      this.onNotificar.emit(`La cuenta de "${p.paciente}" ya figura como Cuenta Pagada.`);
      return;
    }

    let cuenta = this.counterState.cuentasActivas.find(c =>
      c.id_orden === p.id ||
      (c.paciente.toLowerCase() === p.paciente.toLowerCase() && c.tutor.toLowerCase() === p.propietario.toLowerCase())
    );

    if (!cuenta) {
      const clienteObj = this.counterState.clientes.find(c =>
        `${c.nombres} ${c.apellidos}`.trim().toLowerCase() === p.propietario.toLowerCase()
      );
      const serviciosLista = (p.tipoAtencion || '').split(',').map(s => s.trim()).filter(Boolean);
      const detalles = (serviciosLista.length > 0 ? serviciosLista : ['Consulta General']).map(nombreSrv => {
        const srvCat = this.serviciosCatalogo.find(s => s.nombre.toLowerCase() === nombreSrv.toLowerCase());
        return {
          item: nombreSrv,
          tipo: 'Servicio' as const,
          precio: srvCat ? Number(srvCat.precio) || 0 : 0,
          cantidad: 1
        };
      });
      const total = detalles.reduce((acc, d) => acc + d.precio * d.cantidad, 0);

      cuenta = {
        id_orden: p.id,
        paciente: p.paciente,
        tutor: p.propietario,
        dni: clienteObj?.nroDoc || 'Sin DNI',
        origen: p.salaAsignada || 'Sala de Espera',
        estado: 'PRECARGADA',
        total,
        creadoEn: this.extraerHoraSala(p.fechaRegistro),
        detalles
      };
      this.counterState.cuentasActivas.unshift(cuenta);
      this.counterState.syncGuardarCuentaActiva(cuenta);
    }

    this.onIrACuentaActiva.emit(cuenta.id_orden);
  }

  async eliminarDeSala(p: PacienteSalaEspera): Promise<void> {
    this.menuOpcionesId = null;
    const prev = this.counterState.salaEspera;
    this.counterState.salaEspera = this.counterState.salaEspera.filter(item => item.id !== p.id);
    const ok = await this.counterState.syncEliminarSalaEspera(p.id);
    if (!ok) {
      this.counterState.salaEspera = prev;
      return;
    }
    this.onNotificar.emit(`Paciente "${p.paciente}" eliminado de la Sala de Espera y la base de datos.`);
  }

  abrirDetalleSala(p: PacienteSalaEspera): void {
    this.pacienteDetalleSeleccionado = p;
    this.menuOpcionesId = null;
    this.showModalDetalleSala = true;
  }

  extraerFechaSala(fechaStr: string): string {
    const raw = (fechaStr || '').trim();
    if (!raw) return '—';
    return raw.split(' ')[0] || raw;
  }

  extraerHoraSala(fechaStr: string): string {
    const raw = (fechaStr || '').trim();
    if (!raw) return '—';
    const parts = raw.split(' ');
    return parts.length > 1 ? parts.slice(1).join(' ') : '—';
  }

  obtenerAreasSala(p: PacienteSalaEspera): Array<'Médico' | 'Grooming' | 'Movilidad'> {
    const sala = (p.salaAsignada || '').toLowerCase();
    const tipo = (p.tipoAtencion || '').toLowerCase();
    const areas: Array<'Médico' | 'Grooming' | 'Movilidad'> = [];
    if (sala.includes('médica') || sala.includes('medica') || tipo.includes('consult') || tipo.includes('vacun') || tipo.includes('cirug')) {
      areas.push('Médico');
    }
    if (sala.includes('baño') || sala.includes('groom') || sala.includes('tina') || tipo.includes('baño') || tipo.includes('corte') || tipo.includes('groom')) {
      areas.push('Grooming');
    }
    if (sala.includes('movil') || tipo.includes('traslado') || tipo.includes('movil') || tipo.includes('recojo')) {
      areas.push('Movilidad');
    }
    if (areas.length === 0) areas.push('Médico');
    return areas;
  }

  obtenerServiciosListaSala(p: PacienteSalaEspera): string[] {
    return (p.tipoAtencion || '')
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);
  }

  obtenerAreaSala(p: PacienteSalaEspera): string {
    return this.obtenerAreasSala(p).join(' + ');
  }

  exportar(tipo: 'PDF' | 'EXCEL'): void {
    this.closeAllDropdowns();
    const lista = this.pacientesFiltrados;
    const enEspera = lista.filter(p => p.estado === 'En espera').length;
    const enAtencion = lista.filter(p => p.estado === 'En atención').length;
    const atendidos = lista.filter(p => p.estado === 'Atendido').length;
    this.exportContable.exportar({
      titulo: 'Cuadro Comparativo Contable — Sala de Espera',
      subtitulo: 'Control de flujo de pacientes en clínica, grooming y espera',
      modulo: 'RECEPCIÓN · SALA DE ESPERA',
      archivoBase: 'sala_espera_contable',
      formato: tipo,
      resumenComparativo: [
        { concepto: 'Total Pacientes en Sala (Filtrados)', actual: lista.length, anterior: lista.length, variacionPct: '0.0%', participacionPct: '100.0%', observacion: 'Flujo del día' },
        { concepto: 'En Espera', actual: enEspera, anterior: enEspera, variacionPct: '0.0%', participacionPct: lista.length ? `${((enEspera / lista.length) * 100).toFixed(1)}%` : '0.0%', observacion: 'Pendientes de ingreso' },
        { concepto: 'En Atención Activa', actual: enAtencion, anterior: enAtencion, variacionPct: '0.0%', participacionPct: lista.length ? `${((enAtencion / lista.length) * 100).toFixed(1)}%` : '0.0%', observacion: 'Consultorio / Tina' },
        { concepto: 'Atendidos Completados', actual: atendidos, anterior: atendidos, variacionPct: '0.0%', participacionPct: lista.length ? `${((atendidos / lista.length) * 100).toFixed(1)}%` : '0.0%', observacion: 'Listos para caja' }
      ],
      detalleHeaders: ['Orden', 'Fecha/Hora', 'Paciente', 'Especie', 'Tutor', 'Teléfono', 'Área/Servicio', 'Responsable', 'Estado'],
      detalleRows: lista.map(p => [p.ordenLlegada, p.fechaRegistro, p.paciente, p.especie, p.propietario, p.telefono || '—', p.tipoAtencion, p.medicoAsignado, p.estado]),
      detalleTotales: ['TOTAL SALA DE ESPERA', '', `${lista.length} pacientes`, '', '', '', `${enEspera} espera`, `${enAtencion} atenc.`, `${atendidos} fin.`]
    });
    this.onNotificar.emit(`Sala de Espera exportada en ${tipo === 'EXCEL' ? 'Excel (.xlsx)' : 'PDF'} contable.`);
  }
}
