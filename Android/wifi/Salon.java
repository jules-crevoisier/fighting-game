package fr.fangshift.wifi;

import android.os.SystemClock;
import java.io.Closeable;
import java.io.DataInputStream;
import java.io.DataOutputStream;
import java.io.EOFException;
import java.io.IOException;
import java.net.BindException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.SocketTimeoutException;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.Locale;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import javax.net.ssl.SSLSocket;
import org.json.JSONObject;

/**
 * Deux flux bloquants, chacun sur son propre fil, sans attente dans JS.
 * Les octets de jeu ne passent qu'après validation des deux empreintes.
 * Ce salon ne possède ni historique, ni service de fond, ni reconnexion.
 */
final class Salon extends Thread {
    private static final int MAX_TEXTE = 32768, MAX_FILE = 65536, ACCORD = 0x41;
    private static final int ATTENTE = 120000, COMPARAISON = 60000;
    final int id;
    private final MainActivity activite;
    private final String invitation;
    private final boolean hote;
    private final Reseau reseau;
    private final Annonce annonce;
    private final AtomicBoolean ferme = new AtomicBoolean();
    private final CountDownLatch consentement = new CountDownLatch(1);
    private final CountDownLatch confirme = new CountDownLatch(1);
    private final ArrayBlockingQueue<byte[]> envois = new ArrayBlockingQueue<>(256);
    private final AtomicInteger octetsSortants = new AtomicInteger(), octetsEntrants = new AtomicInteger();
    private volatile ServerSocket attente;
    private volatile Socket prise;
    private volatile Thread emission;
    private volatile boolean comparaison, ouvert;
    private String code;

    Salon(MainActivity activite, int id, String invitation) {
        super("Fangshift-Lecture");
        this.activite = activite;
        this.id = id;
        this.invitation = invitation;
        hote = invitation == null;
        reseau = new Reseau(activite, () -> fermer("offline"));
        annonce = new Annonce(activite, reseau);
    }

    private void evenement(String type, String champs, Runnable lu) {
        String json = "{id:" + id + ",type:'" + type + "'," + champs + "}";
        activite.evenement(this, json, "close".equals(type), lu);
    }

    boolean accepter() {
        if (ferme.get() || !comparaison || consentement.getCount() == 0) return false;
        consentement.countDown();
        return true;
    }

    boolean envoyer(String texte) {
        if (ferme.get() || !ouvert || texte == null || texte.isEmpty() || texte.length() > MAX_TEXTE) return false;
        byte[] donnees = texte.getBytes(StandardCharsets.UTF_8);
        if (donnees.length > MAX_TEXTE) return false;
        if (octetsSortants.addAndGet(donnees.length) > MAX_FILE || !envois.offer(donnees)) {
            fermer("slow");
            return false;
        }
        return true;
    }

    private static void couper(Closeable lien) {
        if (lien != null) {
            try { lien.close(); }
            catch (IOException | RuntimeException ignore) { }
        }
    }

    void fermer(String motif) {
        if (!ferme.compareAndSet(false, true)) return;
        ouvert = false;
        comparaison = false;
        couper(attente);
        couper(prise);
        annonce.close();
        reseau.close();
        interrupt();
        if (emission != null) emission.interrupt();
        if (motif != null) evenement("close", "reason:" + JSONObject.quote(motif), null);
    }

    private void verifier() throws InterruptedException {
        if (ferme.get()) throw new InterruptedException();
    }

    private void inviter() throws IOException, InterruptedException {
        SecureRandom alea = new SecureRandom();
        for (int i = 0; i < 10; i++) {
            attente = new ServerSocket();
            verifier();
            code = String.format(Locale.ROOT, "%04d", alea.nextInt(10000));
            try {
                attente.bind(new InetSocketAddress(reseau.adresse.locale, Adresse.port(code)), 1);
                boolean courte = annonce.publier(code);
                verifier();
                String direct = reseau.adresse.direct(code);
                evenement("waiting", "code:'" + code + "',direct:'" + direct + "',nsd:" + courte, null);
                return;
            } catch (BindException occupe) { couper(attente); }
        }
        throw new BindException("Impossible de réserver un salon");
    }

    private SSLSocket accueillir(Identite identite) throws IOException, GeneralSecurityException, InterruptedException {
        inviter();
        long limite = SystemClock.elapsedRealtime() + ATTENTE;
        for (int essai = 0; essai < 6; essai++) {
            verifier();
            long reste = limite - SystemClock.elapsedRealtime();
            if (reste <= 0) throw new SocketTimeoutException();
            attente.setSoTimeout((int)reste);
            prise = attente.accept();
            verifier();
            if (!reseau.accepte(prise.getInetAddress()) || !prise.getLocalAddress().equals(reseau.adresse.locale)) {
                couper(prise);
                continue;
            }
            try { return presenter(identite); }
            catch (IOException | GeneralSecurityException refus) {
                // Une connexion incomplète ne consomme pas immédiatement le salon.
                couper(prise);
            }
        }
        fermer("busy");
        throw new InterruptedException();
    }

