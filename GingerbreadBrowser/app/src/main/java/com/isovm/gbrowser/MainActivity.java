package com.isovm.gbrowser;

import android.app.Activity;
import android.app.DownloadManager;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.net.Uri;
import android.net.http.SslError;
import android.os.Bundle;
import android.os.Environment;
import android.text.ClipboardManager;
import android.view.KeyEvent;
import android.view.Menu;
import android.view.MenuItem;
import android.view.View;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputMethodManager;
import android.webkit.CookieManager;
import android.webkit.CookieSyncManager;
import android.webkit.DownloadListener;
import android.webkit.SslErrorHandler;
import android.webkit.URLUtil;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

/**
 * Android 2.3 (Gingerbread) için basit tarayıcı.
 * Tek sekme, WebView tabanlı. Yalnızca framework API'leri kullanır (AndroidX yok).
 */
public class MainActivity extends Activity {

    private static final int MENU_HOME = 1;
    private static final int MENU_SHARE = 2;
    private static final int MENU_COPY_URL = 3;
    private static final int MENU_ZOOM_IN = 4;
    private static final int MENU_ZOOM_OUT = 5;
    private static final int MENU_CLEAR_DATA = 6;

    WebView webView;
    EditText urlBar;
    Button backButton;
    Button forwardButton;
    Button reloadButton;
    ProgressBar progressBar;

    boolean pageLoading;
    /** Yüklenmekte olan ana sayfa adresi. SslError API 10'da adres vermediği için burada tutulur. */
    String loadingUrl;
    /** SSL hatası gösterilen adres; aynı adres için gelen genel hata sayfasını bastırmak için. */
    String sslFailedUrl;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // Eski Android'de çerezlerin kalıcı olması için bu nesne WebView'dan önce oluşturulmalı.
        CookieSyncManager.createInstance(this);
        setContentView(R.layout.activity_main);

        webView = (WebView) findViewById(R.id.web_view);
        urlBar = (EditText) findViewById(R.id.url_bar);
        backButton = (Button) findViewById(R.id.back_button);
        forwardButton = (Button) findViewById(R.id.forward_button);
        reloadButton = (Button) findViewById(R.id.reload_button);
        progressBar = (ProgressBar) findViewById(R.id.progress);

        configureWebView();
        bindControls();

