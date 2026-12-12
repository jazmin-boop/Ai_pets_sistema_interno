export interface MascotaRegistro {
  id: number;
  nombre: string;
  especie: 'Perro' | 'Gato' | 'Otro' | 'CANINO' | 'FELINO' | string;
  raza: string;
  sexo: 'M' | 'H' | 'Macho' | 'Hembra' | string;
  edadAprox: string;
  pesoKg: number;
  color: string;
  esterilizado: boolean;
  microchip?: string;
  tutorNombre: string;
  tutorDni: string;
  tutorTelefono: string;
  direccion: string;
  distrito: string;
  ultimaVisita?: string;
  estado: 'ACTIVA' | 'EN_TRATAMIENTO' | 'INACTIVA' | 'Activo' | 'Inactivo' | string;
  alergias?: string;
  foto?: string;
  // Campos añadidos de Vetpraxis
  nroHistoria?: string;
  hc?: string;
  fechaRegistro?: string;
  fechaNacimiento?: string;
  usarEdadAprox?: boolean;
  autoGrooming?: boolean;
  crearEventoGroomingAuto?: boolean;
  frecuenciaGrooming?: string;
  diaGrooming?: string;
  diaPreferidoGrooming?: string;
  colorAsignado?: string;
  edadCalculada?: string;
  asegurado?: boolean;
  etiquetas?: string[];
  notas?: string;
  ultimoTriaje?: {
    fecha?: string;
    peso?: number;
    pesoAnterior?: number;
    variacion?: string;
    temperatura?: number;
    frecuenciaCardiaca?: number;
    frecuenciaRespiratoria?: number;
    condicionCorporal?: string;
    observacion?: string;
  };
}

export interface ClienteTutor {
  id: number;
  tipoDoc: 'DNI' | 'CE' | 'PASAPORTE' | 'RUC';
  nroDoc: string;
  nombres: string;
  apellidos: string;
  fechaNacimiento?: string;
  telefono: string;
  telefonoSecundario?: string;
  telefonoTrabajo?: string;
  prefijoTelefonico?: string;
  email: string;
  emailConfirmado?: boolean;
  direccion: string;
  departamento?: string;
  provincia?: string;
  distrito: string;
  referenciaDireccion?: string;
  zonaResidencia?: string;
  cantMascotas: number;
  totalGastado: number;
  creadoEn: string;
  estado?: 'Activo' | 'Inactivo';
  facebook?: string;
  instagram?: string;
  ruc?: string;
  razonSocial?: string;
  actividadEconomica?: string;
  direccionFiscal?: string;
  colorAsignado?: string;
  esReferido?: boolean;
  esReferidoExterno?: boolean;
  etiqueta?: string;
  etiquetas?: string[];
  suscritoWhatsApp?: boolean;
  suscritoEmail?: boolean;
  suscritoEventos?: boolean;
  porcentajeDescuento?: number;
  descuentoAplicaA?: 'Todos' | 'Productos' | 'Servicios';
  observaciones?: string;
  consentimientoEmail?: boolean;
  consentimientoWhatsapp?: boolean;
}

export interface PacienteSalaEspera {
  id: number;
  ordenLlegada: number;
  fechaRegistro: string;
  paciente: string;
  especie: string;
  raza?: string;
  propietario: string;
  telefono?: string;
  medicoAsignado: string;
  estado: 'En espera' | 'En atención' | 'Atendido' | 'Cancelado';
  tipoAtencion: string;
  salaAsignada?: string;
  notas?: string;
}

export interface CitaAgendaCounter {
  id: number;
  tipo: 'MEDICA' | 'GROOMING' | 'MOVILIDAD';
  fecha: string;
  hora: string;
  paciente: string;
  especie: 'Perro' | 'Gato';
  raza: string;
  tutor: string;
  telefono: string;
  servicio: string;
  responsable: string;
  estado: 'PROGRAMADA' | 'LLEGO' | 'EN_ATENCION' | 'FINALIZADA' | 'CANCELADA';
  precio: number;
  requiereMovilidad: boolean;
  observacion?: string;
  horaLlegada?: string | null;
}

export interface CartItemPOS {
  id: number | string;
  codigo?: string;
  nombre: string;
  precio: number;
  cantidad: number;
  imagen: string;
  categoria: string;
  tipo: 'producto' | 'servicio';
  unidadMedida?: string;
  stockActual?: number;
  tipoDescuento?: 'Monto' | 'Porcentaje';
  descuentoItem?: number;
  tipoPrecio?: string;
  tipoIgv?: 'Gravado (Paga IGV)' | 'Exonerado' | 'Inafecto';
  descripcionIgv?: string;
}

export interface CuentaActivaCobro {
  id_orden: number;
  paciente: string;
  tutor: string;
  dni: string;
  origen: string;
  estado: 'PRECARGADA' | 'PAGADA' | 'ANULADA';
  total: number;
  detalles: { item: string; tipo: string; precio: number; cantidad?: number }[];
  creadoEn: string;
}

