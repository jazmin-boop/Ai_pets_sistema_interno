import { Component, Input, Output, EventEmitter, OnInit, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CounterStateService } from '../../../../services/counter-state.service';
import { ClienteTutor, MascotaRegistro } from '../../../../models/counter-panel.models';
import { PanelMascotaDetalleComponent } from '../panel-mascota-detalle/panel-mascota-detalle';

@Component({
  selector: 'app-panel-cliente-detalle',
  standalone: true,
  imports: [CommonModule, FormsModule, PanelMascotaDetalleComponent],
  templateUrl: './panel-cliente-detalle.html'
})
export class PanelClienteDetalleComponent implements OnInit {
  @Input() cliente!: ClienteTutor;
  @Output() onVolver = new EventEmitter<void>();
  @Output() onNotificar = new EventEmitter<string>();
  @Output() onNuevaMascota = new EventEmitter<ClienteTutor>();

  // Pestañas principales
  clienteTab: 'informacion' | 'mascotas' | 'compras' | 'correos' | 'consentimientos' | 'galeria' | 'auditoria' = 'informacion';
  
  // Subpestañas verticales de "Información"
  subTabInfo: 'personales' | 'contacto' | 'redes' | 'ubicacion' | 'fiscales' | 'configuracion' = 'configuracion';

  // Dropdown Más ▾ (Screenshot 10)
  showMasDropdown = false;
  showMenuComprobanteCliente: number | null = null;

  // Estado y pestañas de la Ficha Mascota
  mascotaSeleccionada: MascotaRegistro | null = null;
  mascotaTab: 'informacion' | 'historia' | 'calendario' | 'galeria' | 'compras' | 'peluqueria' | 'auditoria' = 'informacion';
  subTabMascotaInfo: 'generales' | 'configuracion' = 'generales';
  
  showNuevoHistoriaDropdown = false;
  showMasMascotaDropdown = false;
  mostrarInputNotaMascota = false;
  notaMascotaTexto = '';

  tiposEntradaClinica = [
    'Consulta', 'Control', 'Cirugía', 'Vacuna', 'Antiparasitario',
    'Antipulgas', 'Hospitalización', 'Triaje', 'Odontología',
    'Defunción', 'Dermatología', 'Orden de exámenes', 'Oftalmología'
  ];

  historialClinicoMascota = [
    {
      id: 1,
      tipo: 'Control',
      fecha: '21-02-2025 11:58 AM',
      motivo: 'Control',
      anamnesis: 'Ecografía y toma de muestra. Ya no ha tenido incontinencia desde la medicación de ayer.',
      examenClinico: 'Ecografía: Vejiga con paredes levemente engrosadas, no había sedimento. Bazo un poco grande y granular, no llega a estar apolillado. Corteza renal levemente incrementada de tamaño en ambos riñones. Gastritis leve, enteritis leve.',
      veterinario: 'Dr. Roberto Gómez',
      triaje: {
        peso: 32.1,
        temperatura: 38.5,
        fc: 110,
        fr: 24,
        condicion: 'Óptima'
      }
    }
  ];

  diasMesNoviembre = Array.from({ length: 30 }, (_, i) => i + 1);

  // Selector de Color (Preset Colors)
  showColorPicker = false;
  presetColors = [
    '#23b7e5', '#2196f3', '#e91e63', '#9c27b0', '#ffc107', '#ff9800',
    '#8bc34a', '#4caf50', '#f44336', '#c62828', '#78909c', '#212121'
  ];

  // Filtros y vistas de la Mascota
  filtroTipoHistoria = 'todos';
  showFiltrosHistoria = false;
  showFormatosDropdown = false;
  vistaCalendario: 'mes' | 'semana' | 'dia' | 'lista' = 'mes';
  busquedaComprasMascota = '';
  showMenuComprobanteMascota: number | null = null;

  comprasMascota = [
    {
      id: 1,
      fecha: '27-08-2026 07:42 PM',
      comprobante: 'FACTURA ELECTRONICA FV01 - 0000127',
      concepto: 'TRATAMIENTO 40 - 50KG',
      precio: 75.00,
      cantidad: 1,
      total: 75.00,
      estado: 'Pagado'
    },
    {
      id: 2,
      fecha: '27-08-2026 07:42 PM',
      comprobante: 'FACTURA ELECTRONICA FV01 - 0000127',
      concepto: 'CONSULTA MÉDICA',
      precio: 40.00,
      cantidad: 1,
      total: 40.00,
      estado: 'Pagado'
    },
    {
      id: 3,
      fecha: '21-02-2025 05:47 PM',
      comprobante: 'FACTURA ELECTRONICA FV01 - 0000057',
      concepto: 'UROCULTIVO COMPLETO BIO....',
      precio: 75.00,
      cantidad: 1,
      total: 75.00,
      estado: 'Pagado'
    },
    {
      id: 4,
      fecha: '21-02-2025 05:47 PM',
      comprobante: 'FACTURA ELECTRONICA FV01 - 0000057',
      concepto: 'Cistocentesis',
      precio: 20.00,
      cantidad: 1,
      total: 20.00,
      estado: 'Pagado'
    },
    {
      id: 5,
      fecha: '21-02-2025 05:47 PM',
      comprobante: 'FACTURA ELECTRONICA FV01 - 0000057',
      concepto: 'INYECTABLE TRAMADOL',
      precio: 15.00,
      cantidad: 1,
      total: 15.00,
      estado: 'Pagado'
    }
  ];

  ordenesPeluqueria = [
    {
      id: 1,
      fecha: '10-09-2026 03:30 PM',
      servicio: 'Baño medicado y corte higiénico',
      groomer: 'Carlos Méndez',
      estado: 'Completado',
      observaciones: 'Piel hidratada, sin pulgas ni garrapatas. Corte de uñas completado.'
    }
  ];

