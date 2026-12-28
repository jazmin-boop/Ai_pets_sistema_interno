import { Component, OnInit, OnDestroy, AfterViewInit, ViewChild, NgZone, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import * as XLSX from 'xlsx';
import { supabase } from '../../services/supabase/supabase.config';
import { SupabaseProductsService } from '../../services/supabase/supabase-products.service';
import { SupabaseAuthService, UserSession } from '../../services/supabase/supabase-auth.service';
import { VentasService } from '../../services/ventas/ventas.service';
import { ServiciosAdminService, esProductoFisico, esCategoriaServicioValida } from '../../services/servicios/servicios-admin.service';
import { ServicioVeterinario } from '../../models/servicio.model';
import { Producto } from '../../models/producto.model';
import { CounterStateService } from '../../services/counter-state.service';
import { ExportContableService } from '../../services/export-contable.service';
import { 
  MascotaRegistro, 
  ClienteTutor, 
  CitaAgendaCounter, 
  CartItemPOS, 
  CuentaActivaCobro, 
  ComprobanteEmitido, 
  PresupuestoCirugia, 
  MovimientoCajaFlujo, 
  ProveedorEmpresa, 
  OrdenCompraItem,
  FichaGrooming
} from '../../models/counter-panel.models';

import { PanelPosComponent } from './modules/panel-pos/panel-pos';
import { PanelMascotasComponent } from './modules/panel-mascotas/panel-mascotas';
import { PanelClientesComponent } from './modules/panel-clientes/panel-clientes';
import { PanelClienteDetalleComponent } from './modules/panel-cliente-detalle/panel-cliente-detalle';
import { PanelAgendasComponent } from './modules/panel-agendas/panel-agendas';
import { PanelCajaComponent } from './modules/panel-caja/panel-caja';
import { PanelInventarioComponent } from './modules/panel-inventario/panel-inventario';
import { PanelBanosCortesComponent } from './modules/panel-banos-cortes/panel-banos-cortes';
import { PanelFichaMascotaComponent } from './modules/panel-ficha-mascota/panel-ficha-mascota';
import { PanelObservacionesComponent } from './modules/panel-observaciones/panel-observaciones';
import { PanelMedicoDashboardComponent } from './modules/panel-medico-dashboard/panel-medico-dashboard';
import { PanelMedicoAgendaComponent } from './modules/panel-medico-agenda/panel-medico-agenda';
import { PanelMedicoAtencionComponent } from './modules/panel-medico-atencion/panel-medico-atencion';
import { PanelMedicoLaboratorioComponent } from './modules/panel-medico-laboratorio/panel-medico-laboratorio';
import { PanelChoferRutaComponent } from './modules/panel-chofer-ruta/panel-chofer-ruta';
import { PanelChoferCalendarioComponent } from './modules/panel-chofer-calendario/panel-chofer-calendario';
import { PanelChoferEntregasComponent } from './modules/panel-chofer-entregas/panel-chofer-entregas';
import { PanelChoferObservacionesComponent } from './modules/panel-chofer-observaciones/panel-chofer-observaciones';
import { PanelSalaEsperaComponent } from './modules/panel-sala-espera/panel-sala-espera';
import { PanelRecepcionEventosComponent } from './modules/panel-recepcion-eventos/panel-recepcion-eventos';
import { PanelAdminDashboardComponent } from './modules/panel-admin-dashboard/panel-admin-dashboard';
import { PanelSugerenciasComponent } from './modules/panel-sugerencias/panel-sugerencias';

@Component({
  selector: 'app-panel',
  standalone: true,
  imports: [
    CommonModule, 
    FormsModule,
    PanelPosComponent,
    PanelMascotasComponent,
    PanelClientesComponent,
    PanelClienteDetalleComponent,
    PanelAgendasComponent,
    PanelCajaComponent,
    PanelInventarioComponent,
    PanelBanosCortesComponent,
    PanelFichaMascotaComponent,
    PanelObservacionesComponent,
    PanelMedicoDashboardComponent,
    PanelMedicoAgendaComponent,
    PanelMedicoAtencionComponent,
    PanelMedicoLaboratorioComponent,
    PanelChoferRutaComponent,
    PanelChoferCalendarioComponent,
    PanelChoferEntregasComponent,
    PanelChoferObservacionesComponent,
    PanelSalaEsperaComponent,
    PanelRecepcionEventosComponent,
    PanelAdminDashboardComponent,
    PanelSugerenciasComponent
  ],
  templateUrl: './panel.html',
  styleUrl: './panel.css',
})
export class Panel implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild(PanelPosComponent) posComp?: PanelPosComponent;
  private modalObserver?: MutationObserver;
  private modalCheckRaf: number | null = null;
  private ngZone = inject(NgZone);
  products: Producto[] = [];
  currentUser: UserSession | null = null;
  isLoading = true;
  isSeeding = false;
  seedProgress = { done: 0, total: 0 };
  successToast: string | null = null;
  errorToast: string | null = null;

  // Filtros y Búsqueda
  searchQuery = '';
  menuOpcionesProductoId: string | number | null = null;
  menuOpcionesServicioId: string | number | null = null;
  showProdFiltrosDropdown = false;
  showProdExportarDropdown = false;
  showProdOpcionesDropdown = false;
  showServFiltrosDropdown = false;
  showServExportarDropdown = false;
  showServOpcionesDropdown = false;
  selectedCategory = 'TODAS';
  selectedStockFilter = 'TODOS';
  categories = ['TODAS', 'ALIMENTOS', 'ACCESORIOS', 'HIGIENE', 'ANTIPARASITARIO', 'TRANSPORTADOR'];

  // Paginación
  currentPage = 1;
  pageSize = 12;

  // Modal Crear / Editar
  showModal = false;
  isEditing = false;
  isSaving = false;
  isUploadingImage = false;
  imagePreview = '';
  customCategory = '';
  isPerishableSelection = false;

  // Modal Ver Detalle (Ojito)
  showDetailModal = false;
  viewingProduct: Producto | null = null;

  // Modal Eliminar Producto
  showDeleteModal = false;
  productToDelete: Producto | null = null;
  isDeleting = false;

  activeProduct: Partial<Producto> = {
    nombre: '',
    precio: 0,
    categoria: 'ACCESORIOS',
    marca: '',
    fechaVencimiento: '',
    stock: 15,
    disponible: true,
    imagen: 'logo.png',
    descripcion: '',
    oferta: false,
    descuento: 0,
    destacado: false
  };

  // Pestañas del Panel Counter / Groomer
  activePanelTab: 
    | 'admin_dashboard'
    | 'recepcion_sala_espera'
    | 'recepcion_calendario'
    | 'recepcion_listado'
    | 'recepcion_recordatorios'
    | 'productos'
    | 'productos_proveedores'
    | 'productos_compras'
    | 'servicios'
    | 'pacientes_mascotas'
    | 'pacientes_clientes'
    | 'cliente_detalle'
    | 'agenda_medica'
    | 'agenda_grooming'
    | 'agenda_movilidad'
    | 'caja_pos'
    | 'caja_auditoria'
    | 'caja_cuentas'
    | 'caja_comprobantes'
    | 'caja_presupuestos'
    | 'caja_cuadre'
    | 'caja_movimientos'
    // Pestañas exclusivas de Groomer
    | 'grooming_dashboard'
    | 'grooming_banos'
    | 'grooming_banos_cortes'
    | 'grooming_programadas'
    | 'grooming_observaciones'
    | 'grooming_agenda_hoy'
    | 'grooming_agenda_programadas'
    | 'grooming_ficha_mascota'
    | 'grooming_ficha'
    // Pestañas exclusivas de Médico Veterinario
    | 'medico_dashboard'
    | 'medico_agenda_hoy'
    | 'medico_agenda_programadas'
    | 'medico_pacientes'
    | 'medico_historias'
    | 'medico_atencion'
    | 'medico_lab_ordenes'
    | 'medico_lab_resultados'
    | 'medico_lab_instituciones'
    // Pestañas exclusivas de Chofer / Movilidad Pet Taxi
    | 'chofer_dashboard'
    | 'chofer_ruta'
    | 'chofer_recojos'
    | 'chofer_calendario_hoy'
    | 'chofer_calendario_programadas'
    | 'chofer_entregas'
    | 'chofer_observaciones'
    | 'chofer_ficha_mascota'
    | 'chofer_directorio'
    | 'chofer_observaciones_lista'
    | 'sugerencias_area' = 'caja_pos';

  // Ficha de grooming seleccionada para ver en PanelFichaMascotaComponent
  fichaGroomingSeleccionada: FichaGrooming | null = null;
  // Paciente seleccionado para atención médica
  pacienteSeleccionadoAtencion: MascotaRegistro | null = null;
  // Mascota directa para abrir Historia Clínica en panel-mascotas
  mascotaDirectaNombreMedico: string | null = null;
  // Cliente seleccionado para ver en detalle (Ficha Propietario Vetpraxis)
  clienteSeleccionadoDetalle: ClienteTutor | null = null;

  mobileSidebarOpen = false;
  sidebarCollapsed = false;
  isNewClientMode = false;

  abrirDetalleCliente(c: ClienteTutor): void {
    this.clienteSeleccionadoDetalle = c;
    this.isNewClientMode = false;
    this.activePanelTab = 'cliente_detalle';
  }

  abrirCrearNuevoCliente(): void {
    this.clienteSeleccionadoDetalle = {
      id: Date.now(),
      nombres: '',
      apellidos: '',
      tipoDoc: 'DNI',
      nroDoc: '',
      telefono: '',
      telefonoSecundario: '',
      email: '',
      direccion: '',
      distrito: 'La Perla',
      departamento: 'LIMA',
      provincia: 'LIMA',
      prefijoTelefonico: '+51',
      colorAsignado: '#23b7e5',
      emailConfirmado: false,
      suscritoWhatsApp: true,
      suscritoEmail: false,
      observaciones: '',
      creadoEn: '12-11-2026',
      totalGastado: 0,
      cantMascotas: 0,
      estado: 'Activo'
    };
    this.isNewClientMode = true;
    this.activePanelTab = 'cliente_detalle';
  }

  volverAClientes(): void {
    this.activePanelTab = 'pacientes_clientes';
    this.isNewClientMode = false;
  }

  irAClientePorNombre(nombre: string): void {
    const found = this.counterState.clientes.find(c => 
      `${c.nombres} ${c.apellidos}`.toLowerCase().includes(nombre.toLowerCase()) ||
      nombre.toLowerCase().includes(c.nombres.toLowerCase())
    );
    if (found) {
      this.abrirDetalleCliente(found);
    } else {
      this.activePanelTab = 'pacientes_clientes';
    }
  }

  verMascotasDeCliente(c: ClienteTutor): void {
    this.activePanelTab = 'pacientes_mascotas';
  }

  abrirNuevaMascotaParaCliente(c: ClienteTutor): void {
    this.activePanelTab = 'pacientes_mascotas';
  }

  recargarDatos(): void {
    this.productsService.refresh().then(list => {
      this.products = list;
    });
    this.cargarServiciosCatalogo();
    this.counterState.hidratarDesdeSupabase();
    this.showToast('Datos sincronizados con Supabase');
  }

  toggleSidebarCollapsed(): void {
    this.sidebarCollapsed = !this.sidebarCollapsed;
  }

  // Menús desplegables del Sidebar (Counter vs Groomer vs Médico vs Chofer)
  sidebarMenuOpen: { [key: string]: boolean } = {
    // Menús Chofer
    chofer_ruta: true,
    chofer_calendario: true,
    chofer_entregas: true,
    chofer_observaciones: true,
    // Menús Médico
    medico_agenda: true,
    medico_pacientes: true,
    medico_lab: true,
    // Menús Grooming
    grooming_estetica: true,
    grooming_observaciones: true,
    grooming_agenda: true,
    grooming_mascotas: true,
    // Menú Recepción Counter
    recepcion: true,
    // Menús Counter
    caja: true,
    clientes: true,
    pacientes: true,
    agendas: false,
    servicios: false,
    productos: false
  };

  toggleSidebarMenu(menu: string): void {
    this.sidebarMenuOpen[menu] = !this.sidebarMenuOpen[menu];
  }

  setPanelTab(tab: any): void {
    this.activePanelTab = tab;
    this.mobileSidebarOpen = false;
    if (tab === 'medico_pacientes' || tab === 'medico_historias') {
      this.mascotaDirectaNombreMedico = null;
    }
    if (tab === 'caja_cuentas') {
      this.counterState.cuentaActivaFiltroId = null;
    }
    if (tab === 'servicios') {
      this.cargarServiciosCatalogo();
    }
  }

  irACuentaActivaDesdeSala(idOrden: number): void {
    this.counterState.cuentaActivaFiltroId = idOrden;
    this.activePanelTab = 'caja_cuentas';
    this.mobileSidebarOpen = false;
  }

  // ========================================================
  // 1. PACIENTES: MASCOTAS Y CLIENTES (CRUD ESTILO PRODUCTOS)
  // ========================================================
  mascotasSearchQuery = '';
  mascotasFiltroEspecie = 'TODAS';
  mascotasFiltroEstado = 'TODOS';
  mascotasCurrentPage = 1;
  mascotasPageSize = 8;
  showModalMascota = false;
  isEditingMascota = false;
  showDeleteMascotaModal = false;
  mascotaToDelete: MascotaRegistro | null = null;
  mascotaForm: MascotaRegistro = {
    id: 0,
    nombre: '',
    especie: 'Perro',
    raza: '',
    sexo: 'M',
    edadAprox: '1 año',
    pesoKg: 5,
    color: '',
    esterilizado: false,
    tutorNombre: '',
    tutorDni: '',
    tutorTelefono: '',
    direccion: '',
    distrito: 'La Perla',
    estado: 'ACTIVA'
  };

  clientesSearchQuery = '';
  showModalCliente = false;
  isEditingCliente = false;
  clienteForm: ClienteTutor = {
    id: 0,
    tipoDoc: 'DNI',
    nroDoc: '',
    nombres: '',
    apellidos: '',
    telefono: '',
    email: '',
    direccion: '',
    distrito: 'La Perla',
    cantMascotas: 1,
    totalGastado: 0,
    creadoEn: ''
  };

  // ========================================================
  // 2. AGENDAS (Citas Médicas, Grooming, Movilidad)
  // Calendario Google + Botón Agregar Cita (Modal Reciclado)
  // ========================================================
  agendaSelectedFecha = new Date().toISOString().slice(0, 10);
  diasSemanaCalendario = [
    { dia: 'Lun', num: '10', activo: false },
    { dia: 'Mar', num: '11', activo: false },
    { dia: 'Mié', num: '12', numCompleto: '2026-11-12', activo: true },
    { dia: 'Jue', num: '13', activo: false },
    { dia: 'Vie', num: '14', activo: false },
    { dia: 'Sáb', num: '15', activo: false },
    { dia: 'Dom', num: '16', activo: false }
  ];
  bloquesHorariosCalendario = [
    '08:00 AM', '09:00 AM', '10:00 AM', '11:00 AM', '12:00 PM', 
    '02:00 PM', '03:00 PM', '04:00 PM', '05:00 PM', '06:00 PM'
  ];

  showModalAgendarCita = false;
  isEditingCita = false;
  tipoAgendaActivaModal: 'MEDICA' | 'GROOMING' | 'MOVILIDAD' = 'MEDICA';
  citaForm: CitaAgendaCounter = {
    id: 0,
    tipo: 'MEDICA',
    fecha: new Date().toISOString().slice(0, 10),
    hora: '09:00 - 09:30',
    paciente: '',
    especie: 'Perro',
    raza: '',
    tutor: '',
    telefono: '',
    servicio: 'CONSULTA PERLA',
    responsable: 'Dr. Carlos Mendoza',
    estado: 'PROGRAMADA',
    precio: 20.00,
    requiereMovilidad: false,
    observacion: ''
  };

  // ========================================================
  // 3. CAJA POS (MOSTRADOR RESTODASH - IMAGEN 1)
  // 4 KPIs, Catálogo Centro con Chips, Comanda Derecha
  // ========================================================
  kpiVentasHoy = 1250.00;
  kpiTotalOrdenes = 32;
  kpiTotalClientes = 28;
  kpiTotalDue = 320.50;

  posSearchQuery = '';
  posCategoryFilter = 'TODOS';
  posCategories = ['TODOS', 'POPULARES', 'MEDICAMENTOS', 'VACUNAS', 'ALIMENTOS', 'ACCESORIOS', 'GROOMING', 'CIRUGIAS'];
  cartPOS: CartItemPOS[] = [
    {
      id: 'p-1',
      nombre: 'SIMPARICA 10-20 KG',
      precio: 58.00,
      cantidad: 1,
      imagen: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=120&auto=format&fit=crop&q=80',
      categoria: 'MEDICAMENTOS',
      tipo: 'producto'
    },
    {
      id: 's-1',
      nombre: 'BAÑO SIMPLE RAZA GRANDE PELO LARGO',
      precio: 45.00,
      cantidad: 1,
      imagen: 'https://images.unsplash.com/photo-1516734212186-a967f81ad0d7?w=120&auto=format&fit=crop&q=80',
      categoria: 'GROOMING',
      tipo: 'servicio'
    }
  ];
  posNotaAdicional = '';
  posDescuento = 0.00;

  // Modal Cobro POS
  showModalCobroPOS = false;
  posMetodoPago: 'Efectivo' | 'Yape' | 'Plin' | 'POS' | 'Transferencia' = 'Yape';
  posTipoComprobante: 'BOLETA' | 'FACTURA' | 'NOTA_VENTA' = 'BOLETA';
  posMontoRecibido = 103.00;
  posNroOperacion = 'OP-782190';

  // ========================================================
  // 4. CAJA: CUADRE, MOVIMIENTOS Y PRESUPUESTOS
  // ========================================================
  cajaEstado: 'ABIERTA' | 'CERRADA' = 'ABIERTA';
  cajaFondoInicial = 150.00;
  cajaIngresosEfectivo = 670.00;
  cajaIngresosDigital = 2460.00;
  cajaEfectivoContado = 820.00;
  cajaObservaciones = '';
  showModalCuadreCaja = false;

  showModalNuevoMovimiento = false;
  movimientoForm: Partial<MovimientoCajaFlujo> = {
    tipo: 'INGRESO',
    canal: 'EFECTIVO',
    motivo: '',
    monto: 0
  };

  comprobanteFiltroTipo = 'TODOS';
  proveedorSearchQuery = '';
  comprasSearchQuery = '';

  // ========================================================
  // GESTIÓN DEL CATÁLOGO DE SERVICIOS VETERINARIOS (VENDEDOR)
  // ========================================================
  serviciosList: ServicioVeterinario[] = [];
  isLoadingServicios = false;
  selectedServicioCategory = 'TODAS';
  serviciosCategories: string[] = ['TODAS', 'GROOMING', 'CIRUGIAS', 'CONSULTAS', 'MOVILIDAD'];
  selectedServicioStockFilter = 'TODOS';
  serviciosSearchQuery = '';
  selectedServicioSede = 'TODAS';
  serviciosCurrentPage = 1;
  serviciosPageSize = 12;

  // Modal Crear / Editar Servicio
  showServicioFormModal = false;
  isEditingServicio = false;
  isSavingServicio = false;
  activeServicio: Partial<ServicioVeterinario> = {
    nombre: '',
    categoria: 'GROOMING',
    precio: 0,
    precioTexto: '',
    sede: 'Todas las Sedes',
    duracionAprox: '45 min',
    descripcion: '',
    disponible: true,
    icono: 'fa-solid fa-scissors'
  };

  // Modal Eliminar Servicio
  showDeleteServicioModal = false;
  servicioToDelete: ServicioVeterinario | null = null;
  isDeletingServicio = false;

  // Modal Ver Detalle de Servicio (Ojito)
  showServicioDetailModal = false;
  viewingServicio: ServicioVeterinario | null = null;

  private productsSub?: Subscription;
  private serviciosSub?: Subscription;
  private syncErrorSub?: Subscription;

  constructor(
    private router: Router,
    private productsService: SupabaseProductsService,
    private authService: SupabaseAuthService,
    private ventasService: VentasService,
    private serviciosAdminService: ServiciosAdminService,
    public counterState: CounterStateService,
    private exportContable: ExportContableService
  ) {}

  adminSeccionActiva: 'DASHBOARD' | 'RECEPCION' | 'CLIENTES' | 'MASCOTAS' | 'CAJA' | 'SERVICIOS' | 'PRODUCTOS' | 'GROOMING' | 'MOVILIDAD' | 'PERSONAL' | 'SUGERENCIAS' = 'DASHBOARD';

  get esRolEjecutivo(): boolean {
    const rol = (this.currentUser?.realRol || this.currentUser?.rol || '').toLowerCase();
    return rol === 'admin';
  }

  get currentRolLabel(): string {
    const rol = (this.currentUser?.rol || 'counter').toLowerCase();
    const labels: Record<string, string> = {
      counter: 'Counter Activo',
      admin: 'Administrador Activo',
      medico: 'Doctor Activo',
      grooming: 'Groomer Activo',
      chofer: 'Chofer Activo'
    };
    return labels[rol] || `${rol.charAt(0).toUpperCase() + rol.slice(1)} Activo`;
  }

  ngOnInit(): void {
    const user = this.authService.getCurrentUser();
    if (!user || user.realRol === 'cliente') {
      this.router.navigate(['/login']);
      return;
    }
    this.currentUser = user;

    if (this.currentUser.rol === 'admin') {
      this.activePanelTab = 'admin_dashboard';
    } else if (this.currentUser.rol === 'chofer') {
      this.activePanelTab = 'chofer_dashboard';
    } else if (this.currentUser.rol === 'medico') {
      this.activePanelTab = 'medico_dashboard';
    } else if (this.currentUser.rol === 'grooming') {
      this.activePanelTab = 'grooming_banos';
    }

    // Sincronizar módulos operativos con PostgreSQL (Supabase)
    this.counterState.hidratarDesdeSupabase();
    this.syncErrorSub = this.counterState.syncError$.subscribe(errMsg => {
      this.showToast(errMsg, true);
    });

    // Cargar productos de Supabase directamente
    this.productsService.refresh().then(list => {
      this.products = list;
      this.isLoading = false;
    });

    // Cargar catálogo de servicios de veterinaria
    this.cargarServiciosCatalogo();

    // Escuchar cambios reactivos en la lista de servicios
    this.serviciosSub = this.serviciosAdminService.servicios$.subscribe(list => {
      if (list) {
        this.serviciosList = list;
        this.isLoadingServicios = false;
      }
    });

    // Escuchar cambios reactivos en la lista de productos
    this.productsSub = this.productsService.getProductsStream().subscribe({
      next: (list) => {
        if (list && list.length > 0) {
          this.products = list;
          this.isLoading = false;
        }
      },
      error: (err) => {
        console.error('Error al cargar productos de Supabase:', err);
        this.isLoading = false;
      }
    });
  }

  ngAfterViewInit(): void {
    this.actualizarEstadoModalGlobal();
    if (typeof MutationObserver !== 'undefined') {
      this.ngZone.runOutsideAngular(() => {
        this.modalObserver = new MutationObserver(() => {
          if (this.modalCheckRaf !== null) cancelAnimationFrame(this.modalCheckRaf);
          this.modalCheckRaf = requestAnimationFrame(() => {
            this.modalCheckRaf = null;
            this.actualizarEstadoModalGlobal();
          });
        });
        this.modalObserver.observe(document.body, {
          childList: true,
          subtree: true
        });
      });
    }
  }

  ngOnDestroy(): void {
    this.productsSub?.unsubscribe();
    this.serviciosSub?.unsubscribe();
    this.syncErrorSub?.unsubscribe();
    this.modalObserver?.disconnect();
    if (this.modalCheckRaf !== null) cancelAnimationFrame(this.modalCheckRaf);
    document.body.classList.remove('aipets-modal-open');
  }

  private actualizarEstadoModalGlobal(): void {
    const selectors = [
      '.fixed.inset-0.z-50',
      '.fixed.inset-0.z-\\[60\\]',
      '.fixed.inset-0.z-\\[9999\\]'
    ].join(',');
    const overlays = Array.from(document.querySelectorAll(selectors)) as HTMLElement[];
    const hasVisibleModal = overlays.some(el => {
      const style = window.getComputedStyle(el);
      return style.display !== 'none' && style.visibility !== 'hidden' && el.offsetParent !== null;
    });
    const hasClass = document.body.classList.contains('aipets-modal-open');
    if (hasVisibleModal !== hasClass) {
      document.body.classList.toggle('aipets-modal-open', hasVisibleModal);
    }
  }

  // Filtrado de productos en tiempo real
  get filteredProducts(): Producto[] {
    const q = this.searchQuery.toLowerCase().trim();
    return this.products.filter(p => {
      const matchName = !q || (p.nombre && p.nombre.toLowerCase().includes(q));
      const matchCat = this.selectedCategory === 'TODAS' || 
        (p.categoria && p.categoria.toUpperCase() === this.selectedCategory.toUpperCase());
      
      let matchStock = true;
      if (this.selectedStockFilter === 'EN_STOCK') {
        matchStock = p.disponible && (p.stock || 0) > 0;
      } else if (this.selectedStockFilter === 'AGOTADOS') {
        matchStock = !p.disponible || (p.stock || 0) <= 0;
      }

      return matchName && matchCat && matchStock;
    });
  }

  // Paginación calculada
  get totalPages(): number {
    return Math.ceil(this.filteredProducts.length / this.pageSize) || 1;
  }

  get pagedProducts(): Producto[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.filteredProducts.slice(start, start + this.pageSize);
  }

  setPage(page: number): void {
    if (page >= 1 && page <= this.totalPages) {
      this.currentPage = page;
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  // Métricas
  get totalCount(): number {
    return this.products.length;
  }

  get inStockCount(): number {
    return this.products.filter(p => p.disponible && (p.stock || 0) > 0).length;
  }

  get outOfStockCount(): number {
    return this.products.filter(p => !p.disponible || (p.stock || 0) <= 0).length;
  }

  // Determinar si una categoría es perecible (comida, medicina, etc.) o no (indumentaria, accesorios)
  isPerishableCategory(cat?: string): boolean {
    if (!cat) return false;
    const c = cat.toUpperCase().trim();
    // No perecibles explícitos
    const nonPerishable = ['ACCESORIOS', 'TRANSPORTADOR', 'ROPA', 'INDUMENTARIA', 'JUGUETES', 'CORREAS'];
    if (nonPerishable.some(np => c.includes(np))) return false;

    // Perecibles
    const perishable = ['ALIMENTO', 'ANTIPARASITARIO', 'HIGIENE', 'MEDICINA', 'FARMACIA', 'PASTA', 'MEDICAMENTO', 'SUPLEMENTO'];
    return perishable.some(p => c.includes(p));
  }

  // Marcas conocidas disponibles para autocompletar
  get knownBrands(): string[] {
    const set = new Set<string>();
    this.products.forEach(p => {
      if (p.marca && p.marca.trim()) set.add(p.marca.trim());
    });
    const defaults = [
      'Ricocan', 'Mimaskot', 'Royal Canin', 'Pro Plan', 'Hills', 
      'Bravecto', 'NexGard', 'Frontline', 'Simparica', 'Cat Chow', 
      'Dog Chow', 'Pedigree', 'Whiskas', 'Canbo', 'Barker', 'Brit Care',
      'Fancy Feast', 'Nutram', 'Taste of the Wild', 'Churu', 'Seresto'
    ];
    defaults.forEach(b => set.add(b));
    return Array.from(set).sort();
  }

  // Estado y alerta de caducidad para el vendedor
  getExpirationInfo(dateStr?: string) {
    if (!dateStr) {
      return {
        hasDate: false,
        status: 'none',
        label: 'Sin fecha registrada',
        badgeClass: 'bg-gray-100 text-gray-500 border border-gray-200',
        icon: 'fa-regular fa-calendar'
      };
    }

    const parts = dateStr.split('-');
    const expDate = parts.length === 3 ? new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])) : new Date(dateStr);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const diffTime = expDate.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
      return {
        hasDate: true,
        status: 'expired',
        label: `Vencido (hace ${Math.abs(diffDays)} días)`,
        badgeClass: 'bg-red-50 text-red-700 border border-red-200',
        icon: 'fa-solid fa-triangle-exclamation text-red-600',
        formattedDate: dateStr
      };
    } else if (diffDays <= 60) {
      return {
        hasDate: true,
        status: 'warning',
        label: `Próximo a vencer (${diffDays} días restantes)`,
        badgeClass: 'bg-amber-50 text-amber-800 border border-amber-200',
        icon: 'fa-solid fa-clock text-amber-600',
        formattedDate: dateStr
      };
    } else {
      return {
        hasDate: true,
        status: 'ok',
        label: `Vigente (${diffDays} días restantes)`,
        badgeClass: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
        icon: 'fa-solid fa-circle-check text-emerald-600',
        formattedDate: dateStr
      };
    }
  }

  // Acciones de Modal Ojito (Ver Detalles)
  openDetailModal(p: Producto): void {
    this.viewingProduct = p;
    this.showDetailModal = true;
  }

  closeDetailModal(): void {
    this.showDetailModal = false;
    this.viewingProduct = null;
  }

  getProductVentas(p: Producto | null): number {
    if (!p) return 0;
    return this.ventasService.getVentasPorProducto(p.id, p.nombre);
  }

  incrementarVentaDirecta(p: Producto | null): void {
    if (!p) return;
    this.ventasService.registrarVenta([{
      id: p.id,
      nombre: p.nombre,
      cantidad: 1,
      precio: p.precio
    }], 'panel_vendedor');
    this.showToast(`+1 venta registrada para "${p.nombre}"`);
  }

  // Acciones de Modal Crear / Editar
  openCreateModal(): void {
    this.isEditing = false;
    this.customCategory = '';
    this.activeProduct = {
      nombre: '',
      precio: 0,
      categoria: 'ACCESORIOS',
      marca: '',
      fechaVencimiento: '',
      stock: 15,
      disponible: true,
      imagen: 'logo.png',
      descripcion: '',
      oferta: false,
      descuento: 0,
      destacado: false
    };
    this.isPerishableSelection = this.isPerishableCategory(this.activeProduct.categoria);
    this.imagePreview = '';
    this.showModal = true;
  }

  onCategoryChange(): void {
    if (this.activeProduct.categoria !== 'OTROS') {
      this.isPerishableSelection = this.isPerishableCategory(this.activeProduct.categoria);
    }
  }

  openEditModal(p: Producto): void {
    this.isEditing = true;
    this.activeProduct = { ...p };
    this.imagePreview = p.imagen || '';

    const stdCategories = ['ALIMENTOS', 'ACCESORIOS', 'HIGIENE', 'ANTIPARASITARIO', 'TRANSPORTADOR'];
    if (p.categoria && !stdCategories.includes(p.categoria.toUpperCase())) {
      this.customCategory = p.categoria;
      this.activeProduct.categoria = 'OTROS';
    } else {
      this.customCategory = '';
    }

    this.isPerishableSelection = !!p.fechaVencimiento || this.isPerishableCategory(p.categoria);
    this.showModal = true;
  }

  closeModal(): void {
    this.showModal = false;
    this.isSaving = false;
    this.isUploadingImage = false;
    this.imagePreview = '';
    this.customCategory = '';
  }

  // Subir imagen desde el modal a Supabase Storage
  async onModalFileChange(event: any): Promise<void> {
    const file = event.target.files?.[0];
    if (!file) return;

    this.isUploadingImage = true;
    try {
      const url = await this.productsService.uploadImage(file);
      this.activeProduct.imagen = url;
      this.imagePreview = url;
      this.showToast('Foto subida a Supabase Storage exitosamente');
    } catch (e) {
      console.error('Error al subir foto:', e);
      this.showToast('Error al subir la imagen a Supabase Storage', true);
    } finally {
      this.isUploadingImage = false;
    }
  }

  // Subir foto rápida directamente desde la fila de la tabla a Supabase Storage
  async onQuickRowFileChange(event: any, p: Producto): Promise<void> {
    const file = event.target.files?.[0];
    if (!file || !p.id) return;

    try {
      this.showToast(`Subiendo foto para ${p.nombre}...`);
      const url = await this.productsService.uploadImage(file);
      await this.productsService.update(p.id, { imagen: url });
      p.imagen = url;
      this.showToast(`Foto actualizada en Supabase para: ${p.nombre}`);
    } catch (e) {
      console.error('Error al subir imagen rápida:', e);
      this.showToast('No se pudo subir la foto a Supabase Storage', true);
    }
  }

  // Guardar Producto (Crear o Editar)
  async saveProduct(): Promise<void> {
    if (!this.activeProduct.nombre?.trim()) {
      this.showToast('El nombre del producto es obligatorio', true);
      return;
    }

    if ((Number(this.activeProduct.precio) || 0) < 0) {
      this.showToast('El precio no puede ser negativo', true);
      return;
    }

    // Procesar categoría personalizada
    let finalCategoria = this.activeProduct.categoria || 'ACCESORIOS';
    if (finalCategoria === 'OTROS') {
      const customTrimmed = this.customCategory.trim().toUpperCase();
      if (!customTrimmed) {
        this.showToast('Por favor escribe el nombre de la nueva categoría', true);
        return;
      }
      finalCategoria = customTrimmed;
    }
    this.activeProduct.categoria = finalCategoria;

    // Si no se marcó como perecible, no guarda fecha de vencimiento
    if (!this.isPerishableSelection) {
      this.activeProduct.fechaVencimiento = '';
    }

    // Asegurar que el stock y la disponibilidad cuadren perfectamente
    const numStock = Number(this.activeProduct.stock) || 0;
    if (numStock <= 0 || !this.activeProduct.disponible) {
      this.activeProduct.stock = 0;
      this.activeProduct.disponible = false;
    } else {
      this.activeProduct.stock = numStock;
      this.activeProduct.disponible = true;
    }

    this.isSaving = true;
    try {
      if (this.isEditing && this.activeProduct.id) {
        await this.productsService.update(this.activeProduct.id, this.activeProduct);
        this.showToast('Producto actualizado correctamente');
      } else {
        await this.productsService.add(this.activeProduct as Omit<Producto, 'id'>);
        this.showToast('Nuevo producto agregado a Supabase');
      }
      this.closeModal();
    } catch (e) {
      console.error('Error al guardar producto:', e);
      this.showToast('Error al guardar en la base de datos', true);
    } finally {
      this.isSaving = false;
    }
  }

  // Modal Eliminar Producto
  openDeleteModal(p: Producto): void {
    this.productToDelete = p;
    this.showDeleteModal = true;
  }

  closeDeleteModal(): void {
    this.showDeleteModal = false;
    this.productToDelete = null;
    this.isDeleting = false;
  }

  async confirmDelete(): Promise<void> {
    if (!this.productToDelete?.id) return;

    this.isDeleting = true;
    try {
      await this.productsService.delete(this.productToDelete.id);
      this.showToast(`Producto "${this.productToDelete.nombre}" eliminado`);
      this.closeDeleteModal();
    } catch (e) {
      console.error('Error al eliminar producto:', e);
      this.showToast('Error al eliminar el producto', true);
    } finally {
      this.isDeleting = false;
    }
  }

  // Compatibilidad
  deleteProduct(p: Producto): void {
    this.openDeleteModal(p);
  }

  // Alternar disponibilidad rápida (cuadrando con stock)
  async toggleDisponibilidad(p: Producto): Promise<void> {
    const isCurrentlyActive = p.disponible && (Number(p.stock) || 0) > 0;
    const nuevoEstado = !isCurrentlyActive;
    const nuevoStock = nuevoEstado ? ((p.stock && p.stock > 0) ? p.stock : 10) : 0;
    try {
      await this.productsService.update(p.id, { 
        disponible: nuevoEstado,
        stock: nuevoStock
      });
      p.disponible = nuevoEstado;
      p.stock = nuevoStock;
      this.showToast(nuevoEstado ? `"${p.nombre}" activado (Stock: ${nuevoStock})` : `"${p.nombre}" marcado como agotado (Stock: 0)`);
    } catch (e) {
      console.error('Error al alternar disponibilidad:', e);
    }
  }

  // ========================================================
  // SUBIR Y MIGRAR ARCHIVO EXCEL (ESTILO GOOGLE DRIVE)
  // ========================================================
  showUploadExcelModal = false;
  uploadTarget: 'productos' | 'servicios' = 'productos';
  selectedFileName = '';
  selectedFileSize = '';
  isParsingExcel = false;
  isUploadingExcel = false;
  uploadError: string | null = null;
  parsedProducts: Partial<Producto>[] = [];
  parsedServicios: ServicioVeterinario[] = [];
  uploadSummary = {
    total: 0,
    newCount: 0,
    existingCount: 0,
    grooming: 0,
    cirugias: 0,
    consultas: 0,
    movilidad: 0
  };

  abrirUploadExcelModal(target: 'productos' | 'servicios'): void {
    this.uploadTarget = target;
    this.selectedFileName = '';
    this.selectedFileSize = '';
    this.uploadError = null;
    this.parsedProducts = [];
    this.parsedServicios = [];
    this.uploadSummary = { total: 0, newCount: 0, existingCount: 0, grooming: 0, cirugias: 0, consultas: 0, movilidad: 0 };
    this.showUploadExcelModal = true;
  }

  cerrarUploadExcelModal(): void {
    this.showUploadExcelModal = false;
    this.isParsingExcel = false;
    this.isUploadingExcel = false;
  }

  descargarPlantillaExcel(): void {
    const wb = XLSX.utils.book_new();
    if (this.uploadTarget === 'productos') {
      const data = [
        ['Nombre', 'Precio', 'Categoria', 'Stock', 'Marca', 'Descripcion', 'Imagen'],
        ['Alimento Pro Plan Adulto 3kg', 95.00, 'ALIMENTOS', 20, 'Purina', 'Alimento balanceado para perros adultos', ''],
        ['Shampoo Clorhexidina 250ml', 45.00, 'FARMACIA', 15, 'VetPlus', 'Shampoo medicado dermatológico', '']
      ];
      const ws = XLSX.utils.aoa_to_sheet(data);
      XLSX.utils.book_append_sheet(wb, ws, 'Productos');
      XLSX.writeFile(wb, 'plantilla_productos_aipets.xlsx');
      this.showToast('Plantilla de Productos descargada.');
    } else {
      const data = [
        ['Nombre', 'Línea', 'Categoría', 'Subcategoría', 'Precio', 'Estado'],
        ['Consulta Veterinaria General', 'CLÍNICA', 'CONSULTAS', 'GENERAL', 40.00, 'activo'],
        ['Baño Medicado Canino', 'PELUQUERÍA', 'GROOMING', 'BAÑO', 50.00, 'activo']
      ];
      const ws = XLSX.utils.aoa_to_sheet(data);
      XLSX.utils.book_append_sheet(wb, ws, 'Servicios');
      XLSX.writeFile(wb, 'plantilla_servicios_aipets.xlsx');
      this.showToast('Plantilla de Servicios descargada.');
    }
  }

  // Compatibilidad con botones previos de Productos y Servicios
  migrateExcelToFirestore(): void {
    this.abrirUploadExcelModal('productos');
  }

  migrarServiciosExcel(): void {
    this.abrirUploadExcelModal('servicios');
  }

  async onExcelFileSelected(event: any): Promise<void> {
    const file = event.target.files?.[0];
    if (!file) return;

    this.selectedFileName = file.name;
    this.selectedFileSize = (file.size / 1024).toFixed(1) + ' KB';
    this.isParsingExcel = true;
    this.uploadError = null;
    this.parsedProducts = [];
    this.parsedServicios = [];

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(new Uint8Array(buffer), { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];
      const rows: any[][] = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

      if (!rows || rows.length <= 1) {
        this.uploadError = 'El archivo Excel seleccionado parece estar vacío o no contiene filas con datos.';
        this.isParsingExcel = false;
        return;
      }

      const headers = (rows[0] || []).map((h: any) => String(h || '').trim().toLowerCase());

      if (this.uploadTarget === 'productos') {
        this.parseProductosFromRows(headers, rows.slice(1));
      } else {
        this.parseServiciosFromRows(headers, rows.slice(1));
      }
    } catch (err: any) {
      console.error('Error al procesar archivo Excel:', err);
      this.uploadError = 'No se pudo leer el archivo Excel. Asegúrate de que sea un formato válido (.xlsx, .xls o .csv).';
    } finally {
      this.isParsingExcel = false;
    }
  }

  private parseProductosFromRows(headers: string[], rows: any[][]): void {
    const idxNombre = headers.findIndex(h => h.includes('nombre') || h.includes('producto') || h.includes('item'));
    const idxPrecio = headers.findIndex(h => h.includes('precio') || h.includes('costo') || h.includes('venta'));
    const idxCategoria = headers.findIndex(h => h.includes('categor') || h.includes('tipo'));
    const idxStock = headers.findIndex(h => h.includes('stock') || h.includes('cantidad') || h.includes('rating'));
    const idxImagen = headers.findIndex(h => h.includes('imagen') || h.includes('foto') || h.includes('img'));
    const idxDescripcion = headers.findIndex(h => h.includes('descrip'));
    const idxMarca = headers.findIndex(h => h.includes('marca') || h.includes('brand'));

    // Conjunto de nombres existentes para detectar duplicados
    const existingNames = new Set(this.products.map(p => (p.nombre || '').toLowerCase().trim()));

    const list: Partial<Producto>[] = [];
    let newItems = 0;
    let existingItems = 0;

    for (const r of rows) {
      if (!r || r.length === 0) continue;
      const rawName = String(idxNombre !== -1 ? r[idxNombre] : r[0] || '').trim();
      if (!rawName || rawName.length < 2) continue;

      let rawPrice = idxPrecio !== -1 ? r[idxPrecio] : r[1];
      let price = 0;
      if (typeof rawPrice === 'number') {
        price = rawPrice;
      } else if (typeof rawPrice === 'string') {
        const clean = rawPrice.replace(/\./g, '').replace(',', '.').replace(/[^0-9.]/g, '');
        price = parseFloat(clean) || 0;
      }

      let cat = String(idxCategoria !== -1 ? r[idxCategoria] : 'ACCESORIOS').trim().toUpperCase();
      if (cat.includes('ALIMENT')) cat = 'ALIMENTOS';
      else if (cat.includes('HIGIEN') || cat.includes('CUIDADO') || cat.includes('SHAMPOO')) cat = 'HIGIENE';
      else if (cat.includes('PARASIT') || cat.includes('ANTIPARASIT')) cat = 'ANTIPARASITARIO';
      else if (cat.includes('TRANSPORT')) cat = 'TRANSPORTADOR';
      else if (!['ALIMENTOS', 'ACCESORIOS', 'HIGIENE', 'ANTIPARASITARIO', 'TRANSPORTADOR'].includes(cat)) {
        cat = 'ACCESORIOS';
      }

      let stock = 15;
      if (idxStock !== -1 && r[idxStock] !== undefined && r[idxStock] !== null) {
        const s = parseInt(String(r[idxStock]), 10);
        if (!isNaN(s) && s >= 0) stock = s <= 5 ? s * 4 : s;
      }

      const img = String(idxImagen !== -1 && r[idxImagen] ? r[idxImagen] : 'logo.png').trim();
      const desc = String(idxDescripcion !== -1 && r[idxDescripcion] ? r[idxDescripcion] : `Producto de alta calidad para mascotas en AI Pets Centro Veterinario. Cuidado, nutrición y bienestar.`).trim();
      const marca = String(idxMarca !== -1 && r[idxMarca] ? r[idxMarca] : '').trim();

      const isExisting = existingNames.has(rawName.toLowerCase());
      if (isExisting) {
        existingItems++;
      } else {
        newItems++;
      }

      list.push({
        nombre: rawName,
        precio: price,
        categoria: cat,
        stock: stock,
        disponible: stock > 0,
        imagen: img || 'logo.png',
        descripcion: desc,
        marca: marca,
        oferta: false,
        descuento: 0,
        destacado: false
      });
    }

    this.parsedProducts = list;
    this.uploadSummary = {
      total: list.length,
      newCount: newItems,
      existingCount: existingItems,
      grooming: 0,
      cirugias: 0,
      consultas: 0,
      movilidad: 0
    };
  }

  private parseServiciosFromRows(headers: string[], rows: any[][]): void {
    const idxNombre = headers.findIndex(h => h.includes('nombre') || h.includes('servicio'));
    const idxLinea = headers.findIndex(h => h.includes('línea') || h.includes('linea'));
    const idxCategoria = headers.findIndex(h => h.includes('categor'));
    const idxSubcat = headers.findIndex(h => h.includes('subcategor'));
    const idxPrecio = headers.findIndex(h => h.includes('precio') || h.includes('tarifa') || h.includes('venta'));
    const idxEstado = headers.findIndex(h => h.includes('estado') || h.includes('disponible'));

    const list: ServicioVeterinario[] = [];
    let idCounter = 1;

    for (const r of rows) {
      if (!r || r.length === 0) continue;
      const rawName = String(idxNombre !== -1 ? r[idxNombre] : r[0] || '').trim();
      if (!rawName || rawName.length < 2) continue;

      const rawLinea = String(idxLinea !== -1 ? r[idxLinea] : '').toUpperCase();
      const rawCat = String(idxCategoria !== -1 ? r[idxCategoria] : '').toUpperCase();
      const rawSub = String(idxSubcat !== -1 ? r[idxSubcat] : '').toUpperCase();
      const rawPrecio = idxPrecio !== -1 ? r[idxPrecio] : '';
      const rawEstado = String(idxEstado !== -1 ? r[idxEstado] : 'activo').toLowerCase();

      // Excluir artículos de PET SHOP que no sean peluquería o servicios
      if (rawLinea.includes('PET SHOP') && !rawCat.includes('PELUQUER') && !rawName.toUpperCase().includes('BAÑO') && !rawName.toUpperCase().includes('CORTE')) {
        continue;
      }

      // Excluir productos comerciales físicos (shampoos, acondicionadores, etc.)
      if (esProductoFisico(rawName)) {
        continue;
      }

      // Clasificación de Categoría
      let categoria: 'GROOMING' | 'CIRUGIAS' | 'CONSULTAS' | 'MOVILIDAD' = 'CONSULTAS';
      const textCombined = `${rawName} ${rawLinea} ${rawCat} ${rawSub}`.toUpperCase();

      if (textCombined.includes('PELUQUER') || textCombined.includes('BAÑO') || textCombined.includes('CORTE') || textCombined.includes('DESLANADO') || textCombined.includes('HIGIÉNICO') || textCombined.includes('HIGIENICO') || textCombined.includes('UÑA') || textCombined.includes('OIDO') || textCombined.includes('OÍDO')) {
        categoria = 'GROOMING';
      } else if (textCombined.includes('CIRUG') || textCombined.includes('ESTERILIZA') || textCombined.includes('ANESTESIA') || textCombined.includes('QUIRÚRG') || textCombined.includes('MASTECTOMIA') || textCombined.includes('SONDEO') || textCombined.includes('URETROTOMIA') || textCombined.includes('PROFILAXIS') || textCombined.includes('OTOHEMATOMA')) {
        categoria = 'CIRUGIAS';
      } else if (textCombined.includes('MOVILIDAD') || textCombined.includes('TRASLADO') || textCombined.includes('AMBULANCIA')) {
        categoria = 'MOVILIDAD';
      } else {
        categoria = 'CONSULTAS';
      }

      let priceNum = 0;
      if (typeof rawPrecio === 'number') {
        priceNum = rawPrecio;
      } else if (typeof rawPrecio === 'string') {
        const clean = rawPrecio.replace(/\./g, '').replace(',', '.').replace(/[^0-9.]/g, '');
        priceNum = parseFloat(clean) || 0;
      }

      const precioTexto = priceNum > 0 ? `S/ ${priceNum.toFixed(2)}` : 'Tarifa según zona';

      let duracion = '45 min';
      if (categoria === 'GROOMING') duracion = rawName.toUpperCase().includes('CORTE') ? '1 hr 30 min' : '50 min';
      else if (categoria === 'CIRUGIAS') duracion = '2 - 3 hrs';
      else if (categoria === 'CONSULTAS') duracion = '30 - 45 min';
      else if (categoria === 'MOVILIDAD') duracion = 'Según distancia';

      const disponible = !rawEstado.includes('inactiv') && !rawEstado.includes('bloquead') && !rawEstado.includes('baja');

      list.push({
        id: `SRV-EXCEL-${String(idCounter++).padStart(3, '0')}`,
        nombre: rawName,
        categoria: categoria,
        precio: priceNum,
        precioTexto: precioTexto,
        sede: 'Todas las Sedes',
        duracionAprox: duracion,
        descripcion: `${rawCat || 'Servicio veterinario'} ${rawSub ? '- ' + rawSub : ''}. Atención especializada AI Pets.`,
        disponible: disponible,
        icono: this.getIconoPorCategoria(categoria)
      });
    }

    this.parsedServicios = list;
    this.uploadSummary = {
      total: list.length,
      newCount: list.length,
      existingCount: 0,
      grooming: list.filter(s => s.categoria === 'GROOMING').length,
      cirugias: list.filter(s => s.categoria === 'CIRUGIAS').length,
      consultas: list.filter(s => s.categoria === 'CONSULTAS').length,
      movilidad: list.filter(s => s.categoria === 'MOVILIDAD').length
    };
  }

  async confirmarImportacionExcel(): Promise<void> {
    if (this.uploadTarget === 'productos') {
      if (this.parsedProducts.length === 0) return;
      this.isUploadingExcel = true;
      try {
        // Filtrar productos duplicados existentes para no repetir
        const existingNames = new Set(this.products.map(p => (p.nombre || '').toLowerCase().trim()));
        const toInsert = this.parsedProducts.filter(p => !existingNames.has((p.nombre || '').toLowerCase().trim()));

        if (toInsert.length === 0) {
          this.showToast('Todos los productos del archivo ya existen en Supabase. No se requirió duplicar ninguno.');
          this.cerrarUploadExcelModal();
          return;
        }

        // Insertar en lotes de 50
        const chunkSize = 50;
        let inserted = 0;
        for (let i = 0; i < toInsert.length; i += chunkSize) {
          const chunk = toInsert.slice(i, i + chunkSize);
          await supabase.from('productos').insert(chunk);
          inserted += chunk.length;
        }

        await this.productsService.refresh();
        this.showToast(`¡Éxito! Se importaron ${inserted} productos a Supabase desde "${this.selectedFileName}".`);
        this.cerrarUploadExcelModal();
      } catch (err: any) {
        console.error('Error al importar productos:', err);
        this.showToast('Error al importar productos a Supabase', true);
      } finally {
        this.isUploadingExcel = false;
      }
    } else {
      // SERVICIOS
      if (this.parsedServicios.length === 0) return;
      this.isUploadingExcel = true;
      try {
        const count = await this.serviciosAdminService.seedServiciosFromExcel(this.parsedServicios);
        await this.cargarServiciosCatalogo();
        this.showToast(`¡Éxito! Se importaron ${count} servicios veterinarios desde "${this.selectedFileName}".`);
        this.cerrarUploadExcelModal();
      } catch (err: any) {
        console.error('Error al importar servicios:', err);
        this.showToast('Error al importar servicios a Supabase', true);
      } finally {
        this.isUploadingExcel = false;
      }
    }
  }

  // ========================================================
  // MÓDULO DE GESTIÓN DEL CATÁLOGO DE SERVICIOS
  // ========================================================
  async cargarServiciosCatalogo(): Promise<void> {
    this.isLoadingServicios = true;
    try {
      this.serviciosList = await this.serviciosAdminService.cargarServicios();
    } catch (e) {
      console.error('Error cargando catálogo de servicios:', e);
    } finally {
      this.isLoadingServicios = false;
    }
  }

  get serviciosTotalCount(): number {
    return this.serviciosList.length;
  }

  get serviciosInStockCount(): number {
    return this.serviciosList.filter(s => s.disponible).length;
  }

  get serviciosOutOfStockCount(): number {
    return this.serviciosList.filter(s => !s.disponible).length;
  }

  get filteredServiciosCatalogo(): ServicioVeterinario[] {
    const q = this.serviciosSearchQuery.toLowerCase().trim();
    return this.serviciosList.filter(s => {
      const matchCat = this.selectedServicioCategory === 'TODAS' || 
        s.categoria.toUpperCase() === this.selectedServicioCategory.toUpperCase();
      
      const matchSede = this.selectedServicioSede === 'TODAS' ||
        (s.sede && s.sede.toLowerCase().includes(this.selectedServicioSede.toLowerCase()));

      let matchStock = true;
      if (this.selectedServicioStockFilter === 'DISPONIBLES') {
        matchStock = s.disponible;
      } else if (this.selectedServicioStockFilter === 'PAUSADOS') {
        matchStock = !s.disponible;
      }

      const matchText = !q ||
        (s.nombre && s.nombre.toLowerCase().includes(q)) ||
        (s.descripcion && s.descripcion.toLowerCase().includes(q)) ||
        (s.precioTexto && s.precioTexto.toLowerCase().includes(q));

      return matchCat && matchSede && matchStock && matchText;
    });
  }

  get serviciosTotalPages(): number {
    return Math.ceil(this.filteredServiciosCatalogo.length / this.serviciosPageSize) || 1;
  }

  get pagedServicios(): ServicioVeterinario[] {
    const start = (this.serviciosCurrentPage - 1) * this.serviciosPageSize;
    return this.filteredServiciosCatalogo.slice(start, start + this.serviciosPageSize);
  }

  setServiciosPage(page: number): void {
    if (page >= 1 && page <= this.serviciosTotalPages) {
      this.serviciosCurrentPage = page;
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  getServiciosCountByCategory(catId: string): number {
    if (catId === 'TODAS') return this.serviciosList.length;
    return this.serviciosList.filter(s => s.categoria.toUpperCase() === catId.toUpperCase()).length;
  }

  openServicioDetailModal(s: ServicioVeterinario): void {
    this.viewingServicio = s;
    this.showServicioDetailModal = true;
  }

  closeServicioDetailModal(): void {
    this.showServicioDetailModal = false;
    this.viewingServicio = null;
  }

  abrirNuevoServicioModal(): void {
    this.isEditingServicio = false;
    this.activeServicio = {
      nombre: '',
      categoria: this.selectedServicioCategory !== 'TODAS' ? this.selectedServicioCategory : 'GROOMING',
      precio: 0,
      precioTexto: '',
      sede: 'Todas las Sedes',
      duracionAprox: '45 min',
      descripcion: '',
      disponible: true,
      icono: this.getIconoPorCategoria(this.selectedServicioCategory !== 'TODAS' ? this.selectedServicioCategory : 'GROOMING')
    };
    this.showServicioFormModal = true;
  }

  editarServicio(s: ServicioVeterinario): void {
    this.isEditingServicio = true;
    this.activeServicio = { ...s };
    this.showServicioFormModal = true;
  }

  cerrarServicioFormModal(): void {
    this.showServicioFormModal = false;
    this.isSavingServicio = false;
  }

  async guardarServicio(): Promise<void> {
    if (!this.activeServicio.nombre?.trim()) {
      alert('Por favor ingresa el nombre del servicio.');
      return;
    }

    this.isSavingServicio = true;
    try {
      if (this.isEditingServicio && this.activeServicio.id) {
        await this.serviciosAdminService.updateServicio(this.activeServicio.id, this.activeServicio);
        this.showToast(`Servicio "${this.activeServicio.nombre}" actualizado correctamente`);
      } else {
        await this.serviciosAdminService.addServicio(this.activeServicio);
        this.showToast(`Servicio "${this.activeServicio.nombre}" creado exitosamente`);
      }
      this.cerrarServicioFormModal();
    } catch (e) {
      console.error('Error al guardar servicio:', e);
      this.showToast('Error al guardar el servicio', true);
    } finally {
      this.isSavingServicio = false;
    }
  }

  confirmarEliminarServicio(s: ServicioVeterinario): void {
    this.servicioToDelete = s;
    this.showDeleteServicioModal = true;
  }

  cancelarEliminarServicio(): void {
    this.showDeleteServicioModal = false;
    this.servicioToDelete = null;
    this.isDeletingServicio = false;
  }

  async eliminarServicioConfirmado(): Promise<void> {
    if (!this.servicioToDelete) return;
    this.isDeletingServicio = true;
    try {
      await this.serviciosAdminService.deleteServicio(this.servicioToDelete.id);
      this.showToast(`Servicio "${this.servicioToDelete.nombre}" eliminado`);
      this.cancelarEliminarServicio();
    } catch (e) {
      console.error('Error al eliminar servicio:', e);
      this.showToast('Error al eliminar el servicio', true);
      this.isDeletingServicio = false;
    }
  }

  async alternarDisponibilidadServicio(s: ServicioVeterinario): Promise<void> {
    const nuevoEstado = !s.disponible;
    s.disponible = nuevoEstado;
    await this.serviciosAdminService.updateServicio(s.id, { disponible: nuevoEstado });
    this.showToast(`Servicio "${s.nombre}" ${nuevoEstado ? 'activado' : 'pausado'}`);
  }

  getIconoPorCategoria(cat: string): string {
    switch (cat.toUpperCase()) {
      case 'GROOMING': return 'fa-solid fa-scissors';
      case 'CIRUGIAS': return 'fa-solid fa-stethoscope';
      case 'CONSULTAS': return 'fa-solid fa-heart-pulse';
      case 'MOVILIDAD': return 'fa-solid fa-van-shuttle';
      default: return 'fa-solid fa-paw';
    }
  }

  Math = Math;

  // ========================================================
  // CONTROLADOR: PACIENTES (MASCOTAS & CLIENTES)
  // ========================================================
  get mascotasFiltradas(): MascotaRegistro[] {
    const q = this.mascotasSearchQuery.toLowerCase().trim();
    const esp = this.mascotasFiltroEspecie;
    const est = this.mascotasFiltroEstado;
    return this.counterState.mascotas.filter(m => {
      const matchQ = !q || m.nombre.toLowerCase().includes(q) || m.tutorNombre.toLowerCase().includes(q) || m.tutorDni.includes(q) || m.raza.toLowerCase().includes(q);
      const matchEsp = esp === 'TODAS' || m.especie === esp;
      const matchEst = est === 'TODOS' || m.estado === est;
      return matchQ && matchEsp && matchEst;
    });
  }

  get pagedMascotas(): MascotaRegistro[] {
    const start = (this.mascotasCurrentPage - 1) * this.mascotasPageSize;
    return this.mascotasFiltradas.slice(start, start + this.mascotasPageSize);
  }

  get mascotasTotalPages(): number {
    return Math.ceil(this.mascotasFiltradas.length / this.mascotasPageSize) || 1;
  }

  setMascotasPage(p: number): void {
    if (p >= 1 && p <= this.mascotasTotalPages) {
      this.mascotasCurrentPage = p;
    }
  }

  get comprobantesFiltrados(): ComprobanteEmitido[] {
    const f = this.comprobanteFiltroTipo;
    return this.counterState.comprobantes.filter(c => f === 'TODOS' || c.tipo === f);
  }

  get proveedoresFiltrados(): ProveedorEmpresa[] {
    const q = this.proveedorSearchQuery.toLowerCase().trim();
    return this.counterState.proveedores.filter(p => !q || p.razonSocial.toLowerCase().includes(q) || p.ruc.includes(q) || p.categoria.toLowerCase().includes(q));
  }

  get ordenesCompraFiltradas(): OrdenCompraItem[] {
    const q = this.comprasSearchQuery.toLowerCase().trim();
    return this.counterState.ordenesCompra.filter(o => !q || o.proveedor.toLowerCase().includes(q) || (o.nroOrden ? o.nroOrden.toLowerCase().includes(q) : false));
  }

  abrirModalNuevaMascota(): void {
    this.isEditingMascota = false;
    this.mascotaForm = {
      id: Date.now(),
      nombre: '',
      especie: 'Perro',
      raza: '',
      sexo: 'M',
      edadAprox: '1 año',
      pesoKg: 5,
      color: '',
      esterilizado: false,
      tutorNombre: '',
      tutorDni: '',
      tutorTelefono: '',
      direccion: '',
      distrito: 'La Perla',
      estado: 'ACTIVA'
    };
    this.showModalMascota = true;
  }

  abrirEditarMascota(m: MascotaRegistro): void {
    this.isEditingMascota = true;
    this.mascotaForm = { ...m };
    this.showModalMascota = true;
  }

  guardarMascota(): void {
    if (!this.mascotaForm.nombre?.trim() || !this.mascotaForm.tutorNombre?.trim()) {
      this.showToast('Por favor completa el nombre de la mascota y del tutor.', true);
      return;
    }
    if (this.isEditingMascota) {
      const idx = this.counterState.mascotas.findIndex(m => m.id === this.mascotaForm.id);
      if (idx !== -1) {
        this.counterState.mascotas[idx] = { ...this.mascotaForm };
        this.counterState.syncActualizarMascota(this.counterState.mascotas[idx]);
        this.showToast(`Mascota "${this.mascotaForm.nombre}" actualizada en Supabase.`);
      }
    } else {
      const nueva = { ...this.mascotaForm };
      this.counterState.mascotas.unshift(nueva);
      this.counterState.syncGuardarMascota(nueva);
      this.showToast(`Mascota "${this.mascotaForm.nombre}" registrada en Supabase.`);
    }
    this.showModalMascota = false;
  }

  confirmarEliminarMascota(m: MascotaRegistro): void {
    this.mascotaToDelete = m;
    this.showDeleteMascotaModal = true;
  }

  eliminarMascotaConfirmada(): void {
    if (!this.mascotaToDelete) return;
    const id = this.mascotaToDelete.id;
    this.counterState.mascotas = this.counterState.mascotas.filter(m => m.id !== id);
    this.counterState.syncEliminarMascota(id);
    this.showToast(`Mascota "${this.mascotaToDelete.nombre}" eliminada.`);
    this.showDeleteMascotaModal = false;
    this.mascotaToDelete = null;
  }

  get clientesFiltrados(): ClienteTutor[] {
    const q = this.clientesSearchQuery.toLowerCase().trim();
    return this.counterState.clientes.filter(c => {
      return !q || c.nombres.toLowerCase().includes(q) || c.apellidos.toLowerCase().includes(q) || c.nroDoc.includes(q) || c.telefono.includes(q);
    });
  }

  abrirModalNuevoCliente(): void {
    this.isEditingCliente = false;
    this.clienteForm = {
      id: Date.now(),
      tipoDoc: 'DNI',
      nroDoc: '',
      nombres: '',
      apellidos: '',
      telefono: '',
      email: '',
      direccion: '',
      distrito: 'La Perla',
      cantMascotas: 1,
      totalGastado: 0,
      creadoEn: '12/11/2026'
    };
    this.showModalCliente = true;
  }

  guardarCliente(): void {
    if (!this.clienteForm.nombres?.trim() || !this.clienteForm.nroDoc?.trim()) {
      this.showToast('Ingresa los nombres y número de documento del cliente.', true);
      return;
    }
    const nuevo = { ...this.clienteForm };
    this.counterState.clientes.unshift(nuevo);
    this.counterState.syncGuardarCliente(nuevo);
    this.showToast(`Cliente "${this.clienteForm.nombres} ${this.clienteForm.apellidos}" guardado en Supabase.`);
    this.showModalCliente = false;
  }

  // ========================================================
  // CONTROLADOR: AGENDAS (MÉDICA, GROOMING, MOVILIDAD)
  // ========================================================
  getCitasPorTipo(tipo: 'MEDICA' | 'GROOMING' | 'MOVILIDAD'): CitaAgendaCounter[] {
    return this.counterState.citas.filter(c => c.tipo === tipo);
  }

  abrirModalAgendarCita(tipo: 'MEDICA' | 'GROOMING' | 'MOVILIDAD'): void {
    this.isEditingCita = false;
    this.tipoAgendaActivaModal = tipo;
    const defaultServicio = tipo === 'GROOMING' ? 'BAÑO SIMPLE RAZA PEQUEÑA' : (tipo === 'MOVILIDAD' ? 'MOVILIDAD (1)' : 'CONSULTA PERLA');
    const defaultDoctor = tipo === 'GROOMING' ? 'Valeria Quispe (Groomer)' : (tipo === 'MOVILIDAD' ? 'Jorge Huamán (Chofer)' : 'Dr. Carlos Mendoza');
    const defaultPrecio = tipo === 'GROOMING' ? 25 : (tipo === 'MOVILIDAD' ? 10 : 20);

    this.citaForm = {
      id: Date.now(),
      tipo,
      fecha: this.agendaSelectedFecha || this.counterState.getFechaHoyISO(),
      hora: '10:00 - 10:30',
      paciente: '',
      especie: 'Perro',
      raza: '',
      tutor: '',
      telefono: '',
      servicio: defaultServicio,
      responsable: defaultDoctor,
      estado: 'PROGRAMADA',
      precio: defaultPrecio,
      requiereMovilidad: tipo === 'MOVILIDAD',
      observacion: ''
    };
    this.showModalAgendarCita = true;
  }

  onServicioCitaChange(): void {
    const srv = this.counterState.serviciosDisponiblesCita.find(s => s.nombre === this.citaForm.servicio);
    if (srv) {
      this.citaForm.precio = srv.precio;
      if (srv.area === 'GROOMING') this.citaForm.responsable = 'Valeria Quispe (Groomer)';
      else if (srv.area === 'MOVILIDAD') this.citaForm.responsable = 'Jorge Huamán (Chofer)';
      else this.citaForm.responsable = 'Dr. Carlos Mendoza';
    }
  }

  async guardarCitaAgenda(): Promise<void> {
    if (!this.citaForm.paciente?.trim() || !this.citaForm.tutor?.trim()) {
      this.showToast('Ingresa el nombre del paciente y del tutor.', true);
      return;
    }
    if (this.isEditingCita) {
      const idx = this.counterState.citas.findIndex(c => c.id === this.citaForm.id);
      if (idx !== -1) {
        const snapshot = { ...this.citaForm };
        this.counterState.citas[idx] = snapshot;
        const ok = await this.counterState.syncActualizarCita(this.citaForm.id, this.citaForm);
        if (ok) this.showToast(`Cita de ${this.citaForm.paciente} actualizada en Supabase.`);
      }
    } else {
      const nueva = { ...this.citaForm };
      this.counterState.citas.unshift(nueva);
      const ok = await this.counterState.syncGuardarCita(nueva);
      if (!ok) {
        this.counterState.citas = this.counterState.citas.filter(c => c !== nueva);
        return;
      }
      this.showToast(`Cita agendada en Supabase para ${this.citaForm.paciente} (${this.citaForm.servicio})`);
    }
    this.showModalAgendarCita = false;
  }

  marcarLlegadaCita(cita: CitaAgendaCounter): void {
    const ahora = new Date();
    cita.horaLlegada = ahora.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    cita.estado = 'LLEGO';
    this.counterState.syncActualizarCita(cita.id, { estado: 'LLEGO', horaLlegada: cita.horaLlegada });
    this.showToast(`Llegada confirmada: ${cita.paciente} en sala de espera. Notificado.`);
  }

  cancelarCitaAgenda(cita: CitaAgendaCounter): void {
    cita.estado = 'CANCELADA';
    this.counterState.syncActualizarCita(cita.id, { estado: 'CANCELADA' });
    this.showToast(`Cita de ${cita.paciente} cancelada. Horario liberado.`);
  }

  // ========================================================
  // CONTROLADOR: CAJA POS (RESTODASH STYLE)
  // ========================================================
  get posItemsDisponibles(): any[] {
    const q = this.posSearchQuery.toLowerCase().trim();
    const cat = this.posCategoryFilter;

    // Productos de inventario
    const prods = (this.products.length > 0 ? this.products : []).map(p => ({
      id: `p-${p.id}`,
      nombre: p.nombre,
      precio: p.precio,
      categoria: p.categoria || 'ACCESORIOS',
      imagen: p.imagen || 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=160&auto=format&fit=crop&q=80',
      tipo: 'producto' as const
    }));

    // Servicios de veterinaria / grooming
    const servs = this.counterState.serviciosDisponiblesCita.map((s, idx) => ({
      id: `s-${idx}`,
      nombre: s.nombre,
      precio: s.precio,
      categoria: s.area === 'GROOMING' ? 'GROOMING' : (s.nombre.includes('ESTERILIZACION') || s.nombre.includes('CASTRACION') || s.nombre.includes('Profilaxis') ? 'CIRUGIAS' : (s.nombre.includes('VACUNA') ? 'VACUNAS' : 'CONSULTAS')),
      imagen: s.area === 'GROOMING' 
        ? 'https://images.unsplash.com/photo-1516734212186-a967f81ad0d7?w=160&auto=format&fit=crop&q=80'
        : 'https://images.unsplash.com/photo-1576201836106-db1758fd1c97?w=160&auto=format&fit=crop&q=80',
      tipo: 'servicio' as const
    }));

    const todos = [...prods, ...servs];
    return todos.filter(item => {
      const matchQ = !q || item.nombre.toLowerCase().includes(q) || item.categoria.toLowerCase().includes(q);
      const matchCat = cat === 'TODOS' || (cat === 'POPULARES' ? item.precio < 100 : item.categoria.toUpperCase() === cat);
      return matchQ && matchCat;
    });
  }

  agregarItemPOS(item: any): void {
    const existing = this.cartPOS.find(c => c.nombre === item.nombre);
    if (existing) {
      existing.cantidad++;
    } else {
      this.cartPOS.push({
        id: item.id,
        nombre: item.nombre,
        precio: item.precio,
        cantidad: 1,
        imagen: item.imagen,
        categoria: item.categoria,
        tipo: item.tipo
      });
    }
    this.showToast(`+ ${item.nombre} sumado a la comanda.`);
  }

  incrementarCantidadPOS(index: number): void {
    if (this.cartPOS[index]) {
      this.cartPOS[index].cantidad++;
    }
  }

  decrementarCantidadPOS(index: number): void {
    if (this.cartPOS[index]) {
      if (this.cartPOS[index].cantidad > 1) {
        this.cartPOS[index].cantidad--;
      } else {
        this.cartPOS.splice(index, 1);
      }
    }
  }

  eliminarItemPOS(index: number): void {
    this.cartPOS.splice(index, 1);
  }

  limpiarPOS(): void {
    this.cartPOS = [];
    this.posNotaAdicional = '';
  }

  get subtotalPOS(): number {
    return this.cartPOS.reduce((acc, item) => acc + (item.precio * item.cantidad), 0);
  }

  get totalPOS(): number {
    return Math.max(0, this.subtotalPOS - this.posDescuento);
  }

  abrirModalCobroPOS(): void {
    if (this.cartPOS.length === 0) {
      alert('La comanda está vacía. Añade al menos un producto o servicio.');
      return;
    }
    this.posMontoRecibido = this.totalPOS;
    this.posNroOperacion = 'OP-' + Math.floor(100000 + Math.random() * 900000);
    this.showModalCobroPOS = true;
  }

  confirmarCobroPOS(): void {
    const total = this.totalPOS;
    const nroSerie = this.posTipoComprobante === 'FACTURA' ? 'F003-000146' : 'B003-001430';

    if (this.posMetodoPago === 'Efectivo') {
      this.cajaIngresosEfectivo += total;
    } else {
      this.cajaIngresosDigital += total;
    }
    this.kpiVentasHoy += total;
    this.kpiTotalOrdenes++;

    const usuarioNombre = this.currentUser?.name || this.currentUser?.email || 'Counter';
    const comp: ComprobanteEmitido = {
      id: Date.now(),
      tipo: this.posTipoComprobante,
      serie: nroSerie.split('-')[0],
      numero: nroSerie.split('-')[1],
      cliente: 'Cliente Mostrador',
      docCliente: '00000000',
      fecha: new Date().toLocaleString('es-PE'),
      total,
      metodoPago: this.posMetodoPago,
      estado: 'EMITIDO'
    };
    this.counterState.comprobantes.unshift(comp);
    this.counterState.syncGuardarComprobante(comp, this.counterState.cuentaParaCobrarPOS?.id_orden);

    const mov: MovimientoCajaFlujo = {
      id: Date.now(),
      tipo: 'INGRESO',
      canal: this.posMetodoPago.toUpperCase() as any,
      motivo: `Venta Mostrador POS (${this.cartPOS.map(i => i.nombre).join(', ')})`,
      monto: total,
      hora: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      usuario: usuarioNombre,
      comprobante: nroSerie
    };
    this.counterState.movimientosCaja.unshift(mov);
    this.counterState.syncGuardarMovimientoCaja(mov);

    this.ventasService.registrarVenta(
      this.cartPOS.map(i => ({ id: i.id, nombre: i.nombre, cantidad: i.cantidad, precio: i.precio })),
      'panel_vendedor',
      'Cliente Mostrador'
    );

    this.limpiarPOS();
    this.showModalCobroPOS = false;
    this.showToast(`Cobro exitoso S/ ${total.toFixed(2)} (${this.posMetodoPago}). Emitido ${this.posTipoComprobante} ${nroSerie}`);
  }

  guardarComoCuentaActiva(): void {
    if (this.cartPOS.length === 0) return;
    const nueva: CuentaActivaCobro = {
      id_orden: Math.floor(8000 + Math.random() * 1000),
      paciente: 'Venta Mostrador',
      tutor: 'Cliente en Espera',
      dni: '00000000',
      origen: 'Mostrador POS',
      estado: 'PRECARGADA',
      total: this.totalPOS,
      creadoEn: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      detalles: this.cartPOS.map(i => ({ item: i.nombre, tipo: i.tipo, precio: i.precio, cantidad: i.cantidad }))
    };
    this.counterState.cuentasActivas.unshift(nueva);
    this.counterState.syncGuardarCuentaActiva(nueva);
    this.limpiarPOS();
    this.showToast(`Guardada como Cuenta Activa #${nueva.id_orden} por S/ ${nueva.total.toFixed(2)}.`);
  }

  cargarCuentaEnPOS(c: CuentaActivaCobro): void {
    this.counterState.cuentaParaCobrarPOS = c;
    this.cartPOS = c.detalles.map((d, idx) => ({
      id: `ord-${c.id_orden}-${idx}`,
      nombre: d.item,
      precio: d.precio,
      cantidad: d.cantidad || 1,
      imagen: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=120&auto=format&fit=crop&q=80',
      categoria: 'CUENTA',
      tipo: 'servicio'
    }));
    this.activePanelTab = 'caja_pos';
    this.showToast(`Cargada Cuenta #${c.id_orden} de ${c.paciente} al Mostrador POS.`);
  }

  anularCuentaActiva(c: CuentaActivaCobro): void {
    this.counterState.cuentasActivas = this.counterState.cuentasActivas.filter(cu => cu.id_orden !== c.id_orden);
    this.counterState.syncEstadoCuentaActiva(c.id_orden, 'ANULADA');
    this.showToast(`Cuenta #${c.id_orden} anulada.`);
  }

  // ========================================================
  // CONTROLADOR: CUADRE, COMPROBANTES Y MOVIMIENTOS
  // ========================================================
  get cajaDiferencia(): number {
    const esperado = this.cajaFondoInicial + this.cajaIngresosEfectivo;
    return Number((this.cajaEfectivoContado - esperado).toFixed(2));
  }

  confirmarCuadreCaja(): void {
    this.cajaEstado = 'CERRADA';
    const diff = this.cajaDiferencia;
    const resultado = diff === 0 ? 'CUADRADO EXACTO' : (diff > 0 ? `SOBRANTE (+S/ ${diff})` : `FALTANTE (-S/ ${Math.abs(diff)})`);
    this.counterState.cerrarCajaHoy(this.cajaEfectivoContado);
    this.showModalCuadreCaja = false;
    this.showToast(`Arqueo completado: ${resultado}. Turno cerrado.`);
  }

  reabrirCaja(): void {
    this.cajaEstado = 'ABIERTA';
    this.counterState.abrirCajaHoy(this.cajaFondoInicial);
    this.showToast('Turno de caja reabierto.');
  }

  registrarMovimientoCaja(): void {
    if (!this.movimientoForm.motivo?.trim() || !this.movimientoForm.monto) {
      alert('Ingresa motivo y monto del movimiento.');
      return;
    }
    const monto = Number(this.movimientoForm.monto);
    if (this.movimientoForm.tipo === 'INGRESO') {
      if (this.movimientoForm.canal === 'EFECTIVO') this.cajaIngresosEfectivo += monto;
      else this.cajaIngresosDigital += monto;
    } else {
      if (this.movimientoForm.canal === 'EFECTIVO') this.cajaIngresosEfectivo -= monto;
      else this.cajaIngresosDigital -= monto;
    }

    const usuarioNombre = this.currentUser?.name || this.currentUser?.email || 'Personal';
    const movTipo = this.movimientoForm.tipo as 'INGRESO' | 'EGRESO';
    const movCanal = this.movimientoForm.canal as 'EFECTIVO' | 'YAPE' | 'PLIN' | 'POS' | 'TRANSFERENCIA';
    const movMotivo = this.movimientoForm.motivo;

    this.counterState.movimientosCaja.unshift({
      id: Date.now(),
      tipo: movTipo,
      canal: movCanal,
      motivo: movMotivo,
      monto,
      hora: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      usuario: usuarioNombre
    });

    this.counterState.supabaseInternal.registrarMovimientoCaja({
      id_caja_sesion: this.counterState.cajaSesionIdActual,
      tipo: movTipo,
      canal: movCanal,
      motivo: movMotivo,
      monto,
      usuario_nombre: usuarioNombre
    }).catch(err => console.warn('No se pudo persistir movimiento de caja en Supabase:', err));

    this.showModalNuevoMovimiento = false;
    this.showToast(`Movimiento de ${movTipo} registrado (S/ ${monto.toFixed(2)}).`);
  }

  imprimirComprobante(c: ComprobanteEmitido): void {
    this.exportContable.imprimirComprobanteSUNAT(c);
  }

  exportarProductos(formato: 'PDF' | 'EXCEL'): void {
    this.showProdExportarDropdown = false;
    const lista = this.filteredProducts;
    const valorTotal = lista.reduce((s, p) => s + (Number(p.precio) || 0) * (Number(p.stock) || 0), 0);
    const totalStock = lista.reduce((s, p) => s + (Number(p.stock) || 0), 0);
    const activos = lista.filter(p => p.disponible && (p.stock || 0) > 0);
    const agotados = lista.filter(p => !p.disponible || (p.stock || 0) <= 0);

    const porCategoria = new Map<string, { cant: number; stock: number; valor: number }>();
    for (const p of lista) {
      const cat = (p.categoria || 'ACCESORIOS').toUpperCase();
      const curr = porCategoria.get(cat) || { cant: 0, stock: 0, valor: 0 };
      curr.cant += 1;
      curr.stock += Number(p.stock) || 0;
      curr.valor += (Number(p.precio) || 0) * (Number(p.stock) || 0);
      porCategoria.set(cat, curr);
    }

    this.exportContable.exportar({
      titulo: 'Inventario y Valorización Contable de Productos',
      subtitulo: 'Cuadro comparativo de stock, productos activos vs agotados y valorización por categoría',
      modulo: 'Productos e Inventario',
      archivoBase: 'inventario_valorizado_productos',
      formato,
      usuario: this.currentUser?.name || this.currentUser?.email,
      resumenComparativo: [
        { concepto: 'Total SKUs en Catálogo', actual: lista.length, anterior: this.products.length, variacionPct: '100%', participacionPct: '100%', observacion: 'Base Supabase' },
        { concepto: 'Productos en Stock (Activos)', actual: activos.length, anterior: lista.length, variacionPct: lista.length ? `${Math.round((activos.length / lista.length) * 100)}%` : '0%', participacionPct: lista.length ? `${Math.round((activos.length / lista.length) * 100)}%` : '0%', observacion: 'Disponibles para venta POS' },
        { concepto: 'Productos Agotados / Sin Stock', actual: agotados.length, anterior: 0, variacionPct: lista.length ? `${Math.round((agotados.length / lista.length) * 100)}%` : '0%', participacionPct: lista.length ? `${Math.round((agotados.length / lista.length) * 100)}%` : '0%', observacion: 'Requieren reposición' },
        { concepto: 'Unidades Totales en Almacén', actual: totalStock, anterior: totalStock, variacionPct: '0%', participacionPct: '100%', observacion: 'Conteo físico' },
        { concepto: 'Valorización Total Inventario (S/)', actual: +valorTotal.toFixed(2), anterior: +(valorTotal / 1.18).toFixed(2), variacionPct: '+18.0% IGV', participacionPct: '100%', observacion: `Base Imponible: S/ ${(valorTotal / 1.18).toFixed(2)}` }
      ],
      cuadrosAdicionales: [{
        titulo: 'Cuadro Comparativo por Categoría de Inventario',
        headers: ['Categoría', 'SKUs', 'Stock Total', 'Valorización (S/)', 'Participación (%)'],
        rows: Array.from(porCategoria.entries()).map(([cat, v]) => [
          cat, v.cant, v.stock, +v.valor.toFixed(2), valorTotal > 0 ? `${((v.valor / valorTotal) * 100).toFixed(1)}%` : '0%'
        ]),
        totales: ['TOTAL INVENTARIO', lista.length, totalStock, +valorTotal.toFixed(2), '100%']
      }],
      detalleHeaders: ['ID', 'Producto', 'Categoría', 'Marca', 'Precio Unit. (S/)', 'Stock', 'Valor Total (S/)', 'Estado'],
      detalleRows: lista.map(p => [
        p.id, p.nombre, p.categoria || 'ACCESORIOS', p.marca || '—',
        +(Number(p.precio) || 0).toFixed(2), Number(p.stock) || 0,
        +((Number(p.precio) || 0) * (Number(p.stock) || 0)).toFixed(2),
        p.disponible && (p.stock || 0) > 0 ? 'ACTIVO' : 'AGOTADO'
      ]),
      detalleTotales: ['TOTALES', `${lista.length} ítems`, '', '', '', totalStock, +valorTotal.toFixed(2), '']
    });
    this.showToast(`Inventario contable exportado (${formato})`);
  }

  exportarServicios(formato: 'PDF' | 'EXCEL'): void {
    this.showServExportarDropdown = false;
    const lista = this.filteredServiciosCatalogo;
    const activos = lista.filter(s => s.disponible).length;
    const pausados = lista.length - activos;
    const tarifaProm = lista.length > 0 ? +(lista.reduce((s, x) => s + (Number(x.precio) || 0), 0) / lista.length).toFixed(2) : 0;

    const porArea = new Map<string, { cant: number; activos: number; suma: number }>();
    for (const s of lista) {
      const area = (s.categoria || 'CONSULTAS').toUpperCase();
      const curr = porArea.get(area) || { cant: 0, activos: 0, suma: 0 };
      curr.cant += 1;
      if (s.disponible) curr.activos += 1;
      curr.suma += Number(s.precio) || 0;
      porArea.set(area, curr);
    }

    this.exportContable.exportar({
      titulo: 'Tarifario Comparativo de Servicios Veterinarios',
      subtitulo: 'Cuadro comparativo de servicios por área clínica, grooming, cirugías y movilidad',
      modulo: 'Catálogo de Servicios',
      archivoBase: 'tarifario_contable_servicios',
      formato,
      usuario: this.currentUser?.name || this.currentUser?.email,
      resumenComparativo: [
        { concepto: 'Total Servicios Registrados', actual: lista.length, anterior: this.serviciosList.length, variacionPct: '100%', participacionPct: '100%', observacion: 'Base Supabase' },
        { concepto: 'Servicios Activos', actual: activos, anterior: lista.length, variacionPct: lista.length ? `${Math.round((activos / lista.length) * 100)}%` : '0%', participacionPct: lista.length ? `${Math.round((activos / lista.length) * 100)}%` : '0%', observacion: 'Habilitados en caja' },
        { concepto: 'Servicios Pausados', actual: pausados, anterior: 0, variacionPct: lista.length ? `${Math.round((pausados / lista.length) * 100)}%` : '0%', participacionPct: lista.length ? `${Math.round((pausados / lista.length) * 100)}%` : '0%', observacion: 'Inactivos temporalmente' },
        { concepto: 'Tarifa Promedio (S/)', actual: tarifaProm, anterior: +(tarifaProm / 1.18).toFixed(2), variacionPct: 'Inc. IGV', participacionPct: '—', observacion: 'Base + IGV 18%' }
      ],
      cuadrosAdicionales: [{
        titulo: 'Cuadro Comparativo por Área Veterinaria',
        headers: ['Área / Categoría', 'Cantidad', 'Activos', 'Tarifa Promedio (S/)', 'Suma Tarifas (S/)'],
        rows: Array.from(porArea.entries()).map(([area, v]) => [
          area, v.cant, v.activos, v.cant ? +(v.suma / v.cant).toFixed(2) : 0, +v.suma.toFixed(2)
        ]),
        totales: ['TOTAL', lista.length, activos, tarifaProm, +lista.reduce((a, x) => a + (Number(x.precio) || 0), 0).toFixed(2)]
      }],
      detalleHeaders: ['ID', 'Servicio', 'Categoría', 'Sede', 'Duración', 'Tarifa (S/)', 'Base Imp. (S/)', 'IGV 18% (S/)', 'Estado'],
      detalleRows: lista.map(s => {
        const p = Number(s.precio) || 0;
        const base = +(p / 1.18).toFixed(2);
        return [s.id, s.nombre, s.categoria, s.sede || 'Todas', s.duracionAprox || '—', +p.toFixed(2), base, +(p - base).toFixed(2), s.disponible ? 'ACTIVO' : 'PAUSADO'];
      })
    });
    this.showToast(`Tarifario contable exportado (${formato})`);
  }

  async logout(): Promise<void> {
    try {
      await this.authService.logout();
    } catch (e) {
      console.warn('Error durante logout:', e);
    }
    localStorage.removeItem('panel_auth_v1');
    localStorage.removeItem('aipets_current_user');
    localStorage.removeItem('auth');
    localStorage.removeItem('user');
    this.currentUser = null;
    this.router.navigate(['/login']);
  }

  verFichaGrooming(f: FichaGrooming): void {
    this.fichaGroomingSeleccionada = f;
    this.activePanelTab = 'pacientes_mascotas';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  groomingDashSearch = '';
  groomingDashEstado: 'TODOS' | 'EN_ESPERA' | 'EN_PROCESO' | 'LISTO_ENTREGA' = 'TODOS';
  groomingDashFecha = '';
  showGroomingDashFiltros = false;
  showGroomingDashExportar = false;
  showGroomingDashOpciones = false;
  groomingDashMenuId: number | null = null;
  groomingDashMesCursor = new Date();
  groomingDashHoyISO = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`;

  get groomingDashNombreMes(): string {
    const meses = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
    return `${meses[this.groomingDashMesCursor.getMonth()]} ${this.groomingDashMesCursor.getFullYear()}`;
  }

  get groomingDashDiasMini(): { fecha: string; dia: number; esMesActual: boolean; esHoy: boolean }[] {
    const year = this.groomingDashMesCursor.getFullYear();
    const month = this.groomingDashMesCursor.getMonth();
    const startOffset = (new Date(year, month, 1).getDay() + 6) % 7;
    const cells: { fecha: string; dia: number; esMesActual: boolean; esHoy: boolean }[] = [];
    for (let i = 0; i < 42; i++) {
      const dt = new Date(year, month, 1 - startOffset + i);
      const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
      cells.push({
        fecha: iso,
        dia: dt.getDate(),
        esMesActual: dt.getMonth() === month,
        esHoy: iso === this.groomingDashHoyISO
      });
    }
    return cells;
  }

  cambiarMesMiniGrooming(delta: number): void {
    this.groomingDashMesCursor = new Date(this.groomingDashMesCursor.getFullYear(), this.groomingDashMesCursor.getMonth() + delta, 1);
  }

  seleccionarDiaMiniGrooming(fechaISO: string): void {
    this.groomingDashFecha = this.groomingDashFecha === fechaISO ? '' : fechaISO;
  }

  limpiarFiltrosGroomingDash(): void {
    this.groomingDashSearch = '';
    this.groomingDashEstado = 'TODOS';
    this.groomingDashFecha = '';
    this.showGroomingDashFiltros = false;
  }

  get fichasGroomingFiltradasDash(): FichaGrooming[] {
    const q = this.groomingDashSearch.toLowerCase().trim();
    return this.counterState.fichasGrooming.filter((f) => {
      if (this.groomingDashEstado !== 'TODOS' && f.estado !== this.groomingDashEstado) return false;
      if (q) {
        const txt = `${f.paciente} ${f.tutor} ${f.raza} ${f.especificacion_corte}`.toLowerCase();
        if (!txt.includes(q)) return false;
      }
      return true;
    });
  }

  exportarGroomingDashCSV(formato: 'EXCEL' | 'PDF' = 'EXCEL'): void {
    this.showGroomingDashExportar = false;
    const lista = this.fichasGroomingFiltradasDash;
    const enEspera = lista.filter(f => f.estado === 'EN_ESPERA').length;
    const enProceso = lista.filter(f => f.estado === 'EN_PROCESO').length;
    const listos = lista.filter(f => f.estado === 'LISTO_ENTREGA' || f.estado === 'ENTREGADO').length;

    this.exportContable.exportar({
      titulo: 'Cuadro Comparativo Operativo de Grooming',
      subtitulo: 'Seguimiento de atenciones de estética y baños por estado',
      modulo: 'Grooming Dashboard',
      archivoBase: 'grooming_cuadro_comparativo',
      formato,
      usuario: this.currentUser?.name || 'Groomer',
      resumenComparativo: [
        { concepto: 'Total Atenciones Grooming', actual: lista.length, anterior: this.counterState.fichasGrooming.length, variacionPct: '100%', participacionPct: '100%', observacion: 'Turno actual' },
        { concepto: 'En Canil / Espera', actual: enEspera, anterior: 0, variacionPct: '—', participacionPct: lista.length ? `${Math.round((enEspera / lista.length) * 100)}%` : '0%', observacion: 'Pendientes de inicio' },
        { concepto: 'En Tina / Proceso', actual: enProceso, anterior: 0, variacionPct: '—', participacionPct: lista.length ? `${Math.round((enProceso / lista.length) * 100)}%` : '0%', observacion: 'En atención' },
        { concepto: 'Listos / Entregados', actual: listos, anterior: 0, variacionPct: '—', participacionPct: lista.length ? `${Math.round((listos / lista.length) * 100)}%` : '0%', observacion: 'Finalizados' }
      ],
      detalleHeaders: ['ID Ficha', 'Paciente', 'Raza', 'Tutor', 'Servicio', 'Groomer', 'Hora Cita', 'Estado'],
      detalleRows: lista.map(f => [
        f.id_ficha, f.paciente, f.raza, f.tutor, f.especificacion_corte, f.groomerNombre, f.horaCita,
        f.estado === 'LISTO_ENTREGA' ? 'Listo' : (f.estado === 'EN_PROCESO' ? (f.estacion || 'En Tina') : f.estado)
      ])
    });
    this.showToast(`Cuadro comparativo de Grooming exportado (${formato})`);
  }

  getGroomingCount(
    area: 'TODOS' | 'BANOS' | 'CORTES',
    estado: 'TODOS' | 'EN_ESPERA' | 'EN_PROCESO' | 'LISTO_ENTREGA'
  ): number {
    return this.counterState.fichasGrooming.filter((f) => {
      const esCorte = (f.especificacion_corte || '').toUpperCase().includes('CORTE');
      const matchArea =
        area === 'TODOS' || (area === 'CORTES' ? esCorte : !esCorte);
      const matchEstado = estado === 'TODOS' || f.estado === estado;
      return matchArea && matchEstado;
    }).length;
  }

  nuevaObservacionGrooming(f: FichaGrooming): void {
    this.activePanelTab = 'grooming_observaciones';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  verHistoriaClinicaDirecta(nombrePaciente: string): void {
    if (!nombrePaciente) {
      this.activePanelTab = 'medico_pacientes';
      return;
    }
    this.mascotaDirectaNombreMedico = nombrePaciente;
    this.activePanelTab = 'medico_pacientes';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  iniciarAtencionMedico(pacienteOrCita: any): void {
    if (!pacienteOrCita) return;
    const nombre = pacienteOrCita.nombre || pacienteOrCita.paciente;
    const mascota: MascotaRegistro = this.counterState.mascotas.find(m => m.nombre.toLowerCase() === (nombre || '').toLowerCase()) || {
      id: Date.now(),
      nombre: nombre || 'Paciente',
      especie: pacienteOrCita.especie || 'Perro',
      raza: pacienteOrCita.raza || 'Mestizo',
      sexo: 'M',
      edadAprox: '2 años',
      pesoKg: 10,
      color: 'Marrón / Blanco',
      esterilizado: false,
      tutorNombre: pacienteOrCita.tutor || pacienteOrCita.tutorNombre || 'Tutor Responsable',
      tutorDni: '48920193',
      tutorTelefono: pacienteOrCita.telefono || pacienteOrCita.tutorTelefono || '',
      direccion: 'Sede La Perla',
      distrito: 'La Perla',
      ultimaVisita: '12/11/2026',
      estado: 'ACTIVA'
    };
    this.pacienteSeleccionadoAtencion = mascota;
    this.activePanelTab = 'medico_atencion';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  verHCEMedico(m: any): void {
    this.iniciarAtencionMedico(m);
  }

  abrirTriajeVacio(): void {
    this.pacienteSeleccionadoAtencion = null;
    this.activePanelTab = 'medico_atencion';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  calificarViajeChofer(p: any): void {
    this.activePanelTab = 'chofer_observaciones';
    if (p?.paciente) {
      this.showToast(`Abriendo calificación de viaje para ${p.paciente}.`);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // ==========================================
  // ACCIONES CABECERA VETPRAXIS
  // ==========================================
  toggleFullscreen(): void {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    }
  }

  verProductosPorVencer(): void {
    this.showToast('Monitoreo de Lotes: 3 vacunas y 2 antibióticos con vencimiento en próximos 30 días.');
  }

  verProductosAgotados(): void {
    this.setPanelTab('productos');
    this.showToast(`Inventario Crítico: ${this.outOfStockCount} productos agotados actualmente.`);
  }

  irAPeluqueria(): void {
    this.setPanelTab('agenda_grooming');
  }

  irAAgenda(): void {
    this.setPanelTab('recepcion_calendario');
  }

  verHistorialActualizaciones(): void {
    this.showToast('Sistema Vetpraxis v3.8.2 AI Pets: Sincronización en la nube activa y respaldo diario verificado.');
  }

  abrirSeccionAdmin(seccion: 'DASHBOARD' | 'RECEPCION' | 'CLIENTES' | 'MASCOTAS' | 'CAJA' | 'SERVICIOS' | 'PRODUCTOS' | 'GROOMING' | 'MOVILIDAD' | 'PERSONAL' | 'SUGERENCIAS'): void {
    this.adminSeccionActiva = seccion;
    this.setPanelTab('admin_dashboard');
  }

  cambiarRol(nuevoRol: 'counter' | 'grooming' | 'medico' | 'chofer' | 'admin'): void {
    const updated = this.authService.setAdminViewRole(nuevoRol);
    if (!updated) {
      this.showToast('Solo el rol Administrador puede alternar entre vistas.', true);
      return;
    }
    this.currentUser = updated;
    this.counterState.hidratarDesdeSupabase();
    if (nuevoRol === 'admin') {
      this.adminSeccionActiva = 'DASHBOARD';
      this.activePanelTab = 'admin_dashboard';
      this.showToast('Vista activa: Administrador General');
    } else if (nuevoRol === 'chofer') {
      this.activePanelTab = 'chofer_dashboard';
      this.showToast('Vista activa: Chofer Pet Taxi');
    } else if (nuevoRol === 'medico') {
      this.activePanelTab = 'medico_dashboard';
      this.showToast('Vista activa: Médico Veterinario');
    } else if (nuevoRol === 'grooming') {
      this.activePanelTab = 'grooming_banos';
      this.showToast('Vista activa: Grooming / Estética Canina');
    } else {
      this.activePanelTab = 'caja_pos';
      this.showToast('Vista activa: Counter / Recepción y Caja');
    }
  }

  irATienda(): void {
    const storeUrl = window.location.hostname === 'localhost'
      ? 'http://localhost:4200/'
      : 'https://aipets.pe/';
    window.open(storeUrl, '_blank', 'noopener,noreferrer');
  }

  showToast(msg: string, isError = false): void {
    if (isError) {
      this.errorToast = msg;
      setTimeout(() => this.errorToast = null, 4000);
    } else {
      this.successToast = msg;
      setTimeout(() => this.successToast = null, 3500);
    }
  }
}
