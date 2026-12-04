package fr.mauktenieb.polis;

import android.Manifest;
import android.app.Activity;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.util.Base64;
import android.view.Surface;
import android.webkit.GeolocationPermissions;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.core.app.NotificationCompat;
import androidx.core.content.FileProvider;

import java.io.File;
import java.io.FileOutputStream;

/**
 * Polis en appli Android : la page https://mauktenieb.github.io/polis/ dans une vue web à soi.
 * La boussole et le viseur du ciel lisent ici le capteur de rotation du téléphone (vecteur de rotation, nord magnétique)
 * et l'envoient à la page sous la forme d'un événement « deviceorientationabsolute » ; aucun navigateur ne peut le bloquer.
 * Pont « PolisNatif » : partage de fichiers (sauvegardes, alarmes .ics, feuilles de route) et notifications de départ.
 */
public class MainActivity extends Activity implements SensorEventListener {
    private static final String ACCUEIL = "https://mauktenieb.github.io/polis/";
    private WebView vue;
    private SensorManager capteurs;
    private Sensor rotation;
    private ValueCallback<Uri[]> choixFichiers;
    private GeolocationPermissions.Callback geoRappel;
    private String geoOrigine;
    private long dernier = 0;
    private final float[] matrice = new float[9];
    private TextToSpeech voix;
    private volatile boolean voixPrete = false;

