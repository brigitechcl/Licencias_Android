# Brigitech Licencias para Android

App de celular **de uso interno** para generar las claves de licencia de las apps de
Windows de Brigitech (Tarjetas, Chapitas, Semitonos, Ruleta) cuando no estamos en el PC.

- Genera exactamente las mismas claves `BRG1` que la app Licencias de escritorio.
- Funciona sin internet.
- **No se publica** en Play Store ni en ningún lado: el APK se instala a mano en los
  celulares del equipo.

## Uso diario

1. Abre la app y escribe la **contraseña del timbre** (la misma de Licencias en el PC).
2. En **Generar**:
   - Elige la aplicación.
   - Escribe el nombre del cliente.
   - Escribe el **código de equipo** que el cliente ve en la ventana de licencia
     (`XXXX-XXXX-XXXX-XXXX`). Se marca "✓ válido" cuando está bien escrito.
   - Elige **Pagada** o **Prueba** y la vigencia (atajos de 2 semanas, 1 mes o 3 meses,
     o fechas libres).
   - Toca **Generar clave**.
3. **Compartir mensaje** abre el menú de Android para mandarlo por WhatsApp o correo.
   También puedes copiar solo la clave o el mensaje.
4. **Leer clave** revisa una clave que te mande un cliente: a qué app, equipo y fechas
   corresponde, y si está firmada por el timbre de Brigitech.

El timbre se bloquea con el candado de arriba, o solo tras 30 minutos sin generar claves.

## Cómo funciona

- El APK lleva dentro el **timbre cifrado** (`timbre.brigitech-clave`), el mismo archivo de
  la app Licencias del PC. La contraseña lo abre en el celular y la clave privada queda
  solo en memoria.
- Esto lo decidió el equipo: quien tenga el APK y la contraseña puede firmar licencias.
  No compartas el APK fuera del equipo.
- El timbre **nunca** va a git: está en `.gitignore` y se copia al compilar.

```text
src/
├── licencia/
│   ├── formato.js        # Copia de cliente/formato.js de Licencias, para el navegador
│   ├── timbre.js         # Abre el timbre (scrypt + AES-256-GCM)
│   ├── productos.js      # Lista de apps: igual a src/main/productos.js de Licencias
│   └── clave-publica.js  # Igual a cliente/clave-publica.js de Licencias
├── dates.js              # Atajos de fechas (mismos cálculos que el PC)
├── main.js               # Interfaz
└── styles.css
scripts/
├── copiar-timbre.mjs     # Copia el timbre del PC a public/ y revisa que sea el de Brigitech
├── build-android.ps1     # Compila el APK
└── iconos-android.ps1    # Genera los iconos desde assets/brigitech-logo.png
tests/compatibilidad.test.js  # Compara con el repo Licencias
```

## Compilar el APK

Necesitas, en el PC que tiene la app Licencias con el timbre:

- Node 22 o superior.
- El repo **Licencias** en la carpeta vecina (`..\Licencias`), para las pruebas.
- **JDK 21** (por ejemplo Temurin 21). `JAVA_HOME` debe apuntar a él; Java 8, 17 o 19 no sirven.
- Android SDK (viene con Android Studio) en `%LOCALAPPDATA%\Android\Sdk`.

```powershell
npm install
npm test
$env:JAVA_HOME = 'C:\ruta\al\jdk-21'
npm run android:apk
```

`npm run android:apk`:

1. Copia el timbre desde `%APPDATA%\Brigitech Licencias\timbre.brigitech-clave`. Si está
   en otro lugar: `npm run timbre -- <ruta>` y después `npm run build`, `npx cap sync android`
   y `powershell -File scripts/build-android.ps1`.
2. Se niega a seguir si el timbre no corresponde a la clave pública de las apps.
3. Deja el APK en `dist-apk\Licencias-Brigitech-<versión>.apk`.

### Instalar en el celular

- Pasa el APK al celular (cable, Drive o WhatsApp **solo dentro del equipo**) y ábrelo.
  Android pedirá permitir "instalar apps desconocidas" para esa app.
- O con cable USB y depuración activada:
  `& "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" install -r dist-apk\Licencias-Brigitech-1.0.0.apk`
- El APK se firma con la llave de depuración del PC que lo compila. Para actualizar sin
  desinstalar, compila siempre desde el mismo PC; si cambia el PC, desinstala la versión
  anterior primero.

## Mantenimiento

- **App nueva de Brigitech:** agrégala en `src/main/productos.js` de Licencias **y** en
  `src/licencia/productos.js` de aquí, y compila un APK nuevo. `npm test` avisa si las
  listas no coinciden.
- **Cambio en `cliente/formato.js` de Licencias:** replícalo en `src/licencia/formato.js` y
  corre `npm test`.
- **Timbre nuevo o contraseña nueva:** compila e instala un APK nuevo.
- **Desarrollo de la interfaz:** `npm run dev` abre la app en el navegador. Sin el timbre en
  `public/` no deja desbloquear; usa `npm run timbre` antes.
