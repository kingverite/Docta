import { useState, useEffect } from "react";
import { useRouter } from "next/router";
import { getClientAuth } from "@/lib/firebase";
import { onAuthStateChanged, User } from "firebase/auth";
import axios from "axios";
import styles from "@/styles/Form.module.css";

const TOTAL_STEPS = 4;

interface MedicalForm {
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
evolutionMaladie: string;
PressionArterielle: string;
}

const initialForm: MedicalForm = {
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
evolutionMaladie: "",
PressionArterielle: "",
};

const MedicalFormU = () => {
const router = useRouter();

const [form, setForm] = useState<MedicalForm>(initialForm);
const [step, setStep] = useState(1);

const [user, setUser] = useState<User | null>(null);
const [authLoading, setAuthLoading] = useState(true);

const [loading, setLoading] = useState(false);
const [saved, setSaved] = useState(false);
const [message, setMessage] = useState("");

// =====================================
// 1. AUTHENTIFICATION FIREBASE
// =====================================

useEffect(() => {
const auth = getClientAuth();

const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
  setUser(currentUser);
  setAuthLoading(false);

  if (!currentUser) {
    router.push("/blog/loginForm");
  }
});

return () => unsubscribe();

}, [router]);

// =====================================
// 2. CLÉ DE SAUVEGARDE PAR UTILISATEUR
// =====================================

const storageKey = user
? "formData_urgence_${user.uid}"
: null;

const stepStorageKey = user
? "formStep_urgence_${user.uid}"
: null;

// =====================================
// 3. RESTAURATION DES DONNÉES
// =====================================

useEffect(() => {
if (!storageKey || !stepStorageKey) return;

try {
  const savedForm = localStorage.getItem(storageKey);
  const savedStep = localStorage.getItem(stepStorageKey);

  if (savedForm) {
    const parsedForm = JSON.parse(savedForm);

    setForm({
      ...initialForm,
      ...parsedForm,
    });
  } else {
    setForm(initialForm);
  }

  if (savedStep) {
    const parsedStep = Number(savedStep);

    if (
      Number.isInteger(parsedStep) &&
      parsedStep >= 1 &&
      parsedStep <= TOTAL_STEPS
    ) {
      setStep(parsedStep);
    }
  } else {
    setStep(1);
  }
} catch (error) {
  console.error("Erreur de restauration du formulaire :", error);

  setForm(initialForm);
  setStep(1);
}

}, [storageKey, stepStorageKey]);

// =====================================
// 4. SAUVEGARDE AUTOMATIQUE
// =====================================

useEffect(() => {
if (!storageKey || !stepStorageKey) return;

localStorage.setItem(storageKey, JSON.stringify(form));
localStorage.setItem(stepStorageKey, step.toString());

}, [form, step, storageKey, stepStorageKey]);

// =====================================
// 5. MODIFICATION DES CHAMPS
// =====================================

const handleChange = (
e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
) => {
const { name, value } = e.target;

setForm((previous) => ({
  ...previous,
  [name]: value,
}));

setMessage("");

};

// =====================================
// 6. VALIDATION DES ÉTAPES
// =====================================

const validateStep = () => {
let champs: string[] = [];

if (step === 1) {
  champs = [
    "sexe",
    "age",
    "poids",
    "taille",
    "temperature",
  ];
}

if (step === 2) {
  champs = ["pays", "ville"];
}

if (step === 3) {
  champs = ["PressionArterielle"];
}

if (step === 4) {
  champs = ["probleme", "evolutionMaladie"];
}

for (const champ of champs) {
  const value = form[champ as keyof MedicalForm];

  if (!value.trim()) {
    setMessage("Veuillez remplir tous les champs obligatoires.");
    return false;
  }
}

if (step === 1) {
  const age = Number(form.age);
  const poids = Number(form.poids);
  const taille = Number(form.taille);
  const temperature = Number(form.temperature);

  if (
    !Number.isFinite(age) ||
    age < 0 ||
    !Number.isFinite(poids) ||
    poids <= 0 ||
    !Number.isFinite(taille) ||
    taille <= 0 ||
    !Number.isFinite(temperature) ||
    temperature <= 0
  ) {
    setMessage("Veuillez vérifier les valeurs médicales saisies.");
    return false;
  }
}

if (step === 3) {
  if (
    form.frequenceCardiaque &&
    (!Number.isFinite(Number(form.frequenceCardiaque)) ||
      Number(form.frequenceCardiaque) < 0)
  ) {
    setMessage("Fréquence cardiaque invalide.");
    return false;
  }

  if (
    form.saturationOxygene &&
    (!Number.isFinite(Number(form.saturationOxygene)) ||
      Number(form.saturationOxygene) < 0 ||
      Number(form.saturationOxygene) > 100)
  ) {
    setMessage("La saturation en oxygène doit être comprise entre 0 et 100.");
    return false;
  }
}

setMessage("");
return true;

};

