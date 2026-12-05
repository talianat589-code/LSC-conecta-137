
export type MuestraGesto = {
  nombre: string;
  momento: number;
};

export type SecuenciaDetectada = {
  id: string;
  pasos: string[];
  inicio: string;
  fin: string;
  estado: "experimental";
};

export const MAX_PASOS_SECUENCIA = 8;

const MAX_SECUENCIAS = 50;
const CLAVE_HISTORIAL = "lsc-conecta-secuencias-v1";

function normalizarGesto(nombre: string): string {
  return nombre
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLocaleLowerCase("es-CO");
}

function esSecuenciaValida(
  valor: unknown
): valor is SecuenciaDetectada {
  if (
    !valor ||
    typeof valor !== "object" ||
    Array.isArray(valor)
  ) {
    return false;
  }

  const secuencia = valor as SecuenciaDetectada;

  return (
    typeof secuencia.id === "string" &&
    secuencia.id.trim().length > 0 &&
    Array.isArray(secuencia.pasos) &&
    secuencia.pasos.length >= 2 &&
    secuencia.pasos.length <= MAX_PASOS_SECUENCIA &&
    secuencia.pasos.every(
      (paso) =>
        typeof paso === "string" &&
        paso.trim().length > 0
    ) &&
    typeof secuencia.inicio === "string" &&
    Number.isFinite(Date.parse(secuencia.inicio)) &&
    typeof secuencia.fin === "string" &&
    Number.isFinite(Date.parse(secuencia.fin)) &&
    Date.parse(secuencia.fin) >= Date.parse(secuencia.inicio) &&
    secuencia.estado === "experimental"
  );
}

export function agregarMuestra(
  historial: MuestraGesto[],
  nombre: string,
  momento = Date.now()
): MuestraGesto[] {
  if (
    typeof nombre !== "string" ||
    !nombre.trim() ||
    !Number.isFinite(momento)
  ) {
    return historial;
  }

  const nuevoNombre = normalizarGesto(nombre);

  if (!nuevoNombre) return historial;

  const ultimo = historial[historial.length - 1];

  // Evita repetir el mismo gesto en cada fotograma.
  if (
    ultimo &&
    normalizarGesto(ultimo.nombre) === nuevoNombre
  ) {
    return historial;
  }

  // No elimina silenciosamente las muestras más antiguas.
  if (historial.length >= MAX_PASOS_SECUENCIA) {
    return historial;
  }

  return [
    ...historial,
    { nombre: nombre.trim(), momento },
  ];
}

export function crearSecuencia(
  pasos: MuestraGesto[]
): SecuenciaDetectada | null {
  if (!Array.isArray(pasos)) return null;

  const muestrasValidas = pasos.filter(
    (paso) =>
      paso &&
      typeof paso.nombre === "string" &&
      paso.nombre.trim().length > 0 &&
      Number.isFinite(paso.momento)
  );

  if (
    muestrasValidas.length < 2 ||
    muestrasValidas.length > MAX_PASOS_SECUENCIA
  ) {
    return null;
  }

  const primera = muestrasValidas[0];
  const ultima = muestrasValidas[muestrasValidas.length - 1];

  if (ultima.momento < primera.momento) {
    return null;
  }

  const nueva: SecuenciaDetectada = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    pasos: muestrasValidas.map((paso) => paso.nombre.trim()),
    inicio: new Date(primera.momento).toISOString(),
    fin: new Date(ultima.momento).toISOString(),
    estado: "experimental",
  };

  return esSecuenciaValida(nueva) ? nueva : null;
}

export function guardarSecuencia(
  secuencias: SecuenciaDetectada[],
  nueva: SecuenciaDetectada
): SecuenciaDetectada[] {
  if (!esSecuenciaValida(nueva)) return secuencias;

  const anteriores = secuencias.filter(esSecuenciaValida);

  const sinDuplicado = anteriores.filter(
    (secuencia) => secuencia.id !== nueva.id
  );

  return [nueva, ...sinDuplicado].slice(0, MAX_SECUENCIAS);
}

export function cargarSecuencias(): SecuenciaDetectada[] {
  try {
    const contenido = localStorage.getItem(CLAVE_HISTORIAL);

    if (!contenido) return [];

    const datos: unknown = JSON.parse(contenido);

    if (!Array.isArray(datos)) return [];

    return datos
      .filter(esSecuenciaValida)
      .slice(0, MAX_SECUENCIAS);
  } catch {
    return [];
  }
}

export function persistirSecuencias(
  secuencias: SecuenciaDetectada[]
): boolean {
  try {
    if (
      !Array.isArray(secuencias) ||
      !secuencias.every(esSecuenciaValida)
    ) {
      return false;
    }

    localStorage.setItem(
      CLAVE_HISTORIAL,
      JSON.stringify(secuencias.slice(0, MAX_SECUENCIAS))
    );

    return true;
  } catch {
    return false;
  }
}

export function borrarSecuenciasGuardadas(): boolean {
  try {
    localStorage.removeItem(CLAVE_HISTORIAL);
    return true;
  } catch {
    return false;
  }
}
