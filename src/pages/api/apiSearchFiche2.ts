import type {
  NextApiRequest,
  NextApiResponse,
} from "next";

import { db, auth } from "@/lib/firebaseAdmin";

// =====================================================
// TYPES
// =====================================================

interface Paiement {
  email?: string;
  Currency?: string;
  amount?: number;
  statusLabel?: string;
  createdAt?: unknown;
  transactionId?: string;
}

interface ApiError {
  error: string;
  code?: string;
  transactionId?: string;
}

// =====================================================
// FONCTIONS ABONNEMENT
// =====================================================

function convertirDate(value: unknown): Date | null {
  if (!value) return null;

  let date: Date;

  if (
    typeof value === "object" &&
    value !== null &&
    "toDate" in value &&
    typeof (value as { toDate?: unknown }).toDate === "function"
  ) {
    date = (value as { toDate: () => Date }).toDate();
  } else if (value instanceof Date) {
    date = value;
  } else if (
    typeof value === "string" ||
    typeof value === "number"
  ) {
    date = new Date(value);
  } else {
    return null;
  }

  return Number.isNaN(date.getTime()) ? null : date;
}

function ajouterUnMois(date: Date): Date {
  const resultat = new Date(date.getTime());
  const jourOriginal = resultat.getUTCDate();

  resultat.setUTCDate(1);
  resultat.setUTCMonth(resultat.getUTCMonth() + 1);

  const dernierJour = new Date(
    Date.UTC(
      resultat.getUTCFullYear(),
      resultat.getUTCMonth() + 1,
      0
    )
  ).getUTCDate();

  resultat.setUTCDate(
    Math.min(jourOriginal, dernierJour)
  );

  return resultat;
}

function montantValide(paiement: Paiement): boolean {
  const devise = String(paiement.Currency || "")
    .trim()
    .toUpperCase();

  const montant = Number(paiement.amount);

  if (!Number.isFinite(montant)) return false;

  if (devise === "CDF") return montant >= 12000;

  if (devise === "USD") return montant >= 5;

  return false;
}

// =====================================================
// VÉRIFICATION ABONNEMENT PATIENT
// =====================================================

async function verifierAbonnement(email: string): Promise<{
  autorise: boolean;
  code?: string;
  message?: string;
  transactionId?: string;
}> {

  const snapshot = await db
    .collection("paiements")
    .where("email", "==", email)
    .get();

  if (snapshot.empty) {
    return {
      autorise: false,
      code: "NO_PAYMENT",
      message:
        "Pour accéder à vos fiches médicales, veuillez souscrire à un abonnement mensuel.",
    };
  }

  const paiements: Paiement[] = snapshot.docs
    .map((doc) => doc.data() as Paiement)
    .sort((a, b) => {
      const dateA = convertirDate(a.createdAt)?.getTime() || 0;
      const dateB = convertirDate(b.createdAt)?.getTime() || 0;

      return dateB - dateA;
    });

  const paiementsReussis = paiements.filter(
    (paiement) =>
      paiement.statusLabel === "Paiement réussi" &&
      montantValide(paiement) &&
      convertirDate(paiement.createdAt) !== null
  );

  if (paiementsReussis.length > 0) {
    const dernierPaiement = paiementsReussis[0];

    const datePaiement = convertirDate(
      dernierPaiement.createdAt
    )!;

    const expiration = ajouterUnMois(datePaiement);

    if (new Date() < expiration) {
      return { autorise: true };
    }

    return {
      autorise: false,
      code: "EXPIRED",
      message:
        "Veuillez recharger votre compte, vous avez déjà dépassé le délai d'un mois.",
    };
  }

  const dernierPaiement = paiements[0];

  if (dernierPaiement.statusLabel === "En attente") {
    return {
      autorise: false,
      code: "PENDING",
      message:
        "Votre paiement est en attente de validation. Veuillez réessayer après une heure.",
      transactionId: dernierPaiement.transactionId || "",
    };
  }

  return {
    autorise: false,
    code: "FAILED",
    message: "Paiement échoué, veuillez essayer encore.",
    transactionId: dernierPaiement.transactionId || "",
  };
}

