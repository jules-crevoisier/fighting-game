package fr.fangshift.wifi;

import android.content.Context;
import android.net.nsd.NsdManager;
import android.net.nsd.NsdServiceInfo;
import android.os.Build;
import android.os.ext.SdkExtensions;
import java.net.InetAddress;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

/** Découverte opportuniste limitée au Wi-Fi choisi. Le nom annoncé
 * contient le code direct, jamais le nom du joueur ni son empreinte.
 * Il indique la partie hôte IPv4 du réseau, déjà visible sur le Wi-Fi.
 * Le numéro public ne donne aucun droit de participer à la partie.
 * Sans les API de portée par réseau, le code numérique direct prend le relais.
 */
final class Annonce implements AutoCloseable, NsdManager.RegistrationListener,
        NsdManager.DiscoveryListener {
    private static final String PREFIXE = "Fangshift-";
    private static final String TYPE = "_fangshift._tcp.";
    private static final int DNS = NsdManager.PROTOCOL_DNS_SD;
    private final NsdManager nsd;
    private final Reseau reseau;
    private final CountDownLatch reponse = new CountDownLatch(1);
    private volatile String nom;
    private boolean ferme, diffusion, recherche;
    private volatile boolean succes;
    private volatile InetAddress resultat;

    Annonce(Context contexte, Reseau reseau) {
        this.reseau = reseau;
        nsd = contexte.getSystemService(NsdManager.class);
    }

    private boolean disponible() {
        return nsd != null && Build.VERSION.SDK_INT >= 33 &&
            SdkExtensions.getExtensionVersion(33) >= 3;
    }

    boolean publier(String code) throws InterruptedException {
        try {
            synchronized (this) {
                if (ferme || !disponible()) return false;
                nom = PREFIXE + reseau.adresse.direct(code);
                NsdServiceInfo info = new NsdServiceInfo();
                info.setServiceType(TYPE);
                info.setServiceName(nom);
                info.setNetwork(reseau.wifi);
                info.setPort(Adresse.port(code));
                nsd.registerService(info, DNS, this);
                diffusion = true;
            }
            if (reponse.await(3200, TimeUnit.MILLISECONDS) && succes) return true;
        } catch (RuntimeException | LinkageError ignore) {
            // Les mises à jour modulaires d'Android peuvent ne pas être installées.
        }
        close();
        return false;
    }

    InetAddress chercher(String code) throws InterruptedException {
        try {
            synchronized (this) {
                if (ferme || !disponible()) return null;
                nom = PREFIXE + code;
                nsd.discoverServices(TYPE, DNS, reseau.wifi, Runnable::run, this);
                recherche = true;
            }
            return reponse.await(7000, TimeUnit.MILLISECONDS) ? resultat : null;
        } catch (RuntimeException | LinkageError ignore) {
            return null;
        } finally { close(); }
    }

    @Override public synchronized void close() {
        if (ferme) return;
        ferme = true;
        reponse.countDown();
        if (diffusion) {
            try { nsd.unregisterService(this); }
            catch (RuntimeException ignore) { }
        }
        if (recherche) {
            try { nsd.stopServiceDiscovery(this); }
            catch (RuntimeException ignore) { }
        }
    }

    @Override public void onServiceRegistered(NsdServiceInfo info) {
        // Si un autre salon porte déjà ce code public, Android renomme le
        // service. Le second hôte conserve alors uniquement son code direct.
        succes = nom.equals(info.getServiceName());
        reponse.countDown();
    }
    @Override public void onRegistrationFailed(NsdServiceInfo info, int erreur) { reponse.countDown(); }
    @Override public void onServiceUnregistered(NsdServiceInfo info) { }
    @Override public void onUnregistrationFailed(NsdServiceInfo info, int erreur) { }
    @Override public void onDiscoveryStarted(String type) { }
    @Override public void onDiscoveryStopped(String type) { }
    @Override public void onStartDiscoveryFailed(String type, int erreur) { reponse.countDown(); }
    @Override public void onStopDiscoveryFailed(String type, int erreur) { }
    @Override public void onServiceLost(NsdServiceInfo info) { }
    @Override public synchronized void onServiceFound(NsdServiceInfo info) {
        if (ferme || resultat != null) return;
        try {
            String service = info.getServiceName();
            if (service == null || !service.startsWith(nom) || !reseau.wifi.equals(info.getNetwork())) return;
            // Le nom DNS-SD suffit, même si le réseau ne renvoie qu'un
            // enregistrement AAAA à la résolution de l'appareil Android.
            InetAddress ip = reseau.adresse.decoder(service.substring(PREFIXE.length()));
            if (!reseau.accepte(ip)) return;
            resultat = ip;
            reponse.countDown();
        } catch (RuntimeException | LinkageError ignore) { }
    }
}
