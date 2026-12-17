package com.pklauncher.app;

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
}