// =====================================================
// API SEARCH FICHE
// =====================================================

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {

  // ===================================================
  // 1. MÉTHODE AUTORISÉE
  // ===================================================

  if (req.method !== "GET") {
    return res.status(405).json({
      error: "Méthode non autorisée.",
    });
  }

  try {

    // =================================================
    // 2. AUTHENTIFICATION FIREBASE
    // =================================================

    const authorization = req.headers.authorization;

    if (!authorization?.startsWith("Bearer ")) {
      return res.status(401).json({
        error: "Authentification nécessaire.",
      });
    }

    const token = authorization.substring(7);

    const decoded = await auth.verifyIdToken(token);

    const email = decoded.email
      ?.trim()
      .toLowerCase();

    if (!email) {
      return res.status(401).json({
        error: "Adresse e-mail introuvable.",
      });
    }

    // =================================================
    // 3. VÉRIFICATION DU NUMÉRO DE FICHE
    // =================================================

    const ficheNumero = req.query.ficheNumero;

    if (
      typeof ficheNumero !== "string" ||
      !ficheNumero.trim()
    ) {
      return res.status(400).json({
        error: "Numéro de fiche manquant ou invalide.",
      });
    }

    const numeroRecherche = ficheNumero.trim();

    // =================================================
    // 4. VÉRIFICATION UTILISATEUR
    // =================================================

    const utilisateurSnap = await db
      .collection("utilisateurs")
      .doc(email)
      .get();

    if (!utilisateurSnap.exists) {
      return res.status(403).json({
        error: "Compte utilisateur introuvable.",
      });
    }

    const utilisateur = utilisateurSnap.data();

    if (!utilisateur) {
      return res.status(404).json({
        error: "Informations utilisateur indisponibles.",
      });
    }

    const role = String(utilisateur.statut || "")
      .trim()
      .toLowerCase();

    if (!["admin", "medecin", "patient"].includes(role)) {
      return res.status(403).json({
        error: "Rôle utilisateur non autorisé.",
      });
    }

    // =================================================
    // 5. VÉRIFICATION ABONNEMENT PATIENT
    // =================================================

    if (role === "patient") {

      const abonnement = await verifierAbonnement(email);

      if (!abonnement.autorise) {
        return res.status(403).json({
          error: abonnement.message,
          code: abonnement.code,
          transactionId: abonnement.transactionId,
        });
      }
    }

    // =================================================
    // 6. VÉRIFICATION DU MÉDECIN
    // =================================================

    let specialitesMedecin: string[] = [];

    if (role === "medecin") {

      if (utilisateur.accountStatus !== "active") {

        if (utilisateur.accountStatus === "suspended") {
          return res.status(403).json({
            error: "Votre compte médecin a été suspendu par l'administrateur.",
          });
        }

        return res.status(403).json({
          error: "Votre compte médecin n'est pas encore activé.",
        });
      }

      specialitesMedecin = Array.isArray(utilisateur.specialites)
        ? utilisateur.specialites.map((specialite: unknown) =>
            String(specialite).trim().toLowerCase()
          )
        : [];

      if (specialitesMedecin.length === 0) {
        return res.status(403).json({
          error: "Aucune spécialité associée à votre compte.",
        });
      }
    }

    // =================================================
    // 7. RECHERCHE DE LA FICHE DANS FIRESTORE
    // =================================================

    const snapshot = await db
      .collection("consultation")
      .where("ficheNumero", "==", numeroRecherche)
      .limit(2)
      .get();

    if (snapshot.empty) {
      return res.status(404).json({
        error: "Fiche médicale introuvable.",
      });
    }

    if (snapshot.docs.length > 1) {
      return res.status(409).json({
        error: "Plusieurs fiches possèdent ce numéro.",
      });
    }

    const doc = snapshot.docs[0];
    const fiche = doc.data();

    // =================================================
    // 8. AUTORISATION ADMINISTRATEUR
    // =================================================

    if (role === "admin") {
      return res.status(200).json([
        {
          ...fiche,
          id: doc.id,
        },
      ]);
    }

    // =================================================
    // 9. AUTORISATION PATIENT
    // =================================================

    if (role === "patient") {

      const emailPatient = String(fiche.email || "")
        .trim()
        .toLowerCase();

      if (emailPatient !== email) {
        return res.status(403).json({
          error: "Vous n'êtes pas autorisé à consulter cette fiche.",
        });
      }

      return res.status(200).json([
        {
          ...fiche,
          id: doc.id,
        },
      ]);
    }

    // =================================================
    // 10. AUTORISATION MÉDECIN : SPÉCIALITÉ
    // =================================================

    const specialiteFiche = String(fiche.specialite || "")
      .trim()
      .toLowerCase();

    if (!specialitesMedecin.includes(specialiteFiche)) {
      return res.status(403).json({
        error: "Cette fiche ne correspond pas à vos spécialités.",
      });
    }

    // =================================================
    // 11. AUTORISATION MÉDECIN : RESPONSABILITÉ
    // =================================================

    const responsable = String(
      fiche.medecinResponsable || ""
    )
      .trim()
      .toLowerCase();

    if (
      responsable &&
      responsable !== email
    ) {
      return res.status(403).json({
        error: "Cette fiche est attribuée à un autre médecin.",
      });
    }

    // =================================================
    // 12. RÉSULTAT MÉDECIN
    // =================================================

    return res.status(200).json([
      {
        ...fiche,
        id: doc.id,
      },
    ]);

  } catch (error: unknown) {

    console.error(
      "Erreur API apiSearchFiche2 :",
      error
    );

    return res.status(500).json({
      error: "Erreur lors de la récupération des données.",
    });

  }
}