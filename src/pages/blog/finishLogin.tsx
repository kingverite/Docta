import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/router";

import { getClientAuth, db } from "@/lib/firebase";

import {
  isSignInWithEmailLink,
  signInWithEmailLink,
  signOut,
} from "firebase/auth";

import {
  doc,
  getDoc,
  updateDoc,
  serverTimestamp,
} from "firebase/firestore";

import Cookies from "js-cookie";
import styles from "@/styles/Form.module.css";

const FinishLogin: React.FC = () => {
  const router = useRouter();

  const [emailInput, setEmailInput] = useState("");
  const [message, setMessage] = useState("Vérification du lien...");
  const [loading, setLoading] = useState(false);
  const [needEmail, setNeedEmail] = useState(false);
  const [notFound, setNotFound] = useState(false);

  const processingRef = useRef(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const auth = getClientAuth();

    if (!isSignInWithEmailLink(auth, window.location.href)) {
      setMessage("Lien invalide ou expiré.");
      return;
    }

    const savedEmail =
      window.localStorage.getItem("emailForSignIn");

    if (savedEmail) {
      completeLogin(savedEmail);
    } else {
      setNeedEmail(true);
      setMessage(
        "Veuillez saisir votre adresse e-mail pour continuer."
      );
    }
  }, []);

  const completeLogin = async (userEmail: string) => {
    if (processingRef.current) return;

    processingRef.current = true;
    setLoading(true);
    setMessage("Authentification en cours...");
    setNotFound(false);

    const normalizedEmail = userEmail.trim().toLowerCase();

    try {
      const auth = getClientAuth();

      // Vérifier le lien Firebase
      if (!isSignInWithEmailLink(auth, window.location.href)) {
        setMessage("Lien invalide ou expiré.");
        return;
      }

      // Authentification avec le lien reçu
      const result = await signInWithEmailLink(
        auth,
        normalizedEmail,
        window.location.href
      );

      const user = result.user;

      // Vérifier l'adresse réellement authentifiée
      if (
        !user.email ||
        user.email.toLowerCase() !== normalizedEmail
      ) {
        await signOut(auth);
        setMessage("L'adresse e-mail ne correspond pas.");
        return;
      }

      // Récupérer le compte Firestore
      const userRef = doc(
        db,
        "utilisateurs",
        normalizedEmail
      );

      const docSnap = await getDoc(userRef);

      if (!docSnap.exists()) {
        await signOut(auth);

        setNotFound(true);
        setMessage(
          "Aucun compte n'est associé à cette adresse."
        );
        return;
      }

      const userData = docSnap.data();

      // Vérifier le rôle
      const statut = userData.statut;

      if (
        !["patient", "medecin", "admin"].includes(statut)
      ) {
        await signOut(auth);
        setMessage(
          "Le rôle de ce compte est invalide. Contactez l'administration."
        );
        return;
      }

      // Enregistrer les informations de vérification
      await updateDoc(userRef, {
        uid: user.uid,
        emailVerified: user.emailVerified,
        verifiedAt: serverTimestamp(),
      });

      const username = userData.username || "";

      // Supprimer l'adresse mémorisée
      window.localStorage.removeItem("emailForSignIn");

      // Enregistrer les cookies utilisés par le projet
      Cookies.set("email", normalizedEmail, {
        expires: 7,
      });

      Cookies.set("username", username, {
        expires: 7,
      });

      Cookies.set("statut", statut, {
        expires: 7,
      });

      setMessage("Authentification réussie. Redirection...");

      // Redirection selon le rôle
      if (statut === "patient") {
        await router.push("/blog/pageAcceuil");
      } else if (statut === "admin") {
        await router.push("/blog/pageDocta");
      } else if (statut === "medecin") {
        // Vérifier que le médecin est actif
        if (userData.accountStatus !== "active") {
          setMessage(
            "Votre compte médecin est en attente d'activation."
          );
          return;
        }

        await router.push("/blog/Docta");
      }

    } catch (error: any) {
      console.error("Erreur d'authentification :", error);

      if (error.code === "auth/invalid-email") {
        setMessage("L'adresse e-mail saisie est invalide.");
      } else if (
        error.code === "auth/expired-action-code"
      ) {
        setMessage(
          "Ce lien a expiré. Demandez un nouveau lien."
        );
      } else if (
        error.code === "auth/invalid-action-code"
      ) {
        setMessage(
          "Ce lien est invalide ou a déjà été utilisé."
        );
      } else {
        setMessage(
          "Une erreur est survenue pendant l'authentification."
        );
      }

    } finally {
      setLoading(false);
      processingRef.current = false;
    }
  };

  const handleEmailSubmit = (
    e: React.FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();

    const normalizedEmail = emailInput.trim().toLowerCase();

    if (!normalizedEmail) {
      setMessage("Veuillez saisir votre adresse e-mail.");
      return;
    }

    completeLogin(normalizedEmail);
  };

  return (
    <div className={styles.page}>
      <div className={styles.containerL}>
        <h1 className={styles.title}>
          Vérification du compte
        </h1>

        {needEmail && (
          <form
            className={styles.form}
            onSubmit={handleEmailSubmit}
          >
            <p>
              Saisissez l'adresse e-mail à laquelle vous
              avez reçu le lien.
            </p>

            <input
              type="email"
              placeholder="Votre adresse e-mail"
              value={emailInput}
              onChange={(e) =>
                setEmailInput(e.target.value)
              }
              className={styles.input}
              required
              disabled={loading}
            />

            <button
              type="submit"
              className={styles.button}
              disabled={loading}
            >
              {loading
                ? "Vérification..."
                : "Continuer"}
            </button>
          </form>
        )}

        {notFound && (
          <p className={styles.message}>
            Ce compte n'est pas enregistré dans notre système.
          </p>
        )}

        <p className={styles.message}>{message}</p>
      </div>
    </div>
  );
};

export default FinishLogin;