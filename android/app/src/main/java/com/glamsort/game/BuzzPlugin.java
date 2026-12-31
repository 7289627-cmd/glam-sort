package com.glamsort.game;

import android.os.Build;
import android.view.HapticFeedbackConstants;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * The Android half of src/platform/buzz.ts; ios/App/App/BuzzPlugin.swift is the iPhone half. This is the phone's own touch
 * feedback: it needs no permission, and the phone stays still where its owner switched that off.
 */
@CapacitorPlugin(name = "Buzz")
public class BuzzPlugin extends Plugin {

    @PluginMethod
    public void buzz(PluginCall call) {
        boolean win = "win".equals(call.getString("feel"));
        int strong = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
            ? HapticFeedbackConstants.CONFIRM
            : HapticFeedbackConstants.LONG_PRESS;
        getActivity().runOnUiThread(() -> {
            getActivity().getWindow().getDecorView().performHapticFeedback(win ? strong : HapticFeedbackConstants.VIRTUAL_KEY);
            call.resolve();
        });
    }
}
