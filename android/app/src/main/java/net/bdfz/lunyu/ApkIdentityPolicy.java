package net.bdfz.lunyu;

import java.net.URI;
import java.util.Set;
import java.util.regex.Pattern;

final class ApkIdentityPolicy {

    private static final Pattern VERSION_PATTERN = Pattern.compile(
        "^\\d+\\.\\d+\\.\\d+(?:-[0-9A-Za-z.-]+)?$"
    );

    private ApkIdentityPolicy() {}

    static void requireTrustedCaller(String callerUrl) {
        URI caller = parse(callerUrl, "更新只能從應用內啟動");
        if (
            !"https".equalsIgnoreCase(caller.getScheme()) ||
            !"ly.bdfz.net".equalsIgnoreCase(caller.getHost()) ||
            caller.getUserInfo() != null ||
            (caller.getPort() != -1 && caller.getPort() != 443)
        ) {
            throw new IllegalArgumentException("更新只能從應用內啟動");
        }
    }

    static void requireTrustedApkUrl(String apkUrl, String version) {
        if (version == null || !VERSION_PATTERN.matcher(version).matches()) {
            throw new IllegalArgumentException("更新版本格式不符");
        }

        URI apk = parse(apkUrl, "APK 下載地址不受信任");
        String expectedPathPattern =
            "^/apps/lunyu-battle/releases/v" +
            Pattern.quote(version) +
            "/[a-f0-9]{8,64}/lunyu-battle-v" +
            Pattern.quote(version) +
            "\\.apk$";

        if (
            !"https".equalsIgnoreCase(apk.getScheme()) ||
            !"img.bdfz.net".equalsIgnoreCase(apk.getHost()) ||
            apk.getUserInfo() != null ||
            (apk.getPort() != -1 && apk.getPort() != 443) ||
            apk.getRawQuery() != null ||
            apk.getRawFragment() != null ||
            apk.getRawPath() == null ||
            !apk.getRawPath().matches(expectedPathPattern)
        ) {
            throw new IllegalArgumentException("APK 下載地址不受信任");
        }
    }

    static void requireSameApplicationUpdate(
        String installedAppId,
        String expectedAppId,
        String archiveAppId,
        long installedVersionCode,
        long expectedVersionCode,
        long archiveVersionCode,
        Set<String> installedSignerDigests,
        Set<String> archiveSignerDigests
    ) {
        if (
            installedAppId == null ||
            !installedAppId.equals(expectedAppId) ||
            !installedAppId.equals(archiveAppId)
        ) {
            throw new IllegalArgumentException("APK 不是目前安裝的同一個應用");
        }
        if (expectedVersionCode <= installedVersionCode) {
            throw new IllegalArgumentException("更新版本必須高於目前版本");
        }
        if (archiveVersionCode != expectedVersionCode) {
            throw new IllegalArgumentException("APK 版本與更新資料不一致");
        }
        if (
            installedSignerDigests == null ||
            installedSignerDigests.isEmpty() ||
            archiveSignerDigests == null ||
            archiveSignerDigests.isEmpty() ||
            !installedSignerDigests.equals(archiveSignerDigests)
        ) {
            throw new IllegalArgumentException("APK 簽名與目前應用不一致");
        }
    }

    private static URI parse(String value, String message) {
        try {
            return URI.create(value == null ? "" : value);
        } catch (IllegalArgumentException error) {
            throw new IllegalArgumentException(message);
        }
    }
}
