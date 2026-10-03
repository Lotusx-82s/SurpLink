import React, { useState, useEffect, useContext } from 'react';
import { useSearchParams, useParams, useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import { AuthContext } from '../context/AuthContext';
import QRCameraScanner from '../components/QRCameraScanner';

export default function QRVerification() {
  const [searchParams] = useSearchParams();
  const routeParams = useParams();
  const navigate = useNavigate();
  const { user } = useContext(AuthContext);

  const initialToken = routeParams.token || searchParams.get('token') || '';
  const [tokenInput, setTokenInput] = useState(initialToken);
  const [activeToken, setActiveToken] = useState(initialToken);

  // States: 'IDLE' | 'LOADING' | 'VALID' | 'CONFIRMING' | 'SUCCESS' | 'ALREADY_USED' | 'EXPIRED' | 'CANCELLED' | 'UNAUTHORIZED' | 'INVALID' | 'SERVER_ERROR'
  const [viewState, setViewState] = useState(initialToken ? 'LOADING' : 'IDLE');
  const [errorMessage, setErrorMessage] = useState('');
  const [verifiedData, setVerifiedData] = useState(null);
  const [successData, setSuccessData] = useState(null);
  const [alreadyUsedData, setAlreadyUsedData] = useState(null);

  // Review confirmation form
  const [checklistReviewed, setChecklistReviewed] = useState(false);
  const [beneficiariesEstimate, setBeneficiariesEstimate] = useState('');
  const [notes, setNotes] = useState('');
  const [showCameraScanner, setShowCameraScanner] = useState(false);

  // Format date helper
  const formatDate = (dateStr) => {
    if (!dateStr) return 'Not provided';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleString('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
      });
    } catch {
      return dateStr;
    }
  };

  const handleCameraScan = (scannedText) => {
    setShowCameraScanner(false);
    let token = (scannedText || '').trim();
    try {
      if (token.includes('token=')) {
        const match = token.match(/[?&]token=([^&]+)/);
        if (match && match[1]) {
          token = decodeURIComponent(match[1]).trim();
        }
      } else if (token.includes('/qr/verify/')) {
        const parts = token.split('/qr/verify/');
        if (parts[1]) {
          token = decodeURIComponent(parts[1].split(/[?#]/)[0]).trim();
        }
      }
    } catch (_) {}
    setTokenInput(token);
    verifyQR(token);
  };

  const verifyQR = async (tokenToVerify) => {
    const cleanToken = (tokenToVerify || '').trim();
    if (!cleanToken) {
      setViewState('IDLE');
      return;
    }

    setViewState('LOADING');
    setErrorMessage('');
    setActiveToken(cleanToken);

    try {
      const res = await axios.post('/api/qr/verify', { token: cleanToken });
      if (res.data && res.data.success) {
        setVerifiedData(res.data);
        setBeneficiariesEstimate(res.data.food?.quantity || '');
        setViewState('VALID');
      } else {
        setViewState('INVALID');
        setErrorMessage(res.data?.message || 'Invalid QR code.');
      }
    } catch (err) {
      const data = err.response?.data;
      const code = data?.code || '';

      if (code === 'QR_ALREADY_USED') {
        setAlreadyUsedData(data.collection || null);
        setErrorMessage(data.message || 'This QR code has already been used to confirm this food collection and is no longer valid.');
        setViewState('ALREADY_USED');
      } else if (code === 'QR_EXPIRED') {
        setErrorMessage(data.message || 'The collection window for this food has expired.');
        setViewState('EXPIRED');
      } else if (code === 'QR_CANCELLED') {
        setErrorMessage(data.message || 'This food listing or claim was cancelled.');
        setViewState('CANCELLED');
      } else if (code === 'UNAUTHORIZED' || err.response?.status === 403) {
        setErrorMessage(data?.message || 'You are not authorized to confirm this collection.');
        setViewState('UNAUTHORIZED');
      } else if (code === 'INVALID_QR' || err.response?.status === 404) {
        setErrorMessage(data?.message || 'Invalid QR Code. No matching food donation found.');
        setViewState('INVALID');
      } else {
        setErrorMessage(data?.message || 'Unable to verify QR code. Please try again.');
        setViewState('SERVER_ERROR');
      }
    }
  };

  useEffect(() => {
    if (initialToken && user) {
      verifyQR(initialToken);
    } else if (initialToken && !user) {
      // Waiting for auth or not logged in
    }
  }, [initialToken, user]);

  const handleManualSubmit = (e) => {
    e.preventDefault();
    if (tokenInput.trim()) {
      verifyQR(tokenInput.trim());
    }
  };

  const handleConfirmCollection = async () => {
    if (!checklistReviewed) return;

    if (!navigator.onLine) {
      setErrorMessage('Cannot confirm collection while offline. Please connect to the internet to complete collection confirmation with the server.');
      setViewState('SERVER_ERROR');
      return;
    }

    setViewState('CONFIRMING');
    setErrorMessage('');

    try {
      const res = await axios.post('/api/qr/confirm', {
        token: activeToken,
        beneficiariesServedEstimate: beneficiariesEstimate ? parseInt(beneficiariesEstimate, 10) : undefined,
        notes: notes.trim(),
        checklistAcknowledged: true,
      });

      if (res.data && res.data.success) {
        setSuccessData(res.data.collection);
        setViewState('SUCCESS');
      } else {
        setViewState('SERVER_ERROR');
        setErrorMessage(res.data?.message || 'Collection confirmation failed.');
      }
    } catch (err) {
      const data = err.response?.data;
      if (data?.code === 'QR_ALREADY_USED') {
        setErrorMessage(data.message || 'This QR code has already been used to confirm this food collection and is no longer valid.');
        setViewState('ALREADY_USED');
      } else {
        setErrorMessage(data?.message || 'Unable to confirm collection. Please try again.');
        setViewState('SERVER_ERROR');
      }
    }
  };

  // 1. Not logged in state
  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 py-12 px-4 flex items-center justify-center">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-xl p-8 border border-slate-200 text-center">
          <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4 text-[#047857]">
            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-slate-800 mb-2">Authentication Required</h2>
          <p className="text-slate-600 mb-6 text-sm">
            Please log in with your authorized Recipient Organization or FoodLink Volunteer account to inspect and verify this QR collection.
          </p>
          <Link
            to={`/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`}
            className="block w-full py-3 bg-[#047857] hover:bg-[#065f46] text-white font-bold rounded-xl shadow-lg transition"
          >
            Log In to Continue
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto">
        {/* Navigation Breadcrumb */}
        <div className="mb-6 flex items-center justify-between">
          <Link to="/" className="text-sm font-semibold text-slate-500 hover:text-[#047857] flex items-center gap-1">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            Back to Dashboard
          </Link>
          <span className="text-xs font-semibold px-3 py-1 bg-emerald-100 text-[#047857] rounded-full uppercase tracking-wider">
            QR Authentication Gateway
          </span>
        </div>

        {/* State: IDLE / Manual Token Input or Camera Scan */}
        {viewState === 'IDLE' && (
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 text-center max-w-lg mx-auto">
            <div className="w-16 h-16 bg-emerald-100 text-[#047857] rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-slate-800 mb-2">Scan or Enter QR Code</h2>
            <p className="text-slate-600 text-sm mb-6">
              Use your device camera to scan the donor&apos;s collection QR code, or enter the security token manually.
            </p>

            {/* Quick Camera Action */}
            <div className="mb-6">
              <button
                type="button"
                onClick={() => setShowCameraScanner(true)}
                className="w-full py-3.5 px-4 bg-[#047857] hover:bg-[#065f46] text-white font-bold rounded-xl shadow-md transition flex items-center justify-center gap-2"
              >
                <svg className="w-5 h-5 text-emerald-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                Scan with Camera
              </button>
            </div>

            <div className="relative flex py-2 items-center mb-6">
              <div className="flex-grow border-t border-slate-200"></div>
              <span className="flex-shrink mx-4 text-xs font-semibold text-slate-400 uppercase tracking-wider">or enter manually</span>
              <div className="flex-grow border-t border-slate-200"></div>
            </div>

            <form onSubmit={handleManualSubmit} className="space-y-4 text-left">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  QR Security Token or Scanned URL
                </label>
                <input
                  type="text"
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  placeholder="e.g. 9b78a9c1... or https://surplink.vercel.app/qr/verify?token=..."
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#047857] text-sm"
                  required
                />
              </div>
              <button
                type="submit"
                className="w-full py-3 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold rounded-xl transition"
              >
                Verify Code
              </button>
            </form>

            {showCameraScanner && (
              <QRCameraScanner
                onScanSuccess={handleCameraScan}
                onClose={() => setShowCameraScanner(false)}
              />
            )}
          </div>
        )}

        {/* State: LOADING */}
        {viewState === 'LOADING' && (
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-12 text-center max-w-lg mx-auto">
            <div className="animate-spin rounded-full h-14 w-14 border-4 border-emerald-500 border-t-transparent mx-auto mb-4"></div>
            <h3 className="text-xl font-bold text-slate-800 mb-1">Verifying QR...</h3>
            <p className="text-slate-500 text-sm">Validating cryptographic token, collection window, and authorized roles with FoodLink database.</p>
          </div>
        )}

        {/* State: ALREADY USED */}
        {viewState === 'ALREADY_USED' && (
          <div className="bg-white rounded-2xl shadow-sm border border-amber-200 p-8 text-center max-w-lg mx-auto">
            <div className="w-16 h-16 bg-amber-100 text-amber-700 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <div className="inline-block px-3 py-1 bg-red-100 text-red-700 text-xs font-black rounded-full uppercase tracking-wider mb-2">
              QR Status: PERMANENTLY USED
            </div>
            <h2 className="text-2xl font-bold text-slate-800 mb-2">QR Code Already Used</h2>
            <p className="text-slate-600 text-sm mb-6">
              This QR code has already been used to confirm this food collection and is no longer valid.
            </p>

            {alreadyUsedData && (
              <div className="bg-slate-50 rounded-xl p-4 text-left border border-slate-200 text-xs space-y-2 mb-6">
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">Food Listing:</span>
                  <span className="font-bold text-slate-800">{alreadyUsedData.foodName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">Quantity Handed Over:</span>
                  <span className="font-bold text-slate-800">{alreadyUsedData.quantity} {alreadyUsedData.unit}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">Recipient Organization:</span>
                  <span className="font-bold text-slate-800">{alreadyUsedData.recipientName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">Confirmed At:</span>
                  <span className="font-bold text-slate-800">{formatDate(alreadyUsedData.collectedAt)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">Reference:</span>
                  <span className="font-mono text-slate-700">{alreadyUsedData.verificationReference?.substring(0, 16)}...</span>
                </div>
              </div>
            )}

            <button
              onClick={() => {
                setViewState('IDLE');
                setTokenInput('');
              }}
              className="w-full py-3 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-xl transition"
            >
              Verify Another QR Code
            </button>
          </div>
        )}

        {/* State: EXPIRED */}
        {viewState === 'EXPIRED' && (
          <div className="bg-white rounded-2xl shadow-sm border border-amber-200 p-8 text-center max-w-lg mx-auto">
            <div className="w-16 h-16 bg-amber-100 text-amber-700 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div className="inline-block px-3 py-1 bg-amber-100 text-amber-800 text-xs font-black rounded-full uppercase tracking-wider mb-2">
              QR Status: EXPIRED
            </div>
            <h2 className="text-2xl font-bold text-slate-800 mb-2">QR Code Expired</h2>
            <p className="text-slate-600 text-sm mb-6">
              The collection window for this surplus food has passed and this QR code is no longer valid.
            </p>
            <button
              onClick={() => setViewState('IDLE')}
              className="w-full py-3 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-xl transition"
            >
              Back to Verification
            </button>
          </div>
        )}

        {/* State: CANCELLED */}
        {viewState === 'CANCELLED' && (
          <div className="bg-white rounded-2xl shadow-sm border border-rose-200 p-8 text-center max-w-lg mx-auto">
            <div className="w-16 h-16 bg-rose-100 text-rose-700 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </div>
            <div className="inline-block px-3 py-1 bg-rose-100 text-rose-800 text-xs font-black rounded-full uppercase tracking-wider mb-2">
              QR Status: CANCELLED
            </div>
            <h2 className="text-2xl font-bold text-slate-800 mb-2">QR Code Cancelled</h2>
            <p className="text-slate-600 text-sm mb-6">
              {errorMessage || 'This food listing or claim was cancelled and is no longer valid for collection.'}
            </p>
            <button
              onClick={() => setViewState('IDLE')}
              className="w-full py-3 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-xl transition"
            >
              Verify Another Code
            </button>
          </div>
        )}

        {/* State: UNAUTHORIZED */}
        {viewState === 'UNAUTHORIZED' && (
          <div className="bg-white rounded-2xl shadow-sm border border-rose-200 p-8 text-center max-w-lg mx-auto">
            <div className="w-16 h-16 bg-rose-100 text-rose-700 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-slate-800 mb-2">Unauthorized</h2>
            <p className="text-slate-600 text-sm mb-6">
              {errorMessage || 'You are not authorized to confirm this collection.'}
            </p>
            <button
              onClick={() => setViewState('IDLE')}
              className="w-full py-3 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-xl transition"
            >
              Back to Scanner
            </button>
          </div>
        )}

        {/* State: INVALID / SERVER_ERROR */}
        {(viewState === 'INVALID' || viewState === 'SERVER_ERROR') && (
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 text-center max-w-lg mx-auto">
            <div className="w-16 h-16 bg-slate-100 text-slate-600 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-slate-800 mb-2">
              {viewState === 'INVALID' ? 'Invalid QR Code' : 'Server Error'}
            </h2>
            <p className="text-slate-600 text-sm mb-6">
              {errorMessage || 'Unable to confirm collection. Please check the code and try again.'}
            </p>
            <button
              onClick={() => setViewState('IDLE')}
              className="w-full py-3 bg-[#047857] hover:bg-[#065f46] text-white font-bold rounded-xl transition"
            >
              Try Another Code
            </button>
          </div>
        )}

        {/* State: SUCCESS (After Confirmation) */}
        {viewState === 'SUCCESS' && successData && (
          <div className="bg-white rounded-2xl shadow-xl border border-emerald-200 p-8 text-center max-w-2xl mx-auto">
            <div className="w-20 h-20 bg-emerald-100 text-[#047857] rounded-full flex items-center justify-center mx-auto mb-5 shadow-inner">
              <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <div className="inline-block px-3 py-1 bg-emerald-100 text-[#047857] text-xs font-black rounded-full uppercase tracking-wider mb-2">
              QR Status: PERMANENTLY USED
            </div>
            <h1 className="text-3xl font-black text-slate-900 mb-2">Collection Confirmed</h1>
            <p className="text-emerald-800 font-semibold mb-6">
              Food collection has been successfully confirmed. This QR code can no longer be used.
            </p>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 text-left space-y-3 mb-8">
              <div className="flex justify-between items-center pb-2 border-b border-slate-200">
                <span className="text-slate-500 font-semibold text-sm">Food Listing:</span>
                <span className="text-slate-900 font-bold text-base">{successData.foodName}</span>
              </div>
              <div className="flex justify-between items-center pb-2 border-b border-slate-200">
                <span className="text-slate-500 font-semibold text-sm">Quantity Handed Over:</span>
                <span className="text-[#047857] font-black text-base">{successData.quantity} {successData.unit}</span>
              </div>
              <div className="flex justify-between items-center pb-2 border-b border-slate-200">
                <span className="text-slate-500 font-semibold text-sm">Donor:</span>
                <span className="text-slate-800 font-bold text-sm">{successData.donorName}</span>
              </div>
              <div className="flex justify-between items-center pb-2 border-b border-slate-200">
                <span className="text-slate-500 font-semibold text-sm">Recipient Organization:</span>
                <span className="text-slate-800 font-bold text-sm">{successData.recipientName}</span>
              </div>
              <div className="flex justify-between items-center pb-2 border-b border-slate-200">
                <span className="text-slate-500 font-semibold text-sm">Collection Mode:</span>
                <span className="text-slate-800 font-bold text-sm">
                  {successData.collectionMode === 'FOODLINK_VOLUNTEER' ? 'FoodLink Volunteer' : "Recipient's Representative"}
                </span>
              </div>
              <div className="flex justify-between items-center pb-2 border-b border-slate-200">
                <span className="text-slate-500 font-semibold text-sm">Confirmation Date & Time:</span>
                <span className="text-slate-800 font-medium text-sm">{formatDate(successData.confirmedAt)}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-semibold text-sm">Collection Reference:</span>
                <span className="font-mono text-xs text-slate-600 bg-slate-200 px-2 py-1 rounded">
                  {successData.verificationReference?.substring(0, 18)}...
                </span>
              </div>
            </div>

            <button
              onClick={() => navigate('/')}
              className="w-full py-4 bg-[#047857] hover:bg-[#065f46] text-white font-bold rounded-xl shadow-lg transition text-base"
            >
              Return to FoodLink Dashboard
            </button>
          </div>
        )}

        {/* State: VALID / ACTIVE (Show complete food information for review) */}
        {(viewState === 'VALID' || viewState === 'CONFIRMING') && verifiedData && (
          <div className="space-y-6">
            {/* Top Status Header */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-emerald-100 text-[#047857] uppercase tracking-wider">
                    QR STATUS: ACTIVE
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-100 text-blue-800">
                    {verifiedData.pickup?.collectionMode === 'FOODLINK_VOLUNTEER'
                      ? 'FoodLink Volunteer Mode'
                      : 'Recipient Representative Mode'}
                  </span>
                </div>
                <h1 className="text-2xl font-black text-slate-900">
                  {verifiedData.food?.foodName}
                </h1>
                <p className="text-sm text-slate-500">
                  Listing Ref: {verifiedData.pickup?.donationReference} • Claim Ref: {verifiedData.pickup?.claimReference}
                </p>
              </div>

              <div className="text-left sm:text-right">
                <div className="text-3xl font-black text-[#047857]">
                  {verifiedData.food?.quantity} {verifiedData.food?.unit}
                </div>
                <span className="text-xs text-slate-500 uppercase tracking-wider font-bold">Surplus Quantity</span>
              </div>
            </div>

            {/* Main Content Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* 1. Food Information Card */}
              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-4">
                <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2 border-b border-slate-100 pb-3">
                  <svg className="w-5 h-5 text-[#047857]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                  </svg>
                  Food Details
                </h2>

                {verifiedData.food?.foodImageUrl && (
                  <div className="rounded-xl overflow-hidden border border-slate-200 max-h-48 bg-slate-100">
                    <img
                      src={verifiedData.food.foodImageUrl}
                      alt={verifiedData.food.foodName}
                      className="w-full h-48 object-cover"
                    />
                  </div>
                )}

                <div className="space-y-2.5 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-500 font-medium">Category:</span>
                    <span className="font-semibold text-slate-800">{verifiedData.food?.category}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 font-medium">Dietary Type:</span>
                    <span className={`font-bold px-2 py-0.5 rounded text-xs ${verifiedData.food?.foodType === 'Veg' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                      {verifiedData.food?.foodType}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 font-medium">Preparation Time:</span>
                    <span className="font-semibold text-slate-800">{formatDate(verifiedData.food?.preparationDateTime)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 font-medium">Use-By / Best Before:</span>
                    <span className="font-bold text-amber-700">{formatDate(verifiedData.food?.bestBeforeDateTime)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 font-medium">Available Until:</span>
                    <span className="font-semibold text-slate-800">{formatDate(verifiedData.food?.availableUntilDateTime)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 font-medium">Pickup Window:</span>
                    <span className="font-semibold text-slate-800">
                      {verifiedData.food?.pickupDate} ({verifiedData.food?.pickupStartTime} - {verifiedData.food?.pickupEndTime})
                    </span>
                  </div>

                  <div className="pt-2 border-t border-slate-100">
                    <span className="text-slate-500 font-medium block mb-1">Description:</span>
                    <p className="text-slate-700 bg-slate-50 p-2.5 rounded-lg text-xs">
                      {verifiedData.food?.description || 'Not provided by donor'}
                    </p>
                  </div>

                  {verifiedData.food?.ingredients && verifiedData.food.ingredients.length > 0 && (
                    <div>
                      <span className="text-slate-500 font-medium block mb-1">Ingredients:</span>
                      <div className="flex flex-wrap gap-1">
                        {verifiedData.food.ingredients.map((ing, i) => (
                          <span key={i} className="px-2 py-0.5 bg-slate-100 text-slate-700 text-xs rounded">
                            {ing}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {verifiedData.food?.allergens && verifiedData.food.allergens.length > 0 && (
                    <div>
                      <span className="text-slate-500 font-medium block mb-1 text-red-600 font-bold">Allergens Declared:</span>
                      <div className="flex flex-wrap gap-1">
                        {verifiedData.food.allergens.map((alg, i) => (
                          <span key={i} className="px-2 py-0.5 bg-red-100 text-red-700 text-xs font-bold rounded">
                            ⚠️ {alg}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div>
                    <span className="text-slate-500 font-medium block mb-1">Handling / Special Instructions:</span>
                    <p className="text-slate-700 bg-slate-50 p-2.5 rounded-lg text-xs italic">
                      {verifiedData.food?.specialInstructions || 'Not provided by donor'}
                    </p>
                  </div>
                </div>
              </div>

              {/* 2. Donor, Recipient & Logistics Card */}
              <div className="space-y-6">
                {/* Donor Info */}
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-3">
                  <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2 border-b border-slate-100 pb-3">
                    <svg className="w-5 h-5 text-[#047857]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                    </svg>
                    Donor Information
                  </h2>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Donor Name:</span>
                      <span className="font-bold text-slate-800">{verifiedData.donor?.name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Organization / Type:</span>
                      <span className="font-semibold text-slate-800">
                        {verifiedData.donor?.organizationName !== 'Not provided by donor'
                          ? verifiedData.donor?.organizationName
                          : verifiedData.donor?.donorType}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Location:</span>
                      <span className="font-medium text-slate-800">
                        {verifiedData.pickup?.street}, {verifiedData.pickup?.city}, {verifiedData.pickup?.state}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Verification:</span>
                      <span className="px-2 py-0.5 bg-emerald-100 text-[#047857] text-xs font-bold rounded">
                        ✓ {verifiedData.donor?.verificationStatus || 'VERIFIED'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Recipient & Representative Info */}
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-3">
                  <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2 border-b border-slate-100 pb-3">
                    <svg className="w-5 h-5 text-[#047857]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                    </svg>
                    Recipient & Collection Mode
                  </h2>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Recipient Org:</span>
                      <span className="font-bold text-slate-800">{verifiedData.recipient?.organizationName}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Type:</span>
                      <span className="font-semibold text-slate-800">{verifiedData.recipient?.recipientType}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Representative:</span>
                      <span className="font-bold text-slate-800">{verifiedData.recipient?.representativeName}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Contact Number:</span>
                      <span className="font-medium text-slate-800">{verifiedData.recipient?.representativeContact}</span>
                    </div>
                    {verifiedData.recipient?.vehicleNumber && (
                      <div className="flex justify-between">
                        <span className="text-slate-500">Vehicle Number:</span>
                        <span className="font-medium text-slate-800">{verifiedData.recipient?.vehicleNumber}</span>
                      </div>
                    )}

                    {verifiedData.pickup?.volunteer && (
                      <div className="pt-2 border-t border-slate-100 bg-blue-50 p-2.5 rounded-xl">
                        <div className="font-bold text-blue-900 text-xs mb-1 uppercase tracking-wide">
                          Assigned FoodLink Volunteer
                        </div>
                        <div className="text-xs text-blue-800 font-semibold">
                          {verifiedData.pickup.volunteer.name} ({verifiedData.pickup.volunteer.transportationCapability})
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* 3. Donor Checklist Section */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-4">
              <h2 className="text-lg font-bold text-slate-800 flex items-center justify-between border-b border-slate-100 pb-3">
                <span className="flex items-center gap-2">
                  <svg className="w-5 h-5 text-[#047857]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                  </svg>
                  Donor Checklist Verification
                </span>
                <span className="text-xs font-semibold text-slate-500">
                  Affirmations supplied by donor
                </span>
              </h2>

              <p className="text-xs text-slate-500 italic bg-amber-50 border border-amber-200 p-3 rounded-xl text-amber-900">
                Notice: FoodLink facilitates transparent handover by displaying checklist details affirmed by the donor during food listing. FoodLink does not physically inspect or independently certify food safety. Please verify on-site.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                {verifiedData.checklist && verifiedData.checklist.length > 0 ? (
                  verifiedData.checklist.map((item, idx) => (
                    <div key={idx} className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 text-sm">
                      <span className="text-[#047857] font-bold text-base mt-0.5">✓</span>
                      <div>
                        <span className="text-slate-800 font-medium">{item.item}</span>
                        {item.isMandatory && (
                          <span className="ml-2 text-[10px] font-bold uppercase text-[#047857] bg-emerald-100 px-1.5 py-0.5 rounded">
                            Required
                          </span>
                        )}
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-slate-400 text-sm italic col-span-2">No specific donor checklist affirmations provided.</p>
                )}
              </div>
            </div>

            {/* 4. Confirmation Action Box */}
            <div className="bg-gradient-to-br from-emerald-50 to-slate-50 rounded-2xl border-2 border-emerald-500/30 p-6 sm:p-8 space-y-6">
              <div>
                <h3 className="text-xl font-black text-slate-900 mb-1">
                  Review & Confirm Food Collection
                </h3>
                <p className="text-sm text-slate-600">
                  Please verify the food details and donor checklist before confirming collection. Once confirmed, this QR code will become permanently useless.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Beneficiaries Served Estimate
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={beneficiariesEstimate}
                    onChange={(e) => setBeneficiariesEstimate(e.target.value)}
                    placeholder="e.g. 50"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#047857] text-sm bg-white"
                  />
                  <span className="text-[11px] text-slate-400">Estimated individuals served with this collection</span>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    On-Site Notes / Remarks (Optional)
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g. Clean thermal boxes inspected, packed securely"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#047857] text-sm bg-white"
                  />
                  <span className="text-[11px] text-slate-400">Recorded permanently in collection audit record</span>
                </div>
              </div>

              <div className="pt-2 border-t border-emerald-200/50">
                <label className="flex items-start gap-3 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={checklistReviewed}
                    onChange={(e) => setChecklistReviewed(e.target.checked)}
                    className="mt-1 h-5 w-5 rounded border-slate-300 text-[#047857] focus:ring-[#047857]"
                  />
                  <span className="text-sm font-semibold text-slate-800">
                    I have physically inspected the surplus food and reviewed the donor checklist affirmations. I confirm this food collection handover.
                  </span>
                </label>
              </div>

              <button
                type="button"
                disabled={!checklistReviewed || viewState === 'CONFIRMING'}
                onClick={handleConfirmCollection}
                className={`w-full py-4 rounded-xl font-bold text-base shadow-xl flex items-center justify-center gap-2 transition ${
                  checklistReviewed && viewState !== 'CONFIRMING'
                    ? 'bg-[#047857] hover:bg-[#065f46] text-white cursor-pointer transform hover:-translate-y-0.5'
                    : 'bg-slate-300 text-slate-500 cursor-not-allowed'
                }`}
              >
                {viewState === 'CONFIRMING' ? (
                  <>
                    <div className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent"></div>
                    <span>Atomically Confirming Collection...</span>
                  </>
                ) : (
                  <>
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
                    </svg>
                    <span>Confirm Food & Collection</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