    private SSLSocket rejoindre(Identite identite) throws IOException, GeneralSecurityException, InterruptedException {
        code = invitation.substring(0, 4);
        InetAddress cible = invitation.length() == 4 ? annonce.chercher(code) : reseau.adresse.decoder(invitation);
        verifier();
        if (!reseau.accepte(cible)) {
            fermer("missing");
            throw new InterruptedException();
        }
        prise = new Socket();
        verifier();
        reseau.connecter(prise, cible, Adresse.port(code));
        return presenter(identite);
    }

    private SSLSocket presenter(Identite identite) throws IOException, GeneralSecurityException, InterruptedException {
        SSLSocket tls = identite.relier(prise, hote);
        String preuve = identite.empreinte(tls, hote, code);
        // Plus aucune nouvelle connexion possible, même pendant la comparaison.
        couper(attente);
        annonce.close();
        verifier();
        comparaison = true;
        evenement("pair", "code:'" + code + "',proof:'" + preuve + "'", null);
        return tls;
    }

    private void ecrire(DataOutputStream sortie) {
        try {
            if (!consentement.await(COMPARAISON, TimeUnit.MILLISECONDS)) {
                fermer("expired");
                return;
            }
            verifier();
            sortie.writeByte(ACCORD);
            sortie.flush();
            confirme.countDown();
            while (!ferme.get()) {
                byte[] message = envois.take();
                byte[] paquet = ByteBuffer.allocate(message.length + 2).putShort((short)message.length).put(message).array();
                sortie.write(paquet);
                sortie.flush();
                octetsSortants.addAndGet(-message.length);
            }
        } catch (InterruptedException fin) {
            Thread.currentThread().interrupt();
        } catch (IOException | RuntimeException erreur) { fermer("offline"); }
    }

    private void echanger(SSLSocket tls) throws IOException, InterruptedException {
        DataInputStream entree = new DataInputStream(tls.getInputStream());
        DataOutputStream sortie = new DataOutputStream(tls.getOutputStream());
        tls.setSoTimeout(COMPARAISON);
        emission = new Thread(() -> ecrire(sortie), "Fangshift-Envoi");
        verifier();
        emission.start();
        if (entree.readUnsignedByte() != ACCORD) { fermer("invalid"); return; }
        if (!confirme.await(COMPARAISON, TimeUnit.MILLISECONDS)) { fermer("expired"); return; }
        verifier();
        comparaison = false;
        tls.setSoTimeout(20000);
        ouvert = true;
        evenement("open", "code:'" + code + "'", null);
        while (!ferme.get()) {
            int taille = entree.readUnsignedShort();
            if (taille < 1 || taille > MAX_TEXTE) { fermer("invalid"); return; }
            int cout = Math.max(192, taille);
            if (octetsEntrants.addAndGet(cout) > MAX_FILE) { fermer("slow"); return; }
            byte[] contenu = new byte[taille];
            entree.readFully(contenu);
            String texte = StandardCharsets.UTF_8.newDecoder().decode(ByteBuffer.wrap(contenu)).toString();
            evenement("message", "data:" + JSONObject.quote(texte), () -> octetsEntrants.addAndGet(-cout));
        }
    }

    @Override public void run() {
        try {
            if (!reseau.attendre()) { fermer("offline"); return; }
            SSLSocket canal;
            try (Identite identite = Identite.creer(() -> !ferme.get())) {
                verifier();
                canal = hote ? accueillir(identite) : rejoindre(identite);
            }
            try (SSLSocket session = canal) { echanger(session); }
        } catch (InterruptedException termine) {
            Thread.currentThread().interrupt();
        } catch (SocketTimeoutException expire) {
            fermer(ouvert ? "slow" : (hote || comparaison) ? "expired" : "missing");
        } catch (EOFException depart) {
            fermer("left");
        } catch (IOException erreur) {
            fermer(!hote && !comparaison && !ouvert ? "missing" : "offline");
        } catch (GeneralSecurityException | RuntimeException erreur) {
            fermer("offline");
        } finally {
            fermer("offline");
            // Ferme aussi un descripteur construit dans l'intervalle exact
            // entre la mise en veille et la sortie du constructeur Java.
            couper(attente);
            couper(prise);
        }
    }
}
