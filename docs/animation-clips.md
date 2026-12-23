# Animation par clips capturés : règles portables (TS ou Godot)

Ces règles ne dépendent pas du moteur. Elles décrivent comment jouer des clips capturés
(bibliothèque Meshy, squelette humanoïde Mixamo) sur un combattant piloté par des images de combat à 60 Hz.

## Clips par action (ID d'action Meshy)
| Action du combat | Clip | Boucle |
|---|---|---|
| idle | 89 Combat Stance | oui |
| walk / back | 21 Walk Fight Forward / 20 Walk Fight Back | oui, cadence liée à la vitesse |
| dash | 21, vitesse ×1,8 | oui |
| backdash / parry | 156 Stand Dodge | |
| jump / fall | 466 Regular Jump (fall démarre à 55 %) | |
| guard, lowGuard, block, crouch | 138 Block1 | garde en boucle |
| jab, cross, hook, uppercut | 191, 192, 193, 194 (« from Guard ») | |
| kick, sweep, airKick | 206 Spartan Kick, 213 Leg Sweep, 422 Rising Flying Kick | |
| airPunch | 192 | |
| skill, super (provisoire) | 207 Roundhouse Kick | |
| throw | 421 Over Shoulder Throw | |
| hit, stun | 174 Face Punch Reaction, 171 Hit Reaction to Waist | |
| launch | 7 BeHit FlyUp | |
| down / ko | 187 Knock Down (down démarre à 60 %) | |
| rise | 344 Stand Up 1 | |
| win | 403 Victory Fist Pump | |

## Recalage sur les images du combat
- **Contact du clip.** C'est l'instant où une main ou un pied est le plus loin devant le bassin, mesuré une fois au chargement.
- **Le coup** a trois phases :
  - charge : `age ≤ from`, temps du clip = `contact · (age/from)^1.35`, soit un départ lent puis un fouetté ;
  - images actives : `from..to`, la pose est tenue, et le temps du clip n'avance que de 0,04 s ;
  - retour : `to..durée`, il va de `contact + 0,04` à la fin du clip, avec une courbe lissée (smoothstep).
- **Les réactions et le reste** sont étirés linéairement sur la durée de l'action (`f.duration`).
- **Le gel à l'impact** arrête l'horloge d'animation, donc la pose de contact reste figée.

## Raccords entre actions (« dead blending »)
- Au changement d'action, on garde la pose quittée et la vitesse angulaire de chaque os.
- Cette pose quittée continue sur sa lancée, freinée avec une demi-vie de 0,05 s, et on la fond vers le nouveau clip.
- Durées du fondu :
  - réactions, garde et parade : 0,06 s ;
  - coups : 0,09 s, en ease-out ;
  - déplacements : 0,16 s, en smoothstep.

## Pieds et sol
- **Mouvement de racine.** La position horizontale vient du combat. Seule la hauteur du bassin vient du clip.
- **Bassin recalé.** Sur les actions au sol, le bassin est descendu pour que le pied le plus bas soit à hauteur de cheville (0,085 m). Le recalage est lissé.
- **Cadence de marche.** Vitesse de lecture = `|vx| / foulée`, plafonnée à ×3.
  - Pour un clip sur place, foulée = `2 × balayage du pied / durée du clip`.
- **Pied d'appui.** Un pied bas (moins de 5 cm au-dessus de la cheville) et lent (moins de 1,5 m/s) est verrouillé dans le monde.
  - Une IK à deux os (cuisse, jambe), dans le plan du genou actuel, le maintient en place.
  - Le verrou est relâché quand le pied monte ou s'éloigne de plus de 30 cm. Poids d'IK : entrée en environ 1/30 s, sortie en environ 1/14 s.

## Orientation
Les clips Mixamo regardent vers +Z. Le combattant regarde vers +X, donc on applique une rotation de 90° autour de Y.
Le combattant tourné vers −X est obtenu en réfléchissant la racine.

Implémentation actuelle : `src/clip-player.ts`.
