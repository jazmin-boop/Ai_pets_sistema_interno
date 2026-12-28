import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { supabase } from '../supabase/supabase.config';

export interface VentaItem {
  id?: string | number;
  nombre: string;
  cantidad: number;
  precio: number;
}

export interface RegistroVenta {
  id: string;
  fecha: string;
  items: VentaItem[];
  total: number;
  cliente?: string;
  origen: 'web_pago' | 'whatsapp' | 'panel_vendedor';
}

@Injectable({
  providedIn: 'root'
})
export class VentasService {
  private STORAGE_KEY_VENTAS = 'aipets_historial_ventas';
  private STORAGE_KEY_RANKING = 'aipets_ventas_ranking';

  // Mapa de ventas acumuladas: clave normalizada (id o nombre en minúsculas) -> unidades vendidas
  private salesMap: Record<string, number> = {};
  private historial: RegistroVenta[] = [];

  private salesSubject = new BehaviorSubject<Record<string, number>>({});

  constructor() {
    this.cargarDatos();
    this.sincronizarDesdeSupabase();
  }

  getSalesStream(): Observable<Record<string, number>> {
    return this.salesSubject.asObservable();
  }

  async sincronizarDesdeSupabase(): Promise<void> {
    try {
      const { data, error } = await supabase
        .from('ventas_registro')
        .select('*')
        .order('fecha', { ascending: false })
        .limit(500);

      if (error || !data) return;

      this.historial = data.map((row: any) => ({
        id: row.id_venta,
        fecha: row.fecha,
        items: Array.isArray(row.items) ? row.items : [],
        total: Number(row.total) || 0,
        cliente: row.cliente || undefined,
        origen: row.origen || 'panel_vendedor'
      }));

      const nuevoMapa: Record<string, number> = {};
      for (const venta of this.historial) {
        for (const item of venta.items) {
          const cant = Number(item.cantidad) || 1;
          if (item.id !== undefined && item.id !== null) {
            const idKey = `id_${String(item.id).trim()}`;
            nuevoMapa[idKey] = (nuevoMapa[idKey] || 0) + cant;
          }
          if (item.nombre) {
            const nomKey = item.nombre.toLowerCase().trim();
            nuevoMapa[nomKey] = (nuevoMapa[nomKey] || 0) + cant;
          }
        }
      }

      this.salesMap = nuevoMapa;
      this.guardarRanking();
      this.guardarHistorial();
    } catch (e) {
      console.warn('No se pudo sincronizar ventas desde Supabase:', e);
    }
  }

  private cargarDatos(): void {
    try {
      const rawRanking = localStorage.getItem(this.STORAGE_KEY_RANKING);
      const rawHistorial = localStorage.getItem(this.STORAGE_KEY_VENTAS);

      if (rawRanking) {
        this.salesMap = JSON.parse(rawRanking);
      } else {
        // Inicializar con ventas base realistas para los productos estrella del catálogo
        this.salesMap = {
          'nexgard': 58,
          'prevecta': 52,
          'bravecto': 46,
          'ricocan': 42,
          'canbo': 39,
          'simparica': 35,
          'hills': 31,
          'pro plan': 28,
          'croquetas': 25,
          'antiparasitario': 34
        };
        this.guardarRanking();
      }

      if (rawHistorial) {
        this.historial = JSON.parse(rawHistorial);
      }
    } catch (e) {
      console.warn('Error al leer historial de ventas en localStorage:', e);
    }

    this.salesSubject.next({ ...this.salesMap });
  }

  private guardarRanking(): void {
    try {
      localStorage.setItem(this.STORAGE_KEY_RANKING, JSON.stringify(this.salesMap));
      this.salesSubject.next({ ...this.salesMap });
    } catch (e) {
      console.warn('Error al guardar ranking de ventas:', e);
    }
  }

  private guardarHistorial(): void {
    try {
      localStorage.setItem(this.STORAGE_KEY_VENTAS, JSON.stringify(this.historial));
    } catch (e) {
      console.warn('Error al guardar historial de ventas:', e);
    }
  }

