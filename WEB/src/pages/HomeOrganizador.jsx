
import { useState } from "react";
import { useNavigate } from "react-router-dom";

import Navbar from "../components/Navbar";
import Sidebar from "../components/Sidebar";
import Footer from "../components/Footer";

import { obtenerUsuario } from "../services/auth";

import "../styles/HomeOrganizador.css";

export default function HomeOrganizador() {
  const navigate = useNavigate();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mostrarPerfil, setMostrarPerfil] = useState(false);

  const usuario = obtenerUsuario();

  const abrirSidebar = () => setSidebarOpen(true);
  const cerrarSidebar = () => setSidebarOpen(false);

  return (
    <div className="home-page">

      <Navbar openSidebar={abrirSidebar} />

      <Sidebar
        isOpen={sidebarOpen}
        closeSidebar={cerrarSidebar}
      />

      <section className="artista-home">
        <div className="artista-card">

          <h1>
            Bienvenido,
            <span> {usuario?.nombre || "Artista"}</span>
          </h1>

          <p>
            Desde este panel podrás administrar todas tus
            publicaciones, consultar tus mensajes y
            mantener actualizado tu portafolio artístico.
          </p>

          <div className="artista-botones">

            <button
              type="button"
              onClick={() => navigate("/mis-obras")}
            >
              Mis Obras
            </button>

            <button
              type="button"
              onClick={() => navigate("/mensajes")}
            >
              Mensajes
            </button>

            <button
              type="button"
              onClick={() => setMostrarPerfil(true)}
            >
              Mi Perfil
            </button>

          </div>
        </div>
      </section>

      {mostrarPerfil && (
        <div
          className="artista-perfil-overlay"
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.8)",
            zIndex: 9999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 20
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-perfil"
            style={{
              width: "100%",
              maxWidth: 450,
              background: "#1d2939",
              color: "#fff",
              border: "1px solid #d4af37",
              borderRadius: 12,
              padding: 30
            }}
          >
            <h2
              id="titulo-perfil"
              style={{ color: "#d4af37" }}
            >
              Mi Perfil
            </h2>

            <p>
              <strong>Nombre:</strong> {usuario?.nombre}
            </p>

            <p>
              <strong>Tipo de cuenta:</strong> {usuario?.tipo}
            </p>

            <button
              type="button"
              onClick={() => setMostrarPerfil(false)}
              style={{
                background: "#d4af37",
                color: "#111",
                border: "none",
                borderRadius: 8,
                padding: "12px 20px",
                cursor: "pointer"
              }}
            >
              Cerrar
            </button>
          </div>
        </div>
      )}

      <Footer />

    </div>
  );
}
