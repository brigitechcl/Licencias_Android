# CLAUDE.md — Licencias de Brigitech para Android

App Android **interna** (Capacitor 8 + Vite) para generar claves `BRG1` de las apps de
**Windows** de Brigitech desde el celular. No se publica en ninguna tienda. El
[README](README.md) explica el uso y cómo compilar.

El sistema completo (formato, timbre, módulo cliente) está documentado en el
`CLAUDE.md` del repo Licencias (`..\Licencias`, `brigitechcl/Licencias`). Léelo antes de
cambiar algo de `src/licencia/`.

## Reglas

1. **Compatibilidad con el PC.** `src/licencia/formato.js` es una copia de
   `cliente/formato.js` de Licencias, adaptada al navegador (`@noble` en vez de `crypto` de
   Node). Las claves deben salir idénticas a las del PC. Cualquier cambio se prueba con
   `npm test`, que compara contra el repo Licencias.
2. **Timbre dentro del APK.** Decisión del equipo (30/11/2026): el APK lleva el timbre
   **cifrado** y la app pide la contraseña. Nunca:
   - subir el timbre a git (`*.brigitech-clave` está en `.gitignore`);
   - escribir la contraseña en el código, en archivos o en la memoria de la IA;
   - guardar la clave privada abierta fuera de la memoria.
3. **Sin publicar.** No se agregan Play Store, telemetría ni conexiones a internet.
4. **Listas iguales.** `productos.js` y `clave-publica.js` deben ser iguales a los de
   Licencias (lo revisa `npm test`).
5. **Git.** Repo `brigitechcl/Licencias_Android`, rama `main`. Commit y push solo cuando
   la persona lo pida, con la cuenta colaboradora `RicardoSoto97`. Nunca force push.

## Comandos

```bash
npm install
npm test             # compatibilidad con ../Licencias (no usa el timbre real)
npm run dev          # interfaz en el navegador
npm run android:apk  # copia el timbre, compila y deja el APK en dist-apk/ (requiere JDK 21)
```

## Entorno

- JDK 21 en el PC de Ricardo: `C:\Users\ricardo\.jdks\jdk-21.0.13.1+2` (Temurin). El
  `JAVA_HOME` global apunta a Java 8: configúralo solo en la terminal de la compilación.
- La primera compilación tarda varios minutos (Gradle descarga dependencias). Al
  terminar, el daemon de Gradle sigue vivo; eso es normal.

## Pruebas de la interfaz sin el timbre real

Copia `index.html`, `src/` y `public/` a una carpeta temporal, enlaza `node_modules`,
crea un timbre de prueba con `crearAlmacen` de `../Licencias/src/main/timbre.js` y pon su
clave pública en la copia de `src/licencia/clave-publica.js`. Nunca reemplaces la clave
pública real en el repo.

## Estilo

- Interfaz, mensajes y comentarios en español.
- `src/licencia/` y `scripts/` con nombres en español; `src/main.js` y `src/dates.js` en
  inglés, como el JS de interfaz de Licencias.
- Dependencias de producción solo las necesarias: Capacitor y `@noble` (criptografía).
