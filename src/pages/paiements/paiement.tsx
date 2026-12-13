import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import axios from "axios";

import {
  doc,
  onSnapshot,
} from "firebase/firestore";

import { db } from "@/lib/firebase";

// =====================================================
// TYPES
// =====================================================

type PaymentResponse = {
  success?: boolean;
  message?: string;
  reference?: string;
  transactionId?: string | null;
  paymentId?: string;
  status?: string;
  error?: string;
};

type PaymentFirestore = {
  status?: string;
  statusLabel?: string;
  Status?: string;
  Trans_Status?: string;
  Trans_Status_Description?: string;
  reference?: string;
  Transaction_id?: string;
  amount?: number;
  phone?: string;
};

type ApiErrorResponse = {
  success?: boolean;
  error?: string;
  message?: string;
  reference?: string;
  paymentId?: string;
};

type TelecomCode = "MP" | "AM" | "OM" | "AF";
type CurrencyCode = "CDF" | "USD";

// =====================================================
// SEUIL MINIMUM
// =====================================================

const MONTANT_MINIMUM = 15000;

// =====================================================
// OPÉRATEURS
// =====================================================

const OPERATORS: Record<
  TelecomCode,
  {
    label: string;
    placeholder: string;
    help: string;
    error: string;
  }
> = {
  MP: {
    label: "M-Pesa",
    placeholder: "243970000000",
    help: "M-Pesa : 243 suivi de 9 chiffres.",
    error:
      "Numéro M-Pesa invalide. Utilisez 243 suivi de 9 chiffres. Exemple : 243970000000.",
  },

  AM: {
    label: "Airtel Money",
    placeholder: "0970000000",
    help: "Airtel Money : 0 suivi de 9 chiffres.",
    error:
      "Numéro Airtel Money invalide. Utilisez 0 suivi de 9 chiffres.",
  },

  OM: {
    label: "Orange Money",
    placeholder: "0840000000",
    help: "Orange Money : 0 suivi de 9 chiffres.",
    error:
      "Numéro Orange Money invalide. Utilisez 0 suivi de 9 chiffres.",
  },

  AF: {
    label: "Afrimoney",
    placeholder: "0900000000",
    help: "Afrimoney : 0 suivi de 9 chiffres.",
    error:
      "Numéro Afrimoney invalide. Utilisez 0 suivi de 9 chiffres.",
  },
};

// =====================================================
// VALIDATION DU NUMÉRO
// =====================================================

function validatePhone(
  phone: string,
  telecom: TelecomCode
): boolean {
  if (telecom === "MP") {
    return /^243\d{9}$/.test(phone);
  }

  if (
    telecom === "AM" ||
    telecom === "OM" ||
    telecom === "AF"
  ) {
    return /^0\d{9}$/.test(phone);
  }

  return false;
}

// =====================================================
// COMPOSANT
// =====================================================