// =====================================
// 7. NAVIGATION
// =====================================

const nextStep = () => {
if (!validateStep()) return;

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

// =====================================
// 8. ENREGISTREMENT
// =====================================

const handleSave = async () => {
if (loading || !user) return;

if (!validateStep()) return;

setLoading(true);
setMessage("");

try {
  const token = await user.getIdToken();

  const finalData = {
        ...form,
        specialite: "Urgence",
      };

  const response = await axios.post(
    "/api/apiConsultation",
    finalData,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  setSaved(true);

  if (storageKey) {
    localStorage.removeItem(storageKey);
  }

  if (stepStorageKey) {
    localStorage.removeItem(stepStorageKey);
  }

  setForm(initialForm);
  setStep(1);

  setMessage(
    `Votre consultation a été enregistrée. Numéro de fiche : ${response.data.ficheNumero}`
  );

  // Conservation de la redirection .
  setTimeout(() => {
    router.push("/blog/resultats");
  }, 3000);

} catch (error: any) {
  console.error("Erreur de sauvegarde :", error);

  setMessage(
    error.response?.data?.error ||
      "Une erreur est survenue lors de l'enregistrement."
  );

  setSaved(false);
} finally {
  setLoading(false);
}

};

// =====================================
// 9. ATTENTE AUTHENTIFICATION
// =====================================

if (authLoading) {
return (
<div className={styles["form-container"]}>
Vérification de votre connexion...
</div>
);
}

if (!user) {
return (
<div className={styles["form-container"]}>
Redirection vers la connexion...
</div>
);
}

// =====================================
// 10. INTERFACE
// =====================================

return (
<div className={styles["form-container"]}>

  <h2>Formulaire médical d'urgence</h2>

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
            min="0"
            value={form.age}
            onChange={handleChange}
          />
        </div>

        <div className={styles["form-group"]}>
          <label>Poids (Kg) :</label>

          <input
            type="number"
            name="poids"
            min="0"
            step="any"
            value={form.poids}
            onChange={handleChange}
          />
        </div>

        <div className={styles["form-group"]}>
          <label>Taille (Cm) :</label>

          <input
            type="number"
            name="taille"
            min="0"
            step="any"
            value={form.taille}
            onChange={handleChange}
          />
        </div>

        <div className={styles["form-group"]}>
          <label>Température (°C) :</label>

          <input
            type="number"
            name="temperature"
            min="0"
            step="any"
            value={form.temperature}
            onChange={handleChange}
          />
        </div>
      </>
    )}

    {/* ÉTAPE 2 */}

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
      </>
    )}

    {/* ÉTAPE 3 */}

    {step === 3 && (
      <>
        <div className={styles["form-group"]}>
          <label>Fréquence cardiaque (BPM) :</label>

          <input
            type="number"
            name="frequenceCardiaque"
            min="0"
            placeholder="Facultatif"
            value={form.frequenceCardiaque}
            onChange={handleChange}
          />
        </div>

        <div className={styles["form-group"]}>
          <label>Saturation en oxygène (%) :</label>

          <input
            type="number"
            name="saturationOxygene"
            min="0"
            max="100"
            placeholder="Facultatif"
            value={form.saturationOxygene}
            onChange={handleChange}
          />
        </div>

        <div className={styles["form-group"]}>
          <label>Pression artérielle :</label>

          <input
            type="text"
            name="PressionArterielle"
            placeholder="Exemple : 120/80"
            value={form.PressionArterielle}
            onChange={handleChange}
          />
        </div>
      </>
    )}

    {/* ÉTAPE 4 */}

    {step === 4 && (
      <>
        <div className={styles["form-group"]}>
          <label>Quel est votre principal problème ?</label>

          <textarea
            name="probleme"
            value={form.probleme}
            onChange={handleChange}
          />
        </div>

        <div className={styles["form-group"]}>
          <label>
            Comment votre maladie a-t-elle évolué ?
          </label>

          <textarea
            name="evolutionMaladie"
            value={form.evolutionMaladie}
            onChange={handleChange}
          />
        </div>
      </>
    )}

    {/* MESSAGE */}

    {message && (
      <p
        className={
          saved
            ? styles["success-message"]
            : undefined
        }
        style={{
          color: saved ? "green" : "red",
          marginTop: 15,
        }}
      >
        {message}
      </p>
    )}

    {/* BOUTONS */}

    <div className={styles["form-buttons"]}>

      {step > 1 && (
        <button
          type="button"
          onClick={prevStep}
          disabled={loading}
        >
          Précédent
        </button>
      )}

      {step < TOTAL_STEPS ? (
        <button
          type="button"
          onClick={nextStep}
          disabled={loading}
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
</div>

);
};

export default MedicalFormU;