  /**
   * Normaliza la clave para buscar por ID exacto o por palabras clave del nombre
   */
  private normalizarClave(id?: string | number, nombre?: string): string[] {
    const keys: string[] = [];
    if (id !== undefined && id !== null && String(id).trim() !== '') {
      keys.push(`id_${String(id).trim()}`);
    }
    if (nombre) {
      const clean = nombre.toLowerCase().trim();
      keys.push(clean);
      // Agregar palabras representativas (ej: 'prevecta', 'nexgard', etc.)
      const words = clean.split(/\s+/);
      for (const w of words) {
        if (w.length >= 4) keys.push(w);
      }
    }
    return keys;
  }

  /**
   * Obtiene la cantidad total vendida de un producto por su id o nombre
   */
  getVentasPorProducto(id?: string | number, nombre?: string): number {
    const keys = this.normalizarClave(id, nombre);
    
    // 1. Chequeo por clave id exacta
    if (id !== undefined && id !== null) {
      const idKey = `id_${String(id).trim()}`;
      if (this.salesMap[idKey]) return this.salesMap[idKey];
    }

    // 2. Chequeo por nombre completo o palabras clave
    for (const k of keys) {
      if (this.salesMap[k]) return this.salesMap[k];
    }

    // 3. Chequeo si alguna clave guardada coincide parcialmente con el nombre
    if (nombre) {
      const nLower = nombre.toLowerCase();
      for (const [k, count] of Object.entries(this.salesMap)) {
        if (nLower.includes(k) || k.includes(nLower)) {
          return count;
        }
      }
    }

    return 0;
  }

  /**
   * Registra una nueva venta (al comprar en pasarela o vía pedido/WhatsApp)
   */
  registrarVenta(
    items: Array<{ id?: string | number; nombre: string; cantidad: number; precio?: number }>,
    origen: 'web_pago' | 'whatsapp' | 'panel_vendedor' = 'web_pago',
    cliente?: string
  ): void {
    if (!items || items.length === 0) return;

    let total = 0;
    const itemsVenta: VentaItem[] = items.map(item => {
      const cant = Number(item.cantidad) || 1;
      const precio = Number(item.precio) || 0;
      total += cant * precio;

      // Incrementar contador por id
      if (item.id !== undefined && item.id !== null) {
        const idKey = `id_${String(item.id).trim()}`;
        this.salesMap[idKey] = (this.salesMap[idKey] || 0) + cant;
      }

      // Incrementar contador por nombre normalizado
      if (item.nombre) {
        const nomKey = item.nombre.toLowerCase().trim();
        this.salesMap[nomKey] = (this.salesMap[nomKey] || 0) + cant;

        // También registrar por primera palabra clave
        const primerPalabra = nomKey.split(' ')[0];
        if (primerPalabra && primerPalabra.length >= 4) {
          this.salesMap[primerPalabra] = (this.salesMap[primerPalabra] || 0) + cant;
        }
      }

      return {
        id: item.id,
        nombre: item.nombre,
        cantidad: cant,
        precio
      };
    });

    const nuevaVenta: RegistroVenta = {
      id: 'VNT-' + Date.now().toString(36).toUpperCase(),
      fecha: new Date().toISOString(),
      items: itemsVenta,
      total,
      cliente,
      origen
    };

    this.historial.unshift(nuevaVenta);
    this.guardarRanking();
    this.guardarHistorial();

    // Persistir en Supabase (public.ventas_registro)
    supabase.from('ventas_registro').insert([{
      id_venta: nuevaVenta.id,
      fecha: nuevaVenta.fecha,
      items: nuevaVenta.items,
      total: nuevaVenta.total,
      cliente: nuevaVenta.cliente || null,
      origen: nuevaVenta.origen
    }]).then(({ error }) => {
      if (error) console.warn('No se pudo guardar venta en Supabase:', error.message);
    });
  }

  getHistorial(): RegistroVenta[] {
    return this.historial;
  }
}

