import { Injectable } from '@angular/core';
import { supabase } from './supabase.config';
import {
  AtencionMedicaHCE,
  CitaAgendaCounter,
  ClienteTutor,
  ComprobanteEmitido,
  CuentaActivaCobro,
  ExamenLaboratorioHCE,
  FichaGrooming,
  IncidenciaGrooming,
  InstitucionReferencia,
  MascotaRegistro,
  MovimientoCajaFlujo,
  OrdenCompraItem,
  PacienteSalaEspera,
  ParadaHojaRuta,
  PresupuestoCirugia,
  ProveedorEmpresa
} from '../../models/counter-panel.models';

export interface SnapshotSupabaseInterno {
  clientes: ClienteTutor[];
  mascotas: MascotaRegistro[];
  citas: CitaAgendaCounter[];
  salaEspera: PacienteSalaEspera[];
  cuentasActivas: CuentaActivaCobro[];
  comprobantes: ComprobanteEmitido[];
  movimientosCaja: MovimientoCajaFlujo[];
  proveedores: ProveedorEmpresa[];
  ordenesCompra: OrdenCompraItem[];
  fichasGrooming: FichaGrooming[];
  incidenciasGrooming: IncidenciaGrooming[];
  atencionesMedicasHCE: AtencionMedicaHCE[];
  examenesLaboratorioHCE: ExamenLaboratorioHCE[];
  institucionesReferencia: InstitucionReferencia[];
  presupuestos: PresupuestoCirugia[];
  hojaRutaChofer: ParadaHojaRuta[];
  sugerenciasPersonal: any[];
  cajaSesionActiva: {
    id_caja_sesion: number;
    estado: 'ABIERTA' | 'CERRADA';
    monto_apertura: number;
    apertura: string;
  } | null;
}

@Injectable({
  providedIn: 'root'
})
export class SupabaseInternalService {
  private defaultSedeId: number | null = null;

  async getDefaultSedeId(): Promise<number | null> {
    if (this.defaultSedeId) return this.defaultSedeId;
    try {
      const { data } = await supabase
        .from('sede')
        .select('id_sede')
        .eq('activa', true)
        .order('id_sede', { ascending: true })
        .limit(1)
        .maybeSingle();
      this.defaultSedeId = data?.id_sede ?? null;
      return this.defaultSedeId;
    } catch {
      return null;
    }
  }

