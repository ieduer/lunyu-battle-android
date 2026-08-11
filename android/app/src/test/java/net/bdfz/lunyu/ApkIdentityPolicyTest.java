package net.bdfz.lunyu;

import static org.junit.Assert.assertThrows;

import java.util.Set;
import org.junit.Test;

public class ApkIdentityPolicyTest {

    private static final String APP_ID = "net.bdfz.lunyu";
    private static final String SIGNER = "af5dc4ce";

    @Test
    public void acceptsTrustedBundledCallerAndImmutableUrl() {
        ApkIdentityPolicy.requireTrustedCaller("https://ly.bdfz.net/#/me");
        ApkIdentityPolicy.requireTrustedApkUrl(
            "https://img.bdfz.net/apps/lunyu-battle/releases/v1.1.2/0123456789ab/lunyu-battle-v1.1.2.apk",
            "1.1.2"
        );
    }

    @Test
    public void rejectsRemoteCallerAndLooseDownloadPaths() {
        assertThrows(
            IllegalArgumentException.class,
            () -> ApkIdentityPolicy.requireTrustedCaller("https://my.bdfz.net/#/auth")
        );
        assertThrows(
            IllegalArgumentException.class,
            () -> ApkIdentityPolicy.requireTrustedApkUrl(
                "https://img.bdfz.net/apps/lunyu-battle/latest.apk",
                "1.1.2"
            )
        );
    }

    @Test
    public void acceptsOnlySamePackageHigherCodeAndSameSigner() {
        ApkIdentityPolicy.requireSameApplicationUpdate(
            APP_ID,
            APP_ID,
            APP_ID,
            3,
            4,
            4,
            Set.of(SIGNER),
            Set.of(SIGNER)
        );
    }

    @Test
    public void rejectsDifferentPackage() {
        assertThrows(
            IllegalArgumentException.class,
            () -> ApkIdentityPolicy.requireSameApplicationUpdate(
                APP_ID,
                APP_ID,
                "net.bdfz.lunyu.copy",
                3,
                4,
                4,
                Set.of(SIGNER),
                Set.of(SIGNER)
            )
        );
    }

    @Test
    public void rejectsEqualOrOlderVersionCode() {
        assertThrows(
            IllegalArgumentException.class,
            () -> ApkIdentityPolicy.requireSameApplicationUpdate(
                APP_ID,
                APP_ID,
                APP_ID,
                3,
                3,
                3,
                Set.of(SIGNER),
                Set.of(SIGNER)
            )
        );
    }

    @Test
    public void rejectsManifestArchiveVersionMismatch() {
        assertThrows(
            IllegalArgumentException.class,
            () -> ApkIdentityPolicy.requireSameApplicationUpdate(
                APP_ID,
                APP_ID,
                APP_ID,
                3,
                4,
                5,
                Set.of(SIGNER),
                Set.of(SIGNER)
            )
        );
    }

    @Test
    public void rejectsDifferentSigner() {
        assertThrows(
            IllegalArgumentException.class,
            () -> ApkIdentityPolicy.requireSameApplicationUpdate(
                APP_ID,
                APP_ID,
                APP_ID,
                3,
                4,
                4,
                Set.of(SIGNER),
                Set.of("different")
            )
        );
    }
}
