import { Component, OnInit, Output, EventEmitter, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CounterStateService } from '../../../../services/counter-state.service';
import { SupabaseProductsService } from '../../../../services/supabase/supabase-products.service';
import { ServiciosAdminService } from '../../../../services/servicios/servicios-admin.service';
import { VentasService } from '../../../../services/ventas/ventas.service';
import { Producto } from '../../../../models/producto.model';
import { ServicioVeterinario } from '../../../../models/servicio.model';
import { CartItemPOS, CuentaActivaCobro, ClienteTutor, MascotaRegistro } from '../../../../models/counter-panel.models';

export interface PagoParcialPOS {
  metodo: string;
  monto: number;
  recibido?: number;
  vuelto?: number;
  referencia?: string;
}

@Component({
  selector: 'app-panel-pos',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './panel-pos.html'
})
export class PanelPosComponent implements OnInit {
  @Output() onNotificar = new EventEmitter<string>();
  @Output() onIrAAperturaCaja = new EventEmitter<void>();

  irAAperturaCaja(): void {
    this.onIrAAperturaCaja.emit();
  }

  // Configuración superior POS (estilo SmartClic)
  posTipoComprobante: 'BOLETA' | 'FACTURA' | 'NOTA_VENTA' = 'BOLETA';
  posListaPrecio = 'LISTA ESTÁNDAR';
  posCriterioBusqueda: 'descripcion' | 'codigo' = 'descripcion';
  posSearchQuery = '';
  posCategoryFilter = 'TODOS';
  posCategories = [
    'TODOS',
    'POPULARES',
    'GROOMING',
    'CIRUGIAS',
    'CONSULTAS',
    'MOVILIDAD',
    'MEDICAMENTOS',
    'VACUNAS',
    'ALIMENTOS',
    'ACCESORIOS'
  ];

  // Selección de Cliente y Mascota
  clienteBusquedaQuery = '';
  clienteSeleccionado: ClienteTutor | null = null;
  mascotasDelClientePOS: MascotaRegistro[] = [];
  mascotaSeleccionadaNombre = '';
  clienteAsociado = '';
  vendedorNombre = 'Lucía Paredes';
  showDropdownClientes = false;

