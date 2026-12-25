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

const normaliser = (valeur: unknown): string => {
  return typeof valeur === "string"
    ? valeur.trim().toLowerCase()
    : "";
};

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

    const email = normaliser(decodedToken.email);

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

    // 5. Vérifier le filtre éventuel de spécialité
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

    // 7. Accès administrateur : conserver le comportement actuel
    if (statut === "admin") {
      const resultats = statut2
        ? consultations.filter(
            (consultation) =>
              normaliser(consultation.specialite) === normaliser(statut2)
          )
        : consultations;

      return res.status(200).json(resultats);
    }

    // 8. Récupérer les spécialités du médecin
    const specialites: string[] = Array.isArray(userData.specialites)
      ? userData.specialites
          .filter(
            (specialite: unknown): specialite is string =>
              typeof specialite === "string" && specialite.trim() !== ""
          )
          .map((specialite: string) => normaliser(specialite))
      : [];

    if (specialites.length === 0) {
      return res.status(403).json({
        error: "Aucune spécialité n'est associée à votre compte.",
      });
    }

    // 9. Déterminer les spécialités servant à identifier les patients
    let specialitesRecherche = specialites;

    if (statut2) {
      const specialiteDemandee = normaliser(statut2);

      if (!specialites.includes(specialiteDemandee)) {
        return res.status(403).json({
          error: "Vous n'êtes pas autorisé à consulter cette spécialité.",
        });
      }

      specialitesRecherche = [specialiteDemandee];
    }

    // 10. Identifier les patients ayant au moins une fiche
    // dans une spécialité du médecin.
    //
    // Important : on ne filtre pas ici selon le médecin responsable.
    // Une fiche attribuée à un autre médecin peut permettre
    // d'identifier un patient pour la consultation du dossier.

    const emailsPatientsAutorises = new Set<string>();

    for (const consultation of consultations) {
      const emailPatient = normaliser(consultation.email);
      const specialiteFiche = normaliser(consultation.specialite);

      if (
        emailPatient &&
        specialiteFiche &&
        specialitesRecherche.includes(specialiteFiche)
      ) {
        emailsPatientsAutorises.add(emailPatient);
      }
    }

    // 11. Récupérer toutes les fiches de ces patients,
    // y compris celles relevant d'autres spécialités.
    const resultats = consultations.filter((consultation) => {
      const emailPatient = normaliser(consultation.email);

      return (
        emailPatient !== "" &&
        emailsPatientsAutorises.has(emailPatient)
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