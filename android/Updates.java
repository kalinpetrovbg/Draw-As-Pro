package bg.kalinpetrov.drawaspro;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.provider.Settings;
import android.widget.Toast;
import java.io.*;
import java.net.*;
import java.security.MessageDigest;
import java.util.Arrays;
import javax.net.ssl.HttpsURLConnection;
import org.json.*;

final class Updates {
    private static final String REPO = "kalinpetrovbg/Draw-As-Pro";
    private static final String RELEASES = "https://api.github.com/repos/" + REPO + "/releases?per_page=30";
    private static final String DOWNLOAD = "https://github.com/" + REPO + "/releases/download/";
    private static final int SETTINGS = 81;
    private static final int MAX_BYTES = 64 * 1024 * 1024;
    private final Activity activity;
    private boolean checking, manual, busy;
    private long checkedAt;
    private File ready;
    private AlertDialog progress;

    Updates(Activity activity) {
        this.activity = activity;
    }

    private boolean closed() {
        return activity.isFinishing() || activity.isDestroyed();
    }

    private void notice(String text) {
        Toast.makeText(activity, text, Toast.LENGTH_LONG).show();
    }

    private static final class Release {
        final String version, url, hash;
        Release(String version, String hash) {
            this.version = version;
            this.hash = hash;
            this.url = DOWNLOAD + "android-v" + version + "/DrawAsPro-" + version + ".apk";
        }
    }

    private static int compare(String a, String b) {
        String[] x = a.split("\\."), y = b.split("\\.");
        for (int i = 0; i < 3; i++) {
            int diff = Integer.compare(Integer.parseInt(x[i]), Integer.parseInt(y[i]));
            if (diff != 0) return diff;
        }
        return 0;
    }

    private Release latest() throws Exception {
        ByteArrayOutputStream data = new ByteArrayOutputStream();
        fetch(RELEASES, data, 3 * 1024 * 1024);
        JSONArray releases = new JSONArray(data.toString("UTF-8"));
        String installed = activity.getPackageManager().getPackageInfo(activity.getPackageName(), 0).versionName;
        Release best = null;
        for (int i = 0; i < releases.length(); i++) {
            JSONObject r = releases.getJSONObject(i);
            String tag = r.optString("tag_name");
            if (r.optBoolean("draft") || r.optBoolean("prerelease")
                    || !tag.matches("android-v[0-9]{1,8}\\.[0-9]{1,8}\\.[0-9]{1,8}")) continue;
            String v = tag.substring("android-v".length());
            if (compare(v, best == null ? installed : best.version) <= 0) continue;
            JSONArray files = r.getJSONArray("assets");
            for (int j = 0; j < files.length(); j++) {
                JSONObject asset = files.getJSONObject(j);
                String digest = asset.optString("digest");
                if (!digest.matches("sha256:[0-9a-f]{64}")) continue;
                Release candidate = new Release(v, digest.substring(7));
                if (candidate.url.equals(asset.optString("browser_download_url"))
                        && "uploaded".equals(asset.optString("state"))) best = candidate;
            }
        }
        return best;
    }

    private static void fetch(String address, OutputStream out, int limit) throws IOException {
        URL url = new URL(address);
        for (int hop = 0; hop < 5; hop++) {
            String host = url.getHost();
            if (!"https".equals(url.getProtocol()) || !(host.equals("github.com")
                    || host.equals("api.github.com") || host.endsWith(".githubusercontent.com")))
                throw new IOException("Unexpected download location");
            HttpsURLConnection c = (HttpsURLConnection) url.openConnection();
            try {
                c.setRequestProperty("User-Agent", "DrawAsPro-Android");
                c.setConnectTimeout(8000);
                c.setReadTimeout(15000);
                c.setInstanceFollowRedirects(false);
                c.setUseCaches(false);
                int status = c.getResponseCode();
                if (status >= 300 && status < 400 && c.getHeaderField("Location") != null) {
                    url = new URL(url, c.getHeaderField("Location"));
                    continue;
                }
                if (status != 200) throw new IOException("GitHub status " + status);
                try (InputStream input = c.getInputStream()) {
                    byte[] buffer = new byte[16384];
                    int n;
                    while ((n = input.read(buffer)) != -1) {
                        limit -= n;
                        if (limit < 0) throw new IOException("Response too large");
                        out.write(buffer, 0, n);
                    }
                }
                return;
            } finally {
                c.disconnect();
            }
        }
        throw new IOException("Too many redirects");
    }

