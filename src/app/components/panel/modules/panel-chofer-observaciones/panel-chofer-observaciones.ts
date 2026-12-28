import { Component, Input, Output, EventEmitter, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CounterStateService } from '../../../../services/counter-state.service';
import { CalificacionViajeInDrive, MascotaRegistro, ClienteTutor } from '../../../../models/counter-panel.models';

@Component({
  selector: 'app-panel-chofer-observaciones',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './panel-chofer-observaciones.html'
})
export class PanelChoferObservacionesComponent {
  @Input() subTab: 'calificacion_indrive' | 'ficha_mascota' | 'directorio' | 'observaciones_chofer' = 'calificacion_indrive';
  @Output() onNotificar = new EventEmitter<string>();

  searchQuery = '';
  filtroEstrellas = 'TODAS';
  filtroCategoriaObs = 'TODAS';
  filtroSeveridadObs = 'TODAS';
  showFiltrosDropdown = false;
  showExportarDropdown = false;
  showOpcionesDropdown = false;
  menuOpcionesId: number | null = null;

  // Formulario de Calificación inDrive (Nuevo o Editar)
  showModalCalificar = false;
  modoEdicionCalificacion = false;
  calificacionDetalle: CalificacionViajeInDrive | null = null;
  registroObservacionActivo: CalificacionViajeInDrive | null = null;
  showModalObservacionesRegistro = false;
  editarObservacionHabilitado = false;
  calificacionForm: CalificacionViajeInDrive = {
    id_calificacion: 0,
    id_parada: 0,
    paciente: 'Balto',
    tutor: 'Carmen Rosa Zevallos',
    estrellas_mascota: 5,
    comportamiento_mascota: 'Tranquilo y dócil',
    uso_transportador: false,
    estrellas_cliente: 5,
    puntualidad_cliente: 'Puntual en puerta',
    comentarios_chofer: '',
    fecha: '12/11/2026',
    chofer: 'Jorge Huamán'
  };

  // Mascota seleccionada para ficha de movilidad
  mascotaDetalle: MascotaRegistro | null = null;

  // Observaciones de ruta / traslado del chofer
  observacionesChofer: {
    id: number;
    paciente: string;
    tutor: string;
    categoria: 'Conducta en cabina' | 'Dirección / Acceso' | 'Novedad en entrega' | 'Transportador / Seguridad';
    severidad: 'LEVE' | 'MODERADA' | 'ALTA';
    descripcion: string;
    fecha: string;
    chofer: string;
  }[] = [
    {
      id: 1,
      paciente: 'Balto',
      tutor: 'Carmen Rosa Zevallos',
      categoria: 'Conducta en cabina',
      severidad: 'LEVE',
      descripcion: 'Subió tranquilo con pechera, sin mareos durante el traslado.',
      fecha: '12/11/2026 08:35 AM',
      chofer: 'Jorge Huamán'
    },
    {
      id: 2,
      paciente: 'Kira',
      tutor: 'Andrea Silva Ríos',
      categoria: 'Transportador / Seguridad',
      severidad: 'MODERADA',
      descripcion: 'Se recomienda usar kennel mediano; lloró los primeros 5 minutos al arrancar.',
      fecha: '12/11/2026 09:20 AM',
      chofer: 'Jorge Huamán'
    }
  ];
  showModalNuevaObservacion = false;
  observacionForm = {
    paciente: '',
    tutor: '',
    categoria: 'Conducta en cabina' as 'Conducta en cabina' | 'Dirección / Acceso' | 'Novedad en entrega' | 'Transportador / Seguridad',
    severidad: 'LEVE' as 'LEVE' | 'MODERADA' | 'ALTA',
    descripcion: ''
  };

  constructor(public counterState: CounterStateService) {}

  get calificaciones(): CalificacionViajeInDrive[] {
    const q = this.searchQuery.toLowerCase().trim();
    return this.counterState.calificacionesInDrive.filter(c => {
      const matchQ =
        !q ||
        c.paciente.toLowerCase().includes(q) ||
        c.tutor.toLowerCase().includes(q) ||
        c.fecha.toLowerCase().includes(q) ||
        c.comentarios_chofer.toLowerCase().includes(q);
      const matchEstrellas =
        this.filtroEstrellas === 'TODAS' ||
        (this.filtroEstrellas === '5' && c.estrellas_mascota === 5 && c.estrellas_cliente === 5) ||
        (this.filtroEstrellas === 'MENOR_5' && (c.estrellas_mascota < 5 || c.estrellas_cliente < 5));
      return matchQ && matchEstrellas;
    });
  }

