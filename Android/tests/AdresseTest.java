package fr.fangshift.wifi;

import java.net.InetAddress;
import java.nio.ByteBuffer;

/** Contrôle purement local. Tous les nombres sont des octets en mémoire,
 * aucun nom n'est résolu et aucun paquet n'est envoyé.
 */
public final class AdresseTest {
    private static int controles;
    private static void verifier(boolean ok) {
        if (!ok) throw new AssertionError("Échec du contrôle " + controles);
        controles++;
    }
    private static InetAddress ip(int nombre) throws Exception {
        return InetAddress.getByAddress(ByteBuffer.allocate(4).putInt(nombre).array());
    }
    public static void main(String[] args) throws Exception {
        for (int[] cas : new int[][]{{0x0a1234d2,8},{0xac1406a0,12},{0xc0a80680,16}}) {
            for (int masque=cas[1]; masque<=30; masque++) {
                int reseau=cas[0]&(-1<<(32-masque));
                int fin=reseau+(1<<(32-masque))-1;
                Adresse a=Adresse.verifier(ip(reseau+1),masque), b=Adresse.verifier(ip(fin-1),masque);
                verifier(!a.autorisee(ip(reseau)) && !a.autorisee(ip(fin)));
                verifier(!a.autorisee(ip(fin+1)) && !a.autorisee(ip(reseau-1)));
                verifier(!a.autorisee(a.locale) && a.autorisee(b.locale));
                verifier(!a.autorisee(null));
                verifier(a.decoder(b.direct("0000")).equals(b.locale));
                verifier(b.decoder(a.direct("9999")).equals(a.locale));
                verifier(a.direct("1024").length()==(masque>=24?7:12));
                verifier(a.decoder(a.direct("1234"))==null);
                verifier(Adresse.verifier(ip(reseau),masque)==null && Adresse.verifier(ip(fin),masque)==null);
                verifier(a.decoder("0123999")==null && a.decoder("012399999999")==null);
            }
            verifier(Adresse.verifier(ip(cas[0]),cas[1]-1)==null);
        }
        for (int nombre : new int[]{0x7f000001,0xc0000201,0xa9fe0101,0x64400001,0xe00000fb,0x01010101})
            verifier(Adresse.verifier(ip(nombre),24)==null);
        verifier(Adresse.verifier(InetAddress.getByAddress(new byte[16]),64)==null);
        for (String code : new String[]{null,"","012","000 00","12345","123456","12345678","0000000000000","１２３４","12\n3"})
            verifier(!Adresse.valide(code));
        for (String code : new String[]{"0000","9999","1234124","567801234567"}) verifier(Adresse.valide(code));
        verifier(Adresse.port("0000")==42000 && Adresse.port("9999")==51999);
        System.out.println(controles+" contrôles d'adressage réussis");
    }
}
