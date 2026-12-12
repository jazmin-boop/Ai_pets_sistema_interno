import { Injectable } from '@angular/core';
import { supabase } from '../supabase/supabase.config';

export interface CirugiaOpcion {
  id: string;
  nombre: string;
  categoria: string;
  tiempoAprox?: string;
  requiereAyuno?: boolean;
}

export interface SolicitudPresupuesto {
  id?: string | number;
  userId?: string;
  clienteNombre: string;
  telefono: string;
  direccion?: string;
  nombreMascota: string;
  tipoCirugia: string;
  descripcion?: string;
  sede: string;
  sedeTelefono: string;
  estado?: 'pendiente' | 'contactado' | 'cotizado' | 'cerrado';
  createdAt?: string;
}

export interface SolicitudServicio {
  id: string | number;
  tipo: 'grooming' | 'cirugias' | 'citas' | 'movilidad';
  dni?: string;
  clienteNombre: string;
  telefono: string;
  direccion: string;
  nombreMascota: string;
  sede: string;
  sedeTelefono: string;
  fecha?: string;
  hora?: string;
  subtipoServicio?: string; // Ej: "Baño Simple", "Corte de Raza + Baño"
  requiereMovilidad?: boolean;
  descripcion?: string;
  estado: 'pendiente' | 'confirmado' | 'atendido' | 'cancelado';
  createdAt: string;
}

export interface MascotaCliente {
  id?: string;
  nombre: string;
  especie: 'perro' | 'gato' | 'otro';
  raza?: string;
  edad?: string;
  peso?: number | string;
  observaciones?: string;
}

// Catálogo base de cirugías veterinarias
export const CIRUGIAS_CATALOGO_DEFAULT: CirugiaOpcion[] = [
  { id: 'esterilizacion_canina', nombre: 'Esterilización / Castración Canina', categoria: 'Preventiva', tiempoAprox: '2 - 3 hrs', requiereAyuno: true },
  { id: 'esterilizacion_felina', nombre: 'Esterilización / Castración Felina', categoria: 'Preventiva', tiempoAprox: '1 - 2 hrs', requiereAyuno: true },
  { id: 'profilaxis_dental', nombre: 'Profilaxis Dental Quirúrgica', categoria: 'Odontología', tiempoAprox: '1 - 2 hrs', requiereAyuno: true },
  { id: 'traumatologia_fractura', nombre: 'Cirugía Traumatológica / Osteosíntesis', categoria: 'Traumatología', tiempoAprox: '3 - 5 hrs', requiereAyuno: true },
  { id: 'cesarea_emergencia', nombre: 'Cesárea de Emergencia / Programada', categoria: 'Obstetricia', tiempoAprox: '2 - 3 hrs', requiereAyuno: false },
  { id: 'extirpacion_nodulo', nombre: 'Extirpación de Tumores / Nódulos', categoria: 'Oncología', tiempoAprox: '2 - 4 hrs', requiereAyuno: true },
  { id: 'limpieza_quirurgica', nombre: 'Limpieza Quirúrgica de Heridas Complejas', categoria: 'Cirugía General', tiempoAprox: '1 hr', requiereAyuno: true },
  { id: 'urologia_calculos', nombre: 'Cistotomía / Extracción de Cálculos', categoria: 'Urología', tiempoAprox: '2 - 3 hrs', requiereAyuno: true },
  { id: 'oftalmologia_tercer_parpado', nombre: 'Cirugía Ocular (Ojo de Cereza / Entropión)', categoria: 'Oftalmología', tiempoAprox: '1 - 2 hrs', requiereAyuno: true },
  { id: 'otra_cirugia', nombre: 'Otra Intervención Quirúrgica (Evaluación previa)', categoria: 'General', tiempoAprox: 'A coordinar', requiereAyuno: true },
];

const SOLICITUDES_STORAGE_KEY = 'aipets_solicitudes_servicios_todas';

@Injectable({
  providedIn: 'root'
})
export class ServiciosService {
  
  /**
   * Obtiene la lista de cirugías desde Supabase si existe la tabla, o retorna el catálogo por defecto
   */
  async getCirugias(): Promise<CirugiaOpcion[]> {
    try {
      const { data, error } = await supabase
        .from('servicios_cirugias')
        .select('*')
        .order('nombre', { ascending: true });

      if (error || !data || data.length === 0) {
        return CIRUGIAS_CATALOGO_DEFAULT;
      }

      return data.map((d: any) => ({
        id: String(d.id),
        nombre: d.nombre,
        categoria: d.categoria || 'Cirugía General',
        tiempoAprox: d.tiempo_aprox || '',
        requiereAyuno: !!d.requiere_ayuno
      }));
    } catch {
      return CIRUGIAS_CATALOGO_DEFAULT;
    }
  }

