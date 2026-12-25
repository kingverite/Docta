import React, { useState } from "react";
import { sendSignInLinkToEmail } from "firebase/auth";
import { getClientAuth } from "@/lib/firebase";
import styles from "@/styles/Form.module.css";

const LoginForm: React.FC = () => {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail) {
      setMessage("Veuillez saisir votre adresse e-mail.");
      return;
    }

    try {
      setLoading(true);
      setMessage("");

      // =====================================
      // 1. VÉRIFIER SI LE COMPTE EXISTE
      // =====================================

      const verificationResponse = await fetch(
        "/api/verifierComptePatient",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: normalizedEmail,
          }),
        }
      );

      const verificationResult = await verificationResponse.json();

      if (!verificationResponse.ok) {
        throw new Error(
          verificationResult.message ||
          "Impossible de vérifier votre compte."
        );
      }

      // Aucun compte trouvé dans Firestore
      if (!verificationResult.exists) {
        setMessage(
          "Aucun compte enregistré sous cette adresse mail. Veuillez créer un compte avant de continuer."
        );
        return;
      }

      // =====================================
      // 2. ENVOI DU LIEN DE CONNEXION
      // =====================================

      const auth = getClientAuth();

      const isLocalhost =
        typeof window !== "undefined" &&
        window.location.hostname === "localhost";

      const actionCodeSettings = {
        url: isLocalhost
          ? "http://localhost:3000/blog/finishLogin"
          : "https://medicalcouncilonline.expert/blog/finishLogin",
        handleCodeInApp: true,
      };

      await sendSignInLinkToEmail(
        auth,
        normalizedEmail,
        actionCodeSettings
      );

      window.localStorage.setItem(
        "emailForSignIn",
        normalizedEmail
      );

      setEmail(normalizedEmail);

      setMessage(
        "Un lien de connexion a été envoyé à votre adresse e-mail."
      );

    } catch (error: unknown) {
      console.error(
        "Erreur lors de la connexion :",
        error
      );

      if (error instanceof Error && error.message) {
        setMessage(error.message);
      } else {
        setMessage(
          "Impossible d'envoyer le lien. Veuillez réessayer."
        );
      }

      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "auth/invalid-email"
      ) {
        setMessage(
          "L'adresse e-mail saisie n'est pas valide."
        );
      }

    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.containerL}>
        <h1 className={styles.title}>
          Connexion par e-mail
        </h1>

        <form className={styles.form} onSubmit={handleLogin}>
          <input
            type="email"
            name="email"
            placeholder="Adresse e-mail"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={styles.input}
            required
            disabled={loading}
          />

          <button
            type="submit"
            className={styles.button}
            disabled={loading}
          >
            {loading ? "Vérification en cours..." : "Envoyer le lien"}
          </button>
        </form>

        {message && (
          <p className={styles.message}>
            {message}
          </p>
        )}

        <div style={{ marginTop: "25px", textAlign: "center" }}>
          <p>
            Vous n'avez pas encore de compte ?
          </p>

          <a
            href="/blog/pageEnregistrementPatient"
            style={{
              color: "#007bff",
              fontWeight: "bold",
              textDecoration: "none",
            }}
          >
            Cliquez ici pour en créer un.
          </a>
        </div>
      </div>
    </div>
  );
};

export default LoginForm;