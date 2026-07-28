package net.bdfz.lunyu;

import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import org.junit.Test;

public class AuthNavigationPolicyTest {

    @Test
    public void acceptsOnlyExactFirstPartyLoginReturn() throws Exception {
        String returnTo = URLEncoder.encode(
            AuthNavigationPolicy.APP_URL,
            StandardCharsets.UTF_8.name()
        );
        assertTrue(
            AuthNavigationPolicy.isTrustedLoginStart(
                "https://my.bdfz.net/?returnTo=" + returnTo + "#/auth"
            )
        );
        assertFalse(
            AuthNavigationPolicy.isTrustedLoginStart(
                "https://my.bdfz.net/?returnTo=https%3A%2F%2Fevil.example%2F#/auth"
            )
        );
        assertFalse(
            AuthNavigationPolicy.isTrustedLoginStart(
                "https://my.bdfz.net.evil.example/?returnTo=" + returnTo + "#/auth"
            )
        );
        assertFalse(
            AuthNavigationPolicy.isTrustedLoginStart(
                "http://my.bdfz.net/?returnTo=" + returnTo + "#/auth"
            )
        );
    }

    @Test
    public void distinguishesLoginFromAuthenticatedDestination() {
        assertFalse(AuthNavigationPolicy.isAuthenticatedDestination("https://my.bdfz.net/#/auth"));
        assertTrue(
            AuthNavigationPolicy.isAuthenticatedDestination(
                "https://my.bdfz.net/?returnTo=https%3A%2F%2Fly.bdfz.net%2F#/seiue/assignments"
            )
        );
        assertFalse(AuthNavigationPolicy.isAuthenticatedDestination("https://ly.bdfz.net/"));
    }

    @Test
    public void acceptsOnlyBundledAppOrigin() {
        assertTrue(AuthNavigationPolicy.isBundledApp("https://ly.bdfz.net/"));
        assertTrue(AuthNavigationPolicy.isBundledApp("https://ly.bdfz.net/path?x=1#section"));
        assertFalse(AuthNavigationPolicy.isBundledApp("https://ly.bdfz.net.evil.example/"));
        assertFalse(AuthNavigationPolicy.isBundledApp("http://ly.bdfz.net/"));
        assertFalse(AuthNavigationPolicy.isBundledApp("https://user@ly.bdfz.net/"));
    }
}
