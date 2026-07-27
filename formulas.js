/**
 * =============================================================================
 *  formulas.js — Constantes y fórmulas de referencia de las dos herramientas.
 * =============================================================================
 *
 *  IMPORTANTE — alcance real de cada herramienta (léelo antes de tocar nada):
 *
 *  1) CALCULADORA CAE: el sistema real de Certificados de Ahorro Energético
 *     (Real Decreto 36/2023 + Orden TED/845/2023) tiene más de 50 fichas de
 *     medidas estandarizadas, cada una con su propia fórmula oficial. Esta
 *     herramienta NO reproduce el catálogo completo — implementa solo 2
 *     medidas con una fórmula física simple y defendible (potencia × horas,
 *     o consumo antes/después), y da el resultado en unidades físicas
 *     (kWh/año, tep/año) sin nunca inventar un valor en euros, porque el
 *     precio de mercado del CAE fluctúa y no es un dato seguro para
 *     hardcodear. Cualquier medida no cubierta cae en el modo "Otra
 *     actuación", que no calcula nada y remite a un sujeto delegado.
 *
 *  2) DIAGNÓSTICO CBAM/EUDR: NO es una calculadora de emisiones. El cálculo
 *     real de emisiones incorporadas (CBAM) exige datos verificados del
 *     proveedor/productor (Reglamento de Ejecución (UE) 2023/1773) que un
 *     formulario web no puede tener. Esta herramienta solo determina
 *     aplicabilidad (¿te afecta esta normativa?) y da una checklist de
 *     próximos pasos — nunca un número de emisiones.
 * =============================================================================
 */

// ---------------------------------------------------------------------------
// CAE — Certificados de Ahorro Energético
// ---------------------------------------------------------------------------

// Factor de conversión estándar (IDAE / Eurostat): 1 tep = 11.630 kWh
const KWH_POR_TEP = 11630;

const CAE_MEDIDAS = {
  led: {
    label: "Sustitución de iluminación por LED",
    descripcion:
      "Calcula el ahorro a partir de la potencia instalada antes y después de la sustitución, y las horas de funcionamiento anuales.",
    campos: [
      { id: "potenciaAntes", label: "Potencia instalada ANTES (kW)", tipo: "number", min: 0, step: 0.01 },
      { id: "potenciaDespues", label: "Potencia instalada DESPUÉS (kW)", tipo: "number", min: 0, step: 0.01 },
      { id: "horasAnuales", label: "Horas de funcionamiento al año", tipo: "number", min: 0, step: 1, placeholder: "p. ej. 2500" },
    ],
    calcular(valores) {
      const { potenciaAntes, potenciaDespues, horasAnuales } = valores;
      const kwhAhorrados = Math.max(0, (potenciaAntes - potenciaDespues) * horasAnuales);
      return {
        kwhAhorrados,
        tepAnuales: kwhAhorrados / KWH_POR_TEP,
        detalleCalculo: `(${potenciaAntes} kW − ${potenciaDespues} kW) × ${horasAnuales} h/año = ${kwhAhorrados.toFixed(0)} kWh/año`,
      };
    },
  },
  climatizacion: {
    label: "Sustitución de caldera / climatización",
    descripcion:
      "Calcula el ahorro a partir del consumo energético anual estimado antes y después de la sustitución del equipo (en kWh, tal como figura en la factura o en un estudio energético).",
    campos: [
      { id: "consumoAntes", label: "Consumo energético anual ANTES (kWh/año)", tipo: "number", min: 0, step: 1 },
      { id: "consumoDespues", label: "Consumo energético anual DESPUÉS estimado (kWh/año)", tipo: "number", min: 0, step: 1 },
    ],
    calcular(valores) {
      const { consumoAntes, consumoDespues } = valores;
      const kwhAhorrados = Math.max(0, consumoAntes - consumoDespues);
      return {
        kwhAhorrados,
        tepAnuales: kwhAhorrados / KWH_POR_TEP,
        detalleCalculo: `${consumoAntes} kWh/año − ${consumoDespues} kWh/año = ${kwhAhorrados.toFixed(0)} kWh/año`,
      };
    },
  },
  otra: {
    label: "Otro tipo de actuación",
    descripcion:
      "Tu actuación no está entre las dos medidas calculadas por esta herramienta. El catálogo oficial (Orden TED/845/2023) tiene más de 50 fichas de medidas estandarizadas, cada una con su propia fórmula, y también existe la vía de \"actuaciones singulares\".",
    campos: [],
    calcular() {
      return { kwhAhorrados: null, tepAnuales: null, detalleCalculo: null };
    },
  },
};

// ---------------------------------------------------------------------------
// CBAM — Mecanismo de Ajuste en Frontera por Carbono
// ---------------------------------------------------------------------------

const CBAM_SECTORES = [
  { value: "cemento", label: "Cemento" },
  { value: "electricidad", label: "Electricidad" },
  { value: "fertilizantes", label: "Fertilizantes" },
  { value: "hierro_acero", label: "Hierro y acero" },
  { value: "aluminio", label: "Aluminio" },
  { value: "hidrogeno", label: "Hidrógeno" },
  { value: "ninguno", label: "Ninguno de estos / no lo sé" },
];

// Exención de minimis: importaciones anuales por debajo de este umbral (t/año)
// de mercancías cubiertas por CBAM quedan exentas de las obligaciones.
const CBAM_UMBRAL_MINIMIS_TONELADAS = 50;

// ---------------------------------------------------------------------------
// EUDR — Reglamento de Deforestación de la UE
// ---------------------------------------------------------------------------

const EUDR_MATERIAS_PRIMAS = [
  { value: "madera", label: "Madera y productos derivados (muebles, papel, etc.)" },
  { value: "ganado", label: "Ganado vacuno (carne y cuero)" },
  { value: "cacao", label: "Cacao y derivados (chocolate, etc.)" },
  { value: "cafe", label: "Café" },
  { value: "aceite_palma", label: "Aceite de palma y derivados" },
  { value: "caucho", label: "Caucho y derivados (neumáticos, etc.)" },
  { value: "soja", label: "Soja" },
  { value: "ninguno", label: "Ninguna de estas / no lo sé" },
];