  auditoriaMascota = [
    {
      fecha: '15-03-2022 11:21 AM',
      modulo: 'Mascotas',
      accion: 'Creación',
      valorAnterior: '-',
      responsable: 'aime leonor torres gonzales'
    }
  ];

  // Estados de edición por subpestaña (Screenshots 1-7)
  editandoSubTab: { [key: string]: boolean } = {
    personales: false,
    contacto: false,
    redes: false,
    ubicacion: false,
    fiscales: false,
    configuracion: false
  };

  mostrarFechaNacimientoCliente = false;
  mostrarTelefonoAdicional = false;
  mostrarDeptProvDist = false;
  mostrarRefDireccion = false;
  mostrarZonaResidencia = false;

  // Modal Nueva Mascota (Screenshots 8, 9, 10)
  showModalNuevaMascota = false;
  subTabNuevaMascota: 'datos' | 'configuracion' | 'grooming' = 'datos';
  nuevaMascotaForm: any = {
    nombre: '',
    fechaNacimiento: '',
    usarEdadAprox: false,
    hc: '',
    sexo: '',
    microchip: '',
    especie: 'Canino',
    raza: '',
    asegurado: 'No',
    etiquetas: '',
    notas: '',
    autoGrooming: 'Sí',
    frecuenciaGrooming: 'Selecciona',
    diaGrooming: 'Selecciona:'
  };

  @HostListener('document:click')
  onDocumentClick(): void {
    this.showMasDropdown = false;
    this.showColorPicker = false;
    this.showMasMascotaDropdown = false;
    this.showNuevoHistoriaDropdown = false;
    this.showFormatosDropdown = false;
    this.showMenuComprobanteMascota = null;
    this.showMenuComprobanteCliente = null;
  }

  activarEdicion(subTab: string): void {
    this.editandoSubTab[subTab] = true;
  }

  cancelarEdicion(subTab: string): void {
    this.editandoSubTab[subTab] = false;
  }

  guardarSubTab(subTab: string): void {
    this.editandoSubTab[subTab] = false;
    if (this.cliente) this.counterState.syncActualizarCliente(this.cliente);
    this.onNotificar.emit('Cambios guardados correctamente');
  }

  abrirModalNuevaMascota(): void {
    this.subTabNuevaMascota = 'datos';
    this.nuevaMascotaForm = {
      nombre: '',
      fechaNacimiento: '',
      usarEdadAprox: false,
      hc: `HC-${Math.floor(100 + Math.random() * 900)}`,
      sexo: '',
      microchip: '',
      especie: 'Canino',
      raza: '',
      asegurado: 'No',
      etiquetas: '',
      notas: '',
      autoGrooming: 'Sí',
      frecuenciaGrooming: 'Selecciona',
      diaGrooming: 'Selecciona:'
    };
    this.showModalNuevaMascota = true;
  }

  cerrarModalNuevaMascota(): void {
    this.showModalNuevaMascota = false;
  }

  crearNuevaMascota(): void {
    if (!this.nuevaMascotaForm.nombre.trim()) {
      this.onNotificar.emit('Por favor ingrese el nombre de la mascota');
      return;
    }
    const nueva: MascotaRegistro = {
      id: Date.now(),
      nombre: this.nuevaMascotaForm.nombre,
      especie: this.nuevaMascotaForm.especie || 'Canino',
      raza: this.nuevaMascotaForm.raza || 'Mestizo',
      sexo: this.nuevaMascotaForm.sexo || 'Hembra',
      fechaNacimiento: this.nuevaMascotaForm.fechaNacimiento || '01-01-2023',
      edadCalculada: '2 años',
      esterilizado: false,
      color: 'Dorado',
      colorAsignado: '#23b7e5',
      pesoKg: 32.1,
      microchip: this.nuevaMascotaForm.microchip,
      tutorNombre: `${this.cliente.nombres} ${this.cliente.apellidos}`,
      tutorDni: this.cliente.nroDoc,
      tutorTelefono: this.cliente.telefono,
      direccion: this.cliente.direccion || 'Av. Precursores 258',
      distrito: this.cliente.distrito || 'San Miguel',
      edadAprox: '2 años',
      nroHistoria: this.nuevaMascotaForm.hc || `HC-${Math.floor(100 + Math.random() * 900)}`,
      hc: this.nuevaMascotaForm.hc || '191',
      estado: 'Activo',
      asegurado: this.nuevaMascotaForm.asegurado === 'Sí',
      notas: this.nuevaMascotaForm.notas,
      autoGrooming: this.nuevaMascotaForm.autoGrooming === 'Sí',
      frecuenciaGrooming: this.nuevaMascotaForm.frecuenciaGrooming,
      diaGrooming: this.nuevaMascotaForm.diaGrooming,
      ultimoTriaje: {
        fecha: new Date().toLocaleDateString('es-PE'),
        peso: 32.1,
        pesoAnterior: 32.2,
        variacion: '-0.1 kg',
        temperatura: 38.5,
        frecuenciaCardiaca: 110,
        frecuenciaRespiratoria: 24,
        condicionCorporal: 'Óptima (3/5)',
        observacion: 'Triaje de registro inicial exitoso'
      }
    };
    this.counterState.mascotas.unshift(nueva);
    this.counterState.syncGuardarMascota(nueva);
    this.cliente.cantMascotas = (this.cliente.cantMascotas || 0) + 1;
    this.showModalNuevaMascota = false;
    this.onNotificar.emit(`Mascota ${nueva.nombre} creada exitosamente`);
  }

  toggleColorPicker(event: MouseEvent): void {
    event.stopPropagation();
    this.showColorPicker = !this.showColorPicker;
  }

  seleccionarColor(color: string): void {
    if (this.cliente) {
      this.cliente.colorAsignado = color;
    }
    this.showColorPicker = false;
    this.onNotificar.emit(`Color ${color} asignado al cliente`);
  }

