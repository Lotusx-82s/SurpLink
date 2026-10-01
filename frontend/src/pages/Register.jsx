import React, { useState, useEffect, useContext } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { AuthContext } from '../context/AuthContext';
import Card from '../components/Card';
import Input from '../components/Input';
import Button from '../components/Button';
import Select from '../components/Select';
import Logo from '../components/Logo';

const FOOD_CATEGORY_OPTIONS = [
  'Cooked Meals',
  'Bakery & Breads',
  'Raw Produce & Vegetables',
  'Dairy Products',
  'Packaged Foods',
  'Beverages',
];

export default function Register() {
  const { register } = useContext(AuthContext);
  const [searchParams] = useSearchParams();

  // Role: default to DONOR, or RECIPIENT if specified in URL
  const initialRole = searchParams.get('role') === 'RECIPIENT' ? 'RECIPIENT' : 'DONOR';
  const [role, setRole] = useState(initialRole);

  // Dynamic Donor Type: null by default so user is asked "Select Donor Type" first
  // If ?type=certified or ?type=individual is passed, preselect accordingly
  const initialTypeParam = searchParams.get('type');
  const initialCategory =
    initialTypeParam === 'individual'
      ? 'INDIVIDUAL'
      : initialTypeParam === 'certified'
      ? 'CERTIFIED_ORGANIZATION'
      : null;

  const [donorCategory, setDonorCategory] = useState(initialCategory);

  // Certified / Organization Donor Fields
  const [organizationName, setOrganizationName] = useState('');
  const [authorizedPersonName, setAuthorizedPersonName] = useState('');
  const [organizationType, setOrganizationType] = useState('Restaurant');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [supportingDocumentUrl, setSupportingDocumentUrl] = useState('');
  const [operatingHours, setOperatingHours] = useState('');
  const [preferredPickupTime, setPreferredPickupTime] = useState('');
  const [estimatedDailySurplus, setEstimatedDailySurplus] = useState('');
  const [commonFoodCategories, setCommonFoodCategories] = useState(['Cooked Meals']);

  // Individual Donor Fields
  const [fullName, setFullName] = useState('');
  const [eventSourceType, setEventSourceType] = useState('Wedding/event organizer');
  const [basicFoodSourceInfo, setBasicFoodSourceInfo] = useState('');

  // Recipient Organization Fields
  const [recipientType, setRecipientType] = useState('NGO');
  const [recipientOrgName, setRecipientOrgName] = useState('');
  const [recipientRegNumber, setRecipientRegNumber] = useState('');
  const [contactPersonName, setContactPersonName] = useState('');
  const [contactPersonRole, setContactPersonRole] = useState('');

  // Shared Contact & Address
  const [phone, setPhone] = useState('');
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [postalCode, setPostalCode] = useState('');

  // Shared Account Credentials
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Real Email OTP State
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpError, setOtpError] = useState('');
  const [otpSuccessMsg, setOtpSuccessMsg] = useState('');
  const [cooldown, setCooldown] = useState(0);

  // Form Submission State
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Resend cooldown timer
  useEffect(() => {
    let timer;
    if (cooldown > 0) {
      timer = setInterval(() => {
        setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [cooldown]);

  const toggleCategory = (cat) => {
    setCommonFoodCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  // Send real OTP
  const handleSendOtp = async () => {
    if (!email || !email.includes('@')) {
      setOtpError('Please enter a valid email address.');
      return;
    }
    setOtpError('');
    setOtpSuccessMsg('');
    setOtpLoading(true);

    try {
      const res = await axios.post('/api/auth/send-otp', { email });
      setOtpSent(true);
      setOtpSuccessMsg(res.data.message || 'Verification code sent to your email.');
      setCooldown(60);
    } catch (err) {
      setOtpError(err.response?.data?.message || 'Failed to dispatch verification code.');
    } finally {
      setOtpLoading(false);
    }
  };

  // Verify OTP
  const handleVerifyOtp = async () => {
    if (!otpCode || otpCode.trim().length !== 6) {
      setOtpError('Please enter the 6-digit code received on your email.');
      return;
    }
    setOtpError('');
    setOtpSuccessMsg('');
    setOtpLoading(true);

    try {
      await axios.post('/api/auth/verify-otp', { email, otp: otpCode.trim() });
      setOtpVerified(true);
      setOtpSuccessMsg('Email successfully verified! ✓');
    } catch (err) {
      setOtpError(err.response?.data?.message || 'Invalid or expired verification code.');
    } finally {
      setOtpLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    // 1. Email OTP validation
    if (!otpVerified) {
      setFormError('Email verification is required. Please verify your email with the OTP code first.');
      return;
    }

    // 2. Phone validation
    const phoneClean = phone.replace(/[^0-9+]/g, '');
    if (!phoneClean || phoneClean.length < 10) {
      setFormError('Please enter a valid contact phone number with at least 10 digits.');
      return;
    }

    // 3. Password validation
    if (password.length < 8) {
      setFormError('Password must be at least 8 characters long.');
      return;
    }
    const hasLetter = /[a-zA-Z]/.test(password);
    const hasNumber = /[0-9]/.test(password);
    if (!hasLetter || !hasNumber) {
      setFormError('Password must contain both letters and numbers.');
      return;
    }
    if (password !== confirmPassword) {
      setFormError('Password and confirmation password do not match.');
      return;
    }

    // 4. Role-specific validation
    if (role === 'DONOR') {
      if (!donorCategory) {
        setFormError('Please select a donor type.');
        return;
      }
      if (donorCategory === 'CERTIFIED_ORGANIZATION') {
        if (!organizationName.trim()) {
          setFormError('Organization name is required.');
          return;
        }
        if (!authorizedPersonName.trim()) {
          setFormError('Authorized person name is required.');
          return;
        }
      } else if (donorCategory === 'INDIVIDUAL') {
        if (!fullName.trim()) {
          setFormError('Full name is required for individual donors.');
          return;
        }
        if (!basicFoodSourceInfo.trim()) {
          setFormError('Basic food source information is required.');
          return;
        }
      }
    } else if (role === 'RECIPIENT') {
      if (!recipientOrgName.trim()) {
        setFormError('Recipient organization legal name is required.');
        return;
      }
      if (!contactPersonName.trim()) {
        setFormError('Authorized contact person name is required.');
        return;
      }
    }

    if (!city.trim() || !stateName.trim()) {
      setFormError('City and State are required.');
      return;
    }

    setSubmitting(true);
    try {
      await register({
        email,
        password,
        confirmPassword,
        role,
        phone: phoneClean,
        donorCategory,
        organizationName: role === 'DONOR' ? organizationName : recipientOrgName,
        authorizedPersonName,
        organizationType,
        registrationNumber: role === 'DONOR' ? registrationNumber : recipientRegNumber,
        supportingDocumentUrl,
        operatingDetails: {
          operatingHours,
          preferredPickupTime,
          estimatedDailySurplus,
        },
        commonFoodCategories,
        fullName: role === 'DONOR' ? fullName : contactPersonName,
        eventSourceType,
        basicFoodSourceInfo,
        recipientType,
        contactPersonName,
        contactPersonRole,
        street,
        city,
        state: stateName,
        postalCode,
      });
    } catch (err) {
      setFormError(err.response?.data?.message || 'Registration failed. Please verify your details.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-10">
      {/* Top Header */}
      <div className="text-center mb-8 flex flex-col items-center">
        <Logo size="lg" className="mb-3" />
        <h1 className="text-2xl font-bold text-[#1F2924]">
          {role === 'DONOR' ? 'Donor Registration' : 'Recipient Organization Registration'}
        </h1>
        <p className="text-sm text-[#475569] mt-1 max-w-md">
          Surplus-food connection and coordination platform connecting donors with recipient organizations.
        </p>

        {/* Clean Role Switcher */}
        <div className="mt-4 inline-flex p-1 bg-white border border-[#DDE3DD] rounded-lg shadow-sm">
          <button
            type="button"
            onClick={() => {
              setRole('DONOR');
              setFormError('');
            }}
            className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              role === 'DONOR'
                ? 'bg-[#2F6B4F] text-white shadow-sm'
                : 'text-[#475569] hover:text-[#1F2924]'
            }`}
          >
            Donor
          </button>
          <button
            type="button"
            onClick={() => {
              setRole('RECIPIENT');
              setFormError('');
            }}
            className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              role === 'RECIPIENT'
                ? 'bg-[#2F6B4F] text-white shadow-sm'
                : 'text-[#475569] hover:text-[#1F2924]'
            }`}
          >
            Recipient Organization
          </button>
        </div>
      </div>

      <Card>
        {formError && (
          <div
            className="mb-6 p-3 bg-red-50 border border-red-200 text-xs font-semibold text-red-700 rounded-md"
            role="alert"
          >
            {formError}
          </div>
        )}

        {/* DONOR REGISTRATION FLOW */}
        {role === 'DONOR' && (
          <div>
            {/* 1. DYNAMIC UI: FIRST ASK "Select Donor Type" */}
            <div className="mb-6 pb-6 border-b border-[#DDE3DD]">
              <label className="block text-sm font-semibold text-[#1F2924] mb-1">
                Select Donor Type <span className="text-[#C94C4C]">*</span>
              </label>
              <p className="text-xs text-[#68736D] mb-3">
                Choose the category that best describes your surplus food source:
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Option 1: Certified / Organization Donor */}
                <div
                  onClick={() => setDonorCategory('CERTIFIED_ORGANIZATION')}
                  className={`p-4 border rounded-md cursor-pointer transition-colors relative ${
                    donorCategory === 'CERTIFIED_ORGANIZATION'
                      ? 'border-[#2F6B4F] bg-[#EAF2EC] ring-1 ring-[#2F6B4F]'
                      : 'border-[#DDE3DD] bg-white hover:border-[#7FAF78]'
                  }`}
                >
                  <div className="flex items-start">
                    <input
                      type="radio"
                      name="donorCategoryChoice"
                      value="CERTIFIED_ORGANIZATION"
                      checked={donorCategory === 'CERTIFIED_ORGANIZATION'}
                      onChange={() => setDonorCategory('CERTIFIED_ORGANIZATION')}
                      className="mt-0.5 h-4 w-4 text-[#2F6B4F] border-[#DDE3DD] focus:ring-[#2F6B4F]"
                    />
                    <div className="ml-3">
                      <span className="block text-sm font-semibold text-[#1F2924]">
                        Certified / Organization Donor
                      </span>
                      <span className="block text-xs text-[#68736D] mt-1 leading-relaxed">
                        Restaurant, Hotel, Bakery, Caterer, Hostel, Food establishment, or Certified food organization.
                      </span>
                    </div>
                  </div>
                </div>

                {/* Option 2: Individual Donor */}
                <div
                  onClick={() => setDonorCategory('INDIVIDUAL')}
                  className={`p-4 border rounded-md cursor-pointer transition-colors relative ${
                    donorCategory === 'INDIVIDUAL'
                      ? 'border-[#2F6B4F] bg-[#EAF2EC] ring-1 ring-[#2F6B4F]'
                      : 'border-[#DDE3DD] bg-white hover:border-[#7FAF78]'
                  }`}
                >
                  <div className="flex items-start">
                    <input
                      type="radio"
                      name="donorCategoryChoice"
                      value="INDIVIDUAL"
                      checked={donorCategory === 'INDIVIDUAL'}
                      onChange={() => setDonorCategory('INDIVIDUAL')}
                      className="mt-0.5 h-4 w-4 text-[#2F6B4F] border-[#DDE3DD] focus:ring-[#2F6B4F]"
                    />
                    <div className="ml-3">
                      <span className="block text-sm font-semibold text-[#1F2924]">
                        Individual Donor
                      </span>
                      <span className="block text-xs text-[#68736D] mt-1 leading-relaxed">
                        Wedding/event organizer, Birthday event, Community event, or Personal/household donor.
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {!donorCategory && (
                <p className="text-xs text-[#D99A2B] font-medium mt-3 bg-amber-50 p-2.5 rounded border border-amber-200">
                  Please select one of the donor types above to view and complete the registration form.
                </p>
              )}
            </div>

            {/* AFTER SELECTION: DISPLAY ONLY THE RELEVANT FORM */}
            {donorCategory && (
              <form onSubmit={handleSubmit} noValidate>
                {/* 1. CERTIFIED / ORGANIZATION DONOR FORM */}
                {donorCategory === 'CERTIFIED_ORGANIZATION' && (
                  <div className="mb-6 pb-6 border-b border-[#DDE3DD] space-y-4">
                    <div className="border-l-2 border-[#2F6B4F] pl-3 py-0.5">
                      <h2 className="text-sm font-semibold text-[#1F2924]">
                        Certified / Organization Information
                      </h2>
                      <p className="text-xs text-[#68736D]">
                        Provide establishment details, operating information, and food availability.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="sm:col-span-2">
                        <Input
                          id="organizationName"
                          label="Organization Legal / Trade Name"
                          value={organizationName}
                          onChange={(e) => setOrganizationName(e.target.value)}
                          required
                          placeholder="e.g. Royal Bengal Grand Caterers & Kitchen"
                        />
                      </div>

                      <Input
                        id="authorizedPersonName"
                        label="Authorized Person's Name"
                        value={authorizedPersonName}
                        onChange={(e) => setAuthorizedPersonName(e.target.value)}
                        required
                        placeholder="e.g. Rajesh Sharma"
                      />

                      <Select
                        id="organizationType"
                        label="Organization Type"
                        value={organizationType}
                        onChange={(e) => setOrganizationType(e.target.value)}
                        required
                        options={[
                          { value: 'Restaurant', label: 'Restaurant' },
                          { value: 'Hotel', label: 'Hotel' },
                          { value: 'Bakery', label: 'Bakery' },
                          { value: 'Caterer', label: 'Caterer' },
                          { value: 'Hostel', label: 'Hostel' },
                          { value: 'Food establishment', label: 'Food Establishment' },
                          { value: 'Certified food organization', label: 'Certified Food Organization' },
                        ]}
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Input
                        id="registrationNumber"
                        label="Registration / FSSAI Number (where applicable)"
                        value={registrationNumber}
                        onChange={(e) => setRegistrationNumber(e.target.value)}
                        placeholder="e.g. 10020031004567"
                      />

                      <Input
                        id="supportingDocumentUrl"
                        label="Supporting Documents Reference (where applicable)"
                        value={supportingDocumentUrl}
                        onChange={(e) => setSupportingDocumentUrl(e.target.value)}
                        placeholder="e.g. Document reference / certificate URL"
                      />
                    </div>

                    {/* Operating details */}
                    <div>
                      <label className="block text-sm font-medium text-[#1F2924] mb-1.5">
                        Operating Details
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <Input
                          id="operatingHours"
                          label="Operating Hours"
                          value={operatingHours}
                          onChange={(e) => setOperatingHours(e.target.value)}
                          placeholder="e.g. 9:00 AM - 11:00 PM"
                        />
                        <Input
                          id="preferredPickupTime"
                          label="Preferred Pickup Time"
                          value={preferredPickupTime}
                          onChange={(e) => setPreferredPickupTime(e.target.value)}
                          placeholder="e.g. 9:00 PM - 10:30 PM"
                        />
                        <Input
                          id="estimatedDailySurplus"
                          label="Estimated Daily Surplus"
                          value={estimatedDailySurplus}
                          onChange={(e) => setEstimatedDailySurplus(e.target.value)}
                          placeholder="e.g. 15-30 meals"
                        />
                      </div>
                    </div>

                    {/* Food categories commonly available */}
                    <div>
                      <label className="block text-sm font-medium text-[#1F2924] mb-1">
                        Food Categories Commonly Available
                      </label>
                      <p className="text-xs text-[#68736D] mb-2">
                        Select food categories commonly prepared or available at your establishment:
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {FOOD_CATEGORY_OPTIONS.map((cat) => {
                          const isSelected = commonFoodCategories.includes(cat);
                          return (
                            <button
                              key={cat}
                              type="button"
                              onClick={() => toggleCategory(cat)}
                              className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                                isSelected
                                  ? 'bg-[#EAF2EC] text-[#2F6B4F] border-[#2F6B4F] font-semibold'
                                  : 'bg-white text-[#475569] border-[#DDE3DD] hover:border-[#7FAF78]'
                              }`}
                            >
                              {isSelected ? '✓ ' : '+ '}
                              {cat}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* 2. INDIVIDUAL DONOR FORM */}
                {donorCategory === 'INDIVIDUAL' && (
                  <div className="mb-6 pb-6 border-b border-[#DDE3DD] space-y-4">
                    <div className="border-l-2 border-[#2F6B4F] pl-3 py-0.5">
                      <h2 className="text-sm font-semibold text-[#1F2924]">
                        Individual Donor Information
                      </h2>
                      <p className="text-xs text-[#68736D]">
                        For individuals hosting events or donating surplus food from household/community occasions.
                      </p>
                    </div>

                    <Input
                      id="fullName"
                      label="Full Name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      required
                      placeholder="e.g. Amit Patel"
                    />

                    <Select
                      id="eventSourceType"
                      label="Event / Source Type"
                      value={eventSourceType}
                      onChange={(e) => setEventSourceType(e.target.value)}
                      required
                      options={[
                        { value: 'Wedding/event organizer', label: 'Wedding / Event Organizer' },
                        { value: 'Birthday event', label: 'Birthday Event' },
                        { value: 'Community event', label: 'Community Event' },
                        { value: 'Personal/household donor', label: 'Personal / Household Donor' },
                        { value: 'Other individual food source', label: 'Other Individual Food Source' },
                      ]}
                    />

                    <div>
                      <label htmlFor="basicFoodSourceInfo" className="block text-sm font-medium text-[#1F2924] mb-1">
                        Basic Food Source Information <span className="text-[#C94C4C] ml-0.5">*</span>
                      </label>
                      <textarea
                        id="basicFoodSourceInfo"
                        rows={3}
                        value={basicFoodSourceInfo}
                        onChange={(e) => setBasicFoodSourceInfo(e.target.value)}
                        required
                        placeholder="Describe your food source (e.g. Wedding reception catering surplus, family anniversary dinner, hygienic excess home portions)."
                        className="mt-1 block w-full rounded-md border border-[#DDE3DD] bg-white px-3 py-2 text-sm text-[#1F2924] placeholder-[#8A968F] shadow-card focus:border-[#2F6B4F] focus:ring-[#2F6B4F] transition-colors"
                      />
                    </div>

                    {/* Notice on required identity verification */}
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
                      <div className="flex items-start gap-2">
                        <span className="text-sm">ℹ️</span>
                        <div className="text-xs text-[#475569]">
                          <strong className="text-[#1F2924]">Identity Verification Notice:</strong>
                          <p className="mt-0.5">
                            Individual donors must later complete required identity verification before posting surplus food on FOODLINK.
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* EMAIL VERIFICATION SECTION */}
                <div className="mb-6 pb-6 border-b border-[#DDE3DD]">
                  <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-end">
                    <div className="flex-1">
                      <Input
                        id="email"
                        type="email"
                        label="Email Address"
                        value={email}
                        disabled={otpVerified}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        placeholder="donor@example.com"
                        autoComplete="email"
                      />
                    </div>

                    {/* Verify OTP Button: Beside on desktop, stacked on mobile */}
                    <div className="mb-4">
                      <button
                        type="button"
                        onClick={handleSendOtp}
                        disabled={otpLoading || otpVerified || cooldown > 0}
                        className={`h-[42px] px-4 rounded-md text-sm font-semibold whitespace-nowrap transition-colors w-full sm:w-auto ${
                          otpVerified
                            ? 'bg-[#EAF2EC] text-[#2F6B4F] border border-[#7FAF78] cursor-default inline-flex items-center justify-center gap-1.5'
                            : 'bg-[#2F6B4F] hover:bg-[#25563F] text-white shadow-sm cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed'
                        }`}
                      >
                        {otpVerified ? (
                          <>
                            <span className="font-bold">✓</span> Verified
                          </>
                        ) : otpLoading ? (
                          'Sending...'
                        ) : cooldown > 0 ? (
                          `Resend (${cooldown}s)`
                        ) : otpSent ? (
                          'Resend OTP'
                        ) : (
                          'Verify OTP'
                        )}
                      </button>
                    </div>
                  </div>

                  {/* OTP Input Form - Shown after code dispatch */}
                  {otpSent && !otpVerified && (
                    <div className="mt-2 p-3 bg-slate-50 border border-slate-200 rounded-md">
                      <label htmlFor="otpCode" className="block text-xs font-semibold text-[#1F2924] mb-1.5">
                        Enter 6-digit verification code sent to {email}
                      </label>
                      <div className="flex gap-2">
                        <input
                          id="otpCode"
                          type="text"
                          maxLength={6}
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value.replace(/[^0-9]/g, ''))}
                          placeholder="123456"
                          className="block w-36 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-center tracking-widest font-mono text-[#1F2924] focus:border-[#2F6B4F] focus:ring-[#2F6B4F]"
                        />
                        <Button
                          type="button"
                          variant="primary"
                          onClick={handleVerifyOtp}
                          disabled={otpLoading}
                        >
                          {otpLoading ? 'Verifying...' : 'Submit Code'}
                        </Button>
                      </div>
                    </div>
                  )}

                  {otpError && <p className="mt-2 text-xs font-medium text-red-600">{otpError}</p>}
                  {otpSuccessMsg && <p className="mt-2 text-xs font-semibold text-[#2F6B4F]">{otpSuccessMsg}</p>}
                </div>

                {/* CONTACT & ADDRESS */}
                <div className="mb-6 pb-6 border-b border-[#DDE3DD] space-y-4">
                  <Input
                    id="phone"
                    type="tel"
                    label="Phone Number"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                    placeholder="e.g. 9876543210"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="sm:col-span-2">
                      <Input
                        id="street"
                        label="Address / Location Details"
                        value={street}
                        onChange={(e) => setStreet(e.target.value)}
                        placeholder="Street, area, landmark"
                      />
                    </div>
                    <Input
                      id="city"
                      label="City"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      required
                      placeholder="e.g. Mumbai"
                    />
                    <Input
                      id="stateName"
                      label="State"
                      value={stateName}
                      onChange={(e) => setStateName(e.target.value)}
                      required
                      placeholder="e.g. Maharashtra"
                    />
                    <Input
                      id="postalCode"
                      label="Postal Code / PIN"
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                      placeholder="e.g. 400001"
                    />
                  </div>
                </div>

                {/* PASSWORD & CONFIRMATION */}
                <div className="mb-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-2">
                    <Input
                      id="password"
                      type="password"
                      label="Password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      autoComplete="new-password"
                      placeholder="Min. 8 characters"
                    />
                    <Input
                      id="confirmPassword"
                      type="password"
                      label="Confirm Password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                      autoComplete="new-password"
                      placeholder="Re-enter password"
                    />
                  </div>
                  <p className="text-xs text-[#68736D]">
                    Password must be at least 8 characters and contain both letters and numbers.
                  </p>
                </div>

                <div className="mt-6">
                  <Button type="submit" variant="primary" disabled={submitting} className="w-full">
                    {submitting ? 'Creating Donor Account...' : 'Complete Donor Registration'}
                  </Button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* RECIPIENT REGISTRATION FLOW */}
        {role === 'RECIPIENT' && (
          <form onSubmit={handleSubmit} noValidate>
            <div className="mb-6 pb-6 border-b border-[#DDE3DD] space-y-4">
              <Select
                id="recipientType"
                label="Recipient Organization Type"
                value={recipientType}
                onChange={(e) => setRecipientType(e.target.value)}
                required
                options={[
                  { value: 'NGO', label: 'NGO' },
                  { value: 'Orphanage', label: 'Orphanage' },
                  { value: 'Old Age Home', label: 'Old Age Home' },
                  { value: 'Government Hospital', label: 'Government Hospital' },
                  { value: 'Private Hospital', label: 'Private Hospital' },
                  { value: 'School', label: 'School' },
                  { value: 'Government School', label: 'Government School' },
                  { value: 'Shelter Home', label: 'Shelter Home' },
                  { value: 'Community Center', label: 'Community Center' },
                  { value: 'Food Relief Organization', label: 'Food Relief Organization' },
                  { value: 'Charitable Trust', label: 'Charitable Trust' },
                  { value: 'Other', label: 'Other' },
                ]}
              />
              <Input
                id="recipientOrgName"
                label="Organization Legal Name"
                value={recipientOrgName}
                onChange={(e) => setRecipientOrgName(e.target.value)}
                required
                placeholder="e.g. Hope Social Welfare Trust"
              />
              <Input
                id="recipientRegNumber"
                label="Registration / Trust / Society Number"
                value={recipientRegNumber}
                onChange={(e) => setRecipientRegNumber(e.target.value)}
                placeholder="e.g. TRUST/1042/2018"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  id="contactPersonName"
                  label="Authorized Officer Name"
                  value={contactPersonName}
                  onChange={(e) => setContactPersonName(e.target.value)}
                  required
                  placeholder="e.g. Priya Sharma"
                />
                <Input
                  id="contactPersonRole"
                  label="Designation / Official Capacity"
                  placeholder="e.g. Kitchen Coordinator"
                  value={contactPersonRole}
                  onChange={(e) => setContactPersonRole(e.target.value)}
                />
              </div>
            </div>

            {/* Email OTP Verification */}
            <div className="mb-6 pb-6 border-b border-[#DDE3DD]">
              <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-end">
                <div className="flex-1">
                  <Input
                    id="recipientEmail"
                    type="email"
                    label="Official Email Address"
                    value={email}
                    disabled={otpVerified}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    placeholder="contact@organization.org"
                    autoComplete="email"
                  />
                </div>
                <div className="mb-4">
                  <button
                    type="button"
                    onClick={handleSendOtp}
                    disabled={otpLoading || otpVerified || cooldown > 0}
                    className={`h-[42px] px-4 rounded-md text-sm font-semibold whitespace-nowrap transition-colors w-full sm:w-auto ${
                      otpVerified
                        ? 'bg-[#EAF2EC] text-[#2F6B4F] border border-[#7FAF78] cursor-default inline-flex items-center justify-center gap-1.5'
                        : 'bg-[#2F6B4F] hover:bg-[#25563F] text-white shadow-sm cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed'
                    }`}
                  >
                    {otpVerified ? (
                      <>
                        <span className="font-bold">✓</span> Verified
                      </>
                    ) : otpLoading ? (
                      'Sending...'
                    ) : cooldown > 0 ? (
                      `Resend (${cooldown}s)`
                    ) : otpSent ? (
                      'Resend OTP'
                    ) : (
                      'Verify OTP'
                    )}
                  </button>
                </div>
              </div>

              {otpSent && !otpVerified && (
                <div className="mt-2 p-3 bg-slate-50 border border-slate-200 rounded-md">
                  <label htmlFor="otpCodeRecipient" className="block text-xs font-semibold text-[#1F2924] mb-1.5">
                    Enter 6-digit verification code sent to {email}
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="otpCodeRecipient"
                      type="text"
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/[^0-9]/g, ''))}
                      placeholder="123456"
                      className="block w-36 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-center tracking-widest font-mono text-[#1F2924] focus:border-[#2F6B4F] focus:ring-[#2F6B4F]"
                    />
                    <Button
                      type="button"
                      variant="primary"
                      onClick={handleVerifyOtp}
                      disabled={otpLoading}
                    >
                      {otpLoading ? 'Verifying...' : 'Submit Code'}
                    </Button>
                  </div>
                </div>
              )}

              {otpError && <p className="mt-2 text-xs font-medium text-red-600">{otpError}</p>}
              {otpSuccessMsg && <p className="mt-2 text-xs font-semibold text-[#2F6B4F]">{otpSuccessMsg}</p>}
            </div>

            {/* Address */}
            <div className="mb-6 pb-6 border-b border-[#DDE3DD] space-y-4">
              <Input
                id="phoneRecipient"
                type="tel"
                label="Phone Number"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
                placeholder="e.g. 9876543210"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <Input
                    id="streetRecipient"
                    label="Facility Street Address"
                    value={street}
                    onChange={(e) => setStreet(e.target.value)}
                    placeholder="Facility building, street, landmark"
                  />
                </div>
                <Input
                  id="cityRecipient"
                  label="City"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  required
                  placeholder="e.g. Mumbai"
                />
                <Input
                  id="stateNameRecipient"
                  label="State"
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  required
                  placeholder="e.g. Maharashtra"
                />
                <Input
                  id="postalCodeRecipient"
                  label="Postal Code / PIN"
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  placeholder="e.g. 400001"
                />
              </div>
            </div>

            {/* Password */}
            <div className="mb-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-2">
                <Input
                  id="passwordRecipient"
                  type="password"
                  label="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="new-password"
                  placeholder="Min. 8 characters"
                />
                <Input
                  id="confirmPasswordRecipient"
                  type="password"
                  label="Confirm Password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  autoComplete="new-password"
                  placeholder="Re-enter password"
                />
              </div>
              <p className="text-xs text-[#68736D]">
                Password must be at least 8 characters and contain both letters and numbers.
              </p>
            </div>

            <div className="mt-6">
              <Button type="submit" variant="primary" disabled={submitting} className="w-full">
                {submitting ? 'Creating Organization Account...' : 'Complete Recipient Registration'}
              </Button>
            </div>
          </form>
        )}

        <div className="mt-6 pt-4 border-t border-[#DDE3DD] text-center text-sm text-[#475569]">
          Already registered?{' '}
          <Link to="/login" className="text-[#2F6B4F] font-semibold hover:underline">
            Sign in here
          </Link>
        </div>
      </Card>
    </div>
  );
}
