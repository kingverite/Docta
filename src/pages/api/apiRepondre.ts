import type { NextApiRequest, NextApiResponse } from "next";
import { admin, db, auth } from "@/lib/firebaseAdmin";

interface HistoriqueReponse {
  date: string;
  reponse: string;
  ordonnance: string;
  medecinEmail: string;
  dateModification?: string;
  [key: string]: unknown;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (!["POST", "PUT"].includes(req.method || "")) {
    return res.status(405).json({
      error: "Méthode non autorisée.",
    });
  }

  try {
    // =====================================
    // 1. AUTHENTIFICATION FIREBASE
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
    // 2. VALIDATION DES DONNÉES
    // =====================================

    const {
      ficheNumero,
      reponse,
      ordonnance,
      index,
    } = req.body || {};

    if (
      typeof ficheNumero !== "string" ||
      typeof reponse !== "string" ||
      typeof ordonnance !== "string" ||
      !ficheNumero.trim() ||
      !reponse.trim() ||
      !ordonnance.trim()
    ) {
      return res.status(400).json({
        error: "Données manquantes ou invalides.",
      });
    }

    if (
      req.method === "PUT" &&
      (
        typeof index !== "number" ||
        !Number.isInteger(index) ||
        index < 0
      )
    ) {
      return res.status(400).json({
        error: "Index de réponse invalide.",
      });
    }

    const numeroRecherche = ficheNumero.trim();

    // =====================================
    // 3. VÉRIFICATION DU COMPTE MÉDECIN
    // =====================================

    const medecinRef = db
      .collection("utilisateurs")
      .doc(medecinEmail);

    const medecinSnap = await medecinRef.get();

    if (!medecinSnap.exists) {
      return res.status(403).json({
        error: "Compte utilisateur introuvable.",
      });
    }

    const medecin = medecinSnap.data();

    if (!medecin) {
      return res.status(403).json({
        error: "Informations utilisateur indisponibles.",
      });
    }

    const role = String(medecin.statut || "")
      .trim()
      .toLowerCase();

    if (role !== "medecin") {
      return res.status(403).json({
        error: "Seuls les médecins peuvent répondre aux consultations.",
      });
    }

    // =====================================
    // 4. VÉRIFICATION DU STATUT DU MÉDECIN
    // =====================================

    if (medecin.accountStatus !== "active") {
      if (medecin.accountStatus === "suspended") {
        return res.status(403).json({
          error: "Votre compte médecin a été suspendu par l'administrateur.",
        });
      }

      return res.status(403).json({
        error: "Votre compte médecin est en attente d'activation par l'administrateur.",
      });
    }

    // =====================================
    // 5. SPÉCIALITÉS DU MÉDECIN
    // =====================================

    const specialitesMedecin: string[] = Array.isArray(
      medecin.specialites
    )
      ? medecin.specialites
          .filter(
            (specialite: unknown): specialite is string =>
              typeof specialite === "string"
          )
          .map((specialite: string) =>
            specialite.trim().toLowerCase()
          )
          .filter(Boolean)
      : [];

    if (specialitesMedecin.length === 0) {
      return res.status(403).json({
        error: "Aucune spécialité médicale n'est associée à votre compte.",
      });
    }

    // =====================================
    // 6. RECHERCHE DE LA CONSULTATION
    // =====================================

    const ficheQuery = db
      .collection("consultation")
      .where("ficheNumero", "==", numeroRecherche)
      .limit(2);

    // =====================================
    // 7. TRANSACTION FIRESTORE
    // =====================================

    const resultat = await db.runTransaction(async (transaction) => {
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
      // 8. VÉRIFICATION DE LA SPÉCIALITÉ
      // =====================================

      const specialiteFiche = String(fiche.specialite || "")
        .trim()
        .toLowerCase();

      if (!specialitesMedecin.includes(specialiteFiche)) {
        throw new Error("SPECIALITE_NON_AUTORISEE");
      }

      // =====================================
      // 9. VÉRIFICATION DU RESPONSABLE
      // =====================================

      const responsableActuel = String(
        fiche.medecinResponsable || ""
      )
        .trim()
        .toLowerCase();

      // PUT : seul le médecin responsable
      // peut modifier une réponse.

      if (req.method === "PUT") {
        if (responsableActuel !== medecinEmail) {
          throw new Error("MODIFICATION_NON_AUTORISEE");
        }
      }

      // POST : une fiche attribuée à un autre
      // médecin ne peut pas être prise en charge.

      if (
        req.method === "POST" &&
        responsableActuel &&
        responsableActuel !== medecinEmail
      ) {
        throw new Error("FICHE_DEJA_ATTRIBUEE");
      }

      // =====================================
      // 10. RÉCUPÉRATION DE L'HISTORIQUE
      // =====================================

      const historique: HistoriqueReponse[] = Array.isArray(
        fiche.historique
      )
        ? [...fiche.historique]
        : [];

      const maintenant = new Date();

      // =====================================
      // 11. ENREGISTREMENT D'UNE NOUVELLE RÉPONSE
      // =====================================

      if (req.method === "POST") {
        historique.push({
          date: maintenant.toISOString(),
          reponse: reponse.trim(),
          ordonnance: ordonnance.trim(),
          medecinEmail,
        });
      }

      // =====================================
      // 12. MODIFICATION D'UNE RÉPONSE
      // =====================================

      if (req.method === "PUT") {
        if (index >= historique.length) {
          throw new Error("INDEX_INVALIDE");
        }

        const ancienneReponse = historique[index];

        if (
          !ancienneReponse ||
          typeof ancienneReponse.date !== "string"
        ) {
          throw new Error("DATE_INVALIDE");
        }

        // Vérification stricte du propriétaire
        // de la réponse.

        const auteurReponse = String(
          ancienneReponse.medecinEmail || ""
        )
          .trim()
          .toLowerCase();

        if (!auteurReponse || auteurReponse !== medecinEmail) {
          throw new Error("MODIFICATION_NON_AUTORISEE");
        }

        // Vérification de la date initiale

        const ancienneDate = new Date(ancienneReponse.date);

        if (isNaN(ancienneDate.getTime())) {
          throw new Error("DATE_INVALIDE");
        }

        const differenceHeures =
          (maintenant.getTime() - ancienneDate.getTime()) /
          (1000 * 60 * 60);

        if (differenceHeures < 0 || differenceHeures > 24) {
          throw new Error("DELAI_DEPASSE");
        }

        // Modifier la réponse sans changer
        // sa date initiale.

        historique[index] = {
          ...ancienneReponse,
          reponse: reponse.trim(),
          ordonnance: ordonnance.trim(),
          date: ancienneReponse.date,
          medecinEmail,
          dateModification: maintenant.toISOString(),
        };
      }

      // =====================================
      // 13. ENREGISTREMENT FIRESTORE
      // =====================================

      const updateData = {
        historique,
        medecinResponsable: medecinEmail,

        // Signaler au patient qu'une réponse est disponible
        statut: "OUI",

        // Enregistrer la date d'attribution
        // uniquement lors de la première attribution.

        ...(!fiche.dateAttribution
          ? {
              dateAttribution:
                admin.firestore.FieldValue.serverTimestamp(),
            }
          : {}),
      };

      transaction.update(ficheRef, updateData);

      return {
        historique,
        ficheNumero: fiche.ficheNumero,
        medecinResponsable: medecinEmail,
        specialite: specialiteFiche,
      };
    });

    // =====================================
    // 14. RÉPONSE API
    // =====================================

    return res.status(200).json({
      success: true,

      message:
        req.method === "POST"
          ? "Réponse enregistrée avec succès. Vous êtes désormais responsable de cette fiche."
          : "Réponse modifiée avec succès.",

      ...resultat,
    });

  } catch (error: unknown) {
    console.error("Erreur API apiRepondre :", error);

    const codeErreur =
      error instanceof Error ? error.message : "";

    const erreurs: Record<string, number> = {
      FICHE_INTROUVABLE: 404,
      FICHE_DUPLIQUEE: 409,
      SPECIALITE_NON_AUTORISEE: 403,
      FICHE_DEJA_ATTRIBUEE: 403,
      MODIFICATION_NON_AUTORISEE: 403,
      INDEX_INVALIDE: 400,
      DATE_INVALIDE: 400,
      DELAI_DEPASSE: 403,
    };

    const messages: Record<string, string> = {
      FICHE_INTROUVABLE:
        "Fiche médicale introuvable.",

      FICHE_DUPLIQUEE:
        "Plusieurs consultations possèdent ce numéro de fiche. Contactez l'administrateur.",

      SPECIALITE_NON_AUTORISEE:
        "Votre spécialité ne correspond pas à cette fiche.",

      FICHE_DEJA_ATTRIBUEE:
        "Cette fiche est déjà attribuée à un autre médecin.",

      MODIFICATION_NON_AUTORISEE:
        "Vous n'êtes pas autorisé à modifier cette réponse.",

      INDEX_INVALIDE:
        "Index de réponse invalide.",

      DATE_INVALIDE:
        "Date de réponse invalide.",

      DELAI_DEPASSE:
        "La modification est interdite après 24 heures.",
    };

    const statusCode = erreurs[codeErreur] || 500;

    return res.status(statusCode).json({
      error:
        messages[codeErreur] ||
        "Une erreur est survenue sur le serveur.",
    });
  }
}