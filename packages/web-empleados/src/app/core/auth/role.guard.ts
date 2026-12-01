import { inject } from '@angular/core'
import { Router, type CanActivateFn } from '@angular/router'
import { AuthStore } from '@resttek/web-shared'

// Vista de inicio de cada rol operativo: a ella se redirige cuando intenta entrar en una vista no permitida.
const HOME_BY_ROLE: Record<string, string> = {
  cocinero: '/cocina',
  camarero: '/barra',
  manager: '/cocina',
}

/**
 * Permite la ruta solo si el rol del usuario está en `data.roles` de la ruta.
 * Si no lo está, redirige a la vista de inicio de su rol.
 */
export const roleGuard: CanActivateFn = route => {
  const auth = inject(AuthStore)
  const router = inject(Router)

  const allowedRoles: string[] = route.data['roles'] ?? []
  const role = auth.userRole()

  if (role && allowedRoles.includes(role)) return true

  const home = role ? HOME_BY_ROLE[role] : undefined
  return router.createUrlTree([home ?? '/login'])
}
