package net.bdfz.lunyu;

import android.graphics.Bitmap;
import android.os.Bundle;
import android.webkit.CookieManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;

public class MainActivity extends BridgeActivity {

    private boolean pendingAuthReturn = false;
    private boolean returningToApp = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(VerifiedApkUpdaterPlugin.class);
        super.onCreate(savedInstanceState);
        Bridge bridge = getBridge();
        if (bridge == null) return;

        bridge.setWebViewClient(new AuthReturnWebViewClient(bridge));
        getOnBackPressedDispatcher()
            .addCallback(
                this,
                new OnBackPressedCallback(true) {
                    @Override
                    public void handleOnBackPressed() {
                        WebView webView = bridge.getWebView();
                        String currentUrl = webView.getUrl();
                        if (currentUrl != null && !AuthNavigationPolicy.isBundledApp(currentUrl)) {
                            returnToApp(webView);
                            return;
                        }

                        setEnabled(false);
                        try {
                            getOnBackPressedDispatcher().onBackPressed();
                        } finally {
                            setEnabled(true);
                        }
                    }
                }
            );
    }

    private void returnToApp(WebView view) {
        pendingAuthReturn = false;
        returningToApp = true;
        view.stopLoading();
        view.clearHistory();
        view.loadUrl(AuthNavigationPolicy.APP_URL);
    }

    private void completeReturnIfAuthenticated(WebView view, String url) {
        if (
            !pendingAuthReturn ||
            returningToApp ||
            !AuthNavigationPolicy.isAuthenticatedDestination(url) ||
            !hasUserCenterSession()
        ) {
            return;
        }
        CookieManager.getInstance().flush();
        returnToApp(view);
    }

    private boolean hasUserCenterSession() {
        String cookies = CookieManager.getInstance().getCookie(AuthNavigationPolicy.AUTH_ORIGIN);
        if (cookies == null) return false;
        for (String cookie : cookies.split(";")) {
            String item = cookie.trim();
            if (item.startsWith("bdfz_uc_session=") && item.length() > "bdfz_uc_session=".length()) {
                return true;
            }
        }
        return false;
    }

    private final class AuthReturnWebViewClient extends BridgeWebViewClient {

        AuthReturnWebViewClient(Bridge bridge) {
            super(bridge);
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            pendingAuthReturn =
                pendingAuthReturn || AuthNavigationPolicy.isTrustedLoginStart(request.getUrl().toString());
            return super.shouldOverrideUrlLoading(view, request);
        }

        @Deprecated
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, String url) {
            pendingAuthReturn = pendingAuthReturn || AuthNavigationPolicy.isTrustedLoginStart(url);
            return super.shouldOverrideUrlLoading(view, url);
        }

        @Override
        public void onPageStarted(WebView view, String url, Bitmap favicon) {
            pendingAuthReturn = pendingAuthReturn || AuthNavigationPolicy.isTrustedLoginStart(url);
            super.onPageStarted(view, url, favicon);
        }

        @Override
        public void doUpdateVisitedHistory(WebView view, String url, boolean isReload) {
            super.doUpdateVisitedHistory(view, url, isReload);
            completeReturnIfAuthenticated(view, url);
        }

        @Override
        public void onPageFinished(WebView view, String url) {
            super.onPageFinished(view, url);
            if (returningToApp && AuthNavigationPolicy.isBundledApp(url)) {
                view.clearHistory();
                returningToApp = false;
                return;
            }
            completeReturnIfAuthenticated(view, url);
        }
    }
}
