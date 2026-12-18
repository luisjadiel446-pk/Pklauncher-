package com.pklauncher.app;

import android.content.Intent;
import android.os.Bundle;

import androidx.activity.EdgeToEdge;

import com.getcapacitor.BridgeActivity;
import com.pklauncher.app.plugins.PKAppsPlugin;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {

        registerPlugin(PKAppsPlugin.class);

        super.onCreate(savedInstanceState);

        EdgeToEdge.enable(this);
    }

    /**
     * Al pulsar Home con el launcher ya abierto, avisa a la interfaz para que vuelva
     * al escritorio (cierra cajón, menús y hojas abiertas).
     */
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (intent != null
            && Intent.ACTION_MAIN.equals(intent.getAction())
            && intent.hasCategory(Intent.CATEGORY_HOME)
            && getBridge() != null) {
            getBridge().triggerWindowJSEvent("pkhome");
        }
    }
}
