package com.glamsort.game;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    // The game answers "false" when it used the press itself, to close a dialog or go back to the board (src/phone.ts).
    private static final String ASK_GAME = "window.dispatchEvent(new Event('glam:back', { cancelable: true }))";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(AgeCheckPlugin.class);
        registerPlugin(BuzzPlugin.class);
        super.onCreate(savedInstanceState);
        // The phone's own text size would enlarge every word inside the fixed board and cut names off.
        if (getBridge() != null) getBridge().getWebView().getSettings().setTextZoom(100);
        EdgeToEdge.enable(this);
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (getBridge() == null) {
                    finish();
                    return;
                }
                getBridge().eval(ASK_GAME, (answer) -> {
                    if (!"false".equals(answer)) moveTaskToBack(true);
                });
            }
        });
    }
}
