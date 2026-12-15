package fr.fangshift.wifi;

import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import java.io.Closeable;
import java.io.DataInputStream;
import java.io.DataOutputStream;
import java.io.IOException;
import java.math.BigInteger;
import java.net.Socket;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyPairGenerator;
import java.security.KeyStore;
import java.security.MessageDigest;
import java.security.Principal;
import java.security.PrivateKey;
import java.security.SecureRandom;
import java.security.cert.CertificateException;
import java.security.cert.X509Certificate;
import java.security.interfaces.ECPublicKey;
import java.security.spec.ECGenParameterSpec;
import java.util.ArrayList;
import java.util.Date;
import java.util.Locale;
import java.util.function.BooleanSupplier;
import javax.net.ssl.KeyManager;
import javax.net.ssl.SSLContext;
import javax.net.ssl.SSLEngine;
import javax.net.ssl.SSLPeerUnverifiedException;
import javax.net.ssl.SSLSocket;
import javax.net.ssl.TrustManager;
import javax.net.ssl.X509ExtendedKeyManager;
import javax.net.ssl.X509TrustManager;
import javax.security.auth.x500.X500Principal;

/**
 * Une paire de clés Android par salon. Ce contexte TLS n'est jamais celui
 * de WebView ou du système. La signature vérifie la possession de la clé,
 * l'identité de l'autre joueur est confirmée visuellement sur les deux écrans.
 */
final class Identite extends X509ExtendedKeyManager implements Closeable {
    private static final String STOCKAGE = "AndroidKeyStore";
    private static final String ALIAS = "fr.fangshift.wifi.salon";
    private static final X500Principal SUJET = new X500Principal("CN=Fangshift-Wifi");
    private static final int MARQUE = 0x46535701; // FSW, transport version 1
    private static final Object VERROU = new Object();
    private static Identite titulaire;
    private final X509Certificate certificat;
    private final PrivateKey signature;
    private final KeyStore magasin;
    private final SSLContext tls;

    private Identite(KeyStore magasin, PrivateKey signature, X509Certificate certificat)
            throws GeneralSecurityException {
        this.magasin = magasin;
        this.signature = signature;
        this.certificat = certificat;
        tls = SSLContext.getInstance("TLS");
        tls.init(new KeyManager[]{this}, new TrustManager[]{new AutreTelephone()}, null);
    }

    static Identite creer(BooleanSupplier active) throws GeneralSecurityException, IOException {
        synchronized (VERROU) {
            if (!active.getAsBoolean()) throw new IOException("Session fermée");
            KeyStore magasin = KeyStore.getInstance(STOCKAGE);
            magasin.load(null);
            // Nettoie aussi l'unique clé temporaire d'une session arrêtée par Android.
            if (magasin.containsAlias(ALIAS)) magasin.deleteEntry(ALIAS);
            titulaire = null;
            long maintenant = System.currentTimeMillis();
            KeyPairGenerator generateur = KeyPairGenerator.getInstance(KeyProperties.KEY_ALGORITHM_EC, STOCKAGE);
            generateur.initialize(new KeyGenParameterSpec.Builder(ALIAS,
                    KeyProperties.PURPOSE_SIGN | KeyProperties.PURPOSE_VERIFY)
                .setAlgorithmParameterSpec(new ECGenParameterSpec("secp256r1"))
                .setDigests(KeyProperties.DIGEST_NONE, KeyProperties.DIGEST_SHA256,
                    KeyProperties.DIGEST_SHA384, KeyProperties.DIGEST_SHA512)
                .setCertificateSubject(SUJET)
                .setCertificateSerialNumber(new BigInteger(120, new SecureRandom()).add(BigInteger.ONE))
                .setCertificateNotBefore(new Date(maintenant - 86400000L))
                .setCertificateNotAfter(new Date(maintenant + 86400000L)).build());
            PrivateKey cle = generateur.generateKeyPair().getPrivate();
            X509Certificate cert = (X509Certificate)magasin.getCertificate(ALIAS);
            titulaire = new Identite(magasin, cle, cert);
            return titulaire;
        }
    }

    @Override public void close() {
        synchronized (VERROU) {
            if (titulaire != this) return;
            titulaire = null;
            try { magasin.deleteEntry(ALIAS); }
            catch (GeneralSecurityException | RuntimeException ignore) { }
        }
    }

    SSLSocket relier(Socket brute, boolean hote) throws IOException {
        brute.setTcpNoDelay(true);
        brute.setSoTimeout(4500);
        SSLSocket s = (SSLSocket)tls.getSocketFactory().createSocket(brute,
            brute.getInetAddress().getHostAddress(), brute.getPort(), true);
        s.setUseClientMode(!hote);
        if (hote) s.setNeedClientAuth(true);
        ArrayList<String> versions = new ArrayList<>();
        for (String version : s.getSupportedProtocols()) {
            if ("TLSv1.2".equals(version) || "TLSv1.3".equals(version)) versions.add(version);
        }
        s.setEnabledProtocols(versions.toArray(new String[0]));
        ArrayList<String> suites = new ArrayList<>();
        for (String suite : s.getSupportedCipherSuites()) {
            if ("TLS_ECDHE_ECDSA_WITH_AES_128_GCM_SHA256".equals(suite)
                    || "TLS_ECDHE_ECDSA_WITH_AES_256_GCM_SHA384".equals(suite)
                    || "TLS_AES_128_GCM_SHA256".equals(suite)
                    || "TLS_AES_256_GCM_SHA384".equals(suite)
                    || "TLS_CHACHA20_POLY1305_SHA256".equals(suite)) suites.add(suite);
        }
        s.setEnabledCipherSuites(suites.toArray(new String[0]));
        s.setSoTimeout(4500);
        s.startHandshake();
        return s;
    }

