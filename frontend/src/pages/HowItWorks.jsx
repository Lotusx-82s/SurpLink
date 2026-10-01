import React from 'react';
import Card from '../components/Card';

export default function HowItWorks() {
  const steps = [
    {
      num: '1',
      title: 'Donor Posts Surplus Food',
      desc: 'Donors (restaurants, hotels, bakeries, caterers, or verified individuals) create a surplus-food listing specifying preparation time, best-before window, pickup location, allergen details, and a food safety checklist.',
    },
    {
      num: '2',
      title: 'Recipient Discovers Suitable Food',
      desc: 'Recipient organizations (NGOs, shelter homes, orphanages, hospitals, care institutions) filter available food by category, quantity, and geographic proximity.',
    },
    {
      num: '3',
      title: 'Recipient Claims the Food',
      desc: 'The recipient submits an authorized claim, assigning an official representative and entering an expected pickup window. Race conditions are handled atomically.',
    },
    {
      num: '4',
      title: 'Recipient Sends Own Representative',
      desc: 'FoodLink does not deliver or transport food. The recipient organization dispatches its own designated representative to the donor’s pickup premises.',
    },
    {
      num: '5',
      title: 'Food Checklist Inspection',
      desc: 'The representative checks the food against the donor’s safety and packaging checklist on-site to verify condition before handover.',
    },
    {
      num: '6',
      title: 'QR Code Collection Confirmation',
      desc: 'The collection is confirmed digitally via a one-time cryptographic QR token. FoodLink records the completed transaction and archives the audit trail.',
    },
  ];

  return (
    <div className="max-w-4xl mx-auto px-4 py-12">
      <div className="text-center mb-10">
        <h1 className="text-3xl font-bold text-[#1F2924]">How FoodLink Works</h1>
        <p className="mt-2 text-[#68736D]">
          A platform that connects surplus-food donors with recipient organizations that can utilize the food.
        </p>
      </div>

      <div className="space-y-5">
        {steps.map((s) => (
          <Card key={s.num}>
            <div className="flex items-start gap-4">
              <div className="flex-shrink-0 w-8 h-8 rounded-full bg-[#2F6B4F] text-white font-bold flex items-center justify-center text-sm shadow-card">
                {s.num}
              </div>
              <div>
                <h3 className="text-base font-semibold text-[#1F2924]">{s.title}</h3>
                <p className="text-sm text-[#68736D] mt-1 leading-relaxed">{s.desc}</p>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <div className="mt-10 p-5 bg-[#FDF6EA] border border-[#F4DCAD] rounded-lg text-xs text-[#966817] leading-relaxed">
        <strong>Important Operational Clarification:</strong> FoodLink operates strictly as a coordination technology.
        FoodLink does not store food, employ drivers, or run a volunteer courier service. Recipient organizations bear responsibility for verifying food quality and collecting the food through their authorized personnel.
      </div>
    </div>
  );
}
