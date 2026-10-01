import React from 'react';
import Card from '../components/Card';

export default function About() {
  return (
    <div className="max-w-4xl mx-auto px-4 py-12">
      <div className="text-center mb-10">
        <h1 className="text-3xl font-bold text-[#1F2924]">About FoodLink</h1>
        <p className="mt-2 text-[#68736D]">
          A platform that connects surplus-food donors with recipient organizations that can utilize the food.
        </p>
      </div>

      <div className="space-y-6">
        <Card title="Our Objective">
          <p className="text-sm text-[#1F2924] leading-relaxed">
            In food establishments and large events, high-quality, freshly prepared food is regularly
            surplus to requirements. Simultaneously, numerous social institutions, shelters, and relief
            organizations operate with continuous food requirements. FoodLink serves as the digital bridge
            enabling seamless, transparent coordination between these entities.
          </p>
        </Card>

        <Card title="Zero Physical Intermediary Model">
          <p className="text-sm text-[#1F2924] leading-relaxed">
            FoodLink does not maintain transport fleets or third-party volunteers. By empowering
            recipient organizations to send their own vetted representatives, the platform ensures accountability,
            direct safety inspection via our checklist system, and instant confirmation through secure QR code exchange.
          </p>
        </Card>

        <Card title="Legitimate and Accountable Standards">
          <p className="text-sm text-[#1F2924] leading-relaxed">
            Every participating organization is classified according to clear statutory types—such as registered
            NGOs, hospitals, schools, and shelter facilities for recipients, and certified FSSAI food businesses or
            identity-verified individuals for donors.
          </p>
        </Card>
      </div>
    </div>
  );
}
