import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";

function VerificationPage() {
  const { userType } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const [loading, setLoading] = useState(true);
  const [emailVerified, setEmailVerified] = useState(false);
  const [email, setEmail] = useState(location.state?.email || "");
  const [message, setMessage] = useState("");
  const [canResend, setCanResend] = useState(true);
  const [resendLoading, setResendLoading] = useState(false);
  const [resendMessage, setResendMessage] = useState("");

  const verificationStarted = useRef(false);
  const token = new URLSearchParams(location.search).get("token");

  // The verification link is public. The backend validates the raw token
  // against its stored hash and expiry; no authenticated profile request is needed.
  useEffect(() => {
    if (verificationStarted.current) return;
    verificationStarted.current = true;

    const checkVerification = async () => {
      try {
        if (!token) {
          setMessage("Please check your inbox and click the verification link.");
          return;
        }

        const verifyRes = await fetch(
          `http://localhost:5000/api/${userType}/verify-email/${encodeURIComponent(token)}`
        );
        const verifyData = await verifyRes.json();

        if (!verifyRes.ok) {
          setMessage(
            verifyData.message || "This verification link is invalid or has expired."
          );
          return;
        }

        setEmailVerified(true);
        setCanResend(false);
        setMessage("");

        // Remove the one-time token from the address bar after successful use.
        navigate(location.pathname, {
          replace: true,
          state: location.state,
        });
      } catch (error) {
        console.error("EMAIL VERIFICATION ERROR:", error);
        setMessage("Unable to connect to the server. Please try again.");
      } finally {
        setLoading(false);
      }
    };

    checkVerification();
  }, [token, userType, location.pathname, location.state, navigate]);

  // Resend requests are public. The backend enforces account eligibility,
  // active-token validity, and the 60-second cooldown.
  const handleResendVerification = async () => {
    const normalizedEmail = email.trim();

    if (!normalizedEmail) {
      setResendMessage("Enter the email address used during registration.");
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
          body: JSON.stringify({ email: normalizedEmail }),
        }
      );

      const data = await res.json();
      setResendMessage(data.message || "Unable to process the request.");

      if (
        res.ok &&
        (data.message?.toLowerCase().includes("sent successfully") ||
          data.message?.toLowerCase().includes("still active"))
      ) {
        setCanResend(false);
      }
    } catch (error) {
      console.error("RESEND VERIFICATION ERROR:", error);
      setResendMessage("Unable to connect to the server. Please try again.");
    } finally {
      setResendLoading(false);
    }
  };

  useEffect(() => {
    if (!emailVerified) return;

    const timer = setTimeout(() => {
      navigate(
        userType === "adopter"
          ? "/review-signup-form/adopter-acknowledgement"
          : "/review-signup-form/ngo-acknowledgement"
      );
    }, 10000);

    return () => clearTimeout(timer);
  }, [emailVerified, userType, navigate]);

  if (loading) {
    return (
      <p className="text-center mt-20 text-gray-600">Loading...</p>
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
            {userType === "ngos" ? "NGO" : userType}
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
          <p className="text-center mt-4 text-sm text-red-600">{message}</p>
        )}

        {!emailVerified && canResend && (
          <div className="mt-5">
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Registered email address
            </label>
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="Enter your registered email"
              className="w-full border rounded-lg px-3 py-2 mb-3"
            />

            <div className="text-center">
              <button
                type="button"
                onClick={handleResendVerification}
                disabled={resendLoading || !email.trim()}
                className="bg-[#8b4513] hover:bg-[#6f3510] text-white font-semibold px-6 py-2 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {resendLoading ? "Sending..." : "Resend Verification Email"}
              </button>
            </div>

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
