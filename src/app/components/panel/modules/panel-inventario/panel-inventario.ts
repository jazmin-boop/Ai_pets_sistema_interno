import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CounterStateService } from '../../../../services/counter-state.service';
import { ProveedorEmpresa, OrdenCompraItem } from '../../../../models/counter-panel.models';

@Component({
  selector: 'app-panel-inventario',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './panel-inventario.html'
})
export class PanelInventarioComponent {
  @Input() subTab: 'productos_proveedores' | 'productos_compras' = 'productos_proveedores';
  @Output() onNotificar = new EventEmitter<string>();

  // ==========================================
  // ESTADO: PROVEEDORES
  // ==========================================
  proveedorSearchQuery = '';
  proveedorCategoryFilter = 'TODOS';
  proveedorCategories = ['TODOS', 'FARMACIA', 'VACUNAS', 'ALIMENTOS', 'ANTIPARASITARIOS'];
  proveedorCurrentPage = 1;
  proveedorPageSize = 10;
  proveedorFilaMenuId: number | null = null;
  showProvFiltrosDropdown = false;
  showProvExportarDropdown = false;
  showProvOpcionesDropdown = false;
  proveedorDetalleVer: ProveedorEmpresa | null = null;

  showModalProveedor = false;
  isEditingProveedor = false;
  showDeleteProveedorModal = false;
  proveedorToDelete: ProveedorEmpresa | null = null;
  proveedorForm: ProveedorEmpresa = {
    id: 0,
    ruc: '',
    razonSocial: '',
    contacto: '',
    telefono: '',
    telefonoFijo: '',
    email: '',
    sitioWeb: '',
    direccion: '',
    cuentaBancaria: '',
    formaPago: '',
    observaciones: '',
    categoria: 'FARMACIA',
    activo: true
  };

  // ==========================================
  // ESTADO: ÓRDENES DE COMPRA
  // ==========================================
  comprasSearchQuery = '';
  comprasEstadoFilter = 'TODOS';
  comprasCurrentPage = 1;
  comprasPageSize = 6;

  showModalOrden = false;
  isEditingOrden = false;
  showDeleteOrdenModal = false;
  ordenToDelete: OrdenCompraItem | null = null;
  ordenForm: OrdenCompraItem = {
    id: 0,
    nroOrden: '',
    proveedor: '',
    fecha: '12/11/2026',
    cantItems: 1,
    total: 0,
    estado: 'PENDIENTE'
  };

  constructor(public counterState: CounterStateService) {}

  verProveedorDetalle(p: ProveedorEmpresa): void {
    this.proveedorFilaMenuId = null;
    this.proveedorDetalleVer = p;
  }

  exportarProveedores(formato: 'PDF' | 'EXCEL'): void {
    this.showProvExportarDropdown = false;
    if (formato === 'PDF') {
      window.print();
      this.onNotificar.emit('Vista de impresión / PDF lista');
      return;
    }
    const headers = ['Nombre Legal', 'RUC', 'Teléfono', 'Contacto', 'Email', 'Categoría'];
    const rows = this.proveedoresFiltrados.map(p => [
      p.razonSocial,
      p.ruc || '',
      p.telefono || p.telefonoFijo || '',
      p.contacto || '',
      p.email || '',
      p.categoria || ''
    ]);
    const csv = [headers, ...rows]
      .map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'proveedores.csv';
    a.click();
    URL.revokeObjectURL(url);
    this.onNotificar.emit('Proveedores exportados en Excel (CSV)');
  }

  // ---------------- PROVEEDORES GETTERS ----------------
  get totalProveedoresCount(): number {
    return this.counterState.proveedores.length;
  }

  get proveedoresFarmaciaCount(): number {
    return this.counterState.proveedores.filter(p => p.categoria.toUpperCase().includes('FARMACIA') || p.categoria.toUpperCase().includes('VACUNA')).length;
  }

  get proveedoresAlimentosCount(): number {
    return this.counterState.proveedores.filter(p => p.categoria.toUpperCase().includes('ALIMENTO')).length;
  }

