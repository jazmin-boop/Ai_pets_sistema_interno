import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CounterStateService } from '../../../../services/counter-state.service';
import { CitaAgendaCounter } from '../../../../models/counter-panel.models';

@Component({
  selector: 'app-panel-chofer-calendario',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './panel-chofer-calendario.html'
})
export class PanelChoferCalendarioComponent {
  @Input() subTab: 'hoy' | 'programadas' = 'hoy';
  @Output() onNotificar = new EventEmitter<string>();

  searchQuery = '';
  fechaSeleccionada = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`;

  diasSemanaCalendario = [
    { dia: 'Lun', num: '10', activo: false },
    { dia: 'Mar', num: '11', activo: false },
    { dia: 'Mié', num: '12', numCompleto: '2026-11-12', activo: true },
    { dia: 'Jue', num: '13', activo: false },
    { dia: 'Vie', num: '14', activo: false },
    { dia: 'Sáb', num: '15', activo: false },
    { dia: 'Dom', num: '16', activo: false }
  ];

  showModalNuevaMovilidad = false;
  movilidadForm: CitaAgendaCounter = {
    id: 0,
    tipo: 'MOVILIDAD',
    fecha: `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`,
    hora: '14:00 - 14:30',
    paciente: '',
    especie: 'Perro',
    raza: '',
    tutor: '',
    telefono: '',
    servicio: 'MOVILIDAD PET TAXI',
    responsable: 'Jorge Huamán (Chofer)',
    estado: 'PROGRAMADA',
    precio: 15.00,
    requiereMovilidad: true,
    observacion: ''
  };

  constructor(public counterState: CounterStateService) {}

  get citasMovilidad(): CitaAgendaCounter[] {
    let list = this.counterState.citas.filter(c => c.tipo === 'MOVILIDAD');

    if (this.subTab === 'hoy') {
      list = list.filter(c => c.fecha === this.counterState.getFechaHoyISO());
    }

    const q = this.searchQuery.toLowerCase().trim();
    if (q) {
      list = list.filter(c => 
        c.paciente.toLowerCase().includes(q) ||
        c.tutor.toLowerCase().includes(q) ||
        c.observacion?.toLowerCase().includes(q)
      );
    }

    return list;
  }

  seleccionarDia(d: any): void {
    this.diasSemanaCalendario.forEach(dia => dia.activo = false);
    d.activo = true;
    this.onNotificar.emit(`Cargando programación de traslados para el día ${d.dia} ${d.num}.`);
  }

  abrirModal(): void {
    this.movilidadForm = {
      id: Date.now(),
      tipo: 'MOVILIDAD',
      fecha: this.counterState.getFechaHoyISO(),
      hora: '14:00 - 14:30',
      paciente: '',
      especie: 'Perro',
      raza: '',
      tutor: '',
      telefono: '',
      servicio: 'MOVILIDAD PET TAXI',
      responsable: 'Jorge Huamán (Chofer)',
      estado: 'PROGRAMADA',
      precio: 15.00,
      requiereMovilidad: true,
      observacion: ''
    };
    this.showModalNuevaMovilidad = true;
  }

  guardarMovilidad(): void {
    if (!this.movilidadForm.paciente.trim() || !this.movilidadForm.tutor.trim()) {
      this.onNotificar.emit('Ingresa el nombre de la mascota y del tutor.');
      return;
    }

    const nueva = { ...this.movilidadForm };
    this.counterState.citas.unshift(nueva);
    this.counterState.syncGuardarCita(nueva);
    this.showModalNuevaMovilidad = false;
    this.onNotificar.emit(`Traslado agendado con éxito para ${this.movilidadForm.paciente}.`);
  }
}
