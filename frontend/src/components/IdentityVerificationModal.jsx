import React, { useState, useEffect, useContext } from 'react';
import axios from 'axios';
import { AuthContext } from '../context/AuthContext';
import Button from './Button';
import { validateAadhaarChecksum } from '../utils/aadhaarValidator';

export default function IdentityVerificationModal({ isOpen, onClose, onSuccess }) {
  const { refreshUser } = useContext(AuthContext);

  const [aadhaarRaw, setAadhaarRaw] = useState('');
  const [consentGiven, setConsentGiven] = useState(false);
  const [referenceId, setReferenceId] = useState('');
  const [maskedMobile, setMaskedMobile] = useState('');
  const [last4, setLast4] = useState('');
  const [otpCode, setOtpCode] = useState('');

  const [otpSent, setOtpSent] = useState(false);
  const [verifiedSuccess, setVerifiedSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);

  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [cooldown, setCooldown] = useState(0);

  // Cooldown countdown timer
  useEffect(() => {
    let timer;
    if (cooldown > 0) {
      timer = setInterval(() => {
        setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [cooldown]);

  // Reset modal state on close or re-open
  useEffect(() => {
    if (!isOpen) {
      setAadhaarRaw('');
      setConsentGiven(false);
      setReferenceId('');
      setMaskedMobile('');
      setLast4('');
      setOtpCode('');
      setOtpSent(false);
      setVerifiedSuccess(false);
      setLoading(false);
      setOtpLoading(false);
      setError('');
      setSuccessMsg('');
      setCooldown(0);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleAadhaarChange = (e) => {
    const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 12);
    setAadhaarRaw(digitsOnly);
    setError('');
    setSuccessMsg('');
  };

  const formattedDisplay = aadhaarRaw.replace(/(\d{4})(?=\d)/g, '$1 ');
  const isAadhaarValidChecksum = aadhaarRaw.length === 12 && validateAadhaarChecksum(aadhaarRaw);

  const handleSendOtp = async () => {
    if (!consentGiven) {
      setError('Please provide consent for identity verification to proceed.');
      return;
    }
    if (aadhaarRaw.length !== 12) {
      setError('Please enter a 12-digit Aadhaar number.');
      return;
    }
    if (!validateAadhaarChecksum(aadhaarRaw)) {
      setError('Invalid Aadhaar number checksum. Please check the digits and try again.');
      return;
    }

    setError('');
    setSuccessMsg('');
    setLoading(true);

    try {
      const res = await axios.post('/api/auth/aadhaar/send-otp', {
        aadhaarNumber: aadhaarRaw,
        consentGiven: true,
      });

      setReferenceId(res.data.referenceId);
      setMaskedMobile(res.data.maskedMobile || '');
      setOtpSent(true);
      setCooldown(60);
      setSuccessMsg(res.data.message || 'Verification OTP sent to mobile registered with Aadhaar.');
    } catch (err) {
      const status = err.response?.status;
      const serverMsg = err.response?.data?.message;

      if (status === 503 || serverMsg === 'Aadhaar verification service is not configured.') {
        setError('Aadhaar verification service is not configured.');
      } else {
        setError(serverMsg || 'Failed to dispatch Aadhaar OTP. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    const cleanOtp = otpCode.replace(/\D/g, '').slice(0, 6);
    if (!cleanOtp || cleanOtp.length !== 6) {
      setError('Please enter the 6-digit OTP received on your mobile.');
      return;
    }

    setError('');
    setSuccessMsg('');
    setOtpLoading(true);

    try {
      const res = await axios.post('/api/auth/aadhaar/verify-otp', {
        referenceId,
        otp: cleanOtp,
      });

      setVerifiedSuccess(true);
      setLast4(res.data.last4 || aadhaarRaw.slice(-4));
      setSuccessMsg('Aadhaar identity verified successfully! ✓');
      setError('');

      // Refresh context user session
      if (refreshUser) {
        await refreshUser();
      }

      if (onSuccess) {
        onSuccess(res.data);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'The OTP could not be verified. Please check and try again.');
    } finally {
      setOtpLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black bg-opacity-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-lg w-full p-6 relative border border-[#DDE3DD]">
        {/* Header */}
        <div className="flex justify-between items-start mb-4 pb-3 border-b border-[#DDE3DD]">
          <div>
            <h2 className="text-lg font-bold text-[#1F2924] flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-[#EAF2EC] text-[#2F6B4F] flex items-center justify-center text-xs font-bold">
                🛡️
              </span>
              Individual Donor Identity Verification
            </h2>
            <p className="text-xs text-[#68736D] mt-1">
              Real Aadhaar-based verification required before posting surplus food.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#68736D] hover:text-[#1F2924] text-lg font-bold px-2 py-0.5 rounded transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Verification Policy Notice */}
        <div className="mb-4 p-3 bg-[#F4F8F5] border border-[#7FAF78] rounded-md text-xs text-[#2F6B4F] leading-relaxed">
          <strong>FoodLink Safety Policy:</strong> Identity verification is required for Individual Donor accounts before posting food, according to the application's verification policy. This protects recipient organizations and ensures transparent food safety tracking.
        </div>

        {/* Alerts */}
        {error && (
          <div className="mb-4 p-3 bg-[#FDF0F0] border border-[#F5C2C2] text-xs font-medium text-[#C94C4C] rounded-md leading-relaxed">
            <span className="font-bold">Error: </span>
            {error}
          </div>
        )}

        {successMsg && !verifiedSuccess && (
          <div className="mb-4 p-3 bg-[#EAF2EC] border border-[#7FAF78] text-xs font-medium text-[#2F6B4F] rounded-md">
            {successMsg}
          </div>
        )}

        {/* State 1: Verification Completed */}
        {verifiedSuccess ? (
          <div className="text-center py-4 space-y-4">
            <div className="w-14 h-14 bg-[#2F6B4F] text-white rounded-full flex items-center justify-center text-2xl mx-auto shadow-sm">
              ✓
            </div>
            <div>
              <h3 className="text-base font-bold text-[#1F2924]">Identity Successfully Verified</h3>
              <p className="text-xs text-[#68736D] mt-1">
                Your Aadhaar verification has been securely validated with the authorized provider.
              </p>
              <div className="inline-block mt-3 px-3 py-1.5 bg-[#F4F8F5] border border-[#7FAF78] rounded font-mono text-sm font-semibold text-[#1F2924] tracking-widest">
                •••• •••• {last4 || '••••'}
              </div>
            </div>
            <p className="text-xs text-[#2F6B4F] font-medium">
              You are now fully authorized to post surplus food listings.
            </p>
            <div className="pt-2">
              <Button variant="primary" onClick={onClose} className="w-full">
                Proceed to Food Listings
              </Button>
            </div>
          </div>
        ) : !otpSent ? (
          /* State 2: Enter Aadhaar & Consent */
          <div className="space-y-4">
            {/* Consent Agreement */}
            <div className="p-3.5 bg-white border border-[#DDE3DD] rounded-md shadow-card">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentGiven}
                  onChange={(e) => {
                    setConsentGiven(e.target.checked);
                    setError('');
                  }}
                  className="mt-0.5 h-4 w-4 text-[#2F6B4F] border-[#DDE3DD] rounded focus:ring-[#2F6B4F]"
                />
                <span className="text-xs text-[#1F2924] leading-relaxed">
                  I give consent for FoodLink to initiate Aadhaar-based OTP verification through an authorized provider. I understand this is required to post surplus food, and that my raw 12-digit Aadhaar number is never permanently stored.
                </span>
              </label>
            </div>

            {/* Aadhaar Input */}
            <div>
              <label htmlFor="modalAadhaarInput" className="block text-xs font-semibold text-[#1F2924] mb-1">
                12-Digit Aadhaar Number <span className="text-[#C94C4C]">*</span>
              </label>
              <input
                id="modalAadhaarInput"
                type="text"
                inputMode="numeric"
                maxLength={14}
                value={formattedDisplay}
                onChange={handleAadhaarChange}
                placeholder="5432 8765 4321"
                disabled={loading}
                className="block w-full rounded-md border border-[#DDE3DD] bg-white px-3 py-2 text-sm font-mono tracking-wider text-[#1F2924] placeholder-[#8A968F] shadow-card focus:border-[#2F6B4F] focus:ring-[#2F6B4F] transition-colors"
              />
              <p className="text-[11px] text-[#68736D] mt-1">
                {aadhaarRaw.length === 12
                  ? isAadhaarValidChecksum
                    ? '✓ Valid checksum'
                    : '⚠ Invalid checksum. Check the 12 digits.'
                  : 'Enter 12 digits without symbols.'}
              </p>
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={onClose} disabled={loading}>
                Cancel
              </Button>
              <Button
                type="button"
                variant="primary"
                onClick={handleSendOtp}
                disabled={loading || !consentGiven || !isAadhaarValidChecksum}
              >
                {loading ? 'Dispatching OTP...' : 'Send Verification OTP'}
              </Button>
            </div>
          </div>
        ) : (
          /* State 3: Enter OTP */
          <div className="space-y-4">
            <div className="p-3.5 bg-white border border-[#DDE3DD] rounded-md shadow-card space-y-3">
              <div className="flex items-start gap-2">
                <span className="text-[#2F6B4F] text-base leading-none">📱</span>
                <div className="text-xs text-[#475569] leading-relaxed">
                  <span className="font-semibold text-[#1F2924]">OTP dispatched: </span>
                  Enter the 6-digit verification code sent to the mobile number registered with your Aadhaar
                  {maskedMobile ? (
                    <span className="font-mono font-semibold text-[#1F2924] ml-1">({maskedMobile})</span>
                  ) : null}.
                </div>
              </div>

              <div>
                <label htmlFor="modalOtpInput" className="block text-xs font-semibold text-[#1F2924] mb-1">
                  6-Digit Aadhaar OTP <span className="text-[#C94C4C]">*</span>
                </label>
                <input
                  id="modalOtpInput"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="e.g. 123456"
                  disabled={otpLoading}
                  className="block w-full rounded-md border border-[#DDE3DD] bg-white px-3 py-2 text-sm font-mono tracking-widest text-[#1F2924] placeholder-[#8A968F] shadow-card focus:border-[#2F6B4F] focus:ring-[#2F6B4F] transition-colors"
                />
              </div>

              <div className="flex items-center justify-between text-xs text-[#68736D] pt-1">
                <span>Maximum 3 verification attempts.</span>
                {cooldown > 0 ? (
                  <span className="text-[#8A968F]">Resend in {cooldown}s</span>
                ) : (
                  <button
                    type="button"
                    onClick={handleSendOtp}
                    disabled={loading}
                    className="text-[#2F6B4F] hover:underline font-semibold"
                  >
                    Resend OTP
                  </button>
                )}
              </div>
            </div>

            <div className="pt-2 flex justify-between items-center">
              <button
                type="button"
                onClick={() => {
                  setOtpSent(false);
                  setOtpCode('');
                  setError('');
                  setSuccessMsg('');
                }}
                disabled={otpLoading}
                className="text-xs text-[#475569] hover:underline"
              >
                ← Change Aadhaar Number
              </button>
              <div className="flex gap-2">
                <Button type="button" variant="secondary" onClick={onClose} disabled={otpLoading}>
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  onClick={handleVerifyOtp}
                  disabled={otpLoading || otpCode.length !== 6}
                >
                  {otpLoading ? 'Verifying...' : 'Verify OTP'}
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
