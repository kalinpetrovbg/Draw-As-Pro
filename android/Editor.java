package bg.kalinpetrov.drawaspro;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.util.AtomicFile;
import android.view.WindowInsets;
import android.webkit.*;
import android.widget.Toast;
import android.widget.Button;
import android.view.View;
import java.nio.charset.StandardCharsets;
import java.io.*;

public final class Editor extends Activity {
    private static final String ROOT = "https://appassets.androidplatform.net/";
    private static final int OPEN = 1, SAVE = 2;
    private WebView view;
    private ValueCallback<Uri[]> chooser;
    private byte[] pending;
    private Button status;
    private int attempt;
    private Updates updates;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        updates = new Updates(this);
        view = new WebView(this);
        android.widget.FrameLayout frame = new android.widget.FrameLayout(this);
        frame.addView(view);
        status = new Button(this);
        status.setTextColor(0xff563ad0);
        status.setBackgroundColor(0xfff6f7fc);
        status.setAllCaps(false);
        status.setOnClickListener(v -> loadEditor());
        frame.addView(status, -1, -1);
        setContentView(frame);
        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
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
        settings.setBlockNetworkLoads(true);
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
                String scheme = r.getUrl().getScheme();
                if ("https".equals(scheme) || "http".equals(scheme))
                    return new WebResourceResponse("text/plain", "UTF-8", null);
                return null;
            }
        });
        view.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onJsConfirm(WebView w, String url, String message, JsResult result) {
                if (!message.startsWith("Delete \"")) return false;
                android.app.AlertDialog dialog = new android.app.AlertDialog.Builder(Editor.this)
                    .setTitle("Delete page?")
                    .setMessage(message)
                    .setNegativeButton("Cancel", (d, which) -> result.cancel())
                    .setPositiveButton("Delete", (d, which) -> result.confirm())
                    .setOnCancelListener(d -> result.cancel())
                    .show();
                dialog.getButton(android.app.AlertDialog.BUTTON_POSITIVE).setTextColor(0xffb62040);
                return true;
            }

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
        loadEditor();
    }

    private void loadEditor() {
        int token = ++attempt;
        status.setText("DrawAsPro\n\nЗареждане…");
        status.setEnabled(false);
        status.setVisibility(View.VISIBLE);
        new Thread(() -> {
            try (InputStream input = getAssets().open("index.html");
                 ByteArrayOutputStream bytes = new ByteArrayOutputStream()) {
                byte[] buffer = new byte[16384];
                int n;
                while ((n = input.read(buffer)) != -1) bytes.write(buffer, 0, n);
                String html = new String(bytes.toByteArray(), StandardCharsets.UTF_8);
                runOnUiThread(() -> {
                    if (isDestroyed() || token != attempt) return;
                    // Keep the original secure origin for existing IndexedDB documents.
                    view.loadDataWithBaseURL(ROOT, html, "text/html", "UTF-8", ROOT + "index.html");
                    view.postDelayed(() -> checkEditor(token), 300);
                    view.postDelayed(() -> showFailure(token, "WebView"), 15000);
                });
            } catch (IOException error) {
                runOnUiThread(() -> showFailure(token, "index.html"));
            }
        }).start();
    }

    private void checkEditor(int token) {
        if (isDestroyed() || token != attempt) return;
        view.evaluateJavascript("document.querySelector('#root .board') ? 1 : (window.startupError || 0)",
            result -> {
                if (isDestroyed() || token != attempt) return;
                if ("1".equals(result)) {
                    attempt++;
                    status.setVisibility(View.GONE);
                    updates.check(false);
                } else if (result != null && result.startsWith("\"")) {
                    showFailure(token, result);
                } else {
                    view.postDelayed(() -> checkEditor(token), 300);
                }
            });
    }

    private void showFailure(int token, String reason) {
        if (isDestroyed() || token != attempt) return;
        attempt++;
        status.setText("DrawAsPro\n\nРедакторът не се зареди.\n" + reason
            + "\n\nДокосни за нов опит.");
        status.setEnabled(true);
    }

    public final class Export {
        private final AtomicFile workspace = new AtomicFile(new File(getFilesDir(), "workspace.json"));

        @JavascriptInterface public synchronized String readDocument() {
            try {
                return new String(workspace.readFully(), StandardCharsets.UTF_8);
            } catch (FileNotFoundException missing) {
                return workspace.getBaseFile().exists() ? null : "";
            } catch (IOException failure) {
                return null;
            }
        }

        @JavascriptInterface public synchronized boolean writeDocument(String json) {
            if (json == null || json.isEmpty()) return false;
            FileOutputStream out = null;
            try {
                out = workspace.startWrite();
                out.write(json.getBytes(StandardCharsets.UTF_8));
                workspace.finishWrite(out);
                return true;
            } catch (IOException failure) {
                if (out != null) workspace.failWrite(out);
                return false;
            }
        }

        @JavascriptInterface public String readGrid() {
            return getSharedPreferences("canvas", MODE_PRIVATE).getString("grid", "");
        }

        @JavascriptInterface public boolean writeGrid(int size, boolean snap, boolean dots) {
            if (size < 1 || size > 256) return false;
            String json = "{\"size\":" + size + ",\"snap\":" + snap + ",\"dots\":" + dots + "}";
            android.content.SharedPreferences prefs = getSharedPreferences("canvas", MODE_PRIVATE);
            if (json.equals(prefs.getString("grid", ""))) return true;
            // JavaScript interface calls execute on WebView's bridge thread.
            return prefs.edit().putString("grid", json).commit();
        }

        @JavascriptInterface public void checkUpdates() {
            runOnUiThread(() -> updates.check(true));
        }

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
        updates.onResult(request);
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

    @Override protected void onRestart() {
        super.onRestart();
        if (status.getVisibility() == View.GONE) updates.check(false);
    }

    @Override protected void onDestroy() {
        updates.close();
        if (chooser != null) chooser.onReceiveValue(null);
        ((android.view.ViewGroup) view.getParent()).removeView(view);
        view.destroy();
        super.onDestroy();
    }
}
