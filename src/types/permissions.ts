/**
 * Permisos del sistema.
 *
 * CAMBIO DE PRODUCTO: el sistema ya NO usa planes/suscripciones (Freemium).
 * Todo es 100% accesible — `usePermissions` devuelve acceso total permanente.
 * Se conserva esta interfaz (booleanos) por compatibilidad con los consumidores.
 */
export interface UserPermissions {
  canViewDevices: boolean;
  canViewCameras: boolean;
  canViewLiveCamera: boolean;
  canViewMap: boolean;
  canManageDevices: boolean;
}
