import React, { useState } from 'react';
import { sha256 as sha256Lib } from 'js-sha256';
import { Lock, ArrowRight, CheckCircle, AlertCircle } from 'lucide-react';

export default function CodeLoginPage() {
  const [code, setCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const CORRECT_HASH = '01e9a28f836150d0a8085fb51f0a42330d19df492aa45b73f7e6197e0df2faaa';

  const sha256Hex = async (str) => {
    try {
      if (crypto && crypto.subtle) {
        const enc = new TextEncoder().encode(str);
        const buf = await crypto.subtle.digest('SHA-256', enc);
        const bytes = new Uint8Array(buf);
        return Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
      }
    } catch {
      return sha256Lib(str);
    }
    return sha256Lib(str);
  };

  const handleSubmit = async () => {
    const enteredCode = code;
    if (!enteredCode) {
      setError('Veuillez entrer votre code');
      return;
    }
    setIsLoading(true);
    setError('');
    try {
      await new Promise(resolve => setTimeout(resolve, 400));
      const enteredHash = await sha256Hex(enteredCode);
      if (enteredHash === CORRECT_HASH) {
        setSuccess(true);
        try {
          localStorage.setItem('auth', 'true');
          const threeDaysMs = 3 * 24 * 60 * 60 * 1000;
          localStorage.setItem('auth_exp', String(Date.now() + threeDaysMs));
        } catch {
          /* noop */
        }
        setIsLoading(false);
        window.dispatchEvent(new Event('auth-login'));
      } else {
        setIsLoading(false);
        setError('Code incorrect. Veuillez réessayer.');
        setCode('');
      }
    } catch {
      setIsLoading(false);
      setError('Erreur technique. Réessayez.');
    }
  };

  const handleReset = () => {
    setCode('');
    setError('');
    setSuccess(false);
  };

  return (
    <div className="min-h-screen w-screen bg-gradient-to-br from-red-50 via-white to-orange-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Logo/Icon */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-red-600 rounded-2xl mb-4 shadow-lg">
            <Lock className="w-10 h-10 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Connexion sécurisée</h1>
          <p className="text-gray-600">Entrez votre code d'accès</p>
        </div>

        {/* Card */}
        <div className="bg-white rounded-2xl shadow-xl border border-gray-100 p-8">
          <div className="mb-6">
            <div className="flex justify-center mb-4">
              <input
                type="password"
                value={code}
                onChange={(e) => { setCode(e.target.value); setError(''); }}
                disabled={isLoading || success}
                placeholder="Entrez votre code"
                className={`w-full max-w-xs h-14 text-center text-2xl font-bold border-2 rounded-xl focus:outline-none transition ${
                  success
                    ? 'border-green-500 bg-green-50 text-green-700'
                    : error
                    ? 'border-red-500 bg-red-50 text-red-700'
                    : 'border-gray-300 focus:border-red-500 focus:ring-2 focus:ring-red-200'
                } disabled:bg-gray-100 disabled:cursor-not-allowed`}
              />
            </div>
            
          </div>

          {/* Error Message */}
          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center gap-3">
              <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
              <p className="text-sm text-red-700 font-medium">{error}</p>
            </div>
          )}

          {/* Success Message */}
          {success && (
            <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg flex items-center gap-3">
              <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0" />
              <p className="text-sm text-green-700 font-medium">Code valide ! Connexion en cours...</p>
            </div>
          )}

          {/* Submit Button */}
          <button
            onClick={handleSubmit}
            disabled={isLoading || success || !code}
            className="w-full py-4 bg-red-600 text-white rounded-xl font-bold text-lg hover:bg-red-700 transition disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center justify-center gap-3 shadow-lg hover:shadow-xl"
          >
            {isLoading ? (
              <>
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                Vérification...
              </>
            ) : success ? (
              <>
                <CheckCircle className="w-5 h-5" />
                Connecté
              </>
            ) : (
              <>
                Se connecter
                <ArrowRight className="w-5 h-5" />
              </>
            )}
          </button>

          {/* Reset Button */}
          {(error || success) && (
            <button
              onClick={handleReset}
              className="w-full mt-3 py-3 bg-gray-100 text-gray-700 rounded-xl font-semibold hover:bg-gray-200 transition"
            >
              Réessayer
            </button>
          )}
        </div>

        {/* Footer Links */}
        <div className="mt-6 text-center space-y-2">
          <a href="#" className="block text-sm text-gray-600 hover:text-red-600 transition">
            Code oublié ?
          </a>
          <a href="#" className="block text-sm text-gray-600 hover:text-red-600 transition">
            Besoin d'aide ?
          </a>
        </div>

        {/* Security Badge */}
        <div className="mt-8 text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-white rounded-full shadow-sm border border-gray-200">
            <div className="w-2 h-2 bg-green-500 rounded-full"></div>
            <span className="text-xs text-gray-600 font-medium">Connexion sécurisée SSL</span>
          </div>
        </div>
      </div>
    </div>
  );
}
