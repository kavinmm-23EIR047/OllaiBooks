package __APP_PACKAGE__;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URI;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

@CapacitorPlugin(name = "ApkUpdater")
public class ApkUpdaterPlugin extends Plugin {
    private static final String ALLOWED_REPO_PREFIX = "https://github.com/kavinmm-23EIR047/OllaiBooks/";
    private static final long MIN_APK_BYTES = 500_000L;
    private static final int MAX_REDIRECTS = 6;
    private static final ExecutorService EXECUTOR = Executors.newSingleThreadExecutor();
    private static final AtomicBoolean DOWNLOADING = new AtomicBoolean(false);

    private static boolean isAllowedDownloadUrl(String rawUrl) {
        if (rawUrl == null) return false;
        if (rawUrl.startsWith(ALLOWED_REPO_PREFIX)) return true;
        try {
            URI uri = URI.create(rawUrl);
            String host = uri.getHost();
            return "https".equalsIgnoreCase(uri.getScheme())
                && host != null
                && (host.equalsIgnoreCase("github.com")
                    || host.equalsIgnoreCase("objects.githubusercontent.com")
                    || host.toLowerCase().endsWith(".githubusercontent.com"));
        } catch (Exception ignored) {
            return false;
        }
    }

    private static String safeFileVersion(String version) {
        String clean = (version == null ? "latest" : version).replaceAll("[^a-zA-Z0-9._-]", "_");
        return clean.isEmpty() ? "latest" : clean;
    }

    private File getUpdatesDir() {
        File dir = new File(getContext().getCacheDir(), "updates");
        if (!dir.exists()) {
            //noinspection ResultOfMethodCallIgnored
            dir.mkdirs();
        }
        return dir;
    }

    private File getApkFile(String version) {
        return new File(getUpdatesDir(), "OllaiBooks-" + safeFileVersion(version) + ".apk");
    }

    private static boolean hasZipMagicHeader(File file) {
        if (file == null || !file.exists() || file.length() < MIN_APK_BYTES) return false;
        try (FileInputStream in = new FileInputStream(file)) {
            int b0 = in.read();
            int b1 = in.read();
            return b0 == 0x50 && b1 == 0x4B;
        } catch (Exception ignored) {
            return false;
        }
    }

    private JSObject launchPackageInstaller(File apkFile, String version) {
        Context context = getContext();
        JSObject result = new JSObject();
        result.put("version", version);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !context.getPackageManager().canRequestPackageInstalls()) {
            Intent permIntent = new Intent(
                Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:" + context.getPackageName())
            );
            permIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(permIntent);
            result.put("status", "permission-required");
            return result;
        }

