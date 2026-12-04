package app.wellbee.personal;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.speech.RecognizerIntent;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebView;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.annotation.NonNull;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
  private static final int REQ_MEDIA_PERMS = 4091;
  private PermissionRequest pendingWebPermission;
  private ActivityResultLauncher<Intent> speechLauncher;

  @Override
  protected void onCreate(Bundle savedInstanceState) {
    super.onCreate(savedInstanceState);

    speechLauncher = registerForActivityResult(
      new ActivityResultContracts.StartActivityForResult(),
      result -> {
        if (result.getResultCode() == Activity.RESULT_OK && result.getData() != null) {
          ArrayList<String> matches = result.getData().getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
          String text = (matches != null && !matches.isEmpty()) ? matches.get(0) : "";
          dispatchJs("window.__wellbeeSpeechResult && window.__wellbeeSpeechResult(" + JSONObject.quote(text) + ")");
        } else {
          dispatchJs("window.__wellbeeSpeechError && window.__wellbeeSpeechError('cancelled')");
        }
      }
    );

    WebView webView = getBridge() != null ? getBridge().getWebView() : null;
    if (webView != null) {
      webView.addJavascriptInterface(new WellBeeNativeBridge(), "WellBeeNative");
      webView.setWebChromeClient(new BridgeWebChromeClient(getBridge()) {
        @Override
        public void onPermissionRequest(final PermissionRequest request) {
          runOnUiThread(() -> handleWebPermissionRequest(request));
        }
      });
    }
  }

  private void handleWebPermissionRequest(PermissionRequest request) {
    List<String> needed = new ArrayList<>();
    for (String res : request.getResources()) {
      if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(res)) {
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
          needed.add(Manifest.permission.CAMERA);
        }
      } else if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(res)) {
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
          needed.add(Manifest.permission.RECORD_AUDIO);
        }
      }
    }
    if (needed.isEmpty()) {
      request.grant(request.getResources());
    } else {
      pendingWebPermission = request;
      ActivityCompat.requestPermissions(this, needed.toArray(new String[0]), REQ_MEDIA_PERMS);
    }
  }

  @Override
  public void onRequestPermissionsResult(int requestCode, @NonNull String[] permissions, @NonNull int[] grantResults) {
    super.onRequestPermissionsResult(requestCode, permissions, grantResults);
    if (requestCode == REQ_MEDIA_PERMS && pendingWebPermission != null) {
      PermissionRequest req = pendingWebPermission;
      pendingWebPermission = null;
      boolean allGranted = grantResults.length > 0;
      for (int r : grantResults) {
        if (r != PackageManager.PERMISSION_GRANTED) {
          allGranted = false;
          break;
        }
      }
      if (allGranted) {
        req.grant(req.getResources());
      } else {
        req.deny();
      }
    }
  }

  private void dispatchJs(String script) {
    runOnUiThread(() -> {
      WebView webView = getBridge() != null ? getBridge().getWebView() : null;
      if (webView != null) {
        webView.evaluateJavascript(script, null);
      }
    });
  }

  private void installApkFile(File apkFile) {
    runOnUiThread(() -> {
      try {
        Uri apkUri = FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".fileprovider", apkFile);
        Intent intent = new Intent(Intent.ACTION_VIEW);
        intent.setDataAndType(apkUri, "application/vnd.android.package-archive");
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        startActivity(intent);
        dispatchJs("window.__wellbeeUpdateDone && window.__wellbeeUpdateDone()");
      } catch (Exception e) {
        dispatchJs("window.__wellbeeUpdateError && window.__wellbeeUpdateError(" + JSONObject.quote(String.valueOf(e.getMessage())) + ")");
      }
    });
  }

  private class WellBeeNativeBridge {
    @JavascriptInterface
    public int getAppVersionCode() {
      try {
        PackageInfo info = getPackageManager().getPackageInfo(getPackageName(), 0);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
          return (int) info.getLongVersionCode();
        }
        return info.versionCode;
      } catch (Exception e) {
        return 0;
      }
    }

    @JavascriptInterface
    public void downloadAndInstallUpdate(String apkUrl) {
      new Thread(() -> {
        HttpURLConnection conn = null;
        try {
          String currentUrl = apkUrl;
          for (int redirects = 0; redirects < 6; redirects++) {
            conn = (HttpURLConnection) new URL(currentUrl).openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(15000);
            conn.setReadTimeout(30000);
            conn.setRequestProperty("User-Agent", "WellBee-Android");
            int code = conn.getResponseCode();
            if (code == HttpURLConnection.HTTP_MOVED_PERM || code == HttpURLConnection.HTTP_MOVED_TEMP || code == 307 || code == 308) {
              String next = conn.getHeaderField("Location");
              conn.disconnect();
              if (next == null || next.isEmpty()) break;
              currentUrl = next;
              continue;
            }
            break;
          }
          if (conn == null || conn.getResponseCode() < 200 || conn.getResponseCode() >= 300) {
            throw new Exception("Download failed (HTTP " + (conn != null ? conn.getResponseCode() : 0) + ")");
          }
          long total = conn.getContentLengthLong();
          File outFile = new File(getCacheDir(), "WellBee-update.apk");
          try (InputStream in = conn.getInputStream(); FileOutputStream out = new FileOutputStream(outFile)) {
            byte[] buf = new byte[16384];
            long readTotal = 0;
            int lastPct = -1;
            int n;
            while ((n = in.read(buf)) != -1) {
              out.write(buf, 0, n);
              readTotal += n;
              if (total > 0) {
                int pct = (int) Math.min(100, (readTotal * 100) / total);
                if (pct != lastPct && (pct % 3 == 0 || pct == 100)) {
                  lastPct = pct;
                  dispatchJs("window.__wellbeeUpdateProgress && window.__wellbeeUpdateProgress(" + pct + ")");
                }
              }
            }
          }
          installApkFile(outFile);
        } catch (Exception e) {
          dispatchJs("window.__wellbeeUpdateError && window.__wellbeeUpdateError(" + JSONObject.quote(String.valueOf(e.getMessage())) + ")");
        } finally {
          if (conn != null) conn.disconnect();
        }
      }).start();
    }

    @JavascriptInterface
    public void startSpeech(String lang) {
      runOnUiThread(() -> {
        try {
          Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
          intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
          String locale = (lang != null && !lang.isEmpty()) ? lang : "en-US";
          intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, locale);
          intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, locale);
          intent.putExtra(RecognizerIntent.EXTRA_PROMPT, locale.startsWith("hr") ? "Reci što si danas radila…" : "Say your day…");
          speechLauncher.launch(intent);
        } catch (Exception e) {
          dispatchJs("window.__wellbeeSpeechError && window.__wellbeeSpeechError('unavailable')");
        }
      });
    }

    @JavascriptInterface
    public void openAppSettings() {
      runOnUiThread(() => {
        Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
        intent.setData(Uri.fromParts("package", getPackageName(), null));
        startActivity(intent);
      });
    }
  }
}