  get proveedoresFiltrados(): ProveedorEmpresa[] {
    const q = this.proveedorSearchQuery.toLowerCase().trim();
    const cat = this.proveedorCategoryFilter;

    return this.counterState.proveedores.filter((p: ProveedorEmpresa) => {
      const matchQ = !q || p.razonSocial.toLowerCase().includes(q) || p.ruc.includes(q) || p.contacto.toLowerCase().includes(q);
      const matchCat = cat === 'TODOS' || p.categoria.toUpperCase().includes(cat);
      return matchQ && matchCat;
    });
  }

  get pagedProveedores(): ProveedorEmpresa[] {
    const start = (this.proveedorCurrentPage - 1) * this.proveedorPageSize;
    return this.proveedoresFiltrados.slice(start, start + this.proveedorPageSize);
  }

  get proveedorTotalPages(): number {
    return Math.ceil(this.proveedoresFiltrados.length / this.proveedorPageSize) || 1;
  }

  setProveedorPage(page: number): void {
    if (page >= 1 && page <= this.proveedorTotalPages) {
      this.proveedorCurrentPage = page;
    }
  }

  toggleProveedorFilaMenu(id: number, e: Event): void {
    e.stopPropagation();
    this.proveedorFilaMenuId = this.proveedorFilaMenuId === id ? null : id;
  }

  limpiarFiltrosProveedor(): void {
    this.proveedorSearchQuery = '';
    this.proveedorCategoryFilter = 'TODOS';
    this.proveedorCurrentPage = 1;
  }

  abrirModalNuevoProveedor(): void {
    this.isEditingProveedor = false;
    this.proveedorFilaMenuId = null;
    this.resetProveedorForm();
    this.showModalProveedor = true;
  }

  resetProveedorForm(): void {
    this.proveedorForm = {
      id: Date.now(),
      ruc: '',
      razonSocial: '',
      contacto: '',
      telefono: '',
      telefonoFijo: '',
      email: '',
      sitioWeb: '',
      direccion: '',
      cuentaBancaria: '',
      formaPago: '',
      observaciones: '',
      categoria: 'FARMACIA',
      activo: true
    };
  }

  abrirEditarProveedor(p: ProveedorEmpresa): void {
    this.isEditingProveedor = true;
    this.proveedorFilaMenuId = null;
    this.proveedorForm = {
      ...p,
      telefonoFijo: p.telefonoFijo || '',
      sitioWeb: p.sitioWeb || '',
      direccion: p.direccion || '',
      cuentaBancaria: p.cuentaBancaria || '',
      formaPago: p.formaPago || '',
      observaciones: p.observaciones || ''
    };
    this.showModalProveedor = true;
  }

  guardarProveedor(): void {
    if (!this.proveedorForm.razonSocial?.trim()) {
      this.onNotificar.emit('Ingresa el nombre del proveedor (Denominación Social)');
      return;
    }

    if (this.isEditingProveedor) {
      const idx = this.counterState.proveedores.findIndex(p => p.id === this.proveedorForm.id);
      if (idx !== -1) {
        this.counterState.proveedores[idx] = { ...this.proveedorForm };
        this.counterState.syncActualizarProveedor(this.counterState.proveedores[idx]);
        this.onNotificar.emit(`Proveedor "${this.proveedorForm.razonSocial}" actualizado correctamente.`);
      }
    } else {
      const nuevo = { ...this.proveedorForm };
      this.counterState.proveedores.unshift(nuevo);
      this.counterState.syncGuardarProveedor(nuevo);
      this.onNotificar.emit(`Nuevo proveedor "${this.proveedorForm.razonSocial}" registrado.`);
    }

    this.showModalProveedor = false;
  }

  confirmarEliminarProveedor(p: ProveedorEmpresa): void {
    this.proveedorToDelete = p;
    this.showDeleteProveedorModal = true;
  }

  eliminarProveedor(): void {
    if (this.proveedorToDelete) {
      const idEliminar = this.proveedorToDelete.id;
      this.counterState.proveedores = this.counterState.proveedores.filter(p => p.id !== idEliminar);
      this.counterState.syncEliminarProveedor(idEliminar);
      this.onNotificar.emit(`Proveedor "${this.proveedorToDelete.razonSocial}" eliminado.`);
      this.showDeleteProveedorModal = false;
      this.proveedorToDelete = null;
    }
  }