export default function Paiement() {

  // ===================================================
  // FORMULAIRE
  // ===================================================

  const [phone, setPhone] = useState("");
  const [amount, setAmount] = useState("");

  const [currency, setCurrency] =
    useState<CurrencyCode>("CDF");

  const [telecom, setTelecom] =
    useState<TelecomCode>("MP");

  const [firstname, setFirstname] = useState("");
  const [lastname, setLastname] = useState("");
  const [email, setEmail] = useState("");

  // ===================================================
  // CHARGEMENT
  // ===================================================

  const [loading, setLoading] = useState(false);

  // ===================================================
  // MESSAGES
  // ===================================================

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // ===================================================
  // TRANSACTION
  // ===================================================

  const [reference, setReference] = useState("");
  const [transactionId, setTransactionId] =
    useState("");

  const [paymentId, setPaymentId] = useState("");

  // ===================================================
  // STATUT
  // ===================================================

  const [paymentStatus, setPaymentStatus] =
    useState("");

  const [paymentStatusLabel, setPaymentStatusLabel] =
    useState("");

  // ===================================================
  // ÉCOUTE FIRESTORE EN TEMPS RÉEL
  // ===================================================

  useEffect(() => {

    if (!paymentId) return;

    console.log(
      "Écoute Firestore du paiement :",
      paymentId
    );

    const paymentRef = doc(
      db,
      "paiements",
      paymentId
    );

    const unsubscribe = onSnapshot(
      paymentRef,

      (snapshot) => {

        if (!snapshot.exists()) {
          console.warn(
            "Document de paiement introuvable."
          );
          return;
        }

        const data =
          snapshot.data() as PaymentFirestore;

        console.log(
          "Mise à jour Firestore :",
          data
        );

        if (data.status) {
          setPaymentStatus(data.status);
        }

        if (data.statusLabel) {
          setPaymentStatusLabel(data.statusLabel);
        }

        if (data.reference) {
          setReference(data.reference);
        }

        if (data.Transaction_id) {
          setTransactionId(data.Transaction_id);
        }

        // PAIEMENT RÉUSSI

        if (data.status === "success") {

          setLoading(false);

          setMessage(
            "Votre paiement a été confirmé avec succès."
          );

          setError("");
        }

        // PAIEMENT ÉCHOUÉ

        if (data.status === "failed") {

          setLoading(false);

          setMessage("");

          setError(
            "Le paiement a échoué ou a été annulé. Vous pouvez effectuer une nouvelle tentative."
          );
        }

        // PAIEMENT EN ATTENTE

        if (data.status === "pending") {

          setLoading(false);

          setError("");

          setMessage(
            "Demande envoyée. Veuillez confirmer le paiement sur votre téléphone."
          );
        }
      },

      (snapshotError) => {

        console.error(
          "Erreur d'écoute Firestore :",
          snapshotError
        );

      }
    );

    return () => {
      unsubscribe();
    };

  }, [paymentId]);

  // ===================================================
  // FONCTION DE PAIEMENT
  // ===================================================

  const handlePayment = async (
    e: FormEvent<HTMLFormElement>
  ) => {

    e.preventDefault();

    if (loading) return;

    setError("");
    setMessage("");

    setReference("");
    setTransactionId("");
    setPaymentId("");

    setPaymentStatus("");
    setPaymentStatusLabel("");

    // NETTOYAGE DU NUMÉRO

    const customerPhone = phone
      .replace(/\s+/g, "")
      .trim();

    // VALIDATION OPÉRATEUR

    if (
      !Object.prototype.hasOwnProperty.call(
        OPERATORS,
        telecom
      )
    ) {
      setError(
        "Veuillez sélectionner un opérateur valide."
      );
      return;
    }

    // VALIDATION NUMÉRO

    if (!validatePhone(customerPhone, telecom)) {
      setError(OPERATORS[telecom].error);
      return;
    }

    // VALIDATION MONTANT

    const numericAmount = Number(amount);

    const montantMinimum =
      currency === "CDF" ? MONTANT_MINIMUM : 6;

    if (
      !Number.isFinite(numericAmount) ||
      numericAmount < montantMinimum
    ) {
      setError(
        `Le montant minimum pour effectuer un paiement est de ${
          currency === "CDF" ? "15 000 CDF" : "6 USD"
        }.`
      );
      return;
    }

    // VÉRIFICATION INFORMATIONS PERSONNELLES

    if (
      !firstname.trim() ||
      !lastname.trim() ||
      !email.trim()
    ) {
      setError(
        "Veuillez compléter votre prénom, votre nom et votre adresse e-mail."
      );
      return;
    }

    // INITIALISATION

    setLoading(true);

    try {

      const response =
        await axios.post<PaymentResponse>(
          "/api/apiPayment",
          {
            phone: customerPhone,
            amount: numericAmount,
            Currency: currency,
            telecom,
            firstname: firstname.trim(),
            lastname: lastname.trim(),
            email: email.trim(),
          }
        );

      const data = response.data;

      console.log(
        "Réponse de apiPayment :",
        data
      );

      if (!data.success) {
        throw new Error(
          data.error ||
          "Impossible d'initialiser le paiement."
        );
      }

      // RÉCUPÉRATION DES INFORMATIONS

      if (data.reference) {
        setReference(data.reference);
      }

      if (data.transactionId) {
        setTransactionId(data.transactionId);
      }

      if (data.paymentId) {
        setPaymentId(data.paymentId);
      }

      setMessage(
        data.message ||
        "Demande envoyée. Veuillez confirmer le paiement sur votre téléphone."
      );

      setAmount("");

      if (!data.paymentId) {
        setLoading(false);
      }

    } catch (err: unknown) {

      console.error(
        "Erreur frontend paiement :",
        err
      );

      let errorMessage =
        "Une erreur est survenue lors de la demande de paiement.";

      if (err instanceof Error) {
        errorMessage = err.message;
      }

      if (
        typeof err === "object" &&
        err !== null &&
        "response" in err
      ) {

        const response = (
          err as {
            response?: {
              status?: number;
              data?: ApiErrorResponse;
            };
          }
        ).response;

        console.error(
          "STATUT HTTP :",
          response?.status
        );

        console.error(
          "RÉPONSE API :",
          response?.data
        );

        const responseData = response?.data;

        errorMessage =
          responseData?.error ||
          responseData?.message ||
          errorMessage;

        // TRANSACTION DONT LE RÉSULTAT EST INCERTAIN

        if (responseData?.paymentId) {

          setPaymentId(responseData.paymentId);

          setReference(
            responseData.reference || ""
          );

          setMessage(
            "Le résultat de l'initialisation est incertain. Nous vérifions le statut de la transaction. Ne relancez pas le paiement immédiatement."
          );

          setError("");
          setLoading(false);

          return;
        }
      }

      setError(errorMessage);
      setMessage("");
      setLoading(false);
    }
  };

  // ===================================================
  // NOUVEAU PAIEMENT
  // ===================================================

  const handleNewPayment = () => {

    setMessage("");
    setError("");

    setReference("");
    setTransactionId("");
    setPaymentId("");

    setPaymentStatus("");
    setPaymentStatusLabel("");

    setAmount("");
    setLoading(false);
  };

  // ===================================================
  // STYLES
  // ===================================================

  const inputStyle: React.CSSProperties = {
    width: "100%",
    padding: "12px",
    border: "1px solid #d9dfe7",
    borderRadius: "7px",
    fontSize: "14px",
    boxSizing: "border-box",
    outline: "none",
    color: "#344054",
  };

  const labelStyle: React.CSSProperties = {
    display: "block",
    marginBottom: "7px",
    fontSize: "14px",
    fontWeight: 600,
    color: "#344054",
  };

  const groupStyle: React.CSSProperties = {
    marginBottom: "18px",
  };

  const buttonStyle: React.CSSProperties = {
    width: "100%",
    padding: "15px",
    background: loading ? "#98a2b3" : "#1769aa",
    color: "#ffffff",
    border: "none",
    borderRadius: "8px",
    fontSize: "15px",
    fontWeight: 700,
    cursor: loading ? "not-allowed" : "pointer",
  };

  const messageStyle: React.CSSProperties = {
    padding: "12px",
    borderRadius: "7px",
    marginBottom: "15px",
    fontSize: "14px",
    lineHeight: 1.6,
  };

  const successStyle: React.CSSProperties = {
    ...messageStyle,
    background: "#e8f7ee",
    color: "#18743b",
  };

  const errorStyle: React.CSSProperties = {
    ...messageStyle,
    background: "#fff1f0",
    color: "#c62828",
  };

  const pendingStyle: React.CSSProperties = {
    ...messageStyle,
    background: "#fff8e6",
    color: "#946200",
  };

  // ===================================================
  // INTERFACE
  // ===================================================

  return (

    <div
      style={{
        minHeight: "100vh",
        background: "#f4f6f9",
        padding: "30px 15px",
        fontFamily: "Arial, sans-serif",
        boxSizing: "border-box",
      }}
    >

      <div
        style={{
          maxWidth: "520px",
          margin: "0 auto",
          padding: "25px",
          background: "#ffffff",
          borderRadius: "12px",
          boxShadow: "0 4px 20px rgba(0,0,0,0.08)",
        }}
      >

        <h2
          style={{
            textAlign: "center",
            color: "#172b4d",
            marginBottom: "8px",
            fontSize: "24px",
          }}
        >
          Paiement Mobile Money
        </h2>

        <p
          style={{
            textAlign: "center",
            color: "#667085",
            fontSize: "14px",
            marginBottom: "22px",
          }}
        >
          Effectuez votre paiement en toute sécurité.
        </p>

        {/* OPÉRATEURS */}

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(2, 1fr)",
            gap: "10px",
            marginBottom: "25px",
          }}
        >

          {(
            [
              ["MP", "M-Pesa"],
              ["AM", "Airtel Money"],
              ["OM", "Orange Money"],
              ["AF", "Afrimoney"],
            ] as [TelecomCode, string][]
          ).map(([code, label]) => (

            <button
              key={code}
              type="button"
              onClick={() => setTelecom(code)}
              style={{
                padding: "12px 8px",
                borderRadius: "7px",
                border:
                  telecom === code
                    ? "2px solid #1769aa"
                    : "1px solid #e2e8f0",
                background:
                  telecom === code
                    ? "#edf6ff"
                    : "#ffffff",
                color:
                  telecom === code
                    ? "#1769aa"
                    : "#344054",
                fontWeight: 700,
                fontSize: "13px",
                cursor: "pointer",
              }}
            >
              {label}
            </button>

          ))}

        </div>

        <form onSubmit={handlePayment}>

          {/* PRÉNOM */}

          <div style={groupStyle}>

            <label htmlFor="firstname" style={labelStyle}>
              Prénom
            </label>

            <input
              id="firstname"
              type="text"
              value={firstname}
              onChange={(e) =>
                setFirstname(e.target.value)
              }
              placeholder="Votre prénom"
              style={inputStyle}
              required
            />

          </div>

          {/* NOM */}

          <div style={groupStyle}>

            <label htmlFor="lastname" style={labelStyle}>
              Nom
            </label>

            <input
              id="lastname"
              type="text"
              value={lastname}
              onChange={(e) =>
                setLastname(e.target.value)
              }
              placeholder="Votre nom"
              style={inputStyle}
              required
            />

          </div>

          {/* EMAIL */}

          <div style={groupStyle}>

            <label htmlFor="email" style={labelStyle}>
              Adresse e-mail
            </label>

            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) =>
                setEmail(e.target.value)
              }
              placeholder="exemple@gmail.com"
              style={inputStyle}
              required
            />

          </div>

          {/* OPÉRATEUR */}

          <div style={groupStyle}>

            <label htmlFor="telecom" style={labelStyle}>
              Opérateur sélectionné
            </label>

            <select
              id="telecom"
              value={telecom}
              onChange={(e) =>
                setTelecom(
                  e.target.value as TelecomCode
                )
              }
              style={{
                ...inputStyle,
                background: "#ffffff",
                cursor: "pointer",
              }}
              required
            >
              <option value="MP">M-Pesa</option>
              <option value="AM">Airtel Money</option>
              <option value="OM">Orange Money</option>
              <option value="AF">Afrimoney</option>
            </select>

          </div>

          {/* TÉLÉPHONE */}

          <div style={groupStyle}>

            <label htmlFor="phone" style={labelStyle}>
              Numéro de téléphone
            </label>

            <input
              id="phone"
              type="tel"
              inputMode="numeric"
              autoComplete="tel"
              value={phone}
              onChange={(e) =>
                setPhone(e.target.value)
              }
              placeholder={OPERATORS[telecom].placeholder}
              style={inputStyle}
              required
            />

            <small
              style={{
                display: "block",
                marginTop: "7px",
                color: "#667085",
                fontSize: "12px",
              }}
            >
              {OPERATORS[telecom].help}
            </small>

          </div>

          {/* MONTANT */}

          <div style={groupStyle}>

            <label htmlFor="amount" style={labelStyle}>
              Montant à payer
            </label>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                border: "1px solid #d9dfe7",
                borderRadius: "7px",
                overflow: "hidden",
              }}
            >

              <input
                id="amount"
                type="number"
                inputMode="numeric"
                min={currency === "CDF" ? MONTANT_MINIMUM : 6}
                step="1"
                value={amount}
                onChange={(e) =>
                  setAmount(e.target.value)
                }
                placeholder={
                  currency === "CDF"
                    ? "Minimum 15000"
                    : "Minimum 6"
                }
                required
                style={{
                  ...inputStyle,
                  border: "none",
                  borderRadius: 0,
                }}
              />

              <select
                value={currency}
                onChange={(e) =>
                  setCurrency(
                    e.target.value as CurrencyCode
                  )
                }
                style={{
                  padding: "12px 15px",
                  border: "none",
                  borderLeft: "1px solid #d9dfe7",
                  background: "#f4f6f9",
                  color: "#344054",
                  fontWeight: 700,
                  fontSize: "14px",
                  outline: "none",
                  cursor: "pointer",
                }}
              >
                <option value="CDF">CDF</option>
                <option value="USD">USD</option>
              </select>

            </div>

            <small
              style={{
                display: "block",
                marginTop: "7px",
                color: "#667085",
                fontSize: "12px",
              }}
            >
              Le montant minimum est de{" "}
              {currency === "CDF"
                ? "15 000 CDF"
                : "6 USD"}.
            </small>

          </div>

          {/* MESSAGE GÉNÉRAL */}

          {message &&
            paymentStatus !== "pending" &&
            paymentStatus !== "success" &&
            paymentStatus !== "failed" && (

              <div style={pendingStyle} role="status">
                {message}
              </div>

            )}

          {/* EN ATTENTE */}

          {paymentStatus === "pending" && (

            <div style={pendingStyle} role="status">

              <strong>
                ⏳ Paiement en attente
              </strong>

              <p>
                {paymentStatusLabel ||
                  "Veuillez confirmer la transaction sur votre téléphone."}
              </p>

              {reference && (
                <p>
                  <strong>Référence :</strong> {reference}
                </p>
              )}

            </div>

          )}

          {/* SUCCÈS */}

          {paymentStatus === "success" && (

            <div style={successStyle} role="status">

              <strong>
                ✅ Paiement réussi
              </strong>

              <p>
                Votre paiement a été confirmé avec succès.
              </p>

              {reference && (
                <p>
                  <strong>Référence :</strong> {reference}
                </p>
              )}

              {transactionId && (
                <p>
                  <strong>Transaction :</strong> {transactionId}
                </p>
              )}

              <button
                type="button"
                onClick={handleNewPayment}
                style={{
                  ...buttonStyle,
                  background: "#198754",
                  marginTop: "10px",
                }}
              >
                Effectuer un autre paiement
              </button>

            </div>

          )}

          {/* ÉCHEC */}

          {paymentStatus === "failed" && (

            <div style={errorStyle} role="alert">

              <strong>
                ❌ Paiement échoué
              </strong>

              <p>
                Le paiement a échoué ou a été annulé.
              </p>

              {reference && (
                <p>
                  <strong>Référence :</strong> {reference}
                </p>
              )}

              <button
                type="button"
                onClick={handleNewPayment}
                style={{
                  ...buttonStyle,
                  marginTop: "10px",
                }}
              >
                Réessayer
              </button>

            </div>

          )}

          {/* ERREUR */}

          {error && (

            <div style={errorStyle} role="alert">
              {error}
            </div>

          )}

          {/* BOUTON PAIEMENT */}

          {paymentStatus !== "success" &&
            paymentStatus !== "failed" && (

              <button
                type="submit"
                disabled={loading}
                style={buttonStyle}
              >
                {loading
                  ? "Traitement en cours..."
                  : "Continuer vers le paiement"}
              </button>

            )}

        </form>

        <p
          style={{
            textAlign: "center",
            fontSize: "12px",
            color: "#667085",
            marginTop: "20px",
            lineHeight: 1.6,
          }}
        >
          Paiement sécurisé par Mobile Money.
          <br />
          M-Pesa, Airtel Money, Orange Money et Afrimoney.
        </p>

      </div>

    </div>
  );
}