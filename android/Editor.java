package bg.kalinpetrov.drawaspro;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.view.WindowInsets;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;

public final class Editor extends Activity {
    private static final String ROOT = "https://appassets.androidplatform.net/";
    private static final int OPEN = 1, SAVE = 2;
    private WebView view;
    private ValueCallback<Uri[]> chooser;
    private byte[] pending;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        view = new WebView(this);
        android.widget.FrameLayout frame = new android.widget.FrameLayout(this);
        frame.addView(view);
        setContentView(frame);
        if (android.os.Build.VERSION.SDK_INT >= 35) {
            frame.setOnApplyWindowInsetsListener((v, insets) -> {
                android.graphics.Insets edges = insets.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(edges.left, edges.top, edges.right, edges.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        WebSettings settings = view.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        settings.setUseWideViewPort(true);
        settings.setSupportZoom(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        view.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest r) {
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView w, WebResourceRequest r) {
                String url = r.getUrl().toString();
                if (url.startsWith(ROOT)) {
                    String path = r.getUrl().getPath().substring(1);
                    if (path.contains("..") || path.startsWith("/"))
                        return new WebResourceResponse("text/plain", "UTF-8", null);
                    String type = MimeTypeMap.getSingleton().getMimeTypeFromExtension(
                        MimeTypeMap.getFileExtensionFromUrl(url));
                    if (path.endsWith(".js")) type = "text/javascript";
                    if (path.endsWith(".html")) type = "text/html";
                    if (path.endsWith(".css")) type = "text/css";
                    if (path.endsWith(".svg")) type = "image/svg+xml";
                    if (path.endsWith(".woff2")) type = "font/woff2";
                    try {
                        return new WebResourceResponse(type, type != null && type.startsWith("text/")
                            ? "UTF-8" : null, getAssets().open(path));
                    } catch (IOException ignored) {}
                }
                return new WebResourceResponse("text/plain", "UTF-8", null);
            }
        });
        view.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView w, ValueCallback<Uri[]> callback,
                    FileChooserParams params) {
                if (chooser != null) chooser.onReceiveValue(null);
                chooser = callback;
                try {
                    startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT)
                        .addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), OPEN);
                } catch (android.content.ActivityNotFoundException missing) {
                    chooser = null;
                    callback.onReceiveValue(null);
                    message("No file picker available");
                }
                return true;
            }
        });
        view.addJavascriptInterface(new Export(), "DrawAsProAndroid");
        view.loadUrl(ROOT + "index.html");
    }

    public final class Export {
        @JavascriptInterface public void save(String name, String data) {
            String type;
            if (name.endsWith(".json")) type = "application/json";
            else if (name.endsWith(".pdf")) type = "application/pdf";
            else if (name.endsWith(".png")) type = "image/png";
            else if (name.endsWith(".svg")) type = "image/svg+xml";
            else return;
            byte[] bytes = Base64.decode(data, Base64.DEFAULT);
            runOnUiThread(() -> {
                if (pending != null || isDestroyed()) return;
                pending = bytes;
                try {
                    startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                        .addCategory(Intent.CATEGORY_OPENABLE).setType(type)
                        .putExtra(Intent.EXTRA_TITLE, name.replace('/', '_')), SAVE);
                } catch (android.content.ActivityNotFoundException missing) {
                    pending = null;
                    message("No file picker available");
                }
            });
        }
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
        if (uri != null && !"content".equals(uri.getScheme())) uri = null;
        if (request == OPEN && chooser != null) {
            chooser.onReceiveValue(uri == null ? null : new Uri[]{uri});
            chooser = null;
        } else if (request == SAVE) {
            byte[] bytes = pending;
            pending = null;
            if (uri == null) return;
            if (bytes == null) {
                message("Export interrupted. Please try again.");
                return;
            }
            Uri target = uri;
            new Thread(() -> {
                try (OutputStream out = getContentResolver().openOutputStream(target, "wt")) {
                    if (out == null) throw new IOException();
                    out.write(bytes);
                } catch (Exception e) {
                    message("Could not save file");
                    return;
                }
                message("File saved");
            }).start();
        }
    }

    private void message(String text) {
        runOnUiThread(() -> Toast.makeText(this, text, Toast.LENGTH_SHORT).show());
    }

    @Override public void onBackPressed() {
        view.evaluateJavascript(
            "window.dispatchEvent(new Event('drawaspro-back', {cancelable:true}))",
            result -> {
                if (!isDestroyed() && !"false".equals(result)) moveTaskToBack(true);
            });
    }

    @Override protected void onDestroy() {
        if (chooser != null) chooser.onReceiveValue(null);
        ((android.view.ViewGroup) view.getParent()).removeView(view);
        view.destroy();
        super.onDestroy();
    }
}