  async cargarTodo(): Promise<Partial<SnapshotSupabaseInterno>> {
    const [
      tutoresRes,
      mascotasRes,
      citasRes,
      salaRes,
      cuentasRes,
      compRes,
      movRes,
      provRes,
      comprasRes,
      groomRes,
      incRes,
      atencRes,
      labRes,
      instRes,
      presRes,
      rutaRes,
      sugRes,
      cajaRes
    ] = await Promise.allSettled([
      supabase.from('tutor').select('*').order('id_tutor', { ascending: false }),
      supabase.from('mascota').select('*').order('id_mascota', { ascending: false }),
      supabase.from('cita').select('*').order('inicio', { ascending: false }).limit(300),
      supabase.from('sala_espera').select('*').order('hora_llegada', { ascending: false }).limit(200),
      supabase.from('orden_cobro').select('*').order('creada_en', { ascending: false }).limit(200),
      supabase.from('comprobante').select('*').order('fecha_emision', { ascending: false }).limit(200),
      supabase.from('caja_movimiento').select('*').order('fecha', { ascending: false }).limit(200),
      supabase.from('proveedor').select('*').order('id_proveedor', { ascending: false }),
      supabase.from('compra').select('*').order('id_compra', { ascending: false }).limit(200),
      supabase.from('ficha_grooming').select('*').order('id_ficha', { ascending: false }).limit(200),
      supabase.from('incidencia_grooming').select('*').order('fecha', { ascending: false }).limit(200),
      supabase.from('atencion_medica').select('*').order('inicio', { ascending: false }).limit(200),
      supabase.from('examen_laboratorio').select('*').order('fecha_solicitud', { ascending: false }).limit(200),
      supabase.from('institucion_convenio').select('*').order('id_institucion', { ascending: false }),
      supabase.from('presupuesto').select('*').order('fecha', { ascending: false }).limit(200),
      supabase.from('parada_ruta').select('*').order('orden', { ascending: true }).limit(200),
      supabase.from('sugerencia_reclamo').select('*').order('fecha_creacion', { ascending: false }).limit(200),
      supabase.from('caja_sesion').select('*').order('apertura', { ascending: false }).limit(1)
    ]);

    const extract = (res: PromiseSettledResult<any>): any[] =>
      res.status === 'fulfilled' && !res.value.error && Array.isArray(res.value.data)
        ? res.value.data
        : [];

    const tutoresMap = new Map<number, any>();
    const tutoresRaw = extract(tutoresRes);
    tutoresRaw.forEach(t => tutoresMap.set(t.id_tutor, t));

    const mascotasRaw = extract(mascotasRes);
    const mascotasPorTutor = new Map<number, number>();
    mascotasRaw.forEach(m => mascotasPorTutor.set(m.id_tutor, (mascotasPorTutor.get(m.id_tutor) || 0) + 1));

    const snapshot: Partial<SnapshotSupabaseInterno> = {};

    if (tutoresRes.status === 'fulfilled' && !tutoresRes.value.error) {
      snapshot.clientes = tutoresRaw.map(t => ({
        id: t.id_tutor,
        tipoDoc: (t.tipo_documento || 'DNI') as ClienteTutor['tipoDoc'],
        nroDoc: t.nro_documento || '',
        nombres: t.nombres || '',
        apellidos: t.apellidos || '',
        telefono: t.telefono || '',
        telefonoSecundario: t.telefono_secundario || '',
        email: t.email || '',
        direccion: t.direccion || '',
        distrito: t.distrito || '',
        referenciaDireccion: t.referencia_direccion || '',
        razonSocial: t.razon_social || '',
        cantMascotas: mascotasPorTutor.get(t.id_tutor) || 0,
        totalGastado: Number(t.total_gastado) || 0,
        creadoEn: t.creado_en ? String(t.creado_en).slice(0, 10) : '',
        estado: (t.estado || 'Activo') as ClienteTutor['estado'],
        observaciones: t.observaciones || ''
      }));
    }

    if (mascotasRes.status === 'fulfilled' && !mascotasRes.value.error) {
      snapshot.mascotas = mascotasRaw.map(m => {
        const tutor = tutoresMap.get(m.id_tutor);
        return {
          id: m.id_mascota,
          nroHistoria: m.nro_historia || String(m.id_mascota).padStart(4, '0'),
          nombre: m.nombre || '',
          especie: m.especie_texto || 'CANINO',
          raza: m.raza_texto || '',
          sexo: m.sexo === 'H' ? 'Hembra' : 'Macho',
          fechaNacimiento: m.fecha_nacimiento || '',
          edadAprox: m.edad_aprox || '',
          pesoKg: Number(m.peso_kg) || 0,
          color: m.color || '',
          esterilizado: !!m.esterilizado,
          microchip: m.microchip || '',
          alergias: m.alergias || '',
          foto: m.foto_url || '',
          tutorNombre: tutor ? `${tutor.nombres || ''} ${tutor.apellidos || ''}`.trim() : '',
          tutorDni: tutor?.nro_documento || '',
          tutorTelefono: tutor?.telefono || '',
          direccion: tutor?.direccion || '',
          distrito: tutor?.distrito || '',
          estado: m.estado || (m.activa ? 'Activo' : 'Inactivo'),
          autoGrooming: !!m.auto_grooming,
          frecuenciaGrooming: m.frecuencia_grooming || '',
          diaGrooming: m.dia_grooming || '',
          notas: m.notas || '',
          ultimoTriaje: m.ultimo_triaje || undefined
        };
      });
    }

    if (citasRes.status === 'fulfilled' && !citasRes.value.error) {
      snapshot.citas = extract(citasRes).map(c => ({
        id: c.id_cita,
        tipo: (c.tipo_agenda || 'MEDICA') as CitaAgendaCounter['tipo'],
        fecha: c.fecha_texto || (c.inicio ? String(c.inicio).slice(0, 10) : ''),
        hora: c.hora_texto || (c.inicio ? String(c.inicio).slice(11, 16) : ''),
        paciente: c.paciente_nombre || '',
        especie: (c.especie_texto === 'Gato' ? 'Gato' : 'Perro') as 'Perro' | 'Gato',
        raza: c.raza_texto || '',
        tutor: c.tutor_nombre || '',
        telefono: c.telefono || '',
        servicio: c.servicio_nombre || '',
        responsable: c.responsable_nombre || '',
        estado: (c.estado === 'NO_ASISTIO' ? 'CANCELADA' : c.estado) as CitaAgendaCounter['estado'],
        precio: Number(c.precio) || 0,
        requiereMovilidad: !!c.requiere_movilidad,
        observacion: c.observacion || '',
        horaLlegada: c.hora_llegada || null
      }));
    }

    if (salaRes.status === 'fulfilled' && !salaRes.value.error) {
      snapshot.salaEspera = extract(salaRes).map((s, idx) => {
        const estadoMap: Record<string, PacienteSalaEspera['estado']> = {
          EN_ESPERA: 'En espera',
          EN_ATENCION: 'En atención',
          ATENDIDO: 'Atendido',
          CANCELADO: 'Cancelado'
        };
        return {
          id: s.id_espera,
          ordenLlegada: idx + 1,
          fechaRegistro: s.hora_llegada ? new Date(s.hora_llegada).toLocaleString('es-PE') : '',
          paciente: s.paciente_nombre || '',
          especie: s.especie || 'CANINO',
          raza: s.raza || '',
          propietario: s.propietario_nombre || '',
          telefono: s.telefono || '',
          medicoAsignado: s.medico_asignado || '',
          estado: estadoMap[s.estado] || 'En espera',
          tipoAtencion: s.tipo_atencion || 'Consulta General',
          salaAsignada: s.sala_asignada || '',
          notas: s.notas || ''
        };
      });
    }

    if (cuentasRes.status === 'fulfilled' && !cuentasRes.value.error) {
      snapshot.cuentasActivas = extract(cuentasRes).map(o => ({
        id_orden: o.id_orden,
        paciente: o.paciente_nombre || '',
        tutor: o.tutor_nombre || '',
        dni: o.dni || '',
        origen: o.origen || 'POS_DIRECTO',
        estado: (o.estado === 'VERIFICADA' ? 'PRECARGADA' : o.estado) as CuentaActivaCobro['estado'],
        total: Number(o.total) || 0,
        detalles: Array.isArray(o.detalles_json) ? o.detalles_json : [],
        creadoEn: o.creada_en ? new Date(o.creada_en).toLocaleString('es-PE') : ''
      }));
    }

    if (compRes.status === 'fulfilled' && !compRes.value.error) {
      snapshot.comprobantes = extract(compRes).map(c => ({
        id: c.id_comprobante,
        tipo: (c.tipo || 'BOLETA') as ComprobanteEmitido['tipo'],
        serie: (c.serie || 'B001').trim(),
        numero: String(c.numero || '').padStart(6, '0'),
        cliente: c.cliente_nombre || '',
        docCliente: c.cliente_doc || '',
        fecha: c.fecha_emision ? new Date(c.fecha_emision).toLocaleString('es-PE') : '',
        total: Number(c.total) || 0,
        metodoPago: c.metodo_pago || 'EFECTIVO',
        estado: (c.estado || 'EMITIDO') as ComprobanteEmitido['estado']
      }));
    }

    if (movRes.status === 'fulfilled' && !movRes.value.error) {
      snapshot.movimientosCaja = extract(movRes).map(m => ({
        id: m.id_caja_mov,
        tipo: (m.tipo === 'ENTRADA' ? 'INGRESO' : (m.tipo === 'SALIDA' ? 'EGRESO' : m.tipo)) as 'INGRESO' | 'EGRESO',
        canal: (m.canal || 'EFECTIVO') as MovimientoCajaFlujo['canal'],
        motivo: m.motivo || '',
        monto: Number(m.monto) || 0,
        hora: m.fecha ? new Date(m.fecha).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' }) : '',
        usuario: m.usuario_nombre || '',
        comprobante: m.comprobante || undefined
      }));
    }

    if (provRes.status === 'fulfilled' && !provRes.value.error) {
      snapshot.proveedores = extract(provRes).map(p => ({
        id: p.id_proveedor,
        ruc: p.ruc || '',
        razonSocial: p.razon_social || '',
        contacto: p.contacto || '',
        telefono: p.telefono || '',
        telefonoFijo: p.telefono_fijo || '',
        email: p.email || '',
        sitioWeb: p.sitio_web || '',
        direccion: p.direccion || '',
        cuentaBancaria: p.cuenta_bancaria || '',
        formaPago: p.forma_pago || '',
        observaciones: p.observaciones || '',
        categoria: p.categoria || 'General',
        activo: p.activo !== false
      }));
    }

    if (comprasRes.status === 'fulfilled' && !comprasRes.value.error) {
      snapshot.ordenesCompra = extract(comprasRes).map(c => ({
        id: c.id_compra,
        nroOrden: c.nro_orden || c.nro_documento || '',
        proveedor: c.proveedor_nombre || '',
        solicitadoPor: c.solicitado_por || '',
        almacenDestino: c.almacen_destino || '',
        fecha: c.fecha || '',
        total: Number(c.total) || 0,
        observaciones: c.observaciones || '',
        estado: (c.estado || 'PENDIENTE') as OrdenCompraItem['estado'],
        comprobante: c.comprobante || '',
        items: Array.isArray(c.items_json) ? c.items_json : []
      }));
    }

    if (groomRes.status === 'fulfilled' && !groomRes.value.error) {
      snapshot.fichasGrooming = extract(groomRes).map(f => ({
        id_ficha: f.id_ficha,
        id_cita: f.id_cita,
        id_groomer: f.id_groomer,
        groomerNombre: f.groomer_nombre || '',
        paciente: f.paciente_nombre || '',
        especie: (f.especie_texto === 'Gato' ? 'Gato' : 'Perro') as 'Perro' | 'Gato',
        raza: f.raza_texto || '',
        tutor: f.tutor_nombre || '',
        telefono: f.telefono || '',
        especificacion_corte: f.especificacion_corte || '',
        indicaciones_recepcion: f.indicaciones_recepcion || '',
        estado: (f.estado || 'EN_ESPERA') as FichaGrooming['estado'],
        estacion: f.estacion || '',
        hora_inicio: f.hora_inicio || undefined,
        hora_fin: f.hora_fin || undefined,
        horaCita: f.hora_cita || '',
        horaLlegada: f.hora_llegada || ''
      }));
    }

    if (incRes.status === 'fulfilled' && !incRes.value.error) {
      snapshot.incidenciasGrooming = extract(incRes).map(i => ({
        id_incidencia: i.id_incidencia,
        id_ficha: i.id_ficha,
        paciente: i.paciente_nombre || '',
        id_usuario: i.id_usuario,
        groomerNombre: i.groomer_nombre || '',
        tipo: i.tipo || 'OBSERVACION',
        severidad: (i.severidad || 'LEVE') as IncidenciaGrooming['severidad'],
        descripcion: i.descripcion || '',
        fecha: i.fecha ? new Date(i.fecha).toLocaleString('es-PE') : ''
      }));
    }

    if (atencRes.status === 'fulfilled' && !atencRes.value.error) {
      snapshot.atencionesMedicasHCE = extract(atencRes).map(a => ({
        id_atencion: a.id_atencion,
        id_cita: a.id_cita,
        id_veterinario: a.id_veterinario,
        veterinarioNombre: a.veterinario_nombre || '',
        colegiaturaCMVP: a.colegiatura_cmvp || '',
        paciente: a.paciente_nombre || '',
        especie: '',
        raza: '',
        tutor: a.tutor_nombre || '',
        telefono: '',
        triaje: a.triaje_json || undefined,
        anamnesis: a.anamnesis || '',
        examen_fisico: a.examen_fisico || '',
        diagnostico_presuntivo: a.diagnostico || '',
        diagnostico_definitivo: a.diagnostico_definitivo || '',
        tratamiento_evolucion: a.tratamiento_evolucion || '',
        inicio: a.inicio ? new Date(a.inicio).toLocaleString('es-PE') : '',
        fin: a.fin ? new Date(a.fin).toLocaleString('es-PE') : undefined,
        estado: (a.estado || 'ABIERTA') as 'ABIERTA' | 'CERRADA'
      }));
    }

    if (labRes.status === 'fulfilled' && !labRes.value.error) {
      snapshot.examenesLaboratorioHCE = extract(labRes).map(e => ({
        id_examen: e.id_examen,
        id_atencion: e.id_atencion,
        paciente: e.paciente_nombre || '',
        tutor: e.tutor_nombre || '',
        tipo_examen: e.tipo_examen_nombre || '',
        categoria: (e.categoria || 'HEMATOLOGÍA') as ExamenLaboratorioHCE['categoria'],
        institucion_derivada: e.institucion_derivada || '',
        ordenado_por: e.ordenado_por || '',
        motivo_atencion: e.motivo_atencion || '',
        fecha_solicitud: e.fecha_solicitud ? new Date(e.fecha_solicitud).toLocaleString('es-PE') : '',
        resultado: e.resultado || '',
        archivo_url: e.archivo_url || '',
        fecha_resultado: e.fecha_resultado ? new Date(e.fecha_resultado).toLocaleString('es-PE') : undefined,
        estado: (e.estado || 'SOLICITADO') as ExamenLaboratorioHCE['estado']
      }));
    }

    if (instRes.status === 'fulfilled' && !instRes.value.error) {
      snapshot.institucionesReferencia = extract(instRes).map(i => ({
        id_institucion: i.id_institucion,
        nombre: i.nombre || '',
        tipo: (i.tipo || 'LABORATORIO') as InstitucionReferencia['tipo'],
        ruc: i.ruc || '',
        direccion: i.direccion || '',
        distrito: i.distrito || '',
        telefono: i.telefono || '',
        email: i.email || '',
        contacto: i.contacto || '',
        servicios_convenio: i.servicios_convenio || '',
        activo: i.activo !== false
      }));
    }

    if (presRes.status === 'fulfilled' && !presRes.value.error) {
      snapshot.presupuestos = extract(presRes).map(p => ({
        id: p.id_presupuesto,
        paciente: p.paciente_nombre || '',
        tutor: p.tutor_nombre || '',
        procedimiento: p.procedimiento || '',
        veterinario: p.veterinario_nombre || '',
        fecha: p.fecha ? String(p.fecha).slice(0, 10) : '',
        validoHasta: p.vigente_hasta || '',
        total: Number(p.total) || 0,
        estado: (p.estado || 'EMITIDO') as PresupuestoCirugia['estado'],
        observaciones: p.observaciones || '',
        terminosCondiciones: p.terminos_condiciones || '',
        items: Array.isArray(p.items_json) ? p.items_json : []
      }));
    }

    if (rutaRes.status === 'fulfilled' && !rutaRes.value.error) {
      snapshot.hojaRutaChofer = extract(rutaRes).map(r => ({
        id_parada: r.id_parada,
        id_cita: r.id_cita,
        orden: r.orden || 1,
        tipo: (r.tipo || 'RECOJO') as 'RECOJO' | 'ENTREGA',
        paciente: r.paciente_nombre || '',
        especie: r.especie_texto || 'Perro',
        raza: r.raza_texto || '',
        tutor: r.tutor_nombre || '',
        telefono: r.telefono || '',
        direccion: r.direccion_texto || '',
        distrito: r.distrito || '',
        referencia: r.referencia || '',
        hora_estimada: r.hora_estimada || '',
        hora_real: r.hora_real || undefined,
        estado: (r.estado === 'COMPLETADA' ? 'ENTREGADO' : (r.estado === 'FALLIDA' ? 'CANCELADO' : r.estado)) as ParadaHojaRuta['estado'],
        servicio_origen: r.servicio_origen || '',
        monto_cobro: Number(r.monto_cobro) || 0,
        estado_pago: (r.estado_pago || 'PENDIENTE_COBRO') as ParadaHojaRuta['estado_pago'],
        metodo_pago: r.metodo_pago || undefined,
        nro_operacion: r.nro_operacion || undefined,
        indicaciones_counter: r.indicaciones_counter || ''
      }));
    }

    if (sugRes.status === 'fulfilled' && !sugRes.value.error) {
      snapshot.sugerenciasPersonal = extract(sugRes).map(s => ({
        id: s.id_sugerencia,
        fecha: s.fecha_creacion ? new Date(s.fecha_creacion).toLocaleString('es-PE') : '',
        area: 'COUNTER',
        remitente: s.nombre_reporta || 'Personal',
        categoria: s.tipo || 'SUGERENCIA',
        titulo: s.asunto || '',
        detalle: s.detalle || '',
        prioridad: 'MEDIA',
        estado: s.estado || 'PENDIENTE'
      }));
    }

    if (cajaRes.status === 'fulfilled' && !cajaRes.value.error) {
      const sesion = extract(cajaRes)[0];
      snapshot.cajaSesionActiva = sesion
        ? {
            id_caja_sesion: sesion.id_caja_sesion,
            estado: sesion.estado,
            monto_apertura: Number(sesion.monto_apertura) || 0,
            apertura: sesion.apertura
          }
        : null;
    }

    return snapshot;
  }

