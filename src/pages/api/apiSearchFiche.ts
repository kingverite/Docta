import type { NextApiRequest, NextApiResponse } from "next";
import { auth, db } from "@/lib/firebaseAdmin";

interface Consultation {
id: string;
ficheNumero?: string;
specialite?: string;
medecinResponsable?: string;
email?: string;
username?: string;
grossesseId?: string;
trimeestre?: string;
historique?: unknown[];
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
// ==========================================
// 1. VÉRIFICATION DE L'AUTHENTIFICATION
// ==========================================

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

// ==========================================
// 2. RÉCUPÉRATION DU COMPTE UTILISATEUR
// ==========================================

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

// ==========================================
// 3. VÉRIFICATION DU RÔLE
// ==========================================

if (statut !== "admin" && statut !== "medecin") {
  return res.status(403).json({
    error: "Vous n'avez pas accès à cette fonctionnalité.",
  });
}

// ==========================================
// 4. VÉRIFICATION DU STATUT DU MÉDECIN
// ==========================================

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

// ==========================================
// 5. VALIDATION DU NUMÉRO DE FICHE
// ==========================================

const { ficheNumero } = req.query;

if (
  typeof ficheNumero !== "string" ||
  !ficheNumero.trim()
) {
  return res.status(400).json({
    error: "Le numéro de fiche est obligatoire.",
  });
}

const numeroRecherche = ficheNumero.trim();

// ==========================================
// 6. RECHERCHE DANS LA COLLECTION CONSULTATION
// ==========================================

const snapshot = await db
  .collection("consultation")
  .where("ficheNumero", "==", numeroRecherche)
  .get();

if (snapshot.empty) {
  return res.status(404).json({
    error: "Aucune consultation trouvée.",
  });
}

const consultations: Consultation[] = snapshot.docs.map((document) => {
  const data = document.data();

  return {
    ...data,
    id: document.id,
  } as Consultation;
});

// ==========================================
// 7. AUTORISATION ADMINISTRATEUR
// ==========================================

if (statut === "admin") {
  return res.status(200).json(consultations);
}

// ==========================================
// 8. RÉCUPÉRATION DES SPÉCIALITÉS DU MÉDECIN
// ==========================================

const specialites: string[] = Array.isArray(userData.specialites)
  ? userData.specialites
      .filter(
        (specialite: unknown): specialite is string =>
          typeof specialite === "string"
      )
      .map((specialite: string) =>
        specialite.trim().toLowerCase()
      )
  : [];

if (specialites.length === 0) {
  return res.status(403).json({
    error: "Aucune spécialité associée à votre compte.",
  });
}

// ==========================================
// 9. VÉRIFICATION DES AUTORISATIONS
// ==========================================

const consultationsAutorisees = consultations.filter(
  (consultation) => {
    const specialiteFiche = String(
      consultation.specialite || ""
    ).trim().toLowerCase();

    const medecinResponsable = String(
      consultation.medecinResponsable || ""
    ).trim().toLowerCase();

    // Vérifier la spécialité du médecin
    if (!specialites.includes(specialiteFiche)) {
      return false;
    }

    // Fiche non attribuée : accessible
    if (!medecinResponsable) {
      return true;
    }

    // Fiche attribuée : accessible uniquement au responsable
    return medecinResponsable === email;
  }
);

// ==========================================
// 10. RETOUR DES RÉSULTATS
// ==========================================

if (consultationsAutorisees.length === 0) {
  return res.status(403).json({
    error: "Cette fiche n'est pas accessible avec vos autorisations.",
  });
}

return res.status(200).json(consultationsAutorisees);

} catch (error) {
console.error(
"Erreur lors de la recherche des consultations :",
error
);

return res.status(500).json({
  error: "Erreur serveur lors de la récupération des consultations.",
});

}
}