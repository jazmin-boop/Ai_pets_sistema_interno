import { Component, Input, Output, EventEmitter, OnInit, OnChanges, SimpleChanges, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CounterStateService } from '../../../../services/counter-state.service';
import { 
  AtencionMedicaHCE, 
  TriajeSignosVitales, 
  RecetaMedicaHCE, 
  ExamenLaboratorioHCE, 
  MascotaRegistro,
  OrdenClinicaCargo
} from '../../../../models/counter-panel.models';
import { PanelMascotaDetalleComponent } from '../panel-mascota-detalle/panel-mascota-detalle';

export interface PresupuestoProcedimiento {
  id: number;
  paciente: string;
  tutor: string;
  procedimiento: string;
  fecha: string;
  diasValidez: number;
  estado: 'PENDIENTE' | 'APROBADO' | 'RECHAZADO';
  detalles: {
    item: string;
    categoria: string;
    precio: number;
  }[];
  total: number;
}

export interface PacienteColaConsulta {
  paciente: string;
  especie: string;
  raza: string;
  tutor: string;
  telefono: string;
  hora: string;
  motivo: string;
  tieneTriaje: boolean;
  prioridad_sis?: 'I_EMERGENCIA' | 'II_URGENCIA' | 'III_PRIORITARIO' | 'IV_NO_URGENTE';
}

@Component({
  selector: 'app-panel-medico-atencion',
  standalone: true,
  imports: [CommonModule, FormsModule, PanelMascotaDetalleComponent],
  templateUrl: './panel-medico-atencion.html'
})
export class PanelMedicoAtencionComponent implements OnInit, OnChanges {
  @Input() pacienteProp?: MascotaRegistro;
  @Output() onVolver = new EventEmitter<void>();
  @Output() onNotificar = new EventEmitter<string>();

  // Paciente en consulta actual (Inicia vacío para mostrar la cola)
  pacienteSeleccionado: string | null = null;
  atencionActual: AtencionMedicaHCE | null = null;
  mascotaParaDetalle: MascotaRegistro | null = null;

  // Estado: ¿Está en modo captura de triaje?
  modoIngresoTriaje = false;

  // Búsqueda en la cola de pacientes
  searchCola = '';
  menuOpcionesTriajePaciente: string | null = null;

  // Filtros estilo Clientes
  showFiltrosDropdown = false;
  showAgruparDropdown = false;
  showExportarDropdown = false;
  showOpcionesDropdown = false;
  filtroPrioridad = 'TODOS';

  @HostListener('document:click')
  cerrarMenus(): void {
    this.menuOpcionesTriajePaciente = null;
    this.showFiltrosDropdown = false;
    this.showAgruparDropdown = false;
    this.showExportarDropdown = false;
    this.showOpcionesDropdown = false;
  }

  getNumeroHistoria(nombreMascota?: string): string {
    const nombre = (nombreMascota || this.atencionActual?.paciente || '').toLowerCase().trim();
    const masc = this.counterState.mascotas.find(m => m.nombre.toLowerCase().trim() === nombre);
    if (masc?.nroHistoria) {
      return masc.nroHistoria.startsWith('HC') ? masc.nroHistoria : `HC-${masc.nroHistoria}`;
    }
    if (masc?.id) {
      return `HC-${masc.id}`;
    }
    return 'HC-3440';
  }

  getDniTutor(nombreMascota?: string): string {
    const nombre = (nombreMascota || this.atencionActual?.paciente || '').toLowerCase().trim();
    const masc = this.counterState.mascotas.find(m => m.nombre.toLowerCase().trim() === nombre);
    return masc?.tutorDni || '42918374';
  }

  getMascotaActual(): MascotaRegistro | null {
    const nombre = (this.atencionActual?.paciente || '').toLowerCase().trim();
    return this.counterState.mascotas.find(m => m.nombre.toLowerCase().trim() === nombre) || null;
  }

  exportar(formato: string): void {
    this.showExportarDropdown = false;
    this.onNotificar.emit(`Exportando reporte de triaje en formato ${formato}...`);
  }

  abrirOpciones(opcion: string): void {
    this.showOpcionesDropdown = false;
    if (opcion === 'columnas') {
      this.onNotificar.emit('Personalización de columnas activada.');
    } else if (opcion === 'papelera') {
      this.onNotificar.emit('Navegando a la papelera de triaje.');
    }
  }

