import React from "react";
import Link from "next/link";

export default function Home() {
  return (
    <div
      style={{
        minHeight: "100vh",
        width: "100%",
        background: "#f4f7fb",
        backgroundColor: "#f4f7fb",
        backgroundImage: "none",
        fontFamily: "Arial, sans-serif",
        color: "#172b4d",
        position: "relative",
        isolation: "isolate",
      }}
    >
      {/* HEADER */}
      <header
        style={{
          background: "#ffffff",
          backgroundImage: "none",
          padding: "18px 7%",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          boxShadow: "0 2px 10px rgba(0,0,0,0.05)",
          position: "relative",
          zIndex: 1,
        }}
      >
        <h2
          style={{
            color: "#1769aa",
            margin: 0,
            fontSize: "23px",
          }}
        >
          Medical<span style={{ color: "#20b486" }}>Council</span><span style={{ color: "rgb(9, 224, 252)" }}>Online</span>
        </h2>

        <Link
          href="/blog/loginForm"
          style={{
            background: "#1769aa",
            color: "#ffffff",
            padding: "11px 20px",
            borderRadius: "7px",
            textDecoration: "none",
            fontWeight: 600,
            fontSize: "14px",
          }}
        >
          Connexion
        </Link>
      </header>

      {/* HERO */}
      <main>
        <section
          style={{
            padding: "75px 20px",
            textAlign: "center",
            background: "linear-gradient(135deg, #eaf4ff, #f4f7fb)",
            backgroundImage: "linear-gradient(135deg, #eaf4ff, #f4f7fb)",
            position: "relative",
            zIndex: 1,
          }}
        >
          <div
            style={{
              maxWidth: "800px",
              margin: "0 auto",
            }}
          >
            <div
              style={{
                display: "inline-block",
                background: "#d9f5ed",
                color: "#138765",
                padding: "9px 17px",
                borderRadius: "30px",
                fontSize: "13px",
                fontWeight: 600,
                marginBottom: "20px",
              }}
            >
              Votre santé, notre priorité
            </div>

            <h1
              style={{
                fontSize: "clamp(30px, 5vw, 48px)",
                lineHeight: 1.2,
                margin: "0 0 20px",
                fontWeight: 800,
              }}
            >
              Consultez un professionnel de santé,
              <span style={{ color: "#1769aa" }}>
                {" "}où que vous soyez.
              </span>
            </h1>

            <p
              style={{
                color: "#667085",
                fontSize: "17px",
                lineHeight: 1.8,
                maxWidth: "650px",
                margin: "0 auto 30px",
              }}
            >
              Accédez facilement aux consultations médicales,
              échangez avec des professionnels de santé et
              bénéficiez d'un accompagnement adapté à vos besoins.
            </p>

            <Link
              href="/blog/loginForm"
              style={{
                display: "inline-block",
                background: "#1769aa",
                color: "#ffffff",
                padding: "16px 30px",
                borderRadius: "8px",
                textDecoration: "none",
                fontSize: "16px",
                fontWeight: 700,
                boxShadow: "0 5px 15px rgba(23,105,170,0.2)",
              }}
            >
              Connectez-vous pour continuer →
            </Link>

            <p
              style={{
                color: "#98a2b3",
                fontSize: "12px",
                marginTop: "15px",
              }}
            >
              Un accès simple et sécurisé à nos services.
            </p>
          </div>
        </section>

        {/* SERVICES */}
        <section
          style={{
            padding: "65px 20px",
            maxWidth: "1100px",
            margin: "auto",
            backgroundImage: "none",
          }}
        >
          <h2
            style={{
              textAlign: "center",
              fontSize: "29px",
              marginBottom: "12px",
            }}
          >
            Nos services
          </h2>

          <p
            style={{
              textAlign: "center",
              color: "#667085",
              marginBottom: "40px",
            }}
          >
            Des solutions pour faciliter votre parcours de santé.
          </p>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
              gap: "22px",
            }}
          >
            {[
              {
                icon: "🩺",
                title: "Consultation médicale",
                description:
                  "Accédez aux consultations avec des professionnels de santé.",
              },
              {
                icon: "💬",
                title: "Communication",
                description:
                  "Échangez avec votre médecin et obtenez des réponses.",
              },
              {
                icon: "📋",
                title: "Suivi médical",
                description:
                  "Consultez vos résultats et suivez l'évolution de votre dossier.",
              },
            ].map((service, index) => (
              <div
                key={index}
                style={{
                  background: "#ffffff",
                  backgroundImage: "none",
                  padding: "28px 22px",
                  borderRadius: "12px",
                  boxShadow: "0 4px 18px rgba(0,0,0,0.05)",
                  textAlign: "center",
                }}
              >
                <div
                  style={{
                    fontSize: "38px",
                    marginBottom: "15px",
                  }}
                >
                  {service.icon}
                </div>

                <h3
                  style={{
                    fontSize: "18px",
                    marginBottom: "12px",
                  }}
                >
                  {service.title}
                </h3>

                <p
                  style={{
                    color: "#667085",
                    fontSize: "14px",
                    lineHeight: 1.7,
                    margin: 0,
                  }}
                >
                  {service.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* CTA */}
        <section
          style={{
            background: "#1769aa",
            backgroundImage: "none",
            padding: "50px 20px",
            textAlign: "center",
            color: "#ffffff",
          }}
        >
          <h2
            style={{
              fontSize: "27px",
              marginBottom: "15px",
            }}
          >
            Prenez soin de votre santé dès aujourd'hui.
          </h2>

          <p
            style={{
              fontSize: "15px",
              opacity: 0.9,
              marginBottom: "25px",
            }}
          >
            Connectez-vous pour accéder à nos services médicaux.
          </p>

          <Link
            href="/blog/loginForm"
            style={{
              display: "inline-block",
              background: "#ffffff",
              color: "#1769aa",
              padding: "14px 27px",
              borderRadius: "8px",
              textDecoration: "none",
              fontWeight: 700,
            }}
          >
            Connectez-vous pour continuer
          </Link>
        </section>
      </main>

      {/* FOOTER */}
      <footer
        style={{
          background: "#ffffff",
          backgroundImage: "none",
          padding: "22px 15px",
          textAlign: "center",
          color: "#667085",
          fontSize: "13px",
        }}
      >
        © {new Date().getFullYear()} MedicalCouncilOnline. Tous droits réservés.
      </footer>
    </div>
  );
}