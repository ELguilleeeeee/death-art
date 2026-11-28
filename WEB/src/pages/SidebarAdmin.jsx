
import "../styles/Sidebar.css";
import { useNavigate } from "react-router-dom";
import {
  obtenerUsuario,
  cerrarSesion
} from "../services/auth";

export default function SidebarAdmin({
  isOpen,
  closeSidebar,
  seccion,
  setSeccion
}) {
  const navigate = useNavigate();
  const usuario = obtenerUsuario();

  // Cambiar entre secciones del administrador
  const cambiar = (nombre) => {
    setSeccion(nombre);
    closeSidebar();
  };

  // Cerrar sesión
  const salir = async () => {
    const confirmar = window.confirm(
      "¿Quieres cerrar la sesión actual?"
    );

    if (!confirmar) return;

    try {
      await cerrarSesion();
      closeSidebar();
      navigate("/login", { replace: true });
    } catch (error) {
      console.error("Error al cerrar sesión:", error);

      alert(
        "No se pudo cerrar la sesión correctamente. Inténtalo nuevamente."
      );
    }
  };

  return (
    <>
      {/* Fondo oscuro del menú */}
      {isOpen && (
        <div
          className="sidebar-overlay"
          onClick={closeSidebar}
        />
      )}

      <div className={`sidebar ${isOpen ? "open" : ""}`}>

        <button
          className="close-btn"
          onClick={closeSidebar}
        >
          ✕
        </button>

        <h2>Administrador</h2>

        <p
          style={{
            color: "#fff",
            textAlign: "center",
            marginBottom: "25px"
          }}
        >
          {usuario?.nombre || "Administrador"}
        </p>

        <button
          className="sidebar-item"
          onClick={() => cambiar("dashboard")}
        >
          🏠 Dashboard
        </button>

        <button
          className="sidebar-item"
          onClick={() => cambiar("artistas")}
        >
          🎨 Solicitudes de Artistas
        </button>

        <button
          className="sidebar-item"
          onClick={() => cambiar("galeria")}
        >
          🖼️ Galería del Mes
        </button>

        <button
          className="sidebar-item"
          onClick={() => cambiar("eventos")}
        >
          📅 Eventos
        </button>

        <button
          className="sidebar-item"
          onClick={() => cambiar("usuarios")}
        >
          👥 Usuarios
        </button>

        <button
          className="sidebar-item"
          onClick={() => cambiar("configuracion")}
        >
          ⚙️ Configuración
        </button>

        <button
          className="logout-btn"
          onClick={salir}
        >
          🚪 Cerrar sesión
        </button>

      </div>
    </>
  );
}
