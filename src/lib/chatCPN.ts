import type { NextApiRequest } from "next";
import { auth, db } from "@/lib/firebaseAdmin";

export interface ChatUser {
  email: string;
  role: "patient" | "medecin";
  specialites: string[];
}

export interface ChatFiche {
  ficheNumero: string;
  email: string;
  specialite: string;
  medecinResponsable: string;
}

export interface ChatAccess {
  user: ChatUser;
  fiche: ChatFiche;
  ficheRef: FirebaseFirestore.DocumentReference;
}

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

  resultat.setUTCDate(Math.min(jourOriginal, dernierJour));

  return resultat;
}

function paiementValide(
  paiement: FirebaseFirestore.DocumentData
): boolean {
  const devise = String(paiement.Currency || "")
    .trim()
    .toUpperCase();

  const montant = Number(paiement.amount);

  if (!Number.isFinite(montant)) return false;

  return (
    (devise === "CDF" && montant >= 12000) ||
    (devise === "USD" && montant >= 5)
  );
}

export async function verifierAbonnementPatient(
  email: string
): Promise<boolean> {
  const snapshot = await db
    .collection("paiements")
    .where("email", "==", email)
    .get();

  const paiements = snapshot.docs
    .map((doc) => doc.data())
    .map((paiement) => ({
      paiement,
      date: convertirDate(paiement.createdAt),
    }))
    .filter(
      (
        item
      ): item is {
        paiement: FirebaseFirestore.DocumentData;
        date: Date;
      } => item.date !== null
    )
    .sort((a, b) => b.date.getTime() - a.date.getTime());

  const paiementReussi = paiements.find(
    ({ paiement }) =>
      paiement.statusLabel === "Paiement réussi" &&
      paiementValide(paiement)
  );

  if (!paiementReussi) return false;

  const expiration = ajouterUnMois(paiementReussi.date);

  return new Date() < expiration;
}

// =========================================
// AUTHENTIFICATION ET RÉCUPÉRATION DE LA FICHE
// =========================================

async function obtenirAccesDeBase(
  req: NextApiRequest,
  ficheNumero: string
): Promise<ChatAccess> {
  const authorization = req.headers.authorization;

  if (!authorization?.startsWith("Bearer ")) {
    throw new Error("AUTH_REQUIRED");
  }

  let decoded;

  try {
    decoded = await auth.verifyIdToken(
      authorization.substring(7)
    );
  } catch {
    throw new Error("AUTH_REQUIRED");
  }

  const email = decoded.email?.trim().toLowerCase();

  if (!email) {
    throw new Error("EMAIL_REQUIRED");
  }

  const utilisateurSnap = await db
    .collection("utilisateurs")
    .doc(email)
    .get();

  if (!utilisateurSnap.exists) {
    throw new Error("USER_NOT_FOUND");
  }

  const utilisateur = utilisateurSnap.data();

  if (!utilisateur) {
    throw new Error("USER_NOT_FOUND");
  }

  const role = String(utilisateur.statut || "")
    .trim()
    .toLowerCase();

  if (role !== "patient" && role !== "medecin") {
    throw new Error("ROLE_FORBIDDEN");
  }

  const snapshot = await db
    .collection("consultation")
    .where("ficheNumero", "==", ficheNumero)
    .limit(2)
    .get();

  if (snapshot.empty) {
    throw new Error("FICHE_NOT_FOUND");
  }

  if (snapshot.docs.length !== 1) {
    throw new Error("FICHE_DUPLICATED");
  }

  const ficheDoc = snapshot.docs[0];
  const data = ficheDoc.data();

  const emailPatient = String(data.email || "")
    .trim()
    .toLowerCase();

  const medecinResponsable = String(
    data.medecinResponsable || ""
  )
    .trim()
    .toLowerCase();

  const specialite = String(data.specialite || "")
    .trim()
    .toLowerCase();

  const specialites: string[] = Array.isArray(
    utilisateur.specialites
  )
    ? utilisateur.specialites
        .filter(
          (value: unknown): value is string =>
            typeof value === "string"
        )
        .map((value: string) => value.trim().toLowerCase())
        .filter(Boolean)
    : [];

  return {
    user: {
      email,
      role,
      specialites,
    },
    fiche: {
      ficheNumero,
      email: emailPatient,
      specialite,
      medecinResponsable,
    },
    ficheRef: ficheDoc.ref,
  };
}

// =========================================
// ACCÈS STRICT : ENVOI ET INITIALISATION
// =========================================
// À conserver pour apiChatEnvoyer et apiChatInitialiser.
// Seul le médecin responsable peut utiliser ces opérations.

