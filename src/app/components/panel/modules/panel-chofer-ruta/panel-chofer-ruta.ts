import { Component, Input, Output, EventEmitter, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CounterStateService } from '../../../../services/counter-state.service';
import { CuentaActivaCobro, ParadaHojaRuta } from '../../../../models/counter-panel.models';

@Component({
  selector: 'app-panel-chofer-ruta',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './panel-chofer-ruta.html'
})
export class PanelChoferRutaComponent {
  @Input() subTab: 'dashboard' | 'hoja_ruta' | 'recojos' = 'dashboard';
  @Output() onNavegar = new EventEmitter<string>();
  @Output() onCalificarViaje = new EventEmitter<ParadaHojaRuta>();
  @Output() onNotificar = new EventEmitter<string>();

  searchQuery = '';
  filtroEstado = 'TODOS';
  filtroTipoDashboard = 'TODOS';
  showFiltrosDropdown = false;
  showExportarDropdown = false;
  showOpcionesDropdown = false;
  menuOpcionesParadaId: number | null = null;

  // Parada seleccionada para ver detalles
  paradaSeleccionada: ParadaHojaRuta | null = null;
  mostrarPagoModal = false;
  posTipoComprobante: 'BOLETA' | 'FACTURA' | 'NOTA_VENTA' = 'BOLETA';
  posMetodoPago = 'EFECTIVO';
  posTarjetaSubmetodo = 'YAPE';
  opcionesTarjeta = ['YAPE', 'PLIN', 'POS VISA', 'POS MASTERCARD', 'TRANSFERENCIA'];
  mostrarOpcionesTarjeta = false;
  posNroOperacion = '';
  posMontoIngresado = 0;
  pagosAplicados: { metodo: string; monto: number; recibido?: number; vuelto?: number; nroOperacion?: string }[] = [];

