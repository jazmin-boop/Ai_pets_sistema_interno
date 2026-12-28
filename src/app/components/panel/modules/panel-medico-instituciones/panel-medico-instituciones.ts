import { Component, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CounterStateService } from '../../../../services/counter-state.service';
import { InstitucionReferencia } from '../../../../models/counter-panel.models';

@Component({
  selector: 'app-panel-medico-instituciones',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './panel-medico-instituciones.html'
})
export class PanelMedicoInstitucionesComponent {
  @Output() onNotificar = new EventEmitter<string>();
  @Output() onDerivar = new EventEmitter<InstitucionReferencia>();

  searchQuery = '';
  filtroTipo = 'TODAS';
  filtroDistrito = 'TODOS';
  showMasFiltros = false;

  // Modal para agregar/editar institución
  showModalNuevaInstitucion = false;
  institucionForm: InstitucionReferencia = {
    id_institucion: 0,
    nombre: '',
    tipo: 'LABORATORIO',
    ruc: '',
    direccion: '',
    distrito: 'San Miguel',
    telefono: '',
    email: '',
    contacto: '',
    servicios_convenio: '',
    activo: true
  };

  constructor(public counterState: CounterStateService) {}

  get institucionesFiltradas(): InstitucionReferencia[] {
    const q = this.searchQuery.toLowerCase().trim();
    const tipo = this.filtroTipo;
    const dist = this.filtroDistrito;

    return this.counterState.institucionesReferencia.filter(inst => {
      const matchQ = !q || inst.nombre.toLowerCase().includes(q) || inst.ruc.includes(q) || inst.distrito.toLowerCase().includes(q) || inst.contacto.toLowerCase().includes(q);
      const matchTipo = tipo === 'TODAS' || inst.tipo === tipo;
      const matchDist = dist === 'TODOS' || inst.distrito.toLowerCase() === dist.toLowerCase();
      return matchQ && matchTipo && matchDist;
    });
  }

  limpiarFiltros(): void {
    this.searchQuery = '';
    this.filtroTipo = 'TODAS';
    this.filtroDistrito = 'TODOS';
    this.showMasFiltros = false;
  }

  refrescar(): void {
    this.showMasFiltros = false;
    this.onNotificar.emit('Listado de instituciones actualizado');
  }

  abrirModalNuevo(): void {
    this.institucionForm = {
      id_institucion: Date.now(),
      nombre: '',
      tipo: 'LABORATORIO',
      ruc: '',
      direccion: '',
      distrito: 'San Miguel',
      telefono: '',
      email: '',
      contacto: '',
      servicios_convenio: '',
      activo: true
    };
    this.showModalNuevaInstitucion = true;
  }

  guardarInstitucion(): void {
    if (!this.institucionForm.nombre.trim() || !this.institucionForm.telefono.trim()) {
      this.onNotificar.emit('Ingresa el nombre de la institución y el teléfono de contacto.');
      return;
    }

    const nuevaInst = { ...this.institucionForm };
    this.counterState.institucionesReferencia.unshift(nuevaInst);
    this.counterState.syncGuardarInstitucion(nuevaInst);
    this.showModalNuevaInstitucion = false;
    this.onNotificar.emit(`Institución aliada ${this.institucionForm.nombre} agregada a la red de derivación.`);
  }

  toggleActivo(inst: InstitucionReferencia): void {
    inst.activo = !inst.activo;
    this.counterState.syncActualizarInstitucion(inst);
    this.onNotificar.emit(`Estado de convenio con ${inst.nombre} actualizado a: ${inst.activo ? 'ACTIVO' : 'INACTIVO'}.`);
  }

  derivar(inst: InstitucionReferencia): void {
    this.onDerivar.emit(inst);
    this.onNotificar.emit(`Abriendo derivación clínica hacia ${inst.nombre}.`);
  }
}
