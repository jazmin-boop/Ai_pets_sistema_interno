import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { supabase } from './supabase.config';

export type StaffRole = 'cliente' | 'counter' | 'vendedor' | 'admin' | 'grooming' | 'medico' | 'chofer';

export interface Perfil {
  id: string;
  email: string;
  nombre: string;
  telefono?: string;
  direccion?: string;
  distrito?: string;
  rol: StaffRole;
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
  rol: StaffRole;
  realRol: StaffRole;
  createdAt?: string;
}

const STORAGE_SESSION_KEY = 'aipets_supabase_session';
const STORAGE_VIEW_ROLE_KEY = 'aipets_admin_view_role';
const STAFF_ROLES: StaffRole[] = ['counter', 'vendedor', 'admin', 'grooming', 'medico', 'chofer'];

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
        this.clearSession();
      } else if (data.session?.user) {
        await this.syncProfile(data.session.user.id, data.session.user.email || '');
      } else {
        this.clearSession();
      }
    } catch (err) {
      console.warn('Fallo al obtener sesión inicial:', err);
    }

    supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        setTimeout(() => this.clearSession(), 0);
        return;
      }
      if (session?.user && (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED')) {
        const cur = this.getCurrentUser();
        if (!cur || cur.uid !== session.user.id) {
          setTimeout(() => {
            this.syncProfile(session.user.id, session.user.email || '');
          }, 0);
        }
      }
    });
  }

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

  async syncProfile(userId: string, email: string): Promise<UserSession> {
    const cleanEmail = email.toLowerCase().trim();
    const defaultName = cleanEmail.split('@')[0];

    const profile = await this.getProfile(userId);
    const realRol: StaffRole = profile?.rol || 'cliente';

    // Si es admin real, permitir conservar una vista de rol seleccionada
    let activeRol: StaffRole = realRol;
    if (realRol === 'admin') {
      const savedView = localStorage.getItem(STORAGE_VIEW_ROLE_KEY) as StaffRole | null;
      if (savedView && ['admin', 'counter', 'medico', 'grooming', 'chofer'].includes(savedView)) {
        activeRol = savedView;
      }
    } else {
      localStorage.removeItem(STORAGE_VIEW_ROLE_KEY);
    }

    const session: UserSession = {
      uid: userId,
      name: profile?.nombre || defaultName,
      email: cleanEmail,
      phone: profile?.telefono || '',
      address: profile?.direccion || '',
      district: profile?.distrito || '',
      rol: activeRol,
      realRol,
      createdAt: profile?.created_at || new Date().toISOString()
    };

    localStorage.setItem(STORAGE_SESSION_KEY, JSON.stringify(session));
    this.currentUserSubject.next(session);
    return session;
  }

  /**
   * Permite al Administrador / Desarrollador alternar la vista entre todos los roles
   * manteniendo su sesión real verificada en Supabase Auth.
   */
  setAdminViewRole(nuevoRol: 'admin' | 'counter' | 'medico' | 'grooming' | 'chofer'): UserSession | null {
    const current = this.getCurrentUser();
    if (!current || current.realRol !== 'admin') {
      return current;
    }

    localStorage.setItem(STORAGE_VIEW_ROLE_KEY, nuevoRol);
    const updated: UserSession = { ...current, rol: nuevoRol };
    localStorage.setItem(STORAGE_SESSION_KEY, JSON.stringify(updated));
    this.currentUserSubject.next(updated);
    return updated;
  }

  /**
   * Enviar código OTP numérico de 6 dígitos por correo usando Supabase Auth
   */
  async sendOtp(email: string, shouldCreateUser = true): Promise<void> {
    const cleanEmail = email.trim().toLowerCase();
    const { error } = await supabase.auth.signInWithOtp({
      email: cleanEmail,
      options: {
        shouldCreateUser
      }
    });

    if (error) {
      throw new Error(error.message);
    }
  }

  /**
   * Verificar el código OTP de 6 dígitos con Supabase Auth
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

    const session = await this.syncProfile(data.user.id, data.user.email || cleanEmail);
    await this.registrarSesionPersonal(session);
    return session;
  }

  /**
   * Iniciar sesión con Supabase Auth (correo y contraseña)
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
   * Registra la sesión activa en public.sesion_personal (no bloquea el login si falla)
   */
  async registrarSesionPersonal(session: UserSession): Promise<void> {
    if (!STAFF_ROLES.includes(session.realRol)) return;
    try {
      await supabase.from('sesion_personal').insert([{
        id_auth: session.uid,
        email: session.email,
        rol: session.realRol.toUpperCase(),
        ip_origen: 'web-client',
        dispositivo: navigator.userAgent.slice(0, 150),
        activa: true
      }]);
    } catch (e) {
      console.warn('No se pudo registrar log de sesión:', e);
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
    localStorage.removeItem(STORAGE_VIEW_ROLE_KEY);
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

  /**
   * Verifica SIEMPRE la sesión real de Supabase Auth y el rol en public.perfiles
   */
  async isCounterOrAdmin(): Promise<boolean> {
    const { data, error } = await supabase.auth.getSession();
    if (error || !data.session?.user) {
      this.clearSession();
      return false;
    }

    const session = await this.syncProfile(data.session.user.id, data.session.user.email || '');
    return STAFF_ROLES.includes(session.realRol);
  }
}

