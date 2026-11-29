
import { useState } from "react";
import { useNavigate } from "react-router-dom";

import Navbar from "../components/Navbar";
import Sidebar from "../components/Sidebar";
import Footer from "../components/Footer";
import PerfilArtista from "../components/PerfilArtista";

import { obtenerUsuario } from "../services/auth";

import "../styles/HomeOrganizador.css";

export default function HomeOrganizador() {
  const navigate = useNavigate();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mostrarPerfil, setMostrarPerfil] = useState(false);

  const usuario = obtenerUsuario();

  // Control del menú lateral
  const abrirSidebar = () => {
    setSidebarOpen(true);
  };

  const cerrarSidebar = () => {
    setSidebarOpen(false);
  };

  // Abrir perfil de solo lectura
  const abrirPerfil = () => {
    cerrarSidebar();
    setMostrarPerfil(true);
  };

  const cerrarPerfil = () => {
    setMostrarPerfil(false);
  };

  return (
    <div className="home-page">

      {/* Barra superior */}
      <Navbar openSidebar={abrirSidebar} />

      {/* Menú lateral */}
      <Sidebar
        isOpen={sidebarOpen}
        closeSidebar={cerrarSidebar}
        abrirPerfil={abrirPerfil}
      />

      {/* Panel principal del artista */}
      <section className="artista-home">

        <div className="artista-card">

          <h1>
            Bienvenido,
            <span>
              {" "}{usuario?.nombre || "Artista"}
            </span>
          </h1>

          <p>
            Desde este panel podrás administrar todas tus
            publicaciones, consultar tus mensajes y
            visualizar la información de tu perfil artístico.
          </p>

          <div className="artista-botones">

            {/* MIS OBRAS */}
            <button
              type="button"
              onClick={() => navigate("/mis-obras")}
            >
              Mis Obras
            </button>

            {/* MENSAJES */}
            <button
              type="button"
              onClick={() => navigate("/mensajes")}
            >
              Mensajes
            </button>

            {/* PERFIL ESTÁTICO */}
            <button
              type="button"
              onClick={abrirPerfil}
            >
              Mi Perfil
            </button>

          </div>

        </div>

      </section>

      {/* Ventana del perfil */}
      {mostrarPerfil && (
        <PerfilArtista cerrar={cerrarPerfil} />
      )}

      {/* Pie de página */}
      <Footer />

    </div>
  );
}