  refrescarLista(): void {
    this.counterState.hidratarDesdeSupabase();
    this.onNotificar.emit('Lista de triaje sincronizada con Supabase.');
  }

  iniciarNuevoTriajeDirecto(): void {
    if (this.pacientesEnEspera.length > 0) {
      this.seleccionarPaciente(this.pacientesEnEspera[0].paciente);
    } else if (this.counterState.mascotas.length > 0) {
      this.seleccionarPaciente(this.counterState.mascotas[0].nombre);
    } else {
      this.onNotificar.emit('No hay pacientes citados o en sala de espera.');
    }
  }

  toggleMenuOpcionesTriaje(paciente: string, e: Event): void {
    e.stopPropagation();
    this.menuOpcionesTriajePaciente = this.menuOpcionesTriajePaciente === paciente ? null : paciente;
  }

  // Pestaña activa dentro de la Ficha Clínica HCE
  tabActiva: 'consulta' | 'triaje_edit' | 'historial' | 'recetas' | 'laboratorio' | 'resultados' | 'presupuesto' | 'ordenes' = 'consulta';

  // Formulario de Triaje (Inicia vacío con valores por ingresar)
  triajeForm: {
    peso_kg: number | null;
    temperatura_c: number | null;
    fc_lpm: number | null;
    fr_rpm: number | null;
    tllc_seg: number | null;
    condicion_corporal: string;
    mucosas: 'ROSADAS' | 'PÁLIDAS' | 'CONGESTIVAS' | 'ICTÉRICAS' | 'CIANÓTICAS';
    prioridad_sis: 'I_EMERGENCIA' | 'II_URGENCIA' | 'III_PRIORITARIO' | 'IV_NO_URGENTE';
    observaciones_triaje: string;
  } = {
    peso_kg: null,
    temperatura_c: null,
    fc_lpm: null,
    fr_rpm: null,
    tllc_seg: null,
    condicion_corporal: '3/5 Ideal',
    mucosas: 'ROSADAS',
    prioridad_sis: 'IV_NO_URGENTE',
    observaciones_triaje: ''
  };

  // Modal para editar triaje desde la ficha
  showModalEditarTriaje = false;
  triajeEliminados = new Set<string>();

  // Formulario de Nueva Receta
  nuevoItemReceta = {
    producto: '',
    dosis: '',
    frecuencia: 'Cada 12 horas',
    duracion_dias: 7,
    via: 'ORAL' as 'ORAL' | 'TÓPICA' | 'INCLINADA' | 'SUBCUTÁNEA' | 'INTRAMUSCULAR' | 'OFTÁLMICA' | 'ÓTICA'
  };
  indicacionesGeneralesReceta = '';

  // Formulario de Nuevo Examen de Laboratorio
  nuevoExamen = {
    tipo_examen: '',
    categoria: 'HEMATOLOGÍA' as 'HEMATOLOGÍA' | 'BIOQUÍMICA' | 'IMÁGENES (RX/ECO)' | 'COPROLOGÍA' | 'CITOLOGÍA',
    institucion_derivada: 'Laboratorio Clínico AI Pets La Perla'
  };

  // Presupuestos quirúrgicos en memoria
  presupuestos: PresupuestoProcedimiento[] = [
    {
      id: 501,
      paciente: 'Balto',
      tutor: 'Carmen Rosa Zevallos',
      procedimiento: 'Limpieza Dental por Ultrasonido + Pulido + Profilaxis',
      fecha: '12/11/2026',
      diasValidez: 15,
      estado: 'PENDIENTE',
      detalles: [
        { item: 'Honorarios Odontología Veterinaria', categoria: 'Procedimiento', precio: 120.00 },
        { item: 'Anestesia General Inhalatoria e Intubación', categoria: 'Anestesiología', precio: 110.00 },
        { item: 'Monitoreo Multiparamétrico ECG/SpO2/Capnografía', categoria: 'Monitoreo', precio: 50.00 },
        { item: 'Profilaxis & Pulido con pasta fluorada', categoria: 'Material Quirúrgico', precio: 45.00 }
      ],
      total: 325.00
    }
  ];

  nuevoItemPresupuesto = {
    item: '',
    categoria: 'Procedimiento',
    precio: 50.00
  };
  nombreProcedimientoPresupuesto = 'Cirugía de Tejidos Blandos / Esterilización';

  // Formulario de Imputación de Orden a Caja POS
  nuevoCargoPOS = {
    item: 'CONSULTA MÉDICA VETERINARIA',
    tipo: 'servicio' as 'servicio' | 'producto',
    cantidad: 1,
    precio_unitario: 35.00
  };

