package fr.fangshift.game;

import java.util.Base64;
import java.util.zip.CRC32;
import java.util.zip.DataFormatException;
import java.util.zip.Inflater;

/** Accepte les PNG RVB et RVBA non entrelacés issus du canevas du Studio. */
final class Portrait {
    private static final String DEBUT = "data:image/png;base64,";
    private static final int OCTETS = 12 * 1024 * 1024;
    private static final int BASE64 = OCTETS / 3 * 4;
    final String nom;
    final byte[] png;

    private Portrait(String nom, byte[] png) {
        this.nom = nom;
        this.png = png;
    }

    static boolean admissible(String nom, String url) {
        return nom != null && nom.length() <= 84 && nom.matches("[A-Za-z0-9][A-Za-z0-9 _-]{0,79}\\.png")
            && url != null && url.startsWith(DEBUT) && url.length() <= DEBUT.length() + BASE64
            && url.length() >= DEBUT.length() + 80 && (url.length() - DEBUT.length()) % 4 == 0;
    }

    static Portrait lire(String nom, String url) throws DataFormatException {
        verifier(admissible(nom, url));
        // Éviter la double copie de la chaîne entière pendant la conversion.
        int n = (url.length() - DEBUT.length()) / 4 * 3;
        n -= url.endsWith("==") ? 2 : url.endsWith("=") ? 1 : 0;
        byte[] image = new byte[n];
        Base64.Decoder decodeur = Base64.getDecoder();
        for (int i = DEBUT.length(), p = 0; i < url.length(); i += 32768) {
            int fin = Math.min(url.length(), i + 32768);
            byte[] bloc = decodeur.decode(url.substring(i, fin));
            verifier(p + bloc.length <= n);
            verifier(fin == url.length() ? p + bloc.length == n : bloc.length == 24576);
            System.arraycopy(bloc, 0, image, p, bloc.length);
            p += bloc.length;
        }
        controler(image);
        return new Portrait(nom, image);
    }

    private static void verifier(boolean condition) {
        if (!condition) throw new IllegalArgumentException("Format de portrait invalide");
    }

    private static int entier(byte[] a, int i) {
        return (a[i] & 255) << 24 | (a[i+1] & 255) << 16 | (a[i+2] & 255) << 8 | (a[i+3] & 255);
    }

    // Contrôle par petits blocs sans créer un second bitmap pleine résolution.
    private static void controler(byte[] a) throws DataFormatException {
        verifier(entier(a, 0) == 0x89504E47 && entier(a, 4) == 0x0D0A1A0A);
        int ligne = 0, attendu = 0, lu = 0;
        CRC32 crc = new CRC32();
        Inflater z = new Inflater();
        byte[] pixels = new byte[16384];
        try {
            for (int i = 8; i <= a.length - 12;) {
                int n = entier(a, i), type = entier(a, i+4), p = i+8;
                verifier(n >= 0 && n <= a.length-i-12);
                crc.reset();
                crc.update(a, i+4, n+4);
                verifier((int)crc.getValue() == entier(a, p+n));
                if (i == 8) {
                    verifier(type == 0x49484452 && n == 13); // IHDR
                    int w = entier(a, p), h = entier(a, p+4), mode = a[p+9];
                    verifier(w > 0 && h > 0 && w <= 4096 && h <= 4096 && w*h <= 9000000);
                    verifier(a[p+8] == 8 && (mode == 2 || mode == 6));
                    verifier(a[p+10] == 0 && a[p+11] == 0 && a[p+12] == 0);
                    ligne = 1 + w * (mode == 6 ? 4 : 3);
                    attendu = ligne * h;
                } else if (type == 0x49444154) { // IDAT
                    verifier(!z.finished() || n == 0);
                    z.setInput(a, p, n);
                    while (!z.finished() && !z.needsInput()) {
                        int k = z.inflate(pixels);
                        verifier(k > 0 || z.finished() || z.needsInput());
                        verifier(lu + k <= attendu && !z.needsDictionary());
                        for (int j = (ligne - lu % ligne) % ligne; j < k; j += ligne) {
                            verifier((pixels[j] & 255) <= 4);
                        }
                        lu += k;
                    }
                    verifier(z.getRemaining() == 0);
                } else if (type == 0x49454E44) { // IEND
                    verifier(n == 0 && p+4 == a.length && z.finished() && lu == attendu);
                    return;
                } else {
                    // Métadonnées de couleur et de résolution du moteur graphique.
                    verifier(type == 0x73524742 || type == 0x70485973 || type == 0x6348524D
                        || type == 0x67414D41 || type == 0x69434350 || type == 0x73424954);
                }
                i = p + n + 4;
            }
            throw new IllegalArgumentException("Fin du portrait manquante");
        } finally {
            z.end();
        }
    }
}
