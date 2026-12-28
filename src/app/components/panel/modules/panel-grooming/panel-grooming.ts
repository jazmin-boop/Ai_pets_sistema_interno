import { Component, Input, Output, EventEmitter, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CounterStateService } from '../../../../services/counter-state.service';
import { ServiciosAdminService } from '../../../../services/servicios/servicios-admin.service';
import { FichaGrooming, IncidenciaGrooming, CuentaActivaCobro } from '../../../../models/counter-panel.models';
import { ServicioVeterinario } from '../../../../models/servicio.model';

@Component({
  selector: 'app-panel-grooming',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './panel-grooming.html'
})
export class PanelGroomingComponent implements OnInit {
  @Input() subTab: 'grooming_cola' | 'grooming_incidencias' | 'grooming_servicios' = 'grooming_cola';
  @Output() onNotificar = new EventEmitter<string>();

  // Filtros
  estadoFiltro: 'TODOS' | 'EN_ESPERA' | 'EN_PROCESO' | 'LISTO_ENTREGA' | 'ENTREGADO' = 'TODOS';
  searchQuery = '';

  // Modales
  showModalIncidencia = false;
  fichaSeleccionada: FichaGrooming | null = null;
  nuevaIncidenciaTexto = '';

  showModalImputarCaja = false;
  fichaImputar: FichaGrooming | null = null;
  adicionalConcepto = 'DESLANADO INTENSIVO ADICIONAL';
  adicionalPrecio = 25.00;
  adicionalCantidad = 1;

  // Catálogo de servicios de grooming
  serviciosGrooming: ServicioVeterinario[] = [];

  constructor(
    public counterState: CounterStateService,
    private serviciosService: ServiciosAdminService
  ) {}

  ngOnInit(): void {
    this.serviciosService.servicios$.subscribe(servs => {
      this.serviciosGrooming = servs.filter(s => s.categoria.toUpperCase() === 'GROOMING');
    });
    this.serviciosService.cargarServicios().then(servs => {
      this.serviciosGrooming = servs.filter(s => s.categoria.toUpperCase() === 'GROOMING');
    });
  }

  // Getters KPIs
  get totalGroomingHoy(): number {
    return this.counterState.fichasGrooming.length;
  }

  get enProcesoCount(): number {
    return this.counterState.fichasGrooming.filter(f => f.estado === 'EN_PROCESO').length;
  }

  get enEsperaCount(): number {
    return this.counterState.fichasGrooming.filter(f => f.estado === 'EN_ESPERA').length;
  }

  get listosEntregaCount(): number {
    return this.counterState.fichasGrooming.filter(f => f.estado === 'LISTO_ENTREGA').length;
  }

  get fichasFiltradas(): FichaGrooming[] {
    const q = this.searchQuery.toLowerCase().trim();
    const est = this.estadoFiltro;

    return this.counterState.fichasGrooming.filter(f => {
      const matchQ = !q || f.paciente.toLowerCase().includes(q) || f.raza.toLowerCase().includes(q) || f.tutor.toLowerCase().includes(q);
      const matchEst = est === 'TODOS' || f.estado === est;
      return matchQ && matchEst;
    });
  }

  // Workflow Ficha Grooming
  iniciarAtencion(f: FichaGrooming): void {
    f.estado = 'EN_PROCESO';
    f.hora_inicio = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    this.counterState.syncActualizarFichaGrooming(f.id_ficha, { estado: f.estado });
    this.onNotificar.emit(`▶ ${f.paciente} ingresó a Tina/Mesa de Corte a las ${f.hora_inicio}.`);
  }

  marcarListo(f: FichaGrooming): void {
    f.estado = 'LISTO_ENTREGA';
    f.hora_fin = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    this.counterState.syncActualizarFichaGrooming(f.id_ficha, { estado: f.estado });
    this.onNotificar.emit(`¡${f.paciente} está LISTO para entrega y perfumado! (${f.hora_fin}) Notificando a Counter y tutor.`);
  }

