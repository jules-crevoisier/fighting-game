package fr.fangshift.game;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.res.AssetManager;
import android.database.Cursor;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.view.DisplayCutout;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.window.OnBackInvokedDispatcher;

import java.io.BufferedInputStream;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.zip.DataFormatException;
import org.json.JSONObject;

/** Hôte hors ligne de Fangshift. Le jeu reste identique à la version web. */
@SuppressWarnings("deprecation")
public class MainActivity extends Activity {
    private static final String DOMAINE = "appassets.androidplatform.net";
    private static final String ACCUEIL = "https://" + DOMAINE + "/index.html";
    private static final int FOND = 0xff121119;
    private static final int ENREGISTRER = 88;
    private final AtomicBoolean exportEnCours = new AtomicBoolean();
    private Portrait enAttente;
    private String notification;
    private WebView jeu;
    private volatile boolean pret;
    private volatile boolean erreur;
    private volatile boolean actif;

    @Override @SuppressLint("SetJavaScriptEnabled")
    protected void onCreate(Bundle etat) {
        super.onCreate(etat);
        setVolumeControlStream(AudioManager.STREAM_MUSIC);
        Window fenetre = getWindow();
        fenetre.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 30) fenetre.setDecorFitsSystemWindows(false);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams attrs = fenetre.getAttributes();
            attrs.layoutInDisplayCutoutMode = Build.VERSION.SDK_INT >= 30
                ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
                : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            fenetre.setAttributes(attrs);
        }
        FrameLayout cadre = new FrameLayout(this);
        cadre.setBackgroundColor(FOND);
        setContentView(cadre);
        try {
            jeu = new WebView(this);
        } catch (RuntimeException e) {
            echec("Le composant Android System WebView est indisponible. Vérifie sa mise à jour avant de relancer le jeu.");
            return;
        }

        // Les WebView récentes transmettent les découpes à env(safe-area-inset-*).
        // Les anciennes conservent une marge native pour les commandes tactiles.
        if (Build.VERSION.SDK_INT >= 28 && versionWebView() < 136) {
            cadre.setOnApplyWindowInsetsListener((vue, insets) -> {
                DisplayCutout decoupe = insets.getDisplayCutout();
                if (decoupe == null) vue.setPadding(0, 0, 0, 0);
                else vue.setPadding(decoupe.getSafeInsetLeft(), decoupe.getSafeInsetTop(),
                    decoupe.getSafeInsetRight(), decoupe.getSafeInsetBottom());
                return insets;
            });
        }
        cadre.addView(jeu, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        jeu.setBackgroundColor(FOND);
        jeu.setVerticalScrollBarEnabled(false);
        jeu.setHorizontalScrollBarEnabled(false);
        jeu.setOverScrollMode(View.OVER_SCROLL_NEVER);
        jeu.setLongClickable(false);
        jeu.setOnLongClickListener(v -> true);
        jeu.setFocusableInTouchMode(true);
        jeu.requestFocus();

        WebSettings regles = jeu.getSettings();
        regles.setJavaScriptEnabled(true);
        regles.setDomStorageEnabled(true);
        regles.setMediaPlaybackRequiresUserGesture(false);
        regles.setSupportMultipleWindows(false);
        regles.setJavaScriptCanOpenWindowsAutomatically(false);
        regles.setSupportZoom(false);
        regles.setBuiltInZoomControls(false);
        regles.setTextZoom(100);
        regles.setAllowFileAccess(false);
        regles.setAllowContentAccess(false);
        regles.setAllowFileAccessFromFileURLs(false);
        regles.setAllowUniversalAccessFromFileURLs(false);
        regles.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        regles.setBlockNetworkLoads(true);
        regles.setCacheMode(WebSettings.LOAD_NO_CACHE);
        jeu.setWebViewClient(new Local(getAssets()));
        jeu.addJavascriptInterface(new Commandes(), "FangshiftAndroid");
        ajouterVariante(jeu);

        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::retour);
        }
        pleinEcran();
        jeu.loadUrl(ACCUEIL);
    }

    // L'édition autonome n'embarque que les appels vides. Une extension
    // éventuelle doit disparaître avec la page et lors de la mise en veille.
    protected void ajouterVariante(WebView vue) { }
    protected void suspendreVariante() { }
    protected final boolean pageActive() { return actif && pret && !erreur; }

    private int versionWebView() {
        PackageInfo paquet = WebView.getCurrentWebViewPackage();
        if (paquet == null || paquet.versionName == null) return 0;
        try { return Integer.parseInt(paquet.versionName.split("\\.")[0]); }
        catch (NumberFormatException e) { return 0; }
    }

    private void pleinEcran() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                c.hide(WindowInsets.Type.systemBars());
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    @Override public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) pleinEcran();
    }

    private void retour() {
        if (pret && jeu != null) jeu.evaluateJavascript("window.dispatchEvent(new Event('androidback'));", null);
        else finish();
    }

    @Override public void onBackPressed() { retour(); }

    @Override protected void onPause() {
        actif = false;
        suspendreVariante();
        if (jeu != null) {
            if (pret) jeu.evaluateJavascript("window.dispatchEvent(new Event('androidpause'));", null);
            jeu.onPause();
        }
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        actif = true;
        if (jeu != null) {
            jeu.onResume();
            if (pret) jeu.evaluateJavascript("window.dispatchEvent(new Event('androidresume'));", null);
            notifier();
        }
        pleinEcran();
    }

    private void liberer() {
        pret = false;
        suspendreVariante();
        enAttente = null;
        notification = null;
        if (jeu == null) return;
        if (jeu.getParent() instanceof ViewGroup) ((ViewGroup)jeu.getParent()).removeView(jeu);
        jeu.destroy();
        jeu = null;
    }

    @Override protected void onDestroy() {
        liberer();
        super.onDestroy();
    }

    private void echec(String raison) {
        if (erreur || isFinishing() || isDestroyed()) return;
        erreur = true;
        suspendreVariante();
        new AlertDialog.Builder(this).setTitle("Fangshift").setMessage(raison)
            .setPositiveButton("Relancer", (dialog, id) -> recreate())
            .setNegativeButton("Quitter", (dialog, id) -> finish())
            .setCancelable(false).show();
    }

    // Deux opérations bornées, accessibles uniquement au contenu embarqué.
    private final class Commandes {
        @JavascriptInterface public void vibrate(int millisecondes) {
            if (!actif || millisecondes <= 0) return;
            Vibrator v = getSystemService(Vibrator.class);
            if (v == null || !v.hasVibrator()) return;
            try {
                v.vibrate(VibrationEffect.createOneShot(Math.min(millisecondes, 160),
                    VibrationEffect.DEFAULT_AMPLITUDE));
            } catch (SecurityException ignore) {
                // Un appareil qui désactive le retour haptique reste jouable.
            }
        }

        @JavascriptInterface public boolean savePng(String nom, String url) {
            if (!actif || !pret || !Portrait.admissible(nom, url)
                || !exportEnCours.compareAndSet(false, true)) return false;
            try {
                new Thread(() -> {
                    try {
                        Portrait image = Portrait.lire(nom, url);
                        if (Build.VERSION.SDK_INT >= 29) album(image);
                        else runOnUiThread(() -> choisir(image));
                    } catch (DataFormatException | IOException | RuntimeException | OutOfMemoryError e) {
                        terminer("error", nom);
                    }
                }, "Fangshift-PNG").start();
                return true;
            } catch (RuntimeException | OutOfMemoryError e) {
                exportEnCours.set(false);
                return false;
            }
        }
    }

    // Le navigateur ne fournit jamais d'URI de destination. Android choisit le
    // fichier dans l'album ou accorde un accès limité au document sélectionné.
    private void album(Portrait image) throws IOException {
        ContentResolver stockage = getContentResolver();
        ContentValues infos = new ContentValues();
        infos.put(MediaStore.MediaColumns.DISPLAY_NAME, image.nom);
        infos.put(MediaStore.MediaColumns.MIME_TYPE, "image/png");
        infos.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/Fangshift");
        infos.put(MediaStore.MediaColumns.IS_PENDING, 1);
        Uri album = MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY);
        Uri cible = stockage.insert(album, infos);
        if (cible == null) throw new IOException("Album indisponible");
        boolean valide = false;
        try {
            ecrire(cible, image);
            infos.clear();
            infos.put(MediaStore.MediaColumns.IS_PENDING, 0);
            if (stockage.update(cible, infos, null, null) != 1) throw new IOException("Image incomplète");
            valide = true;
        } finally {
            if (!valide) {
                // Exclusivement la ligne en attente créée par cet export.
                try { stockage.delete(cible, null, null); }
                catch (RuntimeException ignore) { }
            }
        }
        terminer("saved", nomFinal(cible, image.nom));
    }

    private void choisir(Portrait image) {
        if (!actif || !pret || isFinishing() || isDestroyed()) {
            terminer("cancelled", image.nom);
            return;
        }
        Intent choix = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType("image/png")
            .putExtra(Intent.EXTRA_TITLE, image.nom);
        enAttente = image;
        try { startActivityForResult(choix, ENREGISTRER); }
        catch (RuntimeException e) {
            enAttente = null;
            terminer("error", image.nom);
        }
    }

    @Override protected void onActivityResult(int demande, int resultat, Intent retour) {
        super.onActivityResult(demande, resultat, retour);
        if (demande != ENREGISTRER || enAttente == null) return;
        Portrait image = enAttente;
        enAttente = null;
        Uri cible = retour == null ? null : retour.getData();
        if (resultat == RESULT_CANCELED) {
            terminer("cancelled", image.nom);
        } else if (resultat != RESULT_OK || cible == null || !"content".equals(cible.getScheme())) {
            terminer("error", image.nom);
        } else {
            try {
                new Thread(() -> {
                    try {
                        ecrire(cible, image);
                        terminer("saved", nomFinal(cible, image.nom));
                    } catch (IOException | RuntimeException e) {
                        terminer("error", image.nom);
                    }
                }, "Fangshift-Document").start();
            } catch (RuntimeException | OutOfMemoryError e) {
                terminer("error", image.nom);
            }
        }
    }

    private void ecrire(Uri cible, Portrait image) throws IOException {
        try (OutputStream sortie = getContentResolver().openOutputStream(cible, "w")) {
            if (sortie == null) throw new IOException("Écriture indisponible");
            sortie.write(image.png);
            sortie.flush();
        }
    }

    // Un homonyme peut exister. Renvoyer le nom choisi par Android.
    private String nomFinal(Uri cible, String defaut) {
        String[] champs = { OpenableColumns.DISPLAY_NAME };
        try (Cursor c = getContentResolver().query(cible, champs, null, null, null)) {
            if (c != null && c.moveToFirst()) {
                String n = c.getString(0);
                if (n != null && n.length() <= 120 && n.matches("[A-Za-z0-9 _()-]+\\.png")) return n;
            }
        } catch (RuntimeException ignore) { }
        return defaut;
    }

    private void terminer(String statut, String nom) {
        runOnUiThread(() -> {
            if (isFinishing() || isDestroyed() || jeu == null) return;
            notification = "window.dispatchEvent(new CustomEvent('androidpng',{detail:{ok:" +
                "saved".equals(statut) + ",status:" + JSONObject.quote(statut) +
                ",name:" + JSONObject.quote(nom) + "}}));";
            notifier();
        });
    }

    private void notifier() {
        if (!actif || !pret || jeu == null || notification == null) return;
        String message = notification;
        notification = null;
        exportEnCours.set(false);
        jeu.evaluateJavascript(message, null);
    }

    private static String nomLocal(Uri uri) {
        if (!"https".equals(uri.getScheme()) || !DOMAINE.equals(uri.getEncodedAuthority())) return null;
        String chemin = uri.getPath();
        if (chemin == null || chemin.equals("/") || chemin.isEmpty()) return "index.html";
        if (!chemin.matches("/[A-Za-z0-9._/-]+") || chemin.contains("..") || chemin.contains("//")) return null;
        return chemin.substring(1);
    }

    private static String type(String nom) {
        String ext = nom.substring(nom.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT);
        switch (ext) {
            case "html": return "text/html";
            case "css": return "text/css";
            case "js": case "mjs": return "text/javascript";
            case "json": return "application/json";
            case "webmanifest": return "application/manifest+json";
            case "svg": return "image/svg+xml";
            case "png": return "image/png";
            case "jpg": case "jpeg": return "image/jpeg";
            case "webp": return "image/webp";
            case "woff2": return "font/woff2";
            case "glb": return "model/gltf-binary";
            case "mesh": case "form": case "fold": case "drape": case "sleeve": case "lod": return "application/octet-stream";
            case "wasm": return "application/wasm";
            default: return "application/octet-stream";
        }
    }

    private static WebResourceResponse refus(int code) {
        return new WebResourceResponse("text/plain", "UTF-8", code,
            code == 403 ? "Forbidden" : "Not Found", null, new ByteArrayInputStream(new byte[0]));
    }

    private final class Local extends WebViewClient {
        private final AssetManager contenus;
        Local(AssetManager contenus) { this.contenus = contenus; }

        @Override public boolean shouldOverrideUrlLoading(WebView vue, WebResourceRequest requete) {
            return !requete.isForMainFrame() || !"index.html".equals(nomLocal(requete.getUrl()));
        }

        @Override public WebResourceResponse shouldInterceptRequest(WebView vue, WebResourceRequest requete) {
            String nom = nomLocal(requete.getUrl());
            if (nom == null || !"GET".equals(requete.getMethod())) return refus(403);
            try {
                InputStream flux = contenus.open(nom, AssetManager.ACCESS_STREAMING);
                // La WebView lit parfois par petits blocs. Regrouper les lectures
                // du gros script compressé sans le dupliquer dans le stockage du jeu.
                if ("game.js".equals(nom)) flux = new BufferedInputStream(flux, 128 * 1024);
                Map<String, String> entetes = new HashMap<>();
                entetes.put("Cache-Control", "no-store");
                entetes.put("X-Content-Type-Options", "nosniff");
                entetes.put("Content-Security-Policy",
                    "default-src 'self'; connect-src 'self'; img-src 'self' data: blob:; " +
                    "font-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-src 'none'; " +
                    "object-src 'none'; base-uri 'none'; form-action 'none'");
                String mime = type(nom);
                String codage = mime.startsWith("text/") || mime.endsWith("json") || mime.endsWith("xml") ? "UTF-8" : null;
                return new WebResourceResponse(mime, codage, 200, "OK", entetes, flux);
            } catch (IOException e) {
                return refus(404);
            }
        }

        @Override public void onPageFinished(WebView vue, String url) {
            if (vue == jeu && "index.html".equals(nomLocal(Uri.parse(url)))) {
                pret = true;
                notifier();
                if (!actif) jeu.evaluateJavascript("window.dispatchEvent(new Event('androidpause'));", null);
            }
        }

        @Override public void onReceivedError(WebView vue, WebResourceRequest demande, WebResourceError detail) {
            if (demande.isForMainFrame()) echec("Le jeu n’a pas pu démarrer. Les fichiers locaux sont indisponibles.");
        }

        @Override public boolean onRenderProcessGone(WebView vue, RenderProcessGoneDetail detail) {
            if (jeu == vue) {
                liberer();
                echec("Le rendu 3D s’est interrompu. Relance le jeu pour reprendre depuis le menu.");
            }
            return true;
        }
    }
}
