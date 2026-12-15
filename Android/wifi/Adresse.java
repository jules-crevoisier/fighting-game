package fr.fangshift.wifi;

import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.UnknownHostException;
import java.nio.ByteBuffer;
import java.util.Locale;

/** Encode uniquement une adresse locale du même réseau IPv4 privé.
 * Les quatre chiffres du salon déterminent le port, jamais une URL.
 * Si le masque n'est pas /24 ou plus strict, on transmet les 24 bits bas.
 */
final class Adresse {
    final InetAddress locale;
    final int prefixe;
    private final int origine, masque;

    private Adresse(InetAddress locale, int prefixe) {
        this.locale = locale;
        this.prefixe = prefixe;
        origine = bits(locale);
        masque = -1 << (32 - prefixe);
    }

    private static int bits(InetAddress a) {
        return ByteBuffer.wrap(a.getAddress()).getInt();
    }

    static Adresse verifier(InetAddress a, int prefixe) {
        if (!(a instanceof Inet4Address) || !a.isSiteLocalAddress() || prefixe > 30) return null;
        // Refuser aussi un masque trop large qui déborderait de la plage privée.
        int famille = bits(a) >>> 24;
        if (prefixe < (famille == 10 ? 8 : famille == 172 ? 12 : 16)) return null;
        Adresse valeur = new Adresse(a, prefixe);
        return valeur.hote(bits(a)) ? valeur : null;
    }

    private boolean hote(int ip) {
        int partie = ip & ~masque;
        return partie != 0 && partie != ~masque && (ip & masque) == (origine & masque);
    }

    boolean autorisee(InetAddress distante) {
        return distante instanceof Inet4Address && distante.isSiteLocalAddress() &&
            !locale.equals(distante) && hote(bits(distante));
    }

    String direct(String code) {
        return code + (prefixe >= 24
            ? String.format(Locale.ROOT, "%03d", origine & 255)
            : String.format(Locale.ROOT, "%08d", origine & 0x00ffffff));
    }

    static boolean valide(String saisie) {
        return saisie != null && (saisie.length() == 4 || saisie.length() == 7 || saisie.length() == 12) &&
            saisie.matches("[0-9]+");
    }

    InetAddress decoder(String saisie) {
        if (!valide(saisie) || saisie.length() != (prefixe >= 24 ? 7 : 12)) return null;
        int limite = prefixe >= 24 ? 255 : 0x00ffffff;
        int part = Integer.parseInt(saisie.substring(4));
        if (part > limite) return null;
        try {
            InetAddress cible = InetAddress.getByAddress(ByteBuffer.allocate(4)
                .putInt((origine & ~limite) | part).array());
            return autorisee(cible) ? cible : null;
        } catch (UnknownHostException erreur) { return null; }
    }

    static int port(String code) { return 42000 + Integer.parseInt(code); }
}
