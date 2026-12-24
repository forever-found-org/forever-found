
import { Navigate, useParams } from "react-router-dom";

const ProtectedRoute = ({ children, allowedRole }) => {
  const token = localStorage.getItem("mainToken");
  const userRole = localStorage.getItem("userRole");
  const params = useParams();

  if (!token) {
    return <Navigate to="/" replace />;
  }

  if (allowedRole && userRole !== allowedRole) {
    return <Navigate to="/" replace />;
  }

  // Get the logged-in account
  const accountData = JSON.parse(
    localStorage.getItem(
      userRole === "NGO" ? "ngo" : "adopter"
    ) || "null"
  );

  const loggedInId = accountData?.id || accountData?._id;

  // Validate URL ID against logged-in account ID
  const routeId = params.id || params.adopterId;

  if (routeId && loggedInId !== routeId) {
    return <Navigate to="/" replace />;
  }

  return children;
};

export default ProtectedRoute;