  // Pestaña Historial de Compras
  busquedaCompras = '';
  showFiltrosCompras = false;
  filtroFechaCompras = 'personalizado';
  comprobanteSeleccionado: any | null = null;
  historialCompras = [
    {
      id: 1,
      comprobante: 'BOLETA DE VENTA ELECTRONICA BV01 - 0013127',
      serie: 'BV01',
      numero: '0013127',
      fechaEmision: '11-11-2026 10:34 AM',
      fechaVencimiento: '11-11-2026 10:34 AM',
      emisor: 'CENTRO VETERINARIO AI PETS',
      concepto: 'PROPLAN EN CANINO LATA GASTROINTESTINAL',
      mascota: 'Maya',
      precio: 19.00,
      cantidad: 1,
      total: 19.00,
      estado: 'Pagado',
      items: [
        { concepto: 'CONSULTA MÉDICA', valorUnitario: 33.90, cantidad: 1, subtotal: 33.90, descuento: 0.00, impuestos: 6.10, total: 40.00 },
        { concepto: 'CERENIA 0-5kg', valorUnitario: 21.19, cantidad: 1, subtotal: 21.19, descuento: 0.00, impuestos: 3.81, total: 25.00 },
        { concepto: 'PROPLAN EN CANINO LATA GASTROINTESTINAL', valorUnitario: 16.10, cantidad: 1, subtotal: 16.10, descuento: 0.00, impuestos: 2.90, total: 19.00 },
        { concepto: 'GASTROPET', valorUnitario: 1.27, cantidad: 4, subtotal: 5.08, descuento: 0.00, impuestos: 0.92, total: 6.00 },
        { concepto: 'CLAMOVET 250', valorUnitario: 2.12, cantidad: 4, subtotal: 8.48, descuento: 0.00, impuestos: 1.52, total: 10.00 }
      ]
    },
    {
      id: 2,
      comprobante: 'BOLETA DE VENTA ELECTRONICA BV01 - 0013127',
      serie: 'BV01',
      numero: '0013127',
      fechaEmision: '11-11-2026 10:34 AM',
      fechaVencimiento: '11-11-2026 10:34 AM',
      emisor: 'CENTRO VETERINARIO AI PETS',
      concepto: 'GASTROPET',
      mascota: 'Maya',
      precio: 1.50,
      cantidad: 4,
      total: 6.00,
      estado: 'Pagado',
      items: [
        { concepto: 'GASTROPET SUSPENSIÓN', valorUnitario: 1.27, cantidad: 4, subtotal: 5.08, descuento: 0.00, impuestos: 0.92, total: 6.00 }
      ]
    },
    {
      id: 3,
      comprobante: 'BOLETA DE VENTA ELECTRONICA BV01 - 0013127',
      serie: 'BV01',
      numero: '0013127',
      fechaEmision: '11-11-2026 10:34 AM',
      fechaVencimiento: '11-11-2026 10:34 AM',
      emisor: 'CENTRO VETERINARIO AI PETS',
      concepto: 'CLAMOVET 250',
      mascota: 'Maya',
      precio: 2.50,
      cantidad: 4,
      total: 10.00,
      estado: 'Pagado',
      items: [
        { concepto: 'CLAMOVET 250 MG', valorUnitario: 2.12, cantidad: 4, subtotal: 8.48, descuento: 0.00, impuestos: 1.52, total: 10.00 }
      ]
    }
  ];

  // Pestaña Correos
  busquedaCorreos = '';
  correosHistorial: {
    id: number;
    asunto: string;
    destinatario: string;
    cc?: string;
    cco?: string;
    cuerpo: string;
    fecha: string;
    estado: 'Enviado' | 'Borrador' | 'Reenviado';
    adjuntos?: { nombre: string; tamano: string }[];
  }[] = [
    {
      id: 1,
      asunto: 'Recordatorio de vacunación y control preventivo',
      destinatario: 'monica.mejia@gmail.com',
      cuerpo: 'Estimada Mónica,\n\nLe recordamos que su mascota tiene programado su refuerzo de vacuna anual esta semana en Centro Veterinario AI PETS.\n\nSaludos cordiales,\nEquipo AI PETS',
      fecha: '12-11-2026 09:15 AM',
      estado: 'Enviado',
      adjuntos: [{ nombre: 'Cartilla_Vacunacion.pdf', tamano: '245 KB' }]
    },
    {
      id: 2,
      asunto: 'Comprobante electrónico BV01 - 0013127',
      destinatario: 'monica.mejia@gmail.com',
      cuerpo: 'Estimada cliente,\n\nAdjuntamos su Boleta de Venta Electrónica BV01 - 0013127 correspondiente a su última atención.\n\nGracias por confiar en nosotros.',
      fecha: '11-11-2026 10:36 AM',
      estado: 'Enviado',
      adjuntos: [{ nombre: 'BV01-0013127.pdf', tamano: '180 KB' }]
    },
    {
      id: 3,
      asunto: 'Confirmación de cita de Grooming - Maya',
      destinatario: 'monica.mejia@gmail.com',
      cuerpo: 'Hola Mónica,\n\nConfirmamos la reserva de baño y corte para Maya el día viernes a las 11:00 AM.\n\n¡Los esperamos!',
      fecha: '08-11-2026 04:20 PM',
      estado: 'Borrador'
    }
  ];

  // Modal Gmail-style Correos
  showMenuCorreoId: number | null = null;
  mostrarModalCorreo = false;
  modoModalCorreo: 'nuevo' | 'editar' | 'reenviar' = 'nuevo';
  correoEditandoId: number | null = null;
  correoSeleccionadoVer: any | null = null;
  mostrarCcCorreo = false;
  mostrarCcoCorreo = false;
  modalCorreoExpandido = false;
  correoForm: {
    destinatario: string;
    cc: string;
    cco: string;
    asunto: string;
    cuerpo: string;
    adjuntos: { nombre: string; tamano: string }[];
  } = {
    destinatario: '',
    cc: '',
    cco: '',
    asunto: '',
    cuerpo: '',
    adjuntos: []
  };