  // ---------------- ÓRDENES DE COMPRA GETTERS ----------------
  get totalOrdenesCount(): number {
    return this.counterState.ordenesCompra.length;
  }

  get ordenesRecibidasCount(): number {
    return this.counterState.ordenesCompra.filter(o => o.estado === 'RECIBIDO').length;
  }

  get ordenesPendientesCount(): number {
    return this.counterState.ordenesCompra.filter(o => o.estado !== 'RECIBIDO').length;
  }

  get totalComprasMonto(): number {
    return this.counterState.ordenesCompra.reduce((acc, o) => acc + o.total, 0);
  }

  get ordenesCompraFiltradas(): OrdenCompraItem[] {
    const q = this.comprasSearchQuery.toLowerCase().trim();
    const est = this.comprasEstadoFilter;

    return this.counterState.ordenesCompra.filter((o: OrdenCompraItem) => {
      const matchQ = !q || o.proveedor.toLowerCase().includes(q) || (o.nroOrden && o.nroOrden.toLowerCase().includes(q));
      const matchEst = est === 'TODOS' || o.estado === est;
      return matchQ && matchEst;
    });
  }

  get pagedOrdenesCompra(): OrdenCompraItem[] {
    const start = (this.comprasCurrentPage - 1) * this.comprasPageSize;
    return this.ordenesCompraFiltradas.slice(start, start + this.comprasPageSize);
  }

  get comprasTotalPages(): number {
    return Math.ceil(this.ordenesCompraFiltradas.length / this.comprasPageSize) || 1;
  }

  setComprasPage(page: number): void {
    if (page >= 1 && page <= this.comprasTotalPages) {
      this.comprasCurrentPage = page;
    }
  }

  abrirModalNuevaOrden(): void {
    this.isEditingOrden = false;
    this.ordenForm = {
      id: Date.now(),
      nroOrden: 'OC-2026-' + Math.floor(100 + Math.random() * 900),
      proveedor: this.counterState.proveedores[0]?.razonSocial || 'Distribuidora Veterinaria del Perú S.A.C.',
      fecha: '12/11/2026',
      cantItems: 5,
      total: 850.00,
      estado: 'PENDIENTE'
    };
    this.showModalOrden = true;
  }

  guardarOrden(): void {
    if (!this.ordenForm.nroOrden || !this.ordenForm.proveedor) {
      this.onNotificar.emit('Ingresa código de orden y proveedor');
      return;
    }

    if (this.isEditingOrden) {
      const idx = this.counterState.ordenesCompra.findIndex(o => o.id === this.ordenForm.id);
      if (idx !== -1) {
        this.counterState.ordenesCompra[idx] = { ...this.ordenForm };
        this.counterState.syncActualizarOrdenCompra(this.counterState.ordenesCompra[idx]);
        this.onNotificar.emit(`Orden ${this.ordenForm.nroOrden} actualizada.`);
      }
    } else {
      const nueva = { ...this.ordenForm };
      this.counterState.ordenesCompra.unshift(nueva);
      this.counterState.syncGuardarOrdenCompra(nueva);
      this.onNotificar.emit(`Orden de Compra ${this.ordenForm.nroOrden} generada por S/ ${this.ordenForm.total.toFixed(2)}.`);
    }

    this.showModalOrden = false;
  }

  confirmarEliminarOrden(o: OrdenCompraItem): void {
    this.ordenToDelete = o;
    this.showDeleteOrdenModal = true;
  }

  eliminarOrden(): void {
    if (this.ordenToDelete) {
      const idEliminar = this.ordenToDelete.id;
      this.counterState.ordenesCompra = this.counterState.ordenesCompra.filter(o => o.id !== idEliminar);
      this.counterState.syncEliminarOrdenCompra(idEliminar);
      this.onNotificar.emit(`Orden ${this.ordenToDelete.nroOrden} eliminada.`);
      this.showDeleteOrdenModal = false;
      this.ordenToDelete = null;
    }
  }

  cambiarEstadoOrden(o: OrdenCompraItem): void {
    o.estado = o.estado === 'RECIBIDO' ? 'PENDIENTE' : 'RECIBIDO';
    this.counterState.syncActualizarOrdenCompra(o);
    this.onNotificar.emit(`Estado de Orden ${o.nroOrden} cambiado a ${o.estado}`);
  }
}