  /**
   * Guarda una solicitud de cualquier servicio (Grooming, Cirugía, Consulta, Movilidad)
   */
  async registrarServicio(solicitud: Partial<SolicitudServicio>): Promise<SolicitudServicio> {
    const nueva: SolicitudServicio = {
      id: solicitud.id || 'SRV-' + Date.now().toString(36).toUpperCase(),
      tipo: solicitud.tipo || 'grooming',
      dni: solicitud.dni?.trim() || '',
      clienteNombre: solicitud.clienteNombre?.trim() || 'Cliente AI Pets',
      telefono: solicitud.telefono?.trim() || '',
      direccion: solicitud.direccion?.trim() || '',
      nombreMascota: solicitud.nombreMascota?.trim() || '',
      sede: solicitud.sede || 'La Perla',
      sedeTelefono: solicitud.sedeTelefono || '51924843960',
      fecha: solicitud.fecha || new Date().toISOString().split('T')[0],
      hora: solicitud.hora || '10:00 AM',
      subtipoServicio: solicitud.subtipoServicio || '',
      requiereMovilidad: !!solicitud.requiereMovilidad,
      descripcion: solicitud.descripcion?.trim() || '',
      estado: 'pendiente',
      createdAt: new Date().toISOString()
    };

    // 1. Guardar en almacenamiento local para acceso inmediato del vendedor
    const lista = this.getSolicitudesLocales();
    lista.unshift(nueva);
    this.saveSolicitudesLocales(lista);

    // 2. Intentar guardar en Supabase (si existe la tabla solicitudes_servicios)
    try {
      await supabase.from('solicitudes_servicios').insert([{
        id: String(nueva.id),
        tipo: nueva.tipo,
        dni: nueva.dni,
        cliente_nombre: nueva.clienteNombre,
        telefono: nueva.telefono,
        direccion: nueva.direccion,
        nombre_mascota: nueva.nombreMascota,
        sede: nueva.sede,
        sede_telefono: nueva.sedeTelefono,
        fecha: nueva.fecha,
        hora: nueva.hora,
        subtipo_servicio: nueva.subtipoServicio,
        requiere_movilidad: nueva.requiereMovilidad,
        descripcion: nueva.descripcion,
        estado: nueva.estado
      }]);
    } catch (err) {
      console.warn('Registro en Supabase opcional no completado (usando almacenamiento local seguro):', err);
    }

    return nueva;
  }

  /**
   * Obtiene todas las solicitudes para el Panel del Vendedor
   */
  async getTodasLasSolicitudes(): Promise<SolicitudServicio[]> {
    let listaLocal = this.getSolicitudesLocales();

    // Intentar leer de Supabase
    try {
      const { data, error } = await supabase
        .from('solicitudes_servicios')
        .select('*')
        .order('created_at', { ascending: false });

      if (!error && data && data.length > 0) {
        const remotas: SolicitudServicio[] = data.map((d: any) => ({
          id: d.id,
          tipo: d.tipo,
          dni: d.dni || '',
          clienteNombre: d.cliente_nombre,
          telefono: d.telefono,
          direccion: d.direccion || '',
          nombreMascota: d.nombre_mascota,
          sede: d.sede,
          sedeTelefono: d.sede_telefono,
          fecha: d.fecha || '',
          hora: d.hora || '',
          subtipoServicio: d.subtipo_servicio || '',
          requiereMovilidad: !!d.requiere_movilidad,
          descripcion: d.descripcion || '',
          estado: d.estado || 'pendiente',
          createdAt: d.created_at
        }));
        
        // Merge evitando duplicados por id
        const ids = new Set(remotas.map(r => String(r.id)));
        const soloLocales = listaLocal.filter(l => !ids.has(String(l.id)));
        const combinadas = [...remotas, ...soloLocales];
        this.saveSolicitudesLocales(combinadas);
        return combinadas;
      }
    } catch {}

    // Si la lista local está vacía, sembrar ejemplos realistas
    if (listaLocal.length === 0) {
      listaLocal = this.sembrarEjemplosIniciales();
      this.saveSolicitudesLocales(listaLocal);
    }

    return listaLocal;
  }

