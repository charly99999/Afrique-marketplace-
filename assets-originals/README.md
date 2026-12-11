# Logo — originaux et retour arrière après Noël

- `logo-original.jpg` : logo éléphant doré d'origine (1024×1024).
- `pwa-*.png`, `apple-touch-icon.png` : icônes d'origine (sans chapeau).

Depuis la v3.2.0 (décembre 2026), les icônes de `public/` portent le chapeau
de Père Noël, et le logo affiché dans l'app bascule automatiquement selon le
mois (`src/lib/logo.ts` : décembre = Noël, sinon normal — rien à faire en
janvier pour l'app).

Pour remettre les icônes normales après les fêtes, au choix :
1. recopier les PNG de ce dossier dans `public/`, ou
2. relancer `python3 scripts/generate-christmas-logo.py` après avoir retiré
   l'appel `draw_hat` (régénère tout depuis l'original).
Puis redéployer : le service worker mettra les icônes à jour tout seul
(penser à bumper la version du cache dans `public/sw.js`).
