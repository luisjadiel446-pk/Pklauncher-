# Reglas de ProGuard / R8 de PKLauncher Nova

# El plugin nativo se invoca por nombre desde JavaScript; no se debe renombrar ni recortar.
-keep class com.pklauncher.app.plugins.** { *; }
-keepclassmembers class * {
    @com.getcapacitor.PluginMethod public *;
}

# Mantener información de línea para depurar errores de versiones release.
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile
