package fr.fangshift.wifi;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.LinkAddress;
import android.net.LinkProperties;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.NetworkRequest;
import android.net.RouteInfo;
import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

/** Suit le Wi-Fi pendant la durée exacte du salon, même sans Internet.
 * L'abonnement passif n'active pas d'interface et ne demande jamais au
 * téléphone de changer de point d'accès ou de réseau par défaut.
 */
final class Reseau extends ConnectivityManager.NetworkCallback implements AutoCloseable {
    private final ConnectivityManager service;
    private final Runnable perte;
    private final CountDownLatch disponible = new CountDownLatch(1);
    private volatile LinkProperties proprietes;
    private volatile boolean ferme;
    private boolean inscrit;
    volatile Network wifi;
    volatile Adresse adresse;

    Reseau(Context contexte, Runnable perte) {
        service = contexte.getSystemService(ConnectivityManager.class);
        this.perte = perte;
    }

    boolean attendre() throws InterruptedException {
        synchronized (this) {
            if (ferme) return false;
            service.registerNetworkCallback(new NetworkRequest.Builder()
                .addTransportType(NetworkCapabilities.TRANSPORT_WIFI)
                .addCapability(NetworkCapabilities.NET_CAPABILITY_NOT_VPN).build(), this);
            inscrit = true;
        }
        return disponible.await(3500, TimeUnit.MILLISECONDS) && !ferme && adresse != null;
    }

    @Override public void onLinkPropertiesChanged(Network n, LinkProperties p) {
        synchronized (this) {
            if (ferme || (wifi != null && !n.equals(wifi))) return;
            for (LinkAddress l : p.getLinkAddresses()) {
                Adresse a = Adresse.verifier(l.getAddress(), l.getPrefixLength());
                if (a == null) continue;
                if (adresse != null && (!adresse.locale.equals(a.locale) || adresse.prefixe != a.prefixe)) continue;
                proprietes = p;
                wifi = n;
                adresse = a;
                disponible.countDown();
                return;
            }
        }
        if (n.equals(wifi)) perte.run();
    }

    @Override public void onLost(Network n) {
        if (n.equals(wifi)) perte.run();
    }

    boolean accepte(InetAddress ip) {
        if (ferme || !adresse.autorisee(ip)) return false;
        // Ne pas contacter le routeur du réseau, même si ce dernier est
        // présenté par une annonce mDNS valide.
        for (RouteInfo route : proprietes.getRoutes()) {
            if (route.hasGateway() && ip.equals(route.getGateway())) return false;
        }
        return true;
    }

    void connecter(Socket s, InetAddress cible, int port) throws IOException {
        if (!accepte(cible)) throw new IOException("Hors du réseau de jeu");
        wifi.bindSocket(s);
        s.bind(new InetSocketAddress(adresse.locale, 0));
        s.connect(new InetSocketAddress(cible, port), 4000);
        if (!s.getLocalAddress().equals(adresse.locale) || !accepte(s.getInetAddress()))
            throw new IOException("Changement de réseau");
    }

    @Override public synchronized void close() {
        if (ferme) return;
        ferme = true;
        disponible.countDown();
        if (inscrit) {
            try { service.unregisterNetworkCallback(this); }
            catch (RuntimeException ignore) { }
        }
    }
}
