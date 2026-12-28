import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { SupabaseAuthService, UserSession } from '../../services/supabase/supabase-auth.service';

const OTP_REQUIRED_EMAIL = 'jazminsoledad444@gmail.com';
const STAFF_ROLES = ['admin', 'counter', 'vendedor', 'medico', 'grooming', 'chofer'];

@Component({
  selector: 'app-personal-login',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './personal-login.html',
  styleUrl: './personal-login.css',
})
export class PersonalLoginPanel implements OnInit, OnDestroy {
  step: 'email' | 'password' | 'otp' = 'email';

  email = '';
  password = '';
  rememberMe = true;
  showPassword = false;

  pendingVendorUser: UserSession | null = null;
  otpCode = '';
  otpTimeLeftSeconds = 300;
  otpAttempts = 0;

  errorMessage: string | null = null;
  successMessage: string | null = null;
  isLoading = false;
  returnUrl = '/panel';

  private otpTimerInterval: any = null;

  constructor(
    private supabaseAuth: SupabaseAuthService,
    private router: Router,
    private route: ActivatedRoute
  ) {}

  async ngOnInit(): Promise<void> {
    this.returnUrl = this.route.snapshot.queryParams['returnUrl'] || '/panel';

    const otpStatus = localStorage.getItem('aipets_otp_verified');
    const isAuthorized = await this.supabaseAuth.isCounterOrAdmin();
    const currentUser = this.supabaseAuth.getCurrentUser();

    if (isAuthorized && currentUser && otpStatus !== 'pending') {
      localStorage.setItem('aipets_otp_verified', 'true');
      this.router.navigate([this.returnUrl]);
    }
  }

  ngOnDestroy(): void {
    this.detenerTemporizadorOtp();
  }

  // Paso 1: solo correo -> mostrar campo de contraseña
  continuarConCorreo(): void {
    this.errorMessage = null;
    this.successMessage = null;

    const cleanEmail = this.email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      this.errorMessage = 'Por favor ingresa un correo corporativo válido.';
      return;
    }

    this.email = cleanEmail;
    this.password = '';
    this.step = 'password';

