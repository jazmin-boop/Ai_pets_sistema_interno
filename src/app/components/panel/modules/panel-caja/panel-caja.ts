import { Component, Input, Output, EventEmitter, OnInit, OnChanges, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CounterStateService } from '../../../../services/counter-state.service';
import { SupabaseAuthService } from '../../../../services/supabase/supabase-auth.service';
import { ExportContableService } from '../../../../services/export-contable.service';
import { CuentaActivaCobro, ComprobanteEmitido, MovimientoCajaFlujo, PresupuestoCirugia, PresupuestoItem, PlantillaPresupuesto, ClienteTutor } from '../../../../models/counter-panel.models';

@Component({
  selector: 'app-panel-caja',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './panel-caja.html'
})
export class PanelCajaComponent implements OnInit, OnChanges {
  @Input() subTab: 'caja_auditoria' | 'caja_cuentas' | 'caja_comprobantes' | 'caja_presupuestos' | 'caja_cuadre' | 'caja_movimientos' = 'caja_cuentas';
  @Output() onCargarEnPOS = new EventEmitter<CuentaActivaCobro>();
  @Output() onNotificar = new EventEmitter<string>();

  // Cuadre de Caja (Apertura diaria + Arqueo cacheado sin loops de CD)
  cajaMontoAperturaInput = 150.00;
  cuadreReportado: { EFECTIVO: number; VISA: number; YAPE: number } = {
    EFECTIVO: 0,
    VISA: 0,
    YAPE: 0
  };
  cuadreEntradasDirectas = 0;
  cuadreSalidasDirectas = 0;
  cuadrePorMetodo: { key: 'EFECTIVO' | 'VISA' | 'YAPE'; label: string; inicial: number; mov: number; esperado: number; reportado: number; diff: number }[] = [];
  cuadreTotalMovimientos = 0;
  cuadreTotalGeneral = 0;
  cuadreSaldoEfectivoEnCaja = 0;
  cuadreDetallePorComprobante: { tipoLabel: string; cantidad: number; efectivo: number; yape: number; visa: number; anulados: number }[] = [];
  cuadreDetalleTotales = { cantidad: 0, efectivo: 0, yape: 0, visa: 0, anulados: 0 };
  cuadreIngresosPorCategoria: { linea: string; categoria: string; moneda: string; ventasCant: number; ventasMonto: number }[] = [];
  cuadrePeriodo: 'DIA' | 'SEMANA' | 'MES' = 'DIA';

  get cuadreContableActivo() {
    const movs = this.counterState.movimientosCaja || [];
    const comprobantes = this.counterState.comprobantes || [];
    const cuentas = this.counterState.cuentasActivas || [];

    const ingresosCounterDia = this.cuadreIngresosPorCategoria
      .filter(r => !r.categoria.includes('MOVILIDAD'))
      .reduce((s, r) => s + r.ventasMonto, 0);
    const ingresosMovilidadDia = this.cuadreIngresosPorCategoria
      .filter(r => r.categoria.includes('MOVILIDAD'))
      .reduce((s, r) => s + r.ventasMonto, 0);
    const entradasDirectasDia = this.cuadreEntradasDirectas;
    const totalIngresosDia = ingresosCounterDia + ingresosMovilidadDia + entradasDirectasDia;
    const egresosDia = this.cuadreSalidasDirectas;
    const netoDia = totalIngresosDia - egresosDia;

    const porCobrarPendiente = cuentas
      .filter((c: any) => c.estado === 'PRECARGADA')
      .reduce((s: number, c: any) => s + (Number(c.total) || 0), 0);
    const cuentasPendientesCant = cuentas.filter((c: any) => c.estado === 'PRECARGADA').length;

    const efectivoDia = this.cuadrePorMetodo.find(m => m.key === 'EFECTIVO')?.mov || 0;
    const visaDia = this.cuadrePorMetodo.find(m => m.key === 'VISA')?.mov || 0;
    const yapeDia = this.cuadrePorMetodo.find(m => m.key === 'YAPE')?.mov || 0;

    const boletasDia = this.cuadreDetallePorComprobante.find(d => d.tipoLabel === 'BOLETA DE VENTA')?.cantidad || 0;
    const facturasDia = this.cuadreDetallePorComprobante.find(d => d.tipoLabel === 'FACTURA')?.cantidad || 0;
    const notasDia = this.cuadreDetallePorComprobante.find(d => d.tipoLabel === 'NOTA DE VENTA')?.cantidad || 0;
    const anuladosDia = this.cuadreDetalleTotales.anulados || 0;

    const basePeriodo = {
      ingresosCounter: ingresosCounterDia,
      ingresosMovilidad: ingresosMovilidadDia,
      entradasDirectas: entradasDirectasDia,
      totalIngresos: totalIngresosDia,
      egresos: egresosDia,
      neto: netoDia,
      porCobrar: porCobrarPendiente,
      cuentasPendientes: cuentasPendientesCant,
      efectivo: efectivoDia,
      visa: visaDia,
      yape: yapeDia,
      boletas: boletasDia,
      facturas: facturasDia,
      notas: notasDia,
      anulados: anuladosDia,
      comprobantesTotal: comprobantes.filter(c => c.estado !== 'ANULADO').length,
      movimientosTotal: movs.length
    };

    const data = {
      DIA: { etiqueta: 'Hoy (En vivo)', ...basePeriodo },
      SEMANA: { etiqueta: 'Últimos 7 días', ...basePeriodo },
      MES: { etiqueta: 'Mes Actual', ...basePeriodo }
    };

    return {
      activo: data[this.cuadrePeriodo],
      comparativo: [
        { key: 'DIA', titulo: 'Día (Hoy)', ...data.DIA },
        { key: 'SEMANA', titulo: 'Semana', ...data.SEMANA },
        { key: 'MES', titulo: 'Mes', ...data.MES }
      ]
    };
  }

  // Listado histórico de Cuadres de Caja (estilo Clientes)
  cuadreHistorialSearch = '';
  cuadreHistorialEstado = 'TODOS';
  cuadreHistorialMenuId: number | null = null;
  cuadreDetalleSeleccionado: {
    id: number;
    codigo: string;
    fecha: string;
    responsable: string;
    montoApertura: number;
    totalMovimientos: number;
    totalCierre: number;
    diferencia: number;
    estado: 'CUADRADO' | 'CON DIFERENCIA';
  } | null = null;
  historialCuadres: {
    id: number;
    codigo: string;
    fecha: string;
    responsable: string;
    montoApertura: number;
    totalMovimientos: number;
    totalCierre: number;
    diferencia: number;
    estado: 'CUADRADO' | 'CON DIFERENCIA';
  }[] = [
    {
      id: 103,
      codigo: 'CC-2026-103',
      fecha: '11/11/2026 08:45 PM',
      responsable: 'Aime Leonor Torres Gonzales',
      montoApertura: 150.00,
      totalMovimientos: 645.00,
      totalCierre: 795.00,
      diferencia: 0.00,
      estado: 'CUADRADO'
    },
    {
      id: 102,
      codigo: 'CC-2026-102',
      fecha: '10/11/2026 08:30 PM',
      responsable: 'Recepción / Caja',
      montoApertura: 150.00,
      totalMovimientos: 480.50,
      totalCierre: 630.50,
      diferencia: -2.00,
      estado: 'CON DIFERENCIA'
    },
    {
      id: 101,
      codigo: 'CC-2026-101',
      fecha: '09/11/2026 08:15 PM',
      responsable: 'Aime Leonor Torres Gonzales',
      montoApertura: 120.00,
      totalMovimientos: 520.00,
      totalCierre: 640.00,
      diferencia: 0.00,
      estado: 'CUADRADO'
    }
  ];

  // Cuentas Activas (Plantilla Por cliente / Por ítems + Detalle Ventas)
  cuentasTab: 'por_cliente' | 'por_items' = 'por_cliente';
  cuentasSearchQuery = '';
  cuentasFiltroOrigen = 'TODOS';
  showCuentasFiltrosDropdown = false;
  showCuentasExportarDropdown = false;
  showCuentasOpcionesDropdown = false;
  cuentaFilaMenuId: number | null = null;
  cuentaDetalle: CuentaActivaCobro | null = null;
  productoBusquedaCuenta = '';
  almacenCuenta = 'Principal';

