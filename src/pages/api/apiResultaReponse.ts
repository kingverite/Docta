import type { NextApiRequest, NextApiResponse } from "next";
import { db, auth } from "@/lib/firebaseAdmin";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  // =====================================
  // 1. MÉTHODE AUTORISÉE
  // =====================================

  if (req.method !== "PUT") {
    return res.status(405).json({
      error: "Seule la méthode PUT est autorisée.",
    });
  }

  try {
    // =====================================
    // 2. AUTHENTIFICATION FIREBASE
    // =====================================

    const authorization = req.headers.authorization;

    if (!authorization?.startsWith("Bearer ")) {
      return res.status(401).json({
        error: "Authentification nécessaire.",
      });
    }

    const token = authorization.substring(7);

    const decoded = await auth.verifyIdToken(token);

    const medecinEmail = decoded.email?.trim().toLowerCase();

    if (!medecinEmail) {
      return res.status(401).json({
        error: "Adresse e-mail introuvable.",
      });
    }

    // =====================================
    // 3. DONNÉES REÇUES
    // =====================================

    const {
      ficheNumero,
      reponse,
      ordonnance,
      index,
      commentaire,
    } = req.body;

    if (
      typeof ficheNumero !== "string" ||
      !ficheNumero.trim() ||
      typeof reponse !== "string" ||
      !reponse.trim() ||
      typeof ordonnance !== "string" ||
      typeof index !== "number" ||
      !Number.isInteger(index) ||
      index < 0
    ) {
      return res.status(400).json({
        error: "Données manquantes ou invalides.",
      });
    }

    // =====================================
    // 4. VÉRIFICATION DU COMPTE MÉDECIN
    // =====================================

    const medecinSnap = await db
      .collection("utilisateurs")
      .doc(medecinEmail)
      .get();

    if (!medecinSnap.exists) {
      return res.status(403).json({
        error: "Compte médecin introuvable.",
      });
    }

    const medecin = medecinSnap.data()!;

    const role = String(medecin.statut || "")
      .trim()
      .toLowerCase();

    if (role !== "medecin") {
      return res.status(403).json({
        error: "Seuls les médecins peuvent ajouter un suivi médical.",
      });
    }

    if (medecin.accountStatus !== "active") {
      return res.status(403).json({
        error: "Votre compte médecin n'est pas encore activé.",
      });
    }

    // =====================================
    // 5. SPÉCIALITÉS DU MÉDECIN
    // =====================================

    const specialitesMedecin: string[] = Array.isArray(
      medecin.specialites
    )
      ? medecin.specialites.map((s: unknown) =>
          String(s).trim().toLowerCase()
        )
      : [];

    if (specialitesMedecin.length === 0) {
      return res.status(403).json({
        error: "Aucune spécialité associée à votre compte.",
      });
    }

    // =====================================
    // 6. TRANSACTION FIRESTORE
    // =====================================

    const resultat = await db.runTransaction(async (transaction) => {

      const ficheQuery = db
        .collection("consultation")
        .where("ficheNumero", "==", ficheNumero.trim())
        .limit(2);

      const snapshot = await transaction.get(ficheQuery);

      if (snapshot.empty) {
        throw new Error("FICHE_INTROUVABLE");
      }

      if (snapshot.docs.length > 1) {
        throw new Error("FICHE_DUPLIQUEE");
      }

      const ficheDoc = snapshot.docs[0];

      const ficheRef = ficheDoc.ref;

      const fiche = ficheDoc.data();

      // =====================================
      // 7. VÉRIFICATION SPÉCIALITÉ
      // =====================================

      const specialiteFiche = String(fiche.specialite || "")
        .trim()
        .toLowerCase();

      if (!specialitesMedecin.includes(specialiteFiche)) {
        throw new Error("SPECIALITE_NON_AUTORISEE");
      }

      // =====================================
      // 8. VÉRIFICATION RESPONSABILITÉ
      // =====================================

      const responsable = String(
        fiche.medecinResponsable || ""
      )
        .trim()
        .toLowerCase();

      if (responsable !== medecinEmail) {
        throw new Error("RESPONSABLE_NON_AUTORISE");
      }

      // =====================================
      // 9. RÉCUPÉRATION DE L'HISTORIQUE
      // =====================================

      const historique = Array.isArray(fiche.historique)
        ? [...fiche.historique]
        : [];

      if (index >= historique.length) {
        throw new Error("INDEX_INVALIDE");
      }

      const cible = historique[index];

      if (!cible || typeof cible !== "object") {
        throw new Error("REPONSE_INTROUVABLE");
      }

      // =====================================
      // 10. VÉRIFICATION DE LA RÉPONSE
      // =====================================

      if (
        cible.medecinEmail &&
        String(cible.medecinEmail).toLowerCase() !== medecinEmail
      ) {
        throw new Error("REPONSE_NON_AUTORISEE");
      }

      // =====================================
      // 11. AJOUT DU SUIVI
      // =====================================

      const suivi = Array.isArray(cible.suivi)
        ? [...cible.suivi]
        : [];

      suivi.push({
        date: new Date().toISOString(),
        resultat1: reponse.trim(),
        resultat2: ordonnance.trim(),
        commentaire:
          typeof commentaire === "string"
            ? commentaire.trim()
            : "",
        medecinEmail,
      });

      // =====================================
      // 12. MISE À JOUR DE L'HISTORIQUE
      // =====================================

      historique[index] = {
        ...cible,
        suivi,
      };

      transaction.update(ficheRef, {
        historique,
      });

      return {
        ficheNumero: fiche.ficheNumero,
        historique,
        suiviAjoute: suivi[suivi.length - 1],
      };
    });

    // =====================================
    // 13. RÉPONSE
    // =====================================

    return res.status(200).json({
      success: true,
      message: "Suivi médical ajouté avec succès.",
      ...resultat,
    });

  } catch (error: any) {
    console.error(
      "Erreur API apiResultaReponse :",
      error
    );

    const erreurs: Record<string, number> = {
      FICHE_INTROUVABLE: 404,
      FICHE_DUPLIQUEE: 409,
      SPECIALITE_NON_AUTORISEE: 403,
      RESPONSABLE_NON_AUTORISE: 403,
      REPONSE_NON_AUTORISEE: 403,
      INDEX_INVALIDE: 400,
      REPONSE_INTROUVABLE: 404,
    };

    const messages: Record<string, string> = {
      FICHE_INTROUVABLE:
        "Fiche médicale introuvable.",

      FICHE_DUPLIQUEE:
        "Plusieurs fiches possèdent ce numéro.",

      SPECIALITE_NON_AUTORISEE:
        "Votre spécialité ne correspond pas à cette fiche.",

      RESPONSABLE_NON_AUTORISE:
        "Vous n'êtes pas le médecin responsable de cette fiche.",

      REPONSE_NON_AUTORISEE:
        "Vous n'êtes pas autorisé à modifier le suivi de cette réponse.",

      INDEX_INVALIDE:
        "Index de réponse invalide.",

      REPONSE_INTROUVABLE:
        "Réponse médicale introuvable.",
    };

    const statusCode = erreurs[error.message] || 500;

    return res.status(statusCode).json({
      error:
        messages[error.message] ||
        "Une erreur est survenue sur le serveur.",
    });
  }
}