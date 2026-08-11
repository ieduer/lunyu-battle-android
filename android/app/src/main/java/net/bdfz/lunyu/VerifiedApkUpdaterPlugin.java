package net.bdfz.lunyu;

import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.util.Log;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.LinkedHashSet;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

@CapacitorPlugin(name = "VerifiedApkUpdater")
public class VerifiedApkUpdaterPlugin extends Plugin {

    private static final String TAG = "VerifiedApkUpdater";
    private static final long MAX_APK_BYTES = 250L * 1024L * 1024L;
    private static final int CONNECT_TIMEOUT_MS = 15_000;
    private static final int READ_TIMEOUT_MS = 30_000;

    private final AtomicBoolean inFlight = new AtomicBoolean(false);
    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    @PluginMethod
    public void install(PluginCall call) {
        String appId = call.getString("appId");
        String version = call.getString("version");
        String apkUrl = call.getString("apkUrl");
        String expectedSha256 = call.getString("sha256");
        Long expectedVersionCode = integralNumber(call, "versionCode");
        Long expectedSize = integralNumber(call, "size");

        getActivity().runOnUiThread(
            () -> validateAndScheduleInstall(
                call,
                appId,
                version,
                apkUrl,
                expectedSha256,
                expectedVersionCode,
                expectedSize
            )
        );
    }

    private void validateAndScheduleInstall(
        PluginCall call,
        String appId,
        String version,
        String apkUrl,
        String expectedSha256,
        Long expectedVersionCode,
        Long expectedSize
    ) {
        try {
            ApkIdentityPolicy.requireTrustedCaller(getBridge().getWebView().getUrl());
            ApkIdentityPolicy.requireTrustedApkUrl(apkUrl, version);
            if (
                appId == null ||
                version == null ||
                apkUrl == null ||
                expectedVersionCode == null ||
                expectedSize == null ||
                expectedSize < 1 ||
                expectedSize > MAX_APK_BYTES ||
                expectedSha256 == null ||
                !expectedSha256.matches("^[a-f0-9]{64}$")
            ) {
                throw new IllegalArgumentException("更新資料不完整");
            }
            if (!getContext().getPackageName().equals(appId)) {
                throw new IllegalArgumentException("更新包名與目前應用不一致");
            }
        } catch (IllegalArgumentException error) {
            Log.w(TAG, "Update request rejected: " + error.getMessage());
            call.reject(error.getMessage(), "UPDATE_REJECTED");
            return;
        }

        if (!inFlight.compareAndSet(false, true)) {
            call.reject("已有更新正在準備", "UPDATE_IN_PROGRESS");
            return;
        }

        executor.execute(
            () -> {
                try {
                    File apk = prepareVerifiedApk(
                        appId,
                        version,
                        expectedVersionCode,
                        apkUrl,
                        expectedSha256,
                        expectedSize
                    );
                    Log.i(TAG, "Verified same-package update v" + version + " code " + expectedVersionCode);
                    getActivity().runOnUiThread(() -> openInstaller(call, apk));
                } catch (Exception error) {
                    inFlight.set(false);
                    Log.w(TAG, "Update preparation failed: " + safeMessage(error));
                    getActivity().runOnUiThread(
                        () -> call.reject(
                            "無法準備更新：" + safeMessage(error),
                            "UPDATE_FAILED",
                            error
                        )
                    );
                }
            }
        );
    }

    private File prepareVerifiedApk(
        String expectedAppId,
        String version,
        long expectedVersionCode,
        String apkUrl,
        String expectedSha256,
        long expectedSize
    ) throws Exception {
        File directory = new File(getContext().getCacheDir(), "updates");
        if (!directory.exists() && !directory.mkdirs()) {
            throw new IllegalStateException("無法建立更新暫存目錄");
        }

        File target = new File(directory, "lunyu-battle-v" + version + ".apk");
        if (
            !target.isFile() ||
            target.length() != expectedSize ||
            !expectedSha256.equals(sha256(target))
        ) {
            download(apkUrl, target, expectedSha256, expectedSize);
        }

        PackageManager packageManager = getContext().getPackageManager();
        PackageInfo installed = currentPackageInfo(packageManager);
        PackageInfo archive = archivePackageInfo(packageManager, target);
        if (archive == null) {
            throw new IllegalArgumentException("下載檔案不是可安裝的 APK");
        }

        ApkIdentityPolicy.requireSameApplicationUpdate(
            getContext().getPackageName(),
            expectedAppId,
            archive.packageName,
            versionCode(installed),
            expectedVersionCode,
            versionCode(archive),
            signerDigests(installed),
            signerDigests(archive)
        );
        return target;
    }

