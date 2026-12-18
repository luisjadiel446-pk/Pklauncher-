# PKLauncher Nova 2.0 — cómo aplicar la actualización

Descomprime el zip en la **raíz del repositorio** (las rutas ya coinciden) y acepta reemplazar:

- `www/` (index.html, css/style.css, js/app.js)
- `android/app/src/main/java/com/pklauncher/app/MainActivity.java`
- `android/app/src/main/java/com/pklauncher/app/plugins/PKAppsPlugin.java`
- `android/app/src/main/AndroidManifest.xml` (permisos nuevos)
- `android/app/build.gradle` (versión 2.0) y `android/app/proguard-rules.pro`
- `.github/workflows/android.yml` y `package.json` (script `npm run build`)

Después haz commit y push a `main`: GitHub Actions compila el APK nuevo.
Importante: esta versión **necesita el APK nuevo** (cambia el código nativo); con el APK viejo,
las funciones nuevas muestran «Actualiza la app para usar esta función» y lo demás sigue funcionando.

## Novedades
Nativo: iconos a 128 px con caché (lista mucho más rápida), desinstalar, información de la app,
atajos de aplicación (requiere ser el launcher predeterminado), batería, abrir notificaciones,
actualización automática al instalar/desinstalar apps, botón Home que vuelve al escritorio,
acceso directo a elegir launcher predeterminado.

Interfaz: reordenar favoritos y dock arrastrando, renombrar apps, PIN para apps ocultas,
calculadora y búsqueda web en el cajón, pestañas Juegos y Nuevas, orden y columnas del cajón,
nota rápida, batería, tamaño del reloj, gesto de deslizar hacia abajo configurable,
menú al mantener pulsado el fondo, vibración opcional y diagnóstico copiable.