  // Mini calendario lateral para Recojos Programados (estilo Doctor Programadas)
  mesMiniCursor = new Date();
  fechaFiltroRecojos = '';
  filtroChoferRecojos = 'TODOS';
  filtroDistritoRecojos = 'TODOS';
  hoyISO = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`;

  constructor(public counterState: CounterStateService) {}

  @HostListener('document:click')
  closeDropdowns(): void {
    this.showFiltrosDropdown = false;
    this.showExportarDropdown = false;
    this.showOpcionesDropdown = false;
    this.menuOpcionesParadaId = null;
  }

  toggleMenuOpcionesParada(id: number, e: Event): void {
    e.stopPropagation();
    this.menuOpcionesParadaId = this.menuOpcionesParadaId === id ? null : id;
  }

  limpiarFiltros(): void {
    this.searchQuery = '';
    this.filtroEstado = 'TODOS';
    this.fechaFiltroRecojos = '';
    this.filtroChoferRecojos = 'TODOS';
    this.filtroDistritoRecojos = 'TODOS';
    this.showFiltrosDropdown = false;
  }

  limpiarFiltrosRecojos(): void {
    this.fechaFiltroRecojos = '';
    this.filtroChoferRecojos = 'TODOS';
    this.filtroDistritoRecojos = 'TODOS';
    this.filtroEstado = 'TODOS';
  }

  get distritosDisponibles(): string[] {
    const dists = this.counterState.hojaRutaChofer.map(p => p.distrito).filter(Boolean);
    return Array.from(new Set(dists));
  }

  exportar(tipo: 'PDF' | 'EXCEL'): void {
    this.showExportarDropdown = false;
    this.onNotificar.emit(`Exportando hoja de ruta a ${tipo}...`);
  }

  get nombreMesAnio(): string {
    const meses = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
    return `${meses[this.mesMiniCursor.getMonth()]} ${this.mesMiniCursor.getFullYear()}`;
  }

  get diasMiniCalendario(): { fecha: string; dia: number; esMesActual: boolean; esHoy: boolean; tieneCitas: boolean }[] {
    const year = this.mesMiniCursor.getFullYear();
    const month = this.mesMiniCursor.getMonth();
    const startOffset = (new Date(year, month, 1).getDay() + 6) % 7; // Lunes = 0
    const cells: { fecha: string; dia: number; esMesActual: boolean; esHoy: boolean; tieneCitas: boolean }[] = [];
    for (let i = 0; i < 42; i++) {
      const dt = new Date(year, month, 1 - startOffset + i);
      const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
      const tieneMovilidad = this.counterState.citas.some(c => c.tipo === 'MOVILIDAD' && c.fecha === iso) || (iso === '2026-11-12' && this.totalRecojos > 0);
      cells.push({
        fecha: iso,
        dia: dt.getDate(),
        esMesActual: dt.getMonth() === month,
        esHoy: iso === this.hoyISO,
        tieneCitas: tieneMovilidad
      });
    }
    return cells;
  }

  cambiarMesMini(delta: number): void {
    this.mesMiniCursor = new Date(this.mesMiniCursor.getFullYear(), this.mesMiniCursor.getMonth() + delta, 1);
  }

  seleccionarDiaMini(fechaISO: string): void {
    this.fechaFiltroRecojos = this.fechaFiltroRecojos === fechaISO ? '' : fechaISO;
    const [y, m] = fechaISO.split('-').map(Number);
    this.mesMiniCursor = new Date(y, m - 1, 1);
  }

  get paradasFiltradas(): ParadaHojaRuta[] {
    let list = this.counterState.hojaRutaChofer;

    if (this.subTab === 'recojos') {
      list = list.filter(p => p.tipo === 'RECOJO');
      if (this.fechaFiltroRecojos) {
        const pacientesEnFecha = new Set(
          this.counterState.citas
            .filter(c => c.tipo === 'MOVILIDAD' && c.fecha === this.fechaFiltroRecojos)
            .map(c => c.paciente.toLowerCase())
        );
        if (this.fechaFiltroRecojos !== '2026-11-12') {
          list = list.filter(p => pacientesEnFecha.has(p.paciente.toLowerCase()));
        }
      }
      if (this.filtroDistritoRecojos !== 'TODOS') {
        list = list.filter(p => p.distrito === this.filtroDistritoRecojos);
      }
      if (this.filtroChoferRecojos === 'CARLOS_VEGA') {
        list = [];
      }
    }

    const q = this.searchQuery.toLowerCase().trim();
    if (q) {
      list = list.filter(p => 
        p.paciente.toLowerCase().includes(q) ||
        p.tutor.toLowerCase().includes(q) ||
        p.direccion.toLowerCase().includes(q) ||
        p.distrito.toLowerCase().includes(q)
      );
    }

    if (this.subTab === 'dashboard' && this.filtroTipoDashboard !== 'TODOS') {
      list = list.filter(p => p.tipo === this.filtroTipoDashboard);
    }

    if (this.filtroEstado !== 'TODOS') {
      list = list.filter(p => p.estado === this.filtroEstado);
    }

    return list.sort((a, b) => a.orden - b.orden);
  }

  get totalRecojos(): number {
    return this.counterState.hojaRutaChofer.filter(p => p.tipo === 'RECOJO').length;
  }

  get totalEntregas(): number {
    return this.counterState.hojaRutaChofer.filter(p => p.tipo === 'ENTREGA').length;
  }

  get completadasCount(): number {
    return this.counterState.hojaRutaChofer.filter(p => p.estado === 'ENTREGADO').length;
  }

  get pendientesCount(): number {
    return this.counterState.hojaRutaChofer.filter(p => p.estado === 'PENDIENTE').length;
  }

  get enCursoCount(): number {
    return this.counterState.hojaRutaChofer.filter(
      p => p.estado === 'EN_CAMINO' || p.estado === 'EN_PUERTA' || p.estado === 'A_BORDO'
    ).length;
  }

  get paradasPendientes(): ParadaHojaRuta[] {
    return this.paradasFiltradas.filter(p => p.estado === 'PENDIENTE');
  }

  get paradasEnRuta(): ParadaHojaRuta[] {
    return this.paradasFiltradas.filter(
      p => p.estado === 'EN_CAMINO' || p.estado === 'EN_PUERTA' || p.estado === 'A_BORDO'
    );
  }

  get paradasListas(): ParadaHojaRuta[] {
    return this.paradasFiltradas.filter(p => p.estado === 'ENTREGADO');
  }

  getEstadoLabel(estado: ParadaHojaRuta['estado']): string {
    const labels: Record<ParadaHojaRuta['estado'], string> = {
      PENDIENTE: 'Pendiente',
      EN_CAMINO: 'En camino',
      EN_PUERTA: 'En puerta',
      A_BORDO: 'A bordo',
      ENTREGADO: 'Entregado',
      CANCELADO: 'Cancelado'
    };
    return labels[estado] || estado;
  }

  abrirDetalleParada(parada: ParadaHojaRuta): void {
    this.paradaSeleccionada = parada;
    this.mostrarPagoModal = false;
    this.pagosAplicados = [];
    this.posNroOperacion = '';
    this.mostrarOpcionesTarjeta = false;
  }

  cerrarDetalleParada(): void {
    this.paradaSeleccionada = null;
    this.mostrarPagoModal = false;
    this.pagosAplicados = [];
    this.posNroOperacion = '';
  }

  getCuentaActivaParada(parada: ParadaHojaRuta): CuentaActivaCobro | null {
    const pac = (parada.paciente || '').trim().toLowerCase();
    const tut = (parada.tutor || '').trim().toLowerCase();
    return (
      this.counterState.cuentasActivas.find(
        c => c.paciente.trim().toLowerCase() === pac && c.tutor.trim().toLowerCase() === tut
      ) || null
    );
  }

  getCuentaActivaPendiente(parada: ParadaHojaRuta): CuentaActivaCobro | null {
    const cuenta = this.getCuentaActivaParada(parada);
    if (!cuenta || cuenta.estado !== 'PRECARGADA') return null;
    return cuenta;
  }

  getMontoPorCobrar(parada: ParadaHojaRuta): number {
    if (parada.estado_pago === 'COBRADO_EN_PUERTA' || parada.estado_pago === 'PAGADO_PREVIO') {
      return 0;
    }
    const cuenta = this.getCuentaActivaPendiente(parada);
    if (cuenta && cuenta.total > 0) return cuenta.total;
    return parada.monto_cobro || 0;
  }

  tieneCobroPendiente(parada: ParadaHojaRuta): boolean {
    if (parada.estado_pago === 'COBRADO_EN_PUERTA' || parada.estado_pago === 'PAGADO_PREVIO') {
      return false;
    }
    return this.getCuentaActivaPendiente(parada) !== null || (parada.monto_cobro || 0) > 0;
  }

  get totalPagoModal(): number {
    return this.paradaSeleccionada ? this.getMontoPorCobrar(this.paradaSeleccionada) : 0;
  }

  get totalPagadoModal(): number {
    return +this.pagosAplicados.reduce((sum, p) => sum + p.monto, 0).toFixed(2);
  }

  get saldoPendienteModal(): number {
    return +Math.max(0, this.totalPagoModal - this.totalPagadoModal).toFixed(2);
  }

  get vueltoModal(): number {
    const vueltoAplicado = this.pagosAplicados.reduce((sum, p) => sum + (p.vuelto || 0), 0);
    if (vueltoAplicado > 0) return +vueltoAplicado.toFixed(2);
    const ingresado = Number(this.posMontoIngresado) || 0;
    if (this.pagosAplicados.length === 0 && ingresado > this.totalPagoModal) {
      return +(ingresado - this.totalPagoModal).toFixed(2);
    }
    return 0;
  }

  abrirPagoEnModal(): void {
    this.posTipoComprobante = 'BOLETA';
    this.posMetodoPago = 'EFECTIVO';
    this.posTarjetaSubmetodo = 'YAPE';
    this.mostrarOpcionesTarjeta = false;
    this.posNroOperacion = '';
    this.pagosAplicados = [];
    this.posMontoIngresado = this.totalPagoModal;
    this.mostrarPagoModal = true;
  }

  aplicarBilleteRapido(billete: number): void {
    this.posMontoIngresado = billete;
  }

  activarPagoTarjeta(): void {
    this.mostrarOpcionesTarjeta = !this.mostrarOpcionesTarjeta;
    if (this.mostrarOpcionesTarjeta) {
      this.posMetodoPago = this.posTarjetaSubmetodo;
    }
  }

  agregarPagoParcial(metodo: string): void {
    const saldo = this.saldoPendienteModal;
    if (saldo <= 0) {
      this.onNotificar.emit('El saldo ya está cubierto en su totalidad.');
      return;
    }
    const recibido = Number(this.posMontoIngresado) > 0 ? Number(this.posMontoIngresado) : saldo;
    const montoAplicado = +Math.min(recibido, saldo).toFixed(2);
    const vuelto = recibido > saldo ? +(recibido - saldo).toFixed(2) : 0;
    this.pagosAplicados.push({
      metodo,
      monto: montoAplicado,
      recibido,
      vuelto,
      nroOperacion: this.posNroOperacion.trim() || undefined
    });
    this.posMetodoPago = metodo;
    this.posNroOperacion = '';
    this.posMontoIngresado = this.saldoPendienteModal;
  }

  quitarPagoParcial(index: number): void {
    this.pagosAplicados.splice(index, 1);
    this.posMontoIngresado = this.saldoPendienteModal;
  }

  confirmarPagoModal(): void {
    if (!this.paradaSeleccionada) return;
    const parada = this.paradaSeleccionada;
    const total = this.totalPagoModal;
    const metodoFinal = this.pagosAplicados.length > 0
      ? this.pagosAplicados.map(p => p.metodo).join(' + ')
      : this.posMetodoPago;

    const serie = this.posTipoComprobante === 'FACTURA' ? 'F003' : (this.posTipoComprobante === 'NOTA_VENTA' ? 'NV01' : 'B003');
    const numero = String(Math.floor(1430 + Math.random() * 500)).padStart(6, '0');
    const nroSerie = `${serie}-${numero}`;

    const cuenta = this.getCuentaActivaPendiente(parada);
    const cli = this.counterState.clientes.find(
      c => `${c.nombres} ${c.apellidos}`.trim().toLowerCase() === parada.tutor.trim().toLowerCase()
    );

    parada.monto_cobro = total;
    parada.estado_pago = 'COBRADO_EN_PUERTA';
    parada.metodo_pago = metodoFinal.includes('YAPE') ? 'YAPE'
      : (metodoFinal.includes('PLIN') ? 'PLIN'
      : (metodoFinal.includes('POS') || metodoFinal.includes('TARJETA') || metodoFinal.includes('TRANSFERENCIA') ? 'POS_TARJETA' : 'EFECTIVO'));
    parada.nro_operacion = nroSerie;

    if (cuenta) {
      cuenta.estado = 'PAGADA';
      this.counterState.syncEstadoCuentaActiva(cuenta.id_orden, 'PAGADA');
    }

    this.counterState.syncActualizarParadaRuta(parada.id_parada, parada);

    const nuevoComp = {
      id: Date.now(),
      tipo: this.posTipoComprobante,
      serie,
      numero,
      cliente: parada.tutor,
      docCliente: cuenta?.dni || cli?.nroDoc || '00000000',
      fecha: new Date().toLocaleString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
      total,
      metodoPago: metodoFinal,
      estado: 'EMITIDO' as const
    };
    this.counterState.comprobantes.unshift(nuevoComp);
    this.counterState.syncGuardarComprobante(nuevoComp, cuenta?.id_orden);

    const canalPrincipal = metodoFinal.includes('YAPE') ? 'YAPE'
      : (metodoFinal.includes('PLIN') ? 'PLIN'
      : (metodoFinal.includes('POS') || metodoFinal.includes('TARJETA') || metodoFinal.includes('TRANSFERENCIA') ? 'POS' : 'EFECTIVO'));

    const nuevoMov = {
      id: Date.now(),
      tipo: 'INGRESO' as const,
      canal: canalPrincipal as 'EFECTIVO' | 'YAPE' | 'PLIN' | 'POS' | 'TRANSFERENCIA',
      motivo: `Cobro Movilidad: ${parada.paciente} (${parada.tutor})`,
      monto: total,
      hora: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      usuario: 'Movilidad (Chofer)',
      comprobante: nroSerie
    };
    this.counterState.movimientosCaja.unshift(nuevoMov);
    this.counterState.syncGuardarMovimientoCaja(nuevoMov);

    this.mostrarPagoModal = false;
    this.pagosAplicados = [];
    this.onNotificar.emit(`Cobro exitoso S/ ${total.toFixed(2)} (${metodoFinal}). Emitido ${this.posTipoComprobante} ${nroSerie}`);
  }

  cambiarEstadoParada(parada: ParadaHojaRuta, nuevoEstado: 'PENDIENTE' | 'EN_CAMINO' | 'EN_PUERTA' | 'A_BORDO' | 'ENTREGADO'): void {
    parada.estado = nuevoEstado;
    this.counterState.syncActualizarParadaRuta(parada.id_parada, { estado: nuevoEstado });
    if (nuevoEstado === 'ENTREGADO') {
      parada.hora_real = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      this.onNotificar.emit(`Parada #${parada.orden} completada para ${parada.paciente}.`);
    } else if (nuevoEstado === 'EN_CAMINO') {
      this.onNotificar.emit(`En camino a dirección de ${parada.paciente} (${parada.distrito}).`);
    } else if (nuevoEstado === 'EN_PUERTA') {
      this.onNotificar.emit(`Llegaste a la puerta de ${parada.tutor}. Notificando llegada.`);
    } else if (nuevoEstado === 'A_BORDO') {
      this.onNotificar.emit(`${parada.paciente} asegurado a bordo de la unidad móvil.`);
    }
  }

  abrirWaze(direccion: string, distrito: string): void {
    const query = encodeURIComponent(`${direccion}, ${distrito}, Lima, Peru`);
    window.open(`https://www.google.com/maps/search/?api=1&query=${query}`, '_blank');
  }

  abrirWhatsapp(telefono: string, paciente?: string, tutor?: string): void {
    const limpio = (telefono || '').replace(/\D/g, '');
    const numero = limpio.startsWith('51') ? limpio : `51${limpio}`;
    const mensaje = encodeURIComponent(
      `Hola${tutor ? ' ' + tutor : ''}, le saluda movilidad de Ai Pets${paciente ? ' respecto al traslado de ' + paciente : ''}.`
    );
    window.open(`https://wa.me/${numero}?text=${mensaje}`, '_blank');
  }

  calificar(parada: ParadaHojaRuta): void {
    this.onCalificarViaje.emit(parada);
  }
}
