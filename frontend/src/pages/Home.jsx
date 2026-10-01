import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import Card from '../components/Card';

export default function Home() {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    axios
      .get('/api/analytics/summary')
      .then((res) => setStats(res.data))
      .catch(() => setStats(null));
  }, []);

  return (
    <div className="bg-white">
      {/* Exact Hero Section from reference */}
      <section className="pt-12 sm:pt-16 pb-16 sm:pb-20 border-b border-slate-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-4xl text-left">
            {/* Direct Surplus Food Transfer Pill */}
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46] text-xs font-semibold mb-6">
              <svg
                className="w-3.5 h-3.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                <path d="m9 12 2 2 4-4" />
              </svg>
              <span>Direct Surplus Food Transfer</span>
            </div>

            {/* Headline */}
            <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-extrabold text-[#0F172A] tracking-tight leading-[1.12]">
              Connect surplus food directly with verified recipient organizations.
            </h1>

            {/* Subheading */}
            <p className="mt-5 text-base sm:text-lg text-[#475569] max-w-2xl leading-relaxed">
              FoodLink enables commercial kitchens, bakeries, caterers, and private hosts to share fresh
              surplus food with accredited NGOs, orphanages, old age homes, hospitals, and shelters.
            </p>

            {/* Action Buttons */}
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to="/register?role=DONOR">
                <button className="bg-[#047857] hover:bg-[#065F46] text-white font-semibold px-5 py-2.5 rounded-lg text-sm shadow-sm transition-colors cursor-pointer">
                  Donate Food
                </button>
              </Link>
              <Link to="/register?role=RECIPIENT">
                <button className="bg-white hover:bg-slate-50 text-[#0F172A] border border-[#CBD5E1] font-semibold px-5 py-2.5 rounded-lg text-sm shadow-sm transition-colors cursor-pointer">
                  Register Recipient Organization
                </button>
              </Link>
            </div>

            {/* Features line */}
            <div className="mt-12 flex flex-wrap items-center gap-x-8 gap-y-2 text-xs text-[#64748B]">
              <div>
                <strong className="font-semibold text-[#0F172A]">Direct Handover</strong> &middot; No warehouse delays
              </div>
              <div>
                <strong className="font-semibold text-[#0F172A]">Signed Checklist</strong> &middot; On-site food check
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How FoodLink Works Section */}
      <section className="py-16 sm:py-20 bg-slate-50/60 border-b border-slate-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight">How FoodLink Works</h2>
            <p className="text-sm text-[#64748B] mt-1">A direct, accountable six-step coordination workflow</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card title="1. Donor Posts Surplus Food" subtitle="Listing Step">
              <p className="text-sm text-[#475569] leading-relaxed">
                A verified establishment or individual lists available surplus food with quantity, expiry, allergens, and food-safe checklist criteria.
              </p>
            </Card>

            <Card title="2. Recipient Claims Food" subtitle="Matching Step">
              <p className="text-sm text-[#475569] leading-relaxed">
                Accredited recipient organizations discover suitable food listings and submit an authorized claim, assigning an official representative.
              </p>
            </Card>

            <Card title="3. Representative Collection" subtitle="Verification Step">
              <p className="text-sm text-[#475569] leading-relaxed">
                The recipient’s representative arrives on-site, inspects the food against the donor’s checklist, and verifies the handover via secure QR code.
              </p>
            </Card>
          </div>
        </div>
      </section>

      {/* Dual Donor & Recipient Section */}
      <section className="py-16 sm:py-20 border-b border-slate-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-12">
            {/* Donor Box */}
            <div className="border border-slate-200 rounded-xl p-8 bg-white shadow-sm flex flex-col justify-between">
              <div>
                <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0] mb-4">
                  Surplus Food Donors
                </span>
                <h3 className="text-2xl font-bold text-[#0F172A] mb-3">For Commercial & Private Donors</h3>
                <p className="text-sm text-[#475569] mb-5 leading-relaxed">
                  Restaurants, caterers, bakeries, hostels, and event hosts can prevent fresh food waste by connecting directly with local accredited care institutions.
                </p>
                <ul className="text-sm text-[#334155] space-y-2.5 mb-8">
                  <li className="flex items-center gap-2">
                    <span className="text-[#047857] font-bold">✓</span> Certified Organization registration (FSSAI/license)
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-[#047857] font-bold">✓</span> Individual registration for weddings and community events
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-[#047857] font-bold">✓</span> Pre-pickup food safety checklists
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-[#047857] font-bold">✓</span> Digital QR verification at pickup
                  </li>
                </ul>
              </div>
              <div>
                <Link to="/register?role=DONOR">
                  <button className="bg-[#047857] hover:bg-[#065F46] text-white font-semibold px-5 py-2.5 rounded-lg text-sm shadow-sm transition-colors cursor-pointer">
                    Register as Donor
                  </button>
                </Link>
              </div>
            </div>

            {/* Recipient Box */}
            <div className="border border-slate-200 rounded-xl p-8 bg-white shadow-sm flex flex-col justify-between">
              <div>
                <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 mb-4">
                  Recipient Organizations
                </span>
                <h3 className="text-2xl font-bold text-[#0F172A] mb-3">For Verified Recipient Institutions</h3>
                <p className="text-sm text-[#475569] mb-5 leading-relaxed">
                  NGOs, orphanages, old age homes, hospitals, and shelters can discover nearby surplus food and collect directly using their own trusted representatives.
                </p>
                <ul className="text-sm text-[#334155] space-y-2.5 mb-8">
                  <li className="flex items-center gap-2">
                    <span className="text-[#047857] font-bold">✓</span> Statutory category support (NGO, shelter, care home, hospital)
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-[#047857] font-bold">✓</span> Instant availability matching based on proximity
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-[#047857] font-bold">✓</span> Representative assignment with on-site inspection
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-[#047857] font-bold">✓</span> Complete transaction audit trail
                  </li>
                </ul>
              </div>
              <div>
                <Link to="/register?role=RECIPIENT">
                  <button className="bg-white hover:bg-slate-50 text-[#0F172A] border border-[#CBD5E1] font-semibold px-5 py-2.5 rounded-lg text-sm shadow-sm transition-colors cursor-pointer">
                    Register as Recipient
                  </button>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Real Impact Section - No Fake Data */}
      <section className="py-16 sm:py-20 bg-slate-50/60 border-b border-slate-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-8">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight">Platform Activity</h2>
            <p className="text-sm text-[#64748B] mt-1">Live metrics aggregated directly from verified transactions</p>
          </div>

          {stats && stats.hasData ? (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Card>
                <div className="text-center">
                  <p className="text-3xl font-extrabold text-[#047857]">{stats.totalDonors}</p>
                  <p className="text-xs text-[#64748B] mt-1 uppercase font-semibold">Registered Donors</p>
                </div>
              </Card>
              <Card>
                <div className="text-center">
                  <p className="text-3xl font-extrabold text-[#047857]">{stats.totalRecipients}</p>
                  <p className="text-xs text-[#64748B] mt-1 uppercase font-semibold">Recipient Organizations</p>
                </div>
              </Card>
              <Card>
                <div className="text-center">
                  <p className="text-3xl font-extrabold text-[#047857]">{stats.completedCollections}</p>
                  <p className="text-xs text-[#64748B] mt-1 uppercase font-semibold">Completed Collections</p>
                </div>
              </Card>
              <Card>
                <div className="text-center">
                  <p className="text-3xl font-extrabold text-[#047857]">{stats.totalQuantityConnected} units</p>
                  <p className="text-xs text-[#64748B] mt-1 uppercase font-semibold">Food Coordinated</p>
                </div>
              </Card>
            </div>
          ) : (
            <div className="border border-dashed border-slate-300 rounded-xl p-8 text-center bg-white max-w-lg shadow-sm">
              <p className="text-sm font-semibold text-[#0F172A]">Platform is currently in initial setup</p>
              <p className="text-xs text-[#64748B] mt-1">
                Live statistics will automatically populate as real donations and collections take place.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Call to Action */}
      <section className="py-16 sm:py-20 bg-white">
        <div className="max-w-4xl mx-auto px-4 text-center">
          <h2 className="text-3xl font-extrabold text-[#0F172A] tracking-tight">
            Ready to coordinate surplus food?
          </h2>
          <p className="mt-3 text-base text-[#475569] max-w-xl mx-auto leading-relaxed">
            Join FoodLink to connect surplus food directly with organizations that put it to purposeful use.
          </p>
          <div className="mt-8 flex justify-center gap-3">
            <Link to="/register">
              <button className="bg-[#047857] hover:bg-[#065F46] text-white font-semibold px-6 py-3 rounded-lg text-sm shadow-sm transition-colors cursor-pointer inline-flex items-center gap-2">
                <span>Get Started Now</span>
                <span>&rarr;</span>
              </button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
