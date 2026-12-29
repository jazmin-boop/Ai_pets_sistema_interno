import { Injectable, NgZone, inject } from '@angular/core';
import { Subject } from 'rxjs';
import { SupabaseInternalService } from './supabase/supabase-internal.service';
import { 
  MascotaRegistro, 
  ClienteTutor, 
  CitaAgendaCounter, 
  CartItemPOS, 
  CuentaActivaCobro, 
  ComprobanteEmitido, 
  PresupuestoCirugia, 
  MovimientoCajaFlujo, 
  ProveedorEmpresa, 
  OrdenCompraItem,
  FichaGrooming,
  IncidenciaGrooming,
  AtencionMedicaHCE,
  TriajeSignosVitales,
  RecetaMedicaHCE,
  ExamenLaboratorioHCE,
  InstitucionReferencia,
  OrdenClinicaCargo,
  ParadaHojaRuta,
  CalificacionViajeInDrive,
  PacienteSalaEspera
} from '../models/counter-panel.models';

@Injectable({
  providedIn: 'root'
})
export class CounterStateService {
  private ngZone = inject(NgZone);
  public supabaseInternal = inject(SupabaseInternalService);
  public cajaSesionIdActual: number | null = null;
  public sincronizadoConSupabase = false;
  public isSyncing = false;
  private pendingResync = false;
  private lastSnapDigest = '';
  public readonly stateUpdated$ = new Subject<void>();
  public readonly syncError$ = new Subject<string>();
  public medicoMotivoActivo: { paciente: string; servicios: string[] } | null = null;

  // ========================================================
  // 0. CONTROL DIARIO DE APERTURA Y CIERRE DE CAJA (09:00 - 18:00)
  // ========================================================
  cajaEstado: 'ABIERTA' | 'CERRADA' = 'CERRADA';
  cajaAperturaFecha: string | null = null;
  cajaMontoApertura = 150;
  cajaBloqueoFechaHora: string | null = null;
  cuentaParaCobrarPOS: CuentaActivaCobro | null = null;
  private cajaCerradaManualHoy = false;
  private cajaAbiertaManualFueraHorario = false;

  constructor() {
    this.evaluarHorarioAutomaticoCaja();
    this.ngZone.runOutsideAngular(() => {
      setInterval(() => this.evaluarHorarioAutomaticoCaja(), 30000);
    });
    this.supabaseInternal.onSyncNeeded$.subscribe((ent) => {
      if (!this.hasActiveStaffSession()) return;
      if (ent === 'poll' && (!this.sincronizadoConSupabase || this.isSyncing)) return;
      this.hidratarDesdeSupabase(ent === 'poll');
    });
  }

  private hasActiveStaffSession(): boolean {
    try {
      return !!localStorage.getItem('aipets_supabase_session');
    } catch {
      return false;
    }
  }

  private reportSyncError(contexto: string, e: any): false {
    const msg = e?.message || e?.error_description || 'Error de conexión o permisos en Supabase';
    console.error(`[Supabase Sync Error - ${contexto}]:`, e);
    this.ngZone.run(() => {
      this.syncError$.next(`Error al guardar ${contexto}: ${msg}`);
    });
    return false;
  }

  personalPerfiles: any[] = [];
  sesionesPersonal: any[] = [];
  recordatorios: any[] = [];