  constructor(public counterState: CounterStateService) {}

  ngOnInit(): void {
    if (this.pacienteProp && this.pacienteProp.nombre) {
      this.seleccionarPaciente(this.pacienteProp.nombre);
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['pacienteProp'] && this.pacienteProp?.nombre) {
      this.seleccionarPaciente(this.pacienteProp.nombre);
    }
  }

  // ========================================================
  // COLA DE PACIENTES PARA PASAR CONSULTA / TRIAJE HOY
  // ========================================================
  get pacientesEnEspera(): PacienteColaConsulta[] {
    const list: PacienteColaConsulta[] = [];
    const agregados = new Set<string>();

    for (const c of this.counterState.citas) {
      if (c.tipo !== 'MEDICA' || c.estado === 'CANCELADA') continue;
      const key = c.paciente.trim().toLowerCase();
      if (!key || agregados.has(key)) continue;
      agregados.add(key);

      const hce = this.counterState.atencionesMedicasHCE.find(a => a.paciente.trim().toLowerCase() === key);
      list.push({
        paciente: c.paciente,
        especie: c.especie,
        raza: c.raza || '-',
        tutor: c.tutor,
        telefono: c.telefono || '—',
        hora: c.hora || '09:00',
        motivo: c.servicio || 'Consulta Médica',
        tieneTriaje: !!(hce?.triaje && hce.triaje.peso_kg),
        prioridad_sis: hce?.triaje?.prioridad_sis
      });
    }

    for (const s of this.counterState.salaEspera) {
      const area = (s.salaAsignada || '').toLowerCase();
      if (area.includes('baño') || area.includes('movil') || s.estado === 'Cancelado') continue;
      const key = (s.paciente || '').trim().toLowerCase();
      if (!key || agregados.has(key)) continue;
      agregados.add(key);

      const hce = this.counterState.atencionesMedicasHCE.find(a => a.paciente.trim().toLowerCase() === key);
      list.push({
        paciente: s.paciente,
        especie: (s.especie || '').toLowerCase().includes('fel') || (s.especie || '').toLowerCase().includes('gat') ? 'Gato' : 'Perro',
        raza: s.raza || '-',
        tutor: s.propietario,
        telefono: s.telefono || '—',
        hora: (s.fechaRegistro || '').split(' ').slice(1).join(' ') || '09:00',
        motivo: s.tipoAtencion || 'Consulta General',
        tieneTriaje: !!(hce?.triaje && hce.triaje.peso_kg),
        prioridad_sis: hce?.triaje?.prioridad_sis
      });
    }

    const q = this.searchCola.toLowerCase().trim();
    return list.filter(p => {
      if (this.triajeEliminados.has(p.paciente.toLowerCase())) return false;
      const matchQ = !q ||
        p.paciente.toLowerCase().includes(q) ||
        p.tutor.toLowerCase().includes(q) ||
        p.raza.toLowerCase().includes(q) ||
        p.motivo.toLowerCase().includes(q);
      const matchPrioridad = this.filtroPrioridad === 'TODOS' || p.prioridad_sis === this.filtroPrioridad;
      return matchQ && matchPrioridad;
    });
  }

