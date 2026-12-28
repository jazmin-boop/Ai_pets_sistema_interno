import { Injectable, inject } from '@angular/core';
import { Observable, from, BehaviorSubject } from 'rxjs';
import { supabase, SUPABASE_URL } from './supabase.config';
import { SupabaseInternalService } from './supabase-internal.service';
import { Producto } from '../../models/producto.model';
import { SEED_PRODUCTOS } from '../../data/seed-productos.data';

@Injectable({
  providedIn: 'root'
})
export class SupabaseProductsService {
  private productsSubject = new BehaviorSubject<Producto[]>([]);
  private internalSync = inject(SupabaseInternalService);

  constructor() {
    this.refresh();
    this.internalSync.onSyncNeeded$.subscribe((ent) => {
      if (ent === 'productos' || ent === 'all') {
        this.refresh();
      }
    });
  }

  // Flujo reactivo de productos
  getProductsStream(): Observable<Producto[]> {
    return this.productsSubject.asObservable();
  }

  async refresh(): Promise<Producto[]> {
    try {
      let allData: any[] = [];
      let from = 0;
      const step = 1000;

      while (true) {
        const { data, error } = await supabase
          .from('productos')
          .select('*')
          .order('id', { ascending: true })
          .range(from, from + step - 1);

        if (error) {
          console.warn('Advertencia al consultar Supabase:', error.message);
          break;
        }

        if (!data || data.length === 0) break;
        allData = allData.concat(data);
        if (data.length < step) break;
        from += step;
      }

      const list: Producto[] = allData.map((p: any) => ({
        id: p.id,
        nombre: p.nombre,
        precio: Number(p.precio) || 0,
        categoria: p.categoria || 'ACCESORIOS',
        stock: Number(p.stock) || 0,
        disponible: !!p.disponible,
        imagen: p.imagen || 'logo.png',
        descripcion: p.descripcion || '',
        oferta: !!p.oferta,
        descuento: Number(p.descuento) || 0,
        destacado: !!p.destacado,
        marca: p.marca || '',
        fechaVencimiento: p.fecha_vencimiento || '',
        createdAt: p.created_at
      }));

      // DEDUPLICACIÓN INTELIGENTE Y FILTRADO: Si existen registros duplicados o servicios veterinarios
      // que se insertaron erróneamente en productos, excluirlos.
      const serviciosKeywords = ['DESMOTADO', 'CONSULTA A DOMICILIO', 'BAÑO SIMPLE PELO LARGO'];
      const seenNames = new Set<string>();
      const deduplicatedList: Producto[] = [];
      for (const item of list) {
        const upper = (item.nombre || '').toUpperCase();
        if (serviciosKeywords.some(kw => upper.includes(kw))) {
          continue; // No es un producto comercial, es un servicio veterinario
        }
        const key = (item.nombre || '').toLowerCase().trim();
        if (!seenNames.has(key)) {
          seenNames.add(key);
          deduplicatedList.push(item);
        }
      }

      this.productsSubject.next(deduplicatedList);
      return deduplicatedList;
    } catch (e) {
      console.error('Error al refrescar productos de Supabase:', e);
      return [];
    }
  }

  // Obtener todos
  async getAll(): Promise<Producto[]> {
    return await this.refresh();
  }

  // Agregar producto
  async add(producto: Omit<Producto, 'id'>): Promise<any> {
    const dataToInsert: any = {
      nombre: producto.nombre.trim(),
      precio: Number(producto.precio) || 0,
      categoria: producto.categoria || 'ACCESORIOS',
      stock: Number(producto.stock) || 0,
      disponible: (Number(producto.stock) || 0) > 0,
      imagen: producto.imagen || 'logo.png',
      descripcion: producto.descripcion || '',
      oferta: !!producto.oferta,
      descuento: Number(producto.descuento) || 0,
      destacado: !!producto.destacado
    };

    if (producto.marca) {
      dataToInsert.marca = producto.marca.trim();
    }
    if (producto.fechaVencimiento) {
      dataToInsert.fecha_vencimiento = producto.fechaVencimiento;
    }

    let { data, error } = await supabase
      .from('productos')
      .insert([dataToInsert])
      .select();

    // Fallback suave si las columnas aún no fueron creadas en Supabase
    if (error && (error.message?.includes('marca') || error.message?.includes('fecha_vencimiento'))) {
      delete dataToInsert.marca;
      delete dataToInsert.fecha_vencimiento;
      const retry = await supabase.from('productos').insert([dataToInsert]).select();
      data = retry.data;
      error = retry.error;
    }

    if (error) throw error;
    await this.refresh();
    this.internalSync.notifyChange('productos');
    return data?.[0];
  }

