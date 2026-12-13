import { useState, useEffect, ChangeEvent } from "react";
import { useRouter } from "next/router";
import { onAuthStateChanged, User } from "firebase/auth";
import { getClientAuth } from "@/lib/firebase";
import axios from "axios";
import styles from "@/styles/Form.module.css";

const TOTAL_STEPS = 4;

// =====================================================
// TYPES
// =====================================================

interface MedicalFormData {
  sexe: string;
  age: string;
  poids: string;
  taille: string;
  temperature: string;

  parlerTeste: string;
  parlerEco: string;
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
  diabete2: string;
  hypertension: string;
  asthme: string;
  profession: string;
  fumer: string;
  alchool: string;
  interventionChirurgicale: string;

  dateregles: string;
  parlerVentre: string;
  parlerNause: string;
  parlerSaignema: string;
  saignementVagin: string;
  ExpliGrossesseNE: string;

  dateregle: string;
  precisionRisque: string;
  detailMaladie: string;
  autreMaladie2: string;

  interrogatoire2: string;
  volumeVentre: string;

  mvmventr: string;
  mvmventre: string;

  tension2: string;
  tension: string;

  autresymptome2: string;
  autresymptome: string;

  gonflementPied: string;
  gonflementPieds: string;

  examen: string;
  examens: string;
}

interface CPNResponse {
  success: boolean;
  message: string;
  id: string;
  ficheNumero: string;
  grossesseId: string;
  trimeestre: string;
  specialite: string;
}

// =====================================================
// FORMULAIRE INITIAL
// =====================================================

const initialForm: MedicalFormData = {
  sexe: "",
  age: "",
  poids: "",
  taille: "",
  temperature: "",

  parlerTeste: "",
  parlerEco: "",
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
  diabete2: "",
  hypertension: "",
  asthme: "",
  profession: "",
  fumer: "",
  alchool: "",
  interventionChirurgicale: "",

  dateregles: "",
  parlerVentre: "",
  parlerNause: "",
  parlerSaignema: "",
  saignementVagin: "",
  ExpliGrossesseNE: "",

  dateregle: "",
  precisionRisque: "",
  detailMaladie: "",
  autreMaladie2: "",

  interrogatoire2: "",
  volumeVentre: "",

  mvmventr: "",
  mvmventre: "",

  tension2: "",
  tension: "",

  autresymptome2: "",
  autresymptome: "",

  gonflementPied: "",
  gonflementPieds: "",

  examen: "",
  examens: "",
};

// =====================================================
// COMPOSANT PRINCIPAL
// =====================================================