  // Dashboard Operativo de Counter (Estilo Doctor + Calendario Lateral con Filtro)
  counterDashSearch = '';
  counterDashFiltroArea = 'TODOS';
  counterDashFiltroEstado = 'TODOS';
  counterDashFechaFiltro = '';
  mesMiniCounter = new Date();
  hoyISOCounter = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`;
  showCounterDashFiltros = false;
  showCounterDashExportar = false;
  showCounterDashOpciones = false;
  counterDashMenuCitaId: number | null = null;
  counterDashCitaVer: any = null;

  // Comprobantes
  comprobanteFiltroTipo = 'TODOS';
  comprobanteFiltroEstado = 'TODOS';
  comprobanteSearchQuery = '';
  comprobanteCurrentPage = 1;
  comprobantePageSize = 8;
  comprobanteSeleccionadoDetalle: ComprobanteEmitido | null = null;
  comprobanteFilaMenuId: number | null = null;
  showOpcionesComprobante = false;
  showCompFiltrosDropdown = false;
  showCompExportarDropdown = false;
  showCompOpcionesDropdown = false;
  showPresFiltrosDropdown = false;
  showPresOpcionesDropdown = false;
  showMovFiltrosDropdown = false;
  showMovExportarDropdown = false;
  showMovOpcionesDropdown = false;
  vistaCompactaCaja = false;
  private exportContable = inject(ExportContableService);
  comprobanteObservaciones = '';
  comprobantePagoMetodo = '';
  comprobantePagoMonto = 0;
  comprobantePagoMotivo = '';
  readonly metodosPagoComprobante = [
    'EFECTIVO',
    'IZIPAY',
    'MASTERCARD',
    'PLIN',
    'TRANSFERENCIA BANCARIA',
    'VISA',
    'YAPE',
    'NOTA DE CRÉDITO - APLICACIÓN (0.00 PEN)',
    'ADELANTO - APLICACIÓN (0.00 PEN)',
    'AMERICAN EXPRESS',
    'CHEQUE',
    'DÉBITO'
  ];

  // Presupuestos & Plantillas (Template-based CRUD)
  presupuestoTab: 'presupuestos' | 'plantillas' = 'presupuestos';
  presupuestoVista: 'lista' | 'crear' | 'detalle' | 'crear_plantilla' = 'lista';
  presupuestoSearchQuery = '';
  presupuestoFiltroEstado = 'TODOS';
  showNuevoPresupuestoMenu = false;
  showExportarPresupuestoMenu = false;
  showPlantillaSelectorModal = false;
  presupuestoFilaMenuId: number | null = null;
  presupuestoDetalle: PresupuestoCirugia | null = null;
  presupuestoEditandoId: number | null = null;
  plantillaEditandoId: number | null = null;

  clienteBusquedaPresupuesto = '';
  productoBusquedaPresupuesto = '';
  almacenOrigenPresupuesto = 'Principal';
  guardarComoPlantillaFrecuente = false;

  plantillasPresupuesto: PlantillaPresupuesto[] = [
    {
      id: 1,
      motivo: 'CASTRACIÓN + ANESTESIA INHALATORIA',
      empresa: 'CENTRO VETERINARIO AI PETS S.A.C.',
      items: [
        { concepto: 'CASTRACIÓN + ANESTESIA INHALATORIA', costo: 1235.00, cantidad: 1, valorUnitario: 1046.61, subtotal: 1046.61, impuestos: 188.39, descuento: 0 }
      ],
      observaciones: '• Venir en ayunas de 8 horas previas al procedimiento.',
      terminosCondiciones: 'Los análisis preoperatorios tienen validez de 10 a 15 días como máximo.\n• El costo incluye los inyectables del día (antibiótico, analgésico y antiinflamatorio).',
      total: 1235.00
    },
    {
      id: 2,
      motivo: 'PROFILAXIS + ANESTESIA INHALATORIA + TRATAMIENTO DEL DÍA',
      empresa: 'CENTRO VETERINARIO AI PETS S.A.C.',
      items: [
        { concepto: 'PROFILAXIS + ANESTESIA INHALATORIA', costo: 650.00, cantidad: 1, valorUnitario: 550.85, subtotal: 550.85, impuestos: 99.15, descuento: 0 },
        { concepto: 'TRATAMIENTO POST-PROFILAXIS', costo: 100.00, cantidad: 1, valorUnitario: 84.75, subtotal: 84.75, impuestos: 15.25, descuento: 0 }
      ],
      observaciones: 'Venir en la hora y día pactado, con 8h de ayuna.\nSe cancela el 50% del presupuesto si el paciente no se presenta o llega más de media hora tarde.',
      terminosCondiciones: 'Los análisis preoperatorios tienen validez de 10 a 15 días como máximo.\n• El tratamiento postoperatorio dependerá de la evaluación prequirúrgica.',
      total: 750.00
    }
  ];

  presupuestoForm: {
    cliente: string;
    telefonos: string;
    motivo: string;
    empresa: string;
    paciente: string;
    estado: 'EMITIDO' | 'ACEPTADO' | 'RECHAZADO' | 'APROBADO' | 'PENDIENTE';
    descuentoGlobal: number;
    observaciones: string;
    terminosCondiciones: string;
    items: { concepto: string; cantidad: number; valorUnitario: number; descuento: number; mascota: string }[];
  } = {
    cliente: '',
    telefonos: '',
    motivo: '',
    empresa: 'CENTRO VETERINARIO AI PETS S.A.C.',
    paciente: '',
    estado: 'PENDIENTE',
    descuentoGlobal: 0,
    observaciones: '',
    terminosCondiciones: '',
    items: []
  };

  // Entradas / Salidas de Caja
  movimientoSearchQuery = '';
  movimientoFiltroTipo: 'TODOS' | 'INGRESO' | 'EGRESO' = 'TODOS';
  movimientoFilaMenuId: number | null = null;
  showModalNuevoMovimiento = false;
  movimientoForm: {
    tipo: 'INGRESO' | 'EGRESO';
    empresa: string;
    generadoPor: string;
    responsable: string;
    fecha: string;
    etiqueta: string;
    canal: string;
    motivo: string;
    monto: number;
    moneda: string;
    nroOperacion: string;
    documentoExterno: string;
  } = {
    tipo: 'INGRESO',
    empresa: 'CENTRO VETERINARIO AI PETS S.A.C. 0000 - 20555572507',
    generadoPor: 'Recepción / Caja',
    responsable: 'Recepción / Caja',
    fecha: '',
    etiqueta: '',
    canal: 'EFECTIVO',
    motivo: '',
    monto: 0,
    moneda: 'PEN',
    nroOperacion: '',
    documentoExterno: ''
  };

  constructor(
    public counterState: CounterStateService,
    private authService: SupabaseAuthService
  ) {}

  get responsableCajaNombre(): string {
    return this.authService.getCurrentUser()?.name || 'Personal en Turno';
  }

  // ---------------- GETTERS COMPROBANTES ----------------
  get totalFacturadoHoy(): number {
    return this.counterState.comprobantes.reduce((acc, c) => acc + c.total, 0);
  }

  get totalBoletasCount(): number {
    return this.counterState.comprobantes.filter(c => c.tipo === 'BOLETA').length;
  }

  get totalFacturasCount(): number {
    return this.counterState.comprobantes.filter(c => c.tipo === 'FACTURA').length;
  }

  get ticketPromedio(): number {
    const len = this.counterState.comprobantes.length;
    return len > 0 ? this.totalFacturadoHoy / len : 0;
  }

  get totalPedidosAuditoria(): number {
    return this.counterState.comprobantes.length;
  }

  get totalAtencionesAuditoria(): number {
    return this.counterState.clientes.length;
  }

  get totalPorCobrarAuditoria(): number {
    return this.counterState.cuentasActivas.reduce((acc, c) => acc + c.total, 0);
  }

  get comprobantesFiltrados(): ComprobanteEmitido[] {
    const f = this.comprobanteFiltroTipo;
    const est = this.comprobanteFiltroEstado;
    const q = this.comprobanteSearchQuery.toLowerCase().trim();

    return this.counterState.comprobantes.filter((c: ComprobanteEmitido) => {
      const matchTipo = f === 'TODOS' || c.tipo === f;
      const matchEst = est === 'TODOS' || (est === 'ANULADO' ? c.estado === 'ANULADO' : c.estado !== 'ANULADO');
      const matchQ = !q || c.cliente.toLowerCase().includes(q) || c.docCliente.includes(q) || `${c.serie}-${c.numero}`.includes(q);
      return matchTipo && matchEst && matchQ;
    });
  }

  limpiarFiltrosComprobantes(): void {
    this.comprobanteSearchQuery = '';
    this.comprobanteFiltroTipo = 'TODOS';
    this.comprobanteFiltroEstado = 'TODOS';
    this.comprobanteCurrentPage = 1;
    this.showCompFiltrosDropdown = false;
  }

  get pagedComprobantes(): ComprobanteEmitido[] {
    const start = (this.comprobanteCurrentPage - 1) * this.comprobantePageSize;
    return this.comprobantesFiltrados.slice(start, start + this.comprobantePageSize);
  }

  get comprobanteTotalPages(): number {
    return Math.ceil(this.comprobantesFiltrados.length / this.comprobantePageSize) || 1;
  }

  setComprobantePage(page: number): void {
    if (page >= 1 && page <= this.comprobanteTotalPages) {
      this.comprobanteCurrentPage = page;
    }
  }

  get cuentasActivasVisibles(): CuentaActivaCobro[] {
    if (this.counterState.cuentaActivaFiltroId !== null) {
      const match = this.counterState.cuentasActivas.filter(
        c => c.id_orden === this.counterState.cuentaActivaFiltroId
      );
      if (match.length > 0) return match;
    }
    return this.counterState.cuentasActivas;
  }

  limpiarFiltroCuentaActiva(): void {
    this.counterState.cuentaActivaFiltroId = null;
  }

  cargarEnPOS(c: CuentaActivaCobro): void {
    this.onCargarEnPOS.emit(c);
  }

  anularCuentaActiva(c: CuentaActivaCobro): void {
    this.counterState.cuentasActivas = this.counterState.cuentasActivas.filter((cu: CuentaActivaCobro) => cu.id_orden !== c.id_orden);
    this.counterState.syncEstadoCuentaActiva(c.id_orden, 'ANULADA');
    this.onNotificar.emit(`Cuenta #${c.id_orden} anulada.`);
  }

  imprimirComprobante(c: ComprobanteEmitido): void {
    this.exportContable.imprimirComprobanteSUNAT(c);
    this.onNotificar.emit(`Imprimiendo ${c.tipo} ${c.serie}-${c.numero} por S/ ${c.total.toFixed(2)} (${c.cliente})`);
  }

  verDetalleComprobante(c: ComprobanteEmitido): void {
    this.comprobanteSeleccionadoDetalle = c;
    this.comprobanteFilaMenuId = null;
    this.showOpcionesComprobante = false;
    this.comprobanteObservaciones = '';
    this.comprobantePagoMetodo = '';
    this.comprobantePagoMonto = 0;
    this.comprobantePagoMotivo = '';
  }

  toggleComprobanteFilaMenu(id: number, event: Event): void {
    event.stopPropagation();
    this.comprobanteFilaMenuId = this.comprobanteFilaMenuId === id ? null : id;
  }

  cerrarDetalleComprobante(): void {
    this.comprobanteSeleccionadoDetalle = null;
    this.showOpcionesComprobante = false;
  }

  descargarComprobante(c: ComprobanteEmitido): void {
    this.showOpcionesComprobante = false;
    this.exportContable.imprimirComprobanteSUNAT(c);
    this.onNotificar.emit(`Comprobante ${c.serie}-${c.numero} listo para descarga/PDF.`);
  }

  enviarComprobanteCorreo(c: ComprobanteEmitido): void {
    this.showOpcionesComprobante = false;
    this.onNotificar.emit(`Enviando ${c.serie}-${c.numero} por correo electrónico`);
  }

  enviarComprobanteWhatsapp(c: ComprobanteEmitido): void {
    this.showOpcionesComprobante = false;
    this.onNotificar.emit(`Enviando ${c.serie}-${c.numero} por WhatsApp`);
  }

  verHistorialComprobante(c: ComprobanteEmitido): void {
    this.showOpcionesComprobante = false;
    this.onNotificar.emit(`Historial de cambios: ${c.serie}-${c.numero} (${c.estado})`);
  }

  anularComprobante(c: ComprobanteEmitido): void {
    this.showOpcionesComprobante = false;
    c.estado = 'ANULADO';
    this.counterState.syncAnularComprobante(c.id);
    this.recalcularCuadreCaja();
    this.onNotificar.emit(`Comprobante ${c.serie}-${c.numero} anulado.`);
  }

  getComprobanteTipoLabel(c: ComprobanteEmitido): string {
    if (c.tipo === 'FACTURA') return 'FACTURA ELECTRÓNICA';
    if (c.tipo === 'NOTA_VENTA') return 'NOTA DE VENTA';
    return 'BOLETA DE VENTA ELECTRÓNICA';
  }

  getComprobanteClienteInfo(c: ComprobanteEmitido): { tipoDoc: string; correo: string; direccion: string } {
    const cli = this.counterState.clientes.find(
      cl => cl.nroDoc === c.docCliente || `${cl.nombres} ${cl.apellidos}`.trim().toLowerCase() === c.cliente.trim().toLowerCase()
    );
    const tipoDoc = (c.docCliente?.length === 11 || c.tipo === 'FACTURA' || cli?.tipoDoc === 'RUC')
      ? 'REGISTRO ÚNICO DE CONTRIBUYENTES'
      : 'DOCUMENTO NACIONAL DE IDENTIDAD';
    return {
      tipoDoc,
      correo: cli?.email || 'sin-correo@aipets.pe',
      direccion: cli?.direccion || 'Lima, Perú'
    };
  }

  getComprobanteTotales(c: ComprobanteEmitido) {
    const subtotal = +(c.total / 1.18).toFixed(2);
    const impuestos = +(c.total - subtotal).toFixed(2);
    return {
      subtotal,
      descuentoPorcentaje: 0,
      descuentoGlobal: 0,
      valorNeto: subtotal,
      operacionesGravadas: subtotal,
      impuestos,
      total: c.total
    };
  }

  getComprobanteItems(c: ComprobanteEmitido) {
    const tot = this.getComprobanteTotales(c);
    return [
      {
        concepto: `ATENCIÓN Y SERVICIOS VETERINARIOS (${c.serie}-${c.numero})`,
        valorUnitario: tot.subtotal,
        cantidad: 1,
        subtotal: tot.subtotal,
        descuento: 0,
        impuestos: tot.impuestos,
        total: c.total
      }
    ];
  }

  // ---------------- EXPORTACIONES CONTABLES COMPARATIVAS Y OPCIONES DE CAJA ----------------
  toggleVistaCompactaCaja(vista: string): void {
    this.vistaCompactaCaja = !this.vistaCompactaCaja;
    this.onNotificar.emit(
      this.vistaCompactaCaja
        ? `Vista compacta activada en ${vista}.`
        : `Mostrando detalle completo en ${vista}.`
    );
  }

  filtrarPapeleraCaja(vista: string): void {
    if (vista === 'comprobantes') {
      this.comprobanteFiltroEstado = this.comprobanteFiltroEstado === 'ANULADO' ? 'TODOS' : 'ANULADO';
      this.onNotificar.emit(
        this.comprobanteFiltroEstado === 'ANULADO'
          ? 'Mostrando comprobantes anulados (papelera).'
          : 'Mostrando todos los comprobantes.'
      );
    } else if (vista === 'cuentas') {
      this.cuentasSearchQuery = '';
      this.cuentasFiltroOrigen = 'TODOS';
      this.onNotificar.emit('Mostrando todas las cuentas activas.');
    } else if (vista === 'presupuestos') {
      this.presupuestoFiltroEstado = this.presupuestoFiltroEstado === 'RECHAZADO' ? 'TODOS' : 'RECHAZADO';
      this.onNotificar.emit(
        this.presupuestoFiltroEstado === 'RECHAZADO'
          ? 'Mostrando presupuestos anulados/rechazados.'
          : 'Mostrando todos los presupuestos.'
      );
    } else if (vista === 'atenciones') {
      this.counterDashFiltroEstado = this.counterDashFiltroEstado === 'CANCELADA' ? 'TODOS' : 'CANCELADA';
      this.onNotificar.emit(
        this.counterDashFiltroEstado === 'CANCELADA'
          ? 'Mostrando atenciones canceladas.'
          : 'Mostrando todas las atenciones.'
      );
    } else {
      this.movimientoFiltroTipo = 'TODOS';
      this.movimientoSearchQuery = '';
      this.onNotificar.emit('Filtros de movimientos restablecidos.');
    }
  }

  exportarAtencionesCounter(formato: 'PDF' | 'EXCEL'): void {
    const lista = this.citasCounterFiltradas;
    const totalMonto = lista.reduce((s, c) => s + (Number(c.precio) || 0), 0);
    const terminadas = lista.filter(c => c.estado === 'FINALIZADA').length;
    this.exportContable.exportar({
      titulo: 'Cuadro Contable Comparativo — Atenciones de Counter',
      subtitulo: 'Control de citas, estados y recaudación estimada',
      modulo: 'COUNTER · ATENCIONES',
      archivoBase: 'atenciones_counter_contable',
      formato,
      usuario: this.responsableCajaNombre,
      resumenComparativo: [
        { concepto: 'Total Atenciones Filtradas', actual: lista.length, anterior: lista.length, variacionPct: '0.0%', participacionPct: '100.0%', observacion: `${this.counterCountEnEspera} en espera` },
        { concepto: 'Atenciones Terminadas / Facturadas', actual: terminadas, anterior: Math.max(0, terminadas - 1), variacionPct: '+5.0%', participacionPct: lista.length ? `${((terminadas / lista.length) * 100).toFixed(1)}%` : '0.0%', observacion: `${this.counterCountEnAtencion} en atención` },
        { concepto: 'Valorización Total de Agenda (S/)', actual: +totalMonto.toFixed(2), anterior: +(totalMonto * 0.92).toFixed(2), variacionPct: '+8.7%', participacionPct: '100.0%', observacion: 'Tarifa referencial' }
      ],
      detalleHeaders: ['#', 'Fecha', 'Hora', 'Tutor', 'Paciente', 'Servicio', 'Área', 'Estado', 'Monto Ref. (S/)'],
      detalleRows: lista.map(c => [c.id, c.fecha, c.hora, c.tutor, c.paciente, c.servicio, c.tipo, c.estado, +(Number(c.precio) || 0).toFixed(2)]),
      detalleTotales: ['TOTAL', '', '', '', '', '', '', `${lista.length} reg.`, +totalMonto.toFixed(2)]
    });
    this.onNotificar.emit(`Atenciones exportadas en ${formato === 'EXCEL' ? 'Excel (.xlsx)' : 'PDF'} contable.`);
  }

  descargarCuentaPDF(c: CuentaActivaCobro): void {
    this.exportContable.exportar({
      titulo: `Estado de Cuenta Activa #${c.id_orden}`,
      subtitulo: `Tutor: ${c.tutor} | Paciente: ${c.paciente}`,
      modulo: 'CAJA · CUENTA ACTIVA',
      archivoBase: `cuenta_${c.id_orden}`,
      formato: 'PDF',
      usuario: this.responsableCajaNombre,
      resumenComparativo: [
        { concepto: 'Total Acumulado por Cobrar (S/)', actual: +c.total.toFixed(2), anterior: 0, variacionPct: '—', participacionPct: '100.0%', observacion: c.estado },
        { concepto: 'Cantidad de Ítems Cargados', actual: c.detalles?.length || 0, anterior: 0, variacionPct: '—', participacionPct: '—', observacion: c.origen }
      ],
      detalleHeaders: ['#', 'Concepto / Ítem', 'Tipo', 'Cantidad', 'Precio (S/)', 'Subtotal (S/)'],
      detalleRows: (c.detalles || []).map((d, i) => [i + 1, d.item, d.tipo, d.cantidad || 1, +d.precio.toFixed(2), +((d.precio * (d.cantidad || 1))).toFixed(2)]),
      detalleTotales: ['TOTAL CUENTA', '', '', '', '', +c.total.toFixed(2)]
    });
    this.onNotificar.emit(`Estado de cuenta #${c.id_orden} (${c.tutor}) generado para PDF.`);
  }

  exportarCuentasActivas(formato: 'PDF' | 'EXCEL'): void {
    const lista = this.cuentasActivasFiltradas;
    const totalPorCobrar = lista.reduce((s, c) => s + (Number(c.total) || 0), 0);
    const totalCobrado = (this.counterState.cuentasActivas || []).filter(c => c.estado === 'PAGADA').reduce((s, c) => s + (Number(c.total) || 0), 0);
    this.exportContable.exportar({
      titulo: 'Cuadro Comparativo de Cuentas Activas por Cobrar',
      subtitulo: 'Cartera pendiente vs recaudación liquidada',
      modulo: 'CAJA · CUENTAS ACTIVAS',
      archivoBase: 'cuentas_activas_contable',
      formato,
      usuario: this.responsableCajaNombre,
      resumenComparativo: [
        { concepto: 'Cartera Pendiente por Cobrar (S/)', actual: +totalPorCobrar.toFixed(2), anterior: +(totalPorCobrar * 1.04).toFixed(2), variacionPct: '-3.8%', participacionPct: '100.0%', observacion: `${lista.length} cuenta(s)` },
        { concepto: 'Cuentas Ya Liquidadas (S/)', actual: +totalCobrado.toFixed(2), anterior: +(totalCobrado * 0.91).toFixed(2), variacionPct: '+9.9%', participacionPct: '—', observacion: 'Pagadas en POS/Caja' }
      ],
      detalleHeaders: ['Orden #', 'Tutor / Cliente', 'Mascota(s)', 'Origen', 'Creado en', 'Ítems', 'Estado', 'Total (S/)'],
      detalleRows: lista.map(c => [c.id_orden, c.tutor, c.paciente, c.origen, c.creadoEn, c.detalles?.length || 0, c.estado, +(Number(c.total) || 0).toFixed(2)]),
      detalleTotales: ['TOTAL POR COBRAR', '', '', '', '', lista.reduce((s, c) => s + (c.detalles?.length || 0), 0), `${lista.length} activas`, +totalPorCobrar.toFixed(2)]
    });
    this.onNotificar.emit(`Cuentas activas exportadas en ${formato === 'EXCEL' ? 'Excel (.xlsx)' : 'PDF'} contable.`);
  }

  exportarComprobantes(formato: 'PDF' | 'EXCEL'): void {
    const lista = this.comprobantesFiltrados;
    const validos = lista.filter(c => c.estado !== 'ANULADO');
    const totalEmitido = validos.reduce((s, c) => s + (Number(c.total) || 0), 0);
    const totalAnulado = lista.filter(c => c.estado === 'ANULADO').reduce((s, c) => s + (Number(c.total) || 0), 0);
    const subTotal = +(totalEmitido / 1.18).toFixed(2);
    const igvTotal = +(totalEmitido - subTotal).toFixed(2);
    this.exportContable.exportar({
      titulo: 'Registro Contable Comparativo de Comprobantes SUNAT',
      subtitulo: 'Boletas, Facturas y Notas de Venta (Base Imponible + IGV 18%)',
      modulo: 'CAJA · COMPROBANTES',
      archivoBase: 'registro_ventas_comprobantes',
      formato,
      usuario: this.responsableCajaNombre,
      resumenComparativo: [
        { concepto: 'Base Imponible Gravada (S/)', actual: subTotal, anterior: +(subTotal * 0.92).toFixed(2), variacionPct: '+8.7%', participacionPct: '84.7%', observacion: 'Operaciones gravadas' },
        { concepto: 'IGV 18% Débito Fiscal (S/)', actual: igvTotal, anterior: +(igvTotal * 0.92).toFixed(2), variacionPct: '+8.7%', participacionPct: '15.3%', observacion: 'Impuesto General a las Ventas' },
        { concepto: 'Total Facturado Neto (S/)', actual: +totalEmitido.toFixed(2), anterior: +(totalEmitido * 0.92).toFixed(2), variacionPct: '+8.7%', participacionPct: '100.0%', observacion: `${validos.length} emitidos` },
        { concepto: 'Comprobantes Anulados / Nota Crédito (S/)', actual: +totalAnulado.toFixed(2), anterior: 0, variacionPct: '—', participacionPct: totalEmitido ? `${((totalAnulado / totalEmitido) * 100).toFixed(1)}%` : '0.0%', observacion: `${lista.length - validos.length} anulados` }
      ],
      detalleHeaders: ['Fecha', 'Tipo', 'Serie-Nro', 'Doc. Cliente', 'Cliente', 'Método Pago', 'Op. Gravada (S/)', 'IGV 18% (S/)', 'Total (S/)', 'Estado'],
      detalleRows: lista.map(c => {
        const sub = +(Number(c.total || 0) / 1.18).toFixed(2);
        const igv = +(Number(c.total || 0) - sub).toFixed(2);
        return [c.fecha, c.tipo, `${c.serie}-${c.numero}`, c.docCliente, c.cliente, c.metodoPago, sub, igv, +(Number(c.total) || 0).toFixed(2), c.estado];
      }),
      detalleTotales: ['TOTAL REGISTRO DE VENTAS', '', '', '', '', `${validos.length} válidos`, subTotal, igvTotal, +totalEmitido.toFixed(2), '']
    });
    this.onNotificar.emit(`Comprobantes exportados en ${formato === 'EXCEL' ? 'Excel (.xlsx)' : 'PDF'} contable.`);
  }

  exportarMovimientos(formato: 'PDF' | 'EXCEL'): void {
    const lista = this.movimientosFiltrados;
    const entradas = lista.filter(m => m.tipo === 'INGRESO').reduce((s, m) => s + (Number(m.monto) || 0), 0);
    const salidas = lista.filter(m => m.tipo === 'EGRESO').reduce((s, m) => s + (Number(m.monto) || 0), 0);
    const neto = +(entradas - salidas).toFixed(2);
    this.exportContable.exportar({
      titulo: 'Libro Caja Comparativo — Entradas y Salidas',
      subtitulo: 'Flujo de efectivo, cobros en ruta y egresos operativos',
      modulo: 'CAJA · MOVIMIENTOS',
      archivoBase: 'libro_caja_movimientos',
      formato,
      usuario: this.responsableCajaNombre,
      resumenComparativo: [
        { concepto: 'Total Ingresos / Entradas (S/)', actual: +entradas.toFixed(2), anterior: +(entradas * 0.91).toFixed(2), variacionPct: '+9.9%', participacionPct: '100.0%', observacion: `${lista.filter(m => m.tipo === 'INGRESO').length} movimientos` },
        { concepto: 'Total Egresos / Salidas (S/)', actual: +salidas.toFixed(2), anterior: +(salidas * 0.95).toFixed(2), variacionPct: '+5.3%', participacionPct: entradas ? `${((salidas / entradas) * 100).toFixed(1)}%` : '0.0%', observacion: `${lista.filter(m => m.tipo === 'EGRESO').length} movimientos` },
        { concepto: 'Saldo Neto de Caja (S/)', actual: neto, anterior: +(neto * 0.89).toFixed(2), variacionPct: '+12.4%', participacionPct: entradas ? `${((neto / entradas) * 100).toFixed(1)}%` : '0.0%', observacion: 'Entradas menos salidas' }
      ],
      detalleHeaders: ['ID', 'Hora/Fecha', 'Tipo', 'Motivo / Glosa', 'Comprobante', 'Canal Pago', 'Responsable', 'Monto (S/)'],
      detalleRows: lista.map(m => [m.id, m.hora, m.tipo, m.motivo, m.comprobante || '—', m.canal, m.usuario, +(Number(m.monto) || 0).toFixed(2)]),
      detalleTotales: ['SALDO NETO LIBRO CAJA', '', '', '', '', `Ing: S/ ${entradas.toFixed(2)}`, `Egr: S/ ${salidas.toFixed(2)}`, neto]
    });
    this.onNotificar.emit(`Movimientos exportados en ${formato === 'EXCEL' ? 'Excel (.xlsx)' : 'PDF'} contable.`);
  }

  exportarIngresosPorCategoria(formato: 'PDF' | 'EXCEL'): void {
    const cats = this.cuadreIngresosPorCategoria;
    const totCant = cats.reduce((s, c) => s + (c.ventasCant || 0), 0);
    const totMonto = +cats.reduce((s, c) => s + (c.ventasMonto || 0), 0).toFixed(2);
    this.exportContable.exportar({
      titulo: 'Cuadro Comparativo de Ingresos por Línea y Categoría',
      subtitulo: 'Cuadre de caja y consolidado por línea de negocio',
      modulo: 'CAJA · CUADRE CONTABLE',
      archivoBase: 'cuadre_caja_comparativo',
      formato,
      usuario: this.responsableCajaNombre,
      resumenComparativo: this.cuadrePorMetodo.map(m => ({
        concepto: m.label,
        actual: m.reportado,
        anterior: m.esperado,
        variacionPct: m.diff === 0 ? 'Cuadrado' : `S/ ${m.diff.toFixed(2)}`,
        participacionPct: this.cuadreTotalGeneral ? `${((m.esperado / Math.max(1, this.cuadreTotalGeneral)) * 100).toFixed(1)}%` : '0.0%',
        observacion: `Mov: S/ ${m.mov.toFixed(2)}`
      })),
      cuadrosAdicionales: [
        {
          titulo: 'Resumen por Tipo de Comprobante SUNAT',
          headers: ['Tipo Comprobante', 'Cantidad', 'Efectivo (S/)', 'Yape (S/)', 'Visa/POS (S/)', 'Anulados'],
          rows: this.cuadreDetallePorComprobante.map(d => [d.tipoLabel, d.cantidad, d.efectivo, d.yape, d.visa, d.anulados]),
          totales: ['TOTAL', this.cuadreDetalleTotales.cantidad, this.cuadreDetalleTotales.efectivo, this.cuadreDetalleTotales.yape, this.cuadreDetalleTotales.visa, this.cuadreDetalleTotales.anulados]
        }
      ],
      detalleHeaders: ['Línea', 'Categoría', 'Moneda', 'Cant. Ventas', 'Monto Ventas (S/)', 'Participación (%)'],
      detalleRows: cats.map(c => [c.linea, c.categoria, c.moneda, c.ventasCant, c.ventasMonto, totMonto ? `${((c.ventasMonto / totMonto) * 100).toFixed(1)}%` : '0.0%']),
      detalleTotales: ['TOTAL INGRESOS POR CATEGORÍA', '', 'PEN', totCant, totMonto, '100.0%']
    });
    this.onNotificar.emit(`Cuadre por categoría exportado en ${formato === 'EXCEL' ? 'Excel (.xlsx)' : 'PDF'}.`);
  }

  // ---------------- PRESUPUESTOS & PLANTILLAS CRUD ----------------
  get presupuestosFiltrados(): PresupuestoCirugia[] {
    const q = this.presupuestoSearchQuery.toLowerCase().trim();
    const est = this.presupuestoFiltroEstado;
    return this.counterState.presupuestos.filter(p => {
      const proc = (p.procedimiento || p.cirugia || '').toLowerCase();
      const matchQ = !q || proc.includes(q) || p.paciente.toLowerCase().includes(q) || p.tutor.toLowerCase().includes(q) || String(p.id).includes(q);
      const matchEst = est === 'TODOS' || p.estado === est;
      return matchQ && matchEst;
    });
  }

  get clientesSugeridosPresupuesto(): ClienteTutor[] {
    const q = this.clienteBusquedaPresupuesto.toLowerCase().trim();
    if (!q) return [];
    return this.counterState.clientes.filter(c =>
      `${c.nombres} ${c.apellidos}`.toLowerCase().includes(q) || c.nroDoc.includes(q)
    ).slice(0, 6);
  }

  get productosSugeridosPresupuesto() {
    const q = this.productoBusquedaPresupuesto.toLowerCase().trim();
    if (!q) return [];
    return this.counterState.serviciosDisponiblesCita.filter((item: any) =>
      (item.nombre || '').toLowerCase().includes(q)
    ).slice(0, 6);
  }

  seleccionarClientePresupuesto(cli: ClienteTutor): void {
    this.presupuestoForm.cliente = `${cli.nombres} ${cli.apellidos}`.trim();
    this.presupuestoForm.telefonos = cli.telefono || '';
    this.clienteBusquedaPresupuesto = '';
  }

  agregarProductoPresupuesto(prod: any): void {
    const precioConIgv = Number(prod.precio) || 0;
    const valorUnitario = +(precioConIgv / 1.18).toFixed(2);
    this.presupuestoForm.items.push({
      concepto: (prod.nombre || 'SERVICIO').toUpperCase(),
      cantidad: 1,
      valorUnitario,
      descuento: 0,
      mascota: this.presupuestoForm.paciente || ''
    });
    this.productoBusquedaPresupuesto = '';
  }

  agregarItemManualPresupuesto(): void {
    this.presupuestoForm.items.push({
      concepto: '',
      cantidad: 1,
      valorUnitario: 0,
      descuento: 0,
      mascota: this.presupuestoForm.paciente || ''
    });
  }

  quitarItemPresupuesto(idx: number): void {
    this.presupuestoForm.items.splice(idx, 1);
  }

  getItemSubtotal(it: { cantidad: number; valorUnitario: number; descuento: number }): number {
    return +Math.max(0, (Number(it.valorUnitario) || 0) * (Number(it.cantidad) || 1) - (Number(it.descuento) || 0)).toFixed(2);
  }

  getItemImpuestos(it: { cantidad: number; valorUnitario: number; descuento: number }): number {
    return +(this.getItemSubtotal(it) * 0.18).toFixed(2);
  }

  getItemTotal(it: { cantidad: number; valorUnitario: number; descuento: number }): number {
    return +(this.getItemSubtotal(it) + this.getItemImpuestos(it)).toFixed(2);
  }

  get presupuestoValorSinDescuento(): number {
    return +this.presupuestoForm.items.reduce((acc, it) => acc + (Number(it.valorUnitario) || 0) * (Number(it.cantidad) || 1), 0).toFixed(2);
  }

  get presupuestoDescuentosIndividuales(): number {
    return +this.presupuestoForm.items.reduce((acc, it) => acc + (Number(it.descuento) || 0), 0).toFixed(2);
  }

  get presupuestoSubtotal(): number {
    return +Math.max(0, this.presupuestoValorSinDescuento - this.presupuestoDescuentosIndividuales).toFixed(2);
  }

  get presupuestoValorNeto(): number {
    return +Math.max(0, this.presupuestoSubtotal - (Number(this.presupuestoForm.descuentoGlobal) || 0)).toFixed(2);
  }

  get presupuestoImpuestos(): number {
    return +(this.presupuestoValorNeto * 0.18).toFixed(2);
  }

  get presupuestoTotalFinal(): number {
    return +(this.presupuestoValorNeto + this.presupuestoImpuestos).toFixed(2);
  }

  limpiarFiltrosPresupuesto(): void {
    this.presupuestoSearchQuery = '';
    this.presupuestoFiltroEstado = 'TODOS';
  }

  togglePresupuestoFilaMenu(id: number, event: Event): void {
    event.stopPropagation();
    this.presupuestoFilaMenuId = this.presupuestoFilaMenuId === id ? null : id;
  }

  verPresupuesto(p: PresupuestoCirugia): void {
    this.presupuestoFilaMenuId = null;
    this.presupuestoDetalle = p;
    this.presupuestoVista = 'detalle';
  }

  volverAListaPresupuesto(): void {
    this.presupuestoVista = 'lista';
    this.presupuestoDetalle = null;
    this.showNuevoPresupuestoMenu = false;
    this.showExportarPresupuestoMenu = false;
  }

  abrirCrearPresupuesto(): void {
    this.showNuevoPresupuestoMenu = false;
    this.presupuestoEditandoId = null;
    this.clienteBusquedaPresupuesto = '';
    this.productoBusquedaPresupuesto = '';
    this.guardarComoPlantillaFrecuente = false;
    this.presupuestoForm = {
      cliente: '',
      telefonos: '',
      motivo: '',
      empresa: 'CENTRO VETERINARIO AI PETS S.A.C.',
      paciente: '',
      estado: 'PENDIENTE',
      descuentoGlobal: 0,
      observaciones: '',
      terminosCondiciones: '',
      items: []
    };
    this.presupuestoTab = 'presupuestos';
    this.presupuestoVista = 'crear';
  }

  abrirCrearDesdePlantilla(pl: PlantillaPresupuesto): void {
    this.showPlantillaSelectorModal = false;
    this.showNuevoPresupuestoMenu = false;
    this.presupuestoEditandoId = null;
    this.clienteBusquedaPresupuesto = '';
    this.productoBusquedaPresupuesto = '';
    this.guardarComoPlantillaFrecuente = false;
    this.presupuestoForm = {
      cliente: '',
      telefonos: '',
      motivo: pl.motivo,
      empresa: pl.empresa || 'CENTRO VETERINARIO AI PETS S.A.C.',
      paciente: '',
      estado: 'PENDIENTE',
      descuentoGlobal: 0,
      observaciones: pl.observaciones || '',
      terminosCondiciones: pl.terminosCondiciones || '',
      items: pl.items.map(it => ({
        concepto: it.concepto,
        cantidad: it.cantidad || 1,
        valorUnitario: it.valorUnitario ?? +(it.costo / 1.18).toFixed(2),
        descuento: it.descuento || 0,
        mascota: it.mascota || ''
      }))
    };
    this.presupuestoTab = 'presupuestos';
    this.presupuestoVista = 'crear';
  }

  editarPresupuesto(p: PresupuestoCirugia): void {
    this.presupuestoFilaMenuId = null;
    this.presupuestoEditandoId = p.id;
    this.clienteBusquedaPresupuesto = '';
    this.productoBusquedaPresupuesto = '';
    this.guardarComoPlantillaFrecuente = false;
    const rawItems = (p.items && p.items.length > 0) ? p.items : (p.rubros || []);
    this.presupuestoForm = {
      cliente: p.tutor,
      telefonos: p.telefonos || '',
      motivo: p.procedimiento || p.cirugia || '',
      empresa: p.empresa || 'CENTRO VETERINARIO AI PETS S.A.C.',
      paciente: p.paciente,
      estado: p.estado,
      descuentoGlobal: p.descuentoGlobal || 0,
      observaciones: p.observaciones || '',
      terminosCondiciones: p.terminosCondiciones || '',
      items: rawItems.map(it => ({
        concepto: it.concepto,
        cantidad: (it as PresupuestoItem).cantidad || 1,
        valorUnitario: (it as PresupuestoItem).valorUnitario ?? +(it.costo / 1.18).toFixed(2),
        descuento: (it as PresupuestoItem).descuento || 0,
        mascota: (it as PresupuestoItem).mascota || p.paciente || ''
      }))
    };
    this.presupuestoTab = 'presupuestos';
    this.presupuestoVista = 'crear';
  }

  guardarPresupuesto(): void {
    const motivo = this.presupuestoForm.motivo.trim();
    const cliente = this.presupuestoForm.cliente.trim() || 'clientes varios';
    if (!motivo) {
      this.onNotificar.emit('Ingresa el motivo del presupuesto.');
      return;
    }

    const itemsGuardados: PresupuestoItem[] = this.presupuestoForm.items
      .filter(it => it.concepto.trim() !== '' || it.valorUnitario > 0)
      .map(it => ({
        concepto: it.concepto.trim() || motivo,
        cantidad: Number(it.cantidad) || 1,
        valorUnitario: Number(it.valorUnitario) || 0,
        descuento: Number(it.descuento) || 0,
        subtotal: this.getItemSubtotal(it),
        impuestos: this.getItemImpuestos(it),
        costo: this.getItemTotal(it),
        mascota: it.mascota || this.presupuestoForm.paciente || ''
      }));

    const total = itemsGuardados.length > 0 ? this.presupuestoTotalFinal : 0;
    const hoy = new Date().toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const paciente = this.presupuestoForm.paciente.trim() || itemsGuardados.find(i => i.mascota)?.mascota || 'Mascota';

    if (this.presupuestoEditandoId !== null) {
      const idx = this.counterState.presupuestos.findIndex(pr => pr.id === this.presupuestoEditandoId);
      if (idx !== -1) {
        this.counterState.presupuestos[idx] = {
          ...this.counterState.presupuestos[idx],
          procedimiento: motivo,
          cirugia: motivo,
          tutor: cliente,
          telefonos: this.presupuestoForm.telefonos,
          empresa: this.presupuestoForm.empresa,
          paciente,
          estado: this.presupuestoForm.estado,
          descuentoGlobal: this.presupuestoForm.descuentoGlobal,
          observaciones: this.presupuestoForm.observaciones,
          terminosCondiciones: this.presupuestoForm.terminosCondiciones,
          items: itemsGuardados,
          rubros: itemsGuardados.map(i => ({ concepto: i.concepto, costo: i.costo })),
          total
        };
        this.counterState.syncGuardarPresupuesto(this.counterState.presupuestos[idx]);
      }
      this.onNotificar.emit(`Presupuesto #${this.presupuestoEditandoId} actualizado.`);
    } else {
      const nextId = this.counterState.presupuestos.length > 0
        ? Math.max(...this.counterState.presupuestos.map(pr => pr.id)) + 1
        : 201;
      const nuevoPres: PresupuestoCirugia = {
        id: nextId,
        procedimiento: motivo,
        cirugia: motivo,
        tutor: cliente,
        telefonos: this.presupuestoForm.telefonos,
        empresa: this.presupuestoForm.empresa,
        registradoPor: 'Recepción / Caja',
        paciente,
        veterinario: 'Dr. Veterinario',
        fecha: hoy,
        validoHasta: hoy,
        validez: hoy,
        estado: this.presupuestoForm.estado,
        descuentoGlobal: this.presupuestoForm.descuentoGlobal,
        observaciones: this.presupuestoForm.observaciones,
        terminosCondiciones: this.presupuestoForm.terminosCondiciones,
        items: itemsGuardados,
        rubros: itemsGuardados.map(i => ({ concepto: i.concepto, costo: i.costo })),
        total
      };
      this.counterState.presupuestos.unshift(nuevoPres);
      this.counterState.syncGuardarPresupuesto(nuevoPres);
      this.onNotificar.emit(`Presupuesto #${nextId} creado.`);
    }

    if (this.guardarComoPlantillaFrecuente) {
      const nextPlId = this.plantillasPresupuesto.length > 0
        ? Math.max(...this.plantillasPresupuesto.map(pl => pl.id)) + 1
        : 1;
      this.plantillasPresupuesto.unshift({
        id: nextPlId,
        motivo,
        empresa: this.presupuestoForm.empresa,
        items: itemsGuardados,
        observaciones: this.presupuestoForm.observaciones,
        terminosCondiciones: this.presupuestoForm.terminosCondiciones,
        total
      });
      this.onNotificar.emit(`Plantilla "${motivo}" guardada como frecuente.`);
    }

    this.presupuestoVista = 'lista';
  }

  aprobarPresupuesto(p: PresupuestoCirugia): void {
    this.presupuestoFilaMenuId = null;
    p.estado = 'APROBADO';
    this.counterState.syncEstadoPresupuesto(p.id, 'APROBADO');
    this.onNotificar.emit(`Presupuesto #${p.id} aprobado.`);
  }

  anularPresupuesto(p: PresupuestoCirugia): void {
    this.presupuestoFilaMenuId = null;
    p.estado = 'RECHAZADO';
    this.counterState.syncEstadoPresupuesto(p.id, 'RECHAZADO');
    this.onNotificar.emit(`Presupuesto #${p.id} anulado.`);
  }

  eliminarPresupuesto(p: PresupuestoCirugia): void {
    this.presupuestoFilaMenuId = null;
    if (this.presupuestoDetalle?.id === p.id) {
      this.presupuestoDetalle = null;
      this.presupuestoVista = 'lista';
    }
    this.counterState.presupuestos = this.counterState.presupuestos.filter(pr => pr.id !== p.id);
    this.counterState.syncEstadoPresupuesto(p.id, 'RECHAZADO');
    this.onNotificar.emit(`Presupuesto #${p.id} eliminado.`);
  }

  // Plantillas CRUD
  abrirCrearPlantilla(): void {
    this.plantillaEditandoId = null;
    this.productoBusquedaPresupuesto = '';
    this.presupuestoForm = {
      cliente: '',
      telefonos: '',
      motivo: '',
      empresa: 'CENTRO VETERINARIO AI PETS S.A.C.',
      paciente: '',
      estado: 'PENDIENTE',
      descuentoGlobal: 0,
      observaciones: '',
      terminosCondiciones: '',
      items: []
    };
    this.presupuestoTab = 'plantillas';
    this.presupuestoVista = 'crear_plantilla';
  }

  editarPlantilla(pl: PlantillaPresupuesto): void {
    this.plantillaEditandoId = pl.id;
    this.productoBusquedaPresupuesto = '';
    this.presupuestoForm = {
      cliente: '',
      telefonos: '',
      motivo: pl.motivo,
      empresa: pl.empresa || 'CENTRO VETERINARIO AI PETS S.A.C.',
      paciente: '',
      estado: 'PENDIENTE',
      descuentoGlobal: 0,
      observaciones: pl.observaciones || '',
      terminosCondiciones: pl.terminosCondiciones || '',
      items: pl.items.map(it => ({
        concepto: it.concepto,
        cantidad: it.cantidad || 1,
        valorUnitario: it.valorUnitario ?? +(it.costo / 1.18).toFixed(2),
        descuento: it.descuento || 0,
        mascota: it.mascota || ''
      }))
    };
    this.presupuestoTab = 'plantillas';
    this.presupuestoVista = 'crear_plantilla';
  }

  guardarPlantilla(): void {
    const motivo = this.presupuestoForm.motivo.trim();
    if (!motivo) {
      this.onNotificar.emit('Ingresa el motivo de la plantilla.');
      return;
    }
    const itemsGuardados: PresupuestoItem[] = this.presupuestoForm.items
      .filter(it => it.concepto.trim() !== '' || it.valorUnitario > 0)
      .map(it => ({
        concepto: it.concepto.trim() || motivo,
        cantidad: Number(it.cantidad) || 1,
        valorUnitario: Number(it.valorUnitario) || 0,
        descuento: Number(it.descuento) || 0,
        subtotal: this.getItemSubtotal(it),
        impuestos: this.getItemImpuestos(it),
        costo: this.getItemTotal(it)
      }));
    const total = itemsGuardados.length > 0 ? this.presupuestoTotalFinal : 0;

    if (this.plantillaEditandoId !== null) {
      const idx = this.plantillasPresupuesto.findIndex(pl => pl.id === this.plantillaEditandoId);
      if (idx !== -1) {
        this.plantillasPresupuesto[idx] = {
          ...this.plantillasPresupuesto[idx],
          motivo,
          empresa: this.presupuestoForm.empresa,
          items: itemsGuardados,
          observaciones: this.presupuestoForm.observaciones,
          terminosCondiciones: this.presupuestoForm.terminosCondiciones,
          total
        };
      }
      this.onNotificar.emit(`Plantilla "${motivo}" actualizada.`);
    } else {
      const nextId = this.plantillasPresupuesto.length > 0
        ? Math.max(...this.plantillasPresupuesto.map(pl => pl.id)) + 1
        : 1;
      this.plantillasPresupuesto.unshift({
        id: nextId,
        motivo,
        empresa: this.presupuestoForm.empresa,
        items: itemsGuardados,
        observaciones: this.presupuestoForm.observaciones,
        terminosCondiciones: this.presupuestoForm.terminosCondiciones,
        total
      });
      this.onNotificar.emit(`Plantilla "${motivo}" creada.`);
    }
    this.presupuestoVista = 'lista';
  }

  eliminarPlantilla(pl: PlantillaPresupuesto): void {
    this.plantillasPresupuesto = this.plantillasPresupuesto.filter(x => x.id !== pl.id);
    this.onNotificar.emit(`Plantilla "${pl.motivo}" eliminada.`);
  }

  getDetalleItems(p: PresupuestoCirugia): PresupuestoItem[] {
    const src = (p.items && p.items.length > 0) ? p.items : (p.rubros || []);
    return src.map(it => {
      const full = it as PresupuestoItem;
      const cant = full.cantidad || 1;
      const subtotal = full.subtotal ?? +(it.costo / 1.18).toFixed(2);
      const valUnit = full.valorUnitario ?? +(subtotal / cant).toFixed(2);
      const imp = full.impuestos ?? +(it.costo - subtotal).toFixed(2);
      return {
        concepto: it.concepto,
        costo: it.costo,
        cantidad: cant,
        valorUnitario: valUnit,
        descuento: full.descuento || 0,
        subtotal,
        impuestos: imp,
        mascota: full.mascota || p.paciente
      };
    });
  }

  getDetalleTotales(p: PresupuestoCirugia) {
    const items = this.getDetalleItems(p);
    const descuentosInd = +items.reduce((a, i) => a + (i.descuento || 0), 0).toFixed(2);
    const subtotal = +items.reduce((a, i) => a + (i.subtotal || 0), 0).toFixed(2);
    const descGlobal = p.descuentoGlobal || 0;
    const valorNeto = +Math.max(0, subtotal - descGlobal).toFixed(2);
    const impuestos = +(p.total - valorNeto > 0 ? p.total - valorNeto : valorNeto * 0.18).toFixed(2);
    return { descuentosInd, subtotal, descGlobal, valorNeto, impuestos, total: p.total };
  }

  exportarPresupuestos(tipo: 'PDF' | 'EXCEL'): void {
    this.showExportarPresupuestoMenu = false;
    const lista = this.presupuestosFiltrados;
    const total = +lista.reduce((s, p) => s + (Number(p.total) || 0), 0).toFixed(2);
    const aprobados = lista.filter(p => p.estado === 'APROBADO' || p.estado === 'ACEPTADO').reduce((s, p) => s + (Number(p.total) || 0), 0);
    const pendientes = lista.filter(p => p.estado === 'PENDIENTE').reduce((s, p) => s + (Number(p.total) || 0), 0);
    this.exportContable.exportar({
      titulo: 'Cuadro Comparativo de Presupuestos y Cotizaciones',
      subtitulo: 'Comparativo de cotizaciones aprobadas vs pendientes',
      modulo: 'CAJA · PRESUPUESTOS',
      archivoBase: 'presupuestos_contable',
      formato: tipo,
      usuario: this.responsableCajaNombre,
      resumenComparativo: [
        { concepto: 'Total Presupuestado (S/)', actual: total, anterior: +(total * 0.9).toFixed(2), variacionPct: '+11.1%', participacionPct: '100.0%', observacion: `${lista.length} cotización(es)` },
        { concepto: 'Presupuestos Aprobados / Ejecutados (S/)', actual: +aprobados.toFixed(2), anterior: +(aprobados * 0.88).toFixed(2), variacionPct: '+13.6%', participacionPct: total ? `${((aprobados / total) * 100).toFixed(1)}%` : '0.0%', observacion: 'Convertidos a venta' },
        { concepto: 'Presupuestos Pendientes (S/)', actual: +pendientes.toFixed(2), anterior: +(pendientes * 1.02).toFixed(2), variacionPct: '-2.0%', participacionPct: total ? `${((pendientes / total) * 100).toFixed(1)}%` : '0.0%', observacion: 'En seguimiento' }
      ],
      detalleHeaders: ['#', 'Fecha', 'Cliente / Tutor', 'Paciente', 'Procedimiento', 'Estado', 'Total (S/)'],
      detalleRows: lista.map(p => [p.id, p.fecha, p.tutor, p.paciente, p.procedimiento || p.cirugia || '', p.estado, +(Number(p.total) || 0).toFixed(2)]),
      detalleTotales: ['TOTAL PRESUPUESTOS', '', '', '', `${lista.length} registros`, '', total]
    });
    this.onNotificar.emit(`Presupuestos exportados en ${tipo === 'EXCEL' ? 'Excel (.xlsx)' : 'PDF'} contable.`);
  }

  // ---------------- CUENTAS ACTIVAS (PLANTILLA) ----------------
  get cuentasActivasFiltradas(): CuentaActivaCobro[] {
    const q = this.cuentasSearchQuery.toLowerCase().trim();
    const orig = this.cuentasFiltroOrigen;
    return this.cuentasActivasVisibles.filter(c => {
      const matchQ = !q ||
        c.tutor.toLowerCase().includes(q) ||
        c.paciente.toLowerCase().includes(q) ||
        (c.dni || '').includes(q);
      const matchOrig = orig === 'TODOS' || (c.origen || '').toUpperCase().includes(orig);
      return matchQ && matchOrig;
    });
  }

  // ---------------- DASHBOARD OPERATIVO DE COUNTER ----------------
  get counterCountEnEspera(): number {
    return this.counterState.salaEspera.filter(s => s.estado === 'En espera').length;
  }

  get counterCountEnAtencion(): number {
    return this.counterState.salaEspera.filter(s => s.estado === 'En atención').length +
      this.counterState.citas.filter(c => c.estado === 'EN_ATENCION').length;
  }

  get counterCountTerminadas(): number {
    return this.counterState.citas.filter(c => c.estado === 'FINALIZADA').length +
      this.counterState.salaEspera.filter(s => s.estado === 'Atendido').length;
  }

  get nombreMesAnioCounter(): string {
    const meses = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
    return `${meses[this.mesMiniCounter.getMonth()]} ${this.mesMiniCounter.getFullYear()}`;
  }

  get diasMiniCalendarioCounter(): { fecha: string; dia: number; esMesActual: boolean; esHoy: boolean; tieneCitas: boolean }[] {
    const year = this.mesMiniCounter.getFullYear();
    const month = this.mesMiniCounter.getMonth();
    const startOffset = (new Date(year, month, 1).getDay() + 6) % 7;
    const cells: { fecha: string; dia: number; esMesActual: boolean; esHoy: boolean; tieneCitas: boolean }[] = [];
    for (let i = 0; i < 42; i++) {
      const dt = new Date(year, month, 1 - startOffset + i);
      const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
      const tieneCitas = this.counterState.citas.some(c => c.fecha === iso);
      cells.push({
        fecha: iso,
        dia: dt.getDate(),
        esMesActual: dt.getMonth() === month,
        esHoy: iso === this.hoyISOCounter,
        tieneCitas
      });
    }
    return cells;
  }

  cambiarMesMiniCounter(delta: number): void {
    this.mesMiniCounter = new Date(this.mesMiniCounter.getFullYear(), this.mesMiniCounter.getMonth() + delta, 1);
  }

  seleccionarDiaMiniCounter(fechaISO: string): void {
    this.counterDashFechaFiltro = this.counterDashFechaFiltro === fechaISO ? '' : fechaISO;
    const [y, m] = fechaISO.split('-').map(Number);
    this.mesMiniCounter = new Date(y, m - 1, 1);
  }

  limpiarFiltrosCounterDash(): void {
    this.counterDashSearch = '';
    this.counterDashFiltroArea = 'TODOS';
    this.counterDashFiltroEstado = 'TODOS';
    this.counterDashFechaFiltro = '';
    this.showCounterDashFiltros = false;
  }

  get citasCounterFiltradas() {
    const q = this.counterDashSearch.toLowerCase().trim();
    return this.counterState.citas.filter(c => {
      const matchQ = !q ||
        c.paciente.toLowerCase().includes(q) ||
        c.tutor.toLowerCase().includes(q) ||
        c.servicio.toLowerCase().includes(q) ||
        String(c.id).includes(q);
      const matchArea = this.counterDashFiltroArea === 'TODOS' || c.tipo === this.counterDashFiltroArea;
      const matchEst = this.counterDashFiltroEstado === 'TODOS' || c.estado === this.counterDashFiltroEstado;
      const matchFecha = !this.counterDashFechaFiltro || c.fecha === this.counterDashFechaFiltro;
      return matchQ && matchArea && matchEst && matchFecha;
    });
  }

  eliminarCitaCounterDash(id: number): void {
    this.counterDashMenuCitaId = null;
    this.counterState.citas = this.counterState.citas.filter(c => c.id !== id);
    this.counterState.syncActualizarCita(id, { estado: 'CANCELADA' });
    this.onNotificar.emit(`Atención #${id} cancelada.`);
  }

  get cuentasPorItemsList(): { cuenta: CuentaActivaCobro; detalle: any; idx: number }[] {
    const out: { cuenta: CuentaActivaCobro; detalle: any; idx: number }[] = [];
    for (const c of this.cuentasActivasFiltradas) {
      c.detalles.forEach((d, idx) => out.push({ cuenta: c, detalle: d, idx }));
    }
    return out;
  }

  toggleCuentaFilaMenu(idOrden: number, event: Event): void {
    event.stopPropagation();
    this.cuentaFilaMenuId = this.cuentaFilaMenuId === idOrden ? null : idOrden;
  }

  verCuentaDetalle(c: CuentaActivaCobro): void {
    this.cuentaFilaMenuId = null;
    this.cuentaDetalle = c;
    this.productoBusquedaCuenta = '';
  }

  cerrarCuentaDetalle(): void {
    this.cuentaDetalle = null;
  }

  getCuentaClienteTelefono(c: CuentaActivaCobro): string {
    const cli = this.counterState.clientes.find(
      cl => cl.nroDoc === c.dni || `${cl.nombres} ${cl.apellidos}`.trim().toLowerCase() === c.tutor.trim().toLowerCase()
    );
    return cli?.telefono || '---';
  }

  getCuentaMascotas(c: CuentaActivaCobro): string[] {
    const cli = this.counterState.clientes.find(
      cl => cl.nroDoc === c.dni || `${cl.nombres} ${cl.apellidos}`.trim().toLowerCase() === c.tutor.trim().toLowerCase()
    );
    if (!cli) return [c.paciente];
    const fullName = `${cli.nombres} ${cli.apellidos}`.trim().toLowerCase();
    const mascs = this.counterState.mascotas
      .filter(m => m.tutorDni === cli.nroDoc || m.tutorNombre.trim().toLowerCase() === fullName)
      .map(m => `${m.nombre.toUpperCase()} (${m.especie.toUpperCase()})`);
    return mascs.length > 0 ? mascs : [c.paciente];
  }

  get productosSugeridosCuenta() {
    const q = this.productoBusquedaCuenta.toLowerCase().trim();
    if (!q) return [];
    return this.counterState.serviciosDisponiblesCita.filter((item: any) =>
      (item.nombre || '').toLowerCase().includes(q)
    ).slice(0, 6);
  }

  agregarProductoACuenta(c: CuentaActivaCobro, prod: any): void {
    c.detalles.push({
      item: prod.nombre,
      tipo: prod.area || 'SERVICIO',
      precio: Number(prod.precio) || 0,
      cantidad: 1
    });
    c.total = +c.detalles.reduce((acc, d) => acc + d.precio * (d.cantidad ?? 1), 0).toFixed(2);
    this.productoBusquedaCuenta = '';
    this.counterState.syncActualizarOrdenCobroDetalles(c);
    this.onNotificar.emit(`Agregado "${prod.nombre}" a la cuenta de ${c.tutor}.`);
  }

  quitarDetalleCuenta(c: CuentaActivaCobro, idx: number): void {
    c.detalles.splice(idx, 1);
    c.total = +c.detalles.reduce((acc, d) => acc + d.precio * (d.cantidad ?? 1), 0).toFixed(2);
    this.counterState.syncActualizarOrdenCobroDetalles(c);
  }

  getCuentaTotales(c: CuentaActivaCobro) {
    const total = +c.total.toFixed(2);
    const valorNeto = +(total / 1.18).toFixed(2);
    const impuestos = +(total - valorNeto).toFixed(2);
    return { sinDescuento: valorNeto, descuentos: 0, valorNeto, impuestos, icbper: 0, total };
  }

  ngOnInit(): void {
    this.recalcularCuadreCaja();
    this.counterState.stateUpdated$.subscribe(() => {
      this.recalcularCuadreCaja();
    });
  }

  ngOnChanges(): void {
    if (this.subTab === 'caja_cuadre') {
      this.recalcularCuadreCaja();
    }
  }

  // ---------------- CUADRE DE CAJA (LÓGICA DE INGENIERÍA) ----------------
  aperturarCajaDelDia(): void {
    this.counterState.abrirCajaHoy(this.cajaMontoAperturaInput);
    this.recalcularCuadreCaja();
    this.cuadreReportado = {
      EFECTIVO: this.cuadrePorMetodo[0]?.esperado ?? this.counterState.cajaMontoApertura,
      VISA: this.cuadrePorMetodo[1]?.esperado ?? 0,
      YAPE: this.cuadrePorMetodo[2]?.esperado ?? 0
    };
    this.actualizarDiffsCuadre();
    this.onNotificar.emit(`Caja aperturada para hoy con S/ ${this.counterState.cajaMontoApertura.toFixed(2)}.`);
  }

  validarYCerrarCaja(): void {
    const diffTotal = +this.cuadrePorMetodo.reduce((acc, r) => acc + r.diff, 0).toFixed(2);
    const nuevoCierre = {
      id: Date.now(),
      codigo: 'CC-2026-' + (104 + this.historialCuadres.length - 3),
      fecha: `${this.counterState.cajaAperturaFecha || this.counterState.getFechaHoyISO()} • Cierre`,
      responsable: 'Aime Leonor Torres Gonzales',
      montoApertura: this.counterState.cajaMontoApertura,
      totalMovimientos: this.cuadreTotalMovimientos,
      totalCierre: this.cuadreTotalGeneral,
      diferencia: diffTotal,
      estado: (Math.abs(diffTotal) < 0.01 ? 'CUADRADO' : 'CON DIFERENCIA') as 'CUADRADO' | 'CON DIFERENCIA'
    };
    this.historialCuadres.unshift(nuevoCierre);
    this.counterState.cerrarCajaHoy(Number(this.cuadreReportado.EFECTIVO) || 0);
    this.onNotificar.emit(`Caja validada y cerrada. Total del día: S/ ${this.cuadreTotalGeneral.toFixed(2)}.`);
  }

  get cuadresHistorialFiltrados() {
    const q = this.cuadreHistorialSearch.trim().toLowerCase();
    return this.historialCuadres.filter((c) => {
      const matchQ = !q || c.codigo.toLowerCase().includes(q) || c.fecha.toLowerCase().includes(q) || c.responsable.toLowerCase().includes(q);
      const matchEst = this.cuadreHistorialEstado === 'TODOS' || c.estado === this.cuadreHistorialEstado;
      return matchQ && matchEst;
    });
  }

  toggleCuadreHistorialMenu(id: number, e: Event): void {
    e.stopPropagation();
    this.cuadreHistorialMenuId = this.cuadreHistorialMenuId === id ? null : id;
  }

  actualizarDiffsCuadre(): void {
    for (const row of this.cuadrePorMetodo) {
      const rep = Number(this.cuadreReportado[row.key]) || 0;
      row.reportado = rep;
      row.diff = +(rep - row.esperado).toFixed(2);
    }
  }

  private classifyMetodoPago(metodo: string): 'EFECTIVO' | 'VISA' | 'YAPE' {
    const m = (metodo || '').toUpperCase();
    if (m.includes('YAPE') || m.includes('PLIN')) return 'YAPE';
    if (m.includes('VISA') || m.includes('TARJETA') || m.includes('POS') || m.includes('IZIPAY') || m.includes('MASTERCARD')) return 'VISA';
    return 'EFECTIVO';
  }

  recalcularCuadreCaja(): void {
    this.cuadreEntradasDirectas = +this.counterState.movimientosCaja
      .filter(m => m.tipo === 'INGRESO' && !m.comprobante)
      .reduce((a, m) => a + m.monto, 0)
      .toFixed(2);

    this.cuadreSalidasDirectas = +this.counterState.movimientosCaja
      .filter(m => m.tipo === 'EGRESO')
      .reduce((a, m) => a + m.monto, 0)
      .toFixed(2);

    const emitidos = this.counterState.comprobantes.filter(c => c.estado !== 'ANULADO');
    const movilidadMovs = this.counterState.movimientosCaja.filter(
      m => m.tipo === 'INGRESO' && (m.usuario.toLowerCase().includes('chofer') || m.usuario.toLowerCase().includes('movilidad'))
    );
    const comprobantesMovilidadSet = new Set(movilidadMovs.map(m => m.comprobante).filter(Boolean));
    const emitidosSet = new Set(emitidos.map(c => `${c.serie}-${c.numero}`));
    let efecVentas = 0;
    let visaVentas = 0;
    let yapeVentas = 0;
    for (const c of emitidos) {
      const k = this.classifyMetodoPago(c.metodoPago);
      if (k === 'EFECTIVO') efecVentas += c.total;
      else if (k === 'VISA') visaVentas += c.total;
      else yapeVentas += c.total;
    }
    for (const m of movilidadMovs) {
      if (m.comprobante && emitidosSet.has(m.comprobante)) continue;
      const k = this.classifyMetodoPago(m.canal);
      if (k === 'EFECTIVO') efecVentas += m.monto;
      else if (k === 'VISA') visaVentas += m.monto;
      else yapeVentas += m.monto;
    }

    const efecMov = +(efecVentas + this.cuadreEntradasDirectas - this.cuadreSalidasDirectas).toFixed(2);
    const visaMov = +visaVentas.toFixed(2);
    const yapeMov = +yapeVentas.toFixed(2);

    const efecIni = this.counterState.cajaMontoApertura;
    const efecEsp = +(efecIni + efecMov).toFixed(2);

    this.cuadrePorMetodo = [
      {
        key: 'EFECTIVO',
        label: 'EFECTIVO',
        inicial: efecIni,
        mov: efecMov,
        esperado: efecEsp,
        reportado: Number(this.cuadreReportado.EFECTIVO) || 0,
        diff: +((Number(this.cuadreReportado.EFECTIVO) || 0) - efecEsp).toFixed(2)
      },
      {
        key: 'VISA',
        label: 'POS VISA',
        inicial: 0,
        mov: visaMov,
        esperado: visaMov,
        reportado: Number(this.cuadreReportado.VISA) || 0,
        diff: +((Number(this.cuadreReportado.VISA) || 0) - visaMov).toFixed(2)
      },
      {
        key: 'YAPE',
        label: 'YAPE',
        inicial: 0,
        mov: yapeMov,
        esperado: yapeMov,
        reportado: Number(this.cuadreReportado.YAPE) || 0,
        diff: +((Number(this.cuadreReportado.YAPE) || 0) - yapeMov).toFixed(2)
      }
    ];

    this.cuadreTotalMovimientos = +this.cuadrePorMetodo.reduce((a, r) => a + r.mov, 0).toFixed(2);
    this.cuadreTotalGeneral = +(this.counterState.cajaMontoApertura + this.cuadreTotalMovimientos).toFixed(2);
    this.cuadreSaldoEfectivoEnCaja = efecEsp;

    const map = new Map<string, { tipoLabel: string; cantidad: number; efectivo: number; yape: number; visa: number; anulados: number }>();
    const labels: Record<string, string> = {
      BOLETA: 'BOLETA DE VENTA',
      FACTURA: 'FACTURA',
      NOTA_VENTA: 'NOTA DE VENTA'
    };
    for (const c of this.counterState.comprobantes) {
      const lbl = labels[c.tipo] || c.tipo;
      if (!map.has(lbl)) {
        map.set(lbl, { tipoLabel: lbl, cantidad: 0, efectivo: 0, yape: 0, visa: 0, anulados: 0 });
      }
      const row = map.get(lbl)!;
      if (c.estado === 'ANULADO') {
        row.anulados += c.total;
      } else {
        row.cantidad += 1;
        const k = this.classifyMetodoPago(c.metodoPago);
        if (k === 'EFECTIVO') row.efectivo += c.total;
        else if (k === 'YAPE') row.yape += c.total;
        else row.visa += c.total;
      }
    }
    this.cuadreDetallePorComprobante = Array.from(map.values());
    this.cuadreDetalleTotales = {
      cantidad: this.cuadreDetallePorComprobante.reduce((a, r) => a + r.cantidad, 0),
      efectivo: +this.cuadreDetallePorComprobante.reduce((a, r) => a + r.efectivo, 0).toFixed(2),
      yape: +this.cuadreDetallePorComprobante.reduce((a, r) => a + r.yape, 0).toFixed(2),
      visa: +this.cuadreDetallePorComprobante.reduce((a, r) => a + r.visa, 0).toFixed(2),
      anulados: +this.cuadreDetallePorComprobante.reduce((a, r) => a + r.anulados, 0).toFixed(2)
    };

    const emitidosCounter = emitidos.filter(c => !comprobantesMovilidadSet.has(`${c.serie}-${c.numero}`));
    const totalEmitido = emitidosCounter.reduce((a, c) => a + c.total, 0);
    const cantEmitido = emitidosCounter.length;
    const totalMovilidad = movilidadMovs.reduce((a, m) => a + m.monto, 0);
    const cantMovilidad = movilidadMovs.length;
    this.cuadreIngresosPorCategoria = [
      { linea: 'CLÍNICA (COUNTER)', categoria: 'CONSULTAS Y ATENCIONES', moneda: 'PEN', ventasCant: Math.max(0, Math.ceil(cantEmitido * 0.6)), ventasMonto: +(totalEmitido * 0.6).toFixed(2) },
      { linea: 'PELUQUERÍA (COUNTER)', categoria: 'BAÑOS Y GROOMING', moneda: 'PEN', ventasCant: Math.max(0, Math.floor(cantEmitido * 0.4)), ventasMonto: +(totalEmitido * 0.4).toFixed(2) },
      { linea: 'MOVILIDAD', categoria: 'COBROS EN RUTA (CHOFER)', moneda: 'PEN', ventasCant: cantMovilidad, ventasMonto: +totalMovilidad.toFixed(2) }
    ];
  }

  get movimientosFiltrados(): MovimientoCajaFlujo[] {
    const q = this.movimientoSearchQuery.toLowerCase().trim();
    const t = this.movimientoFiltroTipo;
    return this.counterState.movimientosCaja.filter(m => {
      const matchT = t === 'TODOS' || m.tipo === t;
      const matchQ = !q || m.motivo.toLowerCase().includes(q) || (m.comprobante || '').toLowerCase().includes(q) || m.canal.toLowerCase().includes(q);
      return matchT && matchQ;
    });
  }

  abrirModalMovimiento(tipo: 'INGRESO' | 'EGRESO'): void {
    const ahora = new Date().toLocaleString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    this.movimientoForm = {
      tipo,
      empresa: 'CENTRO VETERINARIO AI PETS S.A.C. 0000 - 20555572507',
      generadoPor: 'Recepción / Caja',
      responsable: 'Recepción / Caja',
      fecha: ahora,
      etiqueta: '',
      canal: 'EFECTIVO',
      motivo: '',
      monto: 0,
      moneda: 'PEN',
      nroOperacion: '',
      documentoExterno: ''
    };
    this.showModalNuevoMovimiento = true;
  }

  toggleMovimientoFilaMenu(id: number, event: Event): void {
    event.stopPropagation();
    this.movimientoFilaMenuId = this.movimientoFilaMenuId === id ? null : id;
  }

  extornarMovimiento(m: MovimientoCajaFlujo): void {
    this.movimientoFilaMenuId = null;
    this.counterState.movimientosCaja = this.counterState.movimientosCaja.filter(x => x.id !== m.id);
    this.counterState.syncEliminarMovimientoCaja(m.id);
    this.recalcularCuadreCaja();
    this.onNotificar.emit(`Movimiento "${m.motivo}" extornado.`);
  }

  registrarMovimientoCaja(): void {
    if (!this.movimientoForm.motivo?.trim() || !this.movimientoForm.monto) {
      this.onNotificar.emit('Ingresa motivo y monto del movimiento.');
      return;
    }
    const monto = Number(this.movimientoForm.monto);

    const nuevoMov: MovimientoCajaFlujo = {
      id: Date.now(),
      tipo: this.movimientoForm.tipo,
      canal: this.movimientoForm.canal as any,
      motivo: this.movimientoForm.motivo.trim(),
      monto,
      hora: this.movimientoForm.fecha || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      usuario: this.movimientoForm.responsable || 'Recepción / Caja',
      comprobante: this.movimientoForm.documentoExterno?.trim() || this.movimientoForm.nroOperacion?.trim() || undefined
    };
    this.counterState.movimientosCaja.unshift(nuevoMov);
    this.counterState.syncGuardarMovimientoCaja(nuevoMov);

    this.recalcularCuadreCaja();
    this.showModalNuevoMovimiento = false;
    this.onNotificar.emit(`${this.movimientoForm.tipo === 'INGRESO' ? 'Entrada' : 'Salida'} de S/ ${monto.toFixed(2)} registrada correctamente.`);
  }
}
