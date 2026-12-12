import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { supabase } from './supabase.config';

export interface Perfil {
  id: string;
  email: string;
  nombre: string;
  telefono?: string;
  direccion?: string;
  distrito?: string;
  rol: 'cliente' | 'counter' | 'vendedor' | 'admin' | 'grooming' | 'medico' | 'chofer';
  created_at?: string;
  updated_at?: string;
}

export interface UserSession {
  uid: string;
  name: string;
  email: string;
  phone?: string;
  address?: string;
  district?: string;
  rol: 'cliente' | 'counter' | 'vendedor' | 'admin' | 'grooming' | 'medico' | 'chofer';
  createdAt?: string;
}

const STORAGE_SESSION_KEY = 'aipets_supabase_session';

@Injectable({
  providedIn: 'root'
})
export class SupabaseAuthService {
  private currentUserSubject = new BehaviorSubject<UserSession | null>(this.getStoredSession());
  public currentUser$: Observable<UserSession | null> = this.currentUserSubject.asObservable();

  constructor() {
    this.initAuthListener();
  }

  private getStoredSession(): UserSession | null {
    try {
      const raw = localStorage.getItem(STORAGE_SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  private async initAuthListener(): Promise<void> {
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) {
        console.error('Error al recuperar sesión:', error.message);
      } else if (data.session?.user) {
        await this.syncProfile(data.session.user.id, data.session.user.email || '');
      }
    } catch (err) {
      console.warn('Fallo al obtener sesión inicial:', err);
    }

    supabase.auth.onAuthStateChange(async (event, session) => {
      console.log('Supabase Auth Event:', event, session?.user?.email);
      if (session?.user) {
        await this.syncProfile(session.user.id, session.user.email || '');
      } else if (event === 'SIGNED_OUT') {
        this.clearSession();
      }
    });
  }

  /**
   * Sincroniza o consulta la tabla 'perfiles' de Supabase
   */
  async getProfile(userId: string): Promise<Perfil | null> {
    try {
      const { data, error } = await supabase
        .from('perfiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (error) {
        console.warn('Error al consultar perfil en Supabase:', error.message);
        return null;
      }
      return data as Perfil;
    } catch (e) {
      console.warn('Error inesperado al obtener perfil:', e);
      return null;
    }
  }

  /**
   * Sincroniza o crea el perfil de usuario a partir del id de Supabase Auth
   */
  async syncProfile(userId: string, email: string): Promise<UserSession> {
    const cleanEmail = email.toLowerCase().trim();
    const isVendorEmail = cleanEmail === 'jazminsoledad444@gmail.com' || cleanEmail === 'jazmincuentascodigo@gmail.com';

    // 1. Crear sesión de inmediato en memoria para no congelar la UI
    const defaultName = cleanEmail.split('@')[0];
    const initialSession: UserSession = {
      uid: userId,
      name: defaultName,
      email: cleanEmail,
      phone: '',
      address: '',
      district: '',
      rol: isVendorEmail ? 'counter' : 'cliente',
      createdAt: new Date().toISOString()
    };

    localStorage.setItem(STORAGE_SESSION_KEY, JSON.stringify(initialSession));
    this.currentUserSubject.next(initialSession);

    // 2. En segundo plano consultar y actualizar con los datos reales de la tabla 'perfiles'
    try {
      const profile = await this.getProfile(userId);
      if (profile) {
        const fullSession: UserSession = {
          uid: userId,
          name: profile.nombre || defaultName,
          email: cleanEmail,
          phone: profile.telefono || '',
          address: profile.direccion || '',
          district: profile.distrito || '',
          rol: profile.rol || (isVendorEmail ? 'counter' : 'cliente'),
          createdAt: profile.created_at || initialSession.createdAt
        };
        localStorage.setItem(STORAGE_SESSION_KEY, JSON.stringify(fullSession));
        this.currentUserSubject.next(fullSession);
        return fullSession;
      } else {
        // Intentar autogenerar registro en 'perfiles' sin bloquear
        supabase.from('perfiles').upsert({
          id: userId,
          email: cleanEmail,
          nombre: defaultName,
          rol: isVendorEmail ? 'counter' : 'cliente'
        }).then(() => {}, () => {});
      }
    } catch (e) {
      console.warn('Sync de perfil en segundo plano omitido:', e);
    }

    return initialSession;
  }

  /**
   * Enviar código OTP numérico de 6 dígitos por correo usando Supabase Auth
   */
  async sendOtp(email: string): Promise<void> {
    const cleanEmail = email.trim().toLowerCase();
    const { error } = await supabase.auth.signInWithOtp({
      email: cleanEmail,
      options: {
        shouldCreateUser: false
      }
    });

    if (error) {
      throw new Error(error.message);
    }
  }

  /**
   * Verificar el código OTP ingresado por el usuario con Supabase Auth
   */
  async verifyOtp(email: string, token: string): Promise<UserSession> {
    const cleanEmail = email.trim().toLowerCase();
    const cleanToken = token.trim();

    const { data, error } = await supabase.auth.verifyOtp({
      email: cleanEmail,
      token: cleanToken,
      type: 'email'
    });

    if (error) {
      throw new Error(error.message);
    }

    if (!data.user) {
      throw new Error('No se pudo validar el código OTP.');
    }

    return await this.syncProfile(data.user.id, data.user.email || cleanEmail);
  }

  /**
   * Iniciar sesión con Supabase Auth (signInWithPassword)
   */
  async login(email: string, pass: string): Promise<UserSession> {
    const cleanEmail = email.trim().toLowerCase();

    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password: pass
    });