    void check(boolean requested) {
        if (closed() || busy) return;
        long now = android.os.SystemClock.elapsedRealtime();
        if (!requested && checkedAt != 0 && now - checkedAt < 60000) return;
        if (requested) {
            manual = true;
            notice("Проверка за обновления…");
        }
        if (checking) return;
        checking = true;
        checkedAt = now;
        new Thread(() -> {
            try {
                Release release = latest();
                activity.runOnUiThread(() -> checked(release, false));
            } catch (Exception failure) {
                activity.runOnUiThread(() -> checked(null, true));
            }
        }).start();
    }

    private void checked(Release release, boolean failed) {
        checking = false;
        boolean requested = manual;
        manual = false;
        if (closed()) return;
        if (release == null) {
            if (requested) notice(failed ? "Няма връзка с GitHub. Опитай отново по-късно."
                                         : "Използваш най-новата версия.");
            return;
        }
        busy = true;
        new AlertDialog.Builder(activity)
            .setIcon(activity.getApplicationInfo().icon)
            .setTitle("Нова версия на DrawAsPro")
            .setMessage("Версия " + release.version + " е налична в GitHub. Да я изтегля ли? Android ще поиска потвърждение преди инсталирането.")
            .setNegativeButton("По-късно", (d, w) -> busy = false)
            .setOnCancelListener(d -> busy = false)
            .setPositiveButton("Обнови", (d, w) -> download(release))
            .show();
    }

    private void download(Release release) {
        progress = new AlertDialog.Builder(activity)
            .setMessage("Изтегляне и проверка на DrawAsPro " + release.version + "…")
            .setCancelable(false).setNegativeButton("Отказ", (d, w) -> busy = false).show();
        AlertDialog current = progress;
        new Thread(() -> {
            File tmp = null;
            try {
                tmp = File.createTempFile("update-", ".apk", activity.getCacheDir());
                MessageDigest digest = MessageDigest.getInstance("SHA-256");
                try (OutputStream out = new java.security.DigestOutputStream(new FileOutputStream(tmp), digest)) {
                    fetch(release.url, out, MAX_BYTES);
                }
                StringBuilder hash = new StringBuilder();
                for (byte b : digest.digest()) hash.append(String.format("%02x", b & 255));
                if (!release.hash.equals(hash.toString())) throw new IOException("Checksum mismatch");
                PackageManager pm = activity.getPackageManager();
                PackageInfo installed = pm.getPackageInfo(activity.getPackageName(), PackageManager.GET_SIGNATURES);
                PackageInfo next = pm.getPackageArchiveInfo(tmp.getAbsolutePath(), PackageManager.GET_SIGNATURES);
                if (next == null || !installed.packageName.equals(next.packageName)
                        || !release.version.equals(next.versionName) || next.versionCode <= installed.versionCode
                        || installed.signatures == null || installed.signatures.length == 0
                        || !Arrays.equals(installed.signatures, next.signatures))
                    throw new IOException("Invalid update");
                File verified = tmp;
                activity.runOnUiThread(() -> finishDownload(current, verified));
            } catch (Exception failure) {
                if (tmp != null) tmp.delete();
                activity.runOnUiThread(() -> finishDownload(current, null));
            }
        }).start();
    }

    private void finishDownload(AlertDialog current, File verified) {
        if (closed() || current != progress || !current.isShowing()) {
            if (verified != null) verified.delete();
            return;
        }
        current.dismiss();
        ready = UpdateFile.apk(activity);
        if (verified == null || !verified.renameTo(ready)) {
            if (verified != null) verified.delete();
            busy = false;
            notice("Обновлението не може да се изтегли или провери. Опитай отново.");
            return;
        }
        if (activity.getPackageManager().canRequestPackageInstalls()) {
            install();
        } else {
            new AlertDialog.Builder(activity)
                .setTitle("Разрешение за обновяване")
                .setMessage("Android изисква разрешение за инсталиране от DrawAsPro. След промяната се върни в приложението, за да потвърдиш обновяването.")
                .setNegativeButton("Отказ", (d, w) -> busy = false)
                .setOnCancelListener(d -> busy = false)
                .setPositiveButton("Настройки", (d, w) -> {
                    try {
                        activity.startActivityForResult(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                            Uri.parse("package:" + activity.getPackageName())), SETTINGS);
                    } catch (RuntimeException unavailable) {
                        busy = false;
                        notice("Настройките за инсталиране не са достъпни.");
                    }
                }).show();
        }
    }

    void onResult(int request) {
        if (request != SETTINGS) return;
        if (ready != null && activity.getPackageManager().canRequestPackageInstalls()) install();
        else busy = false;
    }

    private void install() {
        busy = false;
        try {
            activity.startActivity(new Intent(Intent.ACTION_VIEW)
                .setDataAndType(UpdateFile.URI, UpdateFile.MIME)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
        } catch (RuntimeException unavailable) {
            notice("Android не може да отвори инсталатора.");
        }
    }

    void close() {
        if (progress != null) progress.dismiss();
    }
}