        Uri apkUri = FileProvider.getUriForFile(context, context.getPackageName() + ".fileprovider", apkFile);
        Intent installIntent = new Intent(Intent.ACTION_VIEW);
        installIntent.setDataAndType(apkUri, "application/vnd.android.package-archive");
        installIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_GRANT_READ_URI_PERMISSION);
        context.startActivity(installIntent);
        result.put("status", "installing");
        return result;
    }

    private void emitProgress(String status, String version, int percent, long downloadedBytes, long totalBytes) {
        JSObject data = new JSObject();
        data.put("status", status);
        data.put("version", version);
        data.put("percent", percent);
        data.put("downloadedBytes", downloadedBytes);
        data.put("totalBytes", totalBytes);
        notifyListeners("apkDownloadProgress", data);
    }

    @PluginMethod
    public void canRequestPackageInstalls(PluginCall call) {
        boolean allowed = Build.VERSION.SDK_INT < Build.VERSION_CODES.O
            || getContext().getPackageManager().canRequestPackageInstalls();
        JSObject res = new JSObject();
        res.put("allowed", allowed);
        call.resolve(res);
    }

    @PluginMethod
    public void hasDownloadedUpdate(PluginCall call) {
        String version = safeFileVersion(call.getString("version", "latest"));
        File apkFile = getApkFile(version);
        JSObject res = new JSObject();
        res.put("downloaded", hasZipMagicHeader(apkFile));
        res.put("version", version);
        call.resolve(res);
    }

    @PluginMethod
    public void installCachedUpdate(PluginCall call) {
        String version = safeFileVersion(call.getString("version", "latest"));
        File apkFile = getApkFile(version);
        if (!hasZipMagicHeader(apkFile)) {
            call.reject("Downloaded update APK is missing or incomplete.");
            return;
        }
        try {
            call.resolve(launchPackageInstaller(apkFile, version));
        } catch (Exception err) {
            call.reject(err.getMessage() != null ? err.getMessage() : "Could not open Android installer.");
        }
    }

    @PluginMethod
    public void downloadAndInstall(PluginCall call) {
        String urlString = call.getString("url", "");
        String version = safeFileVersion(call.getString("version", "latest"));
        boolean autoLaunch = call.getBoolean("autoLaunch", true);

        if (!isAllowedDownloadUrl(urlString)) {
            call.reject("Refusing to download APK from untrusted host.");
            return;
        }

        File targetApk = getApkFile(version);
        if (hasZipMagicHeader(targetApk)) {
            emitProgress("downloaded", version, 100, targetApk.length(), targetApk.length());
            if (autoLaunch) {
                try {
                    call.resolve(launchPackageInstaller(targetApk, version));
                } catch (Exception err) {
                    call.reject(err.getMessage() != null ? err.getMessage() : "Could not start update installer.");
                }
            } else {
                JSObject res = new JSObject();
                res.put("status", "downloaded");
                res.put("version", version);
                call.resolve(res);
            }
            return;
        }

        if (!DOWNLOADING.compareAndSet(false, true)) {
            JSObject busy = new JSObject();
            busy.put("status", "downloading");
            busy.put("version", version);
            call.resolve(busy);
            return;
        }

        EXECUTOR.submit(() -> {
            HttpURLConnection conn = null;
            File updatesDir = getUpdatesDir();
            File partFile = new File(updatesDir, "OllaiBooks-" + version + ".apk.part");
            try {
                File[] existing = updatesDir.listFiles();
                if (existing != null) {
                    for (File f : existing) {
                        if (!f.getName().equals(targetApk.getName())) {
                            //noinspection ResultOfMethodCallIgnored
                            f.delete();
                        }
                    }
                }

                String currentUrl = urlString;
                int statusCode = -1;
                for (int hop = 0; hop <= MAX_REDIRECTS; hop++) {
                    if (!isAllowedDownloadUrl(currentUrl)) {
                        throw new SecurityException("Untrusted redirect target.");
                    }
                    conn = (HttpURLConnection) new URL(currentUrl).openConnection();
                    conn.setInstanceFollowRedirects(false);
                    conn.setConnectTimeout(15_000);
                    conn.setReadTimeout(30_000);
                    conn.setRequestProperty("User-Agent", "OllaiBooks-Android-Updater");
                    statusCode = conn.getResponseCode();
                    if (statusCode == HttpURLConnection.HTTP_MOVED_TEMP
                        || statusCode == HttpURLConnection.HTTP_MOVED_PERM
                        || statusCode == HttpURLConnection.HTTP_SEE_OTHER
                        || statusCode == 307
                        || statusCode == 308) {
                        String location = conn.getHeaderField("Location");
                        conn.disconnect();
                        if (location == null || location.isEmpty()) {
                            throw new IllegalStateException("Redirect missing Location header.");
                        }
                        currentUrl = new URL(new URL(currentUrl), location).toString();
                        continue;
                    }
                    break;
                }

                if (statusCode < 200 || statusCode >= 300 || conn == null) {
                    throw new IllegalStateException("APK download failed with HTTP " + statusCode);
                }

                long totalBytes = conn.getContentLengthLong();
                long downloaded = 0L;
                int lastPercent = -1;
                emitProgress("downloading", version, 0, 0L, totalBytes);

                try (InputStream in = new BufferedInputStream(conn.getInputStream());
                     FileOutputStream out = new FileOutputStream(partFile)) {
                    byte[] buffer = new byte[16 * 1024];
                    int read;
                    while ((read = in.read(buffer)) != -1) {
                        out.write(buffer, 0, read);
                        downloaded += read;
                        if (totalBytes > 0) {
                            int pct = (int) Math.min(99, (downloaded * 100L) / totalBytes);
                            if (pct >= lastPercent + 2) {
                                lastPercent = pct;
                                emitProgress("downloading", version, pct, downloaded, totalBytes);
                            }
                        }
                    }
                    out.flush();
                }

                if ((totalBytes > 0 && downloaded != totalBytes) || !hasZipMagicHeader(partFile)) {
                    //noinspection ResultOfMethodCallIgnored
                    partFile.delete();
                    throw new IllegalStateException("Downloaded APK file is incomplete or invalid.");
                }

                if (targetApk.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    targetApk.delete();
                }
                if (!partFile.renameTo(targetApk)) {
                    throw new IllegalStateException("Could not finalize downloaded APK file.");
                }

                emitProgress("downloaded", version, 100, targetApk.length(), targetApk.length());
                if (autoLaunch) {
                    call.resolve(launchPackageInstaller(targetApk, version));
                } else {
                    JSObject done = new JSObject();
                    done.put("status", "downloaded");
                    done.put("version", version);
                    call.resolve(done);
                }
            } catch (Exception err) {
                if (partFile.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    partFile.delete();
                }
                String message = err.getMessage() != null ? err.getMessage() : "APK download failed.";
                emitProgress("error", version, 0, 0L, 0L);
                call.reject(message);
            } finally {
                DOWNLOADING.set(false);
                if (conn != null) conn.disconnect();
            }
        });
    }
}
