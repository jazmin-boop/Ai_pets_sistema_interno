import { Component, OnDestroy, OnInit, QueryList, ViewChildren, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { SupabaseAuthService, UserSession } from '../../services/supabase/supabase-auth.service';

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
  pendingDemoStaffRol: 'admin' | 'counter' | 'medico' | 'grooming' | 'chofer' | null = null;
  otpDigits: string[] = ['', '', '', '', '', '', '', ''];
  generatedOtpCode = '';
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

  ngOnInit(): void {
    this.returnUrl = this.route.snapshot.queryParams['returnUrl'] || '/panel';

    const currentUser = this.supabaseAuth.getCurrentUser();
    const otpStatus = localStorage.getItem('aipets_otp_verified');
    if (currentUser && otpStatus === 'pending' && currentUser.rol !== 'cliente') {
      this.iniciarFlujoOtpPersonal(currentUser);
      return;
    }

    if (currentUser && currentUser.rol !== 'cliente' && otpStatus === 'true') {
      this.router.navigate([this.returnUrl]);
    }
  }

  ngOnDestroy(): void {
    this.detenerTemporizadorOtp();
  }

  private generarCodigoOtpDemo(): string {
    return Math.floor(10000000 + Math.random() * 90000000).toString();
  }

  accesoRapido(rol: 'admin' | 'counter' | 'medico' | 'grooming' | 'chofer'): void {
    this.errorMessage = null;
    const staffUser = this.supabaseAuth.loginAsDemoStaff(rol);
    localStorage.setItem('aipets_otp_verified', 'true');
    this.successMessage = `Ingresando como ${staffUser.name}...`;
    setTimeout(() => {
      this.router.navigate([this.returnUrl || '/panel']);
    }, 300);
  }

  async submit(): Promise<void> {
    this.errorMessage = null;
    this.successMessage = null;

    if (!this.email.trim() || !this.password) {
      this.errorMessage = 'Por favor ingresa tu usuario/correo corporativo y contraseña.';
      return;
    }

    const userInput = this.email.trim().toLowerCase();
    const passInput = this.password.trim();

    const staffCredenciales: {
      rol: 'admin' | 'counter' | 'medico' | 'grooming' | 'chofer';
      usuarios: string[];
      claves: string[];
    }[] = [
      { rol: 'admin', usuarios: ['admin', 'admin@aipets.pe'], claves: ['admin123', 'admin'] },
      { rol: 'counter', usuarios: ['counter', 'counter@aipets.pe'], claves: ['counter123', 'counter'] },
      { rol: 'medico', usuarios: ['medico', 'medico@aipets.pe', 'doctor'], claves: ['medico123', 'medico'] },
      { rol: 'grooming', usuarios: ['groomer', 'grooming', 'groomer@aipets.pe'], claves: ['groomer123', 'groomer'] },
      { rol: 'chofer', usuarios: ['chofer', 'movilidad', 'chofer@aipets.pe'], claves: ['chofer123', 'chofer'] },
    ];

    const matchedStaff = staffCredenciales.find((s) => s.usuarios.includes(userInput));
    if (matchedStaff) {
      if (!matchedStaff.claves.includes(passInput)) {
        this.errorMessage = 'Contraseña incorrecta para el usuario ingresado.';
        return;
      }

      this.pendingDemoStaffRol = matchedStaff.rol;
      this.generatedOtpCode = this.generarCodigoOtpDemo();
      this.pendingVendorUser = {
        uid: `staff-${matchedStaff.rol}`,
        name: matchedStaff.rol.toUpperCase(),
        email: userInput.includes('@') ? userInput : `${userInput}@aipets.pe`,
        rol: matchedStaff.rol,
      };
      this.otpDigits = ['', '', '', '', '', '', '', ''];
      this.otpAttempts = 0;
      this.otpTimeLeftSeconds = 300;
      this.step = 'otp';
      this.iniciarTemporizadorOtp();
      this.successMessage = `Código de verificación OTP generado para ${this.pendingVendorUser.email}.`;
      return;
    }

    this.isLoading = true;
    try {
      const user = await this.supabaseAuth.login(userInput, this.password);
      if (user.rol === 'cliente') {
        await this.supabaseAuth.logout();
        this.errorMessage = 'Esta cuenta pertenece a un cliente. Usa el acceso de Cliente en la tienda.';
        return;
      }
      await this.iniciarFlujoOtpPersonal(user);
    } catch (e: any) {
      this.errorMessage = this.traducirErrorSupabase(e);
    } finally {
      this.isLoading = false;
    }
  }

  private async iniciarFlujoOtpPersonal(user: UserSession): Promise<void> {
    if (this.enviandoOtp) return;
    this.enviandoOtp = true;

    this.pendingDemoStaffRol = null;
    this.generatedOtpCode = '';
    this.pendingVendorUser = user;
    this.otpDigits = ['', '', '', '', '', '', '', ''];
    this.otpAttempts = 0;
    this.otpTimeLeftSeconds = 300;
    this.step = 'otp';
    this.errorMessage = null;

    try {
      this.isLoading = true;
      await this.supabaseAuth.sendOtp(user.email);
      this.iniciarTemporizadorOtp();
      this.successMessage = `Se ha enviado un código de seguridad a ${user.email}. Revisa tu bandeja de entrada o spam.`;
    } catch (e: any) {
      const msg = (e?.message || '').toLowerCase();
      if (msg.includes('after') || msg.includes('seconds') || msg.includes('rate limit')) {
        this.iniciarTemporizadorOtp();
        this.successMessage = `Ingresa el código de 8 dígitos que fue enviado a ${user.email}.`;
      } else {
        this.errorMessage = this.traducirErrorSupabase(e);
      }
    } finally {
      this.isLoading = false;
      this.enviandoOtp = false;
    }
  }

  async reenviarCodigoOtp(): Promise<void> {
    if (this.pendingDemoStaffRol) {
      this.generatedOtpCode = this.generarCodigoOtpDemo();
      this.otpDigits = ['', '', '', '', '', '', '', ''];
      this.otpTimeLeftSeconds = 300;
      this.otpAttempts = 0;
      this.errorMessage = null;
      this.iniciarTemporizadorOtp();
      this.successMessage = `Se generó un nuevo código de seguridad para ${this.pendingVendorUser?.email || 'tu cuenta'}.`;
      return;
    }

    const targetEmail = this.pendingVendorUser?.email || this.email.trim();
    if (!targetEmail) return;

    this.errorMessage = null;
    this.successMessage = null;
    this.isLoading = true;

    try {
      await this.supabaseAuth.sendOtp(targetEmail);
      this.otpDigits = ['', '', '', '', '', '', '', ''];
      this.otpTimeLeftSeconds = 300;
      this.otpAttempts = 0;
      this.iniciarTemporizadorOtp();
      this.successMessage = `Se ha reenviado un nuevo código de seguridad a ${targetEmail}.`;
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

  onOtpDigitInput(index: number, event: Event): void {
    const input = event.target as HTMLInputElement;
    const val = input.value.replace(/\D/g, '');
    this.otpDigits[index] = val ? val.slice(-1) : '';
    input.value = this.otpDigits[index];

    if (val && index < 7) {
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
    const pasted = event.clipboardData?.getData('text')?.replace(/\D/g, '').slice(0, 8) || '';
    if (!pasted) return;
    for (let i = 0; i < 8; i++) {
      this.otpDigits[i] = pasted[i] || '';
    }
    const lastFilled = Math.min(pasted.length, 8) - 1;
    if (lastFilled >= 0) {
      const targetInput = document.getElementById(`personal-otp-${Math.min(lastFilled + 1, 7)}`) as HTMLInputElement | null;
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

    const enteredCode = this.otpDigits.join('').trim();
    if (enteredCode.length < 8) {
      this.errorMessage = 'Por favor ingresa los 8 dígitos del código de verificación.';
      return;
    }

    if (this.pendingDemoStaffRol) {
      if (enteredCode !== this.generatedOtpCode) {
        this.otpAttempts++;
        this.errorMessage =
          this.otpAttempts >= 3
            ? 'Has superado los 3 intentos permitidos. Solicita un nuevo código haciendo clic en Reenviar.'
            : `Código OTP incorrecto (Intento ${this.otpAttempts} de 3).`;
        return;
      }

      const staffUser = this.supabaseAuth.loginAsDemoStaff(this.pendingDemoStaffRol);
      this.detenerTemporizadorOtp();
      localStorage.setItem('aipets_otp_verified', 'true');
      this.pendingDemoStaffRol = null;
      this.successMessage = `¡Identidad confirmada! Ingresando al Sistema Interno, ${staffUser.name}...`;
      setTimeout(() => {
        this.router.navigate([this.returnUrl || '/panel']);
      }, 600);
      return;
    }

    const targetEmail = this.pendingVendorUser?.email || this.email.trim();
    this.isLoading = true;

    try {
      const verifiedUser = await this.supabaseAuth.verifyOtp(targetEmail, enteredCode);
      this.detenerTemporizadorOtp();
      localStorage.setItem('aipets_otp_verified', 'true');
      const nombreUsuario = verifiedUser.name || this.pendingVendorUser?.name || 'Personal';
      this.successMessage = `¡Identidad confirmada! Ingresando al Sistema Interno, ${nombreUsuario}...`;

      setTimeout(() => {
        this.router.navigate([this.returnUrl || '/panel']);
      }, 600);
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
    this.pendingDemoStaffRol = null;
    this.generatedOtpCode = '';
    this.errorMessage = null;
    this.successMessage = null;
    this.step = 'login';
    await this.supabaseAuth.logout();
  }

  private traducirErrorSupabase(error: any): string {
    const raw = (error?.message || '').toLowerCase();
    if (raw.includes('invalid login credentials') || raw.includes('invalid credentials')) {
      return 'Usuario o contraseña incorrectos.';
    }
    if (raw.includes('email not confirmed')) {
      return 'Por favor confirma tu correo electrónico antes de ingresar.';
    }
    return error?.message || 'Ocurrió un error inesperado. Intenta nuevamente.';
  }
}
