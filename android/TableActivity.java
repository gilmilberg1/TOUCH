package io.github.gilmilberg1.touch;

import android.app.Activity;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.*;
import java.io.IOException;
import java.util.Locale;

/** Serves the bundled table on one HTTPS origin, including dedicated worker scripts. */
public final class TableActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private WebView table;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        table = new WebView(this);
        table.setBackgroundColor(0xff113b30);
        table.setOnApplyWindowInsetsListener((view, insets) -> {
            view.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets.consumeSystemWindowInsets();
        });
        WebSettings settings = table.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        table.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String path = uri.getPath();
                if (HOST.equals(uri.getHost()) && "https".equals(uri.getScheme()) && path != null
                        && path.startsWith("/TOUCH/") && !path.contains("..")) {
                    String asset = path.substring("/TOUCH/".length());
                    if (asset.isEmpty()) asset = "index.html";
                    try {
                        return new WebResourceResponse(mime(asset), null, getAssets().open(asset));
                    } catch (IOException missing) {
                        // Return a local 404 for missing assets, including unknown requests.
                    }
                }
                return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", null, null);
            }
        });
        setContentView(table);
        table.loadUrl("https://" + HOST + "/TOUCH/");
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
