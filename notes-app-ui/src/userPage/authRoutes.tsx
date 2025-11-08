// src/auth/AuthRoutes.tsx
import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import UserPage from "./userPage";
import RegistrationPage from "../registrationPage/registrationPage.jsx";

type AuthRoutesProps = {
  onAuthSuccess: (payload: { userId: string; token?: string | null }) => void;
};

const AuthRoutes: React.FC<AuthRoutesProps> = ({ onAuthSuccess }) => {
  return (
    <Routes>
      {/* Login page */}
      <Route path="/user" element={<UserPage onAuthSuccess={onAuthSuccess} />} />

      {/* Registration page */}
      <Route path="/registration" element={<RegistrationPage />} />

      {/* Catch-all: redirect to login */}
      <Route path="*" element={<Navigate to="/user" replace />} />
    </Routes>
  );
};

export default AuthRoutes;