export interface ComprobanteEmitido {
  id: number;
  tipo: 'BOLETA' | 'FACTURA' | 'NOTA_VENTA';
  serie: string;
  numero: string;
  cliente: string;
  docCliente: string;
  fecha: string;
  total: number;
  metodoPago: string;
  estado: 'EMITIDO' | 'ANULADO';
}

export interface PresupuestoItem {
  concepto: string;
  costo: number;
  cantidad?: number;
  valorUnitario?: number;
  subtotal?: number;
  impuestos?: number;
  descuento?: number;
  mascota?: string;
}

export interface PlantillaPresupuesto {
  id: number;
  motivo: string;
  empresa: string;
  items: PresupuestoItem[];
  observaciones?: string;
  terminosCondiciones?: string;
  total: number;
}

export interface PresupuestoCirugia {
  id: number;
  paciente: string;
  tutor: string;
  procedimiento: string;
  cirugia?: string;
  veterinario: string;
  fecha: string;
  validoHasta: string;
  validez?: string;
  total: number;
  estado: 'EMITIDO' | 'ACEPTADO' | 'RECHAZADO' | 'APROBADO' | 'PENDIENTE';
  items?: PresupuestoItem[];
  rubros?: { concepto: string; costo: number }[];
  especie?: string;
  pesoKg?: number;
  empresa?: string;
  telefonos?: string;
  registradoPor?: string;
  observaciones?: string;
  terminosCondiciones?: string;
  descuentoGlobal?: number;
}

export interface MovimientoCajaFlujo {
  id: number;
  tipo: 'INGRESO' | 'EGRESO';
  canal: 'EFECTIVO' | 'YAPE' | 'PLIN' | 'POS' | 'TRANSFERENCIA';
  motivo: string;
  monto: number;
  hora: string;
  usuario: string;
  comprobante?: string;
}

export interface ProveedorEmpresa {
  id: number;
  ruc: string;
  razonSocial: string;
  contacto: string;
  telefono: string;
  telefonoFijo?: string;
  email: string;
  sitioWeb?: string;
  direccion?: string;
  cuentaBancaria?: string;
  formaPago?: string;
  observaciones?: string;
  categoria: string;
  activo: boolean;
}

export interface OrdenCompraDetalleItem {
  codigoBarras?: string;
  concepto: string;
  unidad?: string;
  cantidad: number;
  precioCompra: number;
  precioTotal: number;
  precioVenta: number;
}

export interface OrdenCompraItem {
  id: number;
  nroOrden: string;
  codigo?: string;
  proveedor: string;
  solicitadoPor?: string;
  almacenDestino?: string;
  fecha: string;
  total: number;
  subtotal?: number;
  impuestos?: number;
  descuentoPorcentaje?: number;
  observaciones?: string;
  estado: 'RECIBIDO' | 'PENDIENTE' | 'CANCELADO';
  cantItems?: number;
  comprobante?: string;
  items?: OrdenCompraDetalleItem[];
}

// ==========================================
// MODELO SQL: BLOQUE 5 - HISTORIA CLÍNICA ELECTRÓNICA & TRIAJE SIS/MINSA
// ==========================================
export interface TriajeSignosVitales {
  id_triaje?: number;
  id_cita?: number;
  paciente: string;
  peso_kg: number;
  temperatura_c: number;
  fc_lpm: number;          // Frecuencia Cardíaca (lpm)
  fr_rpm: number;          // Frecuencia Respiratoria (rpm)
  tllc_seg: number;        // Tiempo de Llenado Capilar (seg)
  condicion_corporal: string; // '1/5 Caquéctico', '2/5 Delgado', '3/5 Ideal', '4/5 Sobrepeso', '5/5 Obeso'
  mucosas: 'ROSADAS' | 'PÁLIDAS' | 'CONGESTIVAS' | 'ICTÉRICAS' | 'CIANÓTICAS';
  prioridad_sis: 'I_EMERGENCIA' | 'II_URGENCIA' | 'III_PRIORITARIO' | 'IV_NO_URGENTE';
  observaciones_triaje?: string;
  realizado_por: string;
  fecha_triaje: string;
}

export interface AtencionMedicaHCE {
  id_atencion: number;
  id_cita: number;
  id_veterinario: number;
  veterinarioNombre: string;
  colegiaturaCMVP: string;
  paciente: string;
  especie: string;
  raza: string;
  foto?: string;
  tutor: string;
  telefono: string;
  triaje?: TriajeSignosVitales;
  anamnesis: string;
  examen_fisico: string;
  diagnostico_presuntivo: string;
  diagnostico_definitivo?: string;
  tratamiento_evolucion: string;
  inicio: string;
  fin?: string;
  estado: 'ABIERTA' | 'CERRADA';
}

export interface RecetaMedicaHCE {
  id_receta: number;
  id_atencion: number;
  paciente: string;
  tutor: string;
  veterinario: string;
  colegiaturaCMVP: string;
  fecha: string;
  indicaciones_generales: string;
  detalles: {
    producto: string;
    dosis: string;
    frecuencia: string;
    duracion_dias: number;
    via: 'ORAL' | 'TÓPICA' | 'INCLINADA' | 'SUBCUTÁNEA' | 'INTRAMUSCULAR' | 'OFTÁLMICA' | 'ÓTICA';
  }[];
}

