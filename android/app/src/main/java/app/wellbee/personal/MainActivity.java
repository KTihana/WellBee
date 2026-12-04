package app.wellbee.personal;

import android.Manifest;
import android.app.Activity;
import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.speech.RecognizerIntent;
import android.webkit.GeolocationPermissions;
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
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
  private static final int REQ_MEDIA_PERMS = 4091;
  private static final int REQ_GEO_PERMS = 4092;
  private static final int REQ_NOTIF_PERMS = 4093;
  private static final int REQ_STEP_PERMS = 4094;
  private static final String STEP_PREFS = "wellbee_steps";
  private PermissionRequest pendingWebPermission;
  private String pendingGeoOrigin;
  private GeolocationPermissions.Callback pendingGeoCallback;
  private ActivityResultLauncher<Intent> speechLauncher;
  private SensorManager sensorManager;
  private Sensor stepSensor;
  private boolean stepListenerRegistered = false;

  private final SensorEventListener stepListener = new SensorEventListener() {
    @Override
    public void onSensorChanged(SensorEvent event) {
      if (event == null || event.values == null || event.values.length == 0) return;
      long total = (long) event.values[0];
      int todaySteps = recordSensorSteps(total);
      dispatchJs("window.__wellbeeSteps && window.__wellbeeSteps(" + todaySteps + ")");
    }
    @Override
    public void onAccuracyChanged(Sensor sensor, int accuracy) {}
  };

  private String todayIso() {
    return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
  }

  private int recordSensorSteps(long sensorTotal) {
    SharedPreferences sp = getSharedPreferences(STEP_PREFS, Context.MODE_PRIVATE);
    String today = todayIso();
    String savedDay = sp.getString("day", "");
    long base = sp.getLong("base", -1L);
    int offset = sp.getInt("offset", 0);
    int savedSteps = sp.getInt("todaySteps", 0);
    int todaySteps;
    if (!today.equals(savedDay) || base < 0L) {
      base = sensorTotal;
      offset = 0;
      todaySteps = 0;
    } else if (sensorTotal < base) {
      offset = savedSteps;
      base = sensorTotal;
      todaySteps = offset;
    } else {
      todaySteps = offset + (int) Math.max(0L, sensorTotal - base);
    }
    sp.edit()
      .putString("day", today)
      .putLong("base", base)
      .putInt("offset", offset)
      .putInt("todaySteps", todaySteps)
      .apply();
    return todaySteps;
  }

  private boolean hasStepPermissionGranted() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return true;
    return ContextCompat.checkSelfPermission(this, Manifest.permission.ACTIVITY_RECOGNITION) == PackageManager.PERMISSION_GRANTED;
  }

  private void startStepSensorIfReady() {
    if (sensorManager == null) {
      sensorManager = (SensorManager) getSystemService(Context.SENSOR_SERVICE);
      if (sensorManager != null) stepSensor = sensorManager.getDefaultSensor(Sensor.TYPE_STEP_COUNTER);
    }
    if (stepSensor == null || !hasStepPermissionGranted() || stepListenerRegistered) return;
    stepListenerRegistered = sensorManager.registerListener(stepListener, stepSensor, SensorManager.SENSOR_DELAY_UI);
  }

  private void stopStepSensor() {
    if (sensorManager != null && stepListenerRegistered) {
      sensorManager.unregisterListener(stepListener);
      stepListenerRegistered = false;
    }
  }

  @Override
  protected void onCreate(Bundle savedInstanceState) {
    super.onCreate(savedInstanceState);
    ReminderReceiver.ensureChannel(this);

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

        @Override
        public void onGeolocationPermissionsShowPrompt(final String origin, final GeolocationPermissions.Callback callback) {
          runOnUiThread(() -> handleGeoPermissionRequest(origin, callback));
        }
      });
    }
    startStepSensorIfReady();
  }

  @Override
  public void onResume() {
    super.onResume();
    startStepSensorIfReady();
  }

  @Override
  public void onPause() {
    stopStepSensor();
    super.onPause();
  }

  private void handleGeoPermissionRequest(String origin, GeolocationPermissions.Callback callback) {
    boolean fine = ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    boolean coarse = ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    if (fine || coarse) {
      callback.invoke(origin, true, false);
    } else {
      pendingGeoOrigin = origin;
      pendingGeoCallback = callback;
      ActivityCompat.requestPermissions(
        this,
        new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION},
        REQ_GEO_PERMS
      );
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
      if (allGranted) req.grant(req.getResources());
      else req.deny();
    } else if (requestCode == REQ_GEO_PERMS && pendingGeoCallback != null) {
      GeolocationPermissions.Callback cb = pendingGeoCallback;
      String origin = pendingGeoOrigin;
      pendingGeoCallback = null;
      pendingGeoOrigin = null;
      boolean anyGranted = false;
      for (int r : grantResults) {
        if (r == PackageManager.PERMISSION_GRANTED) {
          anyGranted = true;
          break;
        }
      }
      cb.invoke(origin, anyGranted, false);
    } else if (requestCode == REQ_NOTIF_PERMS) {
      boolean granted = grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED;
      dispatchJs("window.__wellbeeNotifPermResult && window.__wellbeeNotifPermResult(" + JSONObject.quote(granted ? "granted" : "denied") + ")");
    } else if (requestCode == REQ_STEP_PERMS) {
      boolean granted = grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED;
      if (granted) startStepSensorIfReady();
      dispatchJs("window.__wellbeeStepPermResult && window.__wellbeeStepPermResult(" + JSONObject.quote(granted ? "granted" : "denied") + ")");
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
    public String getNotificationPermission() {
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return "granted";
      boolean ok = ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
      return ok ? "granted" : "default";
    }

    @JavascriptInterface
    public void requestNotificationPermission() {
      runOnUiThread(() -> {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
          dispatchJs("window.__wellbeeNotifPermResult && window.__wellbeeNotifPermResult('granted')");
          return;
        }
        if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED) {
          dispatchJs("window.__wellbeeNotifPermResult && window.__wellbeeNotifPermResult('granted')");
          return;
        }
        ActivityCompat.requestPermissions(MainActivity.this, new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQ_NOTIF_PERMS);
      });
    }

    @JavascriptInterface
    public void scheduleReminders(String jsonList) {
      runOnUiThread(() -> {
        try {
          AlarmManager am = (AlarmManager) getSystemService(Context.ALARM_SERVICE);
          if (am == null) return;
          JSONArray arr = new JSONArray(jsonList);
          long now = System.currentTimeMillis();
          for (int i = 0; i < arr.length(); i++) {
            JSONObject obj = arr.getJSONObject(i);
            int id = obj.optString("id", String.valueOf(i)).hashCode() & 0x7fffffff;
            long at = obj.optLong("at", 0L);
            String title = obj.optString("title", "WellBee");
            String body = obj.optString("body", "");
            if (at <= now) continue;
            Intent intent = new Intent(MainActivity.this, ReminderReceiver.class);
            intent.putExtra("id", id);
            intent.putExtra("title", title);
            intent.putExtra("body", body);
            PendingIntent pi = PendingIntent.getBroadcast(MainActivity.this, id, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
          }
        } catch (Exception ignored) {
        }
      });
    }

    @JavascriptInterface
    public void showNotificationNow(String title, String body) {
      runOnUiThread(() -> ReminderReceiver.postNow(MainActivity.this, (int) (System.currentTimeMillis() & 0x7fffffff), title, body));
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
          intent.putExtra(RecognizerIntent.EXTRA_PROMPT, locale.startsWith("hr") ? "Govori…" : "Speak…");
          speechLauncher.launch(intent);
        } catch (Exception e) {
          dispatchJs("window.__wellbeeSpeechError && window.__wellbeeSpeechError('unavailable')");
        }
      });
    }

    @JavascriptInterface
    public String getStepPermission() {
      if (sensorManager == null) {
        sensorManager = (SensorManager) getSystemService(Context.SENSOR_SERVICE);
        if (sensorManager != null) stepSensor = sensorManager.getDefaultSensor(Sensor.TYPE_STEP_COUNTER);
      }
      if (stepSensor == null) return "unavailable";
      return hasStepPermissionGranted() ? "granted" : "default";
    }

    @JavascriptInterface
    public void requestStepPermission() {
      runOnUiThread(() -> {
        if (sensorManager == null) {
          sensorManager = (SensorManager) getSystemService(Context.SENSOR_SERVICE);
          if (sensorManager != null) stepSensor = sensorManager.getDefaultSensor(Sensor.TYPE_STEP_COUNTER);
        }
        if (stepSensor == null) {
          dispatchJs("window.__wellbeeStepPermResult && window.__wellbeeStepPermResult('unavailable')");
          return;
        }
        if (hasStepPermissionGranted()) {
          startStepSensorIfReady();
          dispatchJs("window.__wellbeeStepPermResult && window.__wellbeeStepPermResult('granted')");
          return;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
          ActivityCompat.requestPermissions(MainActivity.this, new String[]{Manifest.permission.ACTIVITY_RECOGNITION}, REQ_STEP_PERMS);
        }
      });
    }

    @JavascriptInterface
    public int getTodaySteps() {
      SharedPreferences sp = getSharedPreferences(STEP_PREFS, Context.MODE_PRIVATE);
      if (!todayIso().equals(sp.getString("day", ""))) return 0;
      return sp.getInt("todaySteps", 0);
    }

    @JavascriptInterface
    public void openAppSettings() {
      runOnUiThread(() -> {
        Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
        intent.setData(Uri.fromParts("package", getPackageName(), null));
        startActivity(intent);
      });
    }
    startStepSensorIfReady();
  }

  @Override
  public void onResume() {
    super.onResume();
    startStepSensorIfReady();
  }

  @Override
  public void onPause() {
    stopStepSensor();
    super.onPause();
  }
}
