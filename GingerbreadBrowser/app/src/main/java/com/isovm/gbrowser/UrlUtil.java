package com.isovm.gbrowser;

import java.io.UnsupportedEncodingException;
import java.net.URLEncoder;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * Adres çubuğu girdisini yorumlayan ve URL yardımcıları.
 * Android sınıflarına bağımlı değildir; böylece masaüstünde de test edilebilir.
 */
public final class UrlUtil {

    /** Uygulamayla gelen ana sayfa (assets/home.html). */
    public static final String HOME_URL = "file:///android_asset/home.html";

    /** Arama motoru. Lite sürüm, eski tarayıcılarda da çalışacak kadar sade HTML döner. */
    public static final String SEARCH_URL = "https://lite.duckduckgo.com/lite/?q=";

    /** "scheme://" ile başlayan girdi (file://, ftp:// vb.). */
    private static final Pattern EXPLICIT_SCHEME = Pattern.compile("^[a-zA-Z][a-zA-Z0-9+.\\-]*://.*");

    /** Boşluksuz ve nokta içeren ya da IPv4 / localhost biçimindeki girdiler adrestir. */
    private static final Pattern HOST_LIKE = Pattern.compile(
            "^(localhost|[^\\s/:?#@]+\\.[^\\s/:?#]+|\\d{1,3}(\\.\\d{1,3}){3})(:\\d{1,5})?([/?#]\\S*)?$");

    private UrlUtil() {
    }

    /**
     * Adres çubuğundaki metinden yüklenecek adresi üretir.
     * Boş girdide null döner.
     */
    public static String toLoadableUrl(String input) {
        if (input == null) {
            return null;
        }
        String text = input.trim();
        if (text.length() == 0) {
            return null;
        }
        if (isWebUrl(text)) {
            return text;
        }
        if (EXPLICIT_SCHEME.matcher(text).matches()) {
            // http/https dışındaki şemaları (file:// gibi) web'de açmıyoruz; arama olarak ele alıyoruz.
            return searchUrl(text);
        }
        if (HOST_LIKE.matcher(text).matches()) {
            // Eski Android'de TLS sorunları yüzünden şemayı açıkça http olarak veriyoruz.
            // Siteler gerekirse kendi yönlendirmesiyle https'e geçer.
            return "http://" + text;
        }
        return searchUrl(text);
    }

    /** Verilen sorgu için arama adresi üretir. */
    public static String searchUrl(String query) {
        try {
            return SEARCH_URL + URLEncoder.encode(query.trim(), "UTF-8");
        } catch (UnsupportedEncodingException e) {
            // UTF-8 her Java/Android sürümünde bulunur.
            throw new IllegalStateException(e);
        }
    }

    public static boolean isWebUrl(String url) {
        return url != null
                && (url.regionMatches(true, 0, "http://", 0, 7)
                || url.regionMatches(true, 0, "https://", 0, 8));
    }

    public static boolean isAppAsset(String url) {
        return url != null && url.startsWith("file:///android_asset/");
    }

    /**
     * Sayfanın kendi içinde başka uygulamaya verilebilecek şemalar (tel:, mailto: ...).
     * Liste kasıtlı olarak kısa tutuldu; file:, javascript:, intent: gibi şemalar kapalı.
     */
    public static boolean isAllowedExternal(String url) {
        if (url == null) {
            return false;
        }
        int colon = url.indexOf(':');
        if (colon <= 0) {
            return false;
        }
        String scheme = url.substring(0, colon).toLowerCase(Locale.US);
        return scheme.equals("tel")
                || scheme.equals("mailto")
                || scheme.equals("sms")
                || scheme.equals("geo");
    }

    /** https://x/y adresini http://x/y'ye çevirir; https değilse null döner. */
    public static String toHttp(String url) {
        if (url != null && url.regionMatches(true, 0, "https://", 0, 8)) {
            return "http://" + url.substring(8);
        }
        return null;
    }

    /** HTML metin ve öznitelik değerlerini güvenle kaçışlar. */
    public static String escapeHtml(String s) {
        if (s == null) {
            return "";
        }
        StringBuilder sb = new StringBuilder(s.length() + 16);
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            switch (c) {
                case '&':
                    sb.append("&amp;");
                    break;
                case '<':
                    sb.append("&lt;");
                    break;
                case '>':
                    sb.append("&gt;");
                    break;
                case '"':
                    sb.append("&quot;");
                    break;
                case '\'':
                    sb.append("&#39;");
                    break;
                default:
                    sb.append(c);
            }
        }
        return sb.toString();
    }
}