  // Actualizar producto
  async update(id: string | number, updates: Partial<Producto>): Promise<void> {
    const dataToUpdate: any = {};
    if (updates.nombre !== undefined) dataToUpdate.nombre = updates.nombre.trim();
    if (updates.precio !== undefined) dataToUpdate.precio = Number(updates.precio) || 0;
    if (updates.categoria !== undefined) dataToUpdate.categoria = updates.categoria;
    if (updates.stock !== undefined) {
      dataToUpdate.stock = Number(updates.stock) || 0;
      dataToUpdate.disponible = (Number(updates.stock) || 0) > 0;
    }
    if (updates.disponible !== undefined) dataToUpdate.disponible = updates.disponible;
    if (updates.imagen !== undefined) dataToUpdate.imagen = updates.imagen;
    if (updates.descripcion !== undefined) dataToUpdate.descripcion = updates.descripcion;
    if (updates.marca !== undefined) dataToUpdate.marca = updates.marca;
    if (updates.fechaVencimiento !== undefined) dataToUpdate.fecha_vencimiento = updates.fechaVencimiento || null;

    let { error } = await supabase
      .from('productos')
      .update(dataToUpdate)
      .eq('id', id);

    // Fallback suave si las columnas aún no fueron creadas en Supabase
    if (error && (error.message?.includes('marca') || error.message?.includes('fecha_vencimiento'))) {
      delete dataToUpdate.marca;
      delete dataToUpdate.fecha_vencimiento;
      const retry = await supabase.from('productos').update(dataToUpdate).eq('id', id);
      error = retry.error;
    }

    if (error) throw error;
    await this.refresh();
    this.internalSync.notifyChange('productos');
  }

  // Eliminar producto
  async delete(id: string | number): Promise<void> {
    const { error } = await supabase
      .from('productos')
      .delete()
      .eq('id', id);

    if (error) throw error;
    await this.refresh();
    this.internalSync.notifyChange('productos');
  }

  // Compresión ultrarrápida antes de subir
  private async compressImage(file: File, maxWidth = 800, quality = 0.82): Promise<Blob> {
    if (!file.type.startsWith('image/')) return file;

    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          let width = img.width;
          let height = img.height;
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) { resolve(file); return; }
          ctx.drawImage(img, 0, 0, width, height);
          canvas.toBlob((blob) => resolve(blob || file), 'image/jpeg', quality);
        };
        img.onerror = () => resolve(file);
        img.src = e.target?.result as string;
      };
      reader.onerror = () => resolve(file);
      reader.readAsDataURL(file);
    });
  }

  // Subir imagen a Supabase Storage (100% gratis, sin tarjeta)
  async uploadImage(file: File): Promise<string> {
    const optimized = await this.compressImage(file);
    const cleanName = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const filePath = `catalogo/${cleanName}`;

    const { data, error } = await supabase.storage
      .from('productos')
      .upload(filePath, optimized, {
        contentType: 'image/jpeg',
        upsert: true
      });

    if (error) {
      console.warn('Error subiendo a Storage, usando respaldo Base64:', error.message);
      return await new Promise<string>((resolve) => {
        const r = new FileReader();
        r.onloadend = () => resolve(r.result as string);
        r.readAsDataURL(optimized);
      });
    }

    const { data: publicUrlData } = supabase.storage
      .from('productos')
      .getPublicUrl(filePath);

    return publicUrlData.publicUrl;
  }

  // Migrar catálogo masivo de productos a Supabase sin duplicar
  async seedFromExcel(onProgress?: (done: number, total: number) => void): Promise<number> {
    // 1. Obtener nombres ya existentes en Supabase para evitar duplicados
    const { data: existingData } = await supabase.from('productos').select('nombre');
    const existingSet = new Set<string>((existingData || []).map((e: any) => (e.nombre || '').toLowerCase().trim()));

    // 2. Filtrar solo los productos que NO existen todavía
    const itemsToInsert = SEED_PRODUCTOS.filter(p => !existingSet.has((p.nombre || '').toLowerCase().trim()));

    if (itemsToInsert.length === 0) {
      if (onProgress) onProgress(SEED_PRODUCTOS.length, SEED_PRODUCTOS.length);
      await this.refresh();
      return 0;
    }

    const total = itemsToInsert.length;
    let done = 0;
    const chunkSize = 100;

    for (let i = 0; i < total; i += chunkSize) {
      const chunk = itemsToInsert.slice(i, i + chunkSize).map(p => ({
        nombre: p.nombre,
        precio: Number(p.precio) || 0,
        categoria: p.categoria || 'ACCESORIOS',
        stock: Number(p.stock) || 15,
        disponible: true,
        imagen: p.imagen || 'logo.png',
        descripcion: p.descripcion || '',
        oferta: false,
        descuento: 0,
        destacado: !!p.destacado
      }));

      const { error } = await supabase
        .from('productos')
        .insert(chunk);

      if (error) {
        throw error;
      }

      done += chunk.length;
      if (onProgress) {
        onProgress(done, total);
      }
    }

    await this.refresh();
    return done;
  }
}

