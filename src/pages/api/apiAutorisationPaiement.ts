import type { NextApiRequest, NextApiResponse } from "next";
import { auth, db } from "@/lib/firebaseAdmin";
import { Timestamp } from "firebase-admin/firestore";

type PaymentStatus =
  | "AUTHORIZED"
  | "PENDING"
  | "FAILED"
  | "EXPIRED"
  | "NO_PAYMENT";

interface Payment {
  email?: string;
  Currency?: string;
  amount?: number | string;
  statusLabel?: string;
  createdAt?: Timestamp | Date | string;
  transactionId?: string;
}

interface PaymentResponse {
  authorized: boolean;
  status: PaymentStatus;
  message: string;
  transactionId?: string;
  expirationDate?: string;
}

function getDate(value: unknown): Date | null {
  if (!value) return null;

  let date: Date;

  if (
    typeof value === "object" &&
    value !== null &&
    "toDate" in value &&
    typeof value.toDate === "function"
  ) {
    date = value.toDate();
  } else {
    date = new Date(value as string | number | Date);
  }

  return Number.isNaN(date.getTime()) ? null : date;
}

function ajouterUnMois(date: Date): Date {
  const resultat = new Date(date);

  const jourInitial = resultat.getDate();

  resultat.setDate(1);
  resultat.setMonth(resultat.getMonth() + 1);

  const dernierJour = new Date(
    resultat.getFullYear(),
    resultat.getMonth() + 1,
    0
  ).getDate();

  resultat.setDate(Math.min(jourInitial, dernierJour));

  return resultat;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<PaymentResponse | { error: string }>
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

    const email = decoded.email?.trim().toLowerCase();

    if (!email) {
      return res.status(401).json({
        error: "Adresse e-mail introuvable.",
      });
    }

    // =====================================
    // 2. VÉRIFICATION DU COMPTE PATIENT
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

    if (!utilisateur || utilisateur.statut !== "patient") {
      return res.status(403).json({
        error: "Cette fonctionnalité est réservée aux patients.",
      });
    }

    // =====================================
    // 3. RÉCUPÉRATION DES PAIEMENTS
    // =====================================

    const snapshot = await db
      .collection("paiements")
      .where("email", "==", email)
      .get();

    if (snapshot.empty) {
      return res.status(200).json({
        authorized: false,
        status: "NO_PAYMENT",
        message:
          "Pour consulter vos fiches médicales et les réponses des médecins, abonnez-vous pour un mois et bénéficiez des services que notre système met à votre disposition.",
      });
    }

    const paiements: (Payment & {
      id: string;
      date: Date;
    })[] = [];

    snapshot.docs.forEach((document) => {
      const data = document.data() as Payment;
      const date = getDate(data.createdAt);

      if (date) {
        paiements.push({
          ...data,
          id: document.id,
          date,
        });
      }
    });

    // =====================================
    // 4. TRIER LES PAIEMENTS PAR DATE
    // =====================================

    paiements.sort(
      (a, b) => b.date.getTime() - a.date.getTime()
    );

    if (paiements.length === 0) {
      return res.status(200).json({
        authorized: false,
        status: "FAILED",
        message:
          "Impossible de déterminer la date de votre paiement. Veuillez contacter le service d'assistance.",
      });
    }

    // =====================================
    // 5. RECHERCHER TOUS LES PAIEMENTS RÉUSSIS
    // QUI ATTEIGNENT LE SEUIL REQUIS
    // =====================================

    const paiementsValides = paiements.filter(
      (paiement) => {
        if (paiement.statusLabel !== "Paiement réussi") {
          return false;
        }

        const devise = String(
          paiement.Currency || ""
        ).trim().toUpperCase();

        const montant = Number(paiement.amount);

        if (!Number.isFinite(montant)) {
          return false;
        }

        return (
          (devise === "CDF" && montant >= 15000) ||
          (devise === "USD" && montant >= 6)
        );
      }
    );

    // =====================================
    // 6. VÉRIFIER LA VALIDITÉ D'UN PAIEMENT
    // =====================================

    if (paiementsValides.length > 0) {
      // Le paiement admissible le plus récent
      const paiementValide = paiementsValides[0];

      const dateExpiration = ajouterUnMois(
        paiementValide.date
      );

      const maintenant = new Date();

      if (maintenant < dateExpiration) {
        return res.status(200).json({
          authorized: true,
          status: "AUTHORIZED",
          message: "Votre abonnement est actif.",
          transactionId: paiementValide.transactionId || "",
          expirationDate: dateExpiration.toISOString(),
        });
      }

      // Le dernier paiement admissible a expiré.
      return res.status(200).json({
        authorized: false,
        status: "EXPIRED",
        message:
          "Veuillez recharger votre compte, vous avez déjà dépassé le délai d'un mois.",
        transactionId: paiementValide.transactionId || "",
        expirationDate: dateExpiration.toISOString(),
      });
    }

    // =====================================
    // 7. AUCUN PAIEMENT N'ATTEINT LE SEUIL
    // EXAMINER LE DERNIER PAIEMENT
    // =====================================

    const dernierPaiement = paiements[0];

    if (dernierPaiement.statusLabel === "En attente") {
      return res.status(200).json({
        authorized: false,
        status: "PENDING",
        message:
          "Votre paiement est en attente de validation. Veuillez réessayer après une heure.",
        transactionId: dernierPaiement.transactionId || "",
      });
    }

    // =====================================
    // 8. AUCUN PAIEMENT SUFFISANT
    // =====================================

    return res.status(200).json({
      authorized: false,
      status: "FAILED",
      message:
        "Aucun de vos paiements ne satisfait le montant minimum requis. Il faut au moins 15 000 CDF ou 6 USD pour bénéficier d'un mois d'accès.",
      transactionId: dernierPaiement.transactionId || "",
    });

  } catch (error) {
    console.error(
      "Erreur API apiAutorisationPaiement :",
      error
    );

    return res.status(500).json({
      error:
        "Une erreur est survenue lors de la vérification de votre abonnement.",
    });
  }
}