  /**
   * Hidrata TODOS los módulos operativos con los datos reales de Supabase (PostgreSQL).
   */
  async hidratarDesdeSupabase(silentIfUnchanged = false): Promise<void> {
    if (!this.hasActiveStaffSession()) return;
    if (this.isSyncing) {
      this.pendingResync = true;
      return;
    }
    this.isSyncing = true;
    this.pendingResync = false;
    try {
      const snap = await this.supabaseInternal.cargarTodo();
      const digest = JSON.stringify([
        snap.citas?.length, snap.citas?.[0]?.id, snap.citas?.[0]?.estado,
        snap.salaEspera?.length, snap.salaEspera?.[0]?.id, snap.salaEspera?.[0]?.estado,
        snap.clientes?.length, snap.mascotas?.length,
        snap.cuentasActivas?.length, snap.comprobantes?.length, snap.movimientosCaja?.length,
        snap.fichasGrooming?.length, snap.fichasGrooming?.[0]?.estado,
        snap.atencionesMedicasHCE?.length, snap.recetasMedicasHCE?.length,
        snap.examenesLaboratorioHCE?.length, snap.hojaRutaChofer?.length,
        snap.sugerenciasPersonal?.length
      ]);
      if (silentIfUnchanged && this.sincronizadoConSupabase && digest === this.lastSnapDigest) {
        return;
      }
      this.lastSnapDigest = digest;

      this.ngZone.run(() => {
        if (snap.clientes) this.clientes = snap.clientes;
        if (snap.mascotas) this.mascotas = snap.mascotas;
        if (snap.citas) this.citas = snap.citas;
        if (snap.salaEspera) this.salaEspera = snap.salaEspera;
        if (snap.cuentasActivas) this.cuentasActivas = snap.cuentasActivas;
        if (snap.comprobantes) this.comprobantes = snap.comprobantes;
        if (snap.movimientosCaja) this.movimientosCaja = snap.movimientosCaja;
        if (snap.proveedores) this.proveedores = snap.proveedores;
        if (snap.ordenesCompra) this.ordenesCompra = snap.ordenesCompra;
        if (snap.fichasGrooming) this.fichasGrooming = snap.fichasGrooming;
        if (snap.incidenciasGrooming) this.incidenciasGrooming = snap.incidenciasGrooming;
        if (snap.atencionesMedicasHCE) this.atencionesMedicasHCE = snap.atencionesMedicasHCE;
        if (snap.recetasMedicasHCE) this.recetasMedicasHCE = snap.recetasMedicasHCE;
        if (snap.examenesLaboratorioHCE) this.examenesLaboratorioHCE = snap.examenesLaboratorioHCE;
        if (snap.institucionesReferencia) this.institucionesReferencia = snap.institucionesReferencia;
        if (snap.presupuestos) this.presupuestos = snap.presupuestos;
        if (snap.hojaRutaChofer) this.hojaRutaChofer = snap.hojaRutaChofer;
        if (snap.calificacionesChofer) this.calificacionesInDrive = snap.calificacionesChofer;
        if (snap.sugerenciasPersonal) this.sugerenciasPersonal = snap.sugerenciasPersonal;
        if (snap.personalPerfiles) this.personalPerfiles = snap.personalPerfiles;
        if (snap.sesionesPersonal) this.sesionesPersonal = snap.sesionesPersonal;
        if (snap.recordatorios) this.recordatorios = snap.recordatorios;
        if (snap.cajaSesionActiva) {
          this.cajaSesionIdActual = snap.cajaSesionActiva.id_caja_sesion;
          this.cajaEstado = snap.cajaSesionActiva.estado;
          this.cajaMontoApertura = snap.cajaSesionActiva.monto_apertura;
          if (this.cajaEstado === 'ABIERTA') {
            this.cajaAperturaFecha = this.getFechaHoyISO();
          }
        }
        this.sincronizadoConSupabase = true;
        this.stateUpdated$.next();
      });
    } catch (e) {
      console.warn('Error al hidratar estado desde Supabase:', e);
    } finally {
      this.isSyncing = false;
      if (this.pendingResync) {
        this.pendingResync = false;
        this.hidratarDesdeSupabase();
      }
    }
  }

