import { Injectable, NgZone, OnDestroy, inject } from '@angular/core';
import { Subject } from 'rxjs';
import { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from './supabase.config';
import {
  AtencionMedicaHCE,
  CalificacionViajeInDrive,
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
  ProveedorEmpresa,
  RecetaMedicaHCE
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
  recetasMedicasHCE: RecetaMedicaHCE[];
  examenesLaboratorioHCE: ExamenLaboratorioHCE[];
  institucionesReferencia: InstitucionReferencia[];
  presupuestos: PresupuestoCirugia[];
  hojaRutaChofer: ParadaHojaRuta[];
  calificacionesChofer: CalificacionViajeInDrive[];
  sugerenciasPersonal: any[];
  personalPerfiles: any[];
  sesionesPersonal: any[];
  recordatorios: any[];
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
export class SupabaseInternalService implements OnDestroy {
  private ngZone = inject(NgZone);
  private defaultSedeId: number | null = null;
  private usuariosCache: any[] = [];
  private razasCache: any[] = [];
  private serviciosCache: any[] = [];
  private tiposExamenCache: any[] = [];
  private realtimeChannel: RealtimeChannel | null = null;
  private broadcastChannel: BroadcastChannel | null = null;
  private syncTimer: any = null;
  private pollInterval: any = null;
  private visibilityHandler: (() => void) | null = null;

  public readonly onSyncNeeded$ = new Subject<string>();

  constructor() {
    this.initCrossTabAndRealtime();
  }

  ngOnDestroy(): void {
    if (this.realtimeChannel) {
      supabase.removeChannel(this.realtimeChannel);
      this.realtimeChannel = null;
    }
    if (this.broadcastChannel) {
      this.broadcastChannel.close();
      this.broadcastChannel = null;
    }
    if (this.pollInterval) {
      clearInterval(this.pollInterval);
      this.pollInterval = null;
    }
    if (typeof document !== 'undefined' && this.visibilityHandler) {
      document.removeEventListener('visibilitychange', this.visibilityHandler);
    }
  }

  private subscribeRealtimeChannel(): void {
    if (this.realtimeChannel) {
      return;
    }
    try {
      this.ngZone.runOutsideAngular(() => {
        this.realtimeChannel = supabase
          .channel('aipets-realtime-global', {
            config: { broadcast: { self: false } }
          })
          .on('postgres_changes', { event: '*', schema: 'public' }, (payload) => {
            this.scheduleSyncEmit(payload.table || 'all');
          })
          .on('broadcast', { event: 'db_changed' }, (payload) => {
            this.scheduleSyncEmit(payload?.['payload']?.entidad || 'all');
          })
          .subscribe();
      });
    } catch (e) {
      console.warn('No se pudo inicializar canal Realtime de Supabase:', e);
    }
  }

  private initCrossTabAndRealtime(): void {
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        this.broadcastChannel = new BroadcastChannel('aipets_realtime_sync');
        this.broadcastChannel.onmessage = (ev) => {
          const entidad = ev?.data?.entidad || 'all';
          this.scheduleSyncEmit(entidad);
        };
      }
    } catch {}

    this.subscribeRealtimeChannel();

    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
      this.ngZone.runOutsideAngular(() => {
        this.visibilityHandler = () => {
          if (document.visibilityState === 'visible') {
            this.scheduleSyncEmit('visibility');
          }
        };
        document.addEventListener('visibilitychange', this.visibilityHandler);

        this.pollInterval = setInterval(() => {
          if (document.visibilityState === 'visible') {
            this.onSyncNeeded$.next('poll');
          }
        }, 10000);
      });
    }
  }

  private scheduleSyncEmit(entidad: string): void {
    if (this.syncTimer) clearTimeout(this.syncTimer);
    this.syncTimer = setTimeout(() => {
      this.ngZone.run(() => this.onSyncNeeded$.next(entidad));
    }, 180);
  }

  notifyChange(entidad: string): void {
    try {
      this.broadcastChannel?.postMessage({ entidad, ts: Date.now() });
    } catch {}
    try {
      this.realtimeChannel?.send({
        type: 'broadcast',
        event: 'db_changed',
        payload: { entidad, ts: Date.now() }
      });
    } catch {}
  }

  // ========================================================================
  // RESOLVERS DE LLAVES FORÁNEAS MAESTRAS
  // ========================================================================
  async getDefaultSedeId(): Promise<number> {
    if (this.defaultSedeId) return this.defaultSedeId;
    try {
      const { data } = await supabase
        .from('sede')
        .select('id_sede')
        .eq('activa', true)
        .order('id_sede', { ascending: true })
        .limit(1)
        .maybeSingle();
      this.defaultSedeId = data?.id_sede ?? 1;
      return this.defaultSedeId!;
    } catch {
      return 1;
    }
  }

  private async ensureMasterCaches(): Promise<void> {
    const tasks: Promise<any>[] = [];
    if (this.usuariosCache.length === 0) {
      tasks.push(
        Promise.resolve(supabase.from('usuario').select('id_usuario, id_auth, id_rol, email, nombres, apellidos').then(({ data }) => {
          if (data) this.usuariosCache = data;
        }))
      );
    }
    if (this.razasCache.length === 0) {
      tasks.push(
        Promise.resolve(supabase.from('raza').select('id_raza, id_especie, nombre').then(({ data }) => {
          if (data) this.razasCache = data;
        }))
      );
    }
    if (this.serviciosCache.length === 0) {
      tasks.push(
        Promise.resolve(supabase.from('servicio').select('id_servicio, id_tipo_servicio, nombre, precio_base').then(({ data }) => {
          if (data) this.serviciosCache = data;
        }))
      );
    }
    if (this.tiposExamenCache.length === 0) {
      tasks.push(
        Promise.resolve(supabase.from('tipo_examen').select('id_tipo_examen, nombre').then(({ data }) => {
          if (data) this.tiposExamenCache = data;
        }))
      );
    }
    if (tasks.length > 0) {
      await Promise.allSettled(tasks);
    }
  }

  private async resolveUsuarioId(emailOrNameHint?: string): Promise<number> {
    await this.ensureMasterCaches();
    let uid: string | undefined;
    try {
      const raw = localStorage.getItem('aipets_supabase_session');
      if (raw) uid = JSON.parse(raw)?.uid;
    } catch {}

    if (emailOrNameHint) {
      const q = emailOrNameHint.toLowerCase();
      const byHint = this.usuariosCache.find(u =>
        (u.email || '').toLowerCase().includes(q) ||
        `${u.nombres || ''} ${u.apellidos || ''}`.toLowerCase().includes(q)
      );
      if (byHint) return byHint.id_usuario;
    }

    if (uid) {
      const byAuth = this.usuariosCache.find(u => u.id_auth === uid);
      if (byAuth) return byAuth.id_usuario;
    }

    return this.usuariosCache[0]?.id_usuario ?? 1;
  }

  private async resolveRazaId(especieTexto?: string, razaTexto?: string): Promise<number> {
    await this.ensureMasterCaches();
    const rLow = (razaTexto || '').toLowerCase().trim();
    if (rLow) {
      const exact = this.razasCache.find(r => (r.nombre || '').toLowerCase().includes(rLow) || rLow.includes((r.nombre || '').toLowerCase()));
      if (exact) return exact.id_raza;
    }
    const eLow = (especieTexto || '').toLowerCase();
    const targetEspecie = eLow.includes('gat') || eLow.includes('fel') ? 2 : 1;
    const byEspecie = this.razasCache.find(r => r.id_especie === targetEspecie);
    return byEspecie?.id_raza ?? this.razasCache[0]?.id_raza ?? 1;
  }

  private async resolveServicioId(servicioNombre?: string, tipoAgenda?: string): Promise<number> {
    await this.ensureMasterCaches();
    const sLow = (servicioNombre || '').toLowerCase();
    if (sLow) {
      const match = this.serviciosCache.find(s => sLow.includes((s.nombre || '').toLowerCase()) || (s.nombre || '').toLowerCase().includes(sLow));
      if (match) return match.id_servicio;
    }
    const tLow = (tipoAgenda || '').toUpperCase();
    if (tLow === 'GROOMING' || sLow.includes('baño') || sLow.includes('corte')) {
      return this.serviciosCache.find(s => s.id_tipo_servicio === 3)?.id_servicio ?? this.serviciosCache[0]?.id_servicio ?? 1;
    }
    if (tLow === 'MOVILIDAD' || sLow.includes('movilidad') || sLow.includes('traslado')) {
      return this.serviciosCache.find(s => s.id_tipo_servicio === 4)?.id_servicio ?? this.serviciosCache[0]?.id_servicio ?? 1;
    }
    if (sLow.includes('cirug') || sLow.includes('esteril') || sLow.includes('castr')) {
      return this.serviciosCache.find(s => s.id_tipo_servicio === 2)?.id_servicio ?? this.serviciosCache[0]?.id_servicio ?? 1;
    }
    return this.serviciosCache[0]?.id_servicio ?? 1;
  }

  private async resolveTipoExamenId(tipoNombre?: string): Promise<number> {
    await this.ensureMasterCaches();
    const q = (tipoNombre || '').toLowerCase();
    if (q) {
      const match = this.tiposExamenCache.find(t => (t.nombre || '').toLowerCase().includes(q) || q.includes((t.nombre || '').toLowerCase()));
      if (match) return match.id_tipo_examen;
    }
    return this.tiposExamenCache[0]?.id_tipo_examen ?? 1;
  }

  private async resolveTutorId(nombreCompleto?: string, dni?: string, telefono?: string, direccion?: string, distrito?: string): Promise<{ id_tutor: number; id_direccion: number | null }> {
    const cleanDni = (dni || '').trim();
    const cleanNom = (nombreCompleto || '').trim();

    if (cleanDni && cleanDni !== '00000000') {
      const { data } = await supabase.from('tutor').select('id_tutor').eq('nro_documento', cleanDni).limit(1).maybeSingle();
      if (data?.id_tutor) {
        const dir = await this.ensureDireccionTutor(data.id_tutor, direccion, distrito);
        return { id_tutor: data.id_tutor, id_direccion: dir };
      }
    }

    if (cleanNom && cleanNom.toLowerCase() !== 'cliente mostrador') {
      const firstWord = cleanNom.split(/\s+/)[0];
      const { data: list } = await supabase.from('tutor').select('id_tutor, nombres, apellidos').ilike('nombres', `%${firstWord}%`).limit(10);
      const exact = (list || []).find(t => `${t.nombres || ''} ${t.apellidos || ''}`.trim().toLowerCase() === cleanNom.toLowerCase());
      if (exact) {
        const dir = await this.ensureDireccionTutor(exact.id_tutor, direccion, distrito);
        return { id_tutor: exact.id_tutor, id_direccion: dir };
      }
    }

    if (!cleanNom || cleanNom.toLowerCase() === 'cliente mostrador') {
      const { data: mostrador } = await supabase.from('tutor').select('id_tutor').eq('nro_documento', '00000000').limit(1).maybeSingle();
      if (mostrador?.id_tutor) {
        const dir = await this.ensureDireccionTutor(mostrador.id_tutor, direccion, distrito);
        return { id_tutor: mostrador.id_tutor, id_direccion: dir };
      }
    }

    const parts = (cleanNom || 'Cliente AI Pets').split(/\s+/);
    const nombres = parts[0] || 'Cliente';
    const apellidos = parts.slice(1).join(' ') || 'AI Pets';
    const nroDoc = cleanDni || String(Date.now()).slice(-8);

    const { data: created, error } = await supabase.from('tutor').insert([{
      tipo_documento: nroDoc.length === 11 ? 'RUC' : 'DNI',
      nro_documento: nroDoc,
      nombres,
      apellidos,
      telefono: (telefono || '').trim() || '999999999',
      direccion: direccion || '',
      distrito: distrito || 'La Perla',
      estado: 'Activo'
    }]).select('id_tutor').single();

    if (error) {
      const { data: fallback } = await supabase.from('tutor').select('id_tutor').limit(1).single();
      const idT = fallback!.id_tutor;
      const dir = await this.ensureDireccionTutor(idT, direccion, distrito);
      return { id_tutor: idT, id_direccion: dir };
    }

    const dir = await this.ensureDireccionTutor(created.id_tutor, direccion, distrito);
    return { id_tutor: created.id_tutor, id_direccion: dir };
  }

  private async ensureDireccionTutor(idTutor: number, direccion?: string, distrito?: string): Promise<number | null> {
    const { data: existing } = await supabase.from('direccion_tutor').select('id_direccion').eq('id_tutor', idTutor).limit(1).maybeSingle();
    if (existing?.id_direccion) return existing.id_direccion;

    const { data: inserted } = await supabase.from('direccion_tutor').insert([{
      id_tutor: idTutor,
      direccion: direccion || 'Dirección registrada en recepción',
      distrito: distrito || 'La Perla',
      principal: true
    }]).select('id_direccion').maybeSingle();

    return inserted?.id_direccion ?? null;
  }

  private async resolveMascotaId(pacienteNombre?: string, tutorNombre?: string, especie?: string, raza?: string, telefono?: string): Promise<number> {
    const cleanName = (pacienteNombre || '').trim();
    if (cleanName) {
      const { data } = await supabase.from('mascota').select('id_mascota').ilike('nombre', cleanName).limit(1).maybeSingle();
      if (data?.id_mascota) return data.id_mascota;
    }

    const { id_tutor } = await this.resolveTutorId(tutorNombre || 'Cliente Mostrador', undefined, telefono);
    const id_raza = await this.resolveRazaId(especie, raza);

    const { data: created, error } = await supabase.from('mascota').insert([{
      id_tutor,
      id_raza,
      nombre: cleanName || 'Mascota',
      sexo: 'M',
      especie_texto: especie || 'CANINO',
      raza_texto: raza || 'Mestizo',
      nro_historia: `HC-${String(Date.now()).slice(-6)}-${Math.floor(Math.random() * 90 + 10)}`,
      estado: 'Activo',
      activa: true
    }]).select('id_mascota').single();

    if (error) {
      const { data: anyPet } = await supabase.from('mascota').select('id_mascota').limit(1).maybeSingle();
      if (anyPet?.id_mascota) return anyPet.id_mascota;
      throw error;
    }
    return created.id_mascota;
  }

  private async resolveCitaId(idCitaHint?: number | null, pacienteNombre?: string, tutorNombre?: string, servicioNombre?: string, tipoAgenda: 'MEDICA' | 'GROOMING' | 'MOVILIDAD' = 'MEDICA'): Promise<number> {
    if (idCitaHint && idCitaHint > 0 && idCitaHint < 1000000000) {
      const { data } = await supabase.from('cita').select('id_cita').eq('id_cita', idCitaHint).maybeSingle();
      if (data?.id_cita) return data.id_cita;
    }

    const id_sede = await this.getDefaultSedeId();
    const id_mascota = await this.resolveMascotaId(pacienteNombre, tutorNombre);
    const id_servicio = await this.resolveServicioId(servicioNombre, tipoAgenda);
    const id_usuario = await this.resolveUsuarioId();
    const nowIso = new Date().toISOString();
    const endIso = new Date(Date.now() + 30 * 60000).toISOString();

    const { data: created, error } = await supabase.from('cita').insert([{
      id_sede,
      id_mascota,
      id_servicio,
      id_responsable: id_usuario,
      id_registrado_por: id_usuario,
      inicio: nowIso,
      fin: endIso,
      estado: 'EN_ATENCION',
      tipo_agenda: tipoAgenda,
      fecha_texto: nowIso.slice(0, 10),
      hora_texto: '09:00',
      paciente_nombre: pacienteNombre || 'Paciente',
      tutor_nombre: tutorNombre || 'Tutor',
      servicio_nombre: servicioNombre || 'Atención Veterinaria'
    }]).select('id_cita').single();

    if (error) throw error;
    return created.id_cita;
  }

  private async resolveAtencionId(idAtencionHint?: number | null, pacienteNombre?: string, tutorNombre?: string): Promise<number> {
    if (idAtencionHint && idAtencionHint > 0 && idAtencionHint < 1000000000) {
      const { data } = await supabase.from('atencion_medica').select('id_atencion').eq('id_atencion', idAtencionHint).maybeSingle();
      if (data?.id_atencion) return data.id_atencion;
    }

    const id_cita = await this.resolveCitaId(null, pacienteNombre, tutorNombre, 'Consulta Médica', 'MEDICA');
    const id_veterinario = await this.resolveUsuarioId('medico');

    const { data: existing } = await supabase.from('atencion_medica').select('id_atencion').eq('id_cita', id_cita).maybeSingle();
    if (existing?.id_atencion) return existing.id_atencion;

    const { data: created, error } = await supabase.from('atencion_medica').insert([{
      id_cita,
      id_veterinario,
      paciente_nombre: pacienteNombre || 'Paciente',
      tutor_nombre: tutorNombre || 'Tutor',
      veterinario_nombre: 'Dr. Veterinario AI Pets',
      estado: 'ABIERTA'
    }]).select('id_atencion').single();

    if (error) throw error;
    return created.id_atencion;
  }

  private async resolveCajaSesionId(): Promise<number> {
    const { data: openSess } = await supabase
      .from('caja_sesion')
      .select('id_caja_sesion')
      .eq('estado', 'ABIERTA')
      .order('apertura', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (openSess?.id_caja_sesion) return openSess.id_caja_sesion;

    const id_sede = await this.getDefaultSedeId();
    const id_usuario = await this.resolveUsuarioId();
    const { data: created, error } = await supabase.from('caja_sesion').insert([{
      id_sede,
      id_usuario,
      monto_apertura: 150,
      estado: 'ABIERTA'
    }]).select('id_caja_sesion').single();

    if (error) {
      const { data: anySess } = await supabase.from('caja_sesion').select('id_caja_sesion').order('apertura', { ascending: false }).limit(1).single();
      if (!anySess?.id_caja_sesion) throw error;
      return anySess.id_caja_sesion;
    }
    return created.id_caja_sesion;
  }

  private async resolveRutaId(fecha?: string): Promise<number> {
    const hoy = fecha || new Date().toISOString().slice(0, 10);
    const { data: existing } = await supabase
      .from('ruta')
      .select('id_ruta')
      .eq('fecha', hoy)
      .order('id_ruta', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (existing?.id_ruta) return existing.id_ruta;

    const id_sede = await this.getDefaultSedeId();
    const id_chofer = await this.resolveUsuarioId('chofer');
    const { data: created, error } = await supabase.from('ruta').insert([{
      id_sede,
      id_chofer,
      fecha: hoy,
      estado: 'EN_CURSO'
    }]).select('id_ruta').single();

    if (error) throw error;
    return created.id_ruta;
  }

  // ========================================================================
  // CARGA COMPLETA DESDE SUPABASE (TODAS LAS TABLAS)
  // ========================================================================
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
      califRes,
      sugRes,
      cajaRes,
      recetasRes,
      perfilesRes,
      sesionesRes,
      recordatoriosRes
    ] = await Promise.allSettled([
      supabase.from('tutor').select('*').order('id_tutor', { ascending: false }),
      supabase.from('mascota').select('*').order('id_mascota', { ascending: false }),
      supabase.from('cita').select('*').order('inicio', { ascending: false }).limit(300),
      supabase.from('sala_espera').select('*').order('hora_llegada', { ascending: false }).limit(200),
      supabase.from('orden_cobro').select('*').order('creada_en', { ascending: false }).limit(200),
      supabase.from('comprobante').select('*').order('fecha_emision', { ascending: false }).limit(300),
      supabase.from('caja_movimiento').select('*').order('fecha', { ascending: false }).limit(300),
      supabase.from('proveedor').select('*').order('id_proveedor', { ascending: false }),
      supabase.from('compra').select('*').order('id_compra', { ascending: false }).limit(200),
      supabase.from('ficha_grooming').select('*').order('id_ficha', { ascending: false }).limit(200),
      supabase.from('incidencia_grooming').select('*').order('fecha', { ascending: false }).limit(200),
      supabase.from('atencion_medica').select('*').order('inicio', { ascending: false }).limit(200),
      supabase.from('examen_laboratorio').select('*').order('fecha_solicitud', { ascending: false }).limit(200),
      supabase.from('institucion_convenio').select('*').order('id_institucion', { ascending: false }),
      supabase.from('presupuesto').select('*').order('fecha', { ascending: false }).limit(200),
      supabase.from('parada_ruta').select('*').order('orden', { ascending: true }).limit(200),
      supabase.from('calificacion_movilidad').select('*').order('fecha', { ascending: false }).limit(200),
      supabase.from('sugerencia_reclamo').select('*').order('fecha_creacion', { ascending: false }).limit(200),
      supabase.from('caja_sesion').select('*').order('apertura', { ascending: false }).limit(1),
      supabase.from('receta').select('*').order('fecha', { ascending: false }).limit(200),
      supabase.from('perfiles').select('id, nombre, email, telefono, direccion, distrito, rol, created_at').neq('rol', 'cliente'),
      supabase.from('sesion_personal').select('*').order('inicio_sesion', { ascending: false }).limit(100),
      supabase.from('recordatorio').select('*').order('fecha_programada', { ascending: true }).limit(200)
    ]);

    const extract = (res: PromiseSettledResult<any>, tabla: string): any[] => {
      if (res.status === 'fulfilled') {
        if (res.value.error) {
          console.warn(`[Supabase] Error leyendo ${tabla}:`, res.value.error.message || res.value.error);
          return [];
        }
        return Array.isArray(res.value.data) ? res.value.data : [];
      }
      return [];
    };

    const tutoresMap = new Map<number, any>();
    const tutoresRaw = extract(tutoresRes, 'tutor');
    tutoresRaw.forEach(t => tutoresMap.set(t.id_tutor, t));

    const mascotasRaw = extract(mascotasRes, 'mascota');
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
          fechaRegistro: m.creado_en ? new Date(m.creado_en).toLocaleString('es-PE') : '',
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
      snapshot.citas = extract(citasRes, 'cita').map(c => ({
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
        horaLlegada: c.hora_llegada ? new Date(c.hora_llegada).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' }) : null
      }));
    }

    if (salaRes.status === 'fulfilled' && !salaRes.value.error) {
      const estadoMap: Record<string, PacienteSalaEspera['estado']> = {
        EN_ESPERA: 'En espera',
        EN_ATENCION: 'En atención',
        ATENDIDO: 'Atendido',
        CANCELADO: 'Cancelado'
      };
      snapshot.salaEspera = extract(salaRes, 'sala_espera').map((s, idx) => ({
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
      }));
    }

    if (cuentasRes.status === 'fulfilled' && !cuentasRes.value.error) {
      snapshot.cuentasActivas = extract(cuentasRes, 'orden_cobro').map(o => ({
        id_orden: o.id_orden,
        paciente: o.paciente_nombre || '',
        tutor: o.tutor_nombre || '',
        dni: o.dni || '',
        origen: o.origen || 'POS_DIRECTO',
        estado: (o.estado === 'VERIFICADA' ? 'PRECARGADA' : o.estado) as CuentaActivaCobro['estado'],
        total: Number(o.total) || 0,
        detalles: Array.isArray(o.detalles_json) ? o.detalles_json : [],
        creadoEn: o.creada_en ? new Date(o.creada_en).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' }) : ''
      }));
    }

    if (compRes.status === 'fulfilled' && !compRes.value.error) {
      snapshot.comprobantes = extract(compRes, 'comprobante').map(c => ({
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
      snapshot.movimientosCaja = extract(movRes, 'caja_movimiento').map(m => ({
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
      snapshot.proveedores = extract(provRes, 'proveedor').map(p => ({
        id: p.id_proveedor,
        ruc: (p.ruc || '').trim(),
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
      snapshot.ordenesCompra = extract(comprasRes, 'compra').map(c => ({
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
      snapshot.fichasGrooming = extract(groomRes, 'ficha_grooming').map(f => ({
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
      snapshot.incidenciasGrooming = extract(incRes, 'incidencia_grooming').map(i => ({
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
      snapshot.atencionesMedicasHCE = extract(atencRes, 'atencion_medica').map(a => ({
        id_atencion: a.id_atencion,
        id_cita: a.id_cita,
        id_veterinario: a.id_veterinario,
        veterinarioNombre: a.veterinario_nombre || '',
        colegiaturaCMVP: a.colegiatura_cmvp || '',
        paciente: a.paciente_nombre || '',
        especie: a.especie_texto || 'Perro',
        raza: a.raza_texto || '',
        tutor: a.tutor_nombre || '',
        telefono: a.telefono || '',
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
      snapshot.examenesLaboratorioHCE = extract(labRes, 'examen_laboratorio').map(e => ({
        id_examen: e.id_examen,
        id_atencion: e.id_atencion,
        paciente: e.paciente_nombre || '',
        tutor: e.tutor_nombre || '',
        tutorDni: e.tutor_dni || '',
        tutorTelefono: e.tutor_telefono || '',
        tipo_examen: e.tipo_examen_nombre || '',
        categoria: (e.categoria || 'HEMATOLOGÍA') as ExamenLaboratorioHCE['categoria'],
        institucion_derivada: e.institucion_derivada || '',
        ordenado_por: e.ordenado_por || '',
        motivo_atencion: e.motivo_atencion || '',
        descripcion_caso: e.descripcion_caso || '',
        diagnosticos: Array.isArray(e.diagnosticos_json) ? e.diagnosticos_json : [],
        fecha_solicitud: e.fecha_solicitud ? new Date(e.fecha_solicitud).toLocaleString('es-PE') : '',
        resultado: e.resultado || '',
        archivo_url: e.archivo_url || '',
        archivo_nombre: e.archivo_nombre || '',
        archivo_tamano: e.archivo_tamano || '',
        archivo_tipo: e.archivo_tipo || '',
        fecha_resultado: e.fecha_resultado ? new Date(e.fecha_resultado).toLocaleString('es-PE') : undefined,
        estado: (e.estado || 'SOLICITADO') as ExamenLaboratorioHCE['estado']
      }));
    }

    if (instRes.status === 'fulfilled' && !instRes.value.error) {
      snapshot.institucionesReferencia = extract(instRes, 'institucion_convenio').map(i => ({
        id_institucion: i.id_institucion,
        nombre: i.nombre || '',
        tipo: (i.tipo || 'LABORATORIO') as InstitucionReferencia['tipo'],
        ruc: (i.ruc || '').trim(),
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
      snapshot.presupuestos = extract(presRes, 'presupuesto').map(p => ({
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
      snapshot.hojaRutaChofer = extract(rutaRes, 'parada_ruta').map(r => ({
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

    if (califRes.status === 'fulfilled' && !califRes.value.error) {
      snapshot.calificacionesChofer = extract(califRes, 'calificacion_movilidad').map(c => ({
        id_calificacion: c.id_calificacion,
        id_parada: c.id_parada || 0,
        paciente: c.paciente_nombre || '',
        tutor: c.tutor_nombre || '',
        estrellas_mascota: Number(c.estrellas_mascota) || 5,
        comportamiento_mascota: c.comportamiento_mascota || 'Tranquilo y dócil',
        uso_transportador: c.uso_transportador !== false,
        estrellas_cliente: Number(c.estrellas_cliente) || 5,
        puntualidad_cliente: c.puntualidad_cliente || 'Puntual en puerta',
        comentarios_chofer: c.comentarios_chofer || '',
        fecha: c.fecha ? new Date(c.fecha).toLocaleString('es-PE') : '',
        chofer: c.chofer_nombre || 'Chofer AI Pets'
      }));
    }

    if (sugRes.status === 'fulfilled' && !sugRes.value.error) {
      const estadoInv: Record<string, 'PENDIENTE' | 'REVISADA' | 'APROBADA'> = {
        PENDIENTE: 'PENDIENTE',
        EN_REVISION: 'REVISADA',
        RESUELTO: 'APROBADA'
      };
      snapshot.sugerenciasPersonal = extract(sugRes, 'sugerencia_reclamo').map(s => ({
        id: s.id_sugerencia,
        fecha: s.fecha_creacion ? new Date(s.fecha_creacion).toLocaleString('es-PE') : '',
        area: s.area || 'COUNTER',
        remitente: s.nombre_reporta || 'Personal',
        categoria: s.categoria || 'Servicio Nuevo',
        titulo: s.asunto || '',
        detalle: s.detalle || '',
        prioridad: s.prioridad || 'MEDIA',
        estado: estadoInv[s.estado] || 'PENDIENTE'
      }));
    }

    if (recetasRes.status === 'fulfilled' && !recetasRes.value.error) {
      snapshot.recetasMedicasHCE = extract(recetasRes, 'receta').map(r => ({
        id_receta: r.id_receta,
        id_atencion: r.id_atencion,
        paciente: r.paciente_nombre || '',
        tutor: r.tutor_nombre || '',
        veterinario: r.veterinario_nombre || '',
        colegiaturaCMVP: r.colegiatura_cmvp || '',
        fecha: r.fecha ? new Date(r.fecha).toLocaleString('es-PE') : '',
        indicaciones_generales: r.indicaciones_generales || '',
        detalles: Array.isArray(r.detalles_json) ? r.detalles_json : []
      }));
    }

    if (perfilesRes.status === 'fulfilled' && !perfilesRes.value.error) {
      snapshot.personalPerfiles = extract(perfilesRes, 'perfiles');
    }

    if (sesionesRes.status === 'fulfilled' && !sesionesRes.value.error) {
      snapshot.sesionesPersonal = extract(sesionesRes, 'sesion_personal');
    }

    if (recordatoriosRes.status === 'fulfilled' && !recordatoriosRes.value.error) {
      snapshot.recordatorios = extract(recordatoriosRes, 'recordatorio');
    }

    if (cajaRes.status === 'fulfilled' && !cajaRes.value.error) {
      const sesion = extract(cajaRes, 'caja_sesion')[0];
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
  // CRUD COMPLETO EN SUPABASE (CON NOTIFICACIÓN EN TIEMPO REAL A TODOS LOS ROLES)
  // ========================================================================

  // 1. TUTORES / CLIENTES
  async guardarTutor(c: Partial<ClienteTutor>): Promise<any> {
    const payload = {
      tipo_documento: c.tipoDoc || 'DNI',
      nro_documento: (c.nroDoc || '').trim() || String(Date.now()).slice(-8),
      nombres: (c.nombres || '').trim() || 'Cliente',
      apellidos: (c.apellidos || '').trim() || '-',
      telefono: (c.telefono || '').trim() || '999999999',
      telefono_secundario: c.telefonoSecundario || '',
      email: c.email?.trim() || null,
      direccion: c.direccion || '',
      distrito: c.distrito || 'La Perla',
      referencia_direccion: c.referenciaDireccion || '',
      razon_social: c.razonSocial || '',
      estado: c.estado || 'Activo',
      total_gastado: Number(c.totalGastado) || 0,
      observaciones: c.observaciones || ''
    };
    const { data, error } = await supabase.from('tutor').insert([payload]).select().single();
    if (error) throw error;
    await this.ensureDireccionTutor(data.id_tutor, c.direccion, c.distrito);
    this.notifyChange('tutor');
    return data;
  }

  async actualizarTutor(id: number, c: Partial<ClienteTutor>): Promise<void> {
    const updates: any = {};
    if (c.tipoDoc !== undefined) updates.tipo_documento = c.tipoDoc;
    if (c.nroDoc !== undefined) updates.nro_documento = c.nroDoc;
    if (c.nombres !== undefined) updates.nombres = c.nombres;
    if (c.apellidos !== undefined) updates.apellidos = c.apellidos;
    if (c.telefono !== undefined) updates.telefono = c.telefono;
    if (c.telefonoSecundario !== undefined) updates.telefono_secundario = c.telefonoSecundario;
    if (c.email !== undefined) updates.email = c.email || null;
    if (c.direccion !== undefined) updates.direccion = c.direccion;
    if (c.distrito !== undefined) updates.distrito = c.distrito;
    if (c.referenciaDireccion !== undefined) updates.referencia_direccion = c.referenciaDireccion;
    if (c.razonSocial !== undefined) updates.razon_social = c.razonSocial;
    if (c.estado !== undefined) updates.estado = c.estado;
    if (c.totalGastado !== undefined) updates.total_gastado = Number(c.totalGastado) || 0;
    if (c.observaciones !== undefined) updates.observaciones = c.observaciones;

    const { error } = await supabase.from('tutor').update(updates).eq('id_tutor', id);
    if (error) throw error;
    this.notifyChange('tutor');
  }

  async eliminarTutor(id: number): Promise<void> {
    const { error } = await supabase.from('tutor').delete().eq('id_tutor', id);
    if (error) throw error;
    this.notifyChange('tutor');
  }

  // 2. MASCOTAS
  async guardarMascota(m: Partial<MascotaRegistro>): Promise<any> {
    const { id_tutor } = await this.resolveTutorId(m.tutorNombre, m.tutorDni, m.tutorTelefono, m.direccion, m.distrito);
    const id_raza = await this.resolveRazaId(m.especie, m.raza);
    const sexoChar = (m.sexo || '').toUpperCase().startsWith('H') ? 'H' : 'M';
    const fechaNac = m.fechaNacimiento && /^\d{4}-\d{2}-\d{2}$/.test(m.fechaNacimiento) ? m.fechaNacimiento : null;

    const payload = {
      id_tutor,
      id_raza,
      nombre: (m.nombre || '').trim() || 'Mascota',
      sexo: sexoChar,
      fecha_nacimiento: fechaNac,
      color: m.color || '',
      esterilizado: !!m.esterilizado,
      microchip: m.microchip?.trim() || null,
      activa: m.estado !== 'Inactivo' && m.estado !== 'INACTIVA',
      nro_historia: m.nroHistoria || `HC-${String(Date.now()).slice(-6)}`,
      especie_texto: m.especie || 'CANINO',
      raza_texto: m.raza || 'Mestizo',
      peso_kg: Number(m.pesoKg) || 0,
      edad_aprox: m.edadAprox || '',
      alergias: m.alergias || '',
      foto_url: m.foto || '',
      auto_grooming: !!m.autoGrooming,
      frecuencia_grooming: m.frecuenciaGrooming || '',
      dia_grooming: m.diaGrooming || '',
      notas: m.notas || '',
      estado: m.estado || 'Activo',
      ultimo_triaje: m.ultimoTriaje || null
    };

    const { data, error } = await supabase.from('mascota').insert([payload]).select().single();
    if (error) throw error;
    this.notifyChange('mascota');
    return data;
  }

  async actualizarMascota(id: number, m: Partial<MascotaRegistro>): Promise<void> {
    const updates: any = {};
    if (m.nombre !== undefined) updates.nombre = m.nombre;
    if (m.especie !== undefined) updates.especie_texto = m.especie;
    if (m.raza !== undefined) updates.raza_texto = m.raza;
    if (m.sexo !== undefined) updates.sexo = m.sexo.toUpperCase().startsWith('H') ? 'H' : 'M';
    if (m.color !== undefined) updates.color = m.color;
    if (m.pesoKg !== undefined) updates.peso_kg = Number(m.pesoKg) || 0;
    if (m.edadAprox !== undefined) updates.edad_aprox = m.edadAprox;
    if (m.esterilizado !== undefined) updates.esterilizado = !!m.esterilizado;
    if (m.alergias !== undefined) updates.alergias = m.alergias;
    if (m.notas !== undefined) updates.notas = m.notas;
    if (m.estado !== undefined) {
      updates.estado = m.estado;
      updates.activa = m.estado !== 'Inactivo' && m.estado !== 'INACTIVA';
    }
    if (m.ultimoTriaje !== undefined) updates.ultimo_triaje = m.ultimoTriaje;

    const { error } = await supabase.from('mascota').update(updates).eq('id_mascota', id);
    if (error) throw error;
    this.notifyChange('mascota');
  }

  async eliminarMascota(id: number): Promise<void> {
    const { error } = await supabase.from('mascota').delete().eq('id_mascota', id);
    if (error) throw error;
    this.notifyChange('mascota');
  }

  // 3. CITAS (AGENDA MÉDICA, GROOMING, MOVILIDAD)
  async guardarCita(c: Partial<CitaAgendaCounter>): Promise<any> {
    const id_sede = await this.getDefaultSedeId();
    const id_mascota = await this.resolveMascotaId(c.paciente, c.tutor, c.especie, c.raza, c.telefono);
    const tipoAgenda = (c.tipo || 'MEDICA') as 'MEDICA' | 'GROOMING' | 'MOVILIDAD';
    const id_servicio = await this.resolveServicioId(c.servicio, tipoAgenda);
    const id_responsable = await this.resolveUsuarioId(c.responsable);
    const id_registrado_por = await this.resolveUsuarioId();

    const fechaStr = c.fecha && /^\d{4}-\d{2}-\d{2}$/.test(c.fecha) ? c.fecha : new Date().toISOString().slice(0, 10);
    const rawHora = (c.hora || '09:00').split('-')[0].trim();
    const horaParts = rawHora.split(':');
    const hh = String(horaParts[0] || '09').replace(/\D/g, '').padStart(2, '0').slice(0, 2);
    const mm = String(horaParts[1] || '00').replace(/\D/g, '').padStart(2, '0').slice(0, 2);
    const horaStr = `${hh}:${mm}`;
    const inicioDate = new Date(`${fechaStr}T${/^\d{2}:\d{2}$/.test(horaStr) ? horaStr : '09:00'}:00`);
    const inicioIso = isNaN(inicioDate.getTime()) ? new Date().toISOString() : inicioDate.toISOString();
    const finIso = new Date((isNaN(inicioDate.getTime()) ? Date.now() : inicioDate.getTime()) + 30 * 60000).toISOString();

    const estadoDb = c.estado && ['PROGRAMADA', 'LLEGO', 'EN_ATENCION', 'FINALIZADA', 'CANCELADA', 'NO_ASISTIO'].includes(c.estado)
      ? c.estado
      : 'PROGRAMADA';

    const { data, error } = await supabase.from('cita').insert([{
      id_sede,
      id_mascota,
      id_servicio,
      id_responsable,
      id_registrado_por,
      inicio: inicioIso,
      fin: finIso,
      estado: estadoDb,
      requiere_movilidad: !!c.requiereMovilidad,
      observacion: c.observacion || '',
      tipo_agenda: tipoAgenda,
      fecha_texto: fechaStr,
      hora_texto: c.hora || horaStr,
      paciente_nombre: c.paciente || 'Paciente',
      especie_texto: c.especie || 'Perro',
      raza_texto: c.raza || '',
      tutor_nombre: c.tutor || 'Tutor',
      telefono: c.telefono || '',
      servicio_nombre: c.servicio || 'Servicio Veterinario',
      responsable_nombre: c.responsable || '',
      precio: Number(c.precio) || 0
    }]).select().single();

    if (error) throw error;
    this.notifyChange('cita');
    return data;
  }

  async actualizarCita(id: number, updates: Partial<CitaAgendaCounter>): Promise<void> {
    const patch: any = {};
    if (updates.estado !== undefined) patch.estado = updates.estado;
    if (updates.observacion !== undefined) patch.observacion = updates.observacion;
    if (updates.responsable !== undefined) patch.responsable_nombre = updates.responsable;
    if (updates.servicio !== undefined) patch.servicio_nombre = updates.servicio;
    if (updates.precio !== undefined) patch.precio = Number(updates.precio) || 0;
    if (updates.horaLlegada !== undefined) patch.hora_llegada = updates.horaLlegada ? new Date().toISOString() : null;

    const { error } = await supabase.from('cita').update(patch).eq('id_cita', id);
    if (error) throw error;
    this.notifyChange('cita');
  }

  async eliminarCita(id: number): Promise<void> {
    const { data, error } = await supabase.from('cita').delete().eq('id_cita', id).select('id_cita');
    if (error) {
      if ((error as any)?.code === '23503') {
        await supabase.from('triage').delete().eq('id_cita', id);
        await supabase.from('parada_ruta').update({ id_cita: null }).eq('id_cita', id);
        await supabase.from('ficha_grooming').update({ id_cita: null }).eq('id_cita', id);

        const updAt = await supabase.from('atencion_medica').update({ id_cita: null }).eq('id_cita', id);
        if (updAt.error) {
          // Si id_cita es NOT NULL, borrar solo si no tiene historia clínica escrita
          await supabase
            .from('atencion_medica')
            .delete()
            .eq('id_cita', id)
            .eq('estado', 'ABIERTA');
        }

        const retry = await supabase.from('cita').delete().eq('id_cita', id).select('id_cita');
        if (!retry.error) {
          this.notifyChange('cita');
          return;
        }
        // Si aún existe HCE cerrada vinculada con id_cita NOT NULL, cancelar la cita para conservar HCE sin error
        if ((retry.error as any)?.code === '23503') {
          const cancelRes = await supabase.from('cita').update({ estado: 'CANCELADA' }).eq('id_cita', id);
          if (cancelRes.error) throw cancelRes.error;
          this.notifyChange('cita');
          return;
        }
        throw retry.error;
      }
      throw error;
    }
    if (!data || data.length === 0) {
      throw new Error('No se pudo eliminar la cita de la base de datos (sin permisos o no encontrada).');
    }
    this.notifyChange('cita');
  }

  // 4. SALA DE ESPERA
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
        area_destino: (item.salaAsignada || '').toLowerCase().includes('baño') ? 'GROOMING' : ((item.salaAsignada || '').toLowerCase().includes('movil') ? 'MOVILIDAD' : 'MEDICA'),
        tipo_atencion: item.tipoAtencion || 'Consulta General',
        medico_asignado: item.medicoAsignado || '',
        sala_asignada: item.salaAsignada || 'Área Médica',
        notas: item.notas || '',
        estado: 'EN_ESPERA'
      }])
      .select()
      .single();
    if (error) throw error;
    this.notifyChange('sala_espera');
    return data;
  }

  async actualizarEstadoSalaEspera(
    id: number,
    estadoUi: PacienteSalaEspera['estado'],
    notas?: string,
    extra?: { tipoAtencion?: string; salaAsignada?: string; medicoAsignado?: string }
  ): Promise<void> {
    const map: Record<string, string> = {
      'En espera': 'EN_ESPERA',
      'En atención': 'EN_ATENCION',
      'Atendido': 'ATENDIDO',
      'Cancelado': 'CANCELADO'
    };
    const patch: any = { estado: map[estadoUi] || 'EN_ESPERA' };
    if (estadoUi === 'En atención') patch.hora_llamado = new Date().toISOString();
    if (estadoUi === 'Atendido' || estadoUi === 'Cancelado') patch.hora_fin = new Date().toISOString();
    if (notas !== undefined) patch.notas = notas;
    if (extra?.tipoAtencion !== undefined) patch.tipo_atencion = extra.tipoAtencion;
    if (extra?.salaAsignada !== undefined) {
      patch.sala_asignada = extra.salaAsignada;
      const low = extra.salaAsignada.toLowerCase();
      patch.area_destino = low.includes('baño') || low.includes('grooming')
        ? 'GROOMING'
        : (low.includes('movil') ? 'MOVILIDAD' : 'MEDICA');
    }
    if (extra?.medicoAsignado !== undefined) patch.medico_asignado = extra.medicoAsignado;

    const { error } = await supabase.from('sala_espera').update(patch).eq('id_espera', id);
    if (error) throw error;
    this.notifyChange('sala_espera');
  }

  async eliminarSalaEspera(id: number): Promise<void> {
    const { data, error } = await supabase.from('sala_espera').delete().eq('id_espera', id).select('id_espera');
    if (error) throw error;
    if (!data || data.length === 0) {
      throw new Error('No se pudo eliminar el registro de sala de espera (sin permisos o no encontrado).');
    }
    this.notifyChange('sala_espera');
  }

  // 5. CAJA, MOVIMIENTOS, CUENTAS ACTIVAS Y COMPROBANTES
  async abrirCajaSesion(montoInicial: number): Promise<any> {
    const id_sede = await this.getDefaultSedeId();
    const id_usuario = await this.resolveUsuarioId();
    const { data, error } = await supabase.from('caja_sesion').insert([{
      id_sede,
      id_usuario,
      monto_apertura: Number(montoInicial) || 0,
      estado: 'ABIERTA'
    }]).select().single();
    if (error) throw error;
    this.notifyChange('caja_sesion');
    return data;
  }

  async cerrarCajaSesion(idSesion: number, efectivoContado: number): Promise<void> {
    const { error } = await supabase.from('caja_sesion').update({
      estado: 'CERRADA',
      cierre: new Date().toISOString(),
      efectivo_contado: Number(efectivoContado) || 0
    }).eq('id_caja_sesion', idSesion);
    if (error) throw error;
    this.notifyChange('caja_sesion');
  }

  async registrarMovimientoCaja(mov: {
    id_caja_sesion?: number | null;
    tipo: 'INGRESO' | 'EGRESO';
    canal: 'EFECTIVO' | 'YAPE' | 'PLIN' | 'POS' | 'TRANSFERENCIA';
    motivo: string;
    monto: number;
    usuario_nombre: string;
    comprobante?: string;
  }): Promise<any> {
    const sesionId = mov.id_caja_sesion || (await this.resolveCajaSesionId());
    const canalValid = ['EFECTIVO', 'YAPE', 'PLIN', 'POS', 'TRANSFERENCIA'].includes((mov.canal || '').toUpperCase())
      ? mov.canal.toUpperCase()
      : 'EFECTIVO';
    const { data, error } = await supabase
      .from('caja_movimiento')
      .insert([{
        id_caja_sesion: sesionId,
        tipo: mov.tipo,
        canal: canalValid,
        motivo: mov.motivo.trim(),
        monto: Number(mov.monto) || 0,
        usuario_nombre: mov.usuario_nombre,
        comprobante: mov.comprobante || null
      }])
      .select()
      .single();
    if (error) throw error;
    this.notifyChange('caja_movimiento');
    return data;
  }

  async eliminarMovimientoCaja(id: number): Promise<void> {
    const { error } = await supabase.from('caja_movimiento').delete().eq('id_caja_mov', id);
    if (error) throw error;
    this.notifyChange('caja_movimiento');
  }

  async crearOrdenCobro(cuenta: Partial<CuentaActivaCobro>): Promise<any> {
    const id_sede = await this.getDefaultSedeId();
    const creada_por = await this.resolveUsuarioId();
    const { id_tutor } = await this.resolveTutorId(cuenta.tutor, cuenta.dni);

    const { data, error } = await supabase.from('orden_cobro').insert([{
      id_sede,
      id_tutor,
      creada_por,
      estado: 'PRECARGADA',
      paciente_nombre: cuenta.paciente || 'Paciente',
      tutor_nombre: cuenta.tutor || 'Cliente Mostrador',
      dni: cuenta.dni || '00000000',
      origen: cuenta.origen || 'POS_DIRECTO',
      total: Number(cuenta.total) || 0,
      detalles_json: cuenta.detalles || []
    }]).select().single();

    if (error) throw error;
    this.notifyChange('orden_cobro');
    return data;
  }

  async actualizarEstadoOrdenCobro(idOrden: number, estado: 'PRECARGADA' | 'PAGADA' | 'ANULADA'): Promise<void> {
    const { error } = await supabase.from('orden_cobro').update({ estado }).eq('id_orden', idOrden);
    if (error) throw error;
    this.notifyChange('orden_cobro');
  }

  async actualizarOrdenCobroDetalles(idOrden: number, detalles: any[], total: number): Promise<void> {
    const { error } = await supabase
      .from('orden_cobro')
      .update({ detalles_json: detalles, total: Number(total) || 0 })
      .eq('id_orden', idOrden);
    if (error) throw error;
    this.notifyChange('orden_cobro');
  }

  async registrarComprobante(comp: Partial<ComprobanteEmitido>, idOrdenExistente?: number): Promise<any> {
    const id_sede = await this.getDefaultSedeId();
    const creada_por = await this.resolveUsuarioId();
    const { id_tutor } = await this.resolveTutorId(comp.cliente, comp.docCliente);

    let idOrden = idOrdenExistente;
    if (idOrden) {
      const { data: chk } = await supabase.from('orden_cobro').select('id_orden').eq('id_orden', idOrden).maybeSingle();
      if (!chk?.id_orden) idOrden = undefined;
    }

    if (!idOrden) {
      const { data: orden, error: ordErr } = await supabase.from('orden_cobro').insert([{
        id_sede,
        id_tutor,
        creada_por,
        estado: 'PAGADA',
        paciente_nombre: comp.cliente || 'Cliente Mostrador',
        tutor_nombre: comp.cliente || 'Cliente Mostrador',
        dni: comp.docCliente || '00000000',
        origen: 'POS_DIRECTO',
        total: Number(comp.total) || 0,
        detalles_json: []
      }]).select('id_orden').single();
      if (ordErr) throw ordErr;
      idOrden = orden.id_orden;
    } else {
      await supabase.from('orden_cobro').update({ estado: 'PAGADA' }).eq('id_orden', idOrden);
    }

    const numeroInt = parseInt(String(comp.numero || '').replace(/\D/g, ''), 10) || Math.floor(1000 + Math.random() * 89999);
    const tipoValid = ['BOLETA', 'FACTURA', 'NOTA_VENTA'].includes(comp.tipo || '') ? comp.tipo! : 'BOLETA';
    const { data, error } = await supabase.from('comprobante').insert([{
      id_orden: idOrden,
      tipo: tipoValid,
      serie: (comp.serie || 'B003').slice(0, 4).padEnd(4, '0'),
      numero: numeroInt,
      cliente_nombre: comp.cliente || 'Cliente Mostrador',
      cliente_doc: comp.docCliente || '00000000',
      metodo_pago: comp.metodoPago || 'EFECTIVO',
      total: Number(comp.total) || 0,
      estado: comp.estado || 'EMITIDO'
    }]).select().single();

    if (error) throw error;
    this.notifyChange('comprobante');
    return data;
  }

  async anularComprobante(idComprobante: number): Promise<void> {
    const { error } = await supabase.from('comprobante').update({ estado: 'ANULADO' }).eq('id_comprobante', idComprobante);
    if (error) throw error;
    this.notifyChange('comprobante');
  }

  // 6. PRESUPUESTOS
  async guardarPresupuesto(p: Partial<PresupuestoCirugia>): Promise<any> {
    const id_atencion = await this.resolveAtencionId(null, p.paciente, p.tutor);
    const id_veterinario = await this.resolveUsuarioId(p.veterinario || 'medico');
    const valido = p.validoHasta && /^\d{4}-\d{2}-\d{2}$/.test(p.validoHasta)
      ? p.validoHasta
      : new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
    const estadoValid = ['EMITIDO', 'ACEPTADO', 'RECHAZADO', 'VENCIDO'].includes((p.estado || '').toUpperCase())
      ? (p.estado || 'EMITIDO').toUpperCase()
      : 'EMITIDO';

    const { data, error } = await supabase.from('presupuesto').insert([{
      id_atencion,
      id_veterinario,
      vigente_hasta: valido,
      estado: estadoValid,
      paciente_nombre: p.paciente || 'Paciente',
      tutor_nombre: p.tutor || 'Tutor',
      procedimiento: p.procedimiento || p.cirugia || 'Procedimiento Veterinario',
      veterinario_nombre: p.veterinario || 'Dr. Veterinario AI Pets',
      total: Number(p.total) || 0,
      observaciones: p.observaciones || '',
      terminos_condiciones: p.terminosCondiciones || '',
      items_json: p.items || p.rubros || []
    }]).select().single();

    if (error) throw error;
    this.notifyChange('presupuesto');
    return data;
  }

  async actualizarEstadoPresupuesto(id: number, estado: string): Promise<void> {
    const estadoDb = ['EMITIDO', 'ACEPTADO', 'RECHAZADO', 'VENCIDO'].includes(estado.toUpperCase()) ? estado.toUpperCase() : 'ACEPTADO';
    const { error } = await supabase.from('presupuesto').update({ estado: estadoDb }).eq('id_presupuesto', id);
    if (error) throw error;
    this.notifyChange('presupuesto');
  }

  async actualizarPresupuesto(id: number, p: Partial<PresupuestoCirugia>): Promise<void> {
    const valido = p.validoHasta && /^\d{4}-\d{2}-\d{2}$/.test(p.validoHasta)
      ? p.validoHasta
      : new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
    const estadoValid = ['EMITIDO', 'ACEPTADO', 'RECHAZADO', 'VENCIDO'].includes((p.estado || '').toUpperCase())
      ? (p.estado || 'EMITIDO').toUpperCase()
      : 'EMITIDO';
    const { error } = await supabase.from('presupuesto').update({
      vigente_hasta: valido,
      estado: estadoValid,
      paciente_nombre: p.paciente || 'Paciente',
      tutor_nombre: p.tutor || 'Tutor',
      procedimiento: p.procedimiento || p.cirugia || 'Procedimiento Veterinario',
      veterinario_nombre: p.veterinario || 'Dr. Veterinario AI Pets',
      total: Number(p.total) || 0,
      observaciones: p.observaciones || '',
      terminos_condiciones: p.terminosCondiciones || '',
      items_json: p.items || p.rubros || []
    }).eq('id_presupuesto', id);
    if (error) throw error;
    this.notifyChange('presupuesto');
  }

  async eliminarPresupuesto(id: number): Promise<void> {
    const { error } = await supabase.from('presupuesto').delete().eq('id_presupuesto', id);
    if (error) throw error;
    this.notifyChange('presupuesto');
  }

  // 7. PROVEEDORES Y COMPRAS
  async guardarProveedor(p: Partial<ProveedorEmpresa>): Promise<any> {
    const rucClean = (p.ruc || '').replace(/\D/g, '').padEnd(11, '0').slice(0, 11);
    const { data, error } = await supabase.from('proveedor').insert([{
      ruc: rucClean,
      razon_social: (p.razonSocial || '').trim() || 'Proveedor AI Pets',
      contacto: p.contacto || '',
      telefono: p.telefono || '',
      telefono_fijo: p.telefonoFijo || '',
      email: p.email || '',
      sitio_web: p.sitioWeb || '',
      direccion: p.direccion || '',
      cuenta_bancaria: p.cuentaBancaria || '',
      forma_pago: p.formaPago || '',
      categoria: p.categoria || 'General',
      observaciones: p.observaciones || '',
      activo: p.activo !== false
    }]).select().single();
    if (error) throw error;
    this.notifyChange('proveedor');
    return data;
  }

  async actualizarProveedor(id: number, p: Partial<ProveedorEmpresa>): Promise<void> {
    const patch: any = {};
    if (p.razonSocial !== undefined) patch.razon_social = p.razonSocial;
    if (p.contacto !== undefined) patch.contacto = p.contacto;
    if (p.telefono !== undefined) patch.telefono = p.telefono;
    if (p.email !== undefined) patch.email = p.email;
    if (p.direccion !== undefined) patch.direccion = p.direccion;
    if (p.categoria !== undefined) patch.categoria = p.categoria;
    if (p.activo !== undefined) patch.activo = p.activo;
    const { error } = await supabase.from('proveedor').update(patch).eq('id_proveedor', id);
    if (error) throw error;
    this.notifyChange('proveedor');
  }

  async eliminarProveedor(id: number): Promise<void> {
    const { error } = await supabase.from('proveedor').delete().eq('id_proveedor', id);
    if (error) throw error;
    this.notifyChange('proveedor');
  }

  async actualizarOrdenCompra(id: number, o: Partial<OrdenCompraItem>): Promise<void> {
    const patch: any = {};
    if (o.estado !== undefined) patch.estado = o.estado;
    if (o.proveedor !== undefined) patch.proveedor_nombre = o.proveedor;
    if (o.total !== undefined) patch.total = Number(o.total) || 0;
    if (o.observaciones !== undefined) patch.observaciones = o.observaciones;
    if (o.items !== undefined) patch.items_json = o.items;
    const { error } = await supabase.from('compra').update(patch).eq('id_compra', id);
    if (error) throw error;
    this.notifyChange('compra');
  }

  async eliminarOrdenCompra(id: number): Promise<void> {
    const { error } = await supabase.from('compra').delete().eq('id_compra', id);
    if (error) throw error;
    this.notifyChange('compra');
  }

  async guardarOrdenCompra(o: Partial<OrdenCompraItem>): Promise<any> {
    const id_sede = await this.getDefaultSedeId();
    const id_usuario = await this.resolveUsuarioId();
    const { data: prov } = await supabase.from('proveedor').select('id_proveedor').limit(1).maybeSingle();
    let id_proveedor = prov?.id_proveedor;
    if (!id_proveedor) {
      const createdProv = await this.guardarProveedor({ razonSocial: o.proveedor || 'Proveedor General', ruc: '20555572507' });
      id_proveedor = createdProv.id_proveedor;
    }

    const { data, error } = await supabase.from('compra').insert([{
      id_sede,
      id_proveedor,
      id_usuario,
      nro_documento: o.nroOrden || `OC-${Date.now().toString().slice(-6)}`,
      fecha: o.fecha && /^\d{4}-\d{2}-\d{2}$/.test(o.fecha) ? o.fecha : new Date().toISOString().slice(0, 10),
      nro_orden: o.nroOrden || `OC-${Date.now().toString().slice(-6)}`,
      proveedor_nombre: o.proveedor || 'Proveedor',
      solicitado_por: o.solicitadoPor || '',
      almacen_destino: o.almacenDestino || 'Almacén Principal',
      total: Number(o.total) || 0,
      estado: o.estado || 'PENDIENTE',
      comprobante: o.comprobante || '',
      observaciones: o.observaciones || '',
      items_json: o.items || []
    }]).select().single();

    if (error) throw error;
    this.notifyChange('compra');
    return data;
  }

  // 8. GROOMING
  async guardarFichaGrooming(f: Partial<FichaGrooming>): Promise<any> {
    const id_cita = await this.resolveCitaId(f.id_cita, f.paciente, f.tutor, f.especificacion_corte || 'Baño y Corte', 'GROOMING');
    const id_groomer = await this.resolveUsuarioId(f.groomerNombre || 'grooming');

    const { data: existing } = await supabase.from('ficha_grooming').select('id_ficha').eq('id_cita', id_cita).maybeSingle();
    if (existing?.id_ficha) {
      await this.actualizarFichaGrooming(existing.id_ficha, f);
      return existing;
    }

    const { data, error } = await supabase.from('ficha_grooming').insert([{
      id_cita,
      id_groomer,
      especificacion_corte: f.especificacion_corte || 'Baño Estético',
      indicaciones_recepcion: f.indicaciones_recepcion || '',
      estado: f.estado || 'EN_ESPERA',
      paciente_nombre: f.paciente || 'Paciente',
      especie_texto: f.especie || 'Perro',
      raza_texto: f.raza || '',
      tutor_nombre: f.tutor || 'Tutor',
      telefono: f.telefono || '',
      groomer_nombre: f.groomerNombre || 'Groomer AI Pets',
      estacion: f.estacion || 'En Canil',
      hora_cita: f.horaCita || '',
      hora_llegada: f.horaLlegada || ''
    }]).select().single();

    if (error) throw error;
    this.notifyChange('ficha_grooming');
    return data;
  }

  async actualizarFichaGrooming(idFicha: number, updates: Partial<FichaGrooming>): Promise<void> {
    const patch: any = {};
    if (updates.estado !== undefined) patch.estado = updates.estado;
    if (updates.estacion !== undefined) patch.estacion = updates.estacion;
    if (updates.especificacion_corte !== undefined) patch.especificacion_corte = updates.especificacion_corte;
    if (updates.indicaciones_recepcion !== undefined) patch.indicaciones_recepcion = updates.indicaciones_recepcion;
    if (updates.estado === 'EN_PROCESO') patch.hora_inicio = new Date().toISOString();
    if (updates.estado === 'LISTO_ENTREGA' || updates.estado === 'ENTREGADO') patch.hora_fin = new Date().toISOString();

    const { error } = await supabase.from('ficha_grooming').update(patch).eq('id_ficha', idFicha);
    if (error) throw error;
    this.notifyChange('ficha_grooming');
  }

  async guardarIncidenciaGrooming(inc: Partial<IncidenciaGrooming>): Promise<any> {
    let id_ficha = inc.id_ficha;
    if (!id_ficha || id_ficha > 1000000000) {
      const ficha = await this.guardarFichaGrooming({ paciente: inc.paciente || 'Paciente', tutor: 'Tutor' });
      id_ficha = ficha.id_ficha;
    }
    const id_usuario = await this.resolveUsuarioId(inc.groomerNombre || 'grooming');

    const { data, error } = await supabase.from('incidencia_grooming').insert([{
      id_ficha,
      id_usuario,
      descripcion: inc.descripcion || '',
      paciente_nombre: inc.paciente || 'Paciente',
      groomer_nombre: inc.groomerNombre || 'Groomer',
      tipo: inc.tipo || 'OBSERVACION',
      severidad: inc.severidad || 'LEVE'
    }]).select().single();

    if (error) throw error;
    this.notifyChange('incidencia_grooming');
    return data;
  }

  async actualizarIncidenciaGrooming(id: number, updates: Partial<IncidenciaGrooming>): Promise<void> {
    const patch: any = {};
    if (updates.tipo !== undefined) patch.tipo = updates.tipo;
    if (updates.severidad !== undefined) patch.severidad = updates.severidad;
    if (updates.descripcion !== undefined) patch.descripcion = updates.descripcion;
    const { error } = await supabase.from('incidencia_grooming').update(patch).eq('id_incidencia', id);
    if (error) throw error;
    this.notifyChange('incidencia_grooming');
  }

  async eliminarIncidenciaGrooming(id: number): Promise<void> {
    const { error } = await supabase.from('incidencia_grooming').delete().eq('id_incidencia', id);
    if (error) throw error;
    this.notifyChange('incidencia_grooming');
  }

  // 9. MÉDICO HCE & LABORATORIO & INSTITUCIONES
  async guardarAtencionMedica(a: Partial<AtencionMedicaHCE>): Promise<any> {
    const id_veterinario = await this.resolveUsuarioId(a.veterinarioNombre || 'medico');
    const isExistingById = !!(a.id_atencion && a.id_atencion > 0 && a.id_atencion < 1000000000);

    const payloadBase: any = {
      id_veterinario,
      peso_kg: a.triaje?.peso_kg ?? null,
      temperatura_c: a.triaje?.temperatura_c ?? null,
      anamnesis: a.anamnesis || '',
      examen_fisico: a.examen_fisico || '',
      diagnostico: a.diagnostico_presuntivo || '',
      tratamiento_evolucion: a.tratamiento_evolucion || '',
      estado: a.estado || 'ABIERTA',
      fin: a.estado === 'CERRADA' ? new Date().toISOString() : null,
      paciente_nombre: a.paciente || 'Paciente',
      tutor_nombre: a.tutor || 'Tutor',
      especie_texto: a.especie || 'Perro',
      raza_texto: a.raza || '',
      telefono: a.telefono || '',
      veterinario_nombre: a.veterinarioNombre || 'Dr. Veterinario AI Pets',
      colegiatura_cmvp: a.colegiaturaCMVP || 'CMVP',
      triaje_json: a.triaje || null,
      diagnostico_definitivo: a.diagnostico_definitivo || ''
    };

    if (isExistingById) {
      const { data, error } = await supabase
        .from('atencion_medica')
        .update(payloadBase)
        .eq('id_atencion', a.id_atencion!)
        .select()
        .single();
      if (error) throw error;
      this.notifyChange('atencion_medica');
      return data;
    }

    const id_cita = await this.resolveCitaId(a.id_cita, a.paciente, a.tutor, 'Consulta Médica', 'MEDICA');
    const { data: existingByCita } = await supabase.from('atencion_medica').select('id_atencion').eq('id_cita', id_cita).maybeSingle();

    if (existingByCita?.id_atencion) {
      // Crear una nueva cita para permitir múltiples entradas en la historia clínica del mismo paciente
      const id_cita_nueva = await this.resolveCitaId(null, a.paciente, a.tutor, (a as any).tipo || 'Consulta Médica', 'MEDICA');
      const { data, error } = await supabase.from('atencion_medica').insert([{ ...payloadBase, id_cita: id_cita_nueva }]).select().single();
      if (error) throw error;
      this.notifyChange('atencion_medica');
      return data;
    }

    const { data, error } = await supabase.from('atencion_medica').insert([{ ...payloadBase, id_cita }]).select().single();
    if (error) throw error;
    this.notifyChange('atencion_medica');
    return data;
  }

  async eliminarAtencionMedica(idAtencion: number): Promise<void> {
    const { data, error } = await supabase
      .from('atencion_medica')
      .delete()
      .eq('id_atencion', idAtencion)
      .select('id_atencion');
    if (error) throw error;
    if (!data || data.length === 0) {
      throw new Error('No se pudo eliminar el registro clínico (sin permisos o no encontrado).');
    }
    this.notifyChange('atencion_medica');
  }

  async guardarRecetaMedica(r: Partial<RecetaMedicaHCE>): Promise<any> {
    const id_atencion = await this.resolveAtencionId(r.id_atencion, r.paciente, r.tutor);
    if (r.id_receta && r.id_receta < 1000000000) {
      const { data, error } = await supabase
        .from('receta')
        .update({
          indicaciones_generales: r.indicaciones_generales || '',
          detalles_json: r.detalles || []
        })
        .eq('id_receta', r.id_receta)
        .select()
        .single();
      if (error) throw error;
      this.notifyChange('receta');
      return data;
    }

    const { data, error } = await supabase
      .from('receta')
      .insert([{
        id_atencion,
        indicaciones_generales: r.indicaciones_generales || '',
        paciente_nombre: r.paciente || 'Paciente',
        tutor_nombre: r.tutor || 'Tutor',
        veterinario_nombre: r.veterinario || 'Médico Veterinario',
        colegiatura_cmvp: r.colegiaturaCMVP || 'CMVP',
        detalles_json: r.detalles || []
      }])
      .select()
      .single();
    if (error) throw error;
    this.notifyChange('receta');
    return data;
  }

  async guardarExamenLaboratorio(ex: Partial<ExamenLaboratorioHCE>): Promise<any> {
    const id_atencion = await this.resolveAtencionId(ex.id_atencion, ex.paciente, ex.tutor);
    const id_tipo_examen = await this.resolveTipoExamenId(ex.tipo_examen);

    const { data, error } = await supabase.from('examen_laboratorio').insert([{
      id_atencion,
      id_tipo_examen,
      resultado: ex.resultado || null,
      fecha_resultado: ex.resultado ? new Date().toISOString() : null,
      paciente_nombre: ex.paciente || 'Paciente',
      tutor_nombre: ex.tutor || 'Tutor',
      tutor_dni: ex.tutorDni || '',
      tutor_telefono: ex.tutorTelefono || '',
      tipo_examen_nombre: ex.tipo_examen || 'Examen Clínico',
      categoria: ex.categoria || 'HEMATOLOGÍA',
      institucion_derivada: ex.institucion_derivada || '',
      ordenado_por: ex.ordenado_por || 'Médico Veterinario',
      motivo_atencion: ex.motivo_atencion || '',
      descripcion_caso: ex.descripcion_caso || '',
      diagnosticos_json: ex.diagnosticos || [],
      archivo_url: ex.archivo_url || '',
      archivo_nombre: ex.archivo_nombre || '',
      archivo_tamano: ex.archivo_tamano || '',
      archivo_tipo: ex.archivo_tipo || '',
      estado: ex.estado || 'SOLICITADO'
    }]).select().single();

    if (error) throw error;
    this.notifyChange('examen_laboratorio');
    return data;
  }

  async actualizarExamenLaboratorio(idExamen: number, updates: Partial<ExamenLaboratorioHCE>): Promise<void> {
    const patch: any = {};
    if (updates.tipo_examen !== undefined) patch.tipo_examen_nombre = updates.tipo_examen;
    if (updates.categoria !== undefined) patch.categoria = updates.categoria;
    if (updates.institucion_derivada !== undefined) patch.institucion_derivada = updates.institucion_derivada;
    if (updates.ordenado_por !== undefined) patch.ordenado_por = updates.ordenado_por;
    if (updates.motivo_atencion !== undefined) patch.motivo_atencion = updates.motivo_atencion;
    if (updates.descripcion_caso !== undefined) patch.descripcion_caso = updates.descripcion_caso;
    if (updates.diagnosticos !== undefined) patch.diagnosticos_json = updates.diagnosticos;
    if (updates.resultado !== undefined) {
      patch.resultado = updates.resultado;
      patch.fecha_resultado = new Date().toISOString();
    }
    if (updates.estado !== undefined) patch.estado = updates.estado;
    if (updates.archivo_url !== undefined) patch.archivo_url = updates.archivo_url;
    if (updates.archivo_nombre !== undefined) patch.archivo_nombre = updates.archivo_nombre;
    if (updates.archivo_tamano !== undefined) patch.archivo_tamano = updates.archivo_tamano;
    if (updates.archivo_tipo !== undefined) patch.archivo_tipo = updates.archivo_tipo;

    const { error } = await supabase.from('examen_laboratorio').update(patch).eq('id_examen', idExamen);
    if (error) throw error;
    this.notifyChange('examen_laboratorio');
  }

  async eliminarExamenLaboratorio(idExamen: number): Promise<void> {
    const { error } = await supabase.from('examen_laboratorio').delete().eq('id_examen', idExamen);
    if (error) throw error;
    this.notifyChange('examen_laboratorio');
  }

  async actualizarInstitucion(id: number, inst: Partial<InstitucionReferencia>): Promise<void> {
    const patch: any = {};
    if (inst.nombre !== undefined) patch.nombre = inst.nombre;
    if (inst.tipo !== undefined) patch.tipo = inst.tipo;
    if (inst.ruc !== undefined) patch.ruc = inst.ruc.replace(/\D/g, '').padEnd(11, '0').slice(0, 11);
    if (inst.direccion !== undefined) patch.direccion = inst.direccion;
    if (inst.distrito !== undefined) patch.distrito = inst.distrito;
    if (inst.contacto !== undefined) patch.contacto = inst.contacto;
    if (inst.telefono !== undefined) patch.telefono = inst.telefono;
    if (inst.email !== undefined) patch.email = inst.email;
    if (inst.servicios_convenio !== undefined) patch.servicios_convenio = inst.servicios_convenio;
    if (inst.activo !== undefined) patch.activo = inst.activo;
    const { error } = await supabase.from('institucion_convenio').update(patch).eq('id_institucion', id);
    if (error) throw error;
    this.notifyChange('institucion_convenio');
  }

  async guardarInstitucion(inst: Partial<InstitucionReferencia>): Promise<any> {
    const rucClean = (inst.ruc || '').replace(/\D/g, '').padEnd(11, '0').slice(0, 11);
    const { data, error } = await supabase.from('institucion_convenio').insert([{
      ruc: rucClean,
      nombre: (inst.nombre || '').trim() || 'Institución',
      tipo: inst.tipo || 'LABORATORIO',
      direccion: inst.direccion || '',
      distrito: inst.distrito || '',
      contacto: inst.contacto || '',
      telefono: inst.telefono || '',
      email: inst.email || '',
      servicios_convenio: inst.servicios_convenio || '',
      activo: inst.activo !== false
    }]).select().single();
    if (error) throw error;
    this.notifyChange('institucion_convenio');
    return data;
  }

  async eliminarInstitucion(id: number): Promise<void> {
    const { error } = await supabase.from('institucion_convenio').delete().eq('id_institucion', id);
    if (error) throw error;
    this.notifyChange('institucion_convenio');
  }

  // 10. MOVILIDAD / CHOFER
  async guardarParadaRuta(p: Partial<ParadaHojaRuta>): Promise<any> {
    const id_ruta = await this.resolveRutaId();
    const id_cita = await this.resolveCitaId(p.id_cita, p.paciente, p.tutor, p.servicio_origen || 'Movilidad Pet Taxi', 'MOVILIDAD');
    const { id_direccion } = await this.resolveTutorId(p.tutor, undefined, p.telefono, p.direccion, p.distrito);

    const estadoDb = p.estado === 'ENTREGADO' ? 'COMPLETADA' : (p.estado === 'CANCELADO' ? 'FALLIDA' : (p.estado === 'EN_CAMINO' ? 'EN_CAMINO' : 'PENDIENTE'));

    const { data, error } = await supabase.from('parada_ruta').insert([{
      id_ruta,
      id_cita,
      id_direccion: id_direccion || 1,
      tipo: p.tipo === 'ENTREGA' ? 'ENTREGA' : 'RECOJO',
      orden: Number(p.orden) || 1,
      estado: estadoDb,
      observacion: p.indicaciones_counter || '',
      paciente_nombre: p.paciente || 'Paciente',
      especie_texto: p.especie || 'Perro',
      raza_texto: p.raza || '',
      tutor_nombre: p.tutor || 'Tutor',
      telefono: p.telefono || '',
      direccion_texto: p.direccion || '',
      distrito: p.distrito || 'La Perla',
      referencia: p.referencia || '',
      servicio_origen: p.servicio_origen || 'Movilidad Pet Taxi',
      monto_cobro: Number(p.monto_cobro) || 0,
      estado_pago: p.estado_pago || 'PENDIENTE_COBRO',
      metodo_pago: p.metodo_pago || null,
      nro_operacion: p.nro_operacion || null,
      indicaciones_counter: p.indicaciones_counter || ''
    }]).select().single();

    if (error) throw error;
    this.notifyChange('parada_ruta');
    return data;
  }

  async actualizarParadaRuta(idParada: number, updates: Partial<ParadaHojaRuta>): Promise<void> {
    const patch: any = {};
    if (updates.estado !== undefined) {
      patch.estado = updates.estado === 'ENTREGADO' ? 'COMPLETADA'
        : (updates.estado === 'CANCELADO' ? 'FALLIDA'
        : (updates.estado === 'EN_CAMINO' || updates.estado === 'EN_PUERTA' || updates.estado === 'A_BORDO' ? 'EN_CAMINO' : 'PENDIENTE'));
      if (updates.estado === 'ENTREGADO') patch.hora_real = new Date().toISOString();
    }
    if (updates.estado_pago !== undefined) patch.estado_pago = updates.estado_pago;
    if (updates.metodo_pago !== undefined) patch.metodo_pago = updates.metodo_pago;
    if (updates.nro_operacion !== undefined) patch.nro_operacion = updates.nro_operacion;
    if (updates.monto_cobro !== undefined) patch.monto_cobro = Number(updates.monto_cobro) || 0;
    if (updates.indicaciones_counter !== undefined) patch.indicaciones_counter = updates.indicaciones_counter;

    const { error } = await supabase.from('parada_ruta').update(patch).eq('id_parada', idParada);
    if (error) throw error;
    this.notifyChange('parada_ruta');
  }

  async guardarCalificacionMovilidad(cal: Partial<CalificacionViajeInDrive>): Promise<any> {
    const { data, error } = await supabase.from('calificacion_movilidad').insert([{
      id_parada: cal.id_parada && cal.id_parada < 1000000000 ? cal.id_parada : null,
      paciente_nombre: cal.paciente || 'Paciente',
      tutor_nombre: cal.tutor || 'Tutor',
      estrellas_mascota: Number(cal.estrellas_mascota) || 5,
      comportamiento_mascota: cal.comportamiento_mascota || 'Tranquilo y dócil',
      uso_transportador: cal.uso_transportador !== false,
      estrellas_cliente: Number(cal.estrellas_cliente) || 5,
      puntualidad_cliente: cal.puntualidad_cliente || 'Puntual en puerta',
      comentarios_chofer: cal.comentarios_chofer || '',
      chofer_nombre: cal.chofer || 'Chofer AI Pets'
    }]).select().single();
    if (error) throw error;
    this.notifyChange('calificacion_movilidad');
    return data;
  }

  async eliminarParadaRuta(idParada: number): Promise<void> {
    const { error } = await supabase.from('parada_ruta').delete().eq('id_parada', idParada);
    if (error) throw error;
    this.notifyChange('parada_ruta');
  }

  async actualizarCalificacionMovilidad(id: number, cal: Partial<CalificacionViajeInDrive>): Promise<void> {
    const patch: any = {};
    if (cal.estrellas_mascota !== undefined) patch.estrellas_mascota = Number(cal.estrellas_mascota) || 5;
    if (cal.comportamiento_mascota !== undefined) patch.comportamiento_mascota = cal.comportamiento_mascota;
    if (cal.uso_transportador !== undefined) patch.uso_transportador = !!cal.uso_transportador;
    if (cal.estrellas_cliente !== undefined) patch.estrellas_cliente = Number(cal.estrellas_cliente) || 5;
    if (cal.puntualidad_cliente !== undefined) patch.puntualidad_cliente = cal.puntualidad_cliente;
    if (cal.comentarios_chofer !== undefined) patch.comentarios_chofer = cal.comentarios_chofer;
    const { error } = await supabase.from('calificacion_movilidad').update(patch).eq('id_calificacion', id);
    if (error) throw error;
    this.notifyChange('calificacion_movilidad');
  }

  async eliminarCalificacionMovilidad(id: number): Promise<void> {
    const { error } = await supabase.from('calificacion_movilidad').delete().eq('id_calificacion', id);
    if (error) throw error;
    this.notifyChange('calificacion_movilidad');
  }

  // 11. SUGERENCIAS Y RECLAMOS
  async crearSugerencia(s: {
    tipo?: 'SUGERENCIA' | 'QUEJA' | 'RECLAMO' | 'FELICITACION';
    area?: string;
    categoria?: string;
    prioridad?: string;
    asunto: string;
    detalle: string;
    nombre_reporta: string;
  }): Promise<any> {
    const id_sede = await this.getDefaultSedeId();
    const { data, error } = await supabase
      .from('sugerencia_reclamo')
      .insert([{
        id_sede,
        tipo: s.tipo || 'SUGERENCIA',
        area: s.area || 'COUNTER',
        categoria: s.categoria || 'Servicio Nuevo',
        prioridad: s.prioridad || 'MEDIA',
        asunto: s.asunto.trim(),
        detalle: s.detalle.trim(),
        nombre_reporta: s.nombre_reporta
      }])
      .select()
      .single();
    if (error) throw error;
    this.notifyChange('sugerencia_reclamo');
    return data;
  }

  async actualizarSugerencia(id: number, s: {
    area?: string;
    categoria?: string;
    prioridad?: string;
    asunto?: string;
    detalle?: string;
    estado?: 'PENDIENTE' | 'REVISADA' | 'APROBADA';
  }): Promise<void> {
    const map: Record<string, string> = {
      PENDIENTE: 'PENDIENTE',
      REVISADA: 'EN_REVISION',
      APROBADA: 'RESUELTO'
    };
    const patch: any = {};
    if (s.area !== undefined) patch.area = s.area;
    if (s.categoria !== undefined) patch.categoria = s.categoria;
    if (s.prioridad !== undefined) patch.prioridad = s.prioridad;
    if (s.asunto !== undefined) patch.asunto = s.asunto.trim();
    if (s.detalle !== undefined) patch.detalle = s.detalle.trim();
    if (s.estado !== undefined) {
      patch.estado = map[s.estado] || 'PENDIENTE';
      patch.fecha_respuesta = new Date().toISOString();
    }
    const { error } = await supabase
      .from('sugerencia_reclamo')
      .update(patch)
      .eq('id_sugerencia', id);
    if (error) throw error;
    this.notifyChange('sugerencia_reclamo');
  }

  async actualizarEstadoSugerencia(id: number, estadoUi: 'PENDIENTE' | 'REVISADA' | 'APROBADA'): Promise<void> {
    await this.actualizarSugerencia(id, { estado: estadoUi });
  }

  async eliminarSugerencia(id: number): Promise<void> {
    const { error } = await supabase.from('sugerencia_reclamo').delete().eq('id_sugerencia', id);
    if (error) throw error;
    this.notifyChange('sugerencia_reclamo');
  }

  // 12. DESCUENTO DE STOCK EN PRODUCTOS AL VENDER EN POS
  async descontarStockProducto(idProducto: string | number, cantidad: number): Promise<void> {
    const rawId = String(idProducto).replace(/^p-/, '');
    const numericId = Number(rawId);
    if (!Number.isFinite(numericId) || numericId <= 0) return;

    const { data: row } = await supabase.from('productos').select('id, stock').eq('id', numericId).maybeSingle();
    if (!row) return;
    const nuevoStock = Math.max(0, (Number(row.stock) || 0) - (Number(cantidad) || 1));
    await supabase
      .from('productos')
      .update({ stock: nuevoStock, disponible: nuevoStock > 0 })
      .eq('id', numericId);
    this.notifyChange('productos');
  }
}
