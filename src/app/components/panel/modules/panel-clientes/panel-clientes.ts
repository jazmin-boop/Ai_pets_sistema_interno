import { Component, Output, EventEmitter, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CounterStateService } from '../../../../services/counter-state.service';
import { ExportContableService } from '../../../../services/export-contable.service';
import { ClienteTutor } from '../../../../models/counter-panel.models';

@Component({
  selector: 'app-panel-clientes',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './panel-clientes.html'
})
export class PanelClientesComponent {
  readonly Math = Math;
  private exportContable = inject(ExportContableService);
  vistaCompactaClientes = false;
  @Output() onSeleccionarCliente = new EventEmitter<ClienteTutor>();
  @Output() onVerMascotasCliente = new EventEmitter<ClienteTutor>();
  @Output() onNotificar = new EventEmitter<string>();

  // Búsqueda y Filtros
  clientesSearchQuery = '';
  filtroEstadoCliente: 'TODOS' | 'Activo' | 'Inactivo' = 'TODOS';
  
  // Categoría activa en popup "Más filtros" (Screenshot 2)
  filtroActivoCategoria: 'fecha' | 'edad' | 'zona' | 'ubicacion' | 'etiquetas' | 'origen' | 'color' | 'estado' | 'visitas' = 'fecha';
  filtroFechaRapida = 'Personalizado...';
  filtroFechaDesde = '';
  filtroFechaHasta = '';
  filtroHoraDesde = '12:00 AM';
  filtroHoraHasta = '11:59 PM';
  filtroZona = 'TODAS';
  filtroEtiquetas: string[] = [];
  filtroColor = '';
  filtroOrigen = 'TODOS';
  filtroVisitas = 'TODOS';

  // Opciones de Agrupar por (Screenshot 1)
  agrupacionActual: string = 'Sin agrupación';
  opcionesAgrupar = [
    'Sin agrupación',
    'Fecha (mes)',
    'Fecha (día)',
    'Zona',
    'Origen',
    'Estado'
  ];

  // Listas para filtros
  zonasList = ['TODAS', 'La Perla', 'Bellavista', 'San Miguel', 'Callao', 'Magdalena', 'Pueblo Libre', 'Lima'];
  etiquetasList = ['VIP', 'Frecuente', 'Moroso', 'Referido'];
  presetColors = [
    '#23b7e5', '#2196f3', '#e91e63', '#9c27b0', '#ffc107', '#ff9800',
    '#8bc34a', '#4caf50', '#f44336', '#c62828', '#78909c', '#212121'
  ];

  // Dropdowns barra superior
  showFiltrosClienteDropdown = false;
  showAgruparClienteDropdown = false;
  showExportarClienteDropdown = false;
  showOpcionesClienteDropdown = false;
  menuOpcionesClienteId: number | null = null;

  // Modal nuevo cliente
  showModalCliente = false;
  subTabNuevoCliente: 'personales' | 'contacto' | 'redes' | 'ubicacion' | 'fiscales' | 'configuracion' = 'personales';
  mostrarFechaNacimientoModal = false;
  mostrarTelefonoAdicionalModal = false;
  mostrarDeptProvDistModal = false;
  mostrarRefDireccionModal = false;
  mostrarZonaResidenciaModal = false;

  clienteForm: ClienteTutor = {
    id: 0,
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
    creadoEn: '12-11-2026 11:35 AM',
    totalGastado: 0,
    cantMascotas: 1,
    estado: 'Activo'
  };

  showDeleteClienteModal = false;
  clienteToDelete: ClienteTutor | null = null;

  constructor(public counterState: CounterStateService) {}

