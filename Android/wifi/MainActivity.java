package fr.fangshift.wifi;

import android.os.Handler;
import android.os.Looper;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import java.util.concurrent.atomic.AtomicReference;

/** Cette classe n'est compilée que dans le deuxième APK. Les règles
 * d'origine, de navigation et de stockage restent celles du jeu autonome.
 */
public final class MainActivity extends fr.fangshift.game.MainActivity {
    private final AtomicReference<Salon> actif = new AtomicReference<>();
    private final Handler affichage = new Handler(Looper.getMainLooper());
    private WebView jeu;

    @Override protected void ajouterVariante(WebView vue) {
        jeu = vue;
        jeu.addJavascriptInterface(new Pont(), "FangshiftWifi");
    }

    @Override protected void suspendreVariante() {
        Salon salon = actif.getAndSet(null);
        if (salon != null) salon.fermer(null);
    }

    void evenement(Salon salon, String detail, boolean fin, Runnable lu) {
        if (fin) actif.compareAndSet(salon, null);
        affichage.post(() -> {
            if (pageActive() && (fin || actif.get() == salon)) {
                jeu.evaluateJavascript(
                    "window.dispatchEvent(new CustomEvent('androidwifi',{detail:" + detail + "}));",
                    lu == null ? null : valeur -> lu.run());
            } else if (lu != null) lu.run();
        });
    }

    private boolean ouvrir(int id, String invitation) {
        if (id < 1 || !pageActive() || actif.get() != null) return false;
        Salon salon = new Salon(this, id, invitation);
        if (!actif.compareAndSet(null, salon)) return false;
        if (!pageActive()) {
            actif.compareAndSet(salon, null);
            salon.fermer(null);
            return false;
        }
        salon.start();
        return true;
    }

    // Aucun paramètre réseau libre. Les seuls arguments sont l'identifiant
    // de session, une invitation numérique ou un paquet de jeu borné.
    private final class Pont {
        @JavascriptInterface public boolean host(int id) { return ouvrir(id, null); }
        @JavascriptInterface public boolean join(int id, String code) {
            return Adresse.valide(code) && ouvrir(id, code);
        }
        @JavascriptInterface public boolean accept(int id) {
            Salon s = actif.get();
            return pageActive() && s != null && id == s.id && s.accepter();
        }
        @JavascriptInterface public boolean send(int id, String texte) {
            Salon s = actif.get();
            return pageActive() && s != null && id == s.id && s.envoyer(texte);
        }
        @JavascriptInterface public void close(int id) {
            Salon s = actif.get();
            if (s != null && id == s.id && actif.compareAndSet(s, null)) s.fermer(null);
        }
    }
}
