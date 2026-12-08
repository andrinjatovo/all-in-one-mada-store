# Authentification Client et Vendeur

# Sécurité — problèmes sélectionnés

- [x] Bloquer l'usurpation du support et l'auto-approbation vendeur
- [x] Sécuriser le masquage des commandes et les compteurs produits
- [x] Vérifier les adresses et calculer la livraison au paiement, y compris le panier groupé
- [x] Coupons : attribution et pourcentage fondés sur les achats payés, livrés et confirmés ; interactions limitées à la personnalisation, coupons existants conservés
- [x] Coupons : 15 scénarios de sécurité annulés après exécution, 31 tests unitaires, essai Client connecté sur écran téléphone avec fausses consultations et actualisation ; appels depuis le catalogue et le profil, panier, paiements et absence de tâche planifiée vérifiés
- [x] 15 scénarios sécurité exécutés avec succès + privilège du paiement ancien vérifié ; 17 scénarios de paiement protégé vérifiés (plafond du scénario fixé temporairement à 30 %, plafond actuel 50 % conservé) ; 26 tests unitaires réussis ; données SQL annulées
- [x] Panier mobile connecté : requête réelle, refus de solde insuffisant et conservation de l'article ; aucune erreur navigateur ; adresse fictive supprimée ; contrôle de sécurité de base sans signalement ; 11 signalements sélectionnés marqués corrigés, coupon laissé actif

# Questions-réponses produit

- [x] Suggestions adaptées aux données produit et contexte conservé depuis la fiche
- [x] Réponses automatiques enregistrées, identifiées et visibles aux deux participants
- [x] 13 tests de réponses + 7 tests de non-régression ; Client temporaire : ouverture depuis produit, réponse réelle, message personnel et actualisation mobile/ordinateur ; Vendeur temporaire : lecture et réponse normale persistée ; accès visiteurs/écriture directe révoqués

# Mode public MADAO

- [x] Correction prioritaire : accueil extérieur sans catalogue ; catalogue conservé dans l'Espace Client
- [x] Retour à l'accueil d'accès après les deux boutons de déconnexion (compte Client temporaire)
- [x] Visiteur et entrée Client vérifiés mobile/ordinateur : aucun produit sur /, 24 produits sur /client ; deux déconnexions et actualisation vérifiées ; 11 tests réussis ; aucune modification des données
- [ ] Connexion par mot de passe des comptes Client et Vendeur existants : non testée, accès aux comptes non disponible ; formulaires vérifiés seulement


- [x] Afficher/masquer les mots de passe et confirmer le mot de passe à l'inscription
- [x] Formulaire de récupération et page publique de nouveau mot de passe ; demande réelle HTTP 200 avec adresse inexistante
- [x] Confirmation e-mail par lien sans connexion prématurée et reprise des versions juridiques après confirmation
- [x] 9 tests d'authentification + 7 tests de non-régression ; formulaires Client/Vendeur mobile/ordinateur
- [x] Compte Client temporaire connecté ; accès au changement refusé sans lien et avec faux jetons
- [ ] Codes e-mail : bloqué en attente d'un domaine d'envoi complet, possédé et vérifié (« MADAOshop » seul n'est pas un domaine complet)
- [ ] Connexion par mot de passe de comptes Client/Vendeur existants, réception/confirmation réelle, code valide/incorrect/expiré, renvoi et récupération complète : accès aux comptes et boîte e-mail de test non disponible
- [ ] Vérifier/configurer expiration OTP et limitation des tentatives côté service : réglages hébergés non exposés aux outils ; propriétaire via More → Users → Auth settings → Email

# Catalogue vendeur, IA et achats « Sur commande »

- [x] Auditer produits, commandes, wallets et fonctions de paiement existants
- [x] Base : disponibilité produit, infos sur commande, avance max admin, champs commande
- [x] Sécurité : création directe de commandes et modification des montants bloquées
- [x] Fonctions : avance à l'acceptation, approvisionnement, réception, libération unique, annulations, litige, arbitrage
- [x] IA : matière, type, sous-catégorie, mots-clés, unité, avertissements
- [x] Formulaire vendeur : disponibilité obligatoire, formulaire sur commande, stock par variante
- [x] Client : badges, délais et répartition du paiement (fiche produit, panier, commandes)
- [x] Admin : avance maximale + onglet Litiges
- [x] Tests : calcul de l'avance (7) + 17 scénarios base de données
- [ ] Essai à l'écran avec de vrais comptes vendeur/client (bloqué : pas d'accès de test autorisé)

# Identité MADAO

- [x] Remplacer les textes de marque et le nom de l’application, sans changer les fonctionnalités
- [x] Intégrer les logos horizontal et carré, favicon et icônes mobiles
- [x] Vérifier les textes MADAO sur mobile et ordinateur (accueil, connexions et documents légaux)

- [x] Vérifier le rendu et le chargement des nouveaux logos sur mobile et ordinateur (logos, favicon, manifest et icônes chargés sans erreur)

# Lien produit partagé et mode invité
- [x] Lien produit ouvert directement sans compte ; accueil Client, fiches, variantes et boutiques consultables en invité
- [x] Connexion demandée seulement à l'achat/message/réaction ; sélection reprise après connexion
- [x] Vérifié sur écran téléphone en visiteur (9 contrôles) et avec un Client temporaire (reprise) ; accueil extérieur toujours sans produit