  // Pestaña Galería (mismo diseño que Galería de Mascotas)
  galeriaArchivos: {
    id: number;
    nombre: string;
    tipoArchivo: 'Imagen' | 'PDF' | 'Documento' | 'Comprobante' | 'Identificación' | 'Video' | string;
    area: 'Administración' | 'Consulta Médica' | 'Laboratorio' | 'Imagenología' | 'Caja' | 'Grooming' | string;
    fecha: string;
    tamano: string;
    descripcion: string;
    previewUrl?: string;
    dataUrl?: string;
  }[] = [
    {
      id: 1,
      nombre: 'dni_cliente_verificado.pdf',
      tipoArchivo: 'Identificación',
      area: 'Administración',
      fecha: '11-11-2026',
      tamano: '420 KB',
      descripcion: 'Documento de identidad del titular registrado.'
    }
  ];

  showMenuGaleriaId: number | null = null;
  showModalGaleriaArchivo = false;
  editandoArchivoGaleria = false;
  showModalVerArchivo = false;
  archivoGaleriaSeleccionado: any = null;
  archivoCargadoEnModal = false;

  galeriaForm = {
    id: 0,
    nombre: '',
    tipoArchivo: 'Imagen',
    area: 'Administración',
    tamano: '0 KB',
    descripcion: '',
    previewUrl: '',
    dataUrl: ''
  };

  // Pestaña Auditoría (Screenshot 9)
  eventosAuditoria = [
    {
      fecha: '11-11-2026 10:02 AM',
      accion: 'Creación',
      valorAnterior: null,
      responsable: 'aime leonor torres gonzales',
      datos: {
        nombre: 'MONICA JESSENIA',
        apellido: 'MEJIA DE LOAYZA',
        nroDoc: '73026590',
        telefonoMovil: '983621167',
        direccion: 'Av. Precursores 258',
        departamento: 'LIMA',
        provincia: 'LIMA',
        prefijo: '+51',
        colorAsignado: '#23b7e5'
      }
    }
  ];

  // Consentimientos (CRUD completo)
  busquedaConsentimientos = '';
  showMenuConsentimientoId: number | null = null;
  showModalConsentimiento = false;
  editandoConsentimiento = false;
  showModalVerConsentimiento = false;
  consentimientoSeleccionado: any = null;

  consentimientosList: {
    id: number;
    titulo: string;
    mascota: string;
    fecha: string;
    estado: 'Firmado' | 'Pendiente' | 'Revocado' | string;
    responsable: string;
    detalle: string;
    archivoNombre?: string;
    archivoTamano?: string;
    archivoDataUrl?: string;
  }[] = [
    {
      id: 1,
      titulo: 'Consentimiento Informado para Cirugía y Anestesia General',
      mascota: 'Maya',
      fecha: '11-11-2026',
      estado: 'Firmado',
      responsable: 'Dr. Roberto Gómez',
      detalle: 'El propietario autoriza la realización del procedimiento quirúrgico y la administración de anestesia general tras haber sido informado de los riesgos y cuidados postoperatorios.'
    },
    {
      id: 2,
      titulo: 'Autorización de Desparasitación y Plan Vacunal',
      mascota: 'Maya',
      fecha: '05-10-2026',
      estado: 'Pendiente',
      responsable: 'Aime Leonor Torres',
      detalle: 'Autorización del titular para aplicar esquema anual de vacunación y desparasitación interna/externa.'
    }
  ];

  consentimientoForm = {
    id: 0,
    titulo: '',
    mascota: 'General',
    fecha: '',
    estado: 'Firmado',
    responsable: '',
    detalle: '',
    archivoNombre: '',
    archivoTamano: '',
    archivoDataUrl: ''
  };

  constructor(public counterState: CounterStateService) {}

  ngOnInit(): void {
    if (!this.cliente && this.counterState.clientes.length > 0) {
      this.cliente = this.counterState.clientes[0];
    }
  }

  get mascotasDelCliente(): MascotaRegistro[] {
    if (!this.cliente) return [];
    const fullName = `${this.cliente.nombres} ${this.cliente.apellidos}`.toLowerCase();
    const dni = this.cliente.nroDoc;
    return this.counterState.mascotas.filter(m => 
      (m.tutorDni && m.tutorDni === dni) ||
      m.tutorNombre.toLowerCase().includes(fullName) ||
      fullName.includes(m.tutorNombre.toLowerCase())
    );
  }

  toggleMasDropdown(event: MouseEvent): void {
    event.stopPropagation();
    this.showMasDropdown = !this.showMasDropdown;
  }

  abrirWhatsApp(): void {
    this.showMasDropdown = false;
    if (!this.cliente) return;
    const tel = this.cliente.telefono.replace(/\D/g, '');
    window.open(`https://wa.me/51${tel}?text=Hola%20${encodeURIComponent(this.cliente.nombres)},%20te%20escribimos%20de%20AI%20PETS`, '_blank');
  }

  llamarCliente(): void {
    this.showMasDropdown = false;
    if (!this.cliente) return;
    window.location.href = `tel:+51${this.cliente.telefono}`;
  }

  verComprobante(item: any): void {
    this.comprobanteSeleccionado = item;
  }

  cerrarComprobante(): void {
    this.comprobanteSeleccionado = null;
  }

  abrirModalNuevoArchivoGaleria(): void {
    this.editandoArchivoGaleria = false;
    this.archivoCargadoEnModal = false;
    this.galeriaForm = {
      id: 0,
      nombre: '',
      tipoArchivo: 'Imagen',
      area: 'Administración',
      tamano: '0 KB',
      descripcion: '',
      previewUrl: '',
      dataUrl: ''
    };
    this.showModalGaleriaArchivo = true;
  }

