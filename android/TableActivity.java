package io.github.gilmilberg1.touch;

import android.app.Activity;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.DisplayCutout;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.*;
import android.webkit.JavascriptInterface;
import android.widget.FrameLayout;
import java.io.IOException;
import java.util.Locale;

/** Opens the online table and keeps the bundled table as an offline fallback. */
public final class TableActivity extends Activity {
    private static final String LOCAL_HOST = "appassets.androidplatform.net";
    private static final String REMOTE_HOST = "touch-game.onrender.com";
    private static final String REMOTE_URL = "https://" + REMOTE_HOST + "/TOUCH/";
    private WebView table;
    private View splash;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        table = new WebView(this);
        table.setBackgroundColor(0xff113b30);
        table.setOnApplyWindowInsetsListener((view, insets) -> {
            if (Build.VERSION.SDK_INT >= 28) {
                DisplayCutout cutout = insets.getDisplayCutout();
                view.setPadding(cutout == null ? 0 : cutout.getSafeInsetLeft(),
                    cutout == null ? 0 : cutout.getSafeInsetTop(),
                    cutout == null ? 0 : cutout.getSafeInsetRight(),
                    cutout == null ? 0 : cutout.getSafeInsetBottom());
            }
            return insets;
        });
        WebSettings settings = table.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        table.addJavascriptInterface(new ShareBridge(), "TouchAndroid");
        table.setWebViewClient(new WebViewClient() {
            @Override public void onPageFinished(WebView view, String url) {
                view.postDelayed(() -> revealTable(), 180);
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                String host = request.getUrl().getHost();
                return !REMOTE_HOST.equals(host) && !LOCAL_HOST.equals(host);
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
                if (REMOTE_HOST.equals(uri.getHost()) && "https".equals(uri.getScheme())) return null;
                return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", null, null);
            }
            @Override public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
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
        table.loadUrl(REMOTE_URL);
    }

    private void revealTable() {
        if (splash == null) return;
        View opening = splash;
        splash = null;
        opening.animate().alpha(0f).setDuration(420).withEndAction(() -> {
            if (opening.getParent() instanceof FrameLayout) ((FrameLayout) opening.getParent()).removeView(opening);
        }).start();
    }

    /** Native first frame: the table is visible before WebView or network assets exist. */
    private final class OpeningView extends View {
        private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        OpeningView() { super(TableActivity.this); paint.setTypeface(android.graphics.Typeface.create("serif", 0)); }
        @Override protected void onDraw(Canvas canvas) {
            float w=getWidth(), h=getHeight(), cx=w/2f, cy=h*.48f;
            canvas.drawColor(Color.rgb(5,15,12));
            paint.setColor(Color.rgb(12,50,37));
            canvas.drawOval(new RectF(w*.06f,h*.12f,w*.94f,h*.85f),paint);
            paint.setStyle(Paint.Style.STROKE); paint.setStrokeWidth(Math.max(2,w*.004f)); paint.setColor(Color.rgb(116,94,51));
            canvas.drawOval(new RectF(w*.06f,h*.12f,w*.94f,h*.85f),paint); paint.setStyle(Paint.Style.FILL);
            paint.setTextAlign(Paint.Align.CENTER); paint.setColor(Color.rgb(225,197,130)); paint.setTextSize(w*.055f);
            canvas.drawText("♠  T O U C H",cx,h*.14f,paint);
            card(canvas,cx-w*.20f,cy,w*.28f,w*.39f,-9,"J","♠",Color.rgb(24,24,22));
            card(canvas,cx,cy-h*.025f,w*.30f,w*.42f,0,"Q","♥",Color.rgb(155,30,42));
            card(canvas,cx+w*.20f,cy,w*.28f,w*.39f,9,"K","♣",Color.rgb(24,24,22));
            paint.setColor(Color.rgb(166,181,171)); paint.setTextSize(w*.032f);
            canvas.drawText("PREPARING YOUR TABLE",cx,h*.80f,paint);
        }
        private void card(Canvas c,float x,float y,float width,float height,float angle,String rank,String suit,int ink) {
            c.save(); c.rotate(angle,x,y); RectF r=new RectF(x-width/2,y-height/2,x+width/2,y+height/2);
            paint.setShadowLayer(width*.08f,0,width*.06f,Color.BLACK); setLayerType(View.LAYER_TYPE_SOFTWARE,paint);
            paint.setColor(Color.rgb(249,246,236)); c.drawRoundRect(r,width*.07f,width*.07f,paint); paint.clearShadowLayer();
            paint.setTextAlign(Paint.Align.LEFT); paint.setColor(ink); paint.setTextSize(width*.25f); c.drawText(rank,r.left+width*.10f,r.top+height*.18f,paint);
            paint.setTextAlign(Paint.Align.CENTER); paint.setTextSize(width*.43f); c.drawText(suit,x,y+height*.08f,paint); c.restore();
        }
    }

    private final class ShareBridge {
        @JavascriptInterface public void share(String url) {
            if (url == null || !url.startsWith(REMOTE_URL + "#room=")) return;
            runOnUiThread(() -> {
                Intent intent = new Intent(Intent.ACTION_SEND);
                intent.setType("text/plain");
                intent.putExtra(Intent.EXTRA_TEXT, url);
                startActivity(Intent.createChooser(intent, "Share TOUCH invitation"));
            });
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

    @Override public void onDestroy() {
        table.destroy();
        super.onDestroy();
    }
}
