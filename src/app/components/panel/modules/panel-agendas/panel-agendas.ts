import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CounterStateService } from '../../../../services/counter-state.service';
import { CitaAgendaCounter } from '../../../../models/counter-panel.models';

@Component({
  selector: 'app-panel-agendas',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './panel-agendas.html'
})
export class PanelAgendasComponent {
  @Input() tipoAgenda: 'agenda_medica' | 'agenda_grooming' | 'agenda_movilidad' = 'agenda_medica';
  @Input() subTabGrooming: 'hoy' | 'programadas' = 'hoy';
  @Output() onNotificar = new EventEmitter<string>();

  agendaSelectedFecha = new Date().toISOString().slice(0, 10);
  diasSemanaCalendario = [
    { dia: 'Lun', num: '10', activo: false },
    { dia: 'Mar', num: '11', activo: false },
    { dia: 'Mié', num: '12', numCompleto: '2026-11-12', activo: true },
    { dia: 'Jue', num: '13', activo: false },
    { dia: 'Vie', num: '14', activo: false },
    { dia: 'Sáb', num: '15', activo: false },
    { dia: 'Dom', num: '16', activo: false }
  ];

  showModalAgendarCita = false;
  isEditingCita = false;
  citaForm: CitaAgendaCounter = {
    id: 0,
    tipo: 'MEDICA',
    fecha: new Date().toISOString().slice(0, 10),
    hora: '09:00 - 09:30',
    paciente: '',
    especie: 'Perro',
    raza: '',
    tutor: '',
    telefono: '',
    servicio: 'CONSULTA PERLA',
    responsable: 'Dr. Carlos Mendoza',
    estado: 'PROGRAMADA',
    precio: 20.00,
    requiereMovilidad: false,
    observacion: ''
  };

  constructor(public counterState: CounterStateService) {}

  get tipoFiltro(): 'MEDICA' | 'GROOMING' | 'MOVILIDAD' {
    if (this.tipoAgenda === 'agenda_grooming') return 'GROOMING';
    if (this.tipoAgenda === 'agenda_movilidad') return 'MOVILIDAD';
    return 'MEDICA';
  }

  get citasFiltradas(): CitaAgendaCounter[] {
    return this.counterState.citas.filter((c: CitaAgendaCounter) => c.tipo === this.tipoFiltro);
  }

  abrirModalAgendarCita(): void {
    const tipo = this.tipoFiltro;
    this.isEditingCita = false;
    const defaultServicio = tipo === 'GROOMING' ? 'BAÑO SIMPLE RAZA PEQUEÑA' : (tipo === 'MOVILIDAD' ? 'MOVILIDAD (1)' : 'CONSULTA PERLA');
    const defaultDoctor = tipo === 'GROOMING' ? 'Valeria Quispe (Groomer)' : (tipo === 'MOVILIDAD' ? 'Jorge Huamán (Chofer)' : 'Dr. Carlos Mendoza');
    const defaultPrecio = tipo === 'GROOMING' ? 25 : (tipo === 'MOVILIDAD' ? 10 : 20);

    this.citaForm = {
      id: Date.now(),
      tipo,
      fecha: this.agendaSelectedFecha || this.counterState.getFechaHoyISO(),
      hora: '10:00 - 10:30',
      paciente: '',
      especie: 'Perro',
      raza: '',
      tutor: '',
      telefono: '',
      servicio: defaultServicio,
      responsable: defaultDoctor,
      estado: 'PROGRAMADA',
      precio: defaultPrecio,
      requiereMovilidad: tipo === 'MOVILIDAD',
      observacion: ''
    };
    this.showModalAgendarCita = true;
  }

  onServicioCitaChange(): void {
    const srv = this.counterState.serviciosDisponiblesCita.find((s: any) => s.nombre === this.citaForm.servicio);
    if (srv) {
      this.citaForm.precio = srv.precio;
      if (srv.area === 'GROOMING') this.citaForm.responsable = 'Valeria Quispe (Groomer)';
      else if (srv.area === 'MOVILIDAD') this.citaForm.responsable = 'Jorge Huamán (Chofer)';
      else this.citaForm.responsable = 'Dr. Carlos Mendoza';
    }
  }

  async guardarCitaAgenda(): Promise<void> {
    if (!this.citaForm.paciente?.trim() || !this.citaForm.tutor?.trim()) {
      alert('Ingresa el nombre del paciente y del tutor.');
      return;
    }
    if (this.isEditingCita) {
      const idx = this.counterState.citas.findIndex((c: CitaAgendaCounter) => c.id === this.citaForm.id);
      if (idx !== -1) {
        this.counterState.citas[idx] = { ...this.citaForm };
        const ok = await this.counterState.syncActualizarCita(this.citaForm.id, this.citaForm);
        if (ok) this.onNotificar.emit(`Cita de ${this.citaForm.paciente} actualizada.`);
      }
    } else {
      const nueva = { ...this.citaForm };
      this.counterState.citas.unshift(nueva);
      const ok = await this.counterState.syncGuardarCita(nueva);
      if (!ok) {
        this.counterState.citas = this.counterState.citas.filter(c => c !== nueva);
        return;
      }
      this.onNotificar.emit(`Cita agendada en Supabase para ${this.citaForm.paciente} (${this.citaForm.servicio})`);
    }
    this.showModalAgendarCita = false;
  }

  marcarLlegadaCita(cita: CitaAgendaCounter): void {
    const ahora = new Date();
    cita.horaLlegada = ahora.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    cita.estado = 'LLEGO';
    this.counterState.syncActualizarCita(cita.id, { estado: 'LLEGO', horaLlegada: cita.horaLlegada });
    this.onNotificar.emit(`Llegada confirmada: ${cita.paciente} en sala de espera. Notificado.`);
  }

  cancelarCitaAgenda(cita: CitaAgendaCounter): void {
    cita.estado = 'CANCELADA';
    this.counterState.syncActualizarCita(cita.id, { estado: 'CANCELADA' });
    this.onNotificar.emit(`Cita de ${cita.paciente} cancelada. Horario liberado.`);
  }
}
