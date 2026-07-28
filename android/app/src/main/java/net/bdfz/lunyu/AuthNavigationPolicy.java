package net.bdfz.lunyu;

import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;

final class AuthNavigationPolicy {

    static final String APP_URL = "https://ly.bdfz.net/";
    static final String AUTH_ORIGIN = "https://my.bdfz.net";

    private AuthNavigationPolicy() {}

    static boolean isBundledApp(String value) {
        URI uri = parse(value);
        return isHttpsHost(uri, "ly.bdfz.net");
    }

    static boolean isTrustedLoginStart(String value) {
        URI uri = parse(value);
        if (!isHttpsHost(uri, "my.bdfz.net")) return false;
        String path = uri.getPath();
        if (path != null && !path.isEmpty() && !path.equals("/")) return false;

        String rawQuery = uri.getRawQuery();
        if (rawQuery == null) return false;
        for (String pair : rawQuery.split("&")) {
            int separator = pair.indexOf('=');
            if (separator < 0) continue;
            String name = decode(pair.substring(0, separator));
            if (!name.equals("returnTo")) continue;
            return isBundledApp(decode(pair.substring(separator + 1)));
        }
        return false;
    }

    static boolean isAuthenticatedDestination(String value) {
        URI uri = parse(value);
        if (!isHttpsHost(uri, "my.bdfz.net")) return false;
        String fragment = uri.getFragment();
        if (fragment == null || fragment.trim().isEmpty()) return false;
        return !fragment.equals("/auth")
            && !fragment.startsWith("/auth?")
            && !fragment.startsWith("/auth/");
    }

    private static boolean isHttpsHost(URI uri, String host) {
        if (uri == null || uri.getUserInfo() != null) return false;
        int port = uri.getPort();
        return "https".equalsIgnoreCase(uri.getScheme())
            && host.equalsIgnoreCase(uri.getHost())
            && (port == -1 || port == 443);
    }

    private static URI parse(String value) {
        if (value == null || value.trim().isEmpty()) return null;
        try {
            return URI.create(value);
        } catch (IllegalArgumentException ignored) {
            return null;
        }
    }

    private static String decode(String value) {
        try {
            return URLDecoder.decode(value, StandardCharsets.UTF_8.name());
        } catch (Exception ignored) {
            return "";
        }
    }
}
