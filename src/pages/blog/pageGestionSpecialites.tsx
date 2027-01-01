import React, { useEffect, useState } from "react";
import { useRouter } from "next/router";

import styles from "@/styles/Form.module.css";
import { db, getClientAuth } from "@/lib/firebase";

import {
  doc,
  getDoc,
  updateDoc,
  arrayUnion,
  arrayRemove,
} from "firebase/firestore";

const SPECIALITES = [
  { value: "generaliste", label: "Généraliste" },
  { value: "Urgence", label: "Urgence" },
  { value: "infectiologie", label: "Infectiologie" },
  { value: "Pediatrie generale", label: "Pediatrie générale" },
  { value: "Neuropediatrie", label: "Neuropediatrie" },
  { value: "Cardiopediatre", label: "Cardiopediatre" },
  { value: "nephologie", label: "Nephologie" },
  { value: "Neonatologie", label: "Neonatologie" },
  
  { value: "pneumologie", label: "Pneumologie" },
  { value: "autre", label: "Autre" },
  { value: "CPN", label: "CPN" },
{ value: "cardiologie", label: "Cardiologie" },
  
];

interface Medecin {
  email: string;
  nom: string;
  prenom: string;
  username: string;
  specialites: string[];
  accountStatus: "pending" | "active" | "suspended";
  emailVerified: boolean;
}