export interface ExamenLaboratorioHCE {
  id_examen: number;
  id_atencion: number;
  paciente: string;
  tutor: string;
  tutorDni?: string;
  tutorTelefono?: string;
  tipo_examen: string;
  categoria: 'HEMATOLOGÍA' | 'BIOQUÍMICA' | 'IMÁGENES (RX/ECO)' | 'COPROLOGÍA' | 'CITOLOGÍA';
  institucion_derivada?: string;
  ordenado_por?: string;
  motivo_atencion?: string;
  descripcion_caso?: string;
  diagnosticos?: string[];
  fecha_solicitud: string;
  resultado?: string;
  archivo_url?: string;
  archivo_nombre?: string;
  archivo_tamano?: string;
  archivo_tipo?: string;
  fecha_resultado?: string;
  estado: 'SOLICITADO' | 'EN_PROCESO' | 'COMPLETADO';
}

export interface InstitucionReferencia {
  id_institucion: number;
  nombre: string;
  tipo: 'LABORATORIO' | 'CLINICA_ESPECIALIZADA' | 'HOSPITAL_24H' | 'CENTRO_IMAGENES';
  ruc: string;
  direccion: string;
  distrito: string;
  telefono: string;
  email: string;
  contacto: string;
  servicios_convenio: string;
  activo: boolean;
}

export interface OrdenClinicaCargo {
  id_orden_detalle: number;
  paciente: string;
  item: string;
  tipo: 'servicio' | 'producto';
  cantidad: number;
  precio_unitario: number;
  subtotal: number;
  imputado_por: string;
  fecha: string;
}

// ==========================================
// MODELO SQL: BLOQUE 6 - GROOMING
// ==========================================
export interface HistorialGroomingItem {
  id: number;
  fecha: string;
  servicio: string;
  especificacion: string;
  groomer: string;
  notas?: string;
  precio: number;
}

export interface HistorialMedicoItem {
  id: number;
  fecha: string;
  tipo: string;
  descripcion: string;
  severidad: 'LEVE' | 'MODERADA' | 'ALTA';
  detectadoPor: string;
  indicacionTratamiento?: string;
}

export interface FichaGrooming {
  id_ficha: number;
  id_cita: number;
  id_groomer: number;
  groomerNombre: string;
  paciente: string;
  especie: 'Perro' | 'Gato';
  raza: string;
  foto?: string;
  tutor: string;
  telefono: string;
  especificacion_corte: string;
  indicaciones_recepcion: string;
  estado: 'EN_ESPERA' | 'EN_PROCESO' | 'LISTO_ENTREGA' | 'ENTREGADO';
  estacion?: string; // ej. 'En Tina', 'En Mesa', 'Secado'
  hora_inicio?: string;
  hora_fin?: string;
  horaCita: string;
  horaLlegada?: string;
  historialGrooming?: HistorialGroomingItem[];
  historialMedico?: HistorialMedicoItem[];
}

export interface IncidenciaGrooming {
  id_incidencia: number;
  id_ficha: number;
  paciente: string;
  id_usuario: number;
  groomerNombre: string;
  tipo?: string;
  severidad?: 'LEVE' | 'MODERADA' | 'ALTA';
  descripcion: string;
  fecha: string;
}

// ==========================================
// MODELO: CHOFER & MOVILIDAD (PET TAXI)
// ==========================================
export interface ParadaHojaRuta {
  id_parada: number;
  id_cita?: number;
  orden: number;
  tipo: 'RECOJO' | 'ENTREGA';
  paciente: string;
  especie: string;
  raza: string;
  tutor: string;
  telefono: string;
  direccion: string;
  distrito: string;
  referencia: string;
  hora_estimada: string;
  hora_real?: string;
  estado: 'PENDIENTE' | 'EN_CAMINO' | 'EN_PUERTA' | 'A_BORDO' | 'ENTREGADO' | 'CANCELADO';
  servicio_origen: string; // ej. 'Grooming Baño + Corte', 'Consulta Médica'
  monto_cobro: number;
  estado_pago: 'PAGADO_PREVIO' | 'PENDIENTE_COBRO' | 'COBRADO_EN_PUERTA';
  metodo_pago?: 'EFECTIVO' | 'YAPE' | 'PLIN' | 'POS_TARJETA';
  nro_operacion?: string;
  indicaciones_counter: string;
  calificacion?: CalificacionViajeInDrive;
}

export interface CalificacionViajeInDrive {
  id_calificacion: number;
  id_parada: number;
  paciente: string;
  tutor: string;
  estrellas_mascota: number; // 1 a 5
  comportamiento_mascota: 'Tranquilo y dócil' | 'Ansioso / Llora' | 'Cinetosis / Vómito' | 'Agresivo / Bozal' | 'Hiperactivo';
  uso_transportador: boolean;
  estrellas_cliente: number; // 1 a 5
  puntualidad_cliente: 'Puntual en puerta' | 'Esperó 5-10 min' | 'Demoró más de 15 min' | 'No respondía llamada';
  comentarios_chofer: string;
  fecha: string;
  chofer: string;
}


