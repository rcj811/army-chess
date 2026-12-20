package com.rcj811.bingotv;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.speech.tts.TextToSpeech;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.util.Locale;

// 夜市賓果・電視搖獎機：全螢幕的網頁元件開啟 /bingo/tv.html。
// 網頁更新不用重新安裝 App；App 只負責：全螢幕、螢幕不關、遙控器按鍵、中文報號語音、連不上時的重試畫面。
public class MainActivity extends Activity {
    private WebView web;
    private TextToSpeech tts;
    private boolean ttsReady = false;
    private long backAt = 0;

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);   // 開獎時電視不要進入螢幕保護
        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        web.setFocusable(true);
        web.setFocusableInTouchMode(true);
        setContentView(web);
        hideBars();

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);                 // 記住速度、人數等設定
        s.setMediaPlaybackRequiresUserGesture(false); // 不用先按畫面就能播放音效
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setUserAgentString(s.getUserAgentString() + " BingoTV/" + appVersion());

        // 中文報號：WebView 沒有瀏覽器語音，改用 Android 內建的文字轉語音
        tts = new TextToSpeech(this, status -> {
            if (status != TextToSpeech.SUCCESS) return;
            int r = tts.setLanguage(Locale.TAIWAN);
            if (r == TextToSpeech.LANG_MISSING_DATA || r == TextToSpeech.LANG_NOT_SUPPORTED) r = tts.setLanguage(Locale.CHINESE);
            ttsReady = r != TextToSpeech.LANG_MISSING_DATA && r != TextToSpeech.LANG_NOT_SUPPORTED;
            tts.setSpeechRate(1.05f);
        });
        web.addJavascriptInterface(new Bridge(), "BingoTV");

        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override
            public void onReceivedError(WebView v, WebResourceRequest req, WebResourceError err) {
                if (req.isForMainFrame()) showOffline();
            }
        });
        if (saved != null) web.restoreState(saved); else web.loadUrl(getString(R.string.start_url));
        web.requestFocus();
    }

    private String appVersion() {
        try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (Exception e) { return "?"; }
    }

    // 連不上網路：顯示可以用遙控器按「重新連線」的畫面
    private void showOffline() {
        String url = getString(R.string.start_url);
        String html = "<!DOCTYPE html><html><head><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'>"
            + "<style>html{font-size:1.48vh}body{margin:0;height:100vh;display:grid;place-items:center;background:#1a0d10;color:#fff6e8;font-family:sans-serif;text-align:center}"
            + "h1{font-size:4rem;color:#ffd25a;margin:0 0 1rem}p{font-size:1.8rem;margin:0 0 2.5rem}"
            + "button{font-size:2rem;font-weight:700;padding:1.2rem 3rem;border:0;border-radius:999px;background:#d8342b;color:#fff}"
            + "button:focus{outline:.4rem solid #ffd25a;outline-offset:.4rem}</style></head><body><div>"
            + "<h1>連不上網路</h1><p>請確認電視有連上網路，再按遙控器的「確定」重新連線。</p>"
            + "<button id='b' autofocus onclick=\"location.href='" + url + "'\">重新連線</button></div>"
            + "<script>document.getElementById('b').focus();setTimeout(function(){location.href='" + url + "'},15000)</script></body></html>";
        web.loadDataWithBaseURL(null, html, "text/html", "utf-8", null);
    }

    private void hideBars() {
        View d = getWindow().getDecorView();
        d.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }

    @Override
    public void onWindowFocusChanged(boolean has) { super.onWindowFocusChanged(has); if (has) hideBars(); }

    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        int k = e.getKeyCode();
        // 遙控器中間的「確定」鍵當成 Enter 交給網頁（網頁按鈕才按得下去）
        if (k == KeyEvent.KEYCODE_DPAD_CENTER || k == KeyEvent.KEYCODE_BUTTON_A || k == KeyEvent.KEYCODE_NUMPAD_ENTER) {
            return web.dispatchKeyEvent(new KeyEvent(e.getDownTime(), e.getEventTime(), e.getAction(), KeyEvent.KEYCODE_ENTER, e.getRepeatCount(), e.getMetaState()));
        }
        if (k == KeyEvent.KEYCODE_BACK || k == KeyEvent.KEYCODE_ESCAPE) {
            if (e.getAction() == KeyEvent.ACTION_UP) onBackKey();
            return true;
        }
        return super.dispatchKeyEvent(e);
    }

    // 返回鍵：中獎畫面開著就先關掉；不然連按兩次才離開（避免一不小心關掉、房間就換人主持）
    private void onBackKey() {
        web.evaluateJavascript("(window.bingoBack && window.bingoBack()) ? 'yes' : 'no'", r -> {
            if (r != null && r.contains("yes")) return;
            long now = SystemClock.elapsedRealtime();
            if (now - backAt < 2500) { finish(); return; }
            backAt = now;
            Toast.makeText(this, "再按一次「返回」離開搖獎機", Toast.LENGTH_SHORT).show();
        });
    }

    @Override protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); web.saveState(out); }
    @Override protected void onResume() { super.onResume(); web.onResume(); hideBars(); }
    @Override protected void onPause() { web.onPause(); super.onPause(); }
    @Override
    protected void onDestroy() {
        if (tts != null) { tts.stop(); tts.shutdown(); }
        web.destroy();
        super.onDestroy();
    }

    // 給網頁呼叫：window.BingoTV.say('B，12 號')
    private class Bridge {
        @JavascriptInterface
        public void say(String text) {
            if (!ttsReady || text == null) return;
            if (Build.VERSION.SDK_INT >= 21) tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "bingo");
        }
        @JavascriptInterface
        public boolean canSpeak() { return ttsReady; }
    }
}
