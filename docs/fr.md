# AcuRite

Retrouvez dans Gladys les stations météo et capteurs AcuRite (Atlas, 5-en-1, Iris, capteurs intérieurs, détecteur de foudre…) de votre compte **My AcuRite**.

## Prérequis

- Un hub AcuRite connecté à Internet (**AcuRite Access** ou **smartHUB**) qui envoie les relevés de vos capteurs à My AcuRite.
- Votre compte [My AcuRite](https://www.myacurite.com) (e-mail et mot de passe).

AcuRite ne propose pas d'accès local à ses hubs : l'intégration lit le même service cloud que le tableau de bord My AcuRite. Une connexion Internet est donc nécessaire.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **AcuRite** et cliquez sur **Installer**.
3. Attendez que le conteneur démarre : l'intégration apparaît dans la liste.

## Configuration

Dans l'onglet **Configuration** de l'intégration :

| Champ                          | Rôle                                                                                                                                          |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| E-mail, Mot de passe           | Les identifiants de votre compte My AcuRite.                                                                                                  |
| Unités                         | Métrique (°C, km/h, mm, km) ou impérial (°F, mph, in, mi), quel que soit l'affichage choisi dans My AcuRite. La pression est toujours en hPa. |
| Intervalle de rafraîchissement | Fréquence de lecture de My AcuRite, en secondes (300 par défaut). Les hubs envoient leurs relevés environ toutes les cinq minutes.            |
| Hors ligne après               | Nombre de minutes sans relevé après lequel un capteur est considéré hors ligne (120 par défaut).                                              |

Enregistrez, puis cliquez sur **Tester la connexion** : le message indique le nombre de hubs et de capteurs trouvés. En cas d'erreur (mot de passe refusé, service injoignable), l'état de la connexion l'explique en haut de l'écran. Un mot de passe refusé n'est pas réessayé automatiquement : corrigez-le et enregistrez.

## Appareils

Chaque appareil de vos hubs devient un appareil Gladys, à ajouter depuis l'onglet **Découverte**. Selon le modèle, il propose :

- température, humidité, point de rosée, température ressentie, indice de chaleur, refroidissement éolien ;
- pression atmosphérique (hPa) ;
- vitesse du vent, vitesse moyenne, rafales, direction du vent (degrés) ;
- pluie, indice UV, luminosité (lux) ;
- distance du dernier impact de foudre ;
- pile faible et force du signal.

Toutes les valeurs sont en lecture seule et historisées. Le badge de transport affiche **Cloud**, ou **Injoignable** quand My AcuRite ne répond pas ou que le capteur n'envoie plus rien.

## Scènes et tableaux de bord

**Déclencheurs**

- **Foudre détectée** : un détecteur de foudre a compté de nouveaux impacts depuis le rafraîchissement précédent. Filtre : le capteur. Variables : nombre de nouveaux impacts, distance du dernier impact et son unité, nom du capteur.
- **Capteur en ligne ou hors ligne** : un capteur a cessé d'envoyer ses relevés (selon le délai « Hors ligne après »), ou les envoie de nouveau. Filtres : le capteur, le nouvel état. Variables : nouvel état, nom du capteur, date du dernier relevé.

**Actions**

- **Rafraîchir les capteurs AcuRite** : lit My AcuRite tout de suite. Sorties : nombre de capteurs lus, nombre de capteurs hors ligne.
- **Obtenir les relevés AcuRite** : derniers relevés d'un capteur. Sorties : un résumé d'une ligne (par exemple « 20 °C · 54 % · SW 16.1 km/h · 1013.2 hPa · 3 mm »), température, humidité, vitesse du vent, pluie, pression, en ligne, pile faible, dernier relevé. Pratique pour envoyer la météo du jardin dans un message.

**Widget « Station AcuRite »**

Ajoutez-le à un tableau de bord et choisissez un capteur (le premier du compte sinon) : nom, cinq valeurs principales, état de connexion, pile, direction du vent, heure du dernier relevé, hub, et un bouton **Actualiser**.

## Bon à savoir

- AcuRite ne publie pas d'API officielle : l'intégration utilise celle du tableau de bord My AcuRite. Si AcuRite la modifie, une mise à jour de l'intégration peut être nécessaire.
- Le compteur de foudre d'AcuRite repart de zéro chaque jour : l'intégration n'en tient compte que pour les nouveaux impacts.

## Aide

Une question ou un problème ? Posez-la sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/prohand/gladys-acurite/issues).
