package com.pklauncher.app.plugins;

import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import android.util.Base64;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;

import java.io.ByteArrayOutputStream;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;

@CapacitorPlugin(name = "PKApps")
public class PKAppsPlugin extends Plugin {

    // Obtener las aplicaciones disponibles
    @PluginMethod
    public void getApps(PluginCall call) {

        PackageManager pm = getContext().getPackageManager();

        Intent intent = new Intent(Intent.ACTION_MAIN);
        intent.addCategory(Intent.CATEGORY_LAUNCHER);

        List<ResolveInfo> apps =
                pm.queryIntentActivities(intent, 0);

        Collections.sort(apps, new Comparator<ResolveInfo>() {
            @Override
            public int compare(ResolveInfo a, ResolveInfo b) {
                return a.loadLabel(pm).toString()
                    .compareToIgnoreCase(b.loadLabel(pm).toString());
            }
        });

        JSArray result = new JSArray();

        for (ResolveInfo app : apps) {

            try {
                String name = app.loadLabel(pm).toString();

                String packageName =
                    app.activityInfo.packageName;

                Drawable icon = app.loadIcon(pm);

                JSObject item = new JSObject();

                item.put("name", name);
                item.put("packageName", packageName);
                item.put("icon", drawableToBase64(icon));

                result.put(item);

            } catch (Exception e) {
                android.util.Log.e(
                    "PKApps",
                    "No se pudo obtener una aplicación",
                    e
                );
            }
        }

        JSObject response = new JSObject();
        response.put("apps", result);

        call.resolve(response);
    }

    // Abrir una aplicación por su identificador
    @PluginMethod
    public void launchApp(PluginCall call) {

        String packageName =
            call.getString("packageName");

        if (packageName == null || packageName.trim().isEmpty()) {
            call.reject("Falta el identificador de la aplicación");
            return;
        }

        try {

            PackageManager pm =
                getContext().getPackageManager();

            Intent launchIntent =
                pm.getLaunchIntentForPackage(packageName);

            if (launchIntent == null) {
                call.reject("No se puede abrir esta aplicación");
                return;
            }

            launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);

            getContext().startActivity(launchIntent);

            call.resolve();

        } catch (Exception e) {

            call.reject(
                "Error al abrir la aplicación: " + e.getMessage()
            );
        }
    }

    // Convertir iconos Android a imágenes PNG Base64
    private String drawableToBase64(Drawable drawable) {

        int width = Math.max(1, drawable.getIntrinsicWidth());
        int height = Math.max(1, drawable.getIntrinsicHeight());

        Bitmap bitmap = Bitmap.createBitmap(
            width,
            height,
            Bitmap.Config.ARGB_8888
        );

        Canvas canvas = new Canvas(bitmap);

        drawable.setBounds(0, 0, width, height);
        drawable.draw(canvas);

        ByteArrayOutputStream output =
            new ByteArrayOutputStream();

        bitmap.compress(
            Bitmap.CompressFormat.PNG,
            100,
            output
        );

        byte[] bytes = output.toByteArray();

        bitmap.recycle();

        return "data:image/png;base64," +
            Base64.encodeToString(bytes, Base64.NO_WRAP);
    }
}