  /**
   * Actualiza el estado de una solicitud (pendiente, confirmado, atendido, cancelado)
   */
  async actualizarEstadoServicio(id: string | number, nuevoEstado: 'pendiente' | 'confirmado' | 'atendido' | 'cancelado'): Promise<void> {
    const lista = this.getSolicitudesLocales();
    const item = lista.find(s => String(s.id) === String(id));
    if (item) {
      item.estado = nuevoEstado;
      this.saveSolicitudesLocales(lista);
    }

    try {
      await supabase
        .from('solicitudes_servicios')
        .update({ estado: nuevoEstado })
        .eq('id', String(id));
    } catch {}
  }

  /**
   * Eliminar solicitud
   */
  async eliminarSolicitud(id: string | number): Promise<void> {
    const lista = this.getSolicitudesLocales().filter(s => String(s.id) !== String(id));
    this.saveSolicitudesLocales(lista);

    try {
      await supabase
        .from('solicitudes_servicios')
        .delete()
        .eq('id', String(id));
    } catch {}
  }

  /**
   * Guarda solicitud de presupuesto de cirugía (retrocompatible)
   */
  async registrarPresupuesto(solicitud: SolicitudPresupuesto): Promise<any> {
    // También la registramos en el panel de servicios unificado
    await this.registrarServicio({
      tipo: 'cirugias',
      clienteNombre: solicitud.clienteNombre,
      telefono: solicitud.telefono,
      direccion: solicitud.direccion || '',
      nombreMascota: solicitud.nombreMascota,
      subtipoServicio: solicitud.tipoCirugia,
      descripcion: solicitud.descripcion || '',
      sede: solicitud.sede,
      sedeTelefono: solicitud.sedeTelefono,
      estado: 'pendiente'
    });
    return solicitud;
  }

  private getSolicitudesLocales(): SolicitudServicio[] {
    try {
      const raw = localStorage.getItem(SOLICITUDES_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  private saveSolicitudesLocales(lista: SolicitudServicio[]): void {
    try {
      localStorage.setItem(SOLICITUDES_STORAGE_KEY, JSON.stringify(lista));
    } catch {}
  }

  private sembrarEjemplosIniciales(): SolicitudServicio[] {
    const hoy = new Date();
    const fechaHoy = hoy.toISOString().split('T')[0];
    const manana = new Date(hoy.getTime() + 86400000).toISOString().split('T')[0];

    return [
      {
        id: 'SRV-GRM001',
        tipo: 'grooming',
        dni: '72849102',
        clienteNombre: 'Camila Rossi',
        telefono: '984123847',
        direccion: 'Av. Costanera 1420 Dpto 802, San Miguel',
        nombreMascota: 'Kyra (Golden Retriever)',
        sede: 'San Miguel',
        sedeTelefono: '51960251783',
        fecha: fechaHoy,
        hora: '10:30 AM',
        subtipoServicio: 'Corte de Raza + Baño Spa',
        requiereMovilidad: true,
        descripcion: 'Tiene pelo largo y requiere deslanado cuidadoso. Cuidado con sus orejitas.',
        estado: 'pendiente',
        createdAt: new Date(Date.now() - 3600000 * 2).toISOString()
      },
      {
        id: 'SRV-CIR002',
        tipo: 'cirugias',
        dni: '45910238',
        clienteNombre: 'Renzo Carranza',
        telefono: '992384711',
        direccion: 'Jr. Vigil 340, La Perla',
        nombreMascota: 'Thor (Bulldog Francés)',
        sede: 'La Perla',
        sedeTelefono: '51924843960',
        fecha: manana,
        hora: '09:00 AM',
        subtipoServicio: 'Esterilización / Castración Canina',
        requiereMovilidad: false,
        descripcion: 'Thor tiene 1 año y 4 meses. Contamos con examen de sangre previo.',
        estado: 'confirmado',
        createdAt: new Date(Date.now() - 3600000 * 5).toISOString()
      },
      {
        id: 'SRV-GRM003',
        tipo: 'grooming',
        dni: '70192834',
        clienteNombre: 'Fiorella Mendoza',
        telefono: '971029384',
        direccion: 'Urb. San José Mz B Lt 14, Bellavista',
        nombreMascota: 'Milo (Gato Persa)',
        sede: 'San José',
        sedeTelefono: '51960251783',
        fecha: manana,
        hora: '03:30 PM',
        subtipoServicio: 'Baño Medicado Hipoalergénico',
        requiereMovilidad: true,
        descripcion: 'Es muy tímido, requiere jaula individual en el transporte.',
        estado: 'pendiente',
        createdAt: new Date(Date.now() - 3600000 * 8).toISOString()
      }
    ];
  }
}
