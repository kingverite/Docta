import { useState, useEffect } from "react";
import type { ChangeEvent } from "react";
import { useRouter } from "next/router";
import { getClientAuth } from "@/lib/firebase";
import { onAuthStateChanged, User } from "firebase/auth";
import axios from "axios";
import styles from "@/styles/Form.module.css";

const TOTAL_STEPS = 6;

interface MedicalFormData {
  sexe: string;
  age: string;
  poids: string;
  taille: string;
  temperature: string;
  frequenceCardiaque: string;
  saturationOxygene: string;
  pays: string;
  ville: string;
  probleme: string;
  conseil: string;
  allergies: string;
  calendrierVaccinal: string;
  antecedent1: string;
  antecedent2: string;
  evolutionMaladie: string;
  examensLaboratoire: string;
  examensImagerie: string;
  examensInstrumentaux: string;
}

const initialForm: MedicalFormData = {
  sexe: "",
  age: "",
  poids: "",
  taille: "",
  temperature: "",
  frequenceCardiaque: "",
  saturationOxygene: "",
  pays: "",
  ville: "",
  probleme: "",
  conseil: "",
  allergies: "",
  calendrierVaccinal: "",
  antecedent1: "",
  antecedent2: "",
  evolutionMaladie: "",
  examensLaboratoire: "",
  examensImagerie: "",
  examensInstrumentaux: "",
};