    @Override
    protected void onCreate(Bundle etat) {
        super.onCreate(etat);
        vue = new WebView(this);
        setContentView(vue);
        WebSettings r = vue.getSettings();
        r.setJavaScriptEnabled(true);
        r.setDomStorageEnabled(true);
        r.setDatabaseEnabled(true);
        r.setGeolocationEnabled(true);
        r.setMediaPlaybackRequiresUserGesture(false);
        r.setUserAgentString(r.getUserAgentString() + " PolisAndroid/1");
        vue.addJavascriptInterface(new Pont(), "PolisNatif");
        vue.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest q) {
                Uri u = q.getUrl();
                if ("https".equals(u.getScheme()) && "mauktenieb.github.io".equals(u.getHost()) && u.getPath() != null && u.getPath().startsWith("/polis")) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) { /* aucune appli pour ce lien */ }
                return true;
            }
        });
        vue.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onGeolocationPermissionsShowPrompt(String origine, GeolocationPermissions.Callback rappel) {
                if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED) { rappel.invoke(origine, true, false); return; }
                geoRappel = rappel; geoOrigine = origine;
                requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, 1);
            }
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> rappel, FileChooserParams p) {
                if (choixFichiers != null) choixFichiers.onReceiveValue(null);
                choixFichiers = rappel;
                try { startActivityForResult(p.createIntent(), 2); } catch (Exception e) { choixFichiers = null; return false; }
                return true;
            }
        });
        String recu = adresse(getIntent());
        vue.loadUrl(recu != null ? recu : ACCUEIL);
        voix = new TextToSpeech(this, st -> voixPrete = st == TextToSpeech.SUCCESS); /* synthèse vocale du téléphone (DuoRhogo : hongrois) */
        capteurs = (SensorManager) getSystemService(SENSOR_SERVICE);
        rotation = capteurs.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR);
        if (rotation == null) rotation = capteurs.getDefaultSensor(Sensor.TYPE_GEOMAGNETIC_ROTATION_VECTOR);
    }

    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); String a = adresse(i); if (a != null) vue.loadUrl(a); }

    /* Lien ouvert (VIEW) ou texte partagé depuis une autre appli (SEND, ex. YouTube) : la page range les vidéos dans « À voir plus tard » */
    private String adresse(Intent i) {
        if (i == null) return null;
        if (Intent.ACTION_SEND.equals(i.getAction())) {
            String t = i.getStringExtra(Intent.EXTRA_TEXT), s = i.getStringExtra(Intent.EXTRA_SUBJECT);
            if (t == null && s == null) return null;
            Uri.Builder b = Uri.parse(ACCUEIL).buildUpon();
            if (t != null) b.appendQueryParameter("text", t);
            if (s != null) b.appendQueryParameter("title", s);
            return b.build().toString();
        }
        return i.getData() != null ? i.getData().toString() : null;
    }
    @Override protected void onResume() { super.onResume(); vue.onResume(); if (rotation != null) capteurs.registerListener(this, rotation, SensorManager.SENSOR_DELAY_GAME); }
    @Override protected void onPause() { super.onPause(); vue.onPause(); capteurs.unregisterListener(this); }
    @Override protected void onDestroy() { if (voix != null) voix.shutdown(); super.onDestroy(); }
    @Override public void onBackPressed() { if (vue.canGoBack()) vue.goBack(); else super.onBackPressed(); }
    @Override public void onAccuracyChanged(Sensor s, int precision) { }

    /** Angles W3C (alpha, bêta, gamma) depuis la matrice de rotation, comme Chromium les calcule pour ses pages. */
    @Override
    public void onSensorChanged(SensorEvent e) {
        long t = System.currentTimeMillis();
        if (t - dernier < 40) return;
        dernier = t;
        SensorManager.getRotationMatrixFromVector(matrice, e.values);
        float[] m = matrice;
        double a, b, g;
        if (m[8] > 0) { a = Math.atan2(-m[1], m[4]); b = Math.asin(m[7]); g = Math.atan2(-m[6], m[8]); }
        else if (m[8] < 0) { a = Math.atan2(m[1], -m[4]); b = -Math.asin(m[7]); b += (b >= 0) ? -Math.PI : Math.PI; g = Math.atan2(m[6], -m[8]); }
        else if (m[6] > 0) { a = Math.atan2(-m[1], m[4]); b = Math.asin(m[7]); g = -Math.PI / 2; }
        else if (m[6] < 0) { a = Math.atan2(m[1], -m[4]); b = -Math.asin(m[7]); b += (b >= 0) ? -Math.PI : Math.PI; g = -Math.PI / 2; }
        else { a = Math.atan2(m[3], m[0]); b = (m[7] > 0) ? Math.PI / 2 : -Math.PI / 2; g = 0; }
        if (a < 0) a += 2 * Math.PI;
        String js = String.format(java.util.Locale.ROOT,
            "window.dispatchEvent(Object.assign(new Event('deviceorientationabsolute'),{alpha:%.2f,beta:%.2f,gamma:%.2f,absolute:true,natif:true}))",
            Math.toDegrees(a), Math.toDegrees(b), Math.toDegrees(g));
        vue.evaluateJavascript(js, null);
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] p, int[] r) {
        if (code == 1 && geoRappel != null) { geoRappel.invoke(geoOrigine, r.length > 0 && r[0] == PackageManager.PERMISSION_GRANTED, false); geoRappel = null; }
    }

    @Override
    protected void onActivityResult(int code, int res, Intent d) {
        if (code == 2 && choixFichiers != null) { choixFichiers.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(res, d)); choixFichiers = null; }
        else super.onActivityResult(code, res, d);
    }

    /** Fonctions offertes à la page : window.PolisNatif.* */
    private class Pont {
        @JavascriptInterface public String version() { return "1"; }

        /** Synthèse vocale : la page demande si la langue (ex. hu-HU) est disponible, puis fait lire un texte. */
        @JavascriptInterface
        public boolean peutParler(String langue) {
            if (!voixPrete) return false;
            try { return voix.isLanguageAvailable(java.util.Locale.forLanguageTag(langue)) >= TextToSpeech.LANG_AVAILABLE; } catch (Exception e) { return false; }
        }

        @JavascriptInterface
        public void parle(String texte, String langue) {
            if (!voixPrete) return;
            voix.setLanguage(java.util.Locale.forLanguageTag(langue));
            voix.setSpeechRate(0.85f);
            voix.speak(texte, TextToSpeech.QUEUE_FLUSH, null, "polis");
        }

        @JavascriptInterface
        public void partager(String nom, String type, String base64) {
            try {
                File dossier = new File(getCacheDir(), "partage");
                dossier.mkdirs();
                File f = new File(dossier, nom.replaceAll("[^A-Za-z0-9._-]", "_"));
                try (FileOutputStream o = new FileOutputStream(f)) { o.write(Base64.decode(base64, Base64.DEFAULT)); }
                Uri u = FileProvider.getUriForFile(MainActivity.this, "fr.mauktenieb.polis.fichiers", f);
                Intent i = new Intent(Intent.ACTION_SEND).setType(type).putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                startActivity(Intent.createChooser(i, nom));
            } catch (Exception e) { /* partage impossible */ }
        }

        @JavascriptInterface
        public void partagerTexte(String texte) {
            startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, texte), "Polis"));
        }

        @JavascriptInterface
        public boolean demanderNotifications() {
            if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                runOnUiThread(() -> requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 3));
                return false;
            }
            return true;
        }

        @JavascriptInterface
        public void notifier(String titre, String corps, String etiquette) {
            NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
            if (Build.VERSION.SDK_INT >= 26) nm.createNotificationChannel(new NotificationChannel("depart", "Départs", NotificationManager.IMPORTANCE_HIGH));
            PendingIntent ouvrir = PendingIntent.getActivity(MainActivity.this, 0, new Intent(MainActivity.this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
            nm.notify(etiquette.hashCode(), new NotificationCompat.Builder(MainActivity.this, "depart")
                .setSmallIcon(android.R.drawable.ic_dialog_map).setContentTitle(titre).setContentText(corps)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(corps)).setAutoCancel(true)
                .setPriority(NotificationCompat.PRIORITY_HIGH).setContentIntent(ouvrir).build());
        }
    }
}
