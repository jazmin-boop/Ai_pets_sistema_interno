import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SupabaseAuthService } from '../services/supabase/supabase-auth.service';

export const vendedorGuard: CanActivateFn = async (route, state) => {
  const authService = inject(SupabaseAuthService);
  const router = inject(Router);

  try {
    const otpStatus = localStorage.getItem('aipets_otp_verified');
    if (otpStatus === 'pending') {
      return router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
    }

    const isAuthorized = await authService.isCounterOrAdmin();
    if (isAuthorized) {
      return true;
    }
  } catch (e) {
    console.error('Error en vendedorGuard al validar rol en perfiles:', e);
  }

  return router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};

export const counterGuard = vendedorGuard;