  // ========================================================
  // SELECCIÓN DE PACIENTE Y ACTIVACIÓN DE TRIAJE
  // ========================================================
  seleccionarPaciente(nombreMascota: string): void {
    this.pacienteSeleccionado = nombreMascota;
    let atencion = this.counterState.atencionesMedicasHCE.find(a => a.paciente.toLowerCase() === nombreMascota.toLowerCase());
    
    if (!atencion) {
      const masc = this.counterState.mascotas.find(m => m.nombre.toLowerCase() === nombreMascota.toLowerCase()) || {
        nombre: nombreMascota,
        especie: 'Perro',
        raza: 'Mestizo',
        tutorNombre: 'Tutor Responsable',
        tutorTelefono: '987 654 321'
      };

      atencion = {
        id_atencion: Date.now(),
        id_cita: Math.floor(Math.random() * 500) + 200,
        id_veterinario: 3,
        veterinarioNombre: 'Dr. Carlos Mendoza',
        colegiaturaCMVP: '',
        paciente: masc.nombre,
        especie: masc.especie,
        raza: (masc as any).raza || 'Mestizo',
        foto: (masc as any).foto,
        tutor: (masc as any).tutorNombre || 'Tutor Responsable',
        telefono: ((masc as any).tutorTelefono || '987 654 321').replace(/^Tel:\s*/i, ''),
        anamnesis: '',
        examen_fisico: '',
        diagnostico_presuntivo: '',
        diagnostico_definitivo: '',
        tratamiento_evolucion: '',
        inicio: new Date().toLocaleDateString('es-PE') + ' ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        estado: 'ABIERTA'
      };
      this.counterState.atencionesMedicasHCE.unshift(atencion);
    }

    this.atencionActual = atencion;

    // Si ya tiene triaje registrado con signos válidos
    if (this.atencionActual.triaje && this.atencionActual.triaje.peso_kg) {
      this.triajeForm = {
        peso_kg: this.atencionActual.triaje.peso_kg,
        temperatura_c: this.atencionActual.triaje.temperatura_c,
        fc_lpm: this.atencionActual.triaje.fc_lpm,
        fr_rpm: this.atencionActual.triaje.fr_rpm,
        tllc_seg: this.atencionActual.triaje.tllc_seg,
        condicion_corporal: this.atencionActual.triaje.condicion_corporal,
        mucosas: this.atencionActual.triaje.mucosas,
        prioridad_sis: this.atencionActual.triaje.prioridad_sis,
        observaciones_triaje: this.atencionActual.triaje.observaciones_triaje || ''
      };
      this.modoIngresoTriaje = false;
      this.sincronizarMascotaParaDetalle();
    } else {
      // Inicia con formulario de Triaje vacío listo para ingresar datos
      this.triajeForm = {
        peso_kg: null,
        temperatura_c: null,
        fc_lpm: null,
        fr_rpm: null,
        tllc_seg: null,
        condicion_corporal: '3/5 Ideal',
        mucosas: 'ROSADAS',
        prioridad_sis: 'IV_NO_URGENTE',
        observaciones_triaje: ''
      };
      this.modoIngresoTriaje = true;
      this.mascotaParaDetalle = null;
    }

    this.onNotificar.emit(`Paciente ${nombreMascota} seleccionado para triaje y consulta.`);
  }

  deseleccionarPaciente(): void {
    this.pacienteSeleccionado = null;
    this.atencionActual = null;
    this.modoIngresoTriaje = false;
  }

  // ========================================================
  // CÁLCULO DINÁMICO DE PRIORIDAD
  // ========================================================
  actualizarCalculoTriaje(): void {
    const temp = this.triajeForm.temperatura_c;
    const muc = this.triajeForm.mucosas;
    const fc = this.triajeForm.fc_lpm;
    const fr = this.triajeForm.fr_rpm;
    const tllc = this.triajeForm.tllc_seg;

    if ((temp !== null && (temp >= 40.5 || temp <= 36.5)) || muc === 'CIANÓTICAS' || muc === 'PÁLIDAS') {
      this.triajeForm.prioridad_sis = 'I_EMERGENCIA';
    } else if ((temp !== null && temp >= 39.6) || (fc !== null && fc > 150) || (fr !== null && fr > 45)) {
      this.triajeForm.prioridad_sis = 'II_URGENCIA';
    } else if ((temp !== null && temp >= 39.2) || (tllc !== null && tllc > 2)) {
      this.triajeForm.prioridad_sis = 'III_PRIORITARIO';
    } else {
      this.triajeForm.prioridad_sis = 'IV_NO_URGENTE';
    }
  }

