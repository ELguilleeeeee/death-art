
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FaUserCircle } from "react-icons/fa";

import logo from "../assets/3.png";
import { obtenerUsuario, cerrarSesion } from "../services/auth";

export default function Navbar({ openSidebar }) {
  const navigate = useNavigate();
  const usuario = obtenerUsuario();

  const [menuPerfil, setMenuPerfil] = useState(false);
  const [cerrando, setCerrando] = useState(false);

  // Regresar al panel según el tipo de cuenta
  const irAlInicio = () => {
    setMenuPerfil(false);

    if (usuario?.tipo === "admin") {
      navigate("/home-admin");
      return;
    }

    if (usuario?.tipo === "artista") {
      navigate("/home-organizador");
      return;
    }

    navigate("/");
  };

  // Cerrar sesión únicamente cuando el usuario lo solicita
  const salir = async () => {
    if (cerrando) return;

    const confirmar = window.confirm(
      "¿Quieres cerrar la sesión actual?"
    );

    if (!confirmar) return;

    setCerrando(true);

    try {
      await cerrarSesion();

      setMenuPerfil(false);
      navigate("/login", { replace: true });

    } catch (error) {
      console.error("Error al cerrar sesión:", error);

      alert(
        "No se pudo cerrar la sesión. Inténtalo nuevamente."
      );

    } finally {
      setCerrando(false);
    }
  };

  return (
    <nav className="navbar-home">

      {/* Menú lateral, cuando exista */}
      {typeof openSidebar === "function" ? (
        <button
          type="button"
          className="menu-btn"
          onClick={openSidebar}
          aria-label="Abrir menú"
        >
          ☰
        </button>
      ) : (
        <button
          type="button"
          className="menu-btn"
          onClick={irAlInicio}
          aria-label="Ir al inicio"
        >
          ☰
        </button>
      )}

      {/* Logo: regresar sin cerrar sesión */}
      <div
        className="logo-container"
        onClick={irAlInicio}
        style={{ cursor: "pointer" }}
      >
        <img
          src={logo}
          alt="Death-Art"
          className="navbar-logo"
        />
      </div>

      {/* Menú del usuario */}
      <div style={{ position: "relative" }}>

        <button
          type="button"
          className="profile-btn"
          title="Opciones de cuenta"
          aria-expanded={menuPerfil}
          onClick={() => setMenuPerfil(!menuPerfil)}
        >
          {usuario?.nombre || <FaUserCircle />}
        </button>

        {menuPerfil && (
          <div
            style={{
              position: "absolute",
              top: "calc(100% + 12px)",
              right: 0,
              width: 210,
              padding: 10,
              background: "#1d2939",
              border: "1px solid #d4af37",
              borderRadius: 10,
              boxShadow: "0 10px 30px rgba(0,0,0,0.4)",
              zIndex: 10000
            }}
          >

            <button
              type="button"
              onClick={irAlInicio}
              style={estiloOpcion}
            >
              Ir al inicio
            </button>

            <button
              type="button"
              onClick={salir}
              disabled={cerrando}
              style={{
                ...estiloOpcion,
                color: "#ff9b9b"
              }}
            >
              {cerrando
                ? "Cerrando sesión..."
                : "Cerrar sesión"}
            </button>

          </div>
        )}

      </div>

    </nav>
  );
}

const estiloOpcion = {
  display: "block",
  width: "100%",
  padding: "12px 14px",
  margin: 0,
  background: "transparent",
  border: "none",
  color: "#fff",
  textAlign: "left",
  fontSize: 14,
  cursor: "pointer",
  borderRadius: 6
};