        boolean restored = savedInstanceState != null && webView.restoreState(savedInstanceState) != null;
        if (!restored) {
            String startUrl = urlFromIntent(getIntent());
            webView.loadUrl(startUrl != null ? startUrl : UrlUtil.HOME_URL);
        }
        updateNavigation();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        String url = urlFromIntent(intent);
        if (url != null) {
            webView.loadUrl(url);
        }
    }

    private static String urlFromIntent(Intent intent) {
        if (intent == null || !Intent.ACTION_VIEW.equals(intent.getAction()) || intent.getData() == null) {
            return null;
        }
        String url = intent.getData().toString();
        return UrlUtil.isWebUrl(url) ? url : null;
    }

    private void configureWebView() {
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setDatabasePath(getDir("databases", Context.MODE_PRIVATE).getPath());
        settings.setAppCacheEnabled(true);
        settings.setAppCachePath(getCacheDir().getPath());
        settings.setAllowFileAccess(true); // Yalnızca ana sayfa asset'i için; dışarıdan file: gezinmesi engelleniyor.
        settings.setSupportZoom(true);
        settings.setBuiltInZoomControls(true);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);

        CookieManager.getInstance().setAcceptCookie(true);

        webView.setWebViewClient(new BrowserClient());
        webView.setWebChromeClient(new BrowserChromeClient());
        webView.setDownloadListener(new DownloadListener() {
            public void onDownloadStart(String url, String userAgent, String contentDisposition,
                                        String mimetype, long contentLength) {
                startDownload(url, userAgent, contentDisposition, mimetype);
            }
        });
    }

    private void bindControls() {
        urlBar.setOnEditorActionListener(new TextView.OnEditorActionListener() {
            public boolean onEditorAction(TextView v, int actionId, KeyEvent event) {
                boolean enterKey = event != null
                        && event.getKeyCode() == KeyEvent.KEYCODE_ENTER
                        && event.getAction() == KeyEvent.ACTION_DOWN;
                if (actionId == EditorInfo.IME_ACTION_GO || actionId == EditorInfo.IME_ACTION_DONE || enterKey) {
                    openFromUrlBar();
                    return true;
                }
                return false;
            }
        });
        urlBar.setOnFocusChangeListener(new View.OnFocusChangeListener() {
            public void onFocusChange(View v, boolean hasFocus) {
                if (hasFocus) {
                    urlBar.selectAll();
                }
            }
        });

        findViewById(R.id.go_button).setOnClickListener(new View.OnClickListener() {
            public void onClick(View v) {
                openFromUrlBar();
            }
        });
        backButton.setOnClickListener(new View.OnClickListener() {
            public void onClick(View v) {
                if (webView.canGoBack()) {
                    webView.goBack();
                }
            }
        });
        forwardButton.setOnClickListener(new View.OnClickListener() {
            public void onClick(View v) {
                if (webView.canGoForward()) {
                    webView.goForward();
                }
            }
        });
        reloadButton.setOnClickListener(new View.OnClickListener() {
            public void onClick(View v) {
                if (pageLoading) {
                    webView.stopLoading();
                } else {
                    webView.reload();
                }
            }
        });
        findViewById(R.id.home_button).setOnClickListener(new View.OnClickListener() {
            public void onClick(View v) {
                webView.loadUrl(UrlUtil.HOME_URL);
            }
        });
        // Menü tuşu olmayan cihazlar için görünür buton.
        findViewById(R.id.menu_button).setOnClickListener(new View.OnClickListener() {
            public void onClick(View v) {
                openOptionsMenu();
            }
        });
    }

    void openFromUrlBar() {
        String url = UrlUtil.toLoadableUrl(urlBar.getText().toString());
        InputMethodManager imm = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
        if (imm != null) {
            imm.hideSoftInputFromWindow(urlBar.getWindowToken(), 0);
        }
        urlBar.clearFocus();
        if (url == null) {
            toast(R.string.empty_address);
            return;
        }
        sslFailedUrl = null;
        webView.loadUrl(url);
    }

    void updateNavigation() {
        backButton.setEnabled(webView.canGoBack());
        forwardButton.setEnabled(webView.canGoForward());
        reloadButton.setText(pageLoading ? R.string.stop : R.string.reload);
    }

    void showUrlInBar(String url) {
        if (urlBar.hasFocus()) {
            return;
        }
        urlBar.setText(UrlUtil.isAppAsset(url) || url == null ? "" : url);
    }

    void startDownload(String url, String userAgent, String contentDisposition, String mimeType) {
        try {
            String fileName = URLUtil.guessFileName(url, contentDisposition, mimeType);
            DownloadManager.Request request = new DownloadManager.Request(Uri.parse(url));
            request.setMimeType(mimeType);
            if (userAgent != null) {
                request.addRequestHeader("User-Agent", userAgent);
            }
            // Oturum çerezleri gerekiyorsa indirme isteğine ekle.
            String cookies = CookieManager.getInstance().getCookie(url);
            if (cookies != null) {
                request.addRequestHeader("Cookie", cookies);
            }
            request.setTitle(fileName);
            // API 9'da bildirim bayrağı bu; setNotificationVisibility API 11'de geldi.
            request.setShowRunningNotification(true);
            request.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, fileName);

            DownloadManager manager = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
            manager.enqueue(request);
            Toast.makeText(this, getString(R.string.download_started, fileName), Toast.LENGTH_LONG).show();
        } catch (IllegalStateException e) {
            // SD kart yoksa ya da bağlanamazsa buraya düşer.
            toast(R.string.download_failed);
        }
    }

    void showErrorPage(String failingUrl, String title, String message, String httpFallback) {
        StringBuilder html = new StringBuilder(512);
        html.append("<!DOCTYPE html><html><head><meta charset=\"utf-8\">")
                .append("<meta name=\"viewport\" content=\"width=device-width\"></head>")
                .append("<body style=\"font-family:sans-serif;background:#111;color:#eee;padding:16px\">")
                .append("<h2 style=\"color:#ffb74d\">").append(UrlUtil.escapeHtml(title)).append("</h2>")
                .append("<p>").append(UrlUtil.escapeHtml(message)).append("</p>");
        if (failingUrl != null) {
            html.append("<p style=\"word-wrap:break-word;color:#aaa\">")
                    .append(UrlUtil.escapeHtml(failingUrl)).append("</p>");
        }
        if (httpFallback != null) {
            html.append("<p><a style=\"color:#ffb74d\" href=\"")
                    .append(UrlUtil.escapeHtml(httpFallback)).append("\">")
                    .append(UrlUtil.escapeHtml(getString(R.string.open_without_https)))
                    .append("</a></p>");
        }
        html.append("</body></html>");
        webView.loadDataWithBaseURL(failingUrl, html.toString(), "text/html", "utf-8", failingUrl);
    }

    String currentUrl() {
        String url = webView.getUrl();
        return (url == null || UrlUtil.isAppAsset(url)) ? null : url;
    }

    void toast(int resId) {
        Toast.makeText(this, resId, Toast.LENGTH_SHORT).show();
    }

    @Override
    public boolean onCreateOptionsMenu(Menu menu) {
        menu.add(0, MENU_HOME, 0, R.string.menu_home);
        menu.add(0, MENU_SHARE, 1, R.string.menu_share);
        menu.add(0, MENU_COPY_URL, 2, R.string.menu_copy_url);
        menu.add(0, MENU_ZOOM_IN, 3, R.string.menu_zoom_in);
        menu.add(0, MENU_ZOOM_OUT, 4, R.string.menu_zoom_out);
        menu.add(0, MENU_CLEAR_DATA, 5, R.string.menu_clear_data);
        return true;
    }

    @Override
    public boolean onOptionsItemSelected(MenuItem item) {
        switch (item.getItemId()) {
            case MENU_HOME:
                webView.loadUrl(UrlUtil.HOME_URL);
                return true;
            case MENU_SHARE: {
                String url = currentUrl();
                if (url == null) {
                    toast(R.string.nothing_to_share);
                    return true;
                }
                Intent send = new Intent(Intent.ACTION_SEND);
                send.setType("text/plain");
                send.putExtra(Intent.EXTRA_TEXT, url);
                startActivity(Intent.createChooser(send, getString(R.string.menu_share)));
                return true;
            }
            case MENU_COPY_URL: {
                String url = currentUrl();
                if (url == null) {
                    toast(R.string.nothing_to_share);
                    return true;
                }
                ClipboardManager clipboard = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                clipboard.setText(url);
                toast(R.string.copied);
                return true;
            }
            case MENU_ZOOM_IN:
                webView.zoomIn();
                return true;
            case MENU_ZOOM_OUT:
                webView.zoomOut();
                return true;
            case MENU_CLEAR_DATA:
                webView.clearCache(true);
                webView.clearHistory();
                webView.clearFormData();
                CookieManager.getInstance().removeAllCookie();
                CookieSyncManager.getInstance().sync();
                updateNavigation();
                toast(R.string.cleared);
                return true;
            default:
                return super.onOptionsItemSelected(item);
        }
    }

    @Override
    public void onBackPressed() {
        if (webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        webView.saveState(outState);
    }

    @Override
    protected void onResume() {
        super.onResume();
        CookieSyncManager.getInstance().startSync();
        webView.resumeTimers();
    }

    @Override
    protected void onPause() {
        webView.pauseTimers();
        CookieSyncManager.getInstance().stopSync();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        webView.destroy();
        super.onDestroy();
    }

    /** Sayfa gezinmesi, harici şemalar ve hata sayfaları. */
    class BrowserClient extends WebViewClient {

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, String url) {
            if (UrlUtil.isWebUrl(url) || UrlUtil.isAppAsset(url)) {
                return false;
            }
            if (UrlUtil.isAllowedExternal(url)) {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                } catch (ActivityNotFoundException e) {
                    toast(R.string.no_app_for_link);
                }
            }
            // Diğer şemalar (file:, javascript:, intent: ...) sessizce engellenir.
            return true;
        }

        @Override
        public void onPageStarted(WebView view, String url, Bitmap favicon) {
            pageLoading = true;
            loadingUrl = url;
            if (url != null && !url.equals(sslFailedUrl)) {
                sslFailedUrl = null;
            }
            showUrlInBar(url);
            progressBar.setProgress(0);
            progressBar.setVisibility(View.VISIBLE);
            updateNavigation();
        }

        @Override
        public void onPageFinished(WebView view, String url) {
            pageLoading = false;
            progressBar.setVisibility(View.GONE);
            showUrlInBar(view.getUrl());
            updateNavigation();
        }

        @Override
        public void onReceivedError(WebView view, int errorCode, String description, String failingUrl) {
            pageLoading = false;
            progressBar.setVisibility(View.GONE);
            updateNavigation();
            if (failingUrl != null && failingUrl.equals(sslFailedUrl)) {
                return; // SSL sayfası zaten gösterildi.
            }
            String message = (description == null || description.length() == 0)
                    ? getString(R.string.error_message)
                    : description;
            showErrorPage(failingUrl, getString(R.string.error_title), message, null);
        }

        @Override
        public void onReceivedSslError(WebView view, SslErrorHandler handler, SslError error) {
            // Güvenlik gereği yüklemeyi iptal et; kullanıcı isterse açıkça http ile açabilir.
            handler.cancel();
            String url = loadingUrl;
            sslFailedUrl = url;
            showErrorPage(url, getString(R.string.ssl_title), getString(R.string.ssl_message),
                    UrlUtil.toHttp(url));
        }
    }

    /** Sayfa ilerlemesi ve başlık. */
    class BrowserChromeClient extends WebChromeClient {

        @Override
        public void onProgressChanged(WebView view, int newProgress) {
            progressBar.setProgress(newProgress);
            pageLoading = newProgress < 100;
            progressBar.setVisibility(pageLoading ? View.VISIBLE : View.GONE);
            updateNavigation();
        }
    }
}