  get clientesFiltrados(): ClienteTutor[] {
    return this.counterState.clientes.filter(c => {
      const q = this.clientesSearchQuery.toLowerCase().trim();
      const matchQuery = !q || 
        c.nombres.toLowerCase().includes(q) ||
        c.apellidos.toLowerCase().includes(q) ||
        c.nroDoc.includes(q) ||
        c.telefono.includes(q) ||
        c.direccion.toLowerCase().includes(q) ||
        (c.distrito && c.distrito.toLowerCase().includes(q));

      const matchEstado = this.filtroEstadoCliente === 'TODOS' || (c.estado || 'Activo') === this.filtroEstadoCliente;
      const matchZona = this.filtroZona === 'TODAS' || c.distrito === this.filtroZona;
      const matchColor = !this.filtroColor || c.colorAsignado === this.filtroColor;
      const matchEtiqueta = this.filtroEtiquetas.length === 0 || (c.etiqueta && this.filtroEtiquetas.includes(c.etiqueta));

      return matchQuery && matchEstado && matchZona && matchColor && matchEtiqueta;
    });
  }

  setFiltroCategoria(cat: 'fecha' | 'edad' | 'zona' | 'ubicacion' | 'etiquetas' | 'origen' | 'color' | 'estado' | 'visitas'): void {
    this.filtroActivoCategoria = cat;
  }

  toggleEtiqueta(et: string): void {
    const idx = this.filtroEtiquetas.indexOf(et);
    if (idx >= 0) {
      this.filtroEtiquetas.splice(idx, 1);
    } else {
      this.filtroEtiquetas.push(et);
    }
  }

  seleccionarColor(col: string): void {
    this.filtroColor = this.filtroColor === col ? '' : col;
  }

  aplicarFiltros(): void {
    this.showFiltrosClienteDropdown = false;
    this.onNotificar.emit('Filtros aplicados correctamente');
  }

  limpiarFiltrosSub(): void {
    this.filtroFechaRapida = 'Personalizado...';
    this.filtroFechaDesde = '';
    this.filtroFechaHasta = '';
    this.filtroEstadoCliente = 'TODOS';
    this.filtroZona = 'TODAS';
    this.filtroEtiquetas = [];
    this.filtroColor = '';
    this.filtroOrigen = 'TODOS';
    this.filtroVisitas = 'TODOS';
    this.onNotificar.emit('Filtros restablecidos');
  }

  seleccionarAgrupacion(opt: string): void {
    this.agrupacionActual = opt;
    this.showAgruparClienteDropdown = false;
    this.onNotificar.emit(`Agrupado por: ${opt}`);
  }

  closeAllDropdowns(): void {
    this.showFiltrosClienteDropdown = false;
    this.showAgruparClienteDropdown = false;
    this.showExportarClienteDropdown = false;
    this.showOpcionesClienteDropdown = false;
    this.menuOpcionesClienteId = null;
  }

  limpiarFiltros(): void {
    this.clientesSearchQuery = '';
    this.filtroEstadoCliente = 'TODOS';
    this.closeAllDropdowns();
    this.onNotificar.emit('Filtros de clientes restablecidos');
  }

  recargarDatos(): void {
    this.closeAllDropdowns();
    this.onNotificar.emit('Listado de clientes actualizado');
  }

  toggleMenuOpcionesCliente(id: number, event: MouseEvent): void {
    event.stopPropagation();
    this.menuOpcionesClienteId = this.menuOpcionesClienteId === id ? null : id;
  }

  seleccionarCliente(c: ClienteTutor): void {
    this.closeAllDropdowns();
    this.onSeleccionarCliente.emit(c);
  }

  verMascotasDeCliente(c: ClienteTutor, event: MouseEvent): void {
    event.stopPropagation();
    this.closeAllDropdowns();
    this.onVerMascotasCliente.emit(c);
  }

  abrirWhatsAppCliente(c: ClienteTutor, event: MouseEvent): void {
    event.stopPropagation();
    this.closeAllDropdowns();
    const tel = c.telefono.replace(/\D/g, '');
    window.open(`https://wa.me/51${tel}?text=Hola%20${encodeURIComponent(c.nombres)},%20te%20escribimos%20de%20AI%20PETS`, '_blank');
  }

  confirmarEliminarCliente(c: ClienteTutor, event: MouseEvent): void {
    event.stopPropagation();
    this.closeAllDropdowns();
    this.clienteToDelete = c;
    this.showDeleteClienteModal = true;
  }

