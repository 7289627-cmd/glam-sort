package com.glamsort.game;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.play.agesignals.AgeSignalsAccessRequest;
import com.google.android.play.agesignals.AgeSignalsManager;
import com.google.android.play.agesignals.AgeSignalsManagerFactory;
import com.google.android.play.agesignals.AgeSignalsRequest;
import com.google.android.play.agesignals.AgeSignalsResult;
import com.google.android.play.agesignals.ApplicableAgeFeaturesRequest;
import com.google.android.play.agesignals.model.AgeSignalsStatus;
import com.google.android.play.agesignals.model.ApplicableAgeFeature;

/**
 * The Android half of src/platform/age-check.ts; ios/App/App/AgeCheckPlugin.swift is the iPhone half.
 * Texas, and California from January 1, 2027, want an app to ask the store for the player's age range when it opens.
 * Google Play says where that applies. Nobody else is asked anything. Google allows the answer to be used only to
 * follow such laws: here it only takes ads or personal ads away. It is never saved and never leaves the phone.
 */
@CapacitorPlugin(name = "AgeCheck")
public class AgeCheckPlugin extends Plugin {

    private static final int TEEN = 13;
    private static final int ADULT = 18;

    /** "unknown": no such law here. Google Play can't tell, or the law applies and no answer comes: "teen", the careful way. */
    @PluginMethod
    public void ask(PluginCall call) {
        try {
            AgeSignalsManager play = AgeSignalsManagerFactory.create(getContext().getApplicationContext());
            play.getApplicableAgeFeatures(ApplicableAgeFeaturesRequest.builder().build())
                .addOnSuccessListener((here) -> {
                    boolean law = here.features() != null && here.features().contains(ApplicableAgeFeature.MANDATORY_SHARING);
                    if (law) askAccess(play, call);
                    else answer(call, "unknown");
                })
                .addOnFailureListener((e) -> answer(call, "teen"));
        } catch (RuntimeException e) {
            answer(call, "teen");
        }
    }

    private void askAccess(AgeSignalsManager play, PluginCall call) {
        try {
            play.requestAgeSignalsAccess(AgeSignalsAccessRequest.builder().setActivity(getActivity()).build())
                .addOnSuccessListener((access) -> {
                    Integer status = access.ageSignalsStatus();
                    if (status != null && status == AgeSignalsStatus.SHARED) askAge(play, call);
                    else answer(call, "teen");
                })
                .addOnFailureListener((e) -> answer(call, "teen"));
        } catch (RuntimeException e) {
            answer(call, "teen");
        }
    }

    private void askAge(AgeSignalsManager play, PluginCall call) {
        try {
            play.checkAgeSignals(AgeSignalsRequest.builder().build())
                .addOnSuccessListener((age) -> answer(call, group(age)))
                .addOnFailureListener((e) -> answer(call, "teen"));
        } catch (RuntimeException e) {
            answer(call, "teen");
        }
    }

    private static String group(AgeSignalsResult age) {
        Integer from = age.ageLower();
        Integer to = age.ageUpper();
        if (to != null && to < TEEN) return "child";
        return from != null && from >= ADULT ? "adult" : "teen";
    }

    private static void answer(PluginCall call, String group) {
        JSObject out = new JSObject();
        out.put("group", group);
        call.resolve(out);
    }
}
