import { Routes } from '@angular/router';
import { PersonalLoginPanel } from './components/personal-login/personal-login';
import { Panel } from './components/panel/panel';
import { vendedorGuard } from './guards/vendedor.guard';

export const routes: Routes = [
  { path: '', pathMatch: 'full', component: PersonalLoginPanel },
  { path: 'login', component: PersonalLoginPanel },
  { path: 'personal-login', component: PersonalLoginPanel },
  { path: 'panel', component: Panel, canActivate: [vendedorGuard] },
  { path: '**', redirectTo: '' }
];
