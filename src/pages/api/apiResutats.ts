import type {
  NextApiRequest,
  NextApiResponse,
} from "next";

import { db, auth } from "@/lib/firebaseAdmin";

// =====================================================
// TYPES
// =====================================================

interface Consultation {
  id: string;
  email?: string;
  username?: string;
  ficheNumero?: string;
  specialite?: string;
  statut?: string;
  grossesseId?: string;
  trimeestre?: string;
  dateEnregistrement?: string;
  [key: string]: unknown;
}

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

// Conversion de createdAt en Date
function convertirDate(value: unknown): Date | null {
  if (!value) return null;

  let date: Date;

  // Timestamp Firestore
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

// Ajouter un mois calendaire en conservant le jour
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

// Vérification du montant minimum
function montantValide(paiement: Paiement): boolean {
  const devise = String(paiement.Currency || "")
    .trim()
    .toUpperCase();

  const montant = Number(paiement.amount);

  if (!Number.isFinite(montant)) return false;

  if (devise === "CDF") {
    return montant >= 12000;
  }

  if (devise === "USD") {
    return montant >= 5;
  }

  return false;
}

// =====================================================
// API
// =====================================================

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<Consultation[] | ApiError>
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
        code: "UNAUTHENTICATED",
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
    // 3. VÉRIFICATION DU COMPTE UTILISATEUR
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
        error: "Données utilisateur introuvables.",
      });
    }

    const role = String(utilisateur.statut || "")
      .trim()
      .toLowerCase();

    if (role !== "patient") {
      return res.status(403).json({
        error: "Cette fonctionnalité est réservée aux patients.",
      });
    }

    // =================================================
    // 4. VÉRIFICATION DE L'ABONNEMENT
    // =================================================

    const paiementsSnapshot = await db
      .collection("paiements")
      .where("email", "==", email)
      .get();

    // Aucun paiement enregistré
    if (paiementsSnapshot.empty) {
      return res.status(403).json({
        error:
          "Pour voir vos consultations et les réponses des médecins, veuillez souscrire à un abonnement mensuel.",
        code: "NO_PAYMENT",
      });
    }

    const paiements: Paiement[] = paiementsSnapshot.docs
      .map((doc) => doc.data() as Paiement)
      .sort((a, b) => {
        const dateA = convertirDate(a.createdAt)?.getTime() || 0;
        const dateB = convertirDate(b.createdAt)?.getTime() || 0;

        return dateB - dateA;
      });

    // Paiements réussis uniquement
    const paiementsReussis = paiements.filter(
      (paiement) =>
        paiement.statusLabel === "Paiement réussi" &&
        montantValide(paiement) &&
        convertirDate(paiement.createdAt) !== null
    );

    // =================================================
    // 5. VÉRIFICATION DE LA VALIDITÉ DU MOIS
    // =================================================

    if (paiementsReussis.length > 0) {

      // Le paiement réussi le plus récent
      const dernierPaiement = paiementsReussis[0];

      const datePaiement = convertirDate(
        dernierPaiement.createdAt
      )!;

      const dateExpiration = ajouterUnMois(datePaiement);

      const maintenant = new Date();

      // Abonnement encore valide
      if (maintenant < dateExpiration) {

        // Le patient est autorisé à continuer
        // On passe à la récupération des consultations.

      } else {

        return res.status(403).json({
          error:
            "Veuillez recharger votre compte, vous avez déjà dépassé le délai d'un mois.",
          code: "EXPIRED",
        });

      }

    } else {

      // =================================================
      // 6. AUCUN PAIEMENT RÉUSSI ET VALIDE
      // =================================================

      const dernierPaiement = paiements[0];

      if (dernierPaiement.statusLabel === "En attente") {

        return res.status(403).json({
          error:
            "Votre paiement est en attente de validation. Veuillez réessayer après une heure.",
          code: "PENDING",
          transactionId: dernierPaiement.transactionId || "",
        });

      }

      return res.status(403).json({
        error: "Paiement échoué, veuillez essayer encore.",
        code: "FAILED",
        transactionId: dernierPaiement.transactionId || "",
      });

    }

    // =================================================
    // 7. RÉCUPÉRATION DES CONSULTATIONS
    // =================================================

    const snapshot = await db
      .collection("consultation")
      .where("email", "==", email)
      .get();

    // =================================================
    // 8. CONSTRUCTION DES DONNÉES
    // =================================================

    const consultations: Consultation[] = snapshot.docs.map(
      (doc) => {

        const data = doc.data();

        return {
          ...data,
          id: doc.id,
        } as Consultation;

      }
    );

    // =================================================
    // 9. TRI DES CONSULTATIONS
    // =================================================

    consultations.sort((a, b) => {

      const dateA = a.dateEnregistrement
        ? new Date(a.dateEnregistrement).getTime()
        : 0;

      const dateB = b.dateEnregistrement
        ? new Date(b.dateEnregistrement).getTime()
        : 0;

      return dateB - dateA;

    });

    // =================================================
    // 10. RÉSULTAT
    // =================================================

    return res.status(200).json(consultations);

  } catch (error: unknown) {

    console.error(
      "Erreur API apiResutats :",
      error
    );

    return res.status(500).json({
      error: "Erreur lors de la récupération des consultations.",
    });

  }
}