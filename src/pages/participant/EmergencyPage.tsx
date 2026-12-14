import { useEffect } from "react";
import { Navigate } from "react-router-dom";
import { useShell } from "../../layouts/Shell";

/** Rich-menu "ฉุกเฉิน" lands here: open the emergency sheet on the home page. */
export function EmergencyPage() {
  const { openEmergency } = useShell();
  useEffect(() => openEmergency(), [openEmergency]);
  return <Navigate to="/home" replace />;
}
