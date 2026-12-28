import { Component, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CounterStateService } from '../../../../services/counter-state.service';
import { MascotaRegistro, ClienteTutor } from '../../../../models/counter-panel.models';

@Component({
  selector: 'app-panel-medico-pacientes',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './panel-medico-pacientes.html'
})
export class PanelMedicoPacientesComponent {
  @Output() onIniciarAtencion = new EventEmitter<MascotaRegistro>();
  @Output() onVerHCE = new EventEmitter<MascotaRegistro>();
  @Output() onNotificar = new EventEmitter<string>();

  searchQuery = '';
  filtroEspecie = 'TODAS';
  currentPage = 1;
  pageSize = 6;

  // Modal Agregar Nuevo Paciente (Mascota + Tutor, idéntico a counter)
  showModalNuevoPaciente = false;
  pacienteForm: MascotaRegistro = {
    id: 0,
    nombre: '',
    especie: 'Perro',
    raza: '',
    sexo: 'M',
    edadAprox: '2 años',
    pesoKg: 10.0,
    color: '',
    esterilizado: false,
    microchip: '',
    tutorNombre: '',
    tutorDni: '',
    tutorTelefono: '',
    direccion: 'Sede La Perla',
    distrito: 'La Perla',
    ultimaVisita: '12/11/2026',
    estado: 'ACTIVA',
    alergias: 'Ninguna'
  };

  constructor(public counterState: CounterStateService) {}

  getNumeroHistoria(m: any): string {
    if (!m) return 'HC-000';
    if (m.nroHistoria) {
      return m.nroHistoria.startsWith('HC') ? m.nroHistoria : `HC-${m.nroHistoria}`;
    }
    return `HC-${m.id}`;
  }

  get pacientesFiltrados(): MascotaRegistro[] {
    const q = this.searchQuery.toLowerCase().trim();
    const esp = this.filtroEspecie;

    return this.counterState.mascotas.filter(m => {
      const matchQ = !q || m.nombre.toLowerCase().includes(q) || m.raza.toLowerCase().includes(q) || m.tutorNombre.toLowerCase().includes(q) || m.tutorDni.includes(q);
      const matchEsp = esp === 'TODAS' || m.especie.toUpperCase() === esp.toUpperCase();
      return matchQ && matchEsp;
    });
  }

  get pagedPacientes(): MascotaRegistro[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.pacientesFiltrados.slice(start, start + this.pageSize);
  }

  get totalPages(): number {
    return Math.ceil(this.pacientesFiltrados.length / this.pageSize) || 1;
  }

  setPage(p: number): void {
    if (p >= 1 && p <= this.totalPages) {
      this.currentPage = p;
    }
  }

  abrirModalNuevo(): void {
    this.pacienteForm = {
      id: Date.now(),
      nombre: '',
      especie: 'Perro',
      raza: '',
      sexo: 'M',
      edadAprox: '2 años',
      pesoKg: 8.5,
      color: '',
      esterilizado: false,
      microchip: '',
      tutorNombre: '',
      tutorDni: '',
      tutorTelefono: '',
      direccion: 'Av. José Gálvez 1284',
      distrito: 'La Perla',
      ultimaVisita: '12/11/2026',
      estado: 'ACTIVA',
      alergias: 'Ninguna'
    };
    this.showModalNuevoPaciente = true;
  }

  guardarPaciente(): void {
    if (!this.pacienteForm.nombre.trim() || !this.pacienteForm.tutorNombre.trim()) {
      this.onNotificar.emit('Ingresa el nombre de la mascota y del tutor responsable.');
      return;
    }

    const nuevaMascota = { ...this.pacienteForm };
    this.counterState.mascotas.unshift(nuevaMascota);
    this.counterState.syncGuardarMascota(nuevaMascota);

    // Si el tutor no está en la lista de clientes, agregarlo
    const existeCliente = this.counterState.clientes.find(c => c.nroDoc === nuevaMascota.tutorDni);
    if (!existeCliente && nuevaMascota.tutorDni) {
      const nuevoCliente: ClienteTutor = {
        id: Date.now(),
        tipoDoc: 'DNI',
        nroDoc: nuevaMascota.tutorDni,
        nombres: nuevaMascota.tutorNombre.split(' ')[0] || nuevaMascota.tutorNombre,
        apellidos: nuevaMascota.tutorNombre.split(' ').slice(1).join(' ') || '',
        telefono: nuevaMascota.tutorTelefono,
        email: `${nuevaMascota.tutorNombre.toLowerCase().replace(/\s+/g, '')}@gmail.com`,
        direccion: nuevaMascota.direccion,
        distrito: nuevaMascota.distrito,
        cantMascotas: 1,
        totalGastado: 0,
        creadoEn: '12/11/2026'
      };
      this.counterState.clientes.unshift(nuevoCliente);
      this.counterState.syncGuardarCliente(nuevoCliente);
    }

    this.showModalNuevoPaciente = false;
    this.onNotificar.emit(`Paciente ${nuevaMascota.nombre} registrado con éxito en la base de datos.`);
  }

  atenderPaciente(m: MascotaRegistro): void {
    this.onIniciarAtencion.emit(m);
  }

  verHCE(m: MascotaRegistro): void {
    this.onVerHCE.emit(m);
  }
}