  get promedioMascotas(): string {
    const list = this.counterState.calificacionesInDrive;
    if (list.length === 0) return '5.0';
    const total = list.reduce((acc, c) => acc + c.estrellas_mascota, 0);
    return (total / list.length).toFixed(1);
  }

  get promedioClientes(): string {
    const list = this.counterState.calificacionesInDrive;
    if (list.length === 0) return '5.0';
    const total = list.reduce((acc, c) => acc + c.estrellas_cliente, 0);
    return (total / list.length).toFixed(1);
  }

  get mascotasFiltradas(): MascotaRegistro[] {
    const q = this.searchQuery.toLowerCase().trim();
    if (!q) return this.counterState.mascotas;
    return this.counterState.mascotas.filter(m => 
      m.nombre.toLowerCase().includes(q) || 
      m.tutorNombre.toLowerCase().includes(q) ||
      m.raza.toLowerCase().includes(q)
    );
  }

  get clientesFiltrados(): ClienteTutor[] {
    const q = this.searchQuery.toLowerCase().trim();
    if (!q) return this.counterState.clientes;
    return this.counterState.clientes.filter(c => 
      c.nombres.toLowerCase().includes(q) || 
      c.apellidos.toLowerCase().includes(q) ||
      c.telefono.includes(q)
    );
  }

  abrirModalCalificar(pacienteNombre?: string, tutorNombre?: string): void {
    this.modoEdicionCalificacion = false;
    this.calificacionForm = {
      id_calificacion: Date.now(),
      id_parada: 0,
      paciente: pacienteNombre || 'Thor',
      tutor: tutorNombre || 'Rosa María Castañeda',
      estrellas_mascota: 5,
      comportamiento_mascota: 'Tranquilo y dócil',
      uso_transportador: true,
      estrellas_cliente: 5,
      puntualidad_cliente: 'Puntual en puerta',
      comentarios_chofer: '',
      fecha: new Date().toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' }) + ' ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      chofer: 'Jorge Huamán'
    };
    this.showModalCalificar = true;
  }

  abrirEditarCalificacion(c: CalificacionViajeInDrive): void {
    this.modoEdicionCalificacion = true;
    this.calificacionForm = { ...c };
    this.menuOpcionesId = null;
    this.showModalCalificar = true;
  }

  verCalificacion(c: CalificacionViajeInDrive): void {
    this.calificacionDetalle = c;
    this.menuOpcionesId = null;
  }

  eliminarCalificacion(c: CalificacionViajeInDrive): void {
    this.counterState.calificacionesInDrive = this.counterState.calificacionesInDrive.filter(
      x => x.id_calificacion !== c.id_calificacion
    );
    this.counterState.syncEliminarCalificacionViaje(c.id_calificacion);
    this.menuOpcionesId = null;
    this.onNotificar.emit(`Registro de ${c.paciente} (${c.tutor}) eliminado de la lista.`);
  }

  abrirObservacionesDeRegistro(c: CalificacionViajeInDrive): void {
    this.registroObservacionActivo = c;
    this.editarObservacionHabilitado = false;
    this.observacionForm = {
      paciente: c.paciente,
      tutor: c.tutor,
      categoria: 'Conducta en cabina',
      severidad: 'LEVE',
      descripcion: ''
    };
    this.menuOpcionesId = null;
    this.showModalObservacionesRegistro = true;
  }

  getCalificacionGeneral(c: CalificacionViajeInDrive): string {
    return (((c.estrellas_mascota || 0) + (c.estrellas_cliente || 0)) / 2).toFixed(1);
  }

  setCalificacionGeneral(n: number): void {
    this.calificacionForm.estrellas_mascota = n;
    this.calificacionForm.estrellas_cliente = n;
  }

  get observacionesDelRegistroActivo() {
    if (!this.registroObservacionActivo) return [];
    const pac = this.registroObservacionActivo.paciente.toLowerCase();
    return this.observacionesChofer.filter(o => o.paciente.toLowerCase() === pac);
  }

  toggleMenuOpciones(id: number, e: Event): void {
    e.stopPropagation();
    this.menuOpcionesId = this.menuOpcionesId === id ? null : id;
  }

  setEstrellasMascota(n: number): void {
    this.calificacionForm.estrellas_mascota = n;
  }

