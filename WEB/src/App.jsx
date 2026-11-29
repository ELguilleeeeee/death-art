
import { HashRouter, Routes, Route } from "react-router-dom";

// ==========================================
// AUTENTICACIÓN
// ==========================================

import Login from "./pages/Login";
import Register from "./pages/Register";

import ProtectedRoute from "./components/ProtectedRoute";

// ==========================================
// USUARIO NORMAL
// ==========================================

import Home from "./pages/Home";
import PerfilUsuario from "./pages/PerfilUsuario";
import MensajesUsuario from "./pages/MensajesUsuario";

// ==========================================
// ARTISTA
// ==========================================

import HomeOrganizador from "./pages/HomeOrganizador";
import MisObras from "./pages/MisObras";
import MensajesArtista from "./pages/MensajesArtista";
import PanelEventos from "./pages/PanelEventos";

// ==========================================
// ADMINISTRADOR
// ==========================================

import HomeAdmin from "./pages/HomeAdmin";
import DashboardAdmin from "./pages/admin/DashboardAdmin";

// ==========================================
// PÁGINAS GENERALES
// ==========================================

import ArtistProfile from "./pages/ArtistProfile";
import Chat from "./pages/Chat";
import Privacy from "./pages/Privacy";
import Terms from "./pages/Terms";

export default function App() {
  return (
    <HashRouter>
      <Routes>

        {/* ==================================
            LOGIN Y REGISTRO
        ================================== */}

        <Route
          path="/"
          element={<Login />}
        />

        <Route
          path="/login"
          element={<Login />}
        />

        <Route
          path="/register"
          element={<Register />}
        />

        {/* ==================================
            USUARIO NORMAL
        ================================== */}

        <Route
          path="/home"
          element={
            <ProtectedRoute allowedRoles={["usuario"]}>
              <Home />
            </ProtectedRoute>
          }
        />

        <Route
          path="/perfil-usuario"
          element={
            <ProtectedRoute allowedRoles={["usuario"]}>
              <PerfilUsuario />
            </ProtectedRoute>
          }
        />

        <Route
          path="/mensajes-usuario"
          element={
            <ProtectedRoute allowedRoles={["usuario"]}>
              <MensajesUsuario />
            </ProtectedRoute>
          }
        />

        {/* ==================================
            ARTISTA
        ================================== */}

        <Route
          path="/home-artista"
          element={
            <ProtectedRoute allowedRoles={["artista"]}>
              <HomeOrganizador />
            </ProtectedRoute>
          }
        />

        <Route
          path="/mis-obras"
          element={
            <ProtectedRoute allowedRoles={["artista"]}>
              <MisObras />
            </ProtectedRoute>
          }
        />

        <Route
          path="/mensajes"
          element={
            <ProtectedRoute allowedRoles={["artista"]}>
              <MensajesArtista />
            </ProtectedRoute>
          }
        />

        <Route
          path="/panel-eventos"
          element={
            <ProtectedRoute allowedRoles={["artista"]}>
              <PanelEventos />
            </ProtectedRoute>
          }
        />

        {/* ==================================
            ADMINISTRADOR
        ================================== */}

        <Route
          path="/home-admin"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <HomeAdmin />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <DashboardAdmin />
            </ProtectedRoute>
          }
        />

        {/* ==================================
            PÁGINAS GENERALES
        ================================== */}

        <Route
          path="/artist/:id"
          element={<ArtistProfile />}
        />

        <Route
          path="/chat/:id"
          element={<Chat />}
        />

        <Route
          path="/privacy"
          element={<Privacy />}
        />

        <Route
          path="/terms"
          element={<Terms />}
        />

      </Routes>
    </HashRouter>
  );
}
