import { Component, OnDestroy, OnInit, QueryList, ViewChildren, ElementRef } from '@angular/core';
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
  step: 'login' | 'otp' = 'login';

  email = '';
  password = '';
  rememberMe = true;
  showPassword = false;

  pendingVendorUser: UserSession | null = null;
  otpDigits: string[] = ['', '', '', '', '', ''];
  otpTimeLeftSeconds = 300;
  otpAttempts = 0;

  errorMessage: string | null = null;
  successMessage: string | null = null;
  isLoading = false;
  returnUrl = '/panel';

  private otpTimerInterval: any = null;
  private enviandoOtp = false;

  @ViewChildren('otpInput') otpInputs!: QueryList<ElementRef<HTMLInputElement>>;

  constructor(
    private supabaseAuth: SupabaseAuthService,
    private router: Router,
    private route: ActivatedRoute
  ) {}

  get requiresOtp(): boolean {
    return this.email.trim().toLowerCase() === OTP_REQUIRED_EMAIL;
  }

  async ngOnInit(): Promise<void> {
    this.returnUrl = this.route.snapshot.queryParams['returnUrl'] || '/panel';

    const otpStatus = localStorage.getItem('aipets_otp_verified');
    const isAuthorized = await this.supabaseAuth.isCounterOrAdmin();
    const currentUser = this.supabaseAuth.getCurrentUser();

    if (
      isAuthorized &&
      currentUser &&
      otpStatus === 'pending' &&
      currentUser.email.toLowerCase() === OTP_REQUIRED_EMAIL
    ) {
      this.iniciarFlujoOtpPersonal(currentUser);
      return;
    }

    if (isAuthorized && currentUser && otpStatus !== 'pending') {
      localStorage.setItem('aipets_otp_verified', 'true');
      this.router.navigate([this.returnUrl]);
    }
  }

  ngOnDestroy(): void {
    this.detenerTemporizadorOtp();
  }

  async submit(): Promise<void> {
    this.errorMessage = null;
    this.successMessage = null;

    const cleanEmail = this.email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      this.errorMessage = 'Por favor ingresa un correo corporativo válido.';
      return;
    }

    // Solo jazminsoledad444@gmail.com activa el flujo OTP de 6 dígitos
    if (cleanEmail === OTP_REQUIRED_EMAIL) {
      this.isLoading = true;
      try {
        await this.supabaseAuth.sendOtp(cleanEmail, false);
        this.pendingVendorUser = {
          uid: '',
          name: cleanEmail.split('@')[0],
          email: cleanEmail,
          rol: 'counter',
          realRol: 'counter'
        };
        this.otpDigits = ['', '', '', '', '', ''];
        this.otpAttempts = 0;
        this.otpTimeLeftSeconds = 300;
        this.step = 'otp';
        localStorage.setItem('aipets_otp_verified', 'pending');
        this.iniciarTemporizadorOtp();
        this.successMessage = `Enviamos un código de 6 dígitos a ${cleanEmail}. Revisa tu bandeja de entrada o spam.`;
      } catch (e: any) {
        this.errorMessage = this.traducirErrorSupabase(e);
      } finally {
        this.isLoading = false;
      }
      return;
    }

    // Todos los demás roles ingresan directo con correo + contraseña (sin OTP)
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

      localStorage.setItem('aipets_otp_verified', 'true');
      await this.supabaseAuth.registrarSesionPersonal(user);
      this.successMessage = `Bienvenido(a), ${user.name}. Ingresando al Sistema Interno...`;
      setTimeout(() => {
        this.router.navigate([this.returnUrl || '/panel']);
      }, 300);
    } catch (e: any) {
      this.errorMessage = this.traducirErrorSupabase(e);
    } finally {
      this.isLoading = false;
    }
  }

  private async iniciarFlujoOtpPersonal(user: UserSession): Promise<void> {
    if (this.enviandoOtp) return;
    this.enviandoOtp = true;

    this.pendingVendorUser = user;
    this.otpDigits = ['', '', '', '', '', ''];
    this.otpAttempts = 0;
    this.otpTimeLeftSeconds = 300;
    this.step = 'otp';
    this.errorMessage = null;
    localStorage.setItem('aipets_otp_verified', 'pending');

    try {
      this.isLoading = true;
      await this.supabaseAuth.sendOtp(user.email, false);
      this.iniciarTemporizadorOtp();
      this.successMessage = `Se envió un código de seguridad de 6 dígitos a ${user.email}. Revisa tu bandeja de entrada o spam.`;
    } catch (e: any) {
      const msg = (e?.message || '').toLowerCase();
      if (msg.includes('after') || msg.includes('seconds') || msg.includes('rate limit')) {
        this.iniciarTemporizadorOtp();
        this.successMessage = `Ingresa el código de 6 dígitos que fue enviado a ${user.email}.`;
      } else {
        this.errorMessage = this.traducirErrorSupabase(e);
      }
    } finally {
      this.isLoading = false;
      this.enviandoOtp = false;
    }
  }

  async reenviarCodigoOtp(): Promise<void> {
    const targetEmail = this.pendingVendorUser?.email || this.email.trim();
    if (!targetEmail) return;

    this.errorMessage = null;
    this.successMessage = null;
    this.isLoading = true;

    try {
      await this.supabaseAuth.sendOtp(targetEmail, false);
      this.otpDigits = ['', '', '', '', '', ''];
      this.otpTimeLeftSeconds = 300;
      this.otpAttempts = 0;
      this.iniciarTemporizadorOtp();
      this.successMessage = `Se reenvió un nuevo código de 6 dígitos a ${targetEmail}.`;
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

  trackByIndex(index: number): number {
    return index;
  }

  onOtpDigitInput(index: number, event: Event): void {
    const input = event.target as HTMLInputElement;
    const val = input.value.replace(/\D/g, '');

    if (val.length > 1) {
      const chars = val.slice(0, 6).split('');
      const inputs = this.otpInputs?.toArray() || [];
      chars.forEach((ch, offset) => {
        const targetIdx = index + offset;
        if (targetIdx < 6) {
          this.otpDigits[targetIdx] = ch;
          if (inputs[targetIdx]) {
            inputs[targetIdx].nativeElement.value = ch;
          }
        }
      });
      const focusIdx = Math.min(index + chars.length, 5);
      inputs[focusIdx]?.nativeElement.focus();
      return;
    }

    this.otpDigits[index] = val ? val.slice(-1) : '';
    input.value = this.otpDigits[index];

    if (val && index < 5) {
      const nextInput = document.getElementById(`personal-otp-${index + 1}`) as HTMLInputElement | null;
      nextInput?.focus();
      nextInput?.select();
    }
  }

  onOtpKeyDown(index: number, event: KeyboardEvent): void {
    if (event.key === 'Backspace' && !this.otpDigits[index] && index > 0) {
      const prevInput = document.getElementById(`personal-otp-${index - 1}`) as HTMLInputElement | null;
      prevInput?.focus();
      prevInput?.select();
    }
  }

  onOtpPaste(event: ClipboardEvent): void {
    event.preventDefault();
    const pasted = event.clipboardData?.getData('text')?.replace(/\D/g, '').slice(0, 6) || '';
    if (!pasted) return;
    const inputs = this.otpInputs?.toArray() || [];
    for (let i = 0; i < 6; i++) {
      this.otpDigits[i] = pasted[i] || '';
      if (inputs[i]) {
        inputs[i].nativeElement.value = this.otpDigits[i];
      }
    }
    const lastFilled = Math.min(pasted.length, 6) - 1;
    if (lastFilled >= 0) {
      const targetInput = document.getElementById(`personal-otp-${Math.min(lastFilled + 1, 5)}`) as HTMLInputElement | null;
      targetInput?.focus();
    }
  }

  async verificarCodigoOtp(): Promise<void> {
    this.errorMessage = null;
    this.successMessage = null;

    if (this.otpTimeLeftSeconds <= 0) {
      this.errorMessage = 'El código ha expirado. Haz clic en "Reenviar código".';
      return;
    }

    // Sincronizar con el valor real del DOM por si hubo autofill o pegado rápido
    if (this.otpInputs && this.otpInputs.length === 6) {
      this.otpDigits = this.otpInputs.toArray().map(
        (ref, idx) => ref.nativeElement.value.replace(/\D/g, '').slice(-1) || this.otpDigits[idx] || ''
      );
    }

    const enteredCode = this.otpDigits.join('').trim();
    if (enteredCode.length < 6) {
      this.errorMessage = 'Por favor ingresa los 6 dígitos del código de verificación.';
      return;
    }

    const targetEmail = this.pendingVendorUser?.email || this.email.trim();
    this.isLoading = true;

    try {
      const verifiedUser = await this.supabaseAuth.verifyOtp(targetEmail, enteredCode);
      if (!STAFF_ROLES.includes(verifiedUser.realRol)) {
        await this.supabaseAuth.logout();
        this.step = 'login';
        this.errorMessage = 'Tu cuenta aún no tiene rol de personal interno asignado.';
        return;
      }

      this.detenerTemporizadorOtp();
      localStorage.setItem('aipets_otp_verified', 'true');
      this.successMessage = `¡Identidad confirmada! Ingresando al Sistema Interno, ${verifiedUser.name}...`;

      setTimeout(() => {
        this.router.navigate([this.returnUrl || '/panel']);
      }, 450);
    } catch (e: any) {
      this.otpAttempts++;
      this.errorMessage =
        this.otpAttempts >= 3
          ? 'Has superado los 3 intentos permitidos. Solicita un nuevo código haciendo clic en Reenviar.'
          : `${this.traducirErrorSupabase(e)} (Intento ${this.otpAttempts} de 3).`;
    } finally {
      this.isLoading = false;
    }
  }

  async cancelarFlujoOtp(): Promise<void> {
    this.detenerTemporizadorOtp();
    localStorage.removeItem('aipets_otp_verified');
    this.pendingVendorUser = null;
    this.errorMessage = null;
    this.successMessage = null;
    this.step = 'login';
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
      return 'El código OTP ha expirado o es incorrecto.';
    }
    if (raw.includes('rate limit') || raw.includes('after')) {
      return 'Por seguridad, espera unos segundos antes de solicitar otro código.';
    }
    return error?.message || 'Ocurrió un error inesperado. Intenta nuevamente.';
  }
}
