import { Component, Output, EventEmitter, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CounterStateService } from '../../../../services/counter-state.service';
import { CuentaActivaCobro, ParadaHojaRuta } from '../../../../models/counter-panel.models';

@Component({
  selector: 'app-panel-chofer-entregas',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './panel-chofer-entregas.html'
})
export class PanelChoferEntregasComponent {
  @Output() onNotificar = new EventEmitter<string>();

  searchQuery = '';
  filtroPago = 'TODOS';
  filtroEntrega = 'TODOS';
  showFiltrosDropdown = false;
  showExportarDropdown = false;
  showOpcionesDropdown = false;
  menuOpcionesId: number | null = null;

  // Modal para registrar cobro en puerta
  showModalCobro = false;
  paradaParaCobro: ParadaHojaRuta | null = null;
  metodoSeleccionado: 'EFECTIVO' | 'YAPE' | 'PLIN' | 'POS_TARJETA' = 'YAPE';
  nroOperacion = '';
  montoEfectivoEntregado: number = 0;

  // Modales Ver / Editar / Estado
  entregaDetalleVer: ParadaHojaRuta | null = null;
  entregaEnEdicion: ParadaHojaRuta | null = null;
  entregaEstadoModal: ParadaHojaRuta | null = null;
  formEdicionEntrega: {
    servicio_origen: string;
    direccion: string;
    distrito: string;
    hora_estimada: string;
    monto_cobro: number;
    estado: ParadaHojaRuta['estado'];
  } = {
    servicio_origen: '',
    direccion: '',
    distrito: '',
    hora_estimada: '',
    monto_cobro: 0,
    estado: 'PENDIENTE'
  };

  constructor(public counterState: CounterStateService) {}

  @HostListener('document:click')
  closeDropdowns(): void {
    this.showFiltrosDropdown = false;
    this.showExportarDropdown = false;
    this.showOpcionesDropdown = false;
    this.menuOpcionesId = null;
  }

  toggleMenuOpciones(id: number, e: Event): void {
    e.stopPropagation();
    this.menuOpcionesId = this.menuOpcionesId === id ? null : id;
  }

  limpiarFiltros(): void {
    this.searchQuery = '';
    this.filtroPago = 'TODOS';
    this.filtroEntrega = 'TODOS';
    this.showFiltrosDropdown = false;
  }

  exportar(tipo: 'PDF' | 'EXCEL'): void {
    this.showExportarDropdown = false;
    this.onNotificar.emit(`Exportando entregas y cobros a ${tipo}...`);
  }

  getCuentaActiva(p: ParadaHojaRuta): CuentaActivaCobro | null {
    const pac = (p.paciente || '').trim().toLowerCase();
    const tut = (p.tutor || '').trim().toLowerCase();
    return (
      this.counterState.cuentasActivas.find(
        c => c.paciente.trim().toLowerCase() === pac && c.tutor.trim().toLowerCase() === tut
      ) || null
    );
  }

  getEstadoPagoInfo(p: ParadaHojaRuta): { label: string; pagado: boolean; monto: number; origen: string } {
    const cta = this.getCuentaActiva(p);
    if (p.estado_pago === 'COBRADO_EN_PUERTA') {
      return {
        label: 'Cancelado (Movilidad)',
        pagado: true,
        monto: cta ? cta.total : p.monto_cobro,
        origen: p.metodo_pago ? `${p.metodo_pago}${p.nro_operacion ? ' • ' + p.nro_operacion : ''}` : 'Movilidad'
      };
    }
    if (p.estado_pago === 'PAGADO_PREVIO' || cta?.estado === 'PAGADA') {
      return {
        label: 'Cancelado (Counter)',
        pagado: true,
        monto: cta ? cta.total : p.monto_cobro,
        origen: cta ? `Cuenta #${cta.id_orden} confirmada` : 'Pagado en Counter'
      };
    }
    if (cta && cta.estado === 'PRECARGADA') {
      return {
        label: 'Pendiente (Cuenta Activa)',
        pagado: false,
        monto: cta.total,
        origen: `Cuenta #${cta.id_orden} por cobrar`
      };
    }
    return {
      label: 'Pendiente de Cobro',
      pagado: false,
      monto: p.monto_cobro,
      origen: 'Contraentrega'
    };
  }