  marcarEntregado(f: FichaGrooming): void {
    f.estado = 'ENTREGADO';
    this.counterState.syncActualizarFichaGrooming(f.id_ficha, { estado: f.estado });
    this.onNotificar.emit(`${f.paciente} entregado exitosamente al tutor ${f.tutor}.`);
  }

  // Incidencias (incidencia_grooming)
  abrirModalIncidencia(f: FichaGrooming): void {
    this.fichaSeleccionada = f;
    this.nuevaIncidenciaTexto = '';
    this.showModalIncidencia = true;
  }

  guardarIncidencia(): void {
    if (!this.fichaSeleccionada || !this.nuevaIncidenciaTexto.trim()) {
      this.onNotificar.emit('Ingresa la descripción de la novedad o incidencia.');
      return;
    }

    const nueva: IncidenciaGrooming = {
      id_incidencia: Date.now(),
      id_ficha: this.fichaSeleccionada.id_ficha,
      paciente: this.fichaSeleccionada.paciente,
      id_usuario: 4,
      groomerNombre: 'Carlos Ramos (Groomer)',
      descripcion: this.nuevaIncidenciaTexto.trim(),
      fecha: '12/11/2026 ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    this.counterState.incidenciasGrooming.unshift(nueva);
    this.counterState.syncGuardarIncidenciaGrooming(nueva);
    this.onNotificar.emit(`Incidencia clínica registrada para ${nueva.paciente}: "${nueva.descripcion}".`);
    this.showModalIncidencia = false;
    this.nuevaIncidenciaTexto = '';
  }

  // Imputación de adicionales a Caja POS (orden_cobro_detalle)
  abrirModalImputarCaja(f: FichaGrooming): void {
    this.fichaImputar = f;
    this.adicionalConcepto = 'DESLANADO INTENSIVO ADICIONAL';
    this.adicionalPrecio = 25.00;
    this.adicionalCantidad = 1;
    this.showModalImputarCaja = true;
  }

  guardarImputacionCaja(): void {
    if (!this.fichaImputar) return;

    // Buscar si ya existe una cuenta activa para este paciente o crear una nueva
    const existing = this.counterState.cuentasActivas.find(c => c.paciente.toLowerCase() === this.fichaImputar!.paciente.toLowerCase());
    const totalExtra = this.adicionalPrecio * this.adicionalCantidad;

    if (existing) {
      existing.detalles.push({
        item: `[Grooming] ${this.adicionalConcepto}`,
        tipo: 'servicio',
        precio: this.adicionalPrecio,
        cantidad: this.adicionalCantidad
      });
      existing.total += totalExtra;
      this.counterState.syncActualizarOrdenCobroDetalles(existing);
      this.onNotificar.emit(`Se imputó "${this.adicionalConcepto}" (+S/ ${totalExtra.toFixed(2)}) a la Cuenta Activa #${existing.id_orden} de ${existing.paciente}.`);
    } else {
      const nuevaCuenta: CuentaActivaCobro = {
        id_orden: Math.floor(8100 + Math.random() * 800),
        paciente: this.fichaImputar.paciente,
        tutor: this.fichaImputar.tutor,
        dni: '42918374',
        origen: 'Estética / Grooming',
        estado: 'PRECARGADA',
        total: totalExtra + 45.00, // servicio base + adicional
        creadoEn: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        detalles: [
          { item: this.fichaImputar.especificacion_corte, tipo: 'servicio', precio: 45.00, cantidad: 1 },
          { item: `[Adicional Groomer] ${this.adicionalConcepto}`, tipo: 'servicio', precio: this.adicionalPrecio, cantidad: this.adicionalCantidad }
        ]
      };
      this.counterState.cuentasActivas.unshift(nuevaCuenta);
      this.counterState.syncGuardarCuentaActiva(nuevaCuenta);
      this.onNotificar.emit(`Nueva Cuenta Activa #${nuevaCuenta.id_orden} precargada para Counter por S/ ${nuevaCuenta.total.toFixed(2)}.`);
    }

    this.showModalImputarCaja = false;
  }
}
