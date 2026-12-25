import type { NextApiRequest, NextApiResponse } from "next";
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

// =====================================================
// FONCTIONS UTILITAIRES
// =====================================================

function normaliser(value: unknown): string {
  return typeof value === "string"
    ? value.trim().toLowerCase()
    : "";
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

// Ajouter un mois calendaire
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

// Vérification du montant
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
        "Pour consulter vos réponses médicales, veuillez souscrire à un abonnement mensuel.",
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

    const dateExpiration = ajouterUnMois(datePaiement);

    if (new Date() < dateExpiration) {
      return {
        autorise: true,
      };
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
// API HISTORIQUE
// =====================================================

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "GET") {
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

    const email = normaliser(decoded.email);

    if (!email) {
      return res.status(401).json({
        error: "Adresse e-mail introuvable.",
      });
    }

    // =====================================
    // 2. VALIDATION DU NUMÉRO DE FICHE
    // =====================================

    const { ficheNumero } = req.query;

    if (
      typeof ficheNumero !== "string" ||
      !ficheNumero.trim()
    ) {
      return res.status(400).json({
        error: "Numéro de fiche invalide.",
      });
    }

    const numeroRecherche = ficheNumero.trim();

    // =====================================
    // 3. VÉRIFICATION DU COMPTE UTILISATEUR
    // =====================================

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
      return res.status(403).json({
        error: "Informations utilisateur indisponibles.",
      });
    }

    const role = normaliser(utilisateur.statut);

    if (!["admin", "medecin", "patient"].includes(role)) {
      return res.status(403).json({
        error: "Vous n'avez pas les droits nécessaires.",
      });
    }

    // =====================================
    // 4. VÉRIFICATION ABONNEMENT PATIENT
    // =====================================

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

    // =====================================
    // 5. VÉRIFICATION DU MÉDECIN
    // =====================================

    let specialitesMedecin: string[] = [];

    if (role === "medecin") {
      if (utilisateur.accountStatus !== "active") {
        if (utilisateur.accountStatus === "suspended") {
          return res.status(403).json({
            error:
              "Votre compte médecin a été suspendu par l'administrateur.",
          });
        }

        return res.status(403).json({
          error:
            "Votre compte médecin est en attente d'activation par l'administrateur.",
        });
      }

      specialitesMedecin = Array.isArray(utilisateur.specialites)
        ? utilisateur.specialites
            .filter(
              (specialite: unknown): specialite is string =>
                typeof specialite === "string"
            )
            .map((specialite: string) => normaliser(specialite))
            .filter(Boolean)
        : [];

      if (specialitesMedecin.length === 0) {
        return res.status(403).json({
          error: "Aucune spécialité associée à votre compte.",
        });
      }
    }

    // =====================================
    // 6. RECHERCHE DE LA FICHE
    // =====================================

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

    const fiche = snapshot.docs[0].data();

    // =====================================
    // 7. ADMINISTRATEUR
    // =====================================

    if (role === "admin") {
      const historique = Array.isArray(fiche.historique)
        ? fiche.historique
        : [];

      return res.status(200).json(historique);
    }

    // =====================================
    // 8. PATIENT
    // =====================================

    if (role === "patient") {
      const emailPatient = normaliser(fiche.email);

      if (emailPatient !== email) {
        return res.status(403).json({
          error:
            "Vous n'êtes pas autorisé à consulter cette fiche.",
        });
      }

      const historique = Array.isArray(fiche.historique)
        ? fiche.historique
        : [];

      return res.status(200).json(historique);
    }

    // =====================================
    // 9. MÉDECIN : IDENTIFICATION DU PATIENT
    // =====================================

    const emailPatient = normaliser(fiche.email);

    if (!emailPatient) {
      return res.status(403).json({
        error: "Impossible d'identifier le patient de cette fiche.",
      });
    }

    // =====================================
    // 10. MÉDECIN : VÉRIFIER QUE LE PATIENT
    // POSSÈDE AU MOINS UNE FICHE DANS
    // UNE SPÉCIALITÉ DU MÉDECIN
    // =====================================

    const fichesPatientSnap = await db
      .collection("consultation")
      .where("email", "==", emailPatient)
      .get();

    const patientAutorise = fichesPatientSnap.docs.some((document) => {
      const consultation = document.data();

      const specialite = normaliser(consultation.specialite);

      return specialitesMedecin.includes(specialite);
    });

    if (!patientAutorise) {
      return res.status(403).json({
        error:
          "Ce patient ne possède aucune consultation dans vos spécialités.",
      });
    }

    // =====================================
    // 11. RETOUR DE L'HISTORIQUE
    // =====================================
    //
    // Le médecin peut maintenant consulter
    // l'historique de toutes les spécialités
    // de ce patient.
    //
    // Aucune vérification de medecinResponsable
    // n'est effectuée ici, car cette API est
    // uniquement destinée à la lecture.
    //
    // Les droits de réponse et de modification
    // restent protégés dans apiRepondre.

    const historique = Array.isArray(fiche.historique)
      ? fiche.historique
      : [];

    return res.status(200).json(historique);

  } catch (error) {
    console.error("Erreur API apiHistorique :", error);

    return res.status(500).json({
      error:
        "Une erreur est survenue lors de la récupération de l'historique.",
    });
  }
}