  getEstadoEntregaLabel(estado: ParadaHojaRuta['estado']): string {
    const map: Record<ParadaHojaRuta['estado'], string> = {
      PENDIENTE: 'Falta entregar',
      EN_CAMINO: 'En proceso',
      EN_PUERTA: 'En espera',
      A_BORDO: 'En proceso',
      ENTREGADO: 'Entregado',
      CANCELADO: 'Cancelado'
    };
    return map[estado] || estado;
  }

  get entregas(): ParadaHojaRuta[] {
    let list = this.counterState.hojaRutaChofer.filter(p => p.tipo === 'ENTREGA' || p.monto_cobro > 0 || this.getCuentaActiva(p) !== null);

    const q = this.searchQuery.toLowerCase().trim();
    if (q) {
      list = list.filter(p =>
        p.paciente.toLowerCase().includes(q) ||
        p.tutor.toLowerCase().includes(q) ||
        p.direccion.toLowerCase().includes(q) ||
        p.servicio_origen.toLowerCase().includes(q)
      );
    }

    if (this.filtroPago === 'PENDIENTE') {
      list = list.filter(p => !this.getEstadoPagoInfo(p).pagado);
    } else if (this.filtroPago === 'COBRADO') {
      list = list.filter(p => this.getEstadoPagoInfo(p).pagado);
    }

    if (this.filtroEntrega === 'PENDIENTE') {
      list = list.filter(p => p.estado === 'PENDIENTE');
    } else if (this.filtroEntrega === 'EN_ESPERA') {
      list = list.filter(p => p.estado === 'EN_PUERTA');
    } else if (this.filtroEntrega === 'EN_PROCESO') {
      list = list.filter(p => p.estado === 'EN_CAMINO' || p.estado === 'A_BORDO');
    } else if (this.filtroEntrega === 'ENTREGADO') {
      list = list.filter(p => p.estado === 'ENTREGADO');
    }

    return list;
  }

  get totalRecaudadoHoy(): number {
    return this.counterState.hojaRutaChofer
      .filter(p => p.estado_pago === 'COBRADO_EN_PUERTA')
      .reduce((sum, p) => sum + p.monto_cobro, 0);
  }

  get totalPendienteCobro(): number {
    return this.counterState.hojaRutaChofer
      .filter(p => p.estado_pago === 'PENDIENTE_COBRO')
      .reduce((sum, p) => sum + p.monto_cobro, 0);
  }

  abrirModalCobro(p: ParadaHojaRuta): void {
    const info = this.getEstadoPagoInfo(p);
    this.paradaParaCobro = p;
    this.metodoSeleccionado = 'YAPE';
    this.nroOperacion = '';
    this.montoEfectivoEntregado = info.monto;
    this.showModalCobro = true;
    this.menuOpcionesId = null;
  }

  confirmarCobro(): void {
    if (!this.paradaParaCobro) return;
    const info = this.getEstadoPagoInfo(this.paradaParaCobro);
    const monto = info.monto;

    this.paradaParaCobro.monto_cobro = monto;
    this.paradaParaCobro.estado_pago = 'COBRADO_EN_PUERTA';
    this.paradaParaCobro.metodo_pago = this.metodoSeleccionado;
    this.paradaParaCobro.nro_operacion = this.nroOperacion || `${this.metodoSeleccionado}-${Date.now().toString().slice(-4)}`;

    const cta = this.getCuentaActiva(this.paradaParaCobro);
    if (cta && cta.estado === 'PRECARGADA') {
      cta.estado = 'PAGADA';
      this.counterState.syncEstadoCuentaActiva(cta.id_orden, 'PAGADA');
    }

    this.counterState.syncActualizarParadaRuta(this.paradaParaCobro.id_parada, this.paradaParaCobro);

    // Registrar en movimientos de caja como ingreso recaudado en ruta
    const nuevoMov = {
      id: Date.now(),
      tipo: 'INGRESO' as const,
      canal: (this.metodoSeleccionado === 'EFECTIVO' ? 'EFECTIVO' : (this.metodoSeleccionado === 'YAPE' ? 'YAPE' : (this.metodoSeleccionado === 'PLIN' ? 'PLIN' : 'POS'))) as 'EFECTIVO' | 'YAPE' | 'PLIN' | 'POS',
      motivo: `Cobro Movilidad: ${this.paradaParaCobro.paciente} (${this.paradaParaCobro.tutor})`,
      monto,
      hora: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      usuario: 'Movilidad (Chofer)',
      comprobante: this.paradaParaCobro.nro_operacion
    };
    this.counterState.movimientosCaja.unshift(nuevoMov);
    this.counterState.syncGuardarMovimientoCaja(nuevoMov);

    this.showModalCobro = false;
    this.onNotificar.emit(`Cobro de S/. ${monto.toFixed(2)} registrado por ${this.metodoSeleccionado}.`);
  }