    private void download(
        String apkUrl,
        File target,
        String expectedSha256,
        long expectedSize
    ) throws Exception {
        File partial = new File(target.getParentFile(), target.getName() + ".part");
        if (partial.exists() && !partial.delete()) {
            throw new IllegalStateException("無法清理舊的更新暫存檔");
        }

        HttpURLConnection connection = (HttpURLConnection) new URL(apkUrl).openConnection();
        connection.setInstanceFollowRedirects(false);
        connection.setConnectTimeout(CONNECT_TIMEOUT_MS);
        connection.setReadTimeout(READ_TIMEOUT_MS);
        connection.setRequestProperty("Accept", "application/vnd.android.package-archive");

        try {
            int status = connection.getResponseCode();
            if (status != HttpURLConnection.HTTP_OK) {
                throw new IllegalArgumentException("APK 下載回應 " + status);
            }
            String contentType = connection.getContentType();
            if (
                contentType == null ||
                !contentType.toLowerCase(Locale.ROOT).startsWith(
                    "application/vnd.android.package-archive"
                )
            ) {
                throw new IllegalArgumentException("APK 下載類型不符");
            }
            String lengthHeader = connection.getHeaderField("Content-Length");
            if (lengthHeader != null && Long.parseLong(lengthHeader) != expectedSize) {
                throw new IllegalArgumentException("APK 下載大小與更新資料不一致");
            }

            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            long received = 0;
            byte[] buffer = new byte[32 * 1024];
            try (
                InputStream input = connection.getInputStream();
                FileOutputStream output = new FileOutputStream(partial)
            ) {
                int read;
                while ((read = input.read(buffer)) != -1) {
                    received += read;
                    if (received > expectedSize) {
                        throw new IllegalArgumentException("APK 下載大小超出更新資料");
                    }
                    digest.update(buffer, 0, read);
                    output.write(buffer, 0, read);
                }
                output.getFD().sync();
            }

            String actualSha256 = hex(digest.digest());
            if (received != expectedSize || !expectedSha256.equals(actualSha256)) {
                throw new IllegalArgumentException("APK 下載校驗失敗");
            }
            if (target.exists() && !target.delete()) {
                throw new IllegalStateException("無法替換舊的更新暫存檔");
            }
            if (!partial.renameTo(target)) {
                throw new IllegalStateException("無法保存已驗證的 APK");
            }
        } catch (Exception error) {
            if (partial.exists()) partial.delete();
            throw error;
        } finally {
            connection.disconnect();
        }
    }

    private void openInstaller(PluginCall call, File apk) {
        try {
            if (
                Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
                !getContext().getPackageManager().canRequestPackageInstalls()
            ) {
                Intent settings = new Intent(
                    Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:" + getContext().getPackageName())
                );
                getActivity().startActivity(settings);
                JSObject result = new JSObject();
                result.put("status", "permission_required");
                result.put("replacement", true);
                call.resolve(result);
                return;
            }

            Uri apkUri = FileProvider.getUriForFile(
                getContext(),
                getContext().getPackageName() + ".fileprovider",
                apk
            );
            Intent installer = new Intent(Intent.ACTION_VIEW);
            installer.setDataAndType(apkUri, "application/vnd.android.package-archive");
            installer.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            installer.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP);
            getActivity().startActivity(installer);

            JSObject result = new JSObject();
            result.put("status", "installer_opened");
            result.put("replacement", true);
            call.resolve(result);
        } catch (Exception error) {
            Log.w(TAG, "Installer handoff failed: " + safeMessage(error));
            call.reject("無法開啟 Android 更新安裝畫面", "INSTALLER_FAILED", error);
        } finally {
            inFlight.set(false);
        }
    }

    private PackageInfo currentPackageInfo(PackageManager packageManager) throws Exception {
        return packageManager.getPackageInfo(getContext().getPackageName(), signingFlags());
    }

    private PackageInfo archivePackageInfo(PackageManager packageManager, File apk) {
        return packageManager.getPackageArchiveInfo(apk.getAbsolutePath(), signingFlags());
    }

    private int signingFlags() {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
            ? PackageManager.GET_SIGNING_CERTIFICATES
            : PackageManager.GET_SIGNATURES;
    }

    private long versionCode(PackageInfo info) {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
            ? info.getLongVersionCode()
            : info.versionCode;
    }

    private Set<String> signerDigests(PackageInfo info) throws Exception {
        Signature[] signatures;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            if (info.signingInfo == null) {
                throw new IllegalArgumentException("APK 缺少簽名資料");
            }
            signatures = info.signingInfo.getApkContentsSigners();
        } else {
            signatures = info.signatures;
        }

        Set<String> digests = new LinkedHashSet<>();
        if (signatures != null) {
            for (Signature signature : signatures) {
                MessageDigest digest = MessageDigest.getInstance("SHA-256");
                digests.add(hex(digest.digest(signature.toByteArray())));
            }
        }
        return digests;
    }

    private String sha256(File file) throws Exception {
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        byte[] buffer = new byte[32 * 1024];
        try (FileInputStream input = new FileInputStream(file)) {
            int read;
            while ((read = input.read(buffer)) != -1) {
                digest.update(buffer, 0, read);
            }
        }
        return hex(digest.digest());
    }

    private String hex(byte[] value) {
        StringBuilder result = new StringBuilder(value.length * 2);
        for (byte item : value) result.append(String.format(Locale.ROOT, "%02x", item));
        return result.toString();
    }

    private String safeMessage(Exception error) {
        String message = error.getMessage();
        return message == null || message.isBlank() ? "未知錯誤" : message;
    }

    private Long integralNumber(PluginCall call, String key) {
        Object value = call.getData().opt(key);
        if (!(value instanceof Number)) return null;

        Number number = (Number) value;
        double asDouble = number.doubleValue();
        long asLong = number.longValue();
        if (!Double.isFinite(asDouble) || asDouble != (double) asLong) return null;
        return asLong;
    }

    @Override
    protected void handleOnDestroy() {
        executor.shutdownNow();
    }
}