  // ========================================================================
  // OPERACIONES DE ESCRITURA EN SUPABASE (CAJA, TUTOR, SALA, SUGERENCIAS)
  // ========================================================================
  async registrarMovimientoCaja(mov: {
    id_caja_sesion?: number | null;
    tipo: 'INGRESO' | 'EGRESO';
    canal: 'EFECTIVO' | 'YAPE' | 'PLIN' | 'POS' | 'TRANSFERENCIA';
    motivo: string;
    monto: number;
    usuario_nombre: string;
    comprobante?: string;
  }): Promise<any> {
    const { data, error } = await supabase
      .from('caja_movimiento')
      .insert([{
        id_caja_sesion: mov.id_caja_sesion || null,
        tipo: mov.tipo,
        canal: mov.canal,
        motivo: mov.motivo.trim(),
        monto: Number(mov.monto) || 0,
        usuario_nombre: mov.usuario_nombre,
        comprobante: mov.comprobante || null
      }])
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  async crearSugerencia(s: {
    tipo: 'SUGERENCIA' | 'QUEJA' | 'RECLAMO' | 'FELICITACION';
    asunto: string;
    detalle: string;
    nombre_reporta: string;
  }): Promise<any> {
    const id_sede = await this.getDefaultSedeId();
    const { data, error } = await supabase
      .from('sugerencia_reclamo')
      .insert([{
        id_sede,
        tipo: s.tipo,
        asunto: s.asunto.trim(),
        detalle: s.detalle.trim(),
        nombre_reporta: s.nombre_reporta
      }])
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  async guardarTutor(c: Partial<ClienteTutor>): Promise<any> {
    const { data, error } = await supabase
      .from('tutor')
      .insert([{
        tipo_documento: c.tipoDoc || 'DNI',
        nro_documento: (c.nroDoc || '').trim(),
        nombres: (c.nombres || '').trim(),
        apellidos: (c.apellidos || '').trim(),
        telefono: (c.telefono || '').trim(),
        telefono_secundario: c.telefonoSecundario || '',
        email: c.email || null,
        direccion: c.direccion || '',
        distrito: c.distrito || '',
        referencia_direccion: c.referenciaDireccion || '',
        razon_social: c.razonSocial || '',
        estado: c.estado || 'Activo',
        observaciones: c.observaciones || ''
      }])
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  async registrarSalaEspera(item: Partial<PacienteSalaEspera>): Promise<any> {
    const id_sede = await this.getDefaultSedeId();
    const ticket = `T-${String(Date.now()).slice(-4)}`;
    const { data, error } = await supabase
      .from('sala_espera')
      .insert([{
        id_sede,
        numero_ticket: ticket,
        paciente_nombre: item.paciente || 'Paciente',
        especie: item.especie || 'CANINO',
        raza: item.raza || '',
        propietario_nombre: item.propietario || '',
        telefono: item.telefono || '',
        tipo_atencion: item.tipoAtencion || 'Consulta General',
        medico_asignado: item.medicoAsignado || '',
        sala_asignada: item.salaAsignada || '',
        notas: item.notas || '',
        estado: 'EN_ESPERA'
      }])
      .select()
      .single();
    if (error) throw error;
    return data;
  }
}