  // Modal Nueva Mascota (mismo panel de 3 pestañas de Sala de Espera)
  showModalNuevaMascota = false;
  subTabNuevaMascotaPOS: 'datos' | 'configuracion' | 'grooming' = 'datos';
  razaSearchTextPOS = '';
  showRazaDropdownPOS = false;
  razasCaninasPOS: string[] = [
    'AKITA AMERICANO', 'ALASKAN MALAMUTE', 'AMERICAN BULLY', 'BEAGLE',
    'BORDER COLLIE', 'BOXER', 'BULLDOG FRANCÉS', 'BULLDOG INGLÉS',
    'CANICHE / POODLE', 'CHIHUAHUA', 'COCKER SPANIEL', 'CRUCE CANINO MEDIANO',
    'DOBERMAN', 'GOLDEN RETRIEVER', 'HUSKY SIBERIANO', 'JACK RUSSELL',
    'LABRADOR RETRIEVER', 'MALTÉS', 'PASTOR ALEMÁN', 'PEKINÉS',
    'PITBULL', 'POMERANIA', 'PUG', 'ROTTWEILER', 'SCHNAUZER',
    'SHIH TZU', 'YORKSHIRE TERRIER'
  ];
  razasFelinasPOS: string[] = [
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

  // Modal Nuevo Cliente (mismo panel de 6 pestañas de Sala de Espera)
  showModalNuevoCliente = false;
  subTabNuevoClientePOS: 'personales' | 'contacto' | 'redes' | 'ubicacion' | 'fiscales' | 'configuracion' = 'personales';
  mostrarFechaNacimientoPOS = false;
  mostrarTelefonoAdicionalPOS = false;
  mostrarRefDireccionPOS = false;
  mostrarZonaResidenciaPOS = false;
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
    colorAsignado: '#0F9EDA',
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

  // Paginación / Cantidad de ítems
  posPageSize = 18;
  posDisplayLimit = 18;

  // Venta (antes Comanda Actual)
  cartPOS: CartItemPOS[] = [
    {
      id: 's-1',
      codigo: 'P00325',
      nombre: 'BAÑO MEDICADO GIGANTE',
      precio: 50.00,
      cantidad: 1,
      imagen: 'https://images.unsplash.com/photo-1516734212186-a967f81ad0d7?w=160&auto=format&fit=crop&q=80',
      categoria: 'GROOMING',
      tipo: 'servicio',
      unidadMedida: 'ZZ - Servicio',
      stockActual: 99,
      tipoDescuento: 'Monto',
      descuentoItem: 0,
      tipoPrecio: 'Precio unitario (Ventas)',
      tipoIgv: 'Gravado (Paga IGV)',
      descripcionIgv: 'Gravado - Operacion Onerosa'
    }
  ];
  posNotaAdicional = '';
  posDescuentoGlobalValor = 0;
  posDescuentoGlobalTipo: 'PORCENTAJE' | 'MONTO' = 'PORCENTAJE';
  posExportacion = false;

  // Modal Edición / Desglose de Ítem (al seleccionar un producto o editar ítem)
  showModalEdicionItem = false;
  editandoIndiceCart: number | null = null;
  itemModalForm: CartItemPOS = this.crearItemFormVacio();

  // Menú desplegable Tarjeta (F6)
  showMenuTarjeta = false;
  opcionesTarjeta = ['VOUCHER', 'YAPE', 'IZY PAY', 'POS VISA', 'PLIN', 'DEPÓSITO', 'TRANSFERENCIA'];

  // Modal Pago POS (F10)
  private ventasService = inject(VentasService);
  showModalCobroPOS = false;
  mostrarOpcionesTarjeta = false;
  posMetodoPago = 'EFECTIVO';
  posTarjetaSubmetodo = 'YAPE';
  posMontoIngresado = 0;
  posNroOperacion = '';
  pagosAplicados: PagoParcialPOS[] = [];

  products: Producto[] = [];
  servicios: ServicioVeterinario[] = [];

  constructor(
    public counterState: CounterStateService,
    private productsService: SupabaseProductsService,
    private serviciosAdminService: ServiciosAdminService
  ) {}

  ngOnInit(): void {
    this.productsService.getProductsStream().subscribe((prods: any) => {
      if (prods && prods.length > 0) {
        this.products = prods;
      }
    });

    this.serviciosAdminService.servicios$.subscribe(servs => {
      if (servs && servs.length > 0) {
        this.servicios = servs;
      }
    });

    this.serviciosAdminService.cargarServicios().then(servs => {
      if (servs && servs.length > 0) {
        this.servicios = servs;
      }
    });

    if (this.counterState.cuentaParaCobrarPOS) {
      this.cargarCuentaActivaEnPOS(this.counterState.cuentaParaCobrarPOS);
      this.counterState.cuentaParaCobrarPOS = null;
    }
  }

  private cargarCuentaActivaEnPOS(c: CuentaActivaCobro): void {
    this.cartPOS = c.detalles.map((d, idx) => ({
      id: `ord-${c.id_orden}-${idx}`,
      nombre: d.item,
      precio: d.precio,
      cantidad: d.cantidad || 1,
      imagen: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=120&auto=format&fit=crop&q=80',
      categoria: 'CUENTA',
      tipo: 'servicio'
    }));

    const tutorNorm = (c.tutor || '').trim().toLowerCase();
    const clienteMatch = this.counterState.clientes.find(cl => {
      const full = `${cl.nombres} ${cl.apellidos}`.trim().toLowerCase();
      return full === tutorNorm || full.includes(tutorNorm) || tutorNorm.includes(full);
    });

    if (clienteMatch) {
      this.seleccionarCliente(clienteMatch);
    } else if (c.tutor) {
      this.clienteSeleccionado = {
        id: Date.now(),
        tipoDoc: 'DNI',
        nroDoc: '00000000',
        nombres: c.tutor,
        apellidos: '',
        telefono: '',
        email: '',
        direccion: '',
        cantMascotas: 1,
        estado: 'Activo'
      } as ClienteTutor;
      this.mascotasDelClientePOS = [];
    }

    if (c.paciente) {
      const pacNorm = c.paciente.trim().toLowerCase();
      const petMatch =
        this.mascotasDelClientePOS.find(m => m.nombre.trim().toLowerCase() === pacNorm) ||
        this.counterState.mascotas.find(m => m.nombre.trim().toLowerCase() === pacNorm);

      if (petMatch && !this.mascotasDelClientePOS.some(m => m.nombre.trim().toLowerCase() === pacNorm)) {
        this.mascotasDelClientePOS = [petMatch, ...this.mascotasDelClientePOS];
      } else if (!petMatch) {
        this.mascotasDelClientePOS = [
          {
            id: Date.now(),
            nombre: c.paciente,
            especie: 'Canino',
            raza: '',
            sexo: 'Macho',
            tutorNombre: c.tutor,
            tutorDni: this.clienteSeleccionado?.nroDoc || '',
            tutorTelefono: '',
            estado: 'Activo'
          } as MascotaRegistro,
          ...this.mascotasDelClientePOS
        ];
      }

      this.mascotaSeleccionadaNombre = petMatch ? petMatch.nombre : c.paciente;
      this.clienteAsociado = this.mascotaSeleccionadaNombre;
    }
  }

  private crearItemFormVacio(): CartItemPOS {
    return {
      id: '',
      codigo: '',
      nombre: '',
      precio: 0,
      cantidad: 1,
      imagen: '',
      categoria: 'GENERAL',
      tipo: 'producto',
      unidadMedida: 'NIU - UI',
      stockActual: 0,
      tipoDescuento: 'Monto',
      descuentoItem: 0,
      tipoPrecio: 'Precio unitario (Ventas)',
      tipoIgv: 'Gravado (Paga IGV)',
      descripcionIgv: 'Gravado - Operacion Onerosa'
    };
  }

  // ---------------- CLIENTE (BUSCAR / NUEVO) ----------------
  get clienteNombreDisplay(): string {
    if (!this.clienteSeleccionado) return 'Sin cliente seleccionado';
    return `${this.clienteSeleccionado.nombres} ${this.clienteSeleccionado.apellidos}`.trim();
  }

  get clienteDocDisplay(): string {
    return this.clienteSeleccionado ? this.clienteSeleccionado.nroDoc : '00000000';
  }

  seleccionarCliente(c: ClienteTutor): void {
    this.clienteSeleccionado = c;
    const nombreFull = `${c.nombres} ${c.apellidos}`.trim();
    this.mascotasDelClientePOS = this.counterState.mascotas.filter(
      m => m.tutorDni === c.nroDoc || m.tutorNombre?.toLowerCase() === nombreFull.toLowerCase()
    );
    this.mascotaSeleccionadaNombre = this.mascotasDelClientePOS.length === 1 ? this.mascotasDelClientePOS[0].nombre : '';
    this.clienteAsociado = this.mascotaSeleccionadaNombre;
    this.clienteBusquedaQuery = '';
    this.showDropdownClientes = false;
  }

  limpiarClienteSeleccionado(): void {
    this.clienteSeleccionado = null;
    this.mascotasDelClientePOS = [];
    this.mascotaSeleccionadaNombre = '';
    this.clienteAsociado = '';
    this.clienteBusquedaQuery = '';
    this.showDropdownClientes = false;
  }

  get razasDisponiblesPOS(): string[] {
    const base = this.nuevaMascotaForm.especie === 'FELINO' ? this.razasFelinasPOS : this.razasCaninasPOS;
    const q = this.razaSearchTextPOS.toLowerCase().trim();
    return q ? base.filter(r => r.toLowerCase().includes(q)) : base;
  }

  seleccionarRazaPOS(raza: string): void {
    this.nuevaMascotaForm.raza = raza;
    this.razaSearchTextPOS = raza;
    this.showRazaDropdownPOS = false;
  }

  abrirModalNuevaMascotaPOS(): void {
    if (!this.clienteSeleccionado) {
      this.onNotificar.emit('Primero selecciona o registra un cliente.');
      return;
    }
    this.subTabNuevaMascotaPOS = 'datos';
    this.razaSearchTextPOS = '';
    this.showRazaDropdownPOS = false;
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
    this.showModalNuevaMascota = true;
  }

  guardarNuevaMascotaPOS(): void {
    if (!this.clienteSeleccionado || !this.nuevaMascotaForm.nombre.trim()) {
      this.onNotificar.emit('Ingresa el nombre de la mascota.');
      return;
    }
    const tutorNombre = `${this.clienteSeleccionado.nombres} ${this.clienteSeleccionado.apellidos}`.trim();
    const razaFinal = (this.razaSearchTextPOS || this.nuevaMascotaForm.raza || '').trim().toUpperCase() || 'CRUZADO / MESTIZO';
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
    this.clienteSeleccionado.cantMascotas = (this.clienteSeleccionado.cantMascotas || 0) + 1;
    this.mascotasDelClientePOS = [nuevaMascota, ...this.mascotasDelClientePOS];
    this.mascotaSeleccionadaNombre = nuevaMascota.nombre;
    this.clienteAsociado = nuevaMascota.nombre;
    this.showModalNuevaMascota = false;
    this.onNotificar.emit(`Mascota "${nuevaMascota.nombre}" registrada para ${tutorNombre}.`);
    this.counterState.syncGuardarMascota(nuevaMascota);
  }

  get clientesSugeridos(): ClienteTutor[] {
    const q = this.clienteBusquedaQuery.toLowerCase().trim();
    if (!q) return this.counterState.clientes.slice(0, 6);
    return this.counterState.clientes
      .filter(c => `${c.nombres} ${c.apellidos}`.toLowerCase().includes(q) || c.nroDoc.includes(q))
      .slice(0, 6);
  }

  abrirModalNuevoCliente(): void {
    const q = this.clienteBusquedaQuery.trim();
    const esNumero = /^\d+$/.test(q);
    this.subTabNuevoClientePOS = 'personales';
    this.mostrarFechaNacimientoPOS = false;
    this.mostrarTelefonoAdicionalPOS = false;
    this.mostrarRefDireccionPOS = false;
    this.mostrarZonaResidenciaPOS = false;
    this.nuevoClienteForm = {
      id: 0,
      tipoDoc: esNumero && q.length === 11 ? 'RUC' : 'DNI',
      nroDoc: esNumero ? q : '',
      nombres: !esNumero ? q : '',
      apellidos: '',
      telefono: '',
      telefonoSecundario: '',
      email: '',
      direccion: '',
      distrito: 'San Miguel',
      departamento: 'LIMA',
      provincia: 'LIMA',
      prefijoTelefonico: '+51',
      colorAsignado: '#0F9EDA',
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
    this.showDropdownClientes = false;
    this.showModalNuevoCliente = true;
  }

  guardarNuevoClientePOS(): void {
    if (!this.nuevoClienteForm.nombres.trim() || !this.nuevoClienteForm.apellidos.trim() || !this.nuevoClienteForm.telefono.trim()) {
      this.onNotificar.emit('Ingresa nombre, apellido y teléfono móvil del cliente.');
      return;
    }
    const nuevo: ClienteTutor = {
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
    this.counterState.clientes.unshift(nuevo);
    this.seleccionarCliente(nuevo);
    this.showModalNuevoCliente = false;
    this.onNotificar.emit(`Cliente "${nuevo.nombres} ${nuevo.apellidos}" registrado y seleccionado.`);
    this.counterState.syncGuardarCliente(nuevo);
  }

  // ---------------- CATÁLOGO ----------------
  setCategoryFilter(cat: string): void {
    this.posCategoryFilter = cat;
    this.posDisplayLimit = this.posPageSize;
  }

  onSearchChange(): void {
    this.posDisplayLimit = this.posPageSize;
  }

  onPageSizeChange(): void {
    this.posDisplayLimit = Number(this.posPageSize) || 18;
  }

  cargarMas(): void {
    this.posDisplayLimit += Number(this.posPageSize) || 18;
  }

  get todosLosItems(): any[] {
    const prods = (this.products || []).map((p, idx) => ({
      id: `p-${p.id}`,
      codigo: `P${String(p.id || idx + 1).padStart(5, '0')}`,
      nombre: p.nombre,
      precio: Number(p.precio) || 0,
      categoria: (p.categoria || 'ACCESORIOS').toUpperCase(),
      imagen: p.imagen || 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=200&auto=format&fit=crop&q=80',
      tipo: 'producto' as const,
      stock: p.stock ?? 25,
      unidadMedida: 'NIU - UI'
    }));

    const servs = (this.servicios || []).filter(s => s.disponible !== false).map((s, idx) => ({
      id: `s-${s.id || idx}`,
      codigo: `S${String(idx + 1).padStart(5, '0')}`,
      nombre: s.nombre,
      precio: Number(s.precio) || 0,
      categoria: (s.categoria || 'CONSULTAS').toUpperCase(),
      imagen: 'https://images.unsplash.com/photo-1516734212186-a967f81ad0d7?w=200&auto=format&fit=crop&q=80',
      tipo: 'servicio' as const,
      stock: 999,
      unidadMedida: 'ZZ - Servicio'
    }));

    return [...prods, ...servs];
  }

  get posItemsFiltrados(): any[] {
    const q = this.posSearchQuery.toLowerCase().trim();
    const cat = this.posCategoryFilter;

    return this.todosLosItems.filter(item => {
      const matchQ = !q || (
        this.posCriterioBusqueda === 'codigo'
          ? item.codigo.toLowerCase().includes(q)
          : item.nombre.toLowerCase().includes(q) || item.categoria.toLowerCase().includes(q) || item.codigo.toLowerCase().includes(q)
      );

      let matchCat = true;
      if (cat === 'TODOS') {
        matchCat = true;
      } else if (cat === 'POPULARES') {
        matchCat = item.precio > 0 && item.precio <= 80;
      } else {
        matchCat = item.categoria === cat;
      }

      return matchQ && matchCat;
    });
  }

  get posItemsDisponibles(): any[] {
    return this.posItemsFiltrados.slice(0, this.posDisplayLimit);
  }

  get tieneMasItems(): boolean {
    return this.posDisplayLimit < this.posItemsFiltrados.length;
  }

  // ---------------- MODAL DESGLOSE / EDICIÓN DE ÍTEM ----------------
  seleccionarProductoParaDesglose(item: any): void {
    this.editandoIndiceCart = null;
    this.itemModalForm = {
      id: item.id,
      codigo: item.codigo || 'P00001',
      nombre: item.nombre,
      precio: Number(item.precio) || 0,
      cantidad: 1,
      imagen: item.imagen,
      categoria: item.categoria,
      tipo: item.tipo,
      unidadMedida: item.unidadMedida || (item.tipo === 'servicio' ? 'ZZ - Servicio' : 'NIU - UI'),
      stockActual: item.stock ?? 0,
      tipoDescuento: 'Monto',
      descuentoItem: 0,
      tipoPrecio: 'Precio unitario (Ventas)',
      tipoIgv: 'Gravado (Paga IGV)',
      descripcionIgv: 'Gravado - Operacion Onerosa'
    };
    this.showModalEdicionItem = true;
  }

  editarItemDeVenta(index: number): void {
    const it = this.cartPOS[index];
    if (!it) return;
    this.editandoIndiceCart = index;
    this.itemModalForm = { ...it };
    this.showModalEdicionItem = true;
  }

  guardarItemModal(): void {
    if (!this.itemModalForm.nombre.trim()) return;
    const cantidad = Math.max(1, Number(this.itemModalForm.cantidad) || 1);
    const precio = Math.max(0, Number(this.itemModalForm.precio) || 0);
    const descuento = Math.max(0, Number(this.itemModalForm.descuentoItem) || 0);

    const itemFinal: CartItemPOS = {
      ...this.itemModalForm,
      cantidad,
      precio,
      descuentoItem: descuento
    };

    if (this.editandoIndiceCart !== null && this.cartPOS[this.editandoIndiceCart]) {
      this.cartPOS[this.editandoIndiceCart] = itemFinal;
    } else {
      const existing = this.cartPOS.find(c => c.id === itemFinal.id && c.precio === itemFinal.precio && (c.descuentoItem || 0) === (itemFinal.descuentoItem || 0));
      if (existing) {
        existing.cantidad += cantidad;
      } else {
        this.cartPOS.push(itemFinal);
      }
    }

    this.showModalEdicionItem = false;
    this.editandoIndiceCart = null;
  }

  agregarRapidoPOS(item: any, event: Event): void {
    event.stopPropagation();
    const existing = this.cartPOS.find(c => c.id === item.id);
    if (existing) {
      existing.cantidad++;
    } else {
      this.cartPOS.push({
        id: item.id,
        codigo: item.codigo,
        nombre: item.nombre,
        precio: item.precio,
        cantidad: 1,
        imagen: item.imagen,
        categoria: item.categoria,
        tipo: item.tipo,
        unidadMedida: item.unidadMedida || 'NIU - UI',
        stockActual: item.stock ?? 0,
        tipoDescuento: 'Monto',
        descuentoItem: 0,
        tipoPrecio: 'Precio unitario (Ventas)',
        tipoIgv: 'Gravado (Paga IGV)',
        descripcionIgv: 'Gravado - Operacion Onerosa'
      });
    }
  }

  incrementarCantidadPOS(index: number): void {
    if (this.cartPOS[index]) this.cartPOS[index].cantidad++;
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
    this.posDescuentoGlobalValor = 0;
    this.posExportacion = false;
  }

  nuevoPedidoPOS(): void {
    this.limpiarPOS();
    this.limpiarClienteSeleccionado();
    this.onNotificar.emit('Nueva venta iniciada.');
  }

  // ---------------- CÁLCULOS DE VENTA E IGV ----------------
  calcularTotalLinea(it: CartItemPOS): number {
    const bruto = it.precio * it.cantidad;
    const descVal = Number(it.descuentoItem) || 0;
    const descuento = it.tipoDescuento === 'Porcentaje' ? (bruto * descVal) / 100 : descVal;
    return Math.max(0, bruto - descuento);
  }

  calcularPUValorVenta(it: CartItemPOS): number {
    if (it.tipoIgv === 'Exonerado' || it.tipoIgv === 'Inafecto') return it.precio;
    return it.precio / 1.18;
  }

  calcularIgvLinea(it: CartItemPOS): number {
    const totalLinea = this.calcularTotalLinea(it);
    if (it.tipoIgv === 'Exonerado' || it.tipoIgv === 'Inafecto') return 0;
    return totalLinea - (totalLinea / 1.18);
  }

  get descuentoItemsTotal(): number {
    return this.cartPOS.reduce((acc, it) => {
      const bruto = it.precio * it.cantidad;
      return acc + (bruto - this.calcularTotalLinea(it));
    }, 0);
  }

  get subtotalBrutoItems(): number {
    return this.cartPOS.reduce((acc, it) => acc + this.calcularTotalLinea(it), 0);
  }

  get descuentoGlobalMonto(): number {
    const val = Math.max(0, Number(this.posDescuentoGlobalValor) || 0);
    if (this.posDescuentoGlobalTipo === 'PORCENTAJE') {
      return Math.min(this.subtotalBrutoItems, (this.subtotalBrutoItems * val) / 100);
    }
    return Math.min(this.subtotalBrutoItems, val);
  }

  get descuentoTotalPOS(): number {
    return this.descuentoItemsTotal + this.descuentoGlobalMonto;
  }

  get totalPOS(): number {
    return Math.max(0, this.subtotalBrutoItems - this.descuentoGlobalMonto);
  }

  get igvPOS(): number {
    const ratioGlobal = this.subtotalBrutoItems > 0 ? this.totalPOS / this.subtotalBrutoItems : 1;
    const igvItems = this.cartPOS.reduce((acc, it) => acc + this.calcularIgvLinea(it), 0);
    return igvItems * ratioGlobal;
  }

  get subtotalPOS(): number {
    return Math.max(0, this.totalPOS - this.igvPOS);
  }

  // ---------------- PAGOS (EFECTIVO F4, TARJETA F6, GENERAR PAGO F10) ----------------
  abrirModalCobroPOS(metodoInicial = 'EFECTIVO'): void {
    if (this.cartPOS.length === 0) {
      this.onNotificar.emit('Agrega al menos un producto o servicio a la venta.');
      return;
    }
    this.showMenuTarjeta = false;
    this.posMetodoPago = metodoInicial;
    this.pagosAplicados = [];
    this.mostrarOpcionesTarjeta = this.opcionesTarjeta.includes(metodoInicial);
    this.posMontoIngresado = Number(this.totalPOS.toFixed(2));
    this.posNroOperacion = 'OP-' + Math.floor(100000 + Math.random() * 900000);
    this.showModalCobroPOS = true;
  }

  seleccionarOpcionTarjeta(opcion: string): void {
    this.posTarjetaSubmetodo = opcion;
    this.showMenuTarjeta = false;
    this.abrirModalCobroPOS(opcion);
    this.mostrarOpcionesTarjeta = true;
  }

  activarPagoTarjeta(): void {
    this.mostrarOpcionesTarjeta = true;
    this.posMetodoPago = this.posTarjetaSubmetodo;
  }

  aplicarBilleteRapido(monto: number): void {
    this.posMontoIngresado = monto;
  }

  get totalPagadoPOS(): number {
    return this.pagosAplicados.reduce((acc, p) => acc + p.monto, 0);
  }

  get saldoPendientePOS(): number {
    return Math.max(0, Number((this.totalPOS - this.totalPagadoPOS).toFixed(2)));
  }

  get vueltoPOS(): number {
    if (this.pagosAplicados.length > 0) {
      return Number(this.pagosAplicados.reduce((acc, p) => acc + (p.vuelto || 0), 0).toFixed(2));
    }
    const ingresado = Number(this.posMontoIngresado) || 0;
    return Math.max(0, Number((ingresado - this.totalPOS).toFixed(2)));
  }

  agregarPagoParcial(metodo: string): void {
    const saldo = this.saldoPendientePOS;
    if (saldo <= 0) return;

    const recibido = Number(this.posMontoIngresado) > 0 ? Number(this.posMontoIngresado) : saldo;
    const aplicado = Math.min(recibido, saldo);
    const vuelto = Math.max(0, Number((recibido - aplicado).toFixed(2)));

    this.pagosAplicados.push({
      metodo,
      monto: aplicado,
      recibido,
      vuelto,
      referencia: metodo === 'EFECTIVO' ? '' : this.posNroOperacion
    });
    this.posMetodoPago = metodo;
    this.posMontoIngresado = this.saldoPendientePOS;
  }

  quitarPagoParcial(idx: number): void {
    this.pagosAplicados.splice(idx, 1);
    this.posMontoIngresado = this.saldoPendientePOS;
  }

  confirmarCobroPOS(): void {
    const total = this.totalPOS;
    const serie = this.posTipoComprobante === 'FACTURA' ? 'F003' : (this.posTipoComprobante === 'NOTA_VENTA' ? 'NV01' : 'B003');
    const numero = String(Math.floor(1000 + Math.random() * 8999)).padStart(6, '0');
    const nroSerie = `${serie}-${numero}`;

    const metodoFinal = this.pagosAplicados.length > 0
      ? this.pagosAplicados.map(p => p.metodo).join(' + ')
      : this.posMetodoPago;

    const nombreCli = this.clienteSeleccionado ? this.clienteNombreDisplay : 'Cliente Mostrador';
    const docCli = this.clienteDocDisplay;
    const hoyFecha = new Date().toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const horaAhora = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const nuevoComp = {
      id: Date.now(),
      tipo: this.posTipoComprobante,
      serie,
      numero,
      cliente: nombreCli,
      docCliente: docCli,
      fecha: `${hoyFecha} ${horaAhora}`,
      total,
      metodoPago: metodoFinal,
      estado: 'EMITIDO' as const
    };
    this.counterState.comprobantes.unshift(nuevoComp);
    this.counterState.syncGuardarComprobante(nuevoComp);

    const nuevoMov: any = {
      id: Date.now() + 1,
      tipo: 'INGRESO' as const,
      canal: metodoFinal.toUpperCase().includes('EFECTIVO') ? 'EFECTIVO' : (metodoFinal.toUpperCase().includes('YAPE') ? 'YAPE' : (metodoFinal.toUpperCase().includes('PLIN') ? 'PLIN' : 'POS')),
      motivo: `Venta POS (${nombreCli}) - ${this.cartPOS.map(i => i.nombre).join(', ')}`,
      monto: total,
      hora: horaAhora,
      usuario: this.vendedorNombre,
      comprobante: nroSerie
    };
    this.counterState.movimientosCaja.unshift(nuevoMov);
    this.counterState.syncGuardarMovimientoCaja(nuevoMov);

    const itemsVendidos = this.cartPOS.map(i => ({
      id: i.id,
      nombre: i.nombre,
      cantidad: Number(i.cantidad) || 1,
      precio: Number(i.precio) || 0
    }));
    this.ventasService.registrarVenta(itemsVendidos, 'panel_vendedor', nombreCli);

    for (const item of this.cartPOS) {
      if (item.tipo === 'producto') {
        this.counterState.syncDescontarStockProducto(item.id, Number(item.cantidad) || 1);
      }
    }

    this.limpiarPOS();
    this.showModalCobroPOS = false;
    this.onNotificar.emit(`Cobro exitoso S/ ${total.toFixed(2)} (${metodoFinal}). Emitido ${this.posTipoComprobante} ${nroSerie}`);
  }

  guardarComoCuentaActiva(esPrecuenta = false): void {
    if (!this.counterState.esCajaAbiertaHoy) {
      this.onNotificar.emit('Debes aperturar la caja del día antes de generar pedidos o ventas.');
      return;
    }
    if (this.cartPOS.length === 0) return;
    const nombreCli = this.clienteSeleccionado ? this.clienteNombreDisplay : 'Cliente Mostrador';
    const nueva: CuentaActivaCobro = {
      id_orden: Math.floor(8000 + Math.random() * 1000),
      paciente: this.mascotaSeleccionadaNombre || this.clienteAsociado || 'Venta Mostrador',
      tutor: nombreCli,
      dni: this.clienteDocDisplay,
      origen: esPrecuenta ? 'Precuenta POS' : 'Pedido POS',
      estado: 'PRECARGADA',
      total: this.totalPOS,
      creadoEn: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      detalles: this.cartPOS.map(i => ({ item: i.nombre, tipo: i.tipo, precio: i.precio, cantidad: i.cantidad }))
    };
    this.counterState.cuentasActivas.unshift(nueva);
    this.counterState.syncGuardarCuentaActiva(nueva);
    this.limpiarPOS();
    this.onNotificar.emit(`${esPrecuenta ? 'Precuenta' : 'Pedido'} #${nueva.id_orden} generado por S/ ${nueva.total.toFixed(2)}.`);
  }
}
