import React from 'react';
import { Link } from 'react-router-dom';
import Logo from './Logo';

export default function Footer() {
  return (
    <footer className="bg-white border-t border-[#DDE3DD] mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div>
            <Logo size="md" />
            <p className="text-sm text-[#68736D] mt-2 max-w-md leading-relaxed">
              A platform that connects surplus-food donors with recipient organizations that can utilize the food.
            </p>
          </div>

          <div className="flex flex-wrap gap-6 text-sm">
            <Link to="/" className="text-[#68736D] hover:text-[#2F6B4F] transition-colors">
              Home
            </Link>
            <Link to="/how-it-works" className="text-[#68736D] hover:text-[#2F6B4F] transition-colors">
              How It Works
            </Link>
            <Link to="/about" className="text-[#68736D] hover:text-[#2F6B4F] transition-colors">
              About
            </Link>
            <Link to="/contact" className="text-[#68736D] hover:text-[#2F6B4F] transition-colors">
              Contact
            </Link>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-[#EBEFEB] flex flex-col sm:flex-row justify-between text-xs text-[#68736D]">
          <p>&copy; {new Date().getFullYear()} FoodLink. Structured Surplus Food Coordination.</p>
          <p className="mt-2 sm:mt-0 text-[#68736D]">
            Physical collection is handled directly by verified recipient representatives.
          </p>
        </div>
      </div>
    </footer>
  );
}
