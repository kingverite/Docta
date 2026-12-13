import type { NextApiRequest, NextApiResponse } from "next";
import { auth, db } from "../../lib/firebaseAdmin";

interface Consultation {
id: string;
specialite?: string;
medecinResponsable?: string;
email?: string;
username?: string;
grossesseId?: string;
trimeestre?: string;
dateEnregistrement?: string | number | Date;
[key: string]: unknown;
}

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
// 1. Vérifier le token Firebase
const authorization = req.headers.authorization;

if (!authorization || !authorization.startsWith("Bearer ")) {
  return res.status(401).json({
    error: "Authentification nécessaire.",
  });
}

const token = authorization.substring(7);
const decodedToken = await auth.verifyIdToken(token);

const email = decodedToken.email?.trim().toLowerCase();

if (!email) {
  return res.status(401).json({
    error: "Adresse e-mail introuvable.",
  });
}

// 2. Récupérer le compte utilisateur
const userRef = db.collection("utilisateurs").doc(email);
const userSnap = await userRef.get();

if (!userSnap.exists) {
  return res.status(403).json({
    error: "Compte utilisateur introuvable.",
  });
}

const userData = userSnap.data();

if (!userData) {
  return res.status(403).json({
    error: "Informations utilisateur indisponibles.",
  });
}

const statut = userData.statut;

// 3. Vérifier le rôle
if (statut !== "admin" && statut !== "medecin") {
  return res.status(403).json({
    error: "Vous n'avez pas l'autorisation d'accéder aux consultations.",
  });
}

// 4. Vérifier l'activation du compte médecin
if (statut === "medecin" && userData.accountStatus !== "active") {
  if (userData.accountStatus === "suspended") {
    return res.status(403).json({
      error: "Votre compte médecin a été suspendu par l'administrateur.",
    });
  }

  return res.status(403).json({
    error: "Votre compte médecin est en attente d'activation par l'administrateur.",
  });
}

// 5. Récupérer et vérifier le filtre de spécialité
const statut2 = req.query.statut2;

if (statut2 !== undefined && typeof statut2 !== "string") {
  return res.status(400).json({
    error: "Spécialité invalide.",
  });
}

// 6. Récupérer les consultations
const snapshot = await db.collection("consultation").get();

const consultations: Consultation[] = snapshot.docs.map((document) => {
  const data = document.data();

  return {
    ...data,
    id: document.id,
  } as Consultation;
});

// 7. Accès administrateur
if (statut === "admin") {
  const resultats = statut2
    ? consultations.filter(
        (consultation) => consultation.specialite === statut2
      )
    : consultations;

  return res.status(200).json(resultats);
}

// 8. Récupérer les spécialités du médecin
const specialites: string[] = Array.isArray(userData.specialites)
  ? userData.specialites.filter(
      (specialite: unknown): specialite is string =>
        typeof specialite === "string"
    )
  : [];

if (specialites.length === 0) {
  return res.status(403).json({
    error: "Aucune spécialité n'est associée à votre compte.",
  });
}

// 9. Vérifier que le médecin possède la spécialité demandée
if (statut2 && !specialites.includes(statut2)) {
  return res.status(403).json({
    error: "Vous n'êtes pas autorisé à consulter cette spécialité.",
  });
}

// 10. Filtrer les consultations accessibles au médecin
const resultats = consultations.filter((consultation) => {
  const specialiteFiche = consultation.specialite;

  if (!specialiteFiche) {
    return false;
  }

  const specialiteAutorisee = statut2
    ? specialiteFiche === statut2
    : specialites.includes(specialiteFiche);

  if (!specialiteAutorisee) {
    return false;
  }

  const medecinResponsable = consultation.medecinResponsable;

  // Consultation non encore attribuée
  if (
    !medecinResponsable ||
    String(medecinResponsable).trim() === ""
  ) {
    return true;
  }

  // Consultation attribuée à ce médecin
  return (
    String(medecinResponsable).trim().toLowerCase() === email
  );
});

return res.status(200).json(resultats);

} catch (error) {
console.error(
"Erreur lors de la récupération des consultations :",
error
);

return res.status(500).json({
  error: "Erreur serveur lors de la récupération des consultations.",
});

}
}