package io.github.gilmilberg1.touch;

import android.app.Activity;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Paint;
import android.graphics.RectF;
import android.annotation.TargetApi;
import android.content.Intent;
import android.credentials.CredentialManager;
import android.credentials.CredentialOption;
import android.credentials.GetCredentialException;
import android.credentials.GetCredentialRequest;
import android.credentials.GetCredentialResponse;
import android.os.CancellationSignal;
import android.os.OutcomeReceiver;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.view.DisplayCutout;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.*;
import android.webkit.JavascriptInterface;
import android.widget.FrameLayout;
import java.io.IOException;
import org.json.JSONObject;
import java.util.Locale;

/** Opens the online table and keeps the bundled table as an offline fallback. */
public final class TableActivity extends Activity {
    private static final String LOCAL_HOST = "appassets.androidplatform.net";
    private static final String REMOTE_HOST = "touch.gilmilberg1.workers.dev";
    private static final String REMOTE_URL = "https://" + REMOTE_HOST + "/TOUCH/";
    /** The old address. Opened once so it can hand this app's saved progress over to the new one. */
    private static final String OLD_HOST = "gilmilberg1.github.io";
    private static final String OLD_URL = "https://" + OLD_HOST + "/TOUCH/";
    private static final String MOVED = "moved-to-cloudflare";
    private WebView table;
    private View splash;
    /** Sets the camera cutout as CSS variables on the page; rerun after each page load. */
    private String insetsScript = "";

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        table = new WebView(this);
        table.setBackgroundColor(0xff113b30);
        // A WebView does not move its page for padding, so the camera cutout is handed to the page as CSS
        // variables (--app-inset-*), which keep the header and the side controls clear of it.
        table.setOnApplyWindowInsetsListener((view, insets) -> {
            if (Build.VERSION.SDK_INT >= 28) {
                DisplayCutout cutout = insets.getDisplayCutout();
                float density = getResources().getDisplayMetrics().density;
                insetsScript = "(function(s){"
                    + "s.setProperty('--app-inset-top','" + (cutout == null ? 0 : Math.round(cutout.getSafeInsetTop() / density)) + "px');"
                    + "s.setProperty('--app-inset-left','" + (cutout == null ? 0 : Math.round(cutout.getSafeInsetLeft() / density)) + "px');"
                    + "s.setProperty('--app-inset-right','" + (cutout == null ? 0 : Math.round(cutout.getSafeInsetRight() / density)) + "px');"
                    + "s.setProperty('--app-inset-bottom','" + (cutout == null ? 0 : Math.round(cutout.getSafeInsetBottom() / density)) + "px');"
                    + "})(document.documentElement.style)";
                table.evaluateJavascript(insetsScript, null);
            }
            return insets;
        });
        WebSettings settings = table.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        // The table is laid out in CSS pixels like the browser: the phone's font-size setting must not enlarge its
        // text, which pushed the footer taller than the layout expects and moved the table between turns.
        settings.setTextZoom(100);
        settings.setSupportZoom(false);
        table.addJavascriptInterface(new ShareBridge(), "TouchAndroid");
        table.setWebViewClient(new WebViewClient() {
            @Override public void onPageFinished(WebView view, String url) {
                if (url != null && url.startsWith(REMOTE_URL)) moved();
                pageReady = true;
                if (pendingCredential != null) deliverGoogle();
                if (!insetsScript.isEmpty()) view.evaluateJavascript(insetsScript, null);
                view.postDelayed(() -> revealTable(), 180);
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String path = uri.getPath() == null ? "" : uri.getPath();
                boolean table = (uri.toString().startsWith(REMOTE_URL) || uri.toString().startsWith(OLD_URL)) && !path.endsWith(".html")
                    || LOCAL_HOST.equals(uri.getHost());
                if (table) return false;
                // Other https pages (privacy policy, project page) open in the device browser.
                if ("https".equals(uri.getScheme())) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); } catch (RuntimeException ignored) { }
                }
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String path = uri.getPath();
                if (LOCAL_HOST.equals(uri.getHost()) && "https".equals(uri.getScheme()) && path != null
                        && path.startsWith("/TOUCH/") && !path.contains("..")) {
                    String asset = path.substring("/TOUCH/".length());
                    if (asset.isEmpty()) asset = "index.html";
                    try {
                        return new WebResourceResponse(mime(asset), null, getAssets().open(asset));
                    } catch (IOException missing) {
                        // Return a local 404 for missing assets, including unknown requests.
                    }
                }
                // The room server: Frankfurt, plus the older Oregon service kept so a rollback needs no new APK.
                if (uri.toString().startsWith(REMOTE_URL) || uri.toString().startsWith(OLD_URL) ||
                    uri.toString().startsWith("https://touch-game-eu.onrender.com/api/") ||
                    uri.toString().startsWith("https://touch-game.onrender.com/api/")) return null;
                return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", null, null);
            }
            @Override public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                // The old address may be gone (a private repository): skip the handover and open the new one.
                if (request.isForMainFrame() && OLD_HOST.equals(request.getUrl().getHost())) {
                    moved();
                    view.loadUrl(REMOTE_URL);
                    return;
                }
                if (request.isForMainFrame() && REMOTE_HOST.equals(request.getUrl().getHost())) {
                    view.loadUrl("https://" + LOCAL_HOST + "/TOUCH/");
                }
            }
        });
        FrameLayout stage = new FrameLayout(this);
        stage.addView(table, new FrameLayout.LayoutParams(-1, -1));
        splash = new OpeningView();
        stage.addView(splash, new FrameLayout.LayoutParams(-1, -1));
        setContentView(stage);
        hideSystemBars();
        // First start after the move: open the old address once, which forwards to the new one with this
        // app's saved progress, settings and online name. Later starts open the new address directly.
        boolean handedOver = getSharedPreferences("touch", MODE_PRIVATE).getBoolean(MOVED, false);
        table.loadUrl(handedOver ? REMOTE_URL : OLD_URL + "?move=1");
        handleGoogle(getIntent());
    }

    private void moved() {
        getSharedPreferences("touch", MODE_PRIVATE).edit().putBoolean(MOVED, true).apply();
    }

    private void revealTable() {
        if (splash == null) return;
        View opening = splash;
        splash = null;
        opening.animate().alpha(0f).setDuration(600).withEndAction(() -> {
            if (opening.getParent() instanceof FrameLayout) ((FrameLayout) opening.getParent()).removeView(opening);
        }).start();
    }

    /** Native first frame: the table is visible before WebView or network assets exist. */
    private final class OpeningView extends View {
        private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Bitmap artwork = BitmapFactory.decodeResource(getResources(),
            getResources().getIdentifier("opening_table", "drawable", getPackageName()));
        OpeningView() { super(TableActivity.this); paint.setTypeface(android.graphics.Typeface.create("serif", 0)); }
        @Override protected void onDraw(Canvas canvas) {
            float w=getWidth(), h=getHeight(), cx=w/2f;
            canvas.drawColor(Color.rgb(5,15,12));
            // Cover the screen like the lobby's CSS (center, 52% down) so the picture does not jump when the web page appears.
            float scale=Math.max(w/artwork.getWidth(), h/artwork.getHeight());
            float iw=artwork.getWidth()*scale, ih=artwork.getHeight()*scale;
            float left=(w-iw)/2f, top=(h-ih)*.52f;
            canvas.drawBitmap(artwork,null,new RectF(left,top,left+iw,top+ih),paint);
            paint.setTextAlign(Paint.Align.CENTER); paint.setColor(Color.rgb(225,197,130)); paint.setTextSize(w*.055f);
            canvas.drawText("♠  T O U C H",cx,h*.12f,paint);
            paint.setColor(Color.rgb(166,181,171)); paint.setTextSize(w*.032f);
            canvas.drawText("PREPARING YOUR TABLE",cx,h*.88f,paint);
        }
    }

    private final class ShareBridge {
        @JavascriptInterface public String appVersion() {
            try {
                return getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
            } catch (android.content.pm.PackageManager.NameNotFoundException missing) {
                return null;
            }
        }

        @JavascriptInterface public void share(String url) {
            if (url == null || !(url.startsWith(REMOTE_URL + "#room=") || url.startsWith(REMOTE_URL + "#watch=")
                || url.startsWith(REMOTE_URL + "#tournament="))) return;
            runOnUiThread(() -> {
                Intent intent = new Intent(Intent.ACTION_SEND);
                intent.setType("text/plain");
                intent.putExtra(Intent.EXTRA_TEXT, url);
                startActivity(Intent.createChooser(intent, "Share TOUCH invitation"));
            });
        }

        /** Share a short plain-text message, such as a result with a link to the game. */
        @JavascriptInterface public void shareText(String text) {
            if (text == null || text.isEmpty() || text.length() > 500) return;
            runOnUiThread(() -> {
                Intent intent = new Intent(Intent.ACTION_SEND);
                intent.setType("text/plain");
                intent.putExtra(Intent.EXTRA_TEXT, text);
                startActivity(Intent.createChooser(intent, "Share TOUCH"));
            });
        }

        /**
         * Google sign-in over the game with Android's own account sheet (Credential Manager, Android 14 and later).
         * The answer goes to the page like the browser sign-in's; "unsupported" or "error" makes the page fall back to
         * the browser sign-in, "cancelled" leaves the player where they were.
         */
        @JavascriptInterface public void googleSignIn(String clientId) {
            if (clientId == null || !clientId.matches("[0-9]{6,20}-[a-z0-9]{8,64}\\.apps\\.googleusercontent\\.com")) { failGoogle("error"); return; }
            if (Build.VERSION.SDK_INT < 34) { failGoogle("unsupported"); return; }
            runOnUiThread(() -> requestGoogle(clientId));
        }

        /** Redraw the whole table once it settles: some GPUs left stray pixels where cards had moved. */
        @JavascriptInterface public void repaint() {
            runOnUiThread(() -> table.invalidate());
        }

        /** Vibrate with a comma-separated on/off pattern in milliseconds, e.g. "18,40,18". */
        @JavascriptInterface public void vibrate(String pattern) {
            if (pattern == null || pattern.isEmpty() || pattern.length() > 64) return;
            String[] parts = pattern.split(",");
            long[] timings = new long[parts.length + 1];
            try {
                for (int i = 0; i < parts.length; i++) timings[i + 1] = Math.max(0, Math.min(200, Long.parseLong(parts[i].trim())));
            } catch (NumberFormatException e) {
                return;
            }
            Vibrator vibrator = (Vibrator) getSystemService(VIBRATOR_SERVICE);
            if (vibrator != null && vibrator.hasVibrator()) vibrator.vibrate(VibrationEffect.createWaveform(timings, -1));
        }
    }

    @Override public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemBars();
    }

    @SuppressWarnings("deprecation")
    private void hideSystemBars() {
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController controller = getWindow().getInsetsController();
            if (controller != null) {
                controller.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                controller.hide(WindowInsets.Type.systemBars());
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    private static String mime(String asset) {
        switch (asset.substring(asset.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT)) {
            case "html": return "text/html";
            case "js": return "application/javascript";
            case "css": return "text/css";
            case "svg": return "image/svg+xml";
            case "webp": return "image/webp";
            case "png": return "image/png";
            default: return "application/octet-stream";
        }
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        handleGoogle(intent);
    }

    /** Google's signed answer comes back from the browser sign-in page as touchgoogle://link?credential=... */
    private String pendingCredential;
    private boolean pageReady;

    private void handleGoogle(Intent intent) {
        Uri uri = intent == null ? null : intent.getData();
        if (uri == null || !"touchgoogle".equals(uri.getScheme()) || !"link".equals(uri.getHost())) return;
        String credential = uri.getQueryParameter("credential");
        // A Google ID token is three base64url parts; anything else is refused.
        if (credential == null || !credential.matches("[A-Za-z0-9._-]{20,4096}")) return;
        pendingCredential = credential;
        // Before the page has loaded, the answer waits for onPageFinished.
        if (pageReady) deliverGoogle();
    }

    private void deliverGoogle() {
        String js = "(function(c){if(window.touchGoogleCredential){window.touchGoogleCredential(c)}else{window.touchPendingCredential=c;if(window.touchCredentialArrived)window.touchCredentialArrived()}})("
            + JSONObject.quote(pendingCredential) + ")";
        pendingCredential = null;
        table.evaluateJavascript(js, null);
    }

    /** Keys of Google's ID token credential (the values the Google ID library puts in its request and answer). */
    private static final String GOOGLE_ID = "com.google.android.libraries.identity.googleid.";
    private static final String GOOGLE_ID_TOKEN = GOOGLE_ID + "TYPE_GOOGLE_ID_TOKEN_CREDENTIAL";

    @TargetApi(34)
    private void requestGoogle(String clientId) {
        try {
            Bundle data = new Bundle();
            data.putString(GOOGLE_ID + "BUNDLE_KEY_GOOGLE_ID_TOKEN_SUBTYPE", GOOGLE_ID_TOKEN);
            data.putString(GOOGLE_ID + "BUNDLE_KEY_SERVER_CLIENT_ID", clientId);
            // Every Google account on the phone is offered, not only ones that signed in before.
            data.putBoolean(GOOGLE_ID + "BUNDLE_KEY_FILTER_BY_AUTHORIZED_ACCOUNTS", false);
            data.putBoolean(GOOGLE_ID + "BUNDLE_KEY_REQUEST_VERIFIED_PHONE_NUMBER", false);
            data.putBoolean(GOOGLE_ID + "BUNDLE_KEY_AUTO_SELECT_ENABLED", false);
            CredentialOption option = new CredentialOption.Builder(GOOGLE_ID_TOKEN, data, data).build();
            GetCredentialRequest request = new GetCredentialRequest.Builder(new Bundle()).addCredentialOption(option).build();
            CredentialManager manager = getSystemService(CredentialManager.class);
            if (manager == null) { failGoogle("unsupported"); return; }
            manager.getCredential(this, request, new CancellationSignal(), getMainExecutor(),
                new OutcomeReceiver<GetCredentialResponse, GetCredentialException>() {
                    @Override public void onResult(GetCredentialResponse response) {
                        String token = response.getCredential().getData().getString(GOOGLE_ID + "BUNDLE_KEY_ID_TOKEN");
                        if (!GOOGLE_ID_TOKEN.equals(response.getCredential().getType()) || token == null
                            || !token.matches("[A-Za-z0-9._-]{20,4096}")) { failGoogle("error"); return; }
                        pendingCredential = token;
                        if (pageReady) deliverGoogle();
                    }
                    @Override public void onError(GetCredentialException error) {
                        failGoogle(GetCredentialException.TYPE_USER_CANCELED.equals(error.getType()) ? "cancelled" : "error");
                    }
                });
        } catch (RuntimeException error) {
            failGoogle("error");
        }
    }

    /** Tells the page that the account sheet gave no answer; see ShareBridge.googleSignIn. */
    private void failGoogle(String why) {
        runOnUiThread(() -> table.evaluateJavascript("window.touchGoogleFailed&&window.touchGoogleFailed(" + JSONObject.quote(why) + ")", null));
    }

    @Override public void onDestroy() {
        table.destroy();
        super.onDestroy();
    }
}