    setTimeout(() => {
      const passEl = document.getElementById('personal-password-input') as HTMLInputElement | null;
      passEl?.focus();
    }, 50);
  }

  volverACorreo(): void {
    this.errorMessage = null;
    this.successMessage = null;
    this.password = '';
    this.step = 'email';
  }

  // Paso 2: validar contraseña con Supabase Auth
  async submitPassword(): Promise<void> {
    this.errorMessage = null;
    this.successMessage = null;

    const cleanEmail = this.email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      this.step = 'email';
      this.errorMessage = 'Por favor ingresa un correo corporativo válido.';
      return;
    }

    if (!this.password) {
      this.errorMessage = 'Por favor ingresa tu contraseña.';
      return;
    }

    this.isLoading = true;
    try {
      const user = await this.supabaseAuth.login(cleanEmail, this.password);
      if (!STAFF_ROLES.includes(user.realRol)) {
        await this.supabaseAuth.logout();
        this.errorMessage = 'Esta cuenta no tiene permisos de personal interno.';
        return;
      }

      // Solo jazminsoledad444@gmail.com solicita código OTP después de su contraseña
      if (cleanEmail === OTP_REQUIRED_EMAIL) {
        this.pendingVendorUser = user;
        this.otpCode = '';
        this.otpAttempts = 0;
        this.otpTimeLeftSeconds = 300;
        this.step = 'otp';
        localStorage.setItem('aipets_otp_verified', 'pending');

        try {
          await this.supabaseAuth.sendOtp(cleanEmail, false);
          this.iniciarTemporizadorOtp();
          this.successMessage = `Enviamos un código de 6 dígitos a ${cleanEmail}. Revisa tu correo (o spam).`;
        } catch (otpErr: any) {
          const msg = (otpErr?.message || '').toLowerCase();
          if (msg.includes('after') || msg.includes('seconds') || msg.includes('rate limit')) {
            this.iniciarTemporizadorOtp();
            this.successMessage = `Ingresa el código de 6 dígitos que ya fue enviado a ${cleanEmail}.`;
          } else {
            this.errorMessage = this.traducirErrorSupabase(otpErr);
          }
        }

        setTimeout(() => {
          const otpEl = document.getElementById('personal-otp-code') as HTMLInputElement | null;
          otpEl?.focus();
        }, 50);
        return;
      }

      // Todos los demás correos/roles pasan directo al panel sin OTP
      localStorage.setItem('aipets_otp_verified', 'true');
      await this.supabaseAuth.registrarSesionPersonal(user);
      this.successMessage = `Bienvenido(a), ${user.name}. Ingresando al Sistema Interno...`;
      setTimeout(() => {
        this.router.navigate([this.returnUrl || '/panel']);
      }, 250);
    } catch (e: any) {
      this.errorMessage = this.traducirErrorSupabase(e);
    } finally {
      this.isLoading = false;
    }
  }

  onOtpCodeInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const clean = input.value.replace(/\D/g, '').slice(0, 6);
    this.otpCode = clean;
    input.value = clean;
  }

  async reenviarCodigoOtp(): Promise<void> {
    const targetEmail = this.pendingVendorUser?.email || this.email.trim().toLowerCase();
    if (!targetEmail) return;

    this.errorMessage = null;
    this.successMessage = null;
    this.isLoading = true;

    try {
      await this.supabaseAuth.sendOtp(targetEmail, false);
      this.otpCode = '';
      this.otpTimeLeftSeconds = 300;
      this.otpAttempts = 0;
      this.iniciarTemporizadorOtp();
      this.successMessage = `Se envió un nuevo código de 6 dígitos a ${targetEmail}.`;
    } catch (e: any) {
      this.errorMessage = this.traducirErrorSupabase(e);
    } finally {
      this.isLoading = false;
    }
  }

  private iniciarTemporizadorOtp(): void {
    this.detenerTemporizadorOtp();
    this.otpTimerInterval = setInterval(() => {
      if (this.otpTimeLeftSeconds > 0) {
        this.otpTimeLeftSeconds--;
      } else {
        this.detenerTemporizadorOtp();
      }
    }, 1000);
  }

  private detenerTemporizadorOtp(): void {
    if (this.otpTimerInterval) {
      clearInterval(this.otpTimerInterval);
      this.otpTimerInterval = null;
    }
  }

  get otpTimerFormatted(): string {
    const min = Math.floor(this.otpTimeLeftSeconds / 60);
    const sec = this.otpTimeLeftSeconds % 60;
    return `${min}:${sec < 10 ? '0' : ''}${sec}`;
  }

  // Paso 3: verificar el código OTP de 6 dígitos (solo jazminsoledad444@gmail.com)
  async verificarCodigoOtp(): Promise<void> {
    this.errorMessage = null;
    this.successMessage = null;

    if (this.otpTimeLeftSeconds <= 0) {
      this.errorMessage = 'El código ha expirado. Haz clic en "Reenviar código".';
      return;
    }

    const domEl = document.getElementById('personal-otp-code') as HTMLInputElement | null;
    const rawCode = (domEl?.value || this.otpCode || '').replace(/\D/g, '').trim();
    this.otpCode = rawCode;

    if (rawCode.length !== 6) {
      this.errorMessage = 'Por favor ingresa los 6 dígitos del código de verificación.';
      return;
    }

    const targetEmail = (this.pendingVendorUser?.email || this.email).trim().toLowerCase();
    this.isLoading = true;

    try {
      const verifiedUser = await this.supabaseAuth.verifyOtp(targetEmail, rawCode);
      if (!STAFF_ROLES.includes(verifiedUser.realRol)) {
        await this.supabaseAuth.logout();
        this.step = 'email';
        this.errorMessage = 'Tu cuenta aún no tiene rol de personal interno asignado.';
        return;
      }

      this.detenerTemporizadorOtp();
      localStorage.setItem('aipets_otp_verified', 'true');
      this.successMessage = `¡Identidad confirmada! Ingresando al Sistema Interno, ${verifiedUser.name}...`;

      setTimeout(() => {
        this.router.navigate([this.returnUrl || '/panel']);
      }, 300);
    } catch (e: any) {
      this.otpAttempts++;
      this.errorMessage =
        this.otpAttempts >= 3
          ? 'Has superado los 3 intentos permitidos. Haz clic en "Reenviar código".'
          : `${this.traducirErrorSupabase(e)} (Intento ${this.otpAttempts} de 3).`;
    } finally {
      this.isLoading = false;
    }
  }

  async cancelarFlujoOtp(): Promise<void> {
    this.detenerTemporizadorOtp();
    localStorage.removeItem('aipets_otp_verified');
    this.pendingVendorUser = null;
    this.otpCode = '';
    this.password = '';
    this.errorMessage = null;
    this.successMessage = null;
    this.step = 'email';
    await this.supabaseAuth.logout();
  }

  private traducirErrorSupabase(error: any): string {
    const raw = (error?.message || '').toLowerCase();
    if (raw.includes('invalid login credentials') || raw.includes('invalid credentials')) {
      return 'Correo o contraseña incorrectos.';
    }
    if (raw.includes('email not confirmed')) {
      return 'Por favor confirma tu correo electrónico antes de ingresar.';
    }
    if (raw.includes('token has expired') || raw.includes('otp_expired')) {
      return 'El código OTP ha expirado o es incorrecto. Solicita uno nuevo.';
    }
    if (raw.includes('rate limit') || raw.includes('after')) {
      return 'Por seguridad, espera unos segundos antes de solicitar otro código.';
    }
    return error?.message || 'Ocurrió un error inesperado. Intenta nuevamente.';
  }
}