export async function verifierAccesChat(
  req: NextApiRequest,
  ficheNumero: string
): Promise<ChatAccess> {
  const acces = await obtenirAccesDeBase(req, ficheNumero);

  const { user, fiche } = acces;

  if (!fiche.medecinResponsable) {
    throw new Error("CHAT_NOT_OPEN");
  }

  if (user.role === "patient") {
    if (fiche.email !== user.email) {
      throw new Error("NOT_FICHE_OWNER");
    }

    const abonnementActif =
      await verifierAbonnementPatient(user.email);

    if (!abonnementActif) {
      throw new Error("SUBSCRIPTION_REQUIRED");
    }
  }

  if (user.role === "medecin") {
    if (user.email === "") {
      throw new Error("EMAIL_REQUIRED");
    }

    const utilisateurSnap = await db
      .collection("utilisateurs")
      .doc(user.email)
      .get();

    const utilisateur = utilisateurSnap.data();

    if (utilisateur?.accountStatus !== "active") {
      throw new Error("DOCTOR_INACTIVE");
    }

    if (fiche.medecinResponsable !== user.email) {
      throw new Error("NOT_RESPONSIBLE_DOCTOR");
    }

    if (!user.specialites.includes(fiche.specialite)) {
      throw new Error("SPECIALITY_FORBIDDEN");
    }
  }

  return acces;
}

// =========================================
// ACCÈS EN LECTURE SEULE
// =========================================
// Le médecin consultant peut lire le chat d'un patient
// qui possède au moins une fiche dans ses spécialités.
// Il ne devient jamais responsable de la fiche.

export async function verifierAccesLectureChat(
  req: NextApiRequest,
  ficheNumero: string
): Promise<ChatAccess> {
  const acces = await obtenirAccesDeBase(req, ficheNumero);

  const { user, fiche } = acces;

  if (user.role === "patient") {
    if (fiche.email !== user.email) {
      throw new Error("NOT_FICHE_OWNER");
    }

    if (!fiche.medecinResponsable) {
      throw new Error("CHAT_NOT_OPEN");
    }

    const abonnementActif =
      await verifierAbonnementPatient(user.email);

    if (!abonnementActif) {
      throw new Error("SUBSCRIPTION_REQUIRED");
    }
  }

  if (user.role === "medecin") {
    const utilisateurSnap = await db
      .collection("utilisateurs")
      .doc(user.email)
      .get();

    const utilisateur = utilisateurSnap.data();

    if (utilisateur?.accountStatus !== "active") {
      throw new Error("DOCTOR_INACTIVE");
    }

    if (user.specialites.length === 0) {
      throw new Error("SPECIALITY_FORBIDDEN");
    }

    // Le patient doit avoir au moins une fiche
    // dans une spécialité du médecin consultant.
    const fichesPatientSnap = await db
      .collection("consultation")
      .where("email", "==", fiche.email)
      .get();

    const patientAutorise = fichesPatientSnap.docs.some(
      (doc) => {
        const specialitePatient = String(
          doc.data().specialite || ""
        )
          .trim()
          .toLowerCase();

        return user.specialites.includes(specialitePatient);
      }
    );

    if (!patientAutorise) {
      throw new Error("SPECIALITY_FORBIDDEN");
    }
  }

  return acces;
}

// =========================================
// MESSAGES D'ERREUR
// =========================================

export function obtenirMessageErreur(code: string): {
  status: number;
  message: string;
} {
  const erreurs: Record<
    string,
    { status: number; message: string }
  > = {
    AUTH_REQUIRED: {
      status: 401,
      message: "Authentification nécessaire.",
    },
    EMAIL_REQUIRED: {
      status: 401,
      message: "Adresse e-mail introuvable.",
    },
    USER_NOT_FOUND: {
      status: 403,
      message: "Compte utilisateur introuvable.",
    },
    ROLE_FORBIDDEN: {
      status: 403,
      message: "Vous n'avez pas accès à cette fonctionnalité.",
    },
    FICHE_NOT_FOUND: {
      status: 404,
      message: "Fiche médicale introuvable.",
    },
    FICHE_DUPLICATED: {
      status: 409,
      message: "Plusieurs fiches possèdent ce numéro. Chat refusé.",
    },
    CHAT_NOT_OPEN: {
      status: 403,
      message: "Le chat sera disponible après la première réponse du médecin.",
    },
    NOT_FICHE_OWNER: {
      status: 403,
      message: "Vous n'êtes pas propriétaire de cette fiche.",
    },
    SUBSCRIPTION_REQUIRED: {
      status: 403,
      message: "Votre abonnement n'est pas actif.",
    },
    DOCTOR_INACTIVE: {
      status: 403,
      message: "Votre compte médecin n'est pas actif.",
    },
    NOT_RESPONSIBLE_DOCTOR: {
      status: 403,
      message: "Vous n'êtes pas le médecin responsable de cette fiche.",
    },
    SPECIALITY_FORBIDDEN: {
      status: 403,
      message: "Votre spécialité ne correspond pas à cette fiche.",
    },
  };

  return erreurs[code] || {
    status: 500,
    message: "Une erreur est survenue sur le serveur.",
  };
}