    String empreinte(SSLSocket s, boolean hote, String code) throws IOException, GeneralSecurityException {
        DataInputStream entree = new DataInputStream(s.getInputStream());
        DataOutputStream sortie = new DataOutputStream(s.getOutputStream());
        byte[] locale = certificat.getPublicKey().getEncoded();
        byte[] distante = s.getSession().getPeerCertificates()[0].getPublicKey().getEncoded();
        if (MessageDigest.isEqual(locale, distante)) throw new SSLPeerUnverifiedException("Boucle");
        int salon = Integer.parseInt(code);
        // Les deux aléas sont engagés avant révélation. Chaque confirmation
        // dépend des deux clés, des deux tirages et du salon, dans cet ordre.
        MessageDigest sha = MessageDigest.getInstance("SHA-256");
        byte[] alea = new byte[32], engagement = new byte[32], autre = new byte[32];
        new SecureRandom().nextBytes(alea);
        sortie.writeInt(MARQUE);
        sortie.writeShort(salon);
        sortie.writeBoolean(hote);
        sortie.write(sha.digest(alea));
        sortie.flush();
        if (entree.readInt() != MARQUE || entree.readUnsignedShort() != salon || entree.readBoolean() == hote)
            throw new SSLPeerUnverifiedException("Version de salon différente");
        entree.readFully(engagement);
        sortie.write(alea);
        sortie.flush();
        entree.readFully(autre);
        if (!MessageDigest.isEqual(sha.digest(autre), engagement))
            throw new SSLPeerUnverifiedException("Confirmation incohérente");
        sha.update(("Fangshift-WiFi-1:" + code).getBytes(StandardCharsets.US_ASCII));
        sha.update(hote ? locale : distante);
        sha.update(hote ? distante : locale);
        sha.update(hote ? alea : autre);
        sha.update(hote ? autre : alea);
        long brut = ByteBuffer.wrap(sha.digest()).getLong() & Long.MAX_VALUE;
        return String.format(Locale.ROOT, "%06d", brut % 1000000);
    }

    private static final class AutreTelephone implements X509TrustManager {
        @Override public X509Certificate[] getAcceptedIssuers() { return new X509Certificate[0]; }
        @Override public void checkClientTrusted(X509Certificate[] chaine, String type) throws CertificateException {
            verifier(chaine);
        }
        @Override public void checkServerTrusted(X509Certificate[] chaine, String type) throws CertificateException {
            verifier(chaine);
        }
        private void verifier(X509Certificate[] chaine) throws CertificateException {
            if (chaine == null || chaine.length != 1) throw new CertificateException("Identité absente");
            X509Certificate cert = chaine[0];
            if (!SUJET.equals(cert.getSubjectX500Principal()) || !SUJET.equals(cert.getIssuerX500Principal())
                    || !(cert.getPublicKey() instanceof ECPublicKey)
                    || ((ECPublicKey)cert.getPublicKey()).getParams().getCurve().getField().getFieldSize() != 256
                    || !"1.2.840.10045.4.3.2".equals(cert.getSigAlgOID()))
                throw new CertificateException("Identité incompatible");
            cert.checkValidity();
            try { cert.verify(cert.getPublicKey()); }
            catch (GeneralSecurityException erreur) { throw new CertificateException(erreur); }
        }
    }

    private String alias(String type) {
        return type != null && ("EC".equals(type) || type.startsWith("EC_")) ? ALIAS : null;
    }
    @Override public String[] getClientAliases(String type, Principal[] autorites) {
        return alias(type) == null ? null : new String[]{ALIAS};
    }
    @Override public String[] getServerAliases(String type, Principal[] autorites) {
        return getClientAliases(type, autorites);
    }
    @Override public String chooseClientAlias(String[] types, Principal[] autorites, Socket s) {
        for (String type : types) if (alias(type) != null) return ALIAS;
        return null;
    }
    @Override public String chooseServerAlias(String type, Principal[] autorites, Socket s) { return alias(type); }
    @Override public String chooseEngineClientAlias(String[] types, Principal[] autorites, SSLEngine e) {
        return chooseClientAlias(types, autorites, null);
    }
    @Override public String chooseEngineServerAlias(String type, Principal[] autorites, SSLEngine e) { return alias(type); }
    @Override public X509Certificate[] getCertificateChain(String nom) {
        return ALIAS.equals(nom) ? new X509Certificate[]{certificat} : null;
    }
    @Override public PrivateKey getPrivateKey(String nom) { return ALIAS.equals(nom) ? signature : null; }
}