  guardarTriajeIngreso(): void {
    if (!this.atencionActual) return;
    if (this.triajeForm.peso_kg === null || this.triajeForm.temperatura_c === null) {
      this.onNotificar.emit('Ingresa al menos el Peso (kg) y la Temperatura (°C) para completar el triaje.');
      return;
    }

    const nuevoTriaje: TriajeSignosVitales = {
      id_triaje: Date.now(),
      id_cita: this.atencionActual.id_cita,
      paciente: this.atencionActual.paciente,
      peso_kg: this.triajeForm.peso_kg,
      temperatura_c: this.triajeForm.temperatura_c,
      fc_lpm: this.triajeForm.fc_lpm || 110,
      fr_rpm: this.triajeForm.fr_rpm || 24,
      tllc_seg: this.triajeForm.tllc_seg || 1.5,
      condicion_corporal: this.triajeForm.condicion_corporal,
      mucosas: this.triajeForm.mucosas,
      prioridad_sis: this.triajeForm.prioridad_sis,
      observaciones_triaje: this.triajeForm.observaciones_triaje,
      realizado_por: `${this.atencionActual.veterinarioNombre} (Triaje Sede La Perla)`,
      fecha_triaje: '12/11/2026 ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    this.atencionActual.triaje = nuevoTriaje;
    this.counterState.syncGuardarAtencionMedica(this.atencionActual);
    this.modoIngresoTriaje = false;
    this.showModalEditarTriaje = false;
    if (this.pacienteSeleccionado) {
      this.sincronizarMascotaParaDetalle();
    } else {
      this.atencionActual = null;
    }
    this.onNotificar.emit(`Triaje guardado con éxito. Prioridad: ${nuevoTriaje.prioridad_sis}.`);
  }

  editarTriajeDesdeLista(nombreMascota: string): void {
    let atencion = this.counterState.atencionesMedicasHCE.find(a => a.paciente.toLowerCase() === nombreMascota.toLowerCase());
    if (!atencion) {
      const masc = this.counterState.mascotas.find(m => m.nombre.toLowerCase() === nombreMascota.toLowerCase());
      atencion = {
        id_atencion: Date.now(),
        id_cita: Math.floor(Math.random() * 500) + 200,
        id_veterinario: 3,
        veterinarioNombre: 'Dr. Carlos Mendoza',
        colegiaturaCMVP: '',
        paciente: masc?.nombre || nombreMascota,
        especie: masc?.especie || 'Perro',
        raza: masc?.raza || 'Mestizo',
        foto: masc?.foto,
        tutor: masc?.tutorNombre || 'Tutor Responsable',
        telefono: (masc?.tutorTelefono || '987 654 321').replace(/^Tel:\s*/i, ''),
        anamnesis: '',
        examen_fisico: '',
        diagnostico_presuntivo: '',
        diagnostico_definitivo: '',
        tratamiento_evolucion: '',
        inicio: new Date().toLocaleDateString('es-PE') + ' ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        estado: 'ABIERTA'
      };
      this.counterState.atencionesMedicasHCE.unshift(atencion);
    }
    this.atencionActual = atencion;
    if (atencion.triaje) {
      this.triajeForm = {
        peso_kg: atencion.triaje.peso_kg,
        temperatura_c: atencion.triaje.temperatura_c,
        fc_lpm: atencion.triaje.fc_lpm,
        fr_rpm: atencion.triaje.fr_rpm,
        tllc_seg: atencion.triaje.tllc_seg,
        condicion_corporal: atencion.triaje.condicion_corporal,
        mucosas: atencion.triaje.mucosas,
        prioridad_sis: atencion.triaje.prioridad_sis,
        observaciones_triaje: atencion.triaje.observaciones_triaje || ''
      };
    } else {
      this.triajeForm = {
        peso_kg: null,
        temperatura_c: null,
        fc_lpm: 110,
        fr_rpm: 24,
        tllc_seg: 1.5,
        condicion_corporal: '3/5 Ideal',
        mucosas: 'ROSADAS',
        prioridad_sis: 'IV_NO_URGENTE',
        observaciones_triaje: ''
      };
    }
    this.showModalEditarTriaje = true;
  }

  eliminarTriajeDeLista(nombreMascota: string): void {
    const atencion = this.counterState.atencionesMedicasHCE.find(a => a.paciente.toLowerCase() === nombreMascota.toLowerCase());
    if (atencion) {
      atencion.triaje = undefined;
    }
    this.triajeEliminados.add(nombreMascota.toLowerCase());
    this.onNotificar.emit(`Registro de triaje de ${nombreMascota} eliminado de la lista.`);
  }

  sincronizarMascotaParaDetalle(): void {
    if (!this.atencionActual) {
      this.mascotaParaDetalle = null;
      return;
    }
    const existente = this.counterState.mascotas.find(
      m => m.nombre.toLowerCase() === this.atencionActual!.paciente.toLowerCase()
    );
    const triaje = this.atencionActual.triaje;
    const base: MascotaRegistro = existente
      ? { ...existente }
      : {
          id: this.atencionActual.id_atencion,
          nroHistoria: String(this.atencionActual.id_atencion),
          fechaRegistro: this.atencionActual.inicio,
          nombre: this.atencionActual.paciente,
          especie: (this.atencionActual.especie as any) || 'CANINO',
          raza: this.atencionActual.raza || 'Mestizo',
          sexo: 'Hembra',
          fechaNacimiento: '01-06-2021',
          usarEdadAprox: false,
          edadAprox: '3 años',
          pesoKg: triaje?.peso_kg || 15,
          color: 'Natural',
          esterilizado: false,
          tutorNombre: this.atencionActual.tutor,
          tutorDni: '',
          tutorTelefono: this.atencionActual.telefono,
          direccion: 'Sede La Perla',
          distrito: 'La Perla',
          estado: 'Activo'
        };
    if (triaje) {
      base.pesoKg = triaje.peso_kg;
      base.ultimoTriaje = {
        fecha: triaje.fecha_triaje,
        peso: triaje.peso_kg,
        pesoAnterior: +(triaje.peso_kg + 0.1).toFixed(1),
        variacion: '-0.1 kg',
        temperatura: triaje.temperatura_c,
        frecuenciaCardiaca: triaje.fc_lpm,
        frecuenciaRespiratoria: triaje.fr_rpm,
        condicionCorporal: triaje.condicion_corporal,
        observacion: triaje.observaciones_triaje || ''
      };
    }
    this.mascotaParaDetalle = base;
  }

  editarTriajeExistente(): void {
    if (this.atencionActual?.triaje) {
      this.triajeForm = {
        peso_kg: this.atencionActual.triaje.peso_kg,
        temperatura_c: this.atencionActual.triaje.temperatura_c,
        fc_lpm: this.atencionActual.triaje.fc_lpm,
        fr_rpm: this.atencionActual.triaje.fr_rpm,
        tllc_seg: this.atencionActual.triaje.tllc_seg,
        condicion_corporal: this.atencionActual.triaje.condicion_corporal,
        mucosas: this.atencionActual.triaje.mucosas,
        prioridad_sis: this.atencionActual.triaje.prioridad_sis,
        observaciones_triaje: this.atencionActual.triaje.observaciones_triaje || ''
      };
      this.showModalEditarTriaje = true;
    }
  }

  guardarConsultaHCE(): void {
    if (!this.atencionActual) return;
    this.counterState.syncGuardarAtencionMedica(this.atencionActual);
    this.onNotificar.emit(`Ficha Clínica Electrónica guardada para ${this.atencionActual.paciente}.`);
  }

  cerrarAtencion(): void {
    if (!this.atencionActual) return;
    this.atencionActual.estado = 'CERRADA';
    this.atencionActual.fin = new Date().toLocaleDateString('es-PE') + ' ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    this.counterState.syncGuardarAtencionMedica(this.atencionActual);

    const nombrePac = (this.atencionActual.paciente || '').trim().toLowerCase();
    const citaMatch = this.counterState.citas.find(
      c => c.tipo === 'MEDICA' && c.estado !== 'CANCELADA' && (c.paciente || '').trim().toLowerCase() === nombrePac
    );
    if (citaMatch) {
      citaMatch.estado = 'FINALIZADA';
      this.counterState.syncActualizarCita(citaMatch.id, { estado: 'FINALIZADA' });
    }
    const salaMatch = this.counterState.salaEspera.find(
      s => s.estado !== 'Cancelado' && (s.paciente || '').trim().toLowerCase() === nombrePac
    );
    if (salaMatch) {
      salaMatch.estado = 'Atendido';
      this.counterState.syncActualizarSalaEspera(salaMatch.id, 'Atendido', salaMatch.notas);
    }
    this.onNotificar.emit(`Atención de ${this.atencionActual.paciente} finalizada y enviada para cobro en Counter.`);
  }

  reabrirAtencion(): void {
    if (!this.atencionActual) return;
    this.atencionActual.estado = 'ABIERTA';
    this.counterState.syncGuardarAtencionMedica(this.atencionActual);
    this.onNotificar.emit(`Atención Médica de ${this.atencionActual.paciente} reabierta para edición.`);
  }

  // ========================================================
  // RECETAS MÉDICAS
  // ========================================================
  get recetasPaciente(): RecetaMedicaHCE[] {
    if (!this.pacienteSeleccionado) return [];
    return this.counterState.recetasMedicasHCE.filter(
      r => r.paciente.toLowerCase() === this.pacienteSeleccionado!.toLowerCase()
    );
  }

  agregarItemReceta(): void {
    if (!this.atencionActual) return;
    if (!this.nuevoItemReceta.producto.trim() || !this.nuevoItemReceta.dosis.trim()) {
      this.onNotificar.emit('Ingresa el nombre del fármaco y la dosis.');
      return;
    }

    let receta = this.recetasPaciente[0];
    if (!receta) {
      receta = {
        id_receta: Date.now(),
        id_atencion: this.atencionActual.id_atencion,
        paciente: this.atencionActual.paciente,
        tutor: this.atencionActual.tutor,
        veterinario: this.atencionActual.veterinarioNombre,
        colegiaturaCMVP: this.atencionActual.colegiaturaCMVP,
        fecha: '12/11/2026 ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        indicaciones_generales: this.indicacionesGeneralesReceta || 'Seguir estrictamente las dosis indicadas.',
        detalles: []
      };
      this.counterState.recetasMedicasHCE.unshift(receta);
    }

    receta.detalles.push({ ...this.nuevoItemReceta });
    this.counterState.syncGuardarReceta(receta);
    this.nuevoItemReceta.producto = '';
    this.nuevoItemReceta.dosis = '';
    this.onNotificar.emit('Medicamento agregado a la receta del paciente.');
  }

  eliminarItemReceta(receta: RecetaMedicaHCE, index: number): void {
    receta.detalles.splice(index, 1);
    this.counterState.syncGuardarReceta(receta);
    this.onNotificar.emit('Medicamento eliminado de la receta.');
  }

  // ========================================================
  // EXÁMENES DE LABORATORIO
  // ========================================================
  get examenesPaciente(): ExamenLaboratorioHCE[] {
    if (!this.pacienteSeleccionado) return [];
    return this.counterState.examenesLaboratorioHCE.filter(
      e => e.paciente.toLowerCase() === this.pacienteSeleccionado!.toLowerCase()
    );
  }

  solicitarExamen(): void {
    if (!this.atencionActual) return;
    if (!this.nuevoExamen.tipo_examen.trim()) {
      this.onNotificar.emit('Ingresa el nombre del examen a solicitar.');
      return;
    }

    const ex: ExamenLaboratorioHCE = {
      id_examen: Date.now(),
      id_atencion: this.atencionActual.id_atencion,
      paciente: this.atencionActual.paciente,
      tutor: this.atencionActual.tutor,
      tipo_examen: this.nuevoExamen.tipo_examen,
      categoria: this.nuevoExamen.categoria,
      institucion_derivada: this.nuevoExamen.institucion_derivada,
      fecha_solicitud: '12/11/2026 ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      estado: 'SOLICITADO'
    };

    this.counterState.examenesLaboratorioHCE.unshift(ex);
    this.counterState.syncGuardarExamenLab(ex);
    this.nuevoExamen.tipo_examen = '';
    this.onNotificar.emit(`Solicitud de ${ex.tipo_examen} generada hacia ${ex.institucion_derivada}.`);
  }

  cambiarEstadoExamen(ex: ExamenLaboratorioHCE, estado: 'SOLICITADO' | 'EN_PROCESO' | 'COMPLETADO'): void {
    ex.estado = estado;
    if (estado === 'COMPLETADO' && !ex.fecha_resultado) {
      ex.fecha_resultado = '12/11/2026 ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      if (!ex.resultado) {
        ex.resultado = 'Resultados dentro de los parámetros analíticos estándar de la especie.';
      }
    }
    this.counterState.syncActualizarExamenLab(ex.id_examen, ex);
    this.onNotificar.emit(`Estado de examen actualizado a ${estado}.`);
  }

