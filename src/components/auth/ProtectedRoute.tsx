"use client";

interface ProtectedRouteProps {
  children: React.ReactNode;
  requireAuth?: boolean;
}

/**
 * BYPASS TEMPORAL de sesión: muestra el contenido protegido SIN exigir login,
 * para poder revisar las pantallas de adentro (devices, map, etc.).
 * Para volver a proteger las rutas, restaura la versión con `useAuth` (ver
 * historial de git) o pídemelo y la reactivo.
 */
export function ProtectedRoute({ children }: ProtectedRouteProps) {
  return <>{children}</>;
}

export default ProtectedRoute;
