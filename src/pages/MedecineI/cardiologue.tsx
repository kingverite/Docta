import { useState, useEffect } from "react";
import type { ChangeEvent } from "react";
import { useRouter } from "next/router";

import { getClientAuth } from "@/lib/firebase";
import { onAuthStateChanged, User } from "firebase/auth";

import axios from "axios";
import styles from "@/styles/Form.module.css";

// =====================================================
// CONFIGURATION
// =====================================================

const TOTAL_STEPS = 7;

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
  PressionArterielle: string;
  examensLaboratoire: string;
  examensImagerie: string;
  examensInstrumentaux: string;
  tuberculose: string;
  diabete: string;
  hypertension: string;
  asthme: string;
  profession: string;
  fumer: string;
  alchool: string;
  interventionChirurgicale: string;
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
  PressionArterielle: "",
  examensLaboratoire: "",
  examensImagerie: "",
  examensInstrumentaux: "",
  tuberculose: "",
  diabete: "",
  hypertension: "",
  asthme: "",
  profession: "",
  fumer: "",
  alchool: "",
  interventionChirurgicale: "",
};

// =====================================================
// COMPOSANT
// =====================================================

const MedicalForm = () => {
  const router = useRouter();

  const [user, setUser] = useState<User | null>(null);

  const [form, setForm] =
    useState<MedicalFormData>(initialForm);

  const [step, setStep] = useState(1);

  const [loading, setLoading] = useState(false);
  const [loadingPage, setLoadingPage] = useState(true);

  const [saved, setSaved] = useState(false);

  const [message, setMessage] = useState("");

  const [messageType, setMessageType] =
    useState<"error" | "success">("error");

  const [restored, setRestored] = useState(false);

  // Masquer le formulaire après un refus d'accès
  const [formMasque, setFormMasque] = useState(false);

  // =====================================================
  // GESTION DES BROUILLONS
  // =====================================================

  const [brouillonDisponible, setBrouillonDisponible] =
    useState(false);

  const [brouillon, setBrouillon] =
    useState<MedicalFormData | null>(null);

  const [etapeBrouillon, setEtapeBrouillon] =
    useState(1);

  const [pretPourSauvegarde, setPretPourSauvegarde] =
    useState(false);

  // =====================================================
  // AUTHENTIFICATION FIREBASE
  // =====================================================

  useEffect(() => {
    const auth = getClientAuth();

    const unsubscribe = onAuthStateChanged(
      auth,
      (currentUser) => {
        if (!currentUser) {
          setUser(null);
          setLoadingPage(false);

          router.replace("/blog/loginForm");
          return;
        }

        setUser(currentUser);
        setLoadingPage(false);
      }
    );

    return () => unsubscribe();
  }, [router]);

  // =====================================================
  // CLÉS DE STOCKAGE PERSONNALISÉES
  // =====================================================

  const storageKey = user
    ? `formData_cardiologue_${user.uid}`
    : null;

  const stepKey = user
    ? `formStep_cardiologue_${user.uid}`
    : null;

  // Données temporaires du formulaire en cours
  const activeStorageKey = storageKey
    ? `${storageKey}_active`
    : null;

  const activeStepKey = stepKey
    ? `${stepKey}_active`
    : null;

  // =====================================================
  // DÉTECTION DES BROUILLONS
  // =====================================================

  useEffect(() => {
    if (!storageKey || !stepKey) return;

    try {
      const activeForm = activeStorageKey
        ? localStorage.getItem(activeStorageKey)
        : null;

      const activeStep = activeStepKey
        ? localStorage.getItem(activeStepKey)
        : null;

      const savedForm = localStorage.getItem(storageKey);
      const savedStep = localStorage.getItem(stepKey);

      // =====================================
      // FORMULAIRE EN COURS
      // =====================================

      if (activeForm) {
        const parsedForm = JSON.parse(activeForm);

        setForm({
          ...initialForm,
          ...parsedForm,
        });

        if (activeStep) {
          const parsedStep = Number(activeStep);

          if (
            Number.isInteger(parsedStep) &&
            parsedStep >= 1 &&
            parsedStep <= TOTAL_STEPS
          ) {
            setStep(parsedStep);
          }
        }

        setPretPourSauvegarde(true);
      }

      // =====================================
      // ANCIEN BROUILLON DISPONIBLE
      // =====================================

      else if (savedForm) {
        const parsedForm = JSON.parse(savedForm);

        setBrouillon({
          ...initialForm,
          ...parsedForm,
        });

        if (savedStep) {
          const parsedStep = Number(savedStep);

          if (
            Number.isInteger(parsedStep) &&
            parsedStep >= 1 &&
            parsedStep <= TOTAL_STEPS
          ) {
            setEtapeBrouillon(parsedStep);
          }
        }

        setBrouillonDisponible(true);
        setPretPourSauvegarde(false);
      }

      // =====================================
      // AUCUN BROUILLON
      // =====================================

      else {
        setForm({ ...initialForm });
        setStep(1);
        setPretPourSauvegarde(true);
      }

    } catch (error) {
      console.error(
        "Erreur lors de la restauration :",
        error
      );

      setMessageType("error");

      setMessage(
        "Impossible de restaurer les données du formulaire."
      );

      setForm({ ...initialForm });
      setStep(1);
      setPretPourSauvegarde(true);

    } finally {
      setRestored(true);
    }

  }, [
    storageKey,
    stepKey,
    activeStorageKey,
    activeStepKey,
  ]);

  // =====================================================
  // SAUVEGARDE AUTOMATIQUE
  // =====================================================

  useEffect(() => {
    if (
      !activeStorageKey ||
      !activeStepKey ||
      !user ||
      !restored ||
      !pretPourSauvegarde ||
      saved ||
      formMasque
    ) {
      return;
    }

    localStorage.setItem(
      activeStorageKey,
      JSON.stringify(form)
    );

    localStorage.setItem(
      activeStepKey,
      step.toString()
    );

  }, [
    form,
    step,
    activeStorageKey,
    activeStepKey,
    user,
    restored,
    pretPourSauvegarde,
    saved,
    formMasque,
  ]);

  // =====================================================
  // REPRENDRE LE BROUILLON
  // =====================================================

  const reprendreBrouillon = () => {
    if (!brouillon) return;

    setForm({ ...brouillon });

    setStep(etapeBrouillon);

    setBrouillonDisponible(false);

    setPretPourSauvegarde(true);

    setMessage("");
  };

  // =====================================================
  // COMMENCER UN NOUVEAU FORMULAIRE
  // =====================================================

  const nouveauFormulaire = () => {
    setForm({ ...initialForm });

    setStep(1);

    setBrouillonDisponible(false);

    setPretPourSauvegarde(true);

    setSaved(false);

    setMessage("");
  };

  // =====================================================
  // VÉRIFICATION FORMULAIRE VIDE
  // =====================================================

  const formulaireEstVide = () => {
    return Object.values(form).every(
      (value) => !String(value).trim()
    );
  };

  // =====================================================
  // VIDER LES CHAMPS ET CONSERVER LE BROUILLON
  // =====================================================

  const viderChampsEtConserverBrouillon = () => {

    // Conserver les données saisies
    if (storageKey && stepKey) {
      localStorage.setItem(
        storageKey,
        JSON.stringify(form)
      );

      localStorage.setItem(
        stepKey,
        step.toString()
      );
    }

    // Suspendre la sauvegarde automatique
    setPretPourSauvegarde(false);

    // Vider les champs visibles
    setForm({ ...initialForm });

    setStep(1);

    // Supprimer uniquement les données temporaires
    if (activeStorageKey) {
      localStorage.removeItem(activeStorageKey);
    }

    if (activeStepKey) {
      localStorage.removeItem(activeStepKey);
    }
  };

  // =====================================================
  // MODIFICATION DES CHAMPS
  // =====================================================

  const handleChange = (
    e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setMessage("");
  };

  // =====================================================
  // VALIDATION DES ÉTAPES
  // =====================================================

  const validateStep = () => {
    let requiredFields: (keyof MedicalFormData)[] = [];

    switch (step) {
      case 1:
        requiredFields = [
          "sexe",
          "age",
          "poids",
          "taille",
          "temperature",
        ];
        break;

      case 2:
        requiredFields = [
          "pays",
          "ville",
          "profession",
          "probleme",
        ];
        break;

      case 3:
        requiredFields = [
          "interventionChirurgicale",
          "PressionArterielle",
        ];
        break;

      case 4:
        requiredFields = [
          "fumer",
          "alchool",
          "conseil",
        ];
        break;

      case 5:
        requiredFields = [
          "tuberculose",
          "diabete",
          "hypertension",
          "asthme",
        ];
        break;

      case 6:
        requiredFields = [
          "allergies",
          "antecedent1",
          "antecedent2",
          "calendrierVaccinal",
        ];
        break;

      case 7:
        requiredFields = [
          "evolutionMaladie",
        ];
        break;

      default:
        return false;
    }

    const missingField = requiredFields.some(
      (field) => !String(form[field]).trim()
    );

    if (missingField) {
      setMessageType("error");

      setMessage(
        "Veuillez remplir tous les champs obligatoires."
      );

      return false;
    }

    // Vérification des valeurs numériques
    const numericFields: (keyof MedicalFormData)[] = [
      "age",
      "poids",
      "taille",
      "temperature",
    ];

    for (const field of numericFields) {
      if (requiredFields.includes(field)) {
        const value = Number(form[field]);

        if (!Number.isFinite(value) || value <= 0) {
          setMessageType("error");

          setMessage(
            "Veuillez saisir une valeur numérique valide."
          );

          return false;
        }
      }
    }

    return true;
  };

  // =====================================================
  // NAVIGATION
  // =====================================================

  const nextStep = () => {
    if (!validateStep()) return;

    setMessage("");

    if (step < TOTAL_STEPS) {
      setStep((previous) => previous + 1);
    }
  };

  const prevStep = () => {
    setMessage("");

    if (step > 1) {
      setStep((previous) => previous - 1);
    }
  };

  // =====================================================
  // COMPOSANT POUR LES QUESTIONS OUI/NON
  // =====================================================

  const questionOuiNon = (
    name: keyof MedicalFormData,
    question: string
  ) => (
    <div className={styles["form-group"]}>
      <label>{question}</label>

      {["Oui", "Non"].map((value) => (
        <label key={value}>
          <input
            type="radio"
            name={name}
            value={value}
            checked={form[name] === value}
            onChange={handleChange}
          />

          {value}
        </label>
      ))}
    </div>
  );

  // =====================================================
  // ENREGISTREMENT
  // =====================================================

  const handleSave = async () => {
    if (
      loading ||
      saved ||
      formMasque ||
      brouillonDisponible
    ) {
      return;
    }

    // Empêcher l'enregistrement d'un formulaire vide
    if (formulaireEstVide()) {
      setMessageType("error");

      setMessage(
        "Impossible d'enregistrer : veuillez remplir le formulaire avant de continuer."
      );

      return;
    }

    if (!validateStep()) return;

    if (!user) {
      setMessageType("error");

      setMessage(
        "Votre session a expiré. Veuillez vous reconnecter."
      );

      return;
    }

    setLoading(true);
    setMessage("");

    try {
      const token = await user.getIdToken();

      const finalData = {
        ...form,
        specialite: "cardiologie",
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

      if (response.data.success) {

        // Conserver le brouillon et vider les champs
        viderChampsEtConserverBrouillon();

        setSaved(true);

        setMessageType("success");

        setMessage(
          `Votre consultation a été enregistrée avec succès. Numéro de fiche : ${
            response.data.ficheNumero || "non communiqué"
          }`
        );

        // Redirection après enregistrement
        setTimeout(() => {
          router.push("/blog/loginForm");
        }, 3000);

      } else {
        throw new Error(
          response.data?.error ||
          "L'enregistrement a échoué."
        );
      }

    } catch (error: unknown) {

      console.error(
        "Erreur lors de l'enregistrement :",
        error
      );

      setMessageType("error");

      let apiMessage =
        "Une erreur est survenue lors de l'enregistrement.";

      if (axios.isAxiosError(error)) {

        const status = error.response?.status;

        apiMessage =
          error.response?.data?.error ||
          error.response?.data?.message ||
          apiMessage;

        // =====================================
        // REFUS D'ACCÈS : COMPTE NON AUTORISÉ
        // =====================================

        if (status === 403) {

          viderChampsEtConserverBrouillon();

          setMessage(
            typeof apiMessage === "string"
              ? apiMessage
              : "Accès refusé : ce formulaire est réservé aux patients."
          );

          setFormMasque(true);
        }

        // =====================================
        // SESSION EXPIRÉE
        // =====================================

        else if (status === 401) {

          viderChampsEtConserverBrouillon();

          setMessage(
            "Votre session a expiré. Veuillez vous reconnecter."
          );
        }

        // =====================================
        // ERREUR DE VALIDATION
        // =====================================

        else if (status === 400) {

          viderChampsEtConserverBrouillon();

          setMessage(
            typeof apiMessage === "string"
              ? apiMessage
              : "Certaines informations du formulaire sont incorrectes."
          );
        }

        // =====================================
        // ERREUR SERVEUR
        // =====================================

        else if (status === 500) {

          viderChampsEtConserverBrouillon();

          setMessage(
            "Une erreur est survenue sur le serveur. Veuillez réessayer ultérieurement."
          );
        }

        // =====================================
        // ERREUR DE CONNEXION
        // =====================================

        else if (!error.response) {

          viderChampsEtConserverBrouillon();

          setMessage(
            "Impossible de contacter le serveur. Vérifiez votre connexion Internet."
          );
        }

        // =====================================
        // AUTRES ERREURS
        // =====================================

        else {

          viderChampsEtConserverBrouillon();

          setMessage(
            typeof apiMessage === "string"
              ? apiMessage
              : "Une erreur inattendue est survenue."
          );
        }

      } else {

        viderChampsEtConserverBrouillon();

        setMessage(
          error instanceof Error
            ? error.message
            : "Une erreur inattendue est survenue. Veuillez réessayer."
        );
      }

    } finally {
      setLoading(false);
    }
  };

  // =====================================================
  // CHARGEMENT
  // =====================================================

  if (loadingPage) {
    return <p>Chargement de votre session...</p>;
  }

  if (!user) {
    return <p>Redirection en cours...</p>;
  }

  if (!restored) {
    return <p>Chargement de votre formulaire...</p>;
  }

  // =====================================================
  // INTERFACE
  // =====================================================

  return (
    <div className={styles["form-container"]}>

      <h2>Formulaire médical - Cardiologie</h2>

      {/* ================================================
          PROPOSITION DE RESTAURATION
      ================================================= */}

      {brouillonDisponible && (

        <div className={styles.brouillonContainer}>

          <div className={styles.brouillonHeader}>

            <h3>Un brouillon est disponible</h3>

            <p>
              Vous avez une précédente saisie de consultation
              en cardiologie.
              Que souhaitez-vous faire ?
            </p>

          </div>

          <div className={styles.brouillonActions}>

            <button
              type="button"
              className={styles.btnReprendre}
              onClick={reprendreBrouillon}
            >
              ↻ Reprendre mon brouillon
            </button>

            <button
              type="button"
              className={styles.btnNouveau}
              onClick={nouveauFormulaire}
            >
              + Commencer un nouveau formulaire
            </button>

          </div>

          <small className={styles.brouillonInfo}>
            Votre ancienne saisie restera conservée.
          </small>

        </div>
      )}

      {/* ================================================
          FORMULAIRE
      ================================================= */}

      {!formMasque && !brouillonDisponible && (

        <>

          <p>
            Étape {step} sur {TOTAL_STEPS}
          </p>

          <form onSubmit={(e) => e.preventDefault()}>

            {/* =====================================
                ÉTAPE 1 : INFORMATIONS PHYSIQUES
            ===================================== */}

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
                  />
                </div>

                <div className={styles["form-group"]}>
                  <label>Poids (Kg) :</label>

                  <input
                    type="number"
                    name="poids"
                    value={form.poids}
                    onChange={handleChange}
                  />
                </div>

                <div className={styles["form-group"]}>
                  <label>Taille (Cm) :</label>

                  <input
                    type="number"
                    name="taille"
                    value={form.taille}
                    onChange={handleChange}
                  />
                </div>

                <div className={styles["form-group"]}>
                  <label>Température (°C) :</label>

                  <input
                    type="number"
                    name="temperature"
                    value={form.temperature}
                    onChange={handleChange}
                  />
                </div>

              </>
            )}

            {/* =====================================
                ÉTAPE 2 : INFORMATIONS PERSONNELLES
            ===================================== */}

            {step === 2 && (
              <>

                <div className={styles["form-group"]}>
                  <label>Pays :</label>

                  <input
                    type="text"
                    name="pays"
                    value={form.pays}
                    onChange={handleChange}
                  />
                </div>

                <div className={styles["form-group"]}>
                  <label>Ville :</label>

                  <input
                    type="text"
                    name="ville"
                    value={form.ville}
                    onChange={handleChange}
                  />
                </div>

                <div className={styles["form-group"]}>
                  <label>Profession :</label>

                  <input
                    type="text"
                    name="profession"
                    value={form.profession}
                    onChange={handleChange}
                  />
                </div>

                <div className={styles["form-group"]}>
                  <label>
                    Décrivez-nous les problèmes pour lesquels
                    vous souhaitez obtenir un conseil :
                  </label>

                  <textarea
                    name="probleme"
                    value={form.probleme}
                    onChange={handleChange}
                  />
                </div>

              </>
            )}

            {/* =====================================
                ÉTAPE 3 : INTERVENTIONS ET CONSTANTES
            ===================================== */}

            {step === 3 && (
              <>

                <div className={styles["form-group"]}>
                  <label>
                    Aviez-vous déjà été opéré
                    (interventions chirurgicales) ?
                  </label>

                  <textarea
                    name="interventionChirurgicale"
                    value={form.interventionChirurgicale}
                    onChange={handleChange}
                    placeholder="Si oui, laquelle ? Chirurgicales banales, chirurgicales viscérales, fractures à préciser."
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

                <div className={styles["form-group"]}>
                  <label>Pression artérielle :</label>

                  <input
                    type="text"
                    name="PressionArterielle"
                    value={form.PressionArterielle}
                    placeholder="Exemple : 120/80 mmHg"
                    onChange={handleChange}
                  />
                </div>

              </>
            )}

            {/* =====================================
                ÉTAPE 4 : HABITUDES ET CONSULTATIONS
            ===================================== */}

            {step === 4 && (
              <>

                {questionOuiNon(
                  "fumer",
                  "Avez-vous l'habitude de fumer ?"
                )}

                {questionOuiNon(
                  "alchool",
                  "Avez-vous l'habitude de boire de l'alcool ?"
                )}

                {questionOuiNon(
                  "conseil",
                  "Avez-vous déjà consulté votre médecin conseil ?"
                )}

              </>
            )}

            {/* =====================================
                ÉTAPE 5 : ANTÉCÉDENTS MÉDICAUX
            ===================================== */}

            {step === 5 && (
              <>

                {questionOuiNon(
                  "tuberculose",
                  "Aviez-vous eu la tuberculose dans le passé ?"
                )}

                {questionOuiNon(
                  "diabete",
                  "Aviez-vous eu du diabète dans le passé ?"
                )}

                {questionOuiNon(
                  "hypertension",
                  "Aviez-vous eu de l'hypertension dans le passé ?"
                )}

                {questionOuiNon(
                  "asthme",
                  "Aviez-vous eu de l'asthme dans le passé ?"
                )}

              </>
            )}

            {/* =====================================
                ÉTAPE 6 : ALLERGIES ET FAMILLE
            ===================================== */}

            {step === 6 && (
              <>

                <div className={styles["form-group"]}>
                  <label>
                    Si vous aviez eu des maladies précitées
                    dans le passé, quels sont les médicaments,
                    aliments ou autres produits auxquels vous
                    êtes allergique ?
                  </label>

                  <textarea
                    name="allergies"
                    value={form.allergies}
                    onChange={handleChange}
                  />
                </div>

                {questionOuiNon(
                  "antecedent1",
                  "Y a-t-il des cas de maladies similaires dans votre famille restreinte ?"
                )}

                {questionOuiNon(
                  "antecedent2",
                  "Y a-t-il des cas de maladies similaires dans votre famille élargie ?"
                )}

                {questionOuiNon(
                  "calendrierVaccinal",
                  "Votre calendrier vaccinal est-il à jour ?"
                )}

              </>
            )}

            {/* =====================================
                ÉTAPE 7 : ÉVOLUTION ET EXAMENS
            ===================================== */}

            {step === 7 && (
              <>

                <div className={styles["form-group"]}>

                  <label>
                    Décrivez l'évolution de la maladie :
                  </label>

                  <textarea
                    name="evolutionMaladie"
                    value={form.evolutionMaladie}
                    onChange={handleChange}
                    placeholder="Expliquez comment la maladie a évolué et depuis combien de temps vous êtes malade."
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

            {/* =====================================
                NAVIGATION
            ===================================== */}

            <div className={styles["form-buttons"]}>

              {step > 1 && (

                <button
                  type="button"
                  onClick={prevStep}
                  disabled={loading || saved}
                >
                  Précédent
                </button>

              )}

              {step < TOTAL_STEPS ? (

                <button
                  type="button"
                  onClick={nextStep}
                  disabled={loading || saved}
                >
                  Suivant
                </button>

              ) : (

                <button
                  type="button"
                  onClick={handleSave}
                  disabled={loading || saved}
                >
                  {loading
                    ? "Enregistrement..."
                    : saved
                    ? "Enregistré"
                    : "Enregistrer"}
                </button>

              )}

            </div>

          </form>

        </>
      )}

      {/* ================================================
          MESSAGE
      ================================================= */}

      {message && (

        <div
          role="alert"
          aria-live="polite"
          style={{
            color:
              messageType === "error"
                ? "#cc0000"
                : "#155724",

            backgroundColor:
              messageType === "error"
                ? "#ffe6e6"
                : "#d4edda",

            border:
              messageType === "error"
                ? "1px solid #cc0000"
                : "1px solid #155724",

            padding: "16px",

            borderRadius: "8px",

            fontWeight: "bold",

            textAlign: "center",

            marginTop: "20px",

            lineHeight: "1.6",
          }}
        >
          {message}
        </div>

      )}

    </div>
  );
};

export default MedicalForm;