  // ========================================================
  // PRESUPUESTOS QUIRÚRGICOS
  // ========================================================
  get presupuestosPaciente(): PresupuestoProcedimiento[] {
    if (!this.pacienteSeleccionado) return [];
    return this.presupuestos.filter(p => p.paciente.toLowerCase() === this.pacienteSeleccionado!.toLowerCase());
  }

  agregarItemPresupuesto(p: PresupuestoProcedimiento): void {
    if (!this.nuevoItemPresupuesto.item.trim()) return;

    p.detalles.push({ ...this.nuevoItemPresupuesto });
    p.total = p.detalles.reduce((acc, d) => acc + d.precio, 0);
    this.nuevoItemPresupuesto.item = '';
    this.onNotificar.emit('Línea agregada al presupuesto quirúrgico.');
  }

  eliminarItemPresupuesto(p: PresupuestoProcedimiento, idx: number): void {
    p.detalles.splice(idx, 1);
    p.total = p.detalles.reduce((acc, d) => acc + d.precio, 0);
  }

  crearNuevoPresupuesto(): void {
    if (!this.atencionActual) return;
    const nuevo: PresupuestoProcedimiento = {
      id: Date.now(),
      paciente: this.atencionActual.paciente,
      tutor: this.atencionActual.tutor,
      procedimiento: this.nombreProcedimientoPresupuesto,
      fecha: '12/11/2026',
      diasValidez: 15,
      estado: 'PENDIENTE',
      detalles: [
        { item: 'Honorarios Quirúrgicos', categoria: 'Procedimiento', precio: 150.00 },
        { item: 'Anestesia Inhalatoria y Premedicación', categoria: 'Anestesiología', precio: 120.00 },
        { item: 'Material Quirúrgico y Suturas', categoria: 'Material', precio: 60.00 }
      ],
      total: 330.00
    };
    this.presupuestos.unshift(nuevo);
    this.onNotificar.emit('Nuevo presupuesto quirúrgico creado.');
  }

