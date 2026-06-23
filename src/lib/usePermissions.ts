"use client";

import type { UserPermissions } from "@/types/permissions";

/**
 * Acceso TOTAL y permanente. El producto dejó de usar planes/suscripciones:
 * todas las funciones (mapa, cámaras en vivo, gestión) están disponibles para
 * todos. Se mantiene el hook para no tocar a los consumidores.
 */
const FULL_ACCESS: UserPermissions = {
  canViewDevices: true,
  canViewCameras: true,
  canViewLiveCamera: true,
  canViewMap: true,
  canManageDevices: true,
};

export function usePermissions() {
  return { permissions: FULL_ACCESS, loading: false, ...FULL_ACCESS };
}
