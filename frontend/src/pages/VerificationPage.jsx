
import { mainFetch } from "../securitymiddlewares/mainFetch";
import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";

function VerificationPage() {
  const { userType, id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const [loading, setLoading] = useState(true);
  const [emailVerified, setEmailVerified] = useState(false);
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [canResend, setCanResend] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [resendMessage, setResendMessage] = useState("");

  const verificationStarted = useRef(false);

  const queryParams = new URLSearchParams(location.search);
  const token = queryParams.get("token");

  // Verify token and then fetch the latest account status
  useEffect(() => {
    if (verificationStarted.current) return;

    verificationStarted.current = true;

    const checkVerification = async () => {
      try {
        let verificationError = "";

        if (token) {
          const verifyRes = await fetch(
            `http://localhost:5000/api/${userType}/verify-email/${token}`
          );

          const verifyData = await verifyRes.json();

          if (verifyRes.ok) {
            window.history.replaceState(
              {},
              document.title,
              location.pathname
            );
          } else {
            verificationError =
              verifyData.message || "Verification failed";
          }
        }

        // Fetch account details after verification attempt
        const statusRes = await mainFetch(
          `http://localhost:5000/api/${userType}/${id}`
        );

        const statusData = await statusRes.json();

        if (!statusRes.ok) {
          throw new Error("Failed to load verification status");
        }

        setEmail(statusData.email || "");

        const verified = statusData.emailVerified === true;

        setEmailVerified(verified);

        if (verified) {
          setMessage("");
          setCanResend(false);

          window.history.replaceState(
            {},
            document.title,
            location.pathname
          );
        } else {
          setMessage(
            verificationError ||
              "Please verify your email to continue."
          );

          setCanResend(true);
        }
      } catch (err) {
        console.error("EMAIL VERIFICATION ERROR:", err);
        setMessage(err.message || "Failed to verify email");
      } finally {
        setLoading(false);
      }
    };

    checkVerification();
  }, [token, userType, id, location.pathname]);

  // Resend verification email
  const handleResendVerification = async () => {
    if (!email) {
      setResendMessage("Email address could not be loaded.");
      return;
    }

    try {
      setResendLoading(true);
      setResendMessage("");

      const res = await fetch(
        `http://localhost:5000/api/${userType}/resend-verification`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ email }),
        }
      );

      const data = await res.json();

      if (!res.ok) {
        setResendMessage(
          data.message || "Unable to resend verification email."
        );
        return;
      }

      setResendMessage(data.message);

      // Hide the button if a new email was successfully sent
      if (data.message?.toLowerCase().includes("sent successfully")) {
        setCanResend(false);
      }
    } catch (error) {
      console.error("RESEND VERIFICATION ERROR:", error);
      setResendMessage("Unable to connect to the server. Please try again.");
    } finally {
      setResendLoading(false);
    }
  };

  // Auto redirect after successful verification
  useEffect(() => {
    if (emailVerified) {
      const timer = setTimeout(() => {
        navigate(
          userType === "adopter"
            ? "/review-signup-form/adopter-acknowledgement"
            : "/review-signup-form/ngo-acknowledgement"
        );
      }, 10000);

      return () => clearTimeout(timer);
    }
  }, [emailVerified, userType, navigate]);

  if (loading) {
    return (
      <p className="text-center mt-20 text-gray-600">
        Loading...
      </p>
    );
  }

  return (
    <div className="min-h-screen bg-[#fff0e5] font-serif flex items-center justify-center px-4">
      <div className="w-full max-w-xl bg-[#fffdfc] border rounded-xl shadow-lg p-6">

        <h2 className="text-2xl font-bold text-center uppercase tracking-wide mb-2">
          Account Verification
        </h2>

        <p className="text-center text-gray-600 mb-6">
          Verify your email to continue as{" "}
          <span className="font-semibold capitalize">
            {userType}
          </span>
        </p>

        <Section title="Email Verification">
          {emailVerified ? (
            <StatusSuccess text="Email verified successfully" />
          ) : (
            <StatusPending text="Check your inbox and click the verification link" />
          )}
        </Section>

        {message && (
          <p className="text-center mt-4 text-sm text-red-600">
            {message}
          </p>
        )}

        {!emailVerified && canResend && (
          <div className="mt-5 text-center">
            <button
              type="button"
              onClick={handleResendVerification}
              disabled={resendLoading || !email}
              className="bg-[#8b4513] hover:bg-[#6f3510] text-white font-semibold px-6 py-2 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {resendLoading
                ? "Sending..."
                : "Resend Verification Email"}
            </button>

            {resendMessage && (
              <p className="mt-3 text-sm text-center text-gray-700">
                {resendMessage}
              </p>
            )}
          </div>
        )}

        {emailVerified && (
          <div className="mt-6 text-center bg-green-50 border border-green-200 rounded-lg p-4">
            <p className="text-green-700 font-semibold">
              🎉 Verification Complete!
            </p>

            <p className="text-sm text-gray-600 mt-1">
              Your profile is now pending admin approval.
              <br />
              Login will be enabled after approval.
            </p>

            <p className="text-xs text-gray-500 mt-3">
              You will be automatically redirected in a few seconds...
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export default VerificationPage;

const Section = ({ title, children }) => (
  <div className="border rounded-lg p-4 mb-4 bg-[#f2e8cf]">
    <h3 className="font-semibold underline mb-2">{title}</h3>
    {children}
  </div>
);

const StatusSuccess = ({ text }) => (
  <p className="text-green-700 font-semibold">✅ {text}</p>
);

const StatusPending = ({ text }) => (
  <p className="text-red-600">
    ❌ Not verified
    <br />
    <span className="text-sm text-gray-600">{text}</span>
  </p>
);