  // ========================================================
  // ÓRDENES CLÍNICAS (CARGOS A CAJA POS)
  // ========================================================
  get ordenesPaciente(): OrdenClinicaCargo[] {
    if (!this.pacienteSeleccionado) return [];
    return this.counterState.ordenesClinicasCargos.filter(
      o => o.paciente.toLowerCase() === this.pacienteSeleccionado!.toLowerCase()
    );
  }

  imputarOrdenACajaPOS(): void {
    if (!this.atencionActual) return;
    if (!this.nuevoCargoPOS.item.trim() || this.nuevoCargoPOS.precio_unitario <= 0) {
      this.onNotificar.emit('Ingresa un ítem y precio válido para imputar a Caja POS.');
      return;
    }

    const subtotal = this.nuevoCargoPOS.precio_unitario * this.nuevoCargoPOS.cantidad;
    const nuevoCargo: OrdenClinicaCargo = {
      id_orden_detalle: Date.now(),
      paciente: this.atencionActual.paciente,
      item: this.nuevoCargoPOS.item,
      tipo: this.nuevoCargoPOS.tipo,
      cantidad: this.nuevoCargoPOS.cantidad,
      precio_unitario: this.nuevoCargoPOS.precio_unitario,
      subtotal: subtotal,
      imputado_por: `${this.atencionActual.veterinarioNombre}`,
      fecha: '12/11/2026 ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    this.counterState.ordenesClinicasCargos.unshift(nuevoCargo);

    // Integrar a Cuentas Activas de Caja POS si existe o crearla
    let cuenta = this.counterState.cuentasActivas.find(
      c => c.paciente.toLowerCase() === this.atencionActual!.paciente.toLowerCase()
    );

    if (cuenta) {
      cuenta.detalles.push({
        item: nuevoCargo.item,
        tipo: nuevoCargo.tipo === 'servicio' ? 'Servicio' : 'Producto',
        precio: nuevoCargo.precio_unitario,
        cantidad: nuevoCargo.cantidad
      });
      cuenta.total += subtotal;
      this.counterState.syncActualizarOrdenCobroDetalles(cuenta);
    } else {
      const nuevaCuenta = {
        id_orden: Date.now(),
        paciente: this.atencionActual.paciente,
        tutor: this.atencionActual.tutor,
        dni: '48920193',
        origen: 'Consulta Médica Veterinaria',
        estado: 'PRECARGADA' as const,
        total: subtotal,
        creadoEn: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        detalles: [
          {
            item: nuevoCargo.item,
            tipo: nuevoCargo.tipo === 'servicio' ? 'Servicio' : 'Producto',
            precio: nuevoCargo.precio_unitario,
            cantidad: nuevoCargo.cantidad
          }
        ]
      };
      this.counterState.cuentasActivas.unshift(nuevaCuenta);
      this.counterState.syncGuardarCuentaActiva(nuevaCuenta);
    }

    this.onNotificar.emit(`S/. ${subtotal.toFixed(2)} imputado a Caja POS para cobro en Counter.`);
  }

  eliminarCargo(id: number): void {
    const idx = this.counterState.ordenesClinicasCargos.findIndex(c => c.id_orden_detalle === id);
    if (idx !== -1) {
      this.counterState.ordenesClinicasCargos.splice(idx, 1);
      this.onNotificar.emit('Línea de cobro eliminada.');
    }
  }

  seleccionarServicioRapido(nombre: string, precio: number): void {
    this.nuevoCargoPOS.item = nombre;
    this.nuevoCargoPOS.tipo = 'servicio';
    this.nuevoCargoPOS.precio_unitario = precio;
    this.nuevoCargoPOS.cantidad = 1;
  }
}
