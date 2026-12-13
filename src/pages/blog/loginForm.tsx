import React, { useState } from "react";
import { sendSignInLinkToEmail } from "firebase/auth";
import { getClientAuth } from "@/lib/firebase";
import styles from "@/styles/Form.module.css";

const LoginForm: React.FC = () => {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();

    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail) {
      setMessage("Veuillez saisir votre adresse e-mail.");
      return;
    }

    try {
      setLoading(true);
      setMessage("");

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
    } catch (error: any) {
      console.error("Erreur lors de l'envoi du lien :", error);

      setMessage(
        error.code === "auth/invalid-email"
          ? "L'adresse e-mail saisie n'est pas valide."
          : "Impossible d'envoyer le lien. Veuillez réessayer."
      );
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
            {loading ? "Envoi en cours..." : "Envoyer le lien"}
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