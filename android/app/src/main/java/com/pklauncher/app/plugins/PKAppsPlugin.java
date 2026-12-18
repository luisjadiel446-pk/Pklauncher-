package com.pklauncher.app.plugins;

import android.content.ActivityNotFoundException;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ApplicationInfo;
import android.content.pm.LauncherApps;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.content.pm.ShortcutInfo;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Rect;
import android.graphics.drawable.Drawable;
import android.net.Uri;
import android.os.BatteryManager;
import android.os.Bundle;
import android.os.Process;
import android.provider.Settings;
import android.util.Base64;
import android.util.Log;

import androidx.core.content.ContextCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.ByteArrayOutputStream;
import java.lang.reflect.Method;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Puente nativo de PKLauncher Nova.
 *
 * Métodos: getApps, launchApp, openAppInfo, uninstallApp, getShortcuts, startShortcut,
 * openUrl, openHomeSettings, isDefaultHome, getBattery, expandNotifications.
 * Evento: "appsChanged" (se instala, actualiza o elimina una aplicación).
 */
@CapacitorPlugin(name = "PKApps")
public class PKAppsPlugin extends Plugin {

    private static final String TAG = "PKApps";
    private static final int ICON_PX = 128;
    private static final int MAX_SHORTCUTS = 5;

    // Caché de iconos ya convertidos: evita rehacer cientos de PNG en cada actualización.
    private final Map<String, String> iconCache = new ConcurrentHashMap<>();
    private BroadcastReceiver packageReceiver;

    /* ───────── Ciclo de vida ───────── */