const MedicalForm = () => {
  const router = useRouter();

  const [user, setUser] = useState<User | null>(null);
  const [form, setForm] = useState<MedicalFormData>(initialForm);
  const [step, setStep] = useState(1);

  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);

  const [brouillonDisponible, setBrouillonDisponible] = useState(false);
  const [pretPourSauvegarde, setPretPourSauvegarde] = useState(false);
  const [formMasque, setFormMasque] = useState(false);

  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"success" | "error" | "">("");

  // =========================================
  // AUTHENTIFICATION
  // =========================================

  useEffect(() => {
    const auth = getClientAuth();

    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (!currentUser) {
        router.push("/blog/loginForm");
        return;
      }

      setUser(currentUser);
    });

    return () => unsubscribe();
  }, [router]);

  // =========================================
  // CLÉS LOCALSTORAGE PAR UTILISATEUR
  // =========================================

  const draftFormKey = user
    ? `formData_cardiopediatre_${user.uid}`
    : "";

  const draftStepKey = user
    ? `formStep_cardiopediatre_${user.uid}`
    : "";

  const activeFormKey = user
    ? `formData_cardiopediatre_active_${user.uid}`
    : "";

  const activeStepKey = user
    ? `formStep_cardiopediatre_active_${user.uid}`
    : "";

  // =========================================
  // CHARGEMENT DU BROUILLON
  // =========================================

  useEffect(() => {
    if (!user) return;

    setPretPourSauvegarde(false);

    const activeForm = localStorage.getItem(activeFormKey);
    const activeStep = localStorage.getItem(activeStepKey);

    if (activeForm) {
      try {
        setForm({
          ...initialForm,
          ...JSON.parse(activeForm),
        });

        setStep(
          activeStep
            ? Math.min(TOTAL_STEPS, Math.max(1, Number(activeStep)))
            : 1
        );

        setPretPourSauvegarde(true);
        return;
      } catch (error) {
        console.error("Erreur de récupération du formulaire actif :", error);
      }
    }

    const savedForm = localStorage.getItem(draftFormKey);

    if (savedForm) {
      setBrouillonDisponible(true);
    } else {
      setForm(initialForm);
      setStep(1);
      setPretPourSauvegarde(true);
    }
  }, [user, activeFormKey, activeStepKey, draftFormKey]);

  // =========================================
  // SAUVEGARDE AUTOMATIQUE
  // =========================================

  useEffect(() => {
    if (!user || !pretPourSauvegarde || saved || formMasque) return;

    localStorage.setItem(activeFormKey, JSON.stringify(form));
    localStorage.setItem(activeStepKey, step.toString());
  }, [
    form,
    step,
    user,
    pretPourSauvegarde,
    saved,
    formMasque,
    activeFormKey,
    activeStepKey,
  ]);

  // =========================================
  // REPRENDRE LE BROUILLON
  // =========================================

  const reprendreBrouillon = () => {
    try {
      const savedForm = localStorage.getItem(draftFormKey);
      const savedStep = localStorage.getItem(draftStepKey);

      if (savedForm) {
        setForm({
          ...initialForm,
          ...JSON.parse(savedForm),
        });
      }

      setStep(
        savedStep
          ? Math.min(TOTAL_STEPS, Math.max(1, Number(savedStep)))
          : 1
      );

      setBrouillonDisponible(false);
      setPretPourSauvegarde(true);
    } catch (error) {
      console.error("Erreur lors de la récupération du brouillon :", error);
      setMessage("Impossible de récupérer le brouillon.");
      setMessageType("error");
    }
  };

  // =========================================
  // NOUVEAU FORMULAIRE
  // =========================================

  const nouveauFormulaire = () => {
    setForm(initialForm);
    setStep(1);
    setBrouillonDisponible(false);
    setPretPourSauvegarde(true);
    setSaved(false);
    setMessage("");
    setMessageType("");
  };

  // =========================================
  // CHANGEMENT DES CHAMPS
  // =========================================

  const handleChange = (
    e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;

    setForm((previousForm) => ({
      ...previousForm,
      [name]: value,
    }));
  };

  // =========================================
  // VALIDATION DES ÉTAPES
  // =========================================

  const validateStep = () => {
    switch (step) {
      case 1:
        if (!form.sexe || !form.age || !form.poids) {
          alert("Veuillez renseigner le sexe, l'âge et le poids.");
          return false;
        }

        if (Number(form.age) <= 0 || Number(form.poids) <= 0) {
          alert("L'âge et le poids doivent être supérieurs à zéro.");
          return false;
        }
        break;

      case 2:
        if (!form.taille || !form.temperature) {
          alert("Veuillez renseigner la taille et la température.");
          return false;
        }

        if (Number(form.taille) <= 0 || Number(form.temperature) <= 0) {
          alert("Veuillez saisir des valeurs valides.");
          return false;
        }
        break;

      case 3:
        if (!form.pays || !form.ville) {
          alert("Veuillez renseigner le pays et la ville.");
          return false;
        }
        break;

      case 4:
        if (
          !form.probleme.trim() ||
          !form.conseil ||
          !form.allergies.trim()
        ) {
          alert("Veuillez compléter tous les champs obligatoires.");
          return false;
        }
        break;

      case 5:
        if (
          !form.calendrierVaccinal ||
          !form.antecedent1 ||
          !form.antecedent2
        ) {
          alert("Veuillez répondre à toutes les questions.");
          return false;
        }
        break;

      case 6:
        if (!form.evolutionMaladie.trim()) {
          alert("Veuillez décrire l'évolution de la maladie.");
          return false;
        }
        break;

      default:
        return false;
    }

    return true;
  };

  // =========================================
  // NAVIGATION ENTRE LES ÉTAPES
  // =========================================

  const nextStep = () => {
    if (!validateStep()) return;

    if (step < TOTAL_STEPS) {
      setStep((previousStep) => previousStep + 1);
    }
  };

  const prevStep = () => {
    if (step > 1) {
      setStep((previousStep) => previousStep - 1);
    }
  };

  // =========================================
  // ARCHIVER LE FORMULAIRE LOCAL
  // =========================================

  const viderChampsEtConserverBrouillon = () => {
    if (!user) return;

    localStorage.setItem(draftFormKey, JSON.stringify(form));
    localStorage.setItem(draftStepKey, step.toString());

    setPretPourSauvegarde(false);

    localStorage.removeItem(activeFormKey);
    localStorage.removeItem(activeStepKey);

    setForm(initialForm);
    setStep(1);
  };

  // =========================================
  // ENREGISTREMENT DE LA CONSULTATION
  // =========================================

  const handleSave = async () => {
    if (!validateStep()) return;

    if (!user) {
      setMessage("Vous devez être connecté pour enregistrer.");
      setMessageType("error");
      return;
    }

    setLoading(true);
    setMessage("");
    setMessageType("");

    try {
      const token = await user.getIdToken();

      const finalData = {
        ...form,
        specialite: "Cardiopediatre",
      };

      const response = await axios.post(
        "/api/apiConsultation",
        finalData,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      );

      viderChampsEtConserverBrouillon();

      setSaved(true);
      setMessageType("success");

      setMessage(
        `Votre consultation a été enregistrée avec succès ! Numéro de fiche : ${
          response.data.ficheNumero || "non communiqué"
        }`
      );

      setTimeout(() => {
        router.push("/blog/loginForm");
      }, 3000);
    } catch (error: unknown) {
      console.error("Erreur de sauvegarde :", error);

      const axiosError = axios.isAxiosError(error) ? error : null;
      const status = axiosError?.response?.status;

      setMessageType("error");

      if (status === 403) {
        viderChampsEtConserverBrouillon();
        setFormMasque(true);

        setMessage(
          axiosError?.response?.data?.message ||
            "Accès refusé : cette fonctionnalité est réservée aux patients."
        );
      } else if (status === 401) {
        setMessage("Votre session a expiré. Veuillez vous reconnecter.");
      } else if (status === 400) {
        setMessage(
          axiosError?.response?.data?.message ||
            "Les informations envoyées sont incorrectes."
        );
      } else if (status === 500) {
        setMessage("Une erreur est survenue sur le serveur.");
      } else {
        setMessage(
          "Impossible d'enregistrer la consultation. Vérifiez votre connexion."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  // =========================================
  // STYLE DES MESSAGES
  // =========================================

  const messageStyle = {
    color: messageType === "success" ? "#155724" : "#721c24",
    backgroundColor:
      messageType === "success" ? "#d4edda" : "#f8d7da",
    border:
      messageType === "success"
        ? "1px solid #c3e6cb"
        : "1px solid #f5c6cb",
    padding: "16px",
    borderRadius: "8px",
    textAlign: "center" as const,
    fontWeight: 600,
    marginTop: "20px",
    lineHeight: "1.6",
  };

  // =========================================
  // AFFICHAGE
  // =========================================

  if (!user) {
    return <p>Vérification de votre connexion...</p>;
  }

  if (brouillonDisponible) {
    return (
      <div className={styles["form-container"]}>
        <div className={styles.brouillonContainer}>
          <div className={styles.brouillonHeader}>
            <h2>Un brouillon est disponible</h2>

            <p>
              Vous avez une ancienne saisie de consultation en
              cardiopédiatrie.
            </p>
          </div>

          <div className={styles.brouillonActions}>
            <button
              type="button"
              className={styles.btnReprendre}
              onClick={reprendreBrouillon}
            >
              Reprendre le brouillon
            </button>

            <button
              type="button"
              className={styles.btnNouveau}
              onClick={nouveauFormulaire}
            >
              Nouveau formulaire
            </button>
          </div>

          <p className={styles.brouillonInfo}>
            Vous pouvez reprendre votre ancienne saisie ou commencer
            une nouvelle consultation.
          </p>
        </div>
      </div>
    );
  }

  if (formMasque) {
    return (
      <div className={styles["form-container"]}>
        {message && (
          <div role="alert" style={messageStyle}>
            {message}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={styles["form-container"]}>
      <h2>Formulaire médical - Cardiopédiatrie</h2>

      <p>
        Étape {step} sur {TOTAL_STEPS}
      </p>

      <form onSubmit={(e) => e.preventDefault()}>
        {/* ÉTAPE 1 */}

        {step === 1 && (
          <>
            <div className={styles["form-group"]}>
              <label>Sexe :</label>

              <label>
                <input
                  type="radio"
                  name="sexe"
                  value="Masculin"
                  checked={form.sexe === "Masculin"}
                  onChange={handleChange}
                />
                Masculin
              </label>

              <label>
                <input
                  type="radio"
                  name="sexe"
                  value="Féminin"
                  checked={form.sexe === "Féminin"}
                  onChange={handleChange}
                />
                Féminin
              </label>
            </div>

            <div className={styles["form-group"]}>
              <label>Âge :</label>
              <input
                type="number"
                name="age"
                value={form.age}
                onChange={handleChange}
                required
              />
            </div>

            <div className={styles["form-group"]}>
              <label>Poids (Kg) :</label>
              <input
                type="number"
                name="poids"
                value={form.poids}
                onChange={handleChange}
                required
              />
            </div>
          </>
        )}

        {/* ÉTAPE 2 */}

        {step === 2 && (
          <>
            <div className={styles["form-group"]}>
              <label>Taille (Cm) :</label>
              <input
                type="number"
                name="taille"
                value={form.taille}
                onChange={handleChange}
                required
              />
            </div>

            <div className={styles["form-group"]}>
              <label>Température (°C) :</label>
              <input
                type="number"
                name="temperature"
                value={form.temperature}
                onChange={handleChange}
                required
              />
            </div>

            <div className={styles["form-group"]}>
              <label>Fréquence cardiaque (BPM) :</label>
              <input
                type="number"
                name="frequenceCardiaque"
                value={form.frequenceCardiaque}
                placeholder="Facultatif"
                onChange={handleChange}
              />
            </div>

            <div className={styles["form-group"]}>
              <label>Saturation en oxygène (%) :</label>
              <input
                type="number"
                name="saturationOxygene"
                value={form.saturationOxygene}
                placeholder="Facultatif"
                onChange={handleChange}
              />
            </div>
          </>
        )}

        {/* ÉTAPE 3 */}

        {step === 3 && (
          <>
            <div className={styles["form-group"]}>
              <label>Pays :</label>
              <input
                type="text"
                name="pays"
                value={form.pays}
                onChange={handleChange}
                required
              />
            </div>

            <div className={styles["form-group"]}>
              <label>Ville :</label>
              <input
                type="text"
                name="ville"
                value={form.ville}
                onChange={handleChange}
                required
              />
            </div>
          </>
        )}

        {/* ÉTAPE 4 */}

        {step === 4 && (
          <>
            <div className={styles["form-group"]}>
              <label>
                Décrivez-nous les problèmes pour lesquels vous souhaitez
                obtenir un conseil :
              </label>

              <textarea
                name="probleme"
                value={form.probleme}
                onChange={handleChange}
                required
              />
            </div>

            <div className={styles["form-group"]}>
              <label>
                Avez-vous déjà consulté votre médecin conseil ?
              </label>

              <label>
                <input
                  type="radio"
                  name="conseil"
                  value="Oui"
                  checked={form.conseil === "Oui"}
                  onChange={handleChange}
                />
                Oui
              </label>

              <label>
                <input
                  type="radio"
                  name="conseil"
                  value="Non"
                  checked={form.conseil === "Non"}
                  onChange={handleChange}
                />
                Non
              </label>
            </div>

            <div className={styles["form-group"]}>
              <label>
                Avez-vous des allergies à certains médicaments, aliments
                ou autres produits ?
              </label>

              <textarea
                name="allergies"
                value={form.allergies}
                onChange={handleChange}
                required
              />
            </div>
          </>
        )}

        {/* ÉTAPE 5 */}

        {step === 5 && (
          <>
            <div className={styles["form-group"]}>
              <label>Votre calendrier vaccinal est-il à jour ?</label>

              {["Oui", "Non"].map((value) => (
                <label key={value}>
                  <input
                    type="radio"
                    name="calendrierVaccinal"
                    value={value}
                    checked={form.calendrierVaccinal === value}
                    onChange={handleChange}
                  />
                  {value}
                </label>
              ))}
            </div>

            <div className={styles["form-group"]}>
              <label>
                Y a-t-il des cas de maladies similaires dans votre
                famille restreinte ?
              </label>

              {["Oui", "Non"].map((value) => (
                <label key={value}>
                  <input
                    type="radio"
                    name="antecedent1"
                    value={value}
                    checked={form.antecedent1 === value}
                    onChange={handleChange}
                  />
                  {value}
                </label>
              ))}
            </div>

            <div className={styles["form-group"]}>
              <label>
                Y a-t-il des cas de maladies similaires dans votre
                famille élargie ?
              </label>

              {["Oui", "Non"].map((value) => (
                <label key={value}>
                  <input
                    type="radio"
                    name="antecedent2"
                    value={value}
                    checked={form.antecedent2 === value}
                    onChange={handleChange}
                  />
                  {value}
                </label>
              ))}
            </div>
          </>
        )}

        {/* ÉTAPE 6 */}

        {step === 6 && (
          <>
            <div className={styles["form-group"]}>
              <label>Décrivez l'évolution de la maladie :</label>

              <textarea
                name="evolutionMaladie"
                value={form.evolutionMaladie}
                onChange={handleChange}
                placeholder="Expliquez comment la maladie a évolué et depuis combien de temps vous êtes malade."
                required
              />
            </div>

            <div className={styles["form-group"]}>
              <label>Examens médicaux passés :</label>

              <textarea
                name="examensLaboratoire"
                value={form.examensLaboratoire}
                onChange={handleChange}
                placeholder="Indiquez les examens de laboratoire effectués (prise de sang, analyses, etc.)."
              />

              <textarea
                name="examensImagerie"
                value={form.examensImagerie}
                onChange={handleChange}
                placeholder="Indiquez les examens d'imagerie médicale réalisés (radiographie, scanner, IRM, etc.)."
              />

              <textarea
                name="examensInstrumentaux"
                value={form.examensInstrumentaux}
                onChange={handleChange}
                placeholder="Indiquez les explorations instrumentales effectuées (ECG, endoscopie, etc.)."
              />
            </div>
          </>
        )}

        {/* BOUTONS DE NAVIGATION */}

        <div className={styles["form-buttons"]}>
          {step > 1 && (
            <button type="button" onClick={prevStep}>
              Précédent
            </button>
          )}

          {step < TOTAL_STEPS ? (
            <button type="button" onClick={nextStep}>
              Suivant
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSave}
              disabled={loading}
            >
              {loading ? "Enregistrement..." : "Enregistrer"}
            </button>
          )}
        </div>
      </form>

      {/* MESSAGES DE RÉUSSITE ET D'ERREUR */}

      {message && (
        <div role="alert" style={messageStyle}>
          {message}
        </div>
      )}
    </div>
  );
};

export default MedicalForm;