const PageGestionSpecialites: React.FC = () => {
  const router = useRouter();

  const [adminEmail, setAdminEmail] = useState("");
  const [authorized, setAuthorized] = useState(false);

  // Gestion des spécialités
  const [email, setEmail] = useState("");
  const [specialites, setSpecialites] = useState<string[]>([]);
  const [nouvelleSpecialite, setNouvelleSpecialite] = useState("");

  // Gestion des médecins
  const [medecins, setMedecins] = useState<Medecin[]>([]);
  const [rechercheMedecin, setRechercheMedecin] = useState("");
  const [chargementMedecins, setChargementMedecins] = useState(false);
  const [actionMedecin, setActionMedecin] = useState("");

  const [loading, setLoading] = useState(false);
  const [searching, setSearching] = useState(false);

  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<
    "success" | "error" | "info"
  >("info");

  // =========================================
  // AUTHENTIFICATION ADMINISTRATEUR
  // =========================================

  useEffect(() => {
    const verifierAdmin = async () => {
      try {
        const auth = getClientAuth();
        const user = auth.currentUser;

        if (!user || !user.email) {
          router.replace("/blog/loginForm");
          return;
        }

        const userEmail = user.email.toLowerCase();

        const adminRef = doc(db, "utilisateurs", userEmail);
        const adminSnap = await getDoc(adminRef);

        if (
          !adminSnap.exists() ||
          adminSnap.data().statut !== "admin"
        ) {
          setMessage("Accès réservé aux administrateurs.");
          setMessageType("error");
          router.replace("/");
          return;
        }

        setAdminEmail(userEmail);
        setAuthorized(true);

      } catch (error) {
        console.error("Erreur de vérification :", error);
        setMessage("Impossible de vérifier vos autorisations.");
        setMessageType("error");
      }
    };

    verifierAdmin();
  }, [router]);

  // =========================================
  // CHARGEMENT DES MÉDECINS
  // =========================================

  const chargerMedecins = async () => {
    setChargementMedecins(true);

    try {
      const auth = getClientAuth();
      const user = auth.currentUser;

      if (!user) {
        throw new Error("Session expirée. Veuillez vous reconnecter.");
      }

      const token = await user.getIdToken();

      const response = await fetch("/api/apiGestionMedecins", {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Impossible de charger les médecins.");
      }

      setMedecins(data.medecins || []);

    } catch (error) {
      console.error("Erreur chargement médecins :", error);

      setMessage(
        error instanceof Error
          ? error.message
          : "Erreur lors du chargement des médecins."
      );

      setMessageType("error");

    } finally {
      setChargementMedecins(false);
    }
  };

  useEffect(() => {
    if (authorized) {
      chargerMedecins();
    }
  }, [authorized]);

  // =========================================
  // ACTIVER / SUSPENDRE UN MÉDECIN
  // =========================================

  const modifierStatutMedecin = async (
    medecin: Medecin,
    action: "active" | "suspended"
  ) => {
    const confirmation = window.confirm(
      action === "active"
        ? `Voulez-vous activer le compte de ${medecin.username || medecin.email} ?`
        : `Voulez-vous suspendre le compte de ${medecin.username || medecin.email} ?`
    );

    if (!confirmation) return;

    setActionMedecin(medecin.email);
    setMessage("");

    try {
      const auth = getClientAuth();
      const user = auth.currentUser;

      if (!user) {
        throw new Error("Session expirée.");
      }

      const token = await user.getIdToken();

      const response = await fetch("/api/apiGestionMedecins", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          email: medecin.email,
          action,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Modification impossible.");
      }

      setMedecins((prev) =>
        prev.map((item) =>
          item.email === medecin.email
            ? {
                ...item,
                accountStatus: action,
              }
            : item
        )
      );

      setMessage(data.message || "Statut modifié avec succès.");
      setMessageType("success");

    } catch (error) {
      console.error("Erreur modification statut :", error);

      setMessage(
        error instanceof Error
          ? error.message
          : "Impossible de modifier le statut."
      );

      setMessageType("error");

    } finally {
      setActionMedecin("");
    }
  };

  // =========================================
  // RECHERCHE D'UN MÉDECIN
  // =========================================

  const rechercherMedecin = async (
    e: React.FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();

    setMessage("");
    setSpecialites([]);

    const adresse = email.trim().toLowerCase();

    if (!adresse) {
      setMessage("Veuillez saisir une adresse e-mail.");
      setMessageType("error");
      return;
    }

    setSearching(true);

    try {
      const medecinRef = doc(db, "utilisateurs", adresse);
      const medecinSnap = await getDoc(medecinRef);

      if (!medecinSnap.exists()) {
        setMessage("Aucun compte trouvé avec cette adresse e-mail.");
        setMessageType("error");
        return;
      }

      const data = medecinSnap.data();

      if (data.statut !== "medecin") {
        setMessage("Ce compte n'est pas un compte médecin.");
        setMessageType("error");
        return;
      }

      setEmail(adresse);

      setSpecialites(
        Array.isArray(data.specialites) ? data.specialites : []
      );

      setMessage("Médecin trouvé avec succès.");
      setMessageType("success");

    } catch (error) {
      console.error("Erreur de recherche :", error);
      setMessage("Erreur lors de la recherche du médecin.");
      setMessageType("error");

    } finally {
      setSearching(false);
    }
  };

  // =========================================
  // AJOUTER UNE SPÉCIALITÉ
  // =========================================

  const ajouterSpecialite = async () => {
    if (!email || !nouvelleSpecialite) {
      setMessage("Veuillez sélectionner une spécialité.");
      setMessageType("error");
      return;
    }

    if (specialites.includes(nouvelleSpecialite)) {
      setMessage("Cette spécialité existe déjà pour ce médecin.");
      setMessageType("error");
      return;
    }

    setLoading(true);

    try {
      const medecinRef = doc(db, "utilisateurs", email);

      await updateDoc(medecinRef, {
        specialites: arrayUnion(nouvelleSpecialite),
      });

      setSpecialites((prev) => [...prev, nouvelleSpecialite]);
      setNouvelleSpecialite("");

      setMessage("Spécialité ajoutée avec succès.");
      setMessageType("success");

    } catch (error) {
      console.error("Erreur d'ajout :", error);
      setMessage("Impossible d'ajouter cette spécialité.");
      setMessageType("error");

    } finally {
      setLoading(false);
    }
  };

  // =========================================
  // SUPPRIMER UNE SPÉCIALITÉ
  // =========================================

  const supprimerSpecialite = async (specialite: string) => {
    if (!email) return;

    if (specialites.length <= 1) {
      setMessage("Un médecin doit conserver au moins une spécialité.");
      setMessageType("error");
      return;
    }

    const confirmation = window.confirm(
      `Voulez-vous vraiment retirer la spécialité ${specialite} ?`
    );

    if (!confirmation) return;

    setLoading(true);

    try {
      const medecinRef = doc(db, "utilisateurs", email);

      await updateDoc(medecinRef, {
        specialites: arrayRemove(specialite),
      });

      setSpecialites((prev) =>
        prev.filter((item) => item !== specialite)
      );

      setMessage("Spécialité supprimée avec succès.");
      setMessageType("success");

    } catch (error) {
      console.error("Erreur de suppression :", error);
      setMessage("Impossible de supprimer cette spécialité.");
      setMessageType("error");

    } finally {
      setLoading(false);
    }
  };

  // =========================================
  // FILTRAGE DES MÉDECINS
  // =========================================

  const medecinsFiltres = medecins.filter((medecin) => {
    const recherche = rechercheMedecin.toLowerCase();

    return (
      medecin.email.toLowerCase().includes(recherche) ||
      medecin.username.toLowerCase().includes(recherche) ||
      medecin.nom.toLowerCase().includes(recherche) ||
      medecin.prenom.toLowerCase().includes(recherche)
    );
  });

  // =========================================
  // AFFICHAGE
  // =========================================

  if (!authorized) {
    return (
      <div className={styles.page}>
        <div className={styles.containerL}>
          <h2 className={styles.title}>Vérification des accès</h2>
          <p>{message || "Chargement..."}</p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.containerL}>

        <h1 className={styles.title}>
          Administration médicale
        </h1>

        <p>
          Administrateur : <strong>{adminEmail}</strong>
        </p>

        {/* MESSAGES */}
        {message && (
          <p
            style={{
              padding: "10px",
              marginTop: "15px",
              borderRadius: "6px",
              background:
                messageType === "success"
                  ? "#e5f7e9"
                  : messageType === "error"
                  ? "#fde8e8"
                  : "#e8f0fe",
              color:
                messageType === "success"
                  ? "#176b32"
                  : messageType === "error"
                  ? "#b42318"
                  : "#174ea6",
            }}
          >
            {message}
          </p>
        )}

        {/* =================================
            SECTION 1 : GESTION DES MÉDECINS
        ================================= */}

        <section className={styles.medecinsSection}>

          <div className={styles.medecinsHeader}>
            <h2 className={styles.medecinsTitle}>
              Gestion des comptes médecins
            </h2>

            <span className={styles.medecinsCount}>
              {medecins.length} médecin(s)
            </span>
          </div>

          <button
            type="button"
            className={styles.refreshButton}
            onClick={chargerMedecins}
            disabled={chargementMedecins}
          >
            {chargementMedecins ? "Chargement..." : "Actualiser la liste"}
          </button>

          <input
            type="text"
            className={styles.medecinsSearch}
            placeholder="Rechercher par nom ou adresse e-mail..."
            value={rechercheMedecin}
            onChange={(e) => setRechercheMedecin(e.target.value)}
          />

          {chargementMedecins ? (
            <p>Chargement des médecins...</p>
          ) : medecinsFiltres.length === 0 ? (
            <p className={styles.emptyMedecins}>
              Aucun médecin trouvé.
            </p>
          ) : (
            <div className={styles.medecinsTableContainer}>
              <table className={styles.medecinsTable}>
                <thead>
                  <tr>
                    <th>Médecin</th>
                    <th>E-mail</th>
                    <th>Vérification</th>
                    <th>Statut</th>
                    <th>Spécialités</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {medecinsFiltres.map((medecin) => (
                    <tr key={medecin.email}>

                     {/*   <td>
                        {medecin.prenom || medecin.nom
                          ? `${medecin.prenom} ${medecin.nom}`
                          : medecin.username || "Non renseigné"}
                      </td>*/}

                      <td>{medecin.email}</td>

                      <td>
                        {medecin.emailVerified ? (
                          <span className={styles.statusActive}>
                            Vérifié
                          </span>
                        ) : (
                          <span className={styles.statusUnverified}>
                            Non vérifié
                          </span>
                        )}
                      </td>

                      <td>
                        {medecin.accountStatus === "active" ? (
                          <span className={styles.statusActive}>
                            Actif
                          </span>
                        ) : medecin.accountStatus === "suspended" ? (
                          <span className={styles.statusUnverified}>
                            Suspendu
                          </span>
                        ) : (
                          <span className={styles.statusPending}>
                            En attente
                          </span>
                        )}
                      </td>

                      <td>
                        {medecin.specialites.length > 0
                          ? medecin.specialites
                              .map(
                                (specialite) =>
                                  SPECIALITES.find(
                                    (item) => item.value === specialite
                                  )?.label || specialite
                              )
                              .join(", ")
                          : "Aucune"}
                      </td>

                      <td>
                        {medecin.accountStatus !== "active" ? (
                          <button
                            type="button"
                            className={styles.activateButton}
                            disabled={
                              !medecin.emailVerified ||
                              actionMedecin === medecin.email
                            }
                            onClick={() =>
                              modifierStatutMedecin(medecin, "active")
                            }
                            title={
                              !medecin.emailVerified
                                ? "Le médecin doit vérifier son e-mail."
                                : "Activer ce compte"
                            }
                          >
                            {actionMedecin === medecin.email
                              ? "Traitement..."
                              : "Activer"}
                          </button>
                        ) : (
                          <button
                            type="button"
                            className={styles.deactivateButton}
                            disabled={actionMedecin === medecin.email}
                            onClick={() =>
                              modifierStatutMedecin(medecin, "suspended")
                            }
                          >
                            {actionMedecin === medecin.email
                              ? "Traitement..."
                              : "Suspendre"}
                          </button>
                        )}

                        <button
                          type="button"
                          className={styles.refreshButton}
                          style={{ marginTop: "6px" }}
                          onClick={() => {
                            setEmail(medecin.email);
                            setSpecialites(medecin.specialites);
                            setNouvelleSpecialite("");
                            setMessage(
                              "Médecin sélectionné pour la gestion des spécialités."
                            );
                            setMessageType("info");
                          }}
                        >
                          Spécialités
                        </button>
                      </td>

                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

        </section>

        {/* =================================
            SECTION 2 : GESTION DES SPÉCIALITÉS
        ================================= */}

        <section style={{ marginTop: "40px" }}>

          <h2 className={styles.medecinsTitle}>
            Gestion des spécialités médicales
          </h2>

          <form
            className={styles.form}
            onSubmit={rechercherMedecin}
          >
            <input
              type="email"
              placeholder="Adresse e-mail du médecin"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={styles.input}
              required
            />

            <button
              type="submit"
              className={styles.button}
              disabled={searching}
            >
              {searching
                ? "Recherche..."
                : "Rechercher le médecin"}
            </button>
          </form>

          {email && (
            <div style={{ marginTop: "25px" }}>

              <h3>Médecin sélectionné</h3>

              <p>
                <strong>Email :</strong> {email}
              </p>

              <h3>Spécialités actuelles</h3>

              {specialites.length > 0 ? (
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: "10px",
                    marginBottom: "25px",
                  }}
                >
                  {specialites.map((specialite) => {
                    const label =
                      SPECIALITES.find(
                        (item) => item.value === specialite
                      )?.label || specialite;

                    return (
                      <div
                        key={specialite}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "10px",
                          padding: "9px 12px",
                          background: "#e8f0fe",
                          borderRadius: "8px",
                        }}
                      >
                        <span>{label}</span>

                        <button
                          type="button"
                          onClick={() => supprimerSpecialite(specialite)}
                          disabled={loading}
                          style={{
                            border: "none",
                            background: "#d93025",
                            color: "white",
                            borderRadius: "5px",
                            padding: "4px 8px",
                            cursor: "pointer",
                          }}
                        >
                          Retirer
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p>Ce compte n'est pas attribué à un medecin.</p>
              )}

              <h3>Ajouter une spécialité</h3>

              <select
                value={nouvelleSpecialite}
                onChange={(e) =>
                  setNouvelleSpecialite(e.target.value)
                }
                className={styles.input}
              >
                <option value="">
                  Choisir une spécialité
                </option>

                {SPECIALITES
                  .filter(
                    (item) => !specialites.includes(item.value)
                  )
                  .map((item) => (
                    <option
                      key={item.value}
                      value={item.value}
                    >
                      {item.label}
                    </option>
                  ))}
              </select>

              <button
                type="button"
                onClick={ajouterSpecialite}
                className={styles.button}
                disabled={loading || !nouvelleSpecialite}
                style={{ marginTop: "12px" }}
              >
                {loading
                  ? "Modification..."
                  : "Ajouter la spécialité"}
              </button>

            </div>
          )}

        </section>

      </div>
    </div>
  );
};

export default PageGestionSpecialites;