  setEstrellasCliente(n: number): void {
    this.calificacionForm.estrellas_cliente = n;
  }

  guardarCalificacion(): void {
    if (this.modoEdicionCalificacion) {
      const idx = this.counterState.calificacionesInDrive.findIndex(
        x => x.id_calificacion === this.calificacionForm.id_calificacion
      );
      if (idx >= 0) {
        this.counterState.calificacionesInDrive[idx] = { ...this.calificacionForm };
        this.counterState.syncActualizarCalificacionViaje(this.counterState.calificacionesInDrive[idx]);
      }
      this.showModalCalificar = false;
      this.onNotificar.emit(`Calificación actualizada para ${this.calificacionForm.paciente}.`);
      return;
    }
    const nueva = { ...this.calificacionForm };
    this.counterState.calificacionesInDrive.unshift(nueva);
    this.counterState.syncGuardarCalificacionViaje(nueva);
    this.showModalCalificar = false;
    this.onNotificar.emit(`Calificación guardada para ${this.calificacionForm.paciente} y su tutor.`);
  }

  verFichaMascota(m: MascotaRegistro): void {
    this.mascotaDetalle = m;
    this.subTab = 'ficha_mascota';
  }

  abrirMapa(direccion: string, distrito: string): void {
    const query = encodeURIComponent(`${direccion}, ${distrito}, Lima, Peru`);
    window.open(`https://www.google.com/maps/search/?api=1&query=${query}`, '_blank');
  }

  @HostListener('document:click')
  closeDropdowns(): void {
    this.showFiltrosDropdown = false;
    this.showExportarDropdown = false;
    this.showOpcionesDropdown = false;
    this.menuOpcionesId = null;
  }

  limpiarFiltrosObs(): void {
    this.searchQuery = '';
    this.filtroEstrellas = 'TODAS';
    this.filtroCategoriaObs = 'TODAS';
    this.filtroSeveridadObs = 'TODAS';
    this.showFiltrosDropdown = false;
  }

  exportarObs(tipo: 'PDF' | 'EXCEL'): void {
    this.showExportarDropdown = false;
    this.onNotificar.emit(`Exportando observaciones de ruta a ${tipo}...`);
  }

  get observacionesChoferFiltradas() {
    const q = this.searchQuery.toLowerCase().trim();
    return this.observacionesChofer.filter(o => {
      const matchQ =
        !q ||
        o.paciente.toLowerCase().includes(q) ||
        o.tutor.toLowerCase().includes(q) ||
        o.categoria.toLowerCase().includes(q) ||
        o.descripcion.toLowerCase().includes(q);
      const matchCat = this.filtroCategoriaObs === 'TODAS' || o.categoria === this.filtroCategoriaObs;
      const matchSev = this.filtroSeveridadObs === 'TODAS' || o.severidad === this.filtroSeveridadObs;
      return matchQ && matchCat && matchSev;
    });
  }

  abrirModalNuevaObservacion(): void {
    this.observacionForm = {
      paciente: this.counterState.mascotas[0]?.nombre || '',
      tutor: this.counterState.mascotas[0]?.tutorNombre || '',
      categoria: 'Conducta en cabina',
      severidad: 'LEVE',
      descripcion: ''
    };
    this.showModalNuevaObservacion = true;
  }

  onPacienteObservacionChange(nombre: string): void {
    const m = this.counterState.mascotas.find(x => x.nombre === nombre);
    if (m) {
      this.observacionForm.tutor = m.tutorNombre;
    }
  }

  guardarObservacionChofer(): void {
    if (!this.observacionForm.descripcion.trim()) {
      this.onNotificar.emit('Ingresa la descripción de la observación');
      return;
    }
    const ahora = new Date();
    const fecha = ahora.toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' }) +
      ' ' + ahora.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' });

    this.observacionesChofer.unshift({
      id: Date.now(),
      paciente: this.observacionForm.paciente || 'Sin especificar',
      tutor: this.observacionForm.tutor || 'Tutor',
      categoria: this.observacionForm.categoria,
      severidad: this.observacionForm.severidad,
      descripcion: this.observacionForm.descripcion.trim(),
      fecha,
      chofer: 'Jorge Huamán'
    });
    this.showModalNuevaObservacion = false;
    this.editarObservacionHabilitado = false;
    this.onNotificar.emit(`Observación registrada para ${this.observacionForm.paciente || 'el traslado'}`);
  }
}
