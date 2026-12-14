import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AuthLayout from "../layouts/AuthLayout.jsx";
import { registerAccount } from "../api/auth.js";
import { getApiErrorMessage } from "../utils/apiError.js";

const initialForm = { name: "", email: "", password: "" };

export default function RegisterPage() {
  const navigate = useNavigate();
  const [details, setDetails] = useState(initialForm);
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage("");
    setIsSubmitting(true);
    try {
      await registerAccount(details);
      navigate("/login", { replace: true, state: { registrationSuccess: true } });
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, "Unable to create the account. Please try again."));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthLayout
      eyebrow="Get started"
      title="Create your account"
      description="Create a Developer account to report incidents and submit change requests."
    >
      {errorMessage && (
        <p role="alert" className="mb-5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{errorMessage}</p>
      )}
      <form className="space-y-5" onSubmit={handleSubmit}>
        <label className="block text-sm font-medium text-slate-700">
          Full name
          <input
            autoComplete="name"
            className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
            minLength={2}
            maxLength={100}
            required
            value={details.name}
            onChange={(event) => setDetails({ ...details, name: event.target.value })}
          />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Email address
          <input
            autoComplete="email"
            className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
            type="email"
            maxLength={254}
            required
            value={details.email}
            onChange={(event) => setDetails({ ...details, email: event.target.value })}
          />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Password
          <input
            autoComplete="new-password"
            className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
            type="password"
            minLength={1}
            maxLength={128}
            required
            value={details.password}
            onChange={(event) => setDetails({ ...details, password: event.target.value })}
          />
        </label>
        <button
          className="w-full rounded-lg bg-navy-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-60"
          disabled={isSubmitting}
          type="submit"
        >
          {isSubmitting ? "Creating account…" : "Create account"}
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-600">
        Already have an account? <Link className="font-semibold text-indigo-700 hover:text-indigo-800" to="/login">Sign in</Link>
      </p>
    </AuthLayout>
  );
}