    @Override
    public void load() {
        packageReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                try {
                    JSObject data = new JSObject();
                    Uri uri = intent.getData();
                    data.put("packageName", uri != null ? uri.getSchemeSpecificPart() : "");
                    data.put("action", intent.getAction());
                    notifyListeners("appsChanged", data);
                } catch (Exception e) {
                    Log.w(TAG, "No se pudo notificar el cambio de aplicaciones", e);
                }
            }
        };
        IntentFilter filter = new IntentFilter();
        filter.addAction(Intent.ACTION_PACKAGE_ADDED);
        filter.addAction(Intent.ACTION_PACKAGE_REMOVED);
        filter.addAction(Intent.ACTION_PACKAGE_REPLACED);
        filter.addAction(Intent.ACTION_PACKAGE_CHANGED);
        filter.addDataScheme("package");
        try {
            ContextCompat.registerReceiver(getContext(), packageReceiver, filter, ContextCompat.RECEIVER_EXPORTED);
        } catch (Exception e) {
            Log.w(TAG, "No se pudo registrar el receptor de paquetes", e);
        }
    }

    @Override
    protected void handleOnDestroy() {
        try {
            if (packageReceiver != null) getContext().unregisterReceiver(packageReceiver);
        } catch (Exception ignored) {
            // ya estaba liberado
        }
    }

    /* ───────── Aplicaciones ───────── */

    @PluginMethod
    public void getApps(PluginCall call) {
        try {
            PackageManager pm = getContext().getPackageManager();
            Intent intent = new Intent(Intent.ACTION_MAIN);
            intent.addCategory(Intent.CATEGORY_LAUNCHER);
            List<ResolveInfo> resolved = pm.queryIntentActivities(intent, 0);

            Set<String> seen = new HashSet<>();
            JSArray result = new JSArray();

            for (ResolveInfo info : resolved) {
                try {
                    String packageName = info.activityInfo.packageName;
                    if (!seen.add(packageName)) continue;

                    long installed = 0;
                    long updated = 0;
                    try {
                        PackageInfo pkg = pm.getPackageInfo(packageName, 0);
                        installed = pkg.firstInstallTime;
                        updated = pkg.lastUpdateTime;
                    } catch (PackageManager.NameNotFoundException ignored) {
                        // sin datos de instalación
                    }

                    JSObject item = new JSObject();
                    item.put("name", String.valueOf(info.loadLabel(pm)));
                    item.put("packageName", packageName);
                    item.put("icon", iconFor(pm, info, packageName, updated));
                    item.put("installTime", installed);
                    item.put("updateTime", updated);
                    item.put("isGame", isGame(info.activityInfo.applicationInfo));
                    item.put("isSystem", isSystem(info.activityInfo.applicationInfo));
                    result.put(item);
                } catch (Exception e) {
                    Log.e(TAG, "No se pudo obtener una aplicación", e);
                }
            }

            JSObject response = new JSObject();
            response.put("apps", result);
            call.resolve(response);
        } catch (Exception e) {
            call.reject("No se pudo leer la lista de aplicaciones: " + e.getMessage());
        }
    }

    @PluginMethod
    public void launchApp(PluginCall call) {
        String packageName = call.getString("packageName");
        if (!validPackage(packageName)) {
            call.reject("Falta el identificador de la aplicación");
            return;
        }
        try {
            Intent launchIntent = getContext().getPackageManager().getLaunchIntentForPackage(packageName);
            if (launchIntent == null) {
                call.reject("No se puede abrir esta aplicación");
                return;
            }
            launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(launchIntent);
            call.resolve();
        } catch (Exception e) {
            call.reject("Error al abrir la aplicación: " + e.getMessage());
        }
    }

    @PluginMethod
    public void openAppInfo(PluginCall call) {
        String packageName = call.getString("packageName");
        if (!validPackage(packageName)) {
            call.reject("Paquete no válido");
            return;
        }
        startSafely(call, new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + packageName)));
    }

    @PluginMethod
    public void uninstallApp(PluginCall call) {
        String packageName = call.getString("packageName");
        if (!validPackage(packageName)) {
            call.reject("Paquete no válido");
            return;
        }
        startSafely(call, new Intent(Intent.ACTION_DELETE, Uri.parse("package:" + packageName)));
    }

    /* ───────── Atajos de aplicación (pulsación larga) ───────── */

    @PluginMethod
    public void getShortcuts(PluginCall call) {
        JSArray list = new JSArray();
        String packageName = call.getString("packageName");
        try {
            LauncherApps launcherApps = (LauncherApps) getContext().getSystemService(Context.LAUNCHER_APPS_SERVICE);
            // Solo disponible cuando PKLauncher es el launcher predeterminado.
            if (launcherApps != null && validPackage(packageName) && launcherApps.hasShortcutHostPermission()) {
                LauncherApps.ShortcutQuery query = new LauncherApps.ShortcutQuery();
                query.setPackage(packageName);
                query.setQueryFlags(
                    LauncherApps.ShortcutQuery.FLAG_MATCH_DYNAMIC
                        | LauncherApps.ShortcutQuery.FLAG_MATCH_MANIFEST
                        | LauncherApps.ShortcutQuery.FLAG_MATCH_PINNED
                );
                List<ShortcutInfo> shortcuts = launcherApps.getShortcuts(query, Process.myUserHandle());
                if (shortcuts != null) {
                    int count = 0;
                    for (ShortcutInfo shortcut : shortcuts) {
                        if (!shortcut.isEnabled() || shortcut.getShortLabel() == null) continue;
                        JSObject item = new JSObject();
                        item.put("id", shortcut.getId());
                        item.put("label", shortcut.getShortLabel().toString());
                        list.put(item);
                        if (++count >= MAX_SHORTCUTS) break;
                    }
                }
            }
        } catch (Exception e) {
            Log.w(TAG, "No se pudieron leer los atajos", e);
        }
        JSObject response = new JSObject();
        response.put("shortcuts", list);
        call.resolve(response);
    }

    @PluginMethod
    public void startShortcut(PluginCall call) {
        String packageName = call.getString("packageName");
        String id = call.getString("id");
        if (!validPackage(packageName) || id == null || id.isEmpty()) {
            call.reject("Atajo no válido");
            return;
        }
        try {
            LauncherApps launcherApps = (LauncherApps) getContext().getSystemService(Context.LAUNCHER_APPS_SERVICE);
            if (launcherApps == null) {
                call.reject("Atajos no disponibles");
                return;
            }
            launcherApps.startShortcut(packageName, id, (Rect) null, (Bundle) null, Process.myUserHandle());
            call.resolve();
        } catch (Exception e) {
            call.reject("No se pudo abrir el atajo: " + e.getMessage());
        }
    }

    /* ───────── Sistema ───────── */

    @PluginMethod
    public void openUrl(PluginCall call) {
        String url = call.getString("url");
        if (url == null) {
            call.reject("Falta la dirección");
            return;
        }
        Uri uri = Uri.parse(url.trim());
        String scheme = uri.getScheme();
        if (scheme == null || !(scheme.equalsIgnoreCase("https") || scheme.equalsIgnoreCase("http"))) {
            call.reject("Solo se permiten direcciones http o https");
            return;
        }
        startSafely(call, new Intent(Intent.ACTION_VIEW, uri));
    }

    @PluginMethod
    public void openHomeSettings(PluginCall call) {
        try {
            Intent intent = new Intent(Settings.ACTION_HOME_SETTINGS);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (ActivityNotFoundException e) {
            startSafely(call, new Intent(Settings.ACTION_SETTINGS));
        } catch (Exception e) {
            call.reject("No se pudo abrir los ajustes: " + e.getMessage());
        }
    }

    @PluginMethod
    public void isDefaultHome(PluginCall call) {
        boolean isDefault = false;
        try {
            Intent home = new Intent(Intent.ACTION_MAIN);
            home.addCategory(Intent.CATEGORY_HOME);
            ResolveInfo info = getContext().getPackageManager().resolveActivity(home, PackageManager.MATCH_DEFAULT_ONLY);
            isDefault = info != null && info.activityInfo != null
                && getContext().getPackageName().equals(info.activityInfo.packageName);
        } catch (Exception e) {
            Log.w(TAG, "No se pudo comprobar el launcher predeterminado", e);
        }
        JSObject response = new JSObject();
        response.put("value", isDefault);
        call.resolve(response);
    }

    @PluginMethod
    public void getBattery(PluginCall call) {
        JSObject response = new JSObject();
        try {
            Intent battery = getContext().registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
            if (battery != null) {
                int level = battery.getIntExtra(BatteryManager.EXTRA_LEVEL, -1);
                int scale = battery.getIntExtra(BatteryManager.EXTRA_SCALE, -1);
                int status = battery.getIntExtra(BatteryManager.EXTRA_STATUS, -1);
                if (level >= 0 && scale > 0) {
                    response.put("level", Math.round(level * 100f / scale));
                    response.put("charging", status == BatteryManager.BATTERY_STATUS_CHARGING
                        || status == BatteryManager.BATTERY_STATUS_FULL);
                }
            }
        } catch (Exception e) {
            Log.w(TAG, "No se pudo leer la batería", e);
        }
        call.resolve(response);
    }

    /** Despliega el panel de notificaciones (usa la API oculta StatusBarManager; puede no existir en todos los equipos). */
    @PluginMethod
    public void expandNotifications(PluginCall call) {
        try {
            Object statusBar = getContext().getSystemService("statusbar");
            Class<?> manager = Class.forName("android.app.StatusBarManager");
            Method expand = manager.getMethod("expandNotificationsPanel");
            expand.invoke(statusBar);
            call.resolve();
        } catch (Exception e) {
            call.reject("No disponible en este dispositivo");
        }
    }

    /* ───────── Utilidades ───────── */

    private void startSafely(PluginCall call, Intent intent) {
        try {
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("No se pudo completar la acción: " + e.getMessage());
        }
    }

    private boolean validPackage(String packageName) {
        return packageName != null && packageName.matches("[A-Za-z0-9_.]+");
    }

    @SuppressWarnings("deprecation")
    private boolean isGame(ApplicationInfo info) {
        if (info == null) return false;
        return info.category == ApplicationInfo.CATEGORY_GAME
            || (info.flags & ApplicationInfo.FLAG_IS_GAME) != 0;
    }

    private boolean isSystem(ApplicationInfo info) {
        return info != null && (info.flags & ApplicationInfo.FLAG_SYSTEM) != 0;
    }

    private String iconFor(PackageManager pm, ResolveInfo info, String packageName, long updated) {
        String key = packageName + ":" + updated + ":" + ICON_PX;
        String cached = iconCache.get(key);
        if (cached != null) return cached;
        String encoded = drawableToBase64(info.loadIcon(pm));
        // Si cambia el icono tras una actualización, la clave nueva sustituye a la anterior.
        iconCache.put(key, encoded);
        return encoded;
    }

    /** Dibuja el icono a un tamaño fijo (128 px) y lo codifica como PNG Base64. */
    private String drawableToBase64(Drawable drawable) {
        Bitmap bitmap = Bitmap.createBitmap(ICON_PX, ICON_PX, Bitmap.Config.ARGB_8888);
        try {
            Canvas canvas = new Canvas(bitmap);
            drawable.setBounds(0, 0, ICON_PX, ICON_PX);
            drawable.draw(canvas);
            ByteArrayOutputStream output = new ByteArrayOutputStream();
            bitmap.compress(Bitmap.CompressFormat.PNG, 100, output);
            return "data:image/png;base64," + Base64.encodeToString(output.toByteArray(), Base64.NO_WRAP);
        } finally {
            bitmap.recycle();
        }
    }
}