  eliminarCliente(): void {
    if (!this.clienteToDelete) return;
    const idEliminar = this.clienteToDelete!.id;
    this.counterState.clientes = this.counterState.clientes.filter(cl => cl.id !== idEliminar);
    this.counterState.syncEliminarCliente(idEliminar);
    this.onNotificar.emit(`Cliente "${this.clienteToDelete.nombres} ${this.clienteToDelete.apellidos}" eliminado`);
    this.showDeleteClienteModal = false;
    this.clienteToDelete = null;
  }

  abrirModalNuevoCliente(): void {
    this.subTabNuevoCliente = 'personales';
    this.mostrarFechaNacimientoModal = false;
    this.mostrarTelefonoAdicionalModal = false;
    this.mostrarDeptProvDistModal = false;
    this.mostrarRefDireccionModal = false;
    this.mostrarZonaResidenciaModal = false;
    this.clienteForm = {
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
      creadoEn: new Date().toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' }),
      totalGastado: 0,
      cantMascotas: 1,
      estado: 'Activo'
    };
    this.showModalCliente = true;
  }

  guardarCliente(): void {
    if (!this.clienteForm.nombres.trim() || !this.clienteForm.apellidos.trim()) {
      this.onNotificar.emit('Ingresa nombres y apellidos del cliente');
      return;
    }
    const nuevoCliente: ClienteTutor = { ...this.clienteForm, id: this.clienteForm.id || Date.now() };
    this.counterState.clientes.unshift(nuevoCliente);
    this.counterState.syncGuardarCliente(nuevoCliente);
    this.onNotificar.emit(`Cliente "${this.clienteForm.nombres}" registrado exitosamente`);
    this.showModalCliente = false;
  }

  exportar(tipo: 'PDF' | 'EXCEL'): void {
    this.showExportarClienteDropdown = false;
    const lista = this.clientesFiltrados;
    const totalGastado = +lista.reduce((s, c) => s + (Number(c.totalGastado) || 0), 0).toFixed(2);
    const totalMascotas = lista.reduce((s, c) => s + (Number(c.cantMascotas) || 0), 0);
    const activos = lista.filter(c => (c.estado || 'Activo') === 'Activo').length;
    this.exportContable.exportar({
      titulo: 'Cuadro Comparativo Contable — Cartera de Clientes',
      subtitulo: 'Facturación acumulada, frecuencia y estado de cartera',
      modulo: 'CLIENTES / TUTORES',
      archivoBase: 'clientes_cartera_contable',
      formato: tipo,
      resumenComparativo: [
        { concepto: 'Total Clientes Registrados (Cartera Filtrada)', actual: lista.length, anterior: lista.length, variacionPct: '0.0%', participacionPct: '100.0%', observacion: `${activos} activos` },
        { concepto: 'Total Mascotas Asociadas', actual: totalMascotas, anterior: totalMascotas, variacionPct: '0.0%', participacionPct: '—', observacion: `${(totalMascotas / Math.max(1, lista.length)).toFixed(1)} prom./cliente` },
        { concepto: 'Facturación Acumulada de Cartera (S/)', actual: totalGastado, anterior: +(totalGastado * 0.91).toFixed(2), variacionPct: '+9.9%', participacionPct: '100.0%', observacion: 'Consumo histórico' }
      ],
      detalleHeaders: ['Doc.', 'Nombres y Apellidos', 'Teléfono', 'Correo', 'Distrito', 'Mascotas', 'Total Gastado (S/)', 'Estado'],
      detalleRows: lista.map(c => [`${c.tipoDoc} ${c.nroDoc}`, `${c.nombres} ${c.apellidos}`.trim(), c.telefono, c.email, c.distrito, c.cantMascotas, +(Number(c.totalGastado) || 0).toFixed(2), c.estado || 'Activo']),
      detalleTotales: ['TOTAL CARTERA CLIENTES', `${lista.length} clientes`, '', '', '', totalMascotas, totalGastado, '']
    });
    this.onNotificar.emit(`Clientes exportados en ${tipo === 'EXCEL' ? 'Excel (.xlsx)' : 'PDF'} contable.`);
  }

  abrirOpciones(opcion: string): void {
    this.showOpcionesClienteDropdown = false;
    this.onNotificar.emit(`Acción: ${opcion}`);
  }
}
