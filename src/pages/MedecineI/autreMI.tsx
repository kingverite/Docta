import { useState, useEffect, ChangeEvent } from "react";
import { useRouter } from "next/router";
import { onAuthStateChanged, User } from "firebase/auth";
import { getClientAuth } from "@/lib/firebase";
import axios from "axios";
import styles from "@/styles/Form.module.css";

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

const MedicalForm = () => {
  const router = useRouter();

  const [user, setUser] = useState<User | null>(null);
  const [form, setForm] = useState<MedicalFormData>(initialForm);

  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [loadingPage, setLoadingPage] = useState(true);
  const [saved, setSaved] = useState(false);

  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"error" | "success">("error");

  const [restored, setRestored] = useState(false);
  const [formMasque, setFormMasque] = useState(false);

  const [brouillonDisponible, setBrouillonDisponible] = useState(false);
  const [brouillon, setBrouillon] = useState<MedicalFormData | null>(null);
  const [etapeBrouillon, setEtapeBrouillon] = useState(1);

  const [pretPourSauvegarde, setPretPourSauvegarde] = useState(false);

  // =====================================================
  // AUTHENTIFICATION FIREBASE
  // =====================================================

  useEffect(() => {
    const auth = getClientAuth();

    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (!currentUser) {
        setUser(null);
        setLoadingPage(false);
        router.replace("/blog/loginForm");
        return;
      }

      setUser(currentUser);
      setLoadingPage(false);
    });

    return () => unsubscribe();
  }, [router]);

  // =====================================================
  // CLÉS LOCALSTORAGE PROPRES À CHAQUE UTILISATEUR
  // =====================================================

  const formKey = user ? `formData_autre_${user.uid}` : "";
  const stepKey = user ? `formStep_autre_${user.uid}` : "";

  const activeFormKey = user ? `${formKey}_active` : "";
  const activeStepKey = user ? `${stepKey}_active` : "";

  // =====================================================
  // RESTAURATION DU FORMULAIRE ET DU BROUILLON
  // =====================================================

  useEffect(() => {
    if (!user) return;

    try {
      const activeForm = localStorage.getItem(activeFormKey);
      const activeStep = localStorage.getItem(activeStepKey);

      const archivedForm = localStorage.getItem(formKey);
      const archivedStep = localStorage.getItem(stepKey);

      if (activeForm) {
        const parsedForm = JSON.parse(activeForm) as MedicalFormData;

        setForm({ ...initialForm, ...parsedForm });

        if (activeStep) {
          const parsedStep = parseInt(activeStep, 10);

          if (parsedStep >= 1 && parsedStep <= TOTAL_STEPS) {
            setStep(parsedStep);
          }
        }
      } else if (archivedForm) {
        const parsedForm = JSON.parse(archivedForm) as MedicalFormData;

        setBrouillon({ ...initialForm, ...parsedForm });
        setBrouillonDisponible(true);

        if (archivedStep) {
          const parsedStep = parseInt(archivedStep, 10);

          if (parsedStep >= 1 && parsedStep <= TOTAL_STEPS) {
            setEtapeBrouillon(parsedStep);
          }
        }
      } else {
        setForm(initialForm);
      }
    } catch (error) {
      console.error("Erreur lors de la restauration du formulaire :", error);
      setForm(initialForm);
    } finally {
      setRestored(true);
      setPretPourSauvegarde(true);
    }
  }, [user, formKey, stepKey, activeFormKey, activeStepKey]);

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

    localStorage.setItem(activeFormKey, JSON.stringify(form));
    localStorage.setItem(activeStepKey, step.toString());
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

  const formulaireEstVide = (data: MedicalFormData): boolean => {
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

    setForm({ ...initialForm, ...brouillon });
    setStep(etapeBrouillon);

    setBrouillonDisponible(false);
    setBrouillon(null);

    setFormMasque(false);
    setMessage("");

    localStorage.setItem(activeFormKey, JSON.stringify(brouillon));
    localStorage.setItem(activeStepKey, etapeBrouillon.toString());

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
    setFormMasque(false);
    setMessage("");

    localStorage.removeItem(activeFormKey);
    localStorage.removeItem(activeStepKey);

    setPretPourSauvegarde(true);
  };

  // =====================================================
  // CONSERVER LE BROUILLON ET VIDER LE FORMULAIRE
  // =====================================================

  const viderChampsEtConserverBrouillon = () => {
    if (!user) return;

    localStorage.setItem(formKey, JSON.stringify(form));
    localStorage.setItem(stepKey, step.toString());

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
    e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));

    setMessage("");
  };

  // =====================================================
  // VALIDATION DES ÉTAPES
  // =====================================================

  const validateStep = (): boolean => {
    const requiredFields: Record<number, (keyof MedicalFormData)[]> = {
      1: ["sexe", "age", "poids", "taille", "temperature"],
      2: ["pays", "ville", "profession", "probleme"],
      3: ["PressionArterielle"],
      4: ["fumer", "alchool", "conseil"],
      5: ["tuberculose", "diabete", "hypertension", "asthme"],
      6: [
        "allergies",
        "antecedent1",
        "antecedent2",
        "calendrierVaccinal",
      ],
      7: ["evolutionMaladie"],
    };

    const fields = requiredFields[step] || [];

    const missingFields = fields.filter(
      (field) => !String(form[field]).trim()
    );

    if (missingFields.length > 0) {
      setMessage("Veuillez remplir tous les champs obligatoires avant de continuer.");
      setMessageType("error");
      return false;
    }

    const numericFields: (keyof MedicalFormData)[] = [
      "age",
      "poids",
      "taille",
      "temperature",
    ];

    for (const field of numericFields) {
      if (fields.includes(field)) {
        const value = Number(form[field]);

        if (isNaN(value) || value <= 0) {
          setMessage("Veuillez saisir une valeur numérique valide et supérieure à zéro.");
          setMessageType("error");
          return false;
        }
      }
    }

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
          {" "}{option}
        </label>
      ))}
    </div>
  );

  // =====================================================
  // ENREGISTREMENT
  // =====================================================

  const handleSave = async () => {
    if (loading || saved || formMasque || brouillonDisponible) return;

    if (formulaireEstVide(form)) {
      setMessage("Veuillez remplir le formulaire avant de l'enregistrer.");
      setMessageType("error");
      return;
    }

    if (!validateStep()) return;

    if (!user) {
      setMessage("Votre session a expiré. Veuillez vous reconnecter.");
      setMessageType("error");
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      const token = await user.getIdToken();

      const finalData = {
        ...form,
        specialite: "autre",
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

      if (!response.data.success) {
        throw new Error(
          response.data.message || "L'enregistrement a échoué."
        );
      }

      setSaved(true);

      localStorage.removeItem(activeFormKey);
      localStorage.removeItem(activeStepKey);

      // Conserver le formulaire dans les brouillons archivés
      // selon la logique des autres pages.

      setMessage(
        `Votre formulaire a été enregistré avec succès ! Numéro de fiche : ${
          response.data.ficheNumero || "non communiqué"
        }.`
      );

      setMessageType("success");

      setTimeout(() => {
        router.push("/blog/loginForm");
      }, 3000);

    } catch (error: unknown) {
      console.error("Erreur de sauvegarde :", error);

      viderChampsEtConserverBrouillon();

      if (axios.isAxiosError(error)) {
        const status = error.response?.status;
        const apiMessage = error.response?.data?.message;

        if (status === 403) {
          setMessage(
            apiMessage || "Vous n'êtes pas autorisé à effectuer cette consultation."
          );
          setFormMasque(true);
        } else if (status === 401) {
          setMessage(
            "Votre session a expiré. Veuillez vous reconnecter."
          );
        } else if (status === 400) {
          setMessage(
            apiMessage || "Certaines informations fournies sont invalides."
          );
        } else if (status === 500) {
          setMessage(
            apiMessage || "Une erreur est survenue sur le serveur. Réessayez plus tard."
          );
        } else if (!error.response) {
          setMessage(
            "Impossible de contacter le serveur. Vérifiez votre connexion Internet."
          );
        } else {
          setMessage(
            apiMessage || "Une erreur inattendue est survenue."
          );
        }
      } else if (error instanceof Error) {
        setMessage(error.message);
      } else {
        setMessage("Une erreur inattendue est survenue pendant l'enregistrement.");
      }

      setMessageType("error");
    } finally {
      setLoading(false);
    }
  };

  // =====================================================
  // AFFICHAGE DES ÉTATS DE CHARGEMENT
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
  // AFFICHAGE DU FORMULAIRE
  // =====================================================

  return (
    <div className={styles["form-container"]}>
      <h2>Formulaire Médical</h2>

      {/* =================================================
          BROUILLON DISPONIBLE
      ================================================= */}

      {brouillonDisponible && (
        <div className={styles.brouillonContainer}>
          <div className={styles.brouillonHeader}>
            <h3>Un formulaire non terminé a été retrouvé</h3>
          </div>

          <div className={styles.brouillonInfo}>
            Vous avez un formulaire précédemment commencé à l'étape{" "}
            {etapeBrouillon} sur {TOTAL_STEPS}.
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
            {/* =================================================
                ÉTAPE 1 : INFORMATIONS PERSONNELLES
            ================================================= */}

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

            {/* =================================================
                ÉTAPE 2 : LOCALISATION ET PROBLÈME
            ================================================= */}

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
                    Dictez-nous quels sont les problèmes auxquels vous voulez avoir conseil :
                  </label>

                  <textarea
                    name="probleme"
                    value={form.probleme}
                    onChange={handleChange}
                  />
                </div>
              </>
            )}

            {/* =================================================
                ÉTAPE 3 : ANTÉCÉDENTS CHIRURGICAUX ET CONSTANTES
            ================================================= */}

            {step === 3 && (
              <>
                <div className={styles["form-group"]}>
                  <label>
                    Aviez-vous déjà été opéré (interventions chirurgicales) ?
                  </label>

                  <textarea
                    name="interventionChirurgicale"
                    value={form.interventionChirurgicale}
                    onChange={handleChange}
                    placeholder="Si Oui, laquelle ? Chirurgicales banales, Chirurgicales viscérales, fractures à préciser"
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

            {/* =================================================
                ÉTAPE 4 : HABITUDES DE VIE
            ================================================= */}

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

            {/* =================================================
                ÉTAPE 5 : ANTÉCÉDENTS MÉDICAUX
            ================================================= */}

            {step === 5 && (
              <>
                {questionOuiNon(
                  "tuberculose",
                  "Aviez-vous eu de la tuberculose dans le passé ?"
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

            {/* =================================================
                ÉTAPE 6 : ALLERGIES ET ANTÉCÉDENTS FAMILIAUX
            ================================================= */}

            {step === 6 && (
              <>
                <div className={styles["form-group"]}>
                  <label>
                    Si vous aviez eu des maladies précitées dans le passé,
                    quels sont les médicaments, aliments et autres auxquels
                    vous êtes allergique ?
                  </label>

                  <textarea
                    name="allergies"
                    value={form.allergies}
                    onChange={handleChange}
                  />
                </div>

                {questionOuiNon(
                  "antecedent1",
                  "Y a-t-il des cas de maladie similaires dans votre famille restreinte ?"
                )}

                {questionOuiNon(
                  "antecedent2",
                  "Y a-t-il des cas de maladie similaires dans votre famille élargie ?"
                )}

                {questionOuiNon(
                  "calendrierVaccinal",
                  "Votre calendrier vaccinal est-il à jour ?"
                )}
              </>
            )}

            {/* =================================================
                ÉTAPE 7 : ÉVOLUTION ET EXAMENS MÉDICAUX
            ================================================= */}

            {step === 7 && (
              <>
                <div className={styles["form-group"]}>
                  <p>Décrivez l'évolution de la maladie :</p>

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

            {/* =================================================
                BOUTONS DE NAVIGATION
            ================================================= */}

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
                  {loading ? "Enregistrement..." : "Enregistrer"}
                </button>
              )}
            </div>
          </form>
        </>
      )}

      {/* =================================================
          MESSAGE DE SUCCÈS OU D'ERREUR
      ================================================= */}

      {message && (
        <div
          role="alert"
          aria-live="polite"
          style={{
            color: messageType === "success" ? "#155724" : "#721c24",
            backgroundColor:
              messageType === "success" ? "#d4edda" : "#f8d7da",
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