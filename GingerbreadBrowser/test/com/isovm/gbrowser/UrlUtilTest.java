package com.isovm.gbrowser;

/**
 * UrlUtil için Android'siz testler. build.sh test ile çalışır.
 */
public final class UrlUtilTest {

    private static int passed;
    private static int failed;

    public static void main(String[] args) {
        // Adres algılama
        check("tam https adresi aynen kalır", "https://a.com/x?y=1", UrlUtil.toLoadableUrl("https://a.com/x?y=1"));
        check("tam http adresi aynen kalır", "http://a.com", UrlUtil.toLoadableUrl("http://a.com"));
        check("kırpma yapılır", "http://example.com", UrlUtil.toLoadableUrl("  example.com  "));
        check("alan adına http eklenir", "http://tr.wikipedia.org/wiki/Türkiye",
                UrlUtil.toLoadableUrl("tr.wikipedia.org/wiki/Türkiye"));
        check("localhost port ile", "http://localhost:8080", UrlUtil.toLoadableUrl("localhost:8080"));
        check("IPv4 adresi", "http://192.168.1.1", UrlUtil.toLoadableUrl("192.168.1.1"));
        check("IPv4 port ve yol", "http://10.0.0.5:8080/a?b", UrlUtil.toLoadableUrl("10.0.0.5:8080/a?b"));

        // Arama
        check("boşluklu metin aramaya gider", UrlUtil.SEARCH_URL + "kedi+sevimli",
                UrlUtil.toLoadableUrl("kedi sevimli"));
        check("noktasız tek kelime aramaya gider", UrlUtil.SEARCH_URL + "github",
                UrlUtil.toLoadableUrl("github"));
        check("Türkçe karakterler UTF-8 kodlanır", UrlUtil.SEARCH_URL + "%C3%A7ay+%C4%B1%C5%9F%C4%B1k",
                UrlUtil.toLoadableUrl("çay ışık"));
        check("file şeması aramaya döner", UrlUtil.SEARCH_URL + "file%3A%2F%2F%2Fsdcard%2Fa.txt",
                UrlUtil.toLoadableUrl("file:///sdcard/a.txt"));
        check("ftp şeması aramaya döner", UrlUtil.SEARCH_URL + "ftp%3A%2F%2Fx.com%2F",
                UrlUtil.toLoadableUrl("ftp://x.com/"));
        check("sorgu ve özel karakterler kodlanır", UrlUtil.SEARCH_URL + "a%26b%3Dc%23d",
                UrlUtil.searchUrl("a&b=c#d"));

        // Boş girdi
        checkNull("null girdi", UrlUtil.toLoadableUrl(null));
        checkNull("boş girdi", UrlUtil.toLoadableUrl(""));
        checkNull("yalnız boşluk", UrlUtil.toLoadableUrl("   \t "));

        // Şema yardımcıları
        check("isWebUrl http", true, UrlUtil.isWebUrl("HTTP://X.COM"));
        check("isWebUrl https", true, UrlUtil.isWebUrl("https://x.com"));
        check("isWebUrl file reddedilir", false, UrlUtil.isWebUrl("file:///sdcard/a"));
        check("isWebUrl null", false, UrlUtil.isWebUrl(null));
        check("asset ana sayfa", true, UrlUtil.isAppAsset(UrlUtil.HOME_URL));
        check("asset dışı file", false, UrlUtil.isAppAsset("file:///sdcard/a.html"));
        check("tel harici", true, UrlUtil.isAllowedExternal("tel:+905551234567"));
        check("mailto harici", true, UrlUtil.isAllowedExternal("mailto:a@b.com"));
        check("javascript harici değil", false, UrlUtil.isAllowedExternal("javascript:alert(1)"));
        check("file harici değil", false, UrlUtil.isAllowedExternal("file:///etc/passwd"));
        check("intent harici değil", false, UrlUtil.isAllowedExternal("intent://x#Intent;end"));
        check("şemasız harici değil", false, UrlUtil.isAllowedExternal("nocolon"));
        check("null harici değil", false, UrlUtil.isAllowedExternal(null));

        // https -> http geri dönüşü
        check("https http'ye çevrilir", "http://x.com/a?b", UrlUtil.toHttp("https://x.com/a?b"));
        check("büyük harfli HTTPS da çevrilir", "http://x.com", UrlUtil.toHttp("HTTPS://x.com"));
        checkNull("http zaten http, çevrilmez", UrlUtil.toHttp("http://x.com"));
        checkNull("null toHttp", UrlUtil.toHttp(null));

        // HTML kaçışı
        check("html kaçışı", "&lt;a href=&quot;x&quot;&gt;&amp;&#39;",
                UrlUtil.escapeHtml("<a href=\"x\">&'"));
        check("html kaçışı boş", "", UrlUtil.escapeHtml(null));
        check("html kaçışı Türkçe korunur", "ğüşıöç", UrlUtil.escapeHtml("ğüşıöç"));

        System.out.println();
        System.out.println("Basarili: " + passed + ", Basarisiz: " + failed);
        if (failed > 0) {
            System.exit(1);
        }
    }

    private static void check(String name, Object expected, Object actual) {
        boolean ok = expected == null ? actual == null : expected.equals(actual);
        if (ok) {
            passed++;
        } else {
            failed++;
            System.out.println("BAŞARISIZ: " + name + "\n  beklenen: " + expected + "\n  gerçek:   " + actual);
        }
    }

    private static void checkNull(String name, Object actual) {
        check(name, null, actual);
    }
}