    if (error) {
      throw new Error(error.message);
    }

    if (!data.user) {
      throw new Error('No se obtuvo información del usuario');
    }

    return await this.syncProfile(data.user.id, data.user.email || cleanEmail);
  }

  /**
   * Registro con Supabase Auth
   */
  async register(
    name: string,
    email: string,
    pass: string,
    phone: string,
    address: string,
    district: string,
    rol: 'cliente' | 'counter' | 'vendedor' | 'admin' = 'cliente'
  ): Promise<UserSession> {
    const cleanEmail = email.trim().toLowerCase();

    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password: pass,
      options: {
        data: {
          nombre: name.trim(),
          telefono: phone.trim(),
          direccion: address.trim(),
          distrito: district.trim(),
          rol: cleanEmail === 'jazminsoledad444@gmail.com' ? 'counter' : rol
        }
      }
    });

    if (error) {
      throw new Error(error.message);
    }

    if (!data.user) {
      throw new Error('Error al registrar usuario en Supabase Auth');
    }

    // Intentar crear fila directa en 'perfiles' si el trigger no estuviera activo
    try {
      await supabase.from('perfiles').upsert({
        id: data.user.id,
        email: cleanEmail,
        nombre: name.trim(),
        telefono: phone.trim(),
        direccion: address.trim(),
        distrito: district.trim(),
        rol: cleanEmail === 'jazminsoledad444@gmail.com' ? 'counter' : rol
      });
    } catch (e) {
      console.warn('Inserción manual en perfiles omitida:', e);
    }

    return await this.syncProfile(data.user.id, cleanEmail);
  }

  /**
   * Iniciar sesión con Google OAuth mediante Supabase
   */
  async loginWithGoogle(): Promise<void> {
    const redirectUrl = `${window.location.origin}/login`;
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: redirectUrl,
        queryParams: {
          access_type: 'offline',
          prompt: 'select_account'
        }
      }
    });

    if (error) {
      throw new Error(error.message);
    }
  }

  /**
   * Restablecer contraseña mediante correo con Supabase Auth
   */
  async sendPasswordReset(email: string): Promise<void> {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/login`
    });
    if (error) throw new Error(error.message);
  }

  /**
   * Cerrar sesión
   */
  async logout(): Promise<void> {
    try {
      await supabase.auth.signOut();
    } catch (e) {
      console.warn('Error en signOut:', e);
    }
    this.clearSession();
  }

  private clearSession(): void {
    localStorage.removeItem(STORAGE_SESSION_KEY);
    localStorage.removeItem('aipets_current_user');
    localStorage.removeItem('aipets_otp_verified');
    localStorage.removeItem('panel_auth_v1');
    localStorage.removeItem('auth');
    localStorage.removeItem('user');
    this.currentUserSubject.next(null);
  }

  getCurrentUser(): UserSession | null {
    return this.currentUserSubject.getValue();
  }

  async getSession() {
    return await supabase.auth.getSession();
  }

  isLoggedIn(): boolean {
    return !!this.getCurrentUser();
  }

  async isVendedorOrAdmin(): Promise<boolean> {
    return this.isCounterOrAdmin();
  }

  async isCounterOrAdmin(): Promise<boolean> {
    const current = this.getCurrentUser();
    const allowed = ['counter', 'vendedor', 'admin', 'grooming', 'medico', 'chofer'];
    if (!current) {
      // Verificar si hay sesión activa en Supabase
      const { data } = await supabase.auth.getSession();
      if (!data.session?.user) return false;
      const profile = await this.getProfile(data.session.user.id);
      return allowed.includes(profile?.rol as string);
    }

    // Si ya tiene sesión en memoria
    if (allowed.includes(current.rol)) return true;

    // Confirmar en tiempo real con la tabla perfiles
    const profile = await this.getProfile(current.uid);
    return allowed.includes(profile?.rol as string);
  }

  /**
   * Inicio de sesión rápido para pruebas con los roles del modelo SQL
   */
  loginAsDemoStaff(rol: 'grooming' | 'counter' | 'medico' | 'chofer' | 'admin'): UserSession {
    let name = 'Carlos Ramos (Grooming / Estilista)';
    let email = 'grooming@aipets.pe';
    if (rol === 'counter') {
      name = 'Lucía Paredes (Counter / Recepción)';
      email = 'counter@aipets.pe';
    } else if (rol === 'medico') {
      name = 'Dr. Carlos Mendoza';
      email = 'medico@aipets.pe';
    } else if (rol === 'chofer') {
      name = 'Jorge Huamán (Chofer Pet Taxi)';
      email = 'movilidad@aipets.pe';
    } else if (rol === 'admin') {
      name = 'Administrador General';
      email = 'admin@aipets.pe';
    }

    const session: UserSession = {
      uid: `demo_${rol}_${Date.now()}`,
      name,
      email,
      phone: '987 654 321',
      address: 'Sede La Perla',
      district: 'La Perla',
      rol,
      createdAt: new Date().toISOString()
    };

    localStorage.setItem(STORAGE_SESSION_KEY, JSON.stringify(session));
    localStorage.setItem('aipets_otp_verified', 'true');
    this.currentUserSubject.next(session);
    return session;
  }
}