  private cargarArchivoEnModal(file: File): void {
    this.archivoCargadoEnModal = true;
    this.galeriaForm.nombre = file.name;
    this.galeriaForm.tamano = file.size > 1024 * 1024
      ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
      : `${Math.max(1, Math.round(file.size / 1024))} KB`;
    this.galeriaForm.previewUrl = '';
    this.galeriaForm.dataUrl = '';

    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      this.galeriaForm.dataUrl = result;
      if (file.type.startsWith('image/')) {
        this.galeriaForm.previewUrl = result;
      }
    };
    reader.readAsDataURL(file);

    if (file.type.includes('pdf')) {
      this.galeriaForm.tipoArchivo = 'PDF';
    } else if (file.type.startsWith('image/')) {
      this.galeriaForm.tipoArchivo = 'Imagen';
    } else if (file.type.startsWith('video/')) {
      this.galeriaForm.tipoArchivo = 'Video';
    } else {
      this.galeriaForm.tipoArchivo = 'Documento';
    }
  }

  onSeleccionarArchivoGaleria(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.cargarArchivoEnModal(input.files[0]);
      input.value = '';
    }
  }

  onDropArchivoGaleria(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    const files = event.dataTransfer?.files;
    if (files && files.length > 0) {
      this.cargarArchivoEnModal(files[0]);
    }
  }

  onDragOverArchivoGaleria(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
  }

  guardarArchivoGaleria(): void {
    if (!this.galeriaForm.nombre.trim()) {
      this.onNotificar.emit('Selecciona o ingresa el nombre del archivo');
      return;
    }
    const now = new Date();
    const fechaHoy = `${String(now.getDate()).padStart(2, '0')}-${String(now.getMonth() + 1).padStart(2, '0')}-${now.getFullYear()}`;

    if (this.editandoArchivoGaleria) {
      const idx = this.galeriaArchivos.findIndex(a => a.id === this.galeriaForm.id);
      if (idx !== -1) {
        this.galeriaArchivos[idx] = {
          ...this.galeriaArchivos[idx],
          nombre: this.galeriaForm.nombre.trim(),
          tipoArchivo: this.galeriaForm.tipoArchivo,
          area: this.galeriaForm.area,
          tamano: this.galeriaForm.tamano || this.galeriaArchivos[idx].tamano,
          descripcion: this.galeriaForm.descripcion,
          previewUrl: this.galeriaForm.previewUrl || this.galeriaArchivos[idx].previewUrl,
          dataUrl: this.galeriaForm.dataUrl || this.galeriaArchivos[idx].dataUrl
        };
      }
      this.onNotificar.emit('Archivo actualizado en la galería');
    } else {
      this.galeriaArchivos.unshift({
        id: Date.now(),
        nombre: this.galeriaForm.nombre.trim(),
        tipoArchivo: this.galeriaForm.tipoArchivo,
        area: this.galeriaForm.area,
        fecha: fechaHoy,
        tamano: this.galeriaForm.tamano || '240 KB',
        descripcion: this.galeriaForm.descripcion,
        previewUrl: this.galeriaForm.previewUrl || undefined,
        dataUrl: this.galeriaForm.dataUrl || undefined
      });
      this.onNotificar.emit(`Archivo "${this.galeriaForm.nombre.trim()}" subido a la galería`);
    }
    this.showModalGaleriaArchivo = false;
  }

  verArchivoGaleria(item: any): void {
    this.showMenuGaleriaId = null;
    this.archivoGaleriaSeleccionado = item;
    this.showModalVerArchivo = true;
  }

  editarArchivoGaleria(item: any): void {
    this.showMenuGaleriaId = null;
    this.editandoArchivoGaleria = true;
    this.archivoCargadoEnModal = true;
    this.galeriaForm = {
      id: item.id,
      nombre: item.nombre,
      tipoArchivo: item.tipoArchivo,
      area: item.area,
      tamano: item.tamano,
      descripcion: item.descripcion || '',
      previewUrl: item.previewUrl || '',
      dataUrl: item.dataUrl || ''
    };
    this.showModalGaleriaArchivo = true;
  }

  descargarArchivoGaleria(item: any): void {
    this.showMenuGaleriaId = null;
    if (!item) return;
    const link = document.createElement('a');
    if (item.dataUrl || item.previewUrl) {
      link.href = item.dataUrl || item.previewUrl;
    } else {
      const contenido = `Archivo: ${item.nombre}\nTipo: ${item.tipoArchivo}\nÁrea: ${item.area}\nFecha: ${item.fecha}\nTamaño: ${item.tamano}\nDescripción: ${item.descripcion || '-'}\n`;
      const blob = new Blob([contenido], { type: 'application/octet-stream' });
      link.href = URL.createObjectURL(blob);
    }
    link.download = item.nombre || 'archivo';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    this.onNotificar.emit(`Descargando "${item.nombre}"`);
  }

  eliminarArchivoGaleria(item: any): void {
    this.showMenuGaleriaId = null;
    this.galeriaArchivos = this.galeriaArchivos.filter(a => a.id !== item.id);
    this.onNotificar.emit(`Archivo "${item.nombre}" eliminado de la galería`);
  }

  get consentimientosFiltrados() {
    const q = this.busquedaConsentimientos.trim().toLowerCase();
    if (!q) return this.consentimientosList;
    return this.consentimientosList.filter(c =>
      c.titulo.toLowerCase().includes(q) ||
      c.responsable.toLowerCase().includes(q) ||
      c.mascota.toLowerCase().includes(q) ||
      c.estado.toLowerCase().includes(q)
    );
  }

  abrirModalNuevoConsentimiento(): void {
    this.editandoConsentimiento = false;
    const now = new Date();
    const fechaHoy = `${String(now.getDate()).padStart(2, '0')}-${String(now.getMonth() + 1).padStart(2, '0')}-${now.getFullYear()}`;
    const primeraMascota = this.mascotasDelCliente.length > 0 ? this.mascotasDelCliente[0].nombre : 'General';
    this.consentimientoForm = {
      id: 0,
      titulo: '',
      mascota: primeraMascota,
      fecha: fechaHoy,
      estado: 'Firmado',
      responsable: 'Dr. Roberto Gómez',
      detalle: '',
      archivoNombre: '',
      archivoTamano: '',
      archivoDataUrl: ''
    };
    this.showModalConsentimiento = true;
  }

  aplicarPlantillaConsentimiento(titulo: string): void {
    this.consentimientoForm.titulo = titulo;
    if (!this.consentimientoForm.detalle.trim()) {
      this.consentimientoForm.detalle = `El titular autoriza el procedimiento correspondiente a "${titulo}" en Centro Veterinario AI PETS, declarando haber recibido la información médica y de riesgos necesaria.`;
    }
  }

  verConsentimiento(con: any): void {
    this.showMenuConsentimientoId = null;
    this.consentimientoSeleccionado = con;
    this.showModalVerConsentimiento = true;
  }

  editarConsentimiento(con: any): void {
    this.showMenuConsentimientoId = null;
    this.showModalVerConsentimiento = false;
    this.editandoConsentimiento = true;
    this.consentimientoForm = {
      id: con.id,
      titulo: con.titulo,
      mascota: con.mascota || 'General',
      fecha: con.fecha,
      estado: con.estado,
      responsable: con.responsable,
      detalle: con.detalle || '',
      archivoNombre: con.archivoNombre || '',
      archivoTamano: con.archivoTamano || '',
      archivoDataUrl: con.archivoDataUrl || ''
    };
    this.showModalConsentimiento = true;
  }

  onSeleccionarArchivoConsentimientoModal(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      const file = input.files[0];
      this.consentimientoForm.archivoNombre = file.name;
      this.consentimientoForm.archivoTamano = file.size > 1024 * 1024
        ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.max(1, Math.round(file.size / 1024))} KB`;
      const reader = new FileReader();
      reader.onload = () => {
        this.consentimientoForm.archivoDataUrl = String(reader.result || '');
      };
      reader.readAsDataURL(file);
      if (this.consentimientoForm.estado === 'Pendiente') {
        this.consentimientoForm.estado = 'Firmado';
      }
      input.value = '';
    }
  }

  subirArchivoConsentimientoRow(event: Event, con: any): void {
    this.showMenuConsentimientoId = null;
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      const file = input.files[0];
      con.archivoNombre = file.name;
      con.archivoTamano = file.size > 1024 * 1024
        ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.max(1, Math.round(file.size / 1024))} KB`;
      const reader = new FileReader();
      reader.onload = () => {
        con.archivoDataUrl = String(reader.result || '');
      };
      reader.readAsDataURL(file);
      if (con.estado === 'Pendiente') {
        con.estado = 'Firmado';
      }
      this.onNotificar.emit(`Consentimiento "${file.name}" subido correctamente`);
      input.value = '';
    }
  }

  descargarConsentimiento(con: any): void {
    this.showMenuConsentimientoId = null;
    if (!con) return;
    const link = document.createElement('a');
    if (con.archivoDataUrl) {
      link.href = con.archivoDataUrl;
      link.download = con.archivoNombre || `${con.titulo}.pdf`;
    } else {
      const titular = `${this.cliente?.nombres || ''} ${this.cliente?.apellidos || ''}`.trim();
      const dni = this.cliente?.nroDoc || '-';
      const htmlDoc = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>${con.titulo}</title>
  <style>
    body { font-family: Arial, sans-serif; color: #1e293b; max-width: 720px; margin: 40px auto; padding: 24px; line-height: 1.6; }
    h1 { font-size: 18px; color: #0F9EDA; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px; }
    .meta { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px; margin: 16px 0; font-size: 13px; }
    .detalle { margin: 20px 0; font-size: 14px; white-space: pre-line; }
    .firmas { display: flex; justify-content: space-between; margin-top: 70px; gap: 40px; }
    .firma-box { flex: 1; border-top: 1px solid #334155; padding-top: 8px; text-align: center; font-size: 12px; }
  </style>
</head>
<body>
  <h1>CENTRO VETERINARIO AI PETS — ${con.titulo}</h1>
  <div class="meta">
    <div><strong>Titular:</strong> ${titular} (DNI: ${dni})</div>
    <div><strong>Mascota:</strong> ${con.mascota || 'General'}</div>
    <div><strong>Fecha:</strong> ${con.fecha}</div>
    <div><strong>Emitido por:</strong> ${con.responsable}</div>
    <div><strong>Estado:</strong> ${con.estado}</div>
  </div>
  <div class="detalle">${con.detalle || 'Autorizo el procedimiento indicado por el médico veterinario tratante.'}</div>
  <div class="firmas">
    <div class="firma-box">Firma del Propietario / Titular<br/>DNI: ${dni}</div>
    <div class="firma-box">Firma y Sello del Responsable<br/>${con.responsable}</div>
  </div>
</body>
</html>`;
      const blob = new Blob([htmlDoc], { type: 'text/html;charset=utf-8' });
      link.href = URL.createObjectURL(blob);
      const slug = con.titulo.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
      link.download = `${slug || 'consentimiento'}.html`;
    }
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    this.onNotificar.emit(`Descargando "${con.titulo}"`);
  }

  guardarConsentimiento(): void {
    if (!this.consentimientoForm.titulo.trim() || !this.consentimientoForm.responsable.trim()) {
      this.onNotificar.emit('Completa el título y el responsable del consentimiento');
      return;
    }

    if (this.editandoConsentimiento) {
      const idx = this.consentimientosList.findIndex(c => c.id === this.consentimientoForm.id);
      if (idx !== -1) {
        this.consentimientosList[idx] = {
          ...this.consentimientosList[idx],
          titulo: this.consentimientoForm.titulo.trim(),
          mascota: this.consentimientoForm.mascota,
          fecha: this.consentimientoForm.fecha.trim() || this.consentimientosList[idx].fecha,
          estado: this.consentimientoForm.estado,
          responsable: this.consentimientoForm.responsable.trim(),
          detalle: this.consentimientoForm.detalle.trim(),
          archivoNombre: this.consentimientoForm.archivoNombre || this.consentimientosList[idx].archivoNombre,
          archivoTamano: this.consentimientoForm.archivoTamano || this.consentimientosList[idx].archivoTamano,
          archivoDataUrl: this.consentimientoForm.archivoDataUrl || this.consentimientosList[idx].archivoDataUrl
        };
      }
      this.onNotificar.emit('Consentimiento actualizado correctamente');
    } else {
      const nextId = this.consentimientosList.length > 0 ? Math.max(...this.consentimientosList.map(c => c.id)) + 1 : 1;
      this.consentimientosList.unshift({
        id: nextId,
        titulo: this.consentimientoForm.titulo.trim(),
        mascota: this.consentimientoForm.mascota,
        fecha: this.consentimientoForm.fecha.trim() || '12-11-2026',
        estado: this.consentimientoForm.estado,
        responsable: this.consentimientoForm.responsable.trim(),
        detalle: this.consentimientoForm.detalle.trim(),
        archivoNombre: this.consentimientoForm.archivoNombre || undefined,
        archivoTamano: this.consentimientoForm.archivoTamano || undefined,
        archivoDataUrl: this.consentimientoForm.archivoDataUrl || undefined
      });
      this.onNotificar.emit('Consentimiento agregado correctamente');
    }

    this.showModalConsentimiento = false;
  }

  eliminarConsentimiento(con: any): void {
    this.showMenuConsentimientoId = null;
    this.showModalVerConsentimiento = false;
    this.consentimientosList = this.consentimientosList.filter(c => c.id !== con.id);
    this.onNotificar.emit(`Consentimiento "${con.titulo}" eliminado`);
  }

  verDetalleMascota(m: MascotaRegistro): void {
    this.mascotaSeleccionada = m;
    this.mascotaTab = 'informacion';
    this.subTabMascotaInfo = 'generales';
    if (!m.ultimoTriaje) {
      m.ultimoTriaje = {
        fecha: '12-11-2026',
        peso: m.pesoKg || 32.1,
        pesoAnterior: (m.pesoKg || 32.1) + 0.1,
        variacion: '-0.1 kg',
        temperatura: 38.5,
        frecuenciaCardiaca: 110,
        frecuenciaRespiratoria: 24,
        condicionCorporal: 'Óptima (3/5)',
        observacion: 'Paciente en buen estado nutricional y anímico.'
      };
    }
    this.onNotificar.emit(`Visualizando ficha de ${m.nombre}`);
  }

  cerrarDetalleMascota(): void {
    this.mascotaSeleccionada = null;
  }

  guardarNotaMascota(): void {
    if (this.mascotaSeleccionada && this.notaMascotaTexto.trim()) {
      this.mascotaSeleccionada.notas = this.notaMascotaTexto.trim();
      this.mostrarInputNotaMascota = false;
      this.notaMascotaTexto = '';
      this.onNotificar.emit('Nota guardada correctamente');
    }
  }

  abrirWhatsAppMascota(): void {
    this.showMasMascotaDropdown = false;
    this.abrirWhatsApp();
  }

  get correosFiltrados() {
    const q = this.busquedaCorreos.trim().toLowerCase();
    if (!q) return this.correosHistorial;
    return this.correosHistorial.filter(c =>
      c.asunto.toLowerCase().includes(q) ||
      c.destinatario.toLowerCase().includes(q) ||
      (c.cuerpo && c.cuerpo.toLowerCase().includes(q))
    );
  }

  private formatearFechaActualCorreo(): string {
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yyyy = now.getFullYear();
    let hours = now.getHours();
    const mins = String(now.getMinutes()).padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12 || 12;
    return `${dd}-${mm}-${yyyy} ${String(hours).padStart(2, '0')}:${mins} ${ampm}`;
  }

  abrirModalNuevoCorreo(): void {
    this.modoModalCorreo = 'nuevo';
    this.correoEditandoId = null;
    this.mostrarCcCorreo = false;
    this.mostrarCcoCorreo = false;
    this.modalCorreoExpandido = false;
    this.correoForm = {
      destinatario: this.cliente?.email || '',
      cc: '',
      cco: '',
      asunto: '',
      cuerpo: '',
      adjuntos: []
    };
    this.mostrarModalCorreo = true;
  }

  verCorreo(correo: any): void {
    this.showMenuCorreoId = null;
    this.correoSeleccionadoVer = correo;
  }

  cerrarVerCorreo(): void {
    this.correoSeleccionadoVer = null;
  }

  editarCorreo(correo: any): void {
    this.showMenuCorreoId = null;
    this.correoSeleccionadoVer = null;
    this.modoModalCorreo = 'editar';
    this.correoEditandoId = correo.id;
    this.mostrarCcCorreo = !!correo.cc;
    this.mostrarCcoCorreo = !!correo.cco;
    this.modalCorreoExpandido = false;
    this.correoForm = {
      destinatario: correo.destinatario || '',
      cc: correo.cc || '',
      cco: correo.cco || '',
      asunto: correo.asunto || '',
      cuerpo: correo.cuerpo || '',
      adjuntos: correo.adjuntos ? [...correo.adjuntos] : []
    };
    this.mostrarModalCorreo = true;
  }

  reenviarCorreo(correo: any): void {
    this.showMenuCorreoId = null;
    this.correoSeleccionadoVer = null;
    this.modoModalCorreo = 'reenviar';
    this.correoEditandoId = null;
    this.mostrarCcCorreo = false;
    this.mostrarCcoCorreo = false;
    this.modalCorreoExpandido = false;
    const asuntoReenvio = correo.asunto?.startsWith('Fwd:') ? correo.asunto : `Fwd: ${correo.asunto || ''}`;
    const cuerpoReenvio = `\n\n---------- Mensaje reenviado ---------\nDe: Centro Veterinario AI PETS <notificaciones@aipets.pe>\nFecha: ${correo.fecha}\nAsunto: ${correo.asunto}\nPara: ${correo.destinatario}\n\n${correo.cuerpo || ''}`;
    this.correoForm = {
      destinatario: correo.destinatario || this.cliente?.email || '',
      cc: '',
      cco: '',
      asunto: asuntoReenvio,
      cuerpo: cuerpoReenvio,
      adjuntos: correo.adjuntos ? [...correo.adjuntos] : []
    };
    this.mostrarModalCorreo = true;
  }

  eliminarCorreo(id: number): void {
    this.showMenuCorreoId = null;
    this.correosHistorial = this.correosHistorial.filter(c => c.id !== id);
    if (this.correoSeleccionadoVer?.id === id) {
      this.correoSeleccionadoVer = null;
    }
    this.onNotificar.emit('Correo eliminado del historial');
  }

  cerrarModalCorreo(): void {
    this.mostrarModalCorreo = false;
    this.correoEditandoId = null;
  }

  adjuntarArchivoCorreo(event: any): void {
    const files = event?.target?.files;
    if (!files || files.length === 0) return;
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const kb = Math.max(1, Math.round(f.size / 1024));
      const tamano = kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`;
      this.correoForm.adjuntos.push({ nombre: f.name, tamano });
    }
    if (event.target) event.target.value = '';
  }

  quitarAdjuntoCorreo(index: number): void {
    this.correoForm.adjuntos.splice(index, 1);
  }

  insertarPlantillaCorreo(tipo: 'saludo' | 'cita' | 'firma'): void {
    const nombreCliente = this.cliente?.nombres || 'Cliente';
    if (tipo === 'saludo') {
      this.correoForm.cuerpo = `Estimado(a) ${nombreCliente},\n\n` + this.correoForm.cuerpo;
    } else if (tipo === 'cita') {
      this.correoForm.cuerpo += `\nLe recordamos su próxima cita en Centro Veterinario AI PETS.`;
    } else if (tipo === 'firma') {
      this.correoForm.cuerpo += `\n\nSaludos cordiales,\nCentro Veterinario AI PETS`;
    }
  }

  guardarBorradorCorreo(): void {
    const fechaActual = this.formatearFechaActualCorreo();
    if (this.modoModalCorreo === 'editar' && this.correoEditandoId !== null) {
      const idx = this.correosHistorial.findIndex(c => c.id === this.correoEditandoId);
      if (idx !== -1) {
        this.correosHistorial[idx] = {
          ...this.correosHistorial[idx],
          destinatario: this.correoForm.destinatario.trim() || '(Sin destinatario)',
          cc: this.correoForm.cc.trim() || undefined,
          cco: this.correoForm.cco.trim() || undefined,
          asunto: this.correoForm.asunto.trim() || '(Sin asunto)',
          cuerpo: this.correoForm.cuerpo,
          fecha: fechaActual,
          estado: 'Borrador',
          adjuntos: [...this.correoForm.adjuntos]
        };
      }
    } else {
      const nextId = this.correosHistorial.length > 0 ? Math.max(...this.correosHistorial.map(c => c.id)) + 1 : 1;
      this.correosHistorial.unshift({
        id: nextId,
        asunto: this.correoForm.asunto.trim() || '(Sin asunto)',
        destinatario: this.correoForm.destinatario.trim() || '(Sin destinatario)',
        cc: this.correoForm.cc.trim() || undefined,
        cco: this.correoForm.cco.trim() || undefined,
        cuerpo: this.correoForm.cuerpo,
        fecha: fechaActual,
        estado: 'Borrador',
        adjuntos: [...this.correoForm.adjuntos]
      });
    }
    this.mostrarModalCorreo = false;
    this.correoEditandoId = null;
    this.onNotificar.emit('Correo guardado como borrador');
  }

  enviarCorreo(): void {
    if (!this.correoForm.destinatario.trim()) {
      this.onNotificar.emit('Ingresa al menos un destinatario');
      return;
    }
    const fechaActual = this.formatearFechaActualCorreo();
    const asuntoFinal = this.correoForm.asunto.trim() || '(Sin asunto)';
    const estadoFinal: 'Enviado' | 'Reenviado' = this.modoModalCorreo === 'reenviar' ? 'Reenviado' : 'Enviado';

    if (this.modoModalCorreo === 'editar' && this.correoEditandoId !== null) {
      const idx = this.correosHistorial.findIndex(c => c.id === this.correoEditandoId);
      if (idx !== -1) {
        this.correosHistorial[idx] = {
          ...this.correosHistorial[idx],
          destinatario: this.correoForm.destinatario.trim(),
          cc: this.correoForm.cc.trim() || undefined,
          cco: this.correoForm.cco.trim() || undefined,
          asunto: asuntoFinal,
          cuerpo: this.correoForm.cuerpo,
          fecha: fechaActual,
          estado: 'Enviado',
          adjuntos: [...this.correoForm.adjuntos]
        };
      }
    } else {
      const nextId = this.correosHistorial.length > 0 ? Math.max(...this.correosHistorial.map(c => c.id)) + 1 : 1;
      this.correosHistorial.unshift({
        id: nextId,
        asunto: asuntoFinal,
        destinatario: this.correoForm.destinatario.trim(),
        cc: this.correoForm.cc.trim() || undefined,
        cco: this.correoForm.cco.trim() || undefined,
        cuerpo: this.correoForm.cuerpo,
        fecha: fechaActual,
        estado: estadoFinal,
        adjuntos: [...this.correoForm.adjuntos]
      });
    }

    this.mostrarModalCorreo = false;
    this.correoEditandoId = null;
    this.onNotificar.emit(`Correo ${estadoFinal.toLowerCase()} a ${this.correoForm.destinatario.trim()}`);
  }

  guardarCambios(): void {
    if (this.cliente) this.counterState.syncActualizarCliente(this.cliente);
    this.onNotificar.emit(`Cambios guardados en el perfil de ${this.cliente.nombres}`);
    this.onVolver.emit();
  }

  cancelar(): void {
    this.onVolver.emit();
  }
}