  getFechaHoyISO(): string {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  formatearFechaHora(d: Date = new Date()): string {
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    let hours = d.getHours();
    const mins = String(d.getMinutes()).padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12 || 12;
    return `${day}-${month}-${year} ${String(hours).padStart(2, '0')}:${mins} ${ampm}`;
  }

  estaDentroHorarioCaja(d: Date = new Date()): boolean {
    const h = d.getHours();
    return h >= 9 && h < 18;
  }

  evaluarHorarioAutomaticoCaja(): void {
    const hoy = this.getFechaHoyISO();
    const ahora = new Date();
    const enHorario = this.estaDentroHorarioCaja(ahora);

    if (this.cajaAperturaFecha && this.cajaAperturaFecha !== hoy) {
      this.cajaCerradaManualHoy = false;
      this.cajaAbiertaManualFueraHorario = false;
    }

    if (enHorario) {
      if (!this.cajaCerradaManualHoy && (this.cajaEstado !== 'ABIERTA' || this.cajaAperturaFecha !== hoy)) {
        this.cajaEstado = 'ABIERTA';
        this.cajaAperturaFecha = hoy;
        if (!this.cajaMontoApertura) this.cajaMontoApertura = 150;
        this.cajaBloqueoFechaHora = null;
      }
    } else {
      if (!this.cajaAbiertaManualFueraHorario) {
        if (this.cajaEstado === 'ABIERTA' || !this.cajaBloqueoFechaHora) {
          this.cajaEstado = 'CERRADA';
          this.cajaBloqueoFechaHora = this.formatearFechaHora(ahora);
        }
      }
    }
  }

  get esCajaAbiertaHoy(): boolean {
    return this.cajaEstado === 'ABIERTA' && this.cajaAperturaFecha === this.getFechaHoyISO();
  }

  abrirCajaHoy(montoInicial: number): void {
    this.cajaMontoApertura = Math.max(0, Number(montoInicial) || 0);
    this.cajaAperturaFecha = this.getFechaHoyISO();
    this.cajaEstado = 'ABIERTA';
    this.cajaCerradaManualHoy = false;
    this.cajaAbiertaManualFueraHorario = !this.estaDentroHorarioCaja();
    this.cajaBloqueoFechaHora = null;

    this.supabaseInternal.abrirCajaSesion(this.cajaMontoApertura)
      .then(s => { if (s?.id_caja_sesion) this.cajaSesionIdActual = s.id_caja_sesion; })
      .catch(err => console.warn('No se pudo abrir caja en Supabase:', err));
  }

  cerrarCajaHoy(efectivoContado?: number): void {
    this.cajaEstado = 'CERRADA';
    this.cajaCerradaManualHoy = true;
    this.cajaAbiertaManualFueraHorario = false;
    this.cajaBloqueoFechaHora = this.formatearFechaHora(new Date());

    if (this.cajaSesionIdActual) {
      this.supabaseInternal.cerrarCajaSesion(this.cajaSesionIdActual, efectivoContado ?? this.cajaMontoApertura)
        .catch(err => console.warn('No se pudo cerrar caja en Supabase:', err));
    }
  }

  // ========================================================
  // HELPERS DE PERSISTENCIA EN SUPABASE PARA TODOS LOS ROLES
  // ========================================================
  async syncGuardarCliente(c: ClienteTutor): Promise<void> {
    try {
      const saved = await this.supabaseInternal.guardarTutor(c);
      if (saved?.id_tutor) c.id = saved.id_tutor;
    } catch (e) { console.warn('Sync tutor error:', e); }
  }

  async syncActualizarCliente(c: ClienteTutor): Promise<void> {
    try {
      await this.supabaseInternal.actualizarTutor(c.id, c);
    } catch (e) { console.warn('Sync update tutor error:', e); }
  }

  async syncEliminarCliente(id: number): Promise<void> {
    try {
      await this.supabaseInternal.eliminarTutor(id);
    } catch (e) { console.warn('Sync delete tutor error:', e); }
  }

  async syncGuardarMascota(m: MascotaRegistro): Promise<void> {
    try {
      const saved = await this.supabaseInternal.guardarMascota(m);
      if (saved?.id_mascota) m.id = saved.id_mascota;
    } catch (e) { console.warn('Sync mascota error:', e); }
  }

  async syncActualizarMascota(m: MascotaRegistro): Promise<void> {
    try {
      await this.supabaseInternal.actualizarMascota(m.id, m);
    } catch (e) { console.warn('Sync update mascota error:', e); }
  }

  async syncEliminarMascota(id: number): Promise<void> {
    try {
      await this.supabaseInternal.eliminarMascota(id);
    } catch (e) { console.warn('Sync delete mascota error:', e); }
  }

  async syncGuardarCita(c: CitaAgendaCounter): Promise<boolean> {
    try {
      const saved = await this.supabaseInternal.guardarCita(c);
      if (saved?.id_cita) c.id = saved.id_cita;
      this.stateUpdated$.next();
      return true;
    } catch (e) {
      return this.reportSyncError('cita', e);
    }
  }

  async syncActualizarCita(id: number, updates: Partial<CitaAgendaCounter>): Promise<boolean> {
    try {
      await this.supabaseInternal.actualizarCita(id, updates);
      this.stateUpdated$.next();
      return true;
    } catch (e) {
      return this.reportSyncError('cita', e);
    }
  }

  async syncEliminarCita(id: number): Promise<boolean> {
    try {
      await this.supabaseInternal.eliminarCita(id);
      this.citas = this.citas.filter(c => c.id !== id);
      this.stateUpdated$.next();
      return true;
    } catch (e) {
      return this.reportSyncError('cita', e);
    }
  }

  async syncGuardarSalaEspera(item: PacienteSalaEspera): Promise<boolean> {
    try {
      const saved = await this.supabaseInternal.registrarSalaEspera(item);
      if (saved?.id_espera) item.id = saved.id_espera;
      this.stateUpdated$.next();
      return true;
    } catch (e) {
      return this.reportSyncError('sala de espera', e);
    }
  }

  async syncActualizarSalaEspera(
    id: number,
    estado: PacienteSalaEspera['estado'],
    notas?: string,
    extra?: { tipoAtencion?: string; salaAsignada?: string; medicoAsignado?: string }
  ): Promise<boolean> {
    try {
      await this.supabaseInternal.actualizarEstadoSalaEspera(id, estado, notas, extra);
      this.stateUpdated$.next();
      return true;
    } catch (e) {
      return this.reportSyncError('sala de espera', e);
    }
  }

  async syncEliminarSalaEspera(id: number): Promise<boolean> {
    try {
      await this.supabaseInternal.eliminarSalaEspera(id);
      this.salaEspera = this.salaEspera.filter(s => s.id !== id);
      this.stateUpdated$.next();
      return true;
    } catch (e) {
      return this.reportSyncError('sala de espera', e);
    }
  }

  /**
   * Elimina una cita médica y limpia o ajusta su respaldo en Sala de Espera
   * para que desaparezca de Dashboard Médico y Citas de Hoy sin afectar Grooming/Movilidad.
   */
  async syncEliminarCitaMedicaCompleta(target: {
    id: number;
    paciente: string;
    tutor?: string;
    origen?: 'CITA' | 'SALA';
    idSala?: number;
  }): Promise<boolean> {
    const pacKey = (target.paciente || '').trim().toLowerCase();
    const tutKey = (target.tutor || '').trim().toLowerCase();

    if (target.origen !== 'SALA') {
      const ok = await this.syncEliminarCita(target.id);
      if (!ok) return false;
    }

    const citasExtra = this.citas.filter(
      c => c.id !== target.id &&
           c.tipo === 'MEDICA' &&
           (c.paciente || '').trim().toLowerCase() === pacKey &&
           (!tutKey || (c.tutor || '').trim().toLowerCase() === tutKey)
    );
    for (const ce of citasExtra) {
      await this.syncEliminarCita(ce.id);
    }

    const salasMatch = this.salaEspera.filter(s => {
      if (target.origen === 'SALA' && s.id === target.id) return true;
      if (target.idSala && s.id === target.idSala) return true;
      const area = (s.salaAsignada || '').toLowerCase();
      const esMedica = area.includes('médica') || area.includes('medica') || (!area.includes('baño') && !area.includes('grooming') && !area.includes('movil'));
      return esMedica &&
        (s.paciente || '').trim().toLowerCase() === pacKey &&
        (!tutKey || (s.propietario || '').trim().toLowerCase() === tutKey);
    });

    for (const s of salasMatch) {
      const area = (s.salaAsignada || '').toLowerCase();
      const tieneOtraArea = area.includes('baño') || area.includes('grooming') || area.includes('movil');
      if (tieneOtraArea) {
        const partesArea = (s.salaAsignada || '')
          .split('+')
          .map(x => x.trim())
          .filter(x => x && !x.toLowerCase().includes('médica') && !x.toLowerCase().includes('medica'));
        const nuevaSala = partesArea.join(' + ') || (area.includes('baño') ? 'Área de Baño' : 'Movilidad');
        s.salaAsignada = nuevaSala;
        await this.syncActualizarSalaEspera(s.id, s.estado, s.notas, { salaAsignada: nuevaSala });
      } else {
        await this.syncEliminarSalaEspera(s.id);
      }
    }

    this.stateUpdated$.next();
    return true;
  }

  async syncGuardarCuentaActiva(cuenta: CuentaActivaCobro): Promise<void> {
    try {
      const saved = await this.supabaseInternal.crearOrdenCobro(cuenta);
      if (saved?.id_orden) cuenta.id_orden = saved.id_orden;
    } catch (e) { console.warn('Sync orden_cobro error:', e); }
  }

  async syncEstadoCuentaActiva(idOrden: number, estado: 'PRECARGADA' | 'PAGADA' | 'ANULADA'): Promise<void> {
    try {
      await this.supabaseInternal.actualizarEstadoOrdenCobro(idOrden, estado);
    } catch (e) { console.warn('Sync update orden_cobro error:', e); }
  }

  async syncActualizarOrdenCobroDetalles(cuenta: CuentaActivaCobro): Promise<void> {
    try {
      if (cuenta.id_orden && cuenta.id_orden < 1000000000) {
        await this.supabaseInternal.actualizarOrdenCobroDetalles(cuenta.id_orden, cuenta.detalles, cuenta.total);
      } else {
        await this.syncGuardarCuentaActiva(cuenta);
      }
    } catch (e) { console.warn('Sync detalles orden_cobro error:', e); }
  }

  async syncGuardarComprobante(comp: ComprobanteEmitido, idOrdenExistente?: number): Promise<void> {
    try {
      const saved = await this.supabaseInternal.registrarComprobante(comp, idOrdenExistente);
      if (saved?.id_comprobante) comp.id = saved.id_comprobante;
    } catch (e) { console.warn('Sync comprobante error:', e); }
  }

  async syncAnularComprobante(id: number): Promise<void> {
    try {
      await this.supabaseInternal.anularComprobante(id);
    } catch (e) { console.warn('Sync anular comprobante error:', e); }
  }

  async syncGuardarMovimientoCaja(mov: MovimientoCajaFlujo): Promise<void> {
    try {
      const saved = await this.supabaseInternal.registrarMovimientoCaja({
        id_caja_sesion: this.cajaSesionIdActual,
        tipo: mov.tipo,
        canal: mov.canal,
        motivo: mov.motivo,
        monto: mov.monto,
        usuario_nombre: mov.usuario,
        comprobante: mov.comprobante
      });
      if (saved?.id_caja_mov) mov.id = saved.id_caja_mov;
    } catch (e) { console.warn('Sync caja_movimiento error:', e); }
  }

  async syncEliminarMovimientoCaja(id: number): Promise<void> {
    try {
      await this.supabaseInternal.eliminarMovimientoCaja(id);
    } catch (e) { console.warn('Sync delete caja_movimiento error:', e); }
  }

  async syncGuardarPresupuesto(p: PresupuestoCirugia): Promise<void> {
    try {
      const saved = await this.supabaseInternal.guardarPresupuesto(p);
      if (saved?.id_presupuesto) p.id = saved.id_presupuesto;
    } catch (e) { console.warn('Sync presupuesto error:', e); }
  }

  async syncEstadoPresupuesto(id: number, estado: string): Promise<void> {
    try {
      await this.supabaseInternal.actualizarEstadoPresupuesto(id, estado);
    } catch (e) { console.warn('Sync update presupuesto error:', e); }
  }

  async syncActualizarPresupuesto(p: PresupuestoCirugia): Promise<void> {
    try {
      await this.supabaseInternal.actualizarPresupuesto(p.id, p);
    } catch (e) { console.warn('Sync update presupuesto full error:', e); }
  }

  async syncEliminarPresupuesto(id: number): Promise<void> {
    try {
      await this.supabaseInternal.eliminarPresupuesto(id);
    } catch (e) { console.warn('Sync delete presupuesto error:', e); }
  }

  async syncGuardarProveedor(p: ProveedorEmpresa): Promise<void> {
    try {
      const saved = await this.supabaseInternal.guardarProveedor(p);
      if (saved?.id_proveedor) p.id = saved.id_proveedor;
    } catch (e) { console.warn('Sync proveedor error:', e); }
  }

  async syncActualizarProveedor(p: ProveedorEmpresa): Promise<void> {
    try {
      await this.supabaseInternal.actualizarProveedor(p.id, p);
    } catch (e) { console.warn('Sync update proveedor error:', e); }
  }

  async syncEliminarProveedor(id: number): Promise<void> {
    try {
      await this.supabaseInternal.eliminarProveedor(id);
    } catch (e) { console.warn('Sync delete proveedor error:', e); }
  }

  async syncGuardarOrdenCompra(o: OrdenCompraItem): Promise<void> {
    try {
      const saved = await this.supabaseInternal.guardarOrdenCompra(o);
      if (saved?.id_compra) o.id = saved.id_compra;
    } catch (e) { console.warn('Sync compra error:', e); }
  }

  async syncActualizarOrdenCompra(o: OrdenCompraItem): Promise<void> {
    try {
      await this.supabaseInternal.actualizarOrdenCompra(o.id, o);
    } catch (e) { console.warn('Sync update compra error:', e); }
  }

  async syncEliminarOrdenCompra(id: number): Promise<void> {
    try {
      await this.supabaseInternal.eliminarOrdenCompra(id);
    } catch (e) { console.warn('Sync delete compra error:', e); }
  }

  async syncGuardarFichaGrooming(f: FichaGrooming): Promise<boolean> {
    try {
      const saved = await this.supabaseInternal.guardarFichaGrooming(f);
      if (saved?.id_ficha) f.id_ficha = saved.id_ficha;
      this.stateUpdated$.next();
      return true;
    } catch (e) {
      return this.reportSyncError('ficha grooming', e);
    }
  }

  async syncActualizarFichaGrooming(idFicha: number, updates: Partial<FichaGrooming>): Promise<void> {
    try {
      await this.supabaseInternal.actualizarFichaGrooming(idFicha, updates);
    } catch (e) { console.warn('Sync update ficha_grooming error:', e); }
  }

  async syncGuardarIncidenciaGrooming(inc: IncidenciaGrooming): Promise<void> {
    try {
      const saved = await this.supabaseInternal.guardarIncidenciaGrooming(inc);
      if (saved?.id_incidencia) inc.id_incidencia = saved.id_incidencia;
    } catch (e) { console.warn('Sync incidencia_grooming error:', e); }
  }

  async syncActualizarIncidenciaGrooming(id: number, updates: Partial<IncidenciaGrooming>): Promise<void> {
    try {
      await this.supabaseInternal.actualizarIncidenciaGrooming(id, updates);
    } catch (e) { console.warn('Sync update incidencia_grooming error:', e); }
  }

  async syncEliminarIncidenciaGrooming(id: number): Promise<void> {
    try {
      await this.supabaseInternal.eliminarIncidenciaGrooming(id);
    } catch (e) { console.warn('Sync delete incidencia_grooming error:', e); }
  }

  async syncGuardarAtencionMedica(a: AtencionMedicaHCE): Promise<boolean> {
    try {
      const saved = await this.supabaseInternal.guardarAtencionMedica(a);
      if (saved?.id_atencion) a.id_atencion = saved.id_atencion;
      this.stateUpdated$.next();
      return true;
    } catch (e) {
      return this.reportSyncError('atención médica', e);
    }
  }

  async syncEliminarAtencionMedica(idAtencion: number): Promise<boolean> {
    try {
      await this.supabaseInternal.eliminarAtencionMedica(idAtencion);
      this.atencionesMedicasHCE = this.atencionesMedicasHCE.filter(a => a.id_atencion !== idAtencion);
      this.stateUpdated$.next();
      return true;
    } catch (e) {
      return this.reportSyncError('historia clínica', e);
    }
  }

  async syncGuardarReceta(r: RecetaMedicaHCE): Promise<void> {
    try {
      const saved = await this.supabaseInternal.guardarRecetaMedica(r);
      if (saved?.id_receta) r.id_receta = saved.id_receta;
    } catch (e) { console.warn('Sync receta error:', e); }
  }

  async syncGuardarExamenLab(ex: ExamenLaboratorioHCE): Promise<void> {
    try {
      const saved = await this.supabaseInternal.guardarExamenLaboratorio(ex);
      if (saved?.id_examen) ex.id_examen = saved.id_examen;
    } catch (e) { console.warn('Sync examen_laboratorio error:', e); }
  }

  async syncActualizarExamenLab(idExamen: number, updates: Partial<ExamenLaboratorioHCE>): Promise<void> {
    try {
      await this.supabaseInternal.actualizarExamenLaboratorio(idExamen, updates);
    } catch (e) { console.warn('Sync update examen_laboratorio error:', e); }
  }

  async syncEliminarExamenLab(idExamen: number): Promise<void> {
    try {
      await this.supabaseInternal.eliminarExamenLaboratorio(idExamen);
    } catch (e) { console.warn('Sync delete examen_laboratorio error:', e); }
  }

  async syncGuardarInstitucion(inst: InstitucionReferencia): Promise<void> {
    try {
      const saved = await this.supabaseInternal.guardarInstitucion(inst);
      if (saved?.id_institucion) inst.id_institucion = saved.id_institucion;
    } catch (e) { console.warn('Sync institucion error:', e); }
  }

  async syncActualizarInstitucion(inst: InstitucionReferencia): Promise<void> {
    try {
      await this.supabaseInternal.actualizarInstitucion(inst.id_institucion, inst);
    } catch (e) { console.warn('Sync update institucion error:', e); }
  }

  async syncEliminarInstitucion(id: number): Promise<void> {
    try {
      await this.supabaseInternal.eliminarInstitucion(id);
    } catch (e) { console.warn('Sync delete institucion error:', e); }
  }

  async syncGuardarParadaRuta(p: ParadaHojaRuta): Promise<boolean> {
    try {
      const saved = await this.supabaseInternal.guardarParadaRuta(p);
      if (saved?.id_parada) p.id_parada = saved.id_parada;
      this.stateUpdated$.next();
      return true;
    } catch (e) {
      return this.reportSyncError('ruta movilidad', e);
    }
  }

  async syncActualizarParadaRuta(idParada: number, updates: Partial<ParadaHojaRuta>): Promise<void> {
    try {
      await this.supabaseInternal.actualizarParadaRuta(idParada, updates);
    } catch (e) { console.warn('Sync update parada_ruta error:', e); }
  }

  async syncEliminarParadaRuta(idParada: number): Promise<void> {
    try {
      await this.supabaseInternal.eliminarParadaRuta(idParada);
    } catch (e) { console.warn('Sync delete parada_ruta error:', e); }
  }

  async syncGuardarCalificacionViaje(cal: CalificacionViajeInDrive): Promise<void> {
    try {
      const saved = await this.supabaseInternal.guardarCalificacionMovilidad(cal);
      if (saved?.id_calificacion) cal.id_calificacion = saved.id_calificacion;
    } catch (e) { console.warn('Sync calificacion_movilidad error:', e); }
  }

  async syncActualizarCalificacionViaje(cal: CalificacionViajeInDrive): Promise<void> {
    try {
      await this.supabaseInternal.actualizarCalificacionMovilidad(cal.id_calificacion, cal);
    } catch (e) { console.warn('Sync update calificacion_movilidad error:', e); }
  }

  async syncEliminarCalificacionViaje(id: number): Promise<void> {
    try {
      await this.supabaseInternal.eliminarCalificacionMovilidad(id);
    } catch (e) { console.warn('Sync delete calificacion_movilidad error:', e); }
  }

  async syncCrearSugerencia(sug: any): Promise<void> {
    try {
      const saved = await this.supabaseInternal.crearSugerencia({
        tipo: 'SUGERENCIA',
        area: sug.area,
        categoria: sug.categoria,
        prioridad: sug.prioridad,
        asunto: sug.titulo,
        detalle: sug.detalle,
        nombre_reporta: sug.remitente
      });
      if (saved?.id_sugerencia) sug.id = saved.id_sugerencia;
    } catch (e) { console.warn('Sync sugerencia error:', e); }
  }

  async syncActualizarSugerencia(sug: any): Promise<void> {
    try {
      await this.supabaseInternal.actualizarSugerencia(sug.id, {
        area: sug.area,
        categoria: sug.categoria,
        prioridad: sug.prioridad,
        asunto: sug.titulo,
        detalle: sug.detalle,
        estado: sug.estado
      });
    } catch (e) { console.warn('Sync update sugerencia error:', e); }
  }

  async syncEliminarSugerencia(id: number): Promise<void> {
    try {
      await this.supabaseInternal.eliminarSugerencia(id);
    } catch (e) { console.warn('Sync delete sugerencia error:', e); }
  }

  async syncDescontarStockProducto(idProducto: string | number, cantidad: number): Promise<void> {
    try {
      await this.supabaseInternal.descontarStockProducto(idProducto, cantidad);
    } catch (e) { console.warn('Sync stock producto error:', e); }
  }

  // ========================================================
  // 1. PACIENTES: MASCOTAS Y CLIENTES (100% SUPABASE EN TIEMPO REAL)
  // ========================================================
  mascotas: MascotaRegistro[] = [];

  clientes: ClienteTutor[] = [];

  // ========================================================
  // 2. AGENDAS (Citas Médicas, Grooming, Movilidad)
  // ========================================================
  citas: CitaAgendaCounter[] = [];

  // ========================================================
  // 3. CAJA: CUENTAS ACTIVAS PRECARGADAS
  // ========================================================
  cuentaActivaFiltroId: number | null = null;
  cuentasActivas: CuentaActivaCobro[] = [];

  // Comprobantes emitidos
  comprobantes: ComprobanteEmitido[] = [];

  // Presupuestos
  presupuestos: PresupuestoCirugia[] = [];

  // Entradas y Salidas de Caja (Tipo Yape / Efectivo)
  movimientosCaja: MovimientoCajaFlujo[] = [];

  // ========================================================
  // 4. PRODUCTOS: PROVEEDORES Y ÓRDENES DE COMPRA
  // ========================================================
  proveedores: ProveedorEmpresa[] = [];

  ordenesCompra: OrdenCompraItem[] = [];

  // Servicios oficiales disponibles para agendar citas rápidas
  serviciosDisponiblesCita = [
    { nombre: 'CONSULTA PERLA', area: 'MEDICA', precio: 20 },
    { nombre: 'Consulta San Jose', area: 'MEDICA', precio: 20 },
    { nombre: 'CONSULTA NOCTURNA', area: 'MEDICA', precio: 70 },
    { nombre: 'CONSULTA DE REVISION', area: 'MEDICA', precio: 35 },
    { nombre: 'VACUNA SEXTUPLE', area: 'MEDICA', precio: 80 },
    { nombre: 'VACUNA TRIPLE FELINA', area: 'MEDICA', precio: 50 },
    { nombre: 'VACUNA DE RABIA', area: 'MEDICA', precio: 30 },
    { nombre: 'BAÑO SIMPLE RAZA PEQUEÑA', area: 'GROOMING', precio: 25 },
    { nombre: 'BAÑO SIMPLE RAZA MEDIANA', area: 'GROOMING', precio: 35 },
    { nombre: 'BAÑO SIMPLE RAZA GRANDE PELO LARGO', area: 'GROOMING', precio: 45 },
    { nombre: 'BAÑO MEDICADO RAZA GRANDE', area: 'GROOMING', precio: 45 },
    { nombre: 'BAÑO + RAPADO RAZA GRANDE (motoso)', area: 'GROOMING', precio: 75 },
    { nombre: 'BAÑO SIMPLE GATO', area: 'GROOMING', precio: 30 },
    { nombre: 'DESLANADO', area: 'GROOMING', precio: 20 },
    { nombre: 'CORTE DE PELO', area: 'GROOMING', precio: 25 },
    { nombre: 'ESTERILIZACION +ANESTESIA INHALATORIA + TRATAMIENTO DEL DIA', area: 'MEDICA', precio: 850 },
    { nombre: 'CASTRACION', area: 'MEDICA', precio: 200 },
    { nombre: 'Profilaxis de perro', area: 'MEDICA', precio: 250 },
    { nombre: 'OTOHEMATOMA + ANESTESIA INHALATORIA', area: 'MEDICA', precio: 550 },
    { nombre: 'MOVILIDAD (1)', area: 'MOVILIDAD', precio: 10 },
    { nombre: 'MOVILIDAD (2)', area: 'MOVILIDAD', precio: 12 },
    { nombre: 'MOVILIDAD (3)', area: 'MOVILIDAD', precio: 15 }
  ];

  // ========================================================
  // 5. GROOMING (ficha_grooming e incidencia_grooming en Supabase)
  // ========================================================
  fichasGrooming: FichaGrooming[] = [];

  incidenciasGrooming: IncidenciaGrooming[] = [];

  // ========================================================
  // 6. HISTORIA CLÍNICA ELECTRÓNICA & TRIAJE (atencion_medica, receta, examen_laboratorio)
  // ========================================================
  atencionesMedicasHCE: AtencionMedicaHCE[] = [];

  recetasMedicasHCE: RecetaMedicaHCE[] = [];

  examenesLaboratorioHCE: ExamenLaboratorioHCE[] = [];

  galeriaMascotas: {
    id: number;
    paciente: string;
    nombre: string;
    tipoArchivo: string;
    area: string;
    fecha: string;
    tamano: string;
    descripcion: string;
    previewUrl?: string;
  }[] = [];

  historialClinicoExtra: {
    id: number;
    paciente: string;
    tipo: string;
    fecha: string;
    motivo: string;
    anamnesis: string;
    examenClinico: string;
    veterinario: string;
    triaje: {
      peso: number;
      temperatura: number;
      fc: number;
      fr: number;
      condicion: string;
    };
  }[] = [];

  institucionesReferencia: InstitucionReferencia[] = [];

  ordenesClinicasCargos: OrdenClinicaCargo[] = [];

  // ==========================================
  // SALA DE ESPERA (sala_espera en Supabase)
  // ==========================================
  salaEspera: PacienteSalaEspera[] = [];

  // ========================================================
  // 6. CHOFER: HOJA DE RUTA DIARIA, RECOJOS Y ENTREGAS
  // ========================================================
  hojaRutaChofer: ParadaHojaRuta[] = [];

  calificacionesInDrive: CalificacionViajeInDrive[] = [];

  /** Devuelve las mascotas atendidas en el día (HCE del día o citas médicas en atención/finalizadas hoy). */
  getMascotasAtendidasHoy(): MascotaRegistro[] {
    const ahora = new Date();
    const hoyISO = `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, '0')}-${String(ahora.getDate()).padStart(2, '0')}`;
    const hoyDMY = `${String(ahora.getDate()).padStart(2, '0')}/${String(ahora.getMonth() + 1).padStart(2, '0')}/${ahora.getFullYear()}`;

    const nombresAtendidos = new Set<string>();

    for (const a of this.atencionesMedicasHCE) {
      const fechaAtencion = (a.inicio || '').split(' ')[0];
      if (!fechaAtencion || fechaAtencion === hoyDMY) {
        if (a.paciente) nombresAtendidos.add(a.paciente.trim().toLowerCase());
      }
    }

    for (const c of this.citas) {
      if (
        c.tipo === 'MEDICA' &&
        c.fecha === hoyISO &&
        (c.estado === 'EN_ATENCION' || c.estado === 'FINALIZADA')
      ) {
        if (c.paciente) nombresAtendidos.add(c.paciente.trim().toLowerCase());
      }
    }

    return this.mascotas.filter(m => m.nombre && nombresAtendidos.has(m.nombre.trim().toLowerCase()));
  }

  /** Sugerencias enviadas por las 4 áreas al Administrador (sugerencia_reclamo en Supabase) */
  sugerenciasPersonal: {
    id: number;
    fecha: string;
    area: 'COUNTER' | 'MEDICO' | 'GROOMING' | 'MOVILIDAD';
    remitente: string;
    categoria: 'Servicio Nuevo' | 'Producto / Insumo' | 'Mejora Operativa' | 'Equipamiento';
    titulo: string;
    detalle: string;
    prioridad: 'ALTA' | 'MEDIA' | 'BAJA';
    estado: 'PENDIENTE' | 'REVISADA' | 'APROBADA';
  }[] = [];

  /** Resumen unificado de ingresos en tiempo real desde Supabase */
  get resumenIngresosModulos() {
    const emitidos = (this.comprobantes || []).filter(c => c.estado !== 'ANULADO');
    const anulados = (this.comprobantes || []).filter(c => c.estado === 'ANULADO');
    const totalComprobantesDia = emitidos.reduce((s, c) => s + (c.total || 0), 0);

    const boletasDia = emitidos.filter(c => c.tipo === 'BOLETA').length;
    const facturasDia = emitidos.filter(c => c.tipo === 'FACTURA').length;
    const notasDia = emitidos.filter(c => c.tipo === 'NOTA_VENTA').length;

    const movs = this.movimientosCaja || [];
    const ingresosMovDia = movs.filter(m => m.tipo === 'INGRESO').reduce((s, m) => s + (m.monto || 0), 0);
    const egresosMovDia = movs.filter(m => m.tipo === 'EGRESO').reduce((s, m) => s + (m.monto || 0), 0);

    const cuentasPend = (this.cuentasActivas || []).filter(c => c.estado === 'PRECARGADA');
    const porCobrarMonto = cuentasPend.reduce((s, c) => s + (Number(c.total) || 0), 0);

    const citasMedicas = (this.citas || []).filter(c => c.tipo === 'MEDICA');
    const medPacientesDia = Math.max(
      citasMedicas.filter(c => c.estado === 'FINALIZADA' || c.estado === 'EN_ATENCION').length,
      (this.atencionesMedicasHCE || []).length
    );
    const medIngresosDia = citasMedicas
      .filter(c => c.estado === 'FINALIZADA' || c.estado === 'EN_ATENCION')
      .reduce((s, c) => s + (Number(c.precio) || 0), 0);

    const citasGrooming = (this.citas || []).filter(c => c.tipo === 'GROOMING' && c.estado !== 'CANCELADA');
    const groomServiciosDia = citasGrooming.length;
    const groomIngresosDia = citasGrooming.reduce((s, c) => s + (Number(c.precio) || 0), 0);

    const movIngresosDia = movs
      .filter(m => m.tipo === 'INGRESO' && (m.usuario.toLowerCase().includes('chofer') || m.usuario.toLowerCase().includes('movilidad')))
      .reduce((s, m) => s + (m.monto || 0), 0);
    const movViajesDia = (this.hojaRutaChofer || []).length;

    return {
      pos: {
        dia: totalComprobantesDia,
        semana: totalComprobantesDia,
        mes: totalComprobantesDia,
        ventasDia: emitidos.length,
        ventasSemana: emitidos.length,
        ventasMes: emitidos.length
      },
      comprobantes: {
        dia: totalComprobantesDia,
        semana: totalComprobantesDia,
        mes: totalComprobantesDia,
        boletasDia,
        facturasDia,
        notasDia,
        anuladosDia: anulados.length
      },
      cuentas: {
        porCobrarMonto,
        porCobrarCant: cuentasPend.length,
        cobradoDia: totalComprobantesDia,
        cobradoSemana: totalComprobantesDia,
        cobradoMes: totalComprobantesDia
      },
      movimientos: {
        ingresosDia: ingresosMovDia,
        egresosDia: egresosMovDia,
        netoDia: ingresosMovDia - egresosMovDia,
        ingresosSemana: ingresosMovDia,
        egresosSemana: egresosMovDia,
        ingresosMes: ingresosMovDia,
        egresosMes: egresosMovDia
      },
      medico: {
        ingresosDia: medIngresosDia,
        ingresosSemana: medIngresosDia,
        ingresosMes: medIngresosDia,
        pacientesDia: medPacientesDia,
        pacientesSemana: medPacientesDia,
        pacientesMes: medPacientesDia
      },
      grooming: {
        ingresosDia: groomIngresosDia,
        ingresosSemana: groomIngresosDia,
        ingresosMes: groomIngresosDia,
        serviciosDia: groomServiciosDia,
        serviciosSemana: groomServiciosDia,
        serviciosMes: groomServiciosDia
      },
      movilidad: {
        ingresosDia: movIngresosDia,
        ingresosSemana: movIngresosDia,
        ingresosMes: movIngresosDia,
        viajesDia: movViajesDia,
        viajesSemana: movViajesDia,
        viajesMes: movViajesDia
      }
    };
  }
}
