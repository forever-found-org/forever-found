import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import Admin_Nav from "../admin_components/Admin_home/Admin_nav";
import API_URL from "../config/api";

function Admin_Profile() {
  const navigate = useNavigate();

  const [admin, setAdmin] = useState(null);
  const [loading, setLoading] = useState(true);

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Password visibility states
  const [showOldPassword, setShowOldPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [changing, setChanging] = useState(false);

  // Fetch admin profile
  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const token = localStorage.getItem("adminToken");

        if (!token) {
          navigate("/admin/login");
          return;
        }

        const res = await fetch(`${API_URL}/api/admin/profile`, {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (res.status === 401) {
          localStorage.removeItem("adminToken");
          navigate("/admin/login");
          return;
        }

        if (!res.ok) {
          throw new Error("Failed to fetch admin profile");
        }

        const data = await res.json();
        setAdmin(data);
      } catch (error) {
        console.error("Error fetching profile:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [navigate]);

  // Reset password modal fields
  const resetPasswordModal = () => {
    setOldPassword("");
    setNewPassword("");
    setConfirmPassword("");

    setShowOldPassword(false);
    setShowNewPassword(false);
    setShowConfirmPassword(false);

    setError("");
    setSuccess("");
    setShowModal(false);
  };

  // Change admin password
  const handleChangePassword = async () => {
    setError("");
    setSuccess("");

    // Frontend validations
    if (!oldPassword || !newPassword || !confirmPassword) {
      setError("All fields are required");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("New passwords do not match");
      return;
    }

    if (newPassword.length < 6) {
      setError("Password must be at least 6 characters");
      return;
    }

    try {
      setChanging(true);

      const token = localStorage.getItem("adminToken");

      const res = await fetch(
        `${API_URL}/api/admin/change-password`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            oldPassword,
            newPassword,
          }),
        }
      );

      const data = await res.json();

      if (!res.ok) {
        setError(data.message || "Unable to change password");
        return;
      }

      setSuccess("Password changed successfully!");

      setOldPassword("");
      setNewPassword("");
      setConfirmPassword("");

      setShowOldPassword(false);
      setShowNewPassword(false);
      setShowConfirmPassword(false);

      // Close modal after 2 seconds
      setTimeout(() => {
        setShowModal(false);
        setSuccess("");
      }, 2000);

    } catch (err) {
      console.error("Error changing password:", err);
      setError("Something went wrong");
    } finally {
      setChanging(false);
    }
  };

  if (loading) {
    return <div>Loading...</div>;
  }

  if (!admin) {
    return (
      <div className="p-6 text-red-600">
        Unable to load admin profile. Please try again.
      </div>
    );
  }

  return (
    <>
      <Admin_Nav />

      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="bg-white rounded-xl shadow-lg p-10 w-[40%] flex flex-col gap-6">

          {/* Avatar + Name */}
          <div className="flex flex-col items-center gap-2">
            <div className="h-20 w-20 rounded-full bg-[#006D77] flex items-center justify-center">
              <span className="text-white text-4xl font-serif font-bold">
                {admin.name?.charAt(0).toUpperCase()}
              </span>
            </div>

            <h1 className="text-2xl font-serif font-bold text-gray-800">
              {admin.name}
            </h1>

            <span className="text-sm bg-[#006D77] text-white px-3 py-1 rounded-full font-serif">
              {admin.role}
            </span>
          </div>

          {/* Admin Details */}
          <div className="flex flex-col gap-4">

            <div className="flex justify-between border-b pb-2">
              <span className="text-gray-500 font-serif">Email</span>
              <span className="font-serif font-semibold">
                {admin.email}
              </span>
            </div>

            <div className="flex justify-between border-b pb-2">
              <span className="text-gray-500 font-serif">Status</span>
              <span
                className={`font-serif font-semibold ${
                  admin.status === "ACTIVE"
                    ? "text-green-600"
                    : "text-red-600"
                }`}
              >
                {admin.status}
              </span>
            </div>

            <div className="flex justify-between border-b pb-2">
              <span className="text-gray-500 font-serif">
                Account Created
              </span>
              <span className="font-serif font-semibold">
                {new Date(admin.createdAt).toLocaleDateString()}
              </span>
            </div>

            <div className="flex justify-between border-b pb-2">
              <span className="text-gray-500 font-serif">
                Last Login
              </span>
              <span className="font-serif font-semibold">
                {admin.lastLogin
                  ? new Date(admin.lastLogin).toLocaleString()
                  : "N/A"}
              </span>
            </div>

          </div>

          {/* Buttons */}
          <div className="flex gap-4">

            <button
              type="button"
              onClick={() => setShowModal(true)}
              className="flex-1 bg-[#006D77] text-white font-serif py-2 rounded-md hover:bg-[#005a63] transition"
            >
              Change Password
            </button>

            <button
              type="button"
              onClick={() => navigate("/admin/home")}
              className="flex-1 border border-[#006D77] text-[#006D77] font-serif py-2 rounded-md hover:bg-[#006D77] hover:text-white transition"
            >
              Back
            </button>

          </div>
        </div>
      </div>

      {/* Change Password Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">

          <div className="bg-white rounded-xl p-8 w-[35%] flex flex-col gap-4 shadow-xl">

            <h2 className="text-xl font-serif font-bold text-gray-800 text-center">
              Change Password
            </h2>

            {/* Old Password */}
            <div className="relative">
              <input
                type={showOldPassword ? "text" : "password"}
                placeholder="Old Password"
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
                className="w-full border rounded-md p-2 pr-10 font-serif focus:outline-none focus:border-[#006D77]"
              />

              <button
                type="button"
                aria-label={showOldPassword ? "Hide old password" : "Show old password"}
                onClick={() => setShowOldPassword(!showOldPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-[#006D77]"
              >
                {showOldPassword ? (
                  <EyeOff size={18} />
                ) : (
                  <Eye size={18} />
                )}
              </button>
            </div>

            {/* New Password */}
            <div className="relative">
              <input
                type={showNewPassword ? "text" : "password"}
                placeholder="New Password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full border rounded-md p-2 pr-10 font-serif focus:outline-none focus:border-[#006D77]"
              />

              <button
                type="button"
                aria-label={showNewPassword ? "Hide new password" : "Show new password"}
                onClick={() => setShowNewPassword(!showNewPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-[#006D77]"
              >
                {showNewPassword ? (
                  <EyeOff size={18} />
                ) : (
                  <Eye size={18} />
                )}
              </button>
            </div>

            {/* Confirm New Password */}
            <div className="relative">
              <input
                type={showConfirmPassword ? "text" : "password"}
                placeholder="Confirm New Password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full border rounded-md p-2 pr-10 font-serif focus:outline-none focus:border-[#006D77]"
              />

              <button
                type="button"
                aria-label={
                  showConfirmPassword
                    ? "Hide confirm password"
                    : "Show confirm password"
                }
                onClick={() =>
                  setShowConfirmPassword(!showConfirmPassword)
                }
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-[#006D77]"
              >
                {showConfirmPassword ? (
                  <EyeOff size={18} />
                ) : (
                  <Eye size={18} />
                )}
              </button>
            </div>

            {/* Error / Success Messages */}
            {error && (
              <p className="text-red-500 text-sm font-serif text-center">
                {error}
              </p>
            )}

            {success && (
              <p className="text-green-500 text-sm font-serif text-center">
                {success}
              </p>
            )}

            {/* Modal Buttons */}
            <div className="flex gap-4 mt-2">

              <button
                type="button"
                onClick={handleChangePassword}
                disabled={changing}
                className="flex-1 bg-[#006D77] text-white font-serif py-2 rounded-md hover:bg-[#005a63] transition disabled:opacity-50"
              >
                {changing ? "Changing..." : "Confirm"}
              </button>

              <button
                type="button"
                onClick={resetPasswordModal}
                disabled={changing}
                className="flex-1 border border-[#006D77] text-[#006D77] font-serif py-2 rounded-md hover:bg-gray-100 transition disabled:opacity-50"
              >
                Cancel
              </button>

            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default Admin_Profile;
