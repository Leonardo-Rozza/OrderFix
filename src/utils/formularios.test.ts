import { describe, expect, it } from 'vitest';

const archivos = import.meta.glob<string>(['../**/*.{ts,tsx}', '!../**/*.test.*'], { query: '?raw', import: 'default', eager: true });
const formularios = Object.entries(archivos).filter(([ruta]) => /\/(components|features|pages)\//.test(ruta));

/** Un campo nuevo usa la regla compartida: estos descuidos son los que dejaban pasar emojis, blancos y letras. */
describe('campos de los formularios', () => {
  it('los números usan EnteroInput o MoneyInput, nunca type="number"', () => {
    expect(formularios.length).toBeGreaterThan(100);
    expect(formularios.filter(([, codigo]) => /<input[^>]*type="number"/.test(codigo)).map(([ruta]) => ruta)).toEqual([]);
  });

  it('un número registrado usa registroEntero: valueAsNumber escribe "NaN" en el campo vacío', () => {
    // En un desplegable no se lee: tecnicoId es una lista.
    expect(formularios.flatMap(([, codigo]) => [...codigo.matchAll(/register\(([^,()]+), \{[^}]*valueAsNumber/g)].map(([, campo]) => campo)))
      .toEqual(["'tecnicoId'"]);
  });

  it('los textos de un esquema usan texto, textoLargo o textoExacto', () => {
    const sueltos = formularios.flatMap(([ruta, codigo]) => [...codigo.matchAll(/^\s*(\w+): z\.string\(\)(?!\.overwrite)/gm)]
      .map(([, campo]) => `${ruta.split('/').at(-1)}: ${campo}`));
    // Fechas (las revisa dateInput), contraseñas, un número escrito y el campo trampa del formulario público.
    expect(sueltos.sort()).toEqual([
      'ConsumerRequestForm.tsx: sitioWeb', 'LoginPage.tsx: password', 'RegisterPage.tsx: password',
      'preciosConfigSchema.ts: recargo', 'schemas.ts: fecha', 'schemas.ts: fechaEstimadaEntrega', 'schemas.ts: fechaIngreso',
    ]);
  });
});