  cambiarEstadoEntrega(p: ParadaHojaRuta, estado: ParadaHojaRuta['estado']): void {
    p.estado = estado;
    if (estado === 'ENTREGADO') {
      p.hora_real = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    this.counterState.syncActualizarParadaRuta(p.id_parada, { estado });
    this.menuOpcionesId = null;
    this.onNotificar.emit(`${p.paciente}: estado actualizado a ${this.getEstadoEntregaLabel(estado)}.`);
  }

  abrirWaze(direccion: string, distrito: string): void {
    const query = encodeURIComponent(`${direccion}, ${distrito}, Lima, Peru`);
    window.open(`https://www.google.com/maps/search/?api=1&query=${query}`, '_blank');
  }

  marcarEntregado(p: ParadaHojaRuta): void {
    p.estado = 'ENTREGADO';
    p.hora_real = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    this.counterState.syncActualizarParadaRuta(p.id_parada, { estado: 'ENTREGADO' });
    this.onNotificar.emit(`Entrega de ${p.paciente} completada en su domicilio.`);
  }

  verDetalleEntrega(p: ParadaHojaRuta): void {
    this.entregaDetalleVer = p;
    this.menuOpcionesId = null;
  }

  abrirEditarEntrega(p: ParadaHojaRuta): void {
    this.entregaEnEdicion = p;
    this.formEdicionEntrega = {
      servicio_origen: p.servicio_origen || '',
      direccion: p.direccion || '',
      distrito: p.distrito || '',
      hora_estimada: p.hora_estimada || '',
      monto_cobro: p.monto_cobro || 0,
      estado: p.estado
    };
    this.menuOpcionesId = null;
  }

  guardarEdicionEntrega(): void {
    if (!this.entregaEnEdicion) return;
    this.entregaEnEdicion.servicio_origen = this.formEdicionEntrega.servicio_origen;
    this.entregaEnEdicion.direccion = this.formEdicionEntrega.direccion;
    this.entregaEnEdicion.distrito = this.formEdicionEntrega.distrito;
    this.entregaEnEdicion.hora_estimada = this.formEdicionEntrega.hora_estimada;
    this.entregaEnEdicion.monto_cobro = Number(this.formEdicionEntrega.monto_cobro) || 0;
    this.entregaEnEdicion.estado = this.formEdicionEntrega.estado;
    this.counterState.syncActualizarParadaRuta(this.entregaEnEdicion.id_parada, this.entregaEnEdicion);
    this.onNotificar.emit(`Entrega de ${this.entregaEnEdicion.paciente} actualizada.`);
    this.entregaEnEdicion = null;
  }

  abrirEstadoEntrega(p: ParadaHojaRuta): void {
    this.entregaEstadoModal = p;
    this.menuOpcionesId = null;
  }

  eliminarEntrega(p: ParadaHojaRuta): void {
    this.menuOpcionesId = null;
    this.counterState.hojaRutaChofer = this.counterState.hojaRutaChofer.filter(item => item.id_parada !== p.id_parada);
    this.counterState.syncEliminarParadaRuta(p.id_parada);
    this.onNotificar.emit(`Entrega de ${p.paciente} eliminada.`);
  }
}
