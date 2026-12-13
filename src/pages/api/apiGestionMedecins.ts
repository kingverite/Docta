import type { NextApiRequest, NextApiResponse } from "next";
import { db, auth } from "@/lib/firebaseAdmin";

// =============================================
// TYPES
// =============================================

type ActionMedecin = "active" | "suspended";

interface ApiResponse {
  success?: boolean;
  message?: string;
  error?: string;
  medecins?: Array<{
    email: string;
    nom: string;
    prenom: string;
    username: string;
    specialites: string[];
    accountStatus: string;
    emailVerified: boolean;
  }>;
}

// =============================================
// VÉRIFICATION ADMINISTRATEUR
// =============================================

async function verifierAdmin(req: NextApiRequest): Promise<string> {
  const authorization = req.headers.authorization;

  if (!authorization?.startsWith("Bearer ")) {
    throw new Error("AUTH_REQUIRED");
  }

  const token = authorization.substring(7);

  const decoded = await auth.verifyIdToken(token);

  const email = decoded.email?.trim().toLowerCase();

  if (!email) {
    throw new Error("EMAIL_NOT_FOUND");
  }

  const adminSnap = await db
    .collection("utilisateurs")
    .doc(email)
    .get();

  if (!adminSnap.exists) {
    throw new Error("ADMIN_FORBIDDEN");
  }

  const adminData = adminSnap.data();

  if (
    String(adminData?.statut || "").trim().toLowerCase() !== "admin"
  ) {
    throw new Error("ADMIN_FORBIDDEN");
  }

  return email;
}

// =============================================
// RÉCUPÉRATION DU COMPTE FIREBASE
// =============================================

async function obtenirCompteFirebase(
  email: string,
  uid?: string
) {
  try {
    if (uid) {
      return await auth.getUser(uid);
    }

    return await auth.getUserByEmail(email);

  } catch (error) {
    console.error(
      `Compte Firebase introuvable pour ${email}:`,
      error
    );

    return null;
  }
}

// =============================================
// API PRINCIPALE
// =============================================

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<ApiResponse>
) {
  try {
    // =====================================
    // 1. AUTHENTIFICATION ADMINISTRATEUR
    // =====================================

    await verifierAdmin(req);

    // =====================================
    // 2. GET : LISTE DES MÉDECINS
    // =====================================

    if (req.method === "GET") {
      const snapshot = await db
        .collection("utilisateurs")
        .where("statut", "==", "medecin")
        .get();

      const medecins = await Promise.all(
        snapshot.docs.map(async (document) => {
          const data = document.data();

          const firebaseUser = await obtenirCompteFirebase(
            document.id,
            typeof data.uid === "string" ? data.uid : undefined
          );

          return {
            email: document.id,

            nom: String(data.nom || ""),
            prenom: String(data.prenom || ""),
            username: String(data.username || ""),

            specialites: Array.isArray(data.specialites)
              ? data.specialites
              : [],

            accountStatus: String(
              data.accountStatus || "pending"
            ),

            emailVerified: firebaseUser?.emailVerified ?? false,
          };
        })
      );

      return res.status(200).json({
        success: true,
        medecins,
      });
    }

    // =====================================
    // 3. PATCH : ACTIVER / SUSPENDRE
    // =====================================

    if (req.method === "PATCH") {
      const { email, action } = req.body as {
        email?: string;
        action?: ActionMedecin;
      };

      if (
        typeof email !== "string" ||
        !email.trim() ||
        !["active", "suspended"].includes(action || "")
      ) {
        return res.status(400).json({
          error: "Paramètres invalides.",
        });
      }

      const adresse = email.trim().toLowerCase();

      // Vérifier le médecin dans Firestore
      const medecinRef = db
        .collection("utilisateurs")
        .doc(adresse);

      const medecinSnap = await medecinRef.get();

      if (!medecinSnap.exists) {
        return res.status(404).json({
          error: "Médecin introuvable.",
        });
      }

      const medecinData = medecinSnap.data()!;

      if (
        String(medecinData.statut || "")
          .trim()
          .toLowerCase() !== "medecin"
      ) {
        return res.status(403).json({
          error: "Ce compte n'est pas un compte médecin.",
        });
      }

      // =====================================
      // 4. VÉRIFICATION DE L'EMAIL
      // =====================================

      if (action === "active") {
        const firebaseUser = await obtenirCompteFirebase(
          adresse,
          typeof medecinData.uid === "string"
            ? medecinData.uid
            : undefined
        );

        if (!firebaseUser) {
          return res.status(404).json({
            error: "Compte Firebase Authentication introuvable.",
          });
        }

        if (!firebaseUser.emailVerified) {
          return res.status(403).json({
            error:
              "Le médecin doit d'abord vérifier son adresse e-mail.",
          });
        }
      }

      // =====================================
      // 5. MODIFICATION DU STATUT
      // =====================================

      await medecinRef.update({
        accountStatus: action,
        accountStatusUpdatedAt: new Date().toISOString(),
      });

      return res.status(200).json({
        success: true,
        message:
          action === "active"
            ? "Compte médecin activé avec succès."
            : "Compte médecin suspendu avec succès.",
      });
    }

    // =====================================
    // 6. MÉTHODE NON AUTORISÉE
    // =====================================

    res.setHeader("Allow", ["GET", "PATCH"]);

    return res.status(405).json({
      error: "Méthode non autorisée.",
    });

  } catch (error) {
    console.error(
      "Erreur API apiGestionMedecins :",
      error
    );

    const code =
      error instanceof Error ? error.message : "";

    if (code === "AUTH_REQUIRED") {
      return res.status(401).json({
        error: "Authentification nécessaire.",
      });
    }

    if (code === "EMAIL_NOT_FOUND") {
      return res.status(401).json({
        error: "Adresse e-mail introuvable.",
      });
    }

    if (code === "ADMIN_FORBIDDEN") {
      return res.status(403).json({
        error: "Accès réservé aux administrateurs.",
      });
    }

    return res.status(500).json({
      error: "Une erreur interne est survenue.",
    });
  }
}