const MedicalForm = () => {
  const router = useRouter();

  // =====================================================
  // IDENTIFIANT DE LA GROSSESSE
  // =====================================================

  const grossesseId =
    typeof router.query.grossesseId === "string"
      ? router.query.grossesseId
      : "";

  // =====================================================
  // ÉTATS
  // =====================================================

  const [user, setUser] = useState<User | null>(null);

  const [form, setForm] =
    useState<MedicalFormData>(initialForm);

  const [step, setStep] = useState(1);

  const [loading, setLoading] = useState(false);
  const [loadingPage, setLoadingPage] = useState(true);
  const [saved, setSaved] = useState(false);

  const [message, setMessage] = useState("");

  const [messageType, setMessageType] = useState<
    "error" | "success"
  >("error");

  const [restored, setRestored] = useState(false);
  const [formMasque, setFormMasque] = useState(false);

  const [brouillonDisponible, setBrouillonDisponible] =
    useState(false);

  const [brouillon, setBrouillon] =
    useState<MedicalFormData | null>(null);

  const [etapeBrouillon, setEtapeBrouillon] = useState(1);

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
  // VÉRIFICATION DE LA GROSSESSE
  // =====================================================

  useEffect(() => {
    if (!router.isReady) return;

    if (!grossesseId) {
      router.replace("/blog/resultats");
    }
  }, [router.isReady, grossesseId, router]);

  // =====================================================
  // CLÉS LOCALSTORAGE
  // =====================================================

  const grossesseKey = grossesseId
    ? encodeURIComponent(grossesseId)
    : "";

  const formKey =
    user && grossesseKey
      ? `formData_trimestreCPN3_${user.uid}_${grossesseKey}`
      : "";

  const stepKey =
    user && grossesseKey
      ? `formStep_trimestreCPN3_${user.uid}_${grossesseKey}`
      : "";

  const activeFormKey = formKey
    ? `${formKey}_active`
    : "";

  const activeStepKey = stepKey
    ? `${stepKey}_active`
    : "";

  // =====================================================
  // RESTAURATION DU FORMULAIRE ET DU BROUILLON
  // =====================================================

  useEffect(() => {
    if (
      !user ||
      !router.isReady ||
      !grossesseId
    ) {
      return;
    }

    try {
      const activeForm =
        localStorage.getItem(activeFormKey);

      const activeStep =
        localStorage.getItem(activeStepKey);

      const archivedForm =
        localStorage.getItem(formKey);

      const archivedStep =
        localStorage.getItem(stepKey);

      if (activeForm) {
        const parsedForm = JSON.parse(
          activeForm
        ) as Partial<MedicalFormData>;

        setForm({
          ...initialForm,
          ...parsedForm,
        });

        if (activeStep) {
          const parsedStep = parseInt(activeStep, 10);

          if (
            parsedStep >= 1 &&
            parsedStep <= TOTAL_STEPS
          ) {
            setStep(parsedStep);
          }
        }
      } else if (archivedForm) {
        const parsedForm = JSON.parse(
          archivedForm
        ) as Partial<MedicalFormData>;

        setBrouillon({
          ...initialForm,
          ...parsedForm,
        });

        setBrouillonDisponible(true);

        if (archivedStep) {
          const parsedStep = parseInt(archivedStep, 10);

          if (
            parsedStep >= 1 &&
            parsedStep <= TOTAL_STEPS
          ) {
            setEtapeBrouillon(parsedStep);
          }
        }
      } else {
        setForm(initialForm);
      }
    } catch (error) {
      console.error(
        "Erreur lors de la restauration du formulaire :",
        error
      );

      setForm(initialForm);
    } finally {
      setRestored(true);
      setPretPourSauvegarde(true);
    }
  }, [
    user,
    router.isReady,
    grossesseId,
    formKey,
    stepKey,
    activeFormKey,
    activeStepKey,
  ]);

  // =====================================================
  // SAUVEGARDE AUTOMATIQUE
  // =====================================================

  useEffect(() => {
    if (
      !user ||
      !restored ||
      !pretPourSauvegarde ||
      saved ||
      formMasque ||
      !activeFormKey ||
      !activeStepKey
    ) {
      return;
    }

    localStorage.setItem(
      activeFormKey,
      JSON.stringify(form)
    );

    localStorage.setItem(
      activeStepKey,
      step.toString()
    );
  }, [
    form,
    step,
    user,
    restored,
    pretPourSauvegarde,
    saved,
    formMasque,
    activeFormKey,
    activeStepKey,
  ]);

  // =====================================================
  // VÉRIFIER SI LE FORMULAIRE EST VIDE
  // =====================================================

  const formulaireEstVide = (
    data: MedicalFormData
  ): boolean => {
    return Object.values(data).every(
      (value) => value.trim() === ""
    );
  };

  // =====================================================
  // REPRENDRE UN BROUILLON
  // =====================================================

  const reprendreBrouillon = () => {
    if (!brouillon) return;

    setPretPourSauvegarde(false);

    setForm({
      ...initialForm,
      ...brouillon,
    });

    setStep(etapeBrouillon);

    setBrouillonDisponible(false);
    setBrouillon(null);

    setFormMasque(false);
    setMessage("");

    localStorage.setItem(
      activeFormKey,
      JSON.stringify(brouillon)
    );

    localStorage.setItem(
      activeStepKey,
      etapeBrouillon.toString()
    );

    localStorage.removeItem(formKey);
    localStorage.removeItem(stepKey);

    setPretPourSauvegarde(true);
  };

  // =====================================================
  // COMMENCER UN NOUVEAU FORMULAIRE
  // =====================================================

  const nouveauFormulaire = () => {
    setPretPourSauvegarde(false);

    setForm(initialForm);
    setStep(1);

    setBrouillonDisponible(false);
    setBrouillon(null);

    setFormMasque(false);
    setMessage("");

    localStorage.removeItem(activeFormKey);
    localStorage.removeItem(activeStepKey);

    localStorage.removeItem(formKey);
    localStorage.removeItem(stepKey);

    setPretPourSauvegarde(true);
  };

  // =====================================================
  // CONSERVER LE BROUILLON ET VIDER LE FORMULAIRE
  // =====================================================

  const viderChampsEtConserverBrouillon = () => {
    if (!user) return;

    localStorage.setItem(
      formKey,
      JSON.stringify(form)
    );

    localStorage.setItem(
      stepKey,
      step.toString()
    );

    setPretPourSauvegarde(false);

    setForm(initialForm);
    setStep(1);

    localStorage.removeItem(activeFormKey);
    localStorage.removeItem(activeStepKey);

    setFormMasque(true);
  };

  // =====================================================
  // GESTION DES CHANGEMENTS
  // =====================================================

  const handleChange = (
    e: ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement
    >
  ) => {
    const { name, value } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));

    setMessage("");
  };

  // =====================================================
  // VALIDATION DES ÉTAPES — CORRIGÉE
  // =====================================================

  const validateStep = (): boolean => {
    const requiredFields: Record<
      number,
      (keyof MedicalFormData)[]
    > = {
      1: [
        "poids",
        "taille",
        "temperature",
      ],

      2: [
        "tension2",
        "tension",
        "diabete2",
        "diabete",
      ],

      3: [
        "mvmventr",
        "mvmventre",
        "gonflementPied",
        "gonflementPieds",
      ],

      4: [
        "autresymptome2",
        "autresymptome",
        "examen",
        "examens",
      ],
    };

    const fields = requiredFields[step] || [];

    // Vérification des champs obligatoires
    const missingFields = fields.filter(
      (field) => !String(form[field] ?? "").trim()
    );

    if (missingFields.length > 0) {
      setMessage(
        "Veuillez remplir tous les champs obligatoires avant de continuer."
      );

      setMessageType("error");

      return false;
    }

    // Vérification uniquement des véritables champs numériques
    const numericFields: (
      keyof MedicalFormData
    )[] = [
      "poids",
      "taille",
      "temperature",
    ];

    for (const field of numericFields) {
      if (fields.includes(field)) {
        const valeurSaisie = String(form[field]).trim();

        // Accepter les nombres décimaux avec virgule ou point
        const valeurNormalisee = valeurSaisie.replace(",", ".");

        const value = Number(valeurNormalisee);

        if (
          !Number.isFinite(value) ||
          value <= 0
        ) {
          setMessage(
            "Veuillez saisir une valeur numérique valide et supérieure à zéro."
          );

          setMessageType("error");

          return false;
        }
      }
    }

    setMessage("");

    return true;
  };

  // =====================================================
  // NAVIGATION ENTRE LES ÉTAPES
  // =====================================================

  const nextStep = () => {
    if (!validateStep()) return;

    if (step < TOTAL_STEPS) {
      setStep((prev) => prev + 1);
      setMessage("");
    }
  };

  const prevStep = () => {
    if (step > 1) {
      setStep((prev) => prev - 1);
      setMessage("");
    }
  };

  // =====================================================
  // QUESTIONS OUI / NON
  // =====================================================

  const questionOuiNon = (
    name: keyof MedicalFormData,
    question: string
  ) => (
    <div className={styles["form-group"]}>
      <label>{question}</label>

      {["Oui", "Non"].map((option) => (
        <label key={option}>
          <input
            type="radio"
            name={name}
            value={option}
            checked={form[name] === option}
            onChange={handleChange}
          />

          {" "}
          {option}
        </label>
      ))}
    </div>
  );

  // =====================================================
  // ENREGISTREMENT DU CPN3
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

    if (!grossesseId) {
      setMessage(
        "Impossible d'identifier cette grossesse. Retournez à votre tableau de bord et sélectionnez la grossesse concernée."
      );

      setMessageType("error");

      return;
    }

    if (formulaireEstVide(form)) {
      setMessage(
        "Veuillez remplir le formulaire avant de l'enregistrer."
      );

      setMessageType("error");

      return;
    }

    if (!validateStep()) return;

    const auth = getClientAuth();
    const currentUser = auth.currentUser;

    if (!currentUser) {
      setMessage(
        "Votre session a expiré. Veuillez vous reconnecter."
      );

      setMessageType("error");

      return;
    }

    setLoading(true);
    setMessage("");

    try {
      const token = await currentUser.getIdToken();

      const finalData = {
        ...form,

        trimeestre: "Troisième",

        grossesseId,
      };

      const response = await axios.post<CPNResponse>(
        "/api/apiConsultationCPN",
        finalData,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      );

      if (!response.data.success) {
        throw new Error(
          response.data.message ||
            "L'enregistrement a échoué."
        );
      }

      if (
        response.data.grossesseId !== grossesseId
      ) {
        throw new Error(
          "L'identifiant de grossesse retourné par le serveur ne correspond pas à la grossesse sélectionnée."
        );
      }

      setSaved(true);

      // Suppression des brouillons
      localStorage.removeItem(activeFormKey);
      localStorage.removeItem(activeStepKey);

      localStorage.removeItem(formKey);
      localStorage.removeItem(stepKey);

      setMessage(
        `Votre troisième consultation prénatale a été enregistrée avec succès ! Numéro de fiche : ${
          response.data.ficheNumero || "non communiqué"
        }.`
      );

      setMessageType("success");

      // Redirection vers le tableau de bord
      setTimeout(() => {
        router.push("/blog/resultats");
      }, 2500);

    } catch (error: unknown) {
      console.error(
        "Erreur de sauvegarde :",
        error
      );

      viderChampsEtConserverBrouillon();

      if (axios.isAxiosError(error)) {
        const status = error.response?.status;

        const apiMessage =
          error.response?.data?.message ||
          error.response?.data?.error;

        if (status === 403) {
          setMessage(
            apiMessage ||
              "Vous n'êtes pas autorisé à effectuer cette consultation."
          );

        } else if (status === 401) {
          setMessage(
            "Votre session a expiré. Veuillez vous reconnecter."
          );

        } else if (status === 400) {
          setMessage(
            apiMessage ||
              "Certaines informations fournies sont invalides."
          );

        } else if (status === 404) {
          setMessage(
            apiMessage ||
              "Cette grossesse est introuvable ou ne vous appartient pas."
          );

        } else if (status === 409) {
          setMessage(
            apiMessage ||
              "Le troisième trimestre a déjà été enregistré pour cette grossesse."
          );

        } else if (status === 500) {
          setMessage(
            apiMessage ||
              "Une erreur est survenue sur le serveur. Réessayez plus tard."
          );

        } else if (!error.response) {
          setMessage(
            "Impossible de contacter le serveur. Vérifiez votre connexion Internet."
          );

        } else {
          setMessage(
            apiMessage ||
              "Une erreur inattendue est survenue."
          );
        }

      } else if (error instanceof Error) {
        setMessage(error.message);

      } else {
        setMessage(
          "Une erreur inattendue est survenue pendant l'enregistrement."
        );
      }

      setMessageType("error");

    } finally {
      setLoading(false);
    }
  };

  // =====================================================
  // AFFICHAGE DES ÉTATS DE CHARGEMENT
  // =====================================================

  if (
    loadingPage ||
    !router.isReady ||
    !restored
  ) {
    return <p>Chargement de votre formulaire...</p>;
  }

  if (!user) {
    return <p>Redirection en cours...</p>;
  }

  if (!grossesseId) {
    return (
      <p>
        Identifiant de grossesse manquant. Redirection vers
        votre tableau de bord...
      </p>
    );
  }

  // =====================================================
  // AFFICHAGE DU FORMULAIRE
  // =====================================================

  return (
    <div className={styles["form-container"]}>
      <h2>
        Consultation Prénatale - Troisième Trimestre
      </h2>

      {/* BROUILLON DISPONIBLE */}

      {brouillonDisponible && (
        <div className={styles.brouillonContainer}>
          <div className={styles.brouillonHeader}>
            <h3>
              Un formulaire non terminé a été retrouvé
            </h3>
          </div>

          <div className={styles.brouillonInfo}>
            Vous avez un formulaire précédemment commencé
            à l'étape {etapeBrouillon} sur {TOTAL_STEPS}.
          </div>

          <div className={styles.brouillonActions}>
            <button
              type="button"
              className={styles.btnReprendre}
              onClick={reprendreBrouillon}
            >
              Reprendre le formulaire
            </button>

            <button
              type="button"
              className={styles.btnNouveau}
              onClick={nouveauFormulaire}
            >
              Commencer un nouveau formulaire
            </button>
          </div>
        </div>
      )}

      {!formMasque && !brouillonDisponible && (
        <>
          <p>
            Étape {step} sur {TOTAL_STEPS}
          </p>

          <form>
            {/* ÉTAPE 1 : CONSTANTES PHYSIQUES */}

            {step === 1 && (
              <>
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
              </>
            )}

            {/* ÉTAPE 2 : HYPERTENSION ET DIABÈTE */}

            {step === 2 && (
              <>
                {questionOuiNon(
                  "tension2",
                  "Aviez-vous une hypertension au cours de la grossesse ?"
                )}

                <div className={styles["form-group"]}>
                  <label>
                    Si oui pouvez-vous nous en parler :
                  </label>

                  <input
                    type="text"
                    name="tension"
                    value={form.tension}
                    onChange={handleChange}
                    required
                  />
                </div>

                {questionOuiNon(
                  "diabete2",
                  "Aviez-vous développé du diabète au cours de la grossesse ?"
                )}

                <div className={styles["form-group"]}>
                  <label>
                    Si oui pouvez-vous nous en parler :
                  </label>

                  <input
                    type="text"
                    name="diabete"
                    value={form.diabete}
                    onChange={handleChange}
                    required
                  />
                </div>
              </>
            )}

            {/* ÉTAPE 3 : MOUVEMENTS DU BÉBÉ ET GONFLEMENTS */}

            {step === 3 && (
              <>
                {questionOuiNon(
                  "mvmventr",
                  "Pouvez-vous nous dire si vous sentez les mouvements du bébé ?"
                )}

                <div className={styles["form-group"]}>
                  <label>
                    Si non pouvez-vous nous expliquer en détail :
                  </label>

                  <input
                    type="text"
                    name="mvmventre"
                    value={form.mvmventre}
                    onChange={handleChange}
                    required
                  />
                </div>

                {questionOuiNon(
                  "gonflementPied",
                  "Avez-vous des gonflements des pieds qui sont survenus au cours de la grossesse ?"
                )}

                <div className={styles["form-group"]}>
                  <label>
                    Si oui pouvez-vous en parler :
                  </label>

                  <input
                    type="text"
                    name="gonflementPieds"
                    value={form.gonflementPieds}
                    onChange={handleChange}
                    required
                  />
                </div>
              </>
            )}

            {/* ÉTAPE 4 : AUTRES SYMPTÔMES ET EXAMENS */}

            {step === 4 && (
              <>
                {questionOuiNon(
                  "autresymptome2",
                  "Avez-vous des vertiges, maux de tête, des palpitations ou des douleurs au niveau du bas-ventre ou d'autres symptômes à préciser ?"
                )}

                <div className={styles["form-group"]}>
                  <label>
                    Si oui veuillez nous préciser :
                  </label>

                  <input
                    type="text"
                    name="autresymptome"
                    value={form.autresymptome}
                    onChange={handleChange}
                    required
                  />
                </div>

                {questionOuiNon(
                  "examen",
                  "Avez-vous fait une échographie ou un autre examen au cours des trois derniers mois de la grossesse ?"
                )}

                <div className={styles["form-group"]}>
                  <label>
                    Si oui veuillez nous préciser et expliquer :
                  </label>

                  <input
                    type="text"
                    name="examens"
                    value={form.examens}
                    onChange={handleChange}
                    required
                  />
                </div>
              </>
            )}

            {/* BOUTONS DE NAVIGATION */}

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
                    : "Enregistrer"}
                </button>
              )}
            </div>
          </form>
        </>
      )}

      {/* MESSAGE DE SUCCÈS OU D'ERREUR */}

      {message && (
        <div
          role="alert"
          aria-live="polite"
          style={{
            color:
              messageType === "success"
                ? "#155724"
                : "#721c24",

            backgroundColor:
              messageType === "success"
                ? "#d4edda"
                : "#f8d7da",

            border:
              messageType === "success"
                ? "1px solid #c3e6cb"
                : "1px solid #f5c6cb",

            padding: "16px",
            borderRadius: "8px",
            fontWeight: "bold",
            textAlign: "center",
            marginTop: "20px",
            lineHeight: 1.6,
          }}
        >
          {message}
        </div>
      )}
    </div>
  );
};